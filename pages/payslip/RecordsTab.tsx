import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
  ScrollView,
  TextInput,
  Dimensions,
  ToastAndroid,
} from 'react-native';
import { WebView } from 'react-native-webview';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import DatePicker from 'react-native-date-picker';
import { listPayslips, deletePayslip, getPayslip, downloadPayslipPDF, approvePayslip } from '../../api/payslipApi';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';

interface Payslip {
  id: number | string;
  employee_name?: string;
  employee?: string;
  month?: string;
  [key: string]: any;
}

interface RecordsTabProps {
  onNotify?: any;
  locationId?: string;
}

export const RecordsTab: React.FC<RecordsTabProps> = ({ onNotify, locationId }): React.ReactElement => {
  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert(type === 'success' ? '✓ Success' : '✗ Error', message);
    }
  };

  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<Payslip | null>(null);
  const [viewModalLoading, setViewModalLoading] = useState(false);
  const [pdfModalVisible, setPdfModalVisible] = useState(false);
  const [pdfUri, setPdfUri] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerDate, setPickerDate] = useState(new Date(selectedMonth + '-01'));
  const [approvingId, setApprovingId] = useState<string | number | null>(null);

  useEffect(() => {
    loadPayslips();
  }, [selectedMonth, locationId]);

  const loadPayslips = async () => {
    setLoading(true);
    try {
      const params: any = { month: selectedMonth };
      if (locationId) {
        params.location_id = locationId;
      }
      const res = await listPayslips(params);
      setPayslips(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      onNotify?.('error', 'Payslips', 'Failed to load payslips', undefined, { durationMs: 4000 });
      setPayslips([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPayslips();
    setRefreshing(false);
  };

  const handleDelete = (payslip: Payslip) => {
    Alert.alert('Delete Payslip', 'Are you sure you want to delete this payslip?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePayslip(payslip.id);
            showToast('Payslip has been deleted successfully.');
            onNotify?.('success', 'Payslip Deleted', 'Payslip has been deleted.');
            loadPayslips();
          } catch (err: any) {
            showToast('Unable to delete payslip.', 'error');
            onNotify?.('error', 'Delete Failed', 'Unable to delete payslip.', undefined, { durationMs: 5000 });
          }
        },
      },
    ]);
  };

  const handleApprove = (payslip: Payslip) => {
    if (payslip.status !== 'DRAFT') {
      return;
    }

    Alert.alert('Approve Payslip', 'Are you sure you want to approve this payslip?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        style: 'default',
        onPress: async () => {
          setApprovingId(payslip.id);
          try {
            await approvePayslip(payslip.id);
            showToast('Payslip has been approved successfully.');
            onNotify?.('success', 'Payslip Approved', 'Payslip has been approved.');
            loadPayslips();
          } catch (err: any) {
            showToast('Unable to approve payslip.', 'error');
            onNotify?.('error', 'Approve Failed', 'Unable to approve payslip.', undefined, { durationMs: 5000 });
          } finally {
            setApprovingId(null);
          }
        },
      },
    ]);
  };

  const handleView = async (payslip: Payslip) => {
    handlePreviewPDF(payslip);
  };

  const handlePreviewPDF = async (payslip: Payslip) => {
    setPdfLoading(true);
    try {
      showToast('Loading payslip preview...');
      const res = await downloadPayslipPDF(payslip.id);
      
      if (!res.data) {
        showToast('No payslip data received.', 'error');
        setPdfLoading(false);
        return;
      }
      
      // Create temp file path for preview
      const fileName = `payslip_preview_${payslip.id}.pdf`;
      const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
      
      try {
        // Convert response to base64
        let base64String = '';
        
        if (typeof res.data === 'string') {
          // Already a string
          base64String = res.data;
        } else if (res.data instanceof Blob || res.data instanceof File) {
          // Convert Blob to base64
          return new Promise<void>((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onloadend = async () => {
              try {
                const dataUrl = reader.result as string;
                // Extract base64 part (remove "data:application/pdf;base64," prefix)
                const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
                
                // Write to file system
                await FileSystem.writeAsStringAsync(fileUri, base64Data, {
                  encoding: FileSystem.EncodingType.Base64,
                });
                
                // Set file URI for WebView
                setPdfUri(`file://${fileUri}`);
                setPdfModalVisible(true);
                setPdfLoading(false);
                showToast('Payslip loaded successfully.');
                resolve();
              } catch (writeErr: any) {
                console.error('Error writing PDF to file:', writeErr);
                showToast('Error processing payslip preview.', 'error');
                setPdfLoading(false);
                reject(writeErr);
              }
            };
            
            reader.onerror = () => {
              console.error('Error reading blob');
              showToast('Error reading payslip data.', 'error');
              setPdfLoading(false);
              reject(new Error('Failed to read blob'));
            };
            
            reader.readAsDataURL(res.data);
          });
        } else if (typeof res.data === 'object' && res.data.arrayBuffer) {
          // Handle ArrayBuffer response
          const arrayBuffer = await res.data.arrayBuffer();
          const bytes = new Uint8Array(arrayBuffer);
          let binary = '';
          for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          base64String = btoa(binary);
        }
        
        // If we have base64 string, write it to file
        if (base64String) {
          await FileSystem.writeAsStringAsync(fileUri, base64String, {
            encoding: FileSystem.EncodingType.Base64,
          });
          
          // Use file:// URI instead of data URL for better compatibility
          setPdfUri(`file://${fileUri}`);
          setPdfModalVisible(true);
          showToast('Payslip loaded successfully.');
        }
      } catch (conversionErr: any) {
        console.error('Error converting PDF:', conversionErr);
        showToast('Error processing payslip preview.', 'error');
      }
    } catch (err: any) {
      console.error('Preview error:', err);
      const errMsg = err.response?.data?.detail || err.message || 'Unable to load payslip preview.';
      showToast(errMsg, 'error');
      onNotify?.('error', 'Preview Failed', errMsg, undefined, { durationMs: 5000 });
    } finally {
      setPdfLoading(false);
    }
  };

  const filteredPayslips = payslips.filter(p =>
    (p.employee_name || p.employee || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleMonthChange = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const newDate = `${year}-${month}`;
    setSelectedMonth(newDate);
    setPickerDate(date);
    setShowDatePicker(false);
  };

  const handleDownload = async (payslip: Payslip) => {
    try {
      showToast('Downloading payslip...');
      const res = await downloadPayslipPDF(payslip.id);
      
      if (!res.data) {
        showToast('No payslip data received.', 'error');
        return;
      }
      
      // Create file path
      const fileName = `payslip_${payslip.employee_name}_${payslip.month}.pdf`;
      const fileUri = `${FileSystem.documentDirectory}${fileName}`;
      
      let base64String = '';
      
      // Convert response to base64
      if (typeof res.data === 'string') {
        base64String = res.data;
      } else if (res.data instanceof Blob || res.data instanceof File) {
        const reader = new FileReader();
        
        return new Promise((resolve, reject) => {
          reader.onloadend = async () => {
            try {
              const base64 = reader.result as string;
              // Remove data URL prefix if exists
              const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
              
              // Write file to device
              await FileSystem.writeAsStringAsync(fileUri, base64Data, { 
                encoding: FileSystem.EncodingType.Base64 
              });
              
              // Share the file
              if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(fileUri, {
                  mimeType: 'application/pdf',
                  dialogTitle: fileName,
                });
                showToast('Payslip downloaded successfully.');
              } else {
                showToast('Payslip saved to device.');
                Alert.alert('Success', `Payslip saved to: ${fileUri}`);
              }
              resolve(true);
            } catch (writeErr: any) {
              console.error('Error writing file:', writeErr);
              showToast('Error saving payslip.', 'error');
              reject(writeErr);
            }
          };
          
          reader.onerror = () => {
            console.error('Error reading blob');
            showToast('Error reading payslip data.', 'error');
            reject(new Error('Failed to read blob'));
          };
          
          reader.readAsDataURL(res.data);
        });
      } else if (typeof res.data === 'object' && res.data.arrayBuffer) {
        const arrayBuffer = await res.data.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        base64String = btoa(binary);
      }
      
      if (base64String) {
        // Write file
        await FileSystem.writeAsStringAsync(fileUri, base64String, { 
          encoding: FileSystem.EncodingType.Base64 
        });
        
        // Share the file
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'application/pdf',
            dialogTitle: fileName,
          });
          showToast('Payslip downloaded successfully.');
        } else {
          showToast('Payslip saved to device.');
          Alert.alert('Success', `Payslip saved to: ${fileUri}`);
        }
      }
    } catch (err: any) {
      console.error('Download error:', err);
      const errMsg = err.response?.data?.detail || err.message || 'Unable to download payslip.';
      showToast(errMsg, 'error');
      onNotify?.('error', 'Download Failed', errMsg, undefined, { durationMs: 5000 });
    }
  };

  const renderPayslip = ({ item }: { item: Payslip }): React.ReactElement => (
    <View style={styles.payslipCard}>
      {/* Header with employee name and status */}
      <View style={styles.cardHeader}>
        <View style={styles.employeeInfo}>
          <Text style={styles.payslipName}>{item.employee_name || item.employee || 'Unknown'}</Text>
          {item.employee_id && (
            <Text style={styles.employeeId}>ID: {item.employee_id}</Text>
          )}
        </View>
        <View style={[styles.statusBadge, { backgroundColor: item.status === 'generated' ? '#e8f5e9' : '#fff3e0' }]}>
          <Text style={[styles.statusText, { color: item.status === 'generated' ? '#2e7d32' : '#f57c00' }]}>
            {item.status || 'Pending'}
          </Text>
        </View>
      </View>

      {/* Month and Date Info */}
      <View style={styles.cardSection}>
        <View style={styles.infoRow}>
          <Text style={styles.label}>Month:</Text>
          <Text style={styles.value}>{item.month || '—'}</Text>
        </View>
        {item.generated_date && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Generated:</Text>
            <Text style={styles.value}>{new Date(item.generated_date).toLocaleDateString('en-IN')}</Text>
          </View>
        )}
      </View>

      {/* Financial Summary */}
      <View style={styles.cardSection}>
        {item.gross_pay && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Gross Pay:</Text>
            <Text style={styles.valueAmount}>₹{parseFloat(item.gross_pay).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
          </View>
        )}
        {item.total_deductions && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Deductions:</Text>
            <Text style={[styles.valueAmount, styles.deductionAmount]}>-₹{parseFloat(item.total_deductions).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
          </View>
        )}
        {item.net_pay && (
          <View style={[styles.infoRow, styles.netPayRow]}>
            <Text style={styles.netPayLabel}>Net Pay:</Text>
            <Text style={styles.netPayAmount}>₹{parseFloat(item.net_pay).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
          </View>
        )}
      </View>

      {/* Actions */}
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleView(item)}
        >
          <MaterialIcons name="visibility" size={18} color="#1976d2" />
          <Text style={styles.actionButtonText}>View</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleDownload(item)}
        >
          <MaterialIcons name="download" size={18} color="#1976d2" />
          <Text style={styles.actionButtonText}>Download</Text>
        </TouchableOpacity>
        {item.status === 'DRAFT' && (
          <TouchableOpacity
            style={[styles.actionButton, styles.approveButton]}
            onPress={() => handleApprove(item)}
            disabled={approvingId === item.id}
          >
            {approvingId === item.id ? (
              <ActivityIndicator size="small" color="#22863a" />
            ) : (
              <>
                <MaterialIcons name="check-circle" size={18} color="#22863a" />
                <Text style={[styles.actionButtonText, styles.approveButtonText]}>Approve</Text>
              </>
            )}
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => handleDelete(item)}
        >
          <MaterialIcons name="delete" size={18} color="#d32f2f" />
          <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading && payslips.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1976d2" />
        <Text style={styles.loadingText}>Loading payslips...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Filter Section */}
      <View style={styles.filterSection}>
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={styles.monthPickerButton}
            onPress={() => setShowDatePicker(true)}
          >
            <MaterialIcons name="calendar-today" size={20} color="#1976d2" />
            <Text style={styles.monthPickerButtonText}>
              {new Date(selectedMonth + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </Text>
          </TouchableOpacity>
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder="Search employee..."
          placeholderTextColor="#999"
          value={searchTerm}
          onChangeText={setSearchTerm}
        />
      </View>

      <FlatList
        data={filteredPayslips}
        renderItem={renderPayslip}
        keyExtractor={(item) => String(item.id)}
        onRefresh={onRefresh}
        refreshing={refreshing}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="description" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No payslips found</Text>
          </View>
        }
      />

      {/* Date Picker Modal */}
      <DatePicker
        modal
        open={showDatePicker}
        date={pickerDate}
        onDateChange={setPickerDate}
        onConfirm={(date) => handleMonthChange(date)}
        onCancel={() => setShowDatePicker(false)}
        mode="date"
        title="Select Month"
        confirmText="Confirm"
        cancelText="Cancel"
      />

      {/* View Modal */}
      <Modal
        visible={viewModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setViewModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {viewModalLoading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#1976d2" />
                <Text style={styles.loadingText}>Loading payslip...</Text>
              </View>
            ) : selectedPayslip ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Modal Header */}
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Payslip Details</Text>
                  <TouchableOpacity
                    style={styles.modalCloseButton}
                    onPress={() => setViewModalVisible(false)}
                  >
                    <MaterialIcons name="close" size={24} color="#666" />
                  </TouchableOpacity>
                </View>

                {/* Employee & Basic Info */}
                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionTitle}>Employee Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Name:</Text>
                    <Text style={styles.detailValue}>{selectedPayslip.employee_name || selectedPayslip.employee || '—'}</Text>
                  </View>
                  {selectedPayslip.employee_id && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Employee ID:</Text>
                      <Text style={styles.detailValue}>{selectedPayslip.employee_id}</Text>
                    </View>
                  )}
                  {selectedPayslip.designation && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Designation:</Text>
                      <Text style={styles.detailValue}>{selectedPayslip.designation}</Text>
                    </View>
                  )}
                </View>

                {/* Period Info */}
                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionTitle}>Period Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Month:</Text>
                    <Text style={styles.detailValue}>{selectedPayslip.month || '—'}</Text>
                  </View>
                  {selectedPayslip.generated_date && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Generated Date:</Text>
                      <Text style={styles.detailValue}>{new Date(selectedPayslip.generated_date).toLocaleDateString()}</Text>
                    </View>
                  )}
                  {selectedPayslip.status && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Status:</Text>
                      <Text style={[styles.detailValue, { textTransform: 'capitalize' }]}>{selectedPayslip.status}</Text>
                    </View>
                  )}
                </View>

                {/* Earnings */}
                {selectedPayslip.gross_pay && (
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Earnings</Text>
                    {selectedPayslip.basic_pay && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Basic Pay:</Text>
                        <Text style={styles.detailValue}>₹{parseFloat(selectedPayslip.basic_pay).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                      </View>
                    )}
                    {selectedPayslip.allowances && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Allowances:</Text>
                        <Text style={styles.detailValue}>₹{parseFloat(selectedPayslip.allowances).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                      </View>
                    )}
                    <View style={[styles.detailRow, styles.dividerRow]}>
                      <Text style={styles.detailLabel}>Gross Pay:</Text>
                      <Text style={[styles.detailValue, styles.boldValue]}>₹{parseFloat(selectedPayslip.gross_pay).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                  </View>
                )}

                {/* Deductions */}
                {selectedPayslip.total_deductions && (
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Deductions</Text>
                    {selectedPayslip.professional_tax && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Professional Tax:</Text>
                        <Text style={styles.detailValue}>₹{parseFloat(selectedPayslip.professional_tax).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                      </View>
                    )}
                    {selectedPayslip.provident_fund && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Provident Fund:</Text>
                        <Text style={styles.detailValue}>₹{parseFloat(selectedPayslip.provident_fund).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                      </View>
                    )}
                    {selectedPayslip.income_tax && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Income Tax:</Text>
                        <Text style={styles.detailValue}>₹{parseFloat(selectedPayslip.income_tax).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                      </View>
                    )}
                    <View style={[styles.detailRow, styles.dividerRow]}>
                      <Text style={styles.detailLabel}>Total Deductions:</Text>
                      <Text style={[styles.detailValue, styles.boldValue]}>₹{parseFloat(selectedPayslip.total_deductions).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                  </View>
                )}

                {/* Net Pay */}
                {selectedPayslip.net_pay && (
                  <View style={[styles.modalSection, styles.netPaySection]}>
                    <View style={styles.detailRow}>
                      <Text style={styles.netPayModalLabel}>Net Pay (Take Home):</Text>
                      <Text style={styles.netPayModalValue}>₹{parseFloat(selectedPayslip.net_pay).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                  </View>
                )}

                {/* Modal Actions */}
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.modalButton}
                    onPress={() => {
                      setViewModalVisible(false);
                      handlePreviewPDF(selectedPayslip);
                    }}
                  >
                    <MaterialIcons name="visibility" size={20} color="#fff" />
                    <Text style={styles.modalButtonText}>View PDF</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.modalButton}
                    onPress={() => handleDownload(selectedPayslip)}
                  >
                    <MaterialIcons name="download" size={20} color="#fff" />
                    <Text style={styles.modalButtonText}>Download PDF</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.modalCloseActionButton]}
                    onPress={() => setViewModalVisible(false)}
                  >
                    <Text style={styles.modalCloseActionButtonText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* PDF Preview Modal */}
      <Modal
        visible={pdfModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setPdfModalVisible(false);
          setPdfUri(null);
        }}
      >
        <View style={styles.pdfModalContainer}>
          {/* PDF Header */}
          <View style={styles.pdfModalHeader}>
            <Text style={styles.pdfModalTitle}>Payslip PDF Preview</Text>
            <TouchableOpacity
              style={styles.pdfCloseButton}
              onPress={() => {
                setPdfModalVisible(false);
                setPdfUri(null);
              }}
            >
              <MaterialIcons name="close" size={28} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* PDF Viewer */}
          {pdfLoading ? (
            <View style={styles.pdfLoadingContainer}>
              <ActivityIndicator size="large" color="#1976d2" />
              <Text style={styles.loadingText}>Loading PDF...</Text>
            </View>
          ) : pdfUri ? (
            <WebView
              source={{ uri: pdfUri }}
              style={styles.pdfViewer}
              startInLoadingState={true}
              renderLoading={() => (
                <View style={styles.pdfLoadingContainer}>
                  <ActivityIndicator size="large" color="#1976d2" />
                </View>
              )}
              scalesPageToFit={true}
              scrollEnabled={true}
              allowFileAccess={true}
              originWhitelist={['*']}
              javaScriptEnabled={true}
              mixedContentMode="always"
              onError={(error) => {
                console.error('WebView PDF error:', error);
                showToast('Error loading PDF in viewer.', 'error');
              }}
            />
          ) : (
            <View style={styles.pdfLoadingContainer}>
              <Text style={styles.loadingText}>Unable to load PDF</Text>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  filterSection: {
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
    gap: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
  },
  monthPickerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    gap: 8,
  },
  monthPickerButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1a1a1a',
    flexShrink: 1,
  },
  searchInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 11,
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    color: '#1a1a1a',
  },
  listContent: {
    padding: 16,
  },
  payslipCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
  },
  employeeInfo: {
    flex: 1,
  },
  payslipName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  employeeId: {
    fontSize: 12,
    color: '#999',
  },
  statusBadge: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginLeft: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  cardSection: {
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  value: {
    fontSize: 13,
    color: '#1a1a1a',
    fontWeight: '600',
  },
  valueAmount: {
    fontSize: 14,
    color: '#1976d2',
    fontWeight: '600',
  },
  deductionAmount: {
    color: '#d32f2f',
  },
  netPayRow: {
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#e8e8e8',
    backgroundColor: '#f8f9fa',
    marginLeft: -16,
    marginRight: -16,
    marginBottom: -16,
    paddingLeft: 16,
    paddingRight: 16,
    paddingBottom: 12,
  },
  netPayLabel: {
    fontSize: 14,
    color: '#1a1a1a',
    fontWeight: '700',
  },
  netPayAmount: {
    fontSize: 16,
    color: '#1976d2',
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#e3f2fd',
    gap: 6,
  },
  deleteButton: {
    backgroundColor: '#ffebee',
  },
  deleteButtonText: {
    color: '#d32f2f',
  },
  approveButton: {
    backgroundColor: '#e8f5e9',
  },
  approveButtonText: {
    color: '#22863a',
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1976d2',
  },
  payslipInfo: {
    flex: 1,
  },
  payslipMonth: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  payslipAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1976d2',
  },
  payslipActions: {
    flexDirection: 'row',
    gap: 8,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  modalCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSection: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
  },
  modalSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    color: '#1a1a1a',
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
  },
  dividerRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  boldValue: {
    fontSize: 15,
    color: '#1976d2',
  },
  netPaySection: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    marginHorizontal: -24,
    marginBottom: 0,
    paddingBottom: 16,
    borderBottomWidth: 0,
  },
  netPayModalLabel: {
    fontSize: 15,
    color: '#1a1a1a',
    fontWeight: '700',
  },
  netPayModalValue: {
    fontSize: 18,
    color: '#1976d2',
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  modalButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#1976d2',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  modalCloseActionButton: {
    backgroundColor: '#f5f5f5',
  },
  modalButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  modalCloseActionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  pdfModalContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  pdfModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1976d2',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: Platform.OS === 'ios' ? 20 : 12,
  },
  pdfModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  pdfCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfViewer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  pdfLoadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});

