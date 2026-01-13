import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  ScrollView,
  Platform,
  ToastAndroid,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import {
  getPayslipConfigs,
  createPayslipConfig,
  updatePayslipConfig,
  deletePayslipConfig,
} from '../../api/payslipApi';

interface PayslipConfig {
  id: number | string;
  config_name?: string;
  [key: string]: any;
}

interface ConfigsTabProps {
  onNotify?: any;
  locationId?: string;
}

export const ConfigsTab: React.FC<ConfigsTabProps> = ({ onNotify, locationId }): React.ReactElement => {
  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert(type === 'success' ? '✓ Success' : '✗ Error', message);
    }
  };

  const [configs, setConfigs] = useState<PayslipConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [form, setForm] = useState<{ id: any; config_name: string }>({ id: null, config_name: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadConfigs();
  }, [locationId]);

  const loadConfigs = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (locationId) {
        params.location_id = locationId;
      }
      const res = await getPayslipConfigs(params);
      setConfigs(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      onNotify?.('error', 'Configs', 'Failed to load payslip configs', undefined, { durationMs: 4000 });
      setConfigs([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadConfigs();
    setRefreshing(false);
  };

  const openCreateModal = () => {
    setForm({ id: null, config_name: '' });
    setModalMode('create');
    setShowModal(true);
  };

  const openEditModal = (config: PayslipConfig) => {
    setForm({ id: config.id, config_name: config.config_name || '' });
    setModalMode('edit');
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.config_name.trim()) {
      Alert.alert('Validation', 'Config name is required');
      return;
    }

    setSubmitting(true);
    try {
      if (modalMode === 'create') {
        await createPayslipConfig({ config_name: form.config_name.trim() });
        showToast('Payslip config has been created successfully.');
        onNotify?.('success', 'Config Created', 'Payslip config has been created.');
      } else {
        await updatePayslipConfig(form.id, { config_name: form.config_name.trim() });
        showToast('Payslip config has been updated successfully.');
        onNotify?.('success', 'Config Updated', 'Payslip config has been updated.');
      }
      setShowModal(false);
      loadConfigs();
    } catch (err: any) {
      const message = err.response?.data?.detail || err.response?.data?.error || 'Failed to save config';
      onNotify?.('error', 'Save Failed', message, undefined, { durationMs: 5000 });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (config: PayslipConfig) => {
    Alert.alert('Delete Config', `Delete "${config.config_name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePayslipConfig(config.id);
            showToast('Payslip config has been deleted successfully.');
            onNotify?.('success', 'Config Deleted', 'Payslip config has been deleted.');
            loadConfigs();
          } catch (err: any) {
            showToast('Unable to delete config.', 'error');
            onNotify?.('error', 'Delete Failed', 'Unable to delete config.', undefined, { durationMs: 5000 });
          }
        },
      },
    ]);
  };

  const renderConfig = ({ item }: { item: PayslipConfig }): React.ReactElement => (
    <View style={styles.configCard}>
      <View style={styles.configInfo}>
        <Text style={styles.configName}>{item.config_name || 'Unnamed Config'}</Text>
        {item.created_at && (
          <Text style={styles.configDate}>
            Created: {new Date(item.created_at).toLocaleDateString()}
          </Text>
        )}
      </View>
      <View style={styles.configActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openEditModal(item)}
        >
          <MaterialIcons name="edit" size={18} color="#1976d2" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => handleDelete(item)}
        >
          <MaterialIcons name="delete" size={18} color="#d32f2f" />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading && configs.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1976d2" />
        <Text style={styles.loadingText}>Loading configs...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={configs}
        renderItem={renderConfig}
        keyExtractor={(item) => String(item.id)}
        onRefresh={onRefresh}
        refreshing={refreshing}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="settings" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No payslip configs found</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={openCreateModal}>
              <Text style={styles.emptyButtonText}>Create First Config</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <TouchableOpacity style={styles.fab} onPress={openCreateModal}>
        <MaterialIcons name="add" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Config Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {modalMode === 'create' ? 'Create Config' : 'Edit Config'}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Config Name *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Enter config name"
                  value={form.config_name}
                  onChangeText={(t) => setForm({ ...form, config_name: t })}
                />
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setShowModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, submitting && styles.saveButtonDisabled]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {modalMode === 'create' ? 'Create' : 'Update'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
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
  listContent: {
    padding: 16,
  },
  configCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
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
  configInfo: {
    flex: 1,
  },
  configName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  configDate: {
    fontSize: 12,
    color: '#999',
  },
  configActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    backgroundColor: '#ffebee',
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
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: '#1976d2',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1976d2',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#1976d2',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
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
    maxHeight: '80%',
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
  modalScroll: {
    maxHeight: 400,
  },
  formGroup: {
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4a4a4a',
    marginBottom: 8,
  },
  formInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 14,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  cancelButton: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  saveButton: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#1976d2',
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});

