import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Platform,
  ScrollView,
  FlatList,
  ToastAndroid,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import DatePicker from 'react-native-date-picker';
import { generatePayslip } from '../../api/payslipApi';
import { getEmployees } from '../../api/employeeApi';
import { getPayslipConfigs } from '../../api/payslipApi';
import httpClient from '../../api/httpClient';
import { Picker } from '@react-native-picker/picker';

interface GenerateTabProps {
  onNotify?: any;
  locationId?: string;
}

interface Employee {
  id: number | string;
  name?: string;
  employee_code?: string;
  department?: string;
  payslip_field_config_id?: string;
  [key: string]: any;
}

interface PayslipConfig {
  id: string;
  config_name: string;
  location_id?: string;
  [key: string]: any;
}

export const GenerateTab: React.FC<GenerateTabProps> = ({ onNotify, locationId }): React.ReactElement => {
  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert(type === 'success' ? '✓ Success' : '✗ Error', message);
    }
  };

  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerDate, setPickerDate] = useState(new Date(selectedMonth + '-01'));
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [configs, setConfigs] = useState<PayslipConfig[]>([]);
  const [locationConfigs, setLocationConfigs] = useState<PayslipConfig[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<(string | number)[]>([]);
  const [employeeConfigs, setEmployeeConfigs] = useState<{ [key: string]: string }>({});
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadData();
  }, [locationId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (locationId) {
        params.location_id = locationId;
      }
      
      const [empRes, configRes] = await Promise.all([
        getEmployees(params),
        getPayslipConfigs()
      ]);

      const empList = Array.isArray(empRes.data) ? empRes.data : [];
      const configList = Array.isArray(configRes.data) ? configRes.data : [];

      setEmployees(empList);
      setConfigs(configList);

      // Filter configs by location
      const filteredConfigs = configList.filter((c: PayslipConfig) => {
        if (!locationId) return true;
        return c.location_id === locationId;
      });
      setLocationConfigs(filteredConfigs);

      // Initialize employee configs
      const initialConfigs: { [key: string]: string } = {};
      if (filteredConfigs.length > 0) {
        empList.forEach((emp: Employee) => {
          const empConfigId = emp.payslip_field_config_id;
          const validConfig = empConfigId && filteredConfigs.find((c: PayslipConfig) => c.id === empConfigId)
            ? empConfigId
            : filteredConfigs[0].id;
          initialConfigs[emp.id] = validConfig;
        });
      }
      setEmployeeConfigs(initialConfigs);
    } catch (err) {
      onNotify?.('error', 'Error', 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const toggleEmployee = (empId: string | number) => {
    setSelectedEmployees(prev =>
      prev.includes(empId)
        ? prev.filter(id => id !== empId)
        : [...prev, empId]
    );
  };

  const handleSelectAll = () => {
    const filtered = filteredEmployees.map(e => e.id);
    if (selectedEmployees.length === filtered.length) {
      setSelectedEmployees([]);
    } else {
      setSelectedEmployees(filtered);
    }
  };

  const handleConfigChange = (empId: string | number, configId: string) => {
    setEmployeeConfigs(prev => ({
      ...prev,
      [empId]: configId
    }));
  };

  const isValidUUID = (str: string): boolean => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return Boolean(str && typeof str === 'string' && uuidRegex.test(str));
  };

  const handleMonthChange = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const newDate = `${year}-${month}`;
    setSelectedMonth(newDate);
    setPickerDate(date);
    setShowDatePicker(false);
  };

  const handleGenerate = async () => {
    if (selectedEmployees.length === 0) {
      Alert.alert('Error', 'Please select at least one employee');
      return;
    }

    if (!selectedMonth) {
      Alert.alert('Error', 'Please select a month');
      return;
    }

    // Validate all selected employees have valid configs
    const invalidEmployees = selectedEmployees.filter(empId => {
      const configId = employeeConfigs[empId];
      return !configId || !isValidUUID(configId);
    });

    if (invalidEmployees.length > 0) {
      Alert.alert('Error', 'Please select a valid salary configuration for all selected employees.');
      return;
    }

    setGenerating(true);
    try {
      // Group employees by config
      const configGroups: { [key: string]: (string | number)[] } = {};
      selectedEmployees.forEach(empId => {
        const configId = employeeConfigs[empId];
        if (!configGroups[configId]) {
          configGroups[configId] = [];
        }
        configGroups[configId].push(empId);
      });

      let totalGenerated = 0;
      let totalErrors = 0;

      // Process each group
      for (const [configId, empIds] of Object.entries(configGroups)) {
        if (!configId || !isValidUUID(configId)) {
          onNotify?.('error', 'Error', 'Invalid salary configuration selected.');
          totalErrors += empIds.length;
          continue;
        }

        const payload: any = {
          employee_ids: empIds,
          month: selectedMonth,
          field_config_id: configId
        };

        try {
          const response = await httpClient.post('/payslips/generate-bulk/', payload);
          const data = response.data;
          if (data.generated_count) totalGenerated += data.generated_count;
          if (data.errors_count) totalErrors += data.errors_count;
        } catch (err: any) {
          const errorMsg = err.response?.data?.detail || err.message || 'Failed to generate';
          console.error(`Error generating for config ${configId}:`, errorMsg);
          totalErrors += empIds.length;
        }
      }

      if (totalGenerated > 0) {
        showToast(`Generated ${totalGenerated} payslip(s) successfully.`);
        onNotify?.('success', 'Success', `Generated ${totalGenerated} payslip(s)`);
        setSelectedEmployees([]);
      }

      if (totalErrors > 0) {
        showToast(`${totalErrors} payslip(s) failed to generate.`, 'error');
        onNotify?.('warning', 'Warning', `${totalErrors} payslip(s) failed to generate`);
      }
    } catch (error: any) {
      const msg = error.response?.data?.detail || 'Failed to generate payslips';
      onNotify?.('error', 'Error', msg);
    } finally {
      setGenerating(false);
    }
  };

  const filteredEmployees = employees.filter(emp =>
    (emp.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.employee_code?.toLowerCase().includes(searchTerm.toLowerCase())) ?? false
  );

  return (
    <View style={styles.container}>
      {/* Header with Month and Generate Button */}
      <View style={styles.headerSection}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.monthPickerButton}
            onPress={() => setShowDatePicker(true)}
          >
            <MaterialIcons name="calendar-today" size={20} color="#1976d2" />
            <Text style={styles.monthPickerButtonText}>
              {new Date(selectedMonth + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.generateButton, (generating || selectedEmployees.length === 0 || locationConfigs.length === 0) && styles.generateButtonDisabled]}
            onPress={handleGenerate}
            disabled={generating || selectedEmployees.length === 0 || locationConfigs.length === 0}
          >
            {generating ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <MaterialIcons name="add-circle" size={18} color="#fff" />
                <Text style={styles.generateButtonText}>Generate</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Search and Select All */}
        <View style={styles.controlsRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search employees..."
            placeholderTextColor="#999"
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
          <TouchableOpacity
            style={styles.selectAllButton}
            onPress={handleSelectAll}
          >
            <Text style={styles.selectAllButtonText}>
              {selectedEmployees.length === filteredEmployees.length ? 'Deselect' : 'Select'} All
            </Text>
          </TouchableOpacity>
        </View>

        {/* Selection Counter */}
        <Text style={styles.counterText}>
          {selectedEmployees.length} of {filteredEmployees.length} selected
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1976d2" />
          <Text style={styles.loadingText}>Loading employees...</Text>
        </View>
      ) : locationConfigs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialIcons name="info" size={48} color="#ccc" />
          <Text style={styles.emptyText}>No salary configuration available for this location</Text>
        </View>
      ) : (
        <FlatList
          data={filteredEmployees}
          renderItem={({ item }) => (
            <View style={styles.employeeItem}>
              <TouchableOpacity
                style={styles.checkboxContainer}
                onPress={() => toggleEmployee(item.id)}
              >
                <View style={[styles.checkbox, selectedEmployees.includes(item.id) && styles.checkboxChecked]}>
                  {selectedEmployees.includes(item.id) && (
                    <MaterialIcons name="check" size={16} color="#fff" />
                  )}
                </View>
              </TouchableOpacity>

              <View style={styles.employeeInfo}>
                <Text style={styles.employeeName}>{item.name || `Employee ${item.id}`}</Text>
                {item.employee_code && (
                  <Text style={styles.employeeCode}>{item.employee_code}</Text>
                )}
                {item.department && (
                  <Text style={styles.employeeDept}>{item.department}</Text>
                )}
              </View>

              {selectedEmployees.includes(item.id) && (
                <View style={styles.configDropdownContainer}>
                  <Text style={styles.configLabel}>Config</Text>
                  <View style={styles.pickerWrapper}>
                    <Picker
                      selectedValue={employeeConfigs[item.id] || ''}
                      onValueChange={(value) => handleConfigChange(item.id, value)}
                      style={styles.picker}
                    >
                      {locationConfigs.map((config: PayslipConfig) => (
                        <Picker.Item
                          key={config.id}
                          label={config.config_name}
                          value={config.id}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>
              )}
            </View>
          )}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialIcons name="people" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No employees found</Text>
            </View>
          }
        />
      )}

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
  headerSection: {
    backgroundColor: '#fff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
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
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1976d2',
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    gap: 6,
    minWidth: 100,
  },
  generateButtonDisabled: {
    opacity: 0.6,
  },
  generateButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 11,
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    color: '#1a1a1a',
  },
  selectAllButton: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  selectAllButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  counterText: {
    fontSize: 12,
    color: '#999',
    marginLeft: 4,
  },
  listContent: {
    padding: 8,
  },
  employeeItem: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 8,
    marginHorizontal: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  checkboxContainer: {
    padding: 4,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#1976d2',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  checkboxChecked: {
    backgroundColor: '#1976d2',
    borderColor: '#1976d2',
  },
  employeeInfo: {
    flex: 1,
  },
  employeeName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  employeeCode: {
    fontSize: 12,
    color: '#999',
    marginBottom: 2,
  },
  employeeDept: {
    fontSize: 12,
    color: '#666',
  },
  configDropdownContainer: {
    minWidth: 130,
  },
  configLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#e8e8e8',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#f8f9fa',
  },
  picker: {
    height: 40,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },
});

