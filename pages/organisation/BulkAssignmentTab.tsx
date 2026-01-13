import React, { useCallback, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  ScrollView,
  Alert,
  Platform,
  FlatList,
  ToastAndroid,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getEmployees } from '../../api/employeeApi';
import { bulkCreateAssignments } from '../../api/assignmentApi';
import { getShifts } from '../../api/shiftApi';
import { useAuthContext } from '../../contexts/AuthContext';

interface Employee {
  id: number | string;
  name: string;
  [key: string]: any;
}

interface Location {
  id: number | string;
  name: string;
  [key: string]: any;
}

interface Site {
  id: number | string;
  site_name: string;
  location?: number | string;
  shift_ids?: number[];
  shifts?: any[];
  [key: string]: any;
}

interface Shift {
  id: number | string;
  shift_name: string;
  start_time: string;
  end_time: string;
  [key: string]: any;
}

interface BulkAssignmentTabProps {
  onNotify?: any;
  locations: Location[];
  sites: Site[];
  shifts: Shift[];
  refreshAll: () => void;
}

export const BulkAssignmentTab: React.FC<BulkAssignmentTabProps> = ({ 
  onNotify, 
  locations,
  sites,
  shifts,
  refreshAll
}): React.ReactElement => {
  const { locationId } = useAuthContext();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [showDatePicker, setShowDatePicker] = useState<'from' | 'to' | null>(null);
  const [pickerDate, setPickerDate] = useState<Date>(new Date());
  const [localShifts, setLocalShifts] = useState<Shift[]>(shifts || []);

  const [bulkAssignForm, setBulkAssignForm] = useState({
    employee_ids: [] as number[],
    shift_id: '',
    location_id: locationId ? String(locationId) : '',
    site_ids: [] as number[],
    assignment_from_date: new Date().toISOString().split('T')[0],
    assignment_to_date: new Date().toISOString().split('T')[0],
  });
  const [bulkAssignSubmitting, setBulkAssignSubmitting] = useState(false);
  const [bulkAssignErrors, setBulkAssignErrors] = useState<Record<string, string>>({});


  useEffect(() => {
    if (bulkAssignForm.location_id) {
      getEmployees({ location_id: bulkAssignForm.location_id })
        .then((res) => {
          if (Array.isArray(res.data)) {
            setEmployees(res.data);
          } else {
            setEmployees([]);
          }
        })
        .catch(() => setEmployees([]));
    } else {
      setEmployees([]);
    }
  }, [bulkAssignForm.location_id]);

  // Load shifts for selected location
  useEffect(() => {
    const loadShiftsForLocation = async () => {
      try {
        const params = bulkAssignForm.location_id 
          ? { location_id: bulkAssignForm.location_id } 
          : (locationId ? { location_id: locationId } : {});
        const res = await getShifts(params);
        if (Array.isArray(res.data)) {
          setLocalShifts(res.data);
        }
      } catch (error) {
        console.error('Failed to load shifts for location:', error);
        setLocalShifts([]);
      }
    };
    loadShiftsForLocation();
  }, [bulkAssignForm.location_id, locationId]);

  // Update local shifts when props change
  useEffect(() => {
    setLocalShifts(shifts || []);
  }, [shifts]);

  const assignmentSites = useMemo(() => {
    if (bulkAssignForm.location_id) {
      return sites.filter((site) => String(site.location) === String(bulkAssignForm.location_id));
    }
    return [];
  }, [bulkAssignForm.location_id, sites]);

  const availableBulkShifts = useMemo(() => {
    if (bulkAssignForm.site_ids.length > 0) {
      const selected = new Set(bulkAssignForm.site_ids.map(id => String(id)));
      const shiftIds = new Set();
      sites.forEach((site) => {
        if (selected.has(String(site.id))) {
          if (Array.isArray(site.shifts) && site.shifts.length > 0) {
            site.shifts.forEach((s: any) => shiftIds.add(s.id));
          } else if (Array.isArray(site.shift_ids) && site.shift_ids.length > 0) {
            site.shift_ids.forEach((id: number) => shiftIds.add(id));
          }
        }
      });
      return localShifts.filter((s) => shiftIds.has(s.id));
    }

    if (bulkAssignForm.location_id) {
      const shiftIds = new Set();
      sites.forEach((site) => {
        if (String(site.location) === String(bulkAssignForm.location_id)) {
          if (Array.isArray(site.shifts) && site.shifts.length > 0) {
            site.shifts.forEach((s: any) => shiftIds.add(s.id));
          } else if (Array.isArray(site.shift_ids) && site.shift_ids.length > 0) {
            site.shift_ids.forEach((id: number) => shiftIds.add(id));
          }
        }
      });
      if (shiftIds.size > 0) return localShifts.filter((s) => shiftIds.has(s.id));
    }

    return localShifts;
  }, [bulkAssignForm.location_id, bulkAssignForm.site_ids, localShifts, sites]);

  useEffect(() => {
    setBulkAssignForm((prev) => {
      if (!Array.isArray(prev.employee_ids) || prev.employee_ids.length === 0) return prev;
      const available = new Set(employees.map((e) => Number(e.id)));
      const filtered = prev.employee_ids.filter((id) => available.has(id));
      if (filtered.length === prev.employee_ids.length) return prev;
      return { ...prev, employee_ids: filtered };
    });
  }, [employees]);

  const validateBulkAssignment = () => {
    const next: Record<string, string> = {};
    if (bulkAssignForm.employee_ids.length === 0) next.employee_ids = 'Select at least one employee';
    if (!bulkAssignForm.location_id) next.location_id = 'Select a location';
    setBulkAssignErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleBulkAssignSubmit = async () => {
    if (!validateBulkAssignment()) return;

    setBulkAssignSubmitting(true);
    try {
      await bulkCreateAssignments({
        employee_ids: bulkAssignForm.employee_ids,
        shift_id: bulkAssignForm.shift_id || null,
        location_id: bulkAssignForm.location_id,
        site_ids: bulkAssignForm.site_ids.length > 0 ? bulkAssignForm.site_ids : null,
        assignment_from_date: bulkAssignForm.assignment_from_date || null,
        assignment_to_date: bulkAssignForm.assignment_to_date || null,
      });

      // Build detailed success message
      let messageDetails = `${bulkAssignForm.employee_ids.length} employee${bulkAssignForm.employee_ids.length !== 1 ? 's' : ''} assigned`;
      
      if (bulkAssignForm.site_ids.length > 0) {
        const selectedSite = assignmentSites.find(s => String(s.id) === String(bulkAssignForm.site_ids[0]));
        if (selectedSite) {
          messageDetails += ` to ${selectedSite.site_name}`;
        }
      }

      if (bulkAssignForm.shift_id) {
        const selectedShift = availableBulkShifts.find(s => String(s.id) === String(bulkAssignForm.shift_id));
        if (selectedShift) {
          messageDetails += ` for ${selectedShift.shift_name} shift`;
        }
      }

      messageDetails += ` from ${bulkAssignForm.assignment_from_date} to ${bulkAssignForm.assignment_to_date}`;

      // Show toast message
      if (Platform.OS === 'android') {
        ToastAndroid.show(messageDetails, ToastAndroid.LONG);
      } else {
        Alert.alert('Success', messageDetails);
      }

      // Also call onNotify if available
      onNotify?.(
        'success',
        'Assignments Created',
        messageDetails
      );

      setBulkAssignForm({
        employee_ids: [],
        shift_id: '',
        location_id: locationId ? String(locationId) : '',
        site_ids: [],
        assignment_from_date: new Date().toISOString().split('T')[0],
        assignment_to_date: new Date().toISOString().split('T')[0],
      });
      refreshAll();
    } catch (error) {
      // Show error toast
      const errorMsg = 'Unable to create assignments';
      if (Platform.OS === 'android') {
        ToastAndroid.show(errorMsg, ToastAndroid.LONG);
      } else {
        Alert.alert('Error', errorMsg);
      }
      
      onNotify?.('error', 'Bulk Assignment Failed', errorMsg, undefined, { durationMs: 5000 });
    } finally {
      setBulkAssignSubmitting(false);
    }
  };

  const handleEmployeeToggle = (employeeId: number) => {
    setBulkAssignForm((prev) => {
      const numEmployeeId = Number(employeeId);
      const isSelected = prev.employee_ids.includes(numEmployeeId);
      return {
        ...prev,
        employee_ids: isSelected
          ? prev.employee_ids.filter((id) => id !== numEmployeeId)
          : [...prev.employee_ids, numEmployeeId],
      };
    });
  };

  const handleSelectAllEmployees = () => {
    if (employees.length === 0) return;
    const allSelected = employees.every((emp) => bulkAssignForm.employee_ids.includes(Number(emp.id)));
    setBulkAssignForm((prev) => ({
      ...prev,
      employee_ids: allSelected ? [] : employees.map((e) => Number(e.id)),
    }));
  };

  const handleSiteToggle = (siteId: number | string) => {
    setBulkAssignForm((prev) => {
      const stringSiteId = String(siteId);
      const isSelected = prev.site_ids.some(id => String(id) === stringSiteId);
      return {
        ...prev,
        site_ids: isSelected ? [] : [siteId as any],
        shift_id: '', // Reset shift selection when site changes
      };
    });
  };

  const allEmployeesSelected = employees.length > 0 && employees.every((emp) => bulkAssignForm.employee_ids.includes(Number(emp.id)));
  const someEmployeesSelected = bulkAssignForm.employee_ids.length > 0 && !allEmployeesSelected;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.formCard}>
        <Text style={styles.sectionTitle}>Bulk Assignment</Text>

        {/* Location */}
        <View style={styles.formGroup}>
          <Text style={styles.formLabel}>Location *</Text>
          <View
            style={[
              styles.pickerWrapper,
              bulkAssignErrors.location_id && styles.formInputError,
            ]}
          >
            <MaterialIcons name="location-on" size={20} color={bulkAssignErrors.location_id ? '#d32f2f' : '#999'} style={styles.pickerIcon} />
            <Picker
              selectedValue={bulkAssignForm.location_id}
              onValueChange={(value) => {
                setBulkAssignForm((p) => ({
                  ...p,
                  location_id: String(value),
                  employee_ids: [],
                  site_ids: [],
                  shift_id: '',
                }));
                setBulkAssignErrors({});
              }}
              style={styles.picker}
              enabled={locationId === null || locationId === undefined}
            >
              <Picker.Item label="Select location" value="" />
              {locations.map((loc) => (
                <Picker.Item key={String(loc.id)} label={loc.name} value={String(loc.id)} />
              ))}
            </Picker>
          </View>
          {bulkAssignErrors.location_id && (
            <Text style={styles.errorText}>{bulkAssignErrors.location_id}</Text>
          )}
        </View>

        {/* Sites */}
        <View style={styles.formGroup}>
          <Text style={styles.formLabel}>Select Site (optional)</Text>
          {bulkAssignForm.location_id ? (
            assignmentSites.length > 0 ? (
              <View style={styles.checkboxContainer}>
                {assignmentSites.map((site) => (
                  <TouchableOpacity
                    key={String(site.id)}
                    style={[
                      styles.checkboxOption,
                      bulkAssignForm.site_ids.some(id => String(id) === String(site.id)) && styles.checkboxOptionSelected,
                    ]}
                    onPress={() => {
                      console.log('Site toggle pressed:', site.id);
                      handleSiteToggle(site.id);
                    }}
                    activeOpacity={0.6}
                  >
                    <MaterialIcons
                      name={bulkAssignForm.site_ids.some(id => String(id) === String(site.id)) ? 'check-box' : 'check-box-outline-blank'}
                      size={22}
                      color={bulkAssignForm.site_ids.some(id => String(id) === String(site.id)) ? '#1976d2' : '#999'}
                    />
                    <Text
                      style={[
                        styles.checkboxOptionText,
                        bulkAssignForm.site_ids.some(id => String(id) === String(site.id)) && styles.checkboxOptionTextSelected,
                      ]}
                    >
                      {site.site_name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyText}>No sites available</Text>
            )
          ) : (
            <Text style={styles.emptyText}>Select location first</Text>
          )}
        </View>

        {/* Employees */}
        <View style={styles.formGroup}>
          <Text style={styles.formLabel}>Select Employees *</Text>
          {bulkAssignForm.location_id ? (
            employees.length > 0 ? (
              <View style={styles.checkboxContainer}>
                <TouchableOpacity
                  style={[
                    styles.checkboxOption,
                    (allEmployeesSelected || someEmployeesSelected) && styles.checkboxOptionSelected,
                  ]}
                  onPress={() => {
                    console.log('Select all pressed');
                    handleSelectAllEmployees();
                  }}
                  activeOpacity={0.6}
                >
                  <MaterialIcons
                    name={
                      allEmployeesSelected
                        ? 'check-box'
                        : someEmployeesSelected
                        ? 'indeterminate-check-box'
                        : 'check-box-outline-blank'
                    }
                    size={22}
                    color={allEmployeesSelected || someEmployeesSelected ? '#1976d2' : '#999'}
                  />
                  <Text style={[styles.checkboxOptionText, { fontWeight: '600' }]}>All</Text>
                </TouchableOpacity>
                {employees.map((emp) => (
                  <TouchableOpacity
                    key={String(emp.id)}
                    style={[
                      styles.checkboxOption,
                      bulkAssignForm.employee_ids.some(id => Number(id) === Number(emp.id)) && styles.checkboxOptionSelected,
                    ]}
                    onPress={() => {
                      console.log('Employee toggle pressed:', emp.id);
                      handleEmployeeToggle(Number(emp.id));
                    }}
                    activeOpacity={0.6}
                  >
                    <MaterialIcons
                      name={
                        bulkAssignForm.employee_ids.some(id => Number(id) === Number(emp.id))
                          ? 'check-box'
                          : 'check-box-outline-blank'
                      }
                      size={22}
                      color={
                        bulkAssignForm.employee_ids.some(id => Number(id) === Number(emp.id))
                          ? '#1976d2'
                          : '#999'
                      }
                    />
                    <Text
                      style={[
                        styles.checkboxOptionText,
                        bulkAssignForm.employee_ids.some(id => Number(id) === Number(emp.id)) && styles.checkboxOptionTextSelected,
                      ]}
                    >
                      {emp.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyText}>No employees found</Text>
            )
          ) : (
            <Text style={styles.emptyText}>Select location first</Text>
          )}
          {bulkAssignErrors.employee_ids && (
            <Text style={styles.errorText}>{bulkAssignErrors.employee_ids}</Text>
          )}
        </View>

        {/* Shift */}
        <View style={styles.formGroup}>
          <Text style={styles.formLabel}>Shift</Text>
          <View style={styles.pickerWrapper}>
            <MaterialIcons name="schedule" size={20} color="#999" style={styles.pickerIcon} />
            <Picker
              selectedValue={bulkAssignForm.shift_id}
              onValueChange={(value) => setBulkAssignForm((p) => ({ ...p, shift_id: String(value) }))}
              style={styles.picker}
            >
              <Picker.Item label="Select shift (optional)" value="" />
              {availableBulkShifts.map((shift) => (
                <Picker.Item
                  key={String(shift.id)}
                  label={`${shift.shift_name} (${shift.start_time} - ${shift.end_time})`}
                  value={String(shift.id)}
                />
              ))}
            </Picker>
          </View>
        </View>

        {/* Dates */}
        <View style={styles.formRow}>
          <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
            <Text style={styles.formLabel}>From Date</Text>
            <TouchableOpacity
              style={styles.dateInputContainer}
              onPress={() => {
                const currentDate = bulkAssignForm.assignment_from_date
                  ? new Date(bulkAssignForm.assignment_from_date)
                  : new Date();
                setPickerDate(currentDate);
                setShowDatePicker('from');
              }}
            >
              <MaterialIcons name="event" size={20} color="#999" />
              <Text style={[
                styles.dateInputText,
                bulkAssignForm.assignment_from_date && styles.dateInputTextSelected
              ]}>
                {bulkAssignForm.assignment_from_date || 'Select date'}
              </Text>
            </TouchableOpacity>
            <Text style={styles.helperText}>Effective from this date</Text>
          </View>

          <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
            <Text style={styles.formLabel}>To Date</Text>
            <TouchableOpacity
              style={styles.dateInputContainer}
              onPress={() => {
                const currentDate = bulkAssignForm.assignment_to_date
                  ? new Date(bulkAssignForm.assignment_to_date)
                  : new Date();
                setPickerDate(currentDate);
                setShowDatePicker('to');
              }}
            >
              <MaterialIcons name="event" size={20} color="#999" />
              <Text style={[
                styles.dateInputText,
                bulkAssignForm.assignment_to_date && styles.dateInputTextSelected
              ]}>
                {bulkAssignForm.assignment_to_date || 'Select date'}
              </Text>
            </TouchableOpacity>
            <Text style={styles.helperText}>Effective until this date</Text>
          </View>
        </View>

        {/* Date Picker */}
        {showDatePicker && (
          <DateTimePicker
            value={pickerDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(event: any, date?: Date) => {
              if (Platform.OS === 'android') setShowDatePicker(null);
              if (!date) return;
              setPickerDate(date);
              const dateString = date.toISOString().split('T')[0];
              if (showDatePicker === 'from') {
                setBulkAssignForm((p) => ({ ...p, assignment_from_date: dateString }));
              } else if (showDatePicker === 'to') {
                setBulkAssignForm((p) => ({ ...p, assignment_to_date: dateString }));
              }
              if (Platform.OS === 'ios') {
                setShowDatePicker(null);
              }
            }}
          />
        )}

        {/* Submit Button */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setBulkAssignForm({
                employee_ids: [],
                shift_id: '',
                location_id: locationId ? String(locationId) : '',
                site_ids: [],
                assignment_from_date: new Date().toISOString().split('T')[0],
                assignment_to_date: new Date().toISOString().split('T')[0],
              });
            }}
          >
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.submitButton, bulkAssignSubmitting && styles.submitButtonDisabled]}
            onPress={handleBulkAssignSubmit}
            disabled={bulkAssignSubmitting}
          >
            {bulkAssignSubmitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <MaterialIcons name="assignment" size={20} color="#fff" />
                <Text style={styles.submitButtonText}>Assign to Selected Employees</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  contentContainer: {
    padding: 16,
  },
  formCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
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
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 24,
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
    gap: 12,
    minHeight: 50,
  },
  formInputError: {
    borderColor: '#d32f2f',
    backgroundColor: '#ffebee',
  },
  formInput: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a1a',
    paddingVertical: 14,
  },
  pickerWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e8e8e8',
    paddingHorizontal: 16,
    minHeight: 50,
  },
  pickerIcon: {
    marginRight: 12,
  },
  picker: {
    flex: 1,
    color: '#1a1a1a',
  },
  checkboxContainer: {
    borderWidth: 1,
    borderColor: '#e8e8e8',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#fff',
    minHeight: 50,
  },
  checkboxOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
  },
  checkboxOptionSelected: {
    backgroundColor: '#e3f2fd',
  },
  checkboxOptionText: {
    fontSize: 14,
    color: '#1a1a1a',
    marginLeft: 12,
    flex: 1,
  },
  checkboxOptionTextSelected: {
    color: '#1976d2',
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    padding: 16,
    fontSize: 14,
  },
  helperText: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    marginLeft: 4,
  },
  errorText: {
    color: '#d32f2f',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  dateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e8e8e8',
    paddingHorizontal: 16,
    minHeight: 50,
    gap: 12,
  },
  dateInputText: {
    flex: 1,
    fontSize: 15,
    color: '#999',
    paddingVertical: 14,
  },
  dateInputTextSelected: {
    color: '#1a1a1a',
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  clearButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
  },
  clearButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  submitButton: {
    flex: 2,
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
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});

