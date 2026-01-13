import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Shift {
  id: number | string;
  shift_name?: string;
  name?: string;
  start_time?: string;
  end_time?: string;
  [key: string]: any;
}

interface Site {
  id: number | string;
  site_name?: string;
  name?: string;
  [key: string]: any;
}

interface AssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  formData: {
    shift_id: string;
    site_ids: (number | string)[];
    assignment_from_date: string;
    assignment_to_date: string;
  };
  onFormChange: (data: {
    shift_id: string;
    site_ids: (number | string)[];
    assignment_from_date: string;
    assignment_to_date: string;
  }) => void;
  availableShifts?: Shift[];
  availableSites?: Site[];
  isSubmitting?: boolean;
  onSubmit: () => void;
}

export const AssignmentModal: React.FC<AssignmentModalProps> = (props): React.ReactElement => {
  const {
    isOpen,
    onClose,
    title = 'Assign Shift & Sites',
    formData,
    onFormChange,
    availableShifts = [],
    availableSites = [],
    isSubmitting = false,
    onSubmit,
  } = props;
  const [showFromDatePicker, setShowFromDatePicker] = React.useState(false);
  const [showToDatePicker, setShowToDatePicker] = React.useState(false);

  if (!isOpen) return <></>;

  const handleInputChange = (field: string, value: any) => {
    onFormChange({ ...formData, [field]: value });
  };

  const handleSiteToggle = (siteId: number | string) => {
    // Multiple selection - toggle site in array
    const currentIds = formData.site_ids || [];
    const siteIdStr = String(siteId);
    const isSelected = currentIds.some((id) => String(id) === siteIdStr);
    
    let newSiteIds: (number | string)[];
    if (isSelected) {
      // Remove from selection
      newSiteIds = currentIds.filter((id) => String(id) !== siteIdStr);
    } else {
      // Add to selection
      newSiteIds = [...currentIds, siteId];
    }
    
    onFormChange({
      ...formData,
      site_ids: newSiteIds,
      // Clear shift when sites change to ensure shift compatibility with new sites
      shift_id: '',
    });
  };

  const handleFromDateChange = (event: any, date?: Date) => {
    if (Platform.OS === 'android') {
      setShowFromDatePicker(false);
      if (event.type === 'set' && date) {
        const isoDate = date.toISOString().split('T')[0];
        handleInputChange('assignment_from_date', isoDate);
      }
    } else {
      // iOS - update date immediately, keep picker visible until user dismisses
      if (date) {
        const isoDate = date.toISOString().split('T')[0];
        handleInputChange('assignment_from_date', isoDate);
      }
      if (event.type === 'dismissed') {
        setShowFromDatePicker(false);
      }
    }
  };

  const handleToDateChange = (event: any, date?: Date) => {
    if (Platform.OS === 'android') {
      setShowToDatePicker(false);
      if (event.type === 'set' && date) {
        const isoDate = date.toISOString().split('T')[0];
        handleInputChange('assignment_to_date', isoDate);
      }
    } else {
      // iOS - update date immediately, keep picker visible until user dismisses
      if (date) {
        const isoDate = date.toISOString().split('T')[0];
        handleInputChange('assignment_to_date', isoDate);
      }
      if (event.type === 'dismissed') {
        setShowToDatePicker(false);
      }
    }
  };

  const getFromDate = () => {
    return formData.assignment_from_date ? new Date(formData.assignment_from_date) : new Date();
  };

  const getToDate = () => {
    return formData.assignment_to_date ? new Date(formData.assignment_to_date) : new Date();
  };

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            {/* Site Selection Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Sites</Text>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Select Sites</Text>
                <View style={styles.checkboxGroup}>
                  {availableSites.length > 0 ? (
                    availableSites.map((site) => {
                      const siteIdStr = String(site.id);
                      const isSelected = (formData.site_ids || []).some((id) => String(id) === siteIdStr);
                      return (
                        <TouchableOpacity
                          key={site.id}
                          style={[
                            styles.checkboxOption,
                            isSelected && styles.checkboxOptionSelected,
                          ]}
                          onPress={() => handleSiteToggle(site.id)}
                        >
                          <MaterialIcons
                            name={isSelected ? 'check-box' : 'check-box-outline-blank'}
                            size={22}
                            color={isSelected ? '#1976d2' : '#999'}
                          />
                          <Text
                            style={[
                              styles.checkboxText,
                              isSelected && styles.checkboxTextSelected,
                            ]}
                          >
                            {site.site_name || site.name || `Site ${site.id}`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  ) : (
                    <View style={styles.emptyMessage}>
                      <Text style={styles.emptyMessageText}>No sites available</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            {/* Shift Selection Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Shift</Text>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Select Shift</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={formData.shift_id || ''}
                    onValueChange={(value) => handleInputChange('shift_id', value)}
                    style={styles.picker}
                    enabled={availableShifts.length > 0}
                  >
                    <Picker.Item label="No Shift" value="" />
                    {availableShifts.map((shift) => (
                      <Picker.Item
                        key={shift.id}
                        label={`${shift.shift_name || shift.name || `Shift ${shift.id}`} (${shift.start_time || '—'} - ${shift.end_time || '—'})`}
                        value={String(shift.id)}
                      />
                    ))}
                  </Picker>
                </View>
              </View>
            </View>

            {/* Date Range Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Date Range</Text>
              <View style={styles.dateRangeContainer}>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>From</Text>
                  <TouchableOpacity
                    style={[
                      styles.dateButton,
                      !formData.shift_id && styles.dateButtonDisabled,
                    ]}
                    onPress={() => formData.shift_id && setShowFromDatePicker(true)}
                    disabled={!formData.shift_id}
                  >
                    <Text
                      style={[
                        styles.dateButtonText,
                        !formData.shift_id && styles.dateButtonTextDisabled,
                      ]}
                    >
                      {formData.assignment_from_date || 'Select date'}
                    </Text>
                    <MaterialIcons
                      name="calendar-today"
                      size={20}
                      color={formData.shift_id ? '#666' : '#ccc'}
                    />
                  </TouchableOpacity>
                  <Text style={styles.helpText}>
                    {formData.shift_id ? 'Effective from this date' : 'Select a shift first'}
                  </Text>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>To</Text>
                  <TouchableOpacity
                    style={[
                      styles.dateButton,
                      !formData.shift_id && styles.dateButtonDisabled,
                    ]}
                    onPress={() => formData.shift_id && setShowToDatePicker(true)}
                    disabled={!formData.shift_id}
                  >
                    <Text
                      style={[
                        styles.dateButtonText,
                        !formData.shift_id && styles.dateButtonTextDisabled,
                      ]}
                    >
                      {formData.assignment_to_date || 'Select date'}
                    </Text>
                    <MaterialIcons
                      name="calendar-today"
                      size={20}
                      color={formData.shift_id ? '#666' : '#ccc'}
                    />
                  </TouchableOpacity>
                  <Text style={styles.helpText}>
                    {formData.shift_id ? 'Effective until this date' : 'Select a shift first'}
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Date Pickers */}
          {showFromDatePicker && (
            <DateTimePicker
              value={getFromDate()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={handleFromDateChange}
            />
          )}

          {showToDatePicker && (
            <DateTimePicker
              value={getToDate()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={handleToDateChange}
            />
          )}

          {/* Modal Actions */}
          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
              disabled={isSubmitting}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
              onPress={onSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitButtonText}>Assign</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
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
  modalScroll: {
    maxHeight: 500,
  },
  section: {
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 16,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4a4a4a',
    marginBottom: 8,
  },
  checkboxGroup: {
    gap: 8,
  },
  checkboxOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e8e8e8',
    gap: 12,
  },
  checkboxOptionSelected: {
    backgroundColor: '#e3f2fd',
    borderColor: '#1976d2',
  },
  checkboxText: {
    fontSize: 15,
    color: '#666',
    flex: 1,
  },
  checkboxTextSelected: {
    color: '#1976d2',
    fontWeight: '600',
  },
  emptyMessage: {
    padding: 16,
    alignItems: 'center',
  },
  emptyMessageText: {
    fontSize: 14,
    color: '#999',
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#e8e8e8',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f8f9fa',
  },
  picker: {
    height: 50,
  },
  dateRangeContainer: {
    gap: 16,
  },
  dateButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  dateButtonDisabled: {
    backgroundColor: '#f5f5f5',
    borderColor: '#e0e0e0',
  },
  dateButtonText: {
    fontSize: 15,
    color: '#1a1a1a',
  },
  dateButtonTextDisabled: {
    color: '#999',
  },
  helpText: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    fontStyle: 'italic',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e8e8e8',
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
  submitButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#1976d2',
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});

export default AssignmentModal;

