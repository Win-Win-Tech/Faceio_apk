import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
  Platform,
  ToastAndroid,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { createShift, updateShift, deleteShift } from '../../api/shiftApi';

interface Shift {
  id: number | string;
  shift_name: string;
  start_time: string;
  end_time: string;
  grace_timing?: number;
  [key: string]: any;
}

interface ShiftsTabProps {
  onNotify?: any;
  shifts: Shift[];
  refreshShifts: () => Promise<void>;
  refreshAll: () => void;
}

export const ShiftsTab: React.FC<ShiftsTabProps> = ({ 
  onNotify, 
  shifts,
  refreshShifts,
  refreshAll
}): React.ReactElement => {
  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert(type === 'success' ? '✓ Success' : '✗ Error', message);
    }
  };

  const [showShiftModal, setShowShiftModal] = useState(false);
  const [shiftModalMode, setShiftModalMode] = useState<'create' | 'edit'>('create');
  const [shiftForm, setShiftForm] = useState({
    id: null as string | number | null,
    shift_name: '',
    start_time: '',
    end_time: '',
    grace_timing: 30,
  });
  const [shiftSubmitting, setShiftSubmitting] = useState(false);
  const [shiftErrors, setShiftErrors] = useState<Record<string, string>>({});

  const openCreateShiftModal = () => {
    setShiftForm({ id: null, shift_name: '', start_time: '', end_time: '', grace_timing: 30 });
    setShiftErrors({});
    setShiftModalMode('create');
    setShowShiftModal(true);
  };

  const openEditShiftModal = (shift: Shift) => {
    setShiftForm({
      id: shift.id,
      shift_name: shift.shift_name || '',
      start_time: shift.start_time || '',
      end_time: shift.end_time || '',
      grace_timing: shift.grace_timing || 30,
    });
    setShiftErrors({});
    setShiftModalMode('edit');
    setShowShiftModal(true);
  };

  const validateShift = () => {
    const next: Record<string, string> = {};
    if (!shiftForm.shift_name.trim()) next.shift_name = 'Shift name is required';
    if (!shiftForm.start_time) next.start_time = 'Start time is required';
    if (!shiftForm.end_time) next.end_time = 'End time is required';
    setShiftErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleShiftSubmit = async () => {
    if (!validateShift()) return;

    setShiftSubmitting(true);
    try {
      const payload = {
        shift_name: shiftForm.shift_name.trim(),
        start_time: shiftForm.start_time,
        end_time: shiftForm.end_time,
        grace_timing: shiftForm.grace_timing || 30,
      };

      if (shiftModalMode === 'create') {
        await createShift(payload);
        showToast('Shift has been created successfully.');
        onNotify?.('success', 'Shift Created', 'Shift has been created.');
      } else {
        if (shiftForm.id !== null) {
          await updateShift(shiftForm.id, payload);
          showToast('Shift has been updated successfully.');
          onNotify?.('success', 'Shift Updated', 'Shift has been updated.');
        }
      }
      setShowShiftModal(false);
      await refreshShifts();
      refreshAll();
    } catch (error) {
      onNotify?.('error', 'Save Failed', 'Unable to save shift.', undefined, { durationMs: 5000 });
    } finally {
      setShiftSubmitting(false);
    }
  };

  const handleShiftDelete = (shift: Shift) => {
    Alert.alert(
      'Delete Shift',
      `Are you sure you want to delete "${shift.shift_name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteShift(shift.id);
              showToast('Shift has been deleted successfully.');
              onNotify?.('success', 'Shift Deleted', 'Shift has been deleted.');
              await refreshShifts();
              refreshAll();
            } catch (error) {
              showToast('Unable to delete shift.', 'error');
              onNotify?.('error', 'Delete Failed', 'Unable to delete shift.', undefined, { durationMs: 5000 });
            }
          },
        },
      ]
    );
  };

  const renderShift = ({ item }: { item: Shift }): React.ReactElement => (
    <View style={styles.shiftCard}>
      <View style={styles.shiftLeft}>
        <View style={styles.shiftIcon}>
          <MaterialIcons name="schedule" size={24} color="#1976d2" />
        </View>
        <View style={styles.shiftInfo}>
          <Text style={styles.shiftName}>{item.shift_name}</Text>
          <View style={styles.shiftTime}>
            <MaterialIcons name="access-time" size={14} color="#666" />
            <Text style={styles.shiftTimeText}>
              {item.start_time} - {item.end_time}
            </Text>
          </View>
          {item.grace_timing && (
            <Text style={styles.shiftGrace}>Grace time: {item.grace_timing} minutes</Text>
          )}
        </View>
      </View>
      <View style={styles.shiftActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openEditShiftModal(item)}
        >
          <MaterialIcons name="edit" size={18} color="#1976d2" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteActionButton]}
          onPress={() => handleShiftDelete(item)}
        >
          <MaterialIcons name="delete" size={18} color="#d32f2f" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {shifts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialIcons name="schedule" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No shifts found</Text>
          <Text style={styles.emptyText}>Add your first shift to get started</Text>
          <TouchableOpacity style={styles.emptyButton} onPress={openCreateShiftModal}>
            <MaterialIcons name="add" size={20} color="#fff" />
            <Text style={styles.emptyButtonText}>Add First Shift</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={shifts}
          renderItem={renderShift}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={openCreateShiftModal}>
        <MaterialIcons name="add" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Shift Modal */}
      <Modal
        visible={showShiftModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowShiftModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {shiftModalMode === 'create' ? 'Create Shift' : 'Edit Shift'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {shiftModalMode === 'create'
                    ? 'Add a new shift schedule'
                    : 'Update shift details'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowShiftModal(false)}
              >
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Shift Name *</Text>
              <View
                style={[
                  styles.formInputContainer,
                  shiftErrors.shift_name && styles.formInputError,
                ]}
              >
                <MaterialIcons
                  name="schedule"
                  size={20}
                  color={shiftErrors.shift_name ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g., Morning Shift"
                  value={shiftForm.shift_name}
                  onChangeText={(text) => {
                    setShiftForm((p) => ({ ...p, shift_name: text }));
                    setShiftErrors({});
                  }}
                  autoFocus
                />
              </View>
              {shiftErrors.shift_name && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={14} color="#d32f2f" />
                  <Text style={styles.errorText}>{shiftErrors.shift_name}</Text>
                </View>
              )}
            </View>

            <View style={styles.formRow}>
              <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.formLabel}>Start Time *</Text>
                <View
                  style={[
                    styles.formInputContainer,
                    shiftErrors.start_time && styles.formInputError,
                  ]}
                >
                  <MaterialIcons
                    name="access-time"
                    size={20}
                    color={shiftErrors.start_time ? '#d32f2f' : '#999'}
                    style={styles.formInputIcon}
                  />
                  <TextInput
                    style={styles.formInput}
                    placeholder="09:00"
                    value={shiftForm.start_time}
                    onChangeText={(text) => {
                      setShiftForm((p) => ({ ...p, start_time: text }));
                      setShiftErrors({});
                    }}
                  />
                </View>
                {shiftErrors.start_time && (
                  <View style={styles.errorContainer}>
                    <MaterialIcons name="error" size={14} color="#d32f2f" />
                    <Text style={styles.errorText}>{shiftErrors.start_time}</Text>
                  </View>
                )}
              </View>

              <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.formLabel}>End Time *</Text>
                <View
                  style={[
                    styles.formInputContainer,
                    shiftErrors.end_time && styles.formInputError,
                  ]}
                >
                  <MaterialIcons
                    name="access-time"
                    size={20}
                    color={shiftErrors.end_time ? '#d32f2f' : '#999'}
                    style={styles.formInputIcon}
                  />
                  <TextInput
                    style={styles.formInput}
                    placeholder="17:00"
                    value={shiftForm.end_time}
                    onChangeText={(text) => {
                      setShiftForm((p) => ({ ...p, end_time: text }));
                      setShiftErrors({});
                    }}
                  />
                </View>
                {shiftErrors.end_time && (
                  <View style={styles.errorContainer}>
                    <MaterialIcons name="error" size={14} color="#d32f2f" />
                    <Text style={styles.errorText}>{shiftErrors.end_time}</Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Grace Time (minutes)</Text>
              <View style={styles.formInputContainer}>
                <MaterialIcons name="timer" size={20} color="#999" style={styles.formInputIcon} />
                <TextInput
                  style={styles.formInput}
                  placeholder="30"
                  value={String(shiftForm.grace_timing || 30)}
                  onChangeText={(text) => {
                    setShiftForm((p) => ({ ...p, grace_timing: parseInt(text) || 30 }));
                  }}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setShowShiftModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, shiftSubmitting && styles.saveButtonDisabled]}
                onPress={handleShiftSubmit}
                disabled={shiftSubmitting}
              >
                {shiftSubmitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <MaterialIcons
                      name={shiftModalMode === 'create' ? 'add' : 'check'}
                      size={20}
                      color="#fff"
                    />
                    <Text style={styles.saveButtonText}>
                      {shiftModalMode === 'create' ? 'Create' : 'Update'}
                    </Text>
                  </>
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
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    marginBottom: 24,
  },
  emptyButton: {
    flexDirection: 'row',
    backgroundColor: '#1976d2',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
  shiftCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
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
  shiftLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  shiftIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e3f2fd',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  shiftInfo: {
    flex: 1,
  },
  shiftName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 6,
  },
  shiftTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  shiftTimeText: {
    fontSize: 14,
    color: '#666',
  },
  shiftGrace: {
    fontSize: 12,
    color: '#999',
  },
  shiftActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActionButton: {
    backgroundColor: '#ffebee',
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
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  modalCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formGroup: {
    marginBottom: 20,
  },
  formRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4a4a4a',
    marginBottom: 8,
  },
  formInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e8e8e8',
    paddingHorizontal: 16,
  },
  formInputError: {
    borderColor: '#d32f2f',
    backgroundColor: '#ffebee',
  },
  formInputIcon: {
    marginRight: 12,
  },
  formInput: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a1a',
    paddingVertical: 14,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  errorText: {
    flex: 1,
    color: '#d32f2f',
    fontSize: 12,
    fontWeight: '500',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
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
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#1976d2',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#1976d2',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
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

