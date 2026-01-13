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
  ScrollView,
  ToastAndroid,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { createSite, updateSite, deleteSite, getSiteDetail } from '../../api/siteApi';
import { createShift, getShifts } from '../../api/shiftApi';
import { useAuthContext } from '../../contexts/AuthContext';

interface Site {
  id: number | string;
  site_name: string;
  latitude?: number | string;
  longitude?: number | string;
  distance_meters?: number | string;
  location?: number | string;
  location_name?: string;
  shift_ids?: number[];
  shifts?: any[];
  [key: string]: any;
}

interface Location {
  id: number | string;
  name: string;
  [key: string]: any;
}

interface Shift {
  id: number | string;
  shift_name: string;
  start_time: string;
  end_time: string;
  grace_timing?: number;
  [key: string]: any;
}

interface SitesTabProps {
  onNotify?: any;
  locations: Location[];
  sites: Site[];
  shifts: Shift[];
  refreshSites: () => Promise<void>;
  refreshShifts: () => Promise<void>;
  refreshAll: () => void;
}

export const SitesTab: React.FC<SitesTabProps> = ({ 
  onNotify, 
  locations, 
  sites, 
  shifts,
  refreshSites,
  refreshShifts,
  refreshAll
}): React.ReactElement => {
  const { locationId } = useAuthContext();

  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert(type === 'success' ? '✓ Success' : '✗ Error', message);
    }
  };
  const [showSiteModal, setShowSiteModal] = useState(false);
  const [siteModalMode, setSiteModalMode] = useState<'create' | 'edit'>('create');
  const [siteForm, setSiteForm] = useState<{
    id: number | string | null;
    site_name: string;
    latitude: string;
    longitude: string;
    distance_meters: string;
    shift_ids: number[];
    location_id: string;
  }>({
    id: null,
    site_name: '',
    latitude: '',
    longitude: '',
    distance_meters: '',
    shift_ids: [],
    location_id: '',
  });
  const [siteSubmitting, setSiteSubmitting] = useState(false);
  const [siteErrors, setSiteErrors] = useState<Record<string, string>>({});

  const [showShiftCreationModal, setShowShiftCreationModal] = useState(false);
  const [shiftCreationForm, setShiftCreationForm] = useState({
    shift_name: '',
    start_time: '',
    end_time: '',
    grace_timing: 30,
  });
  const [shiftCreationErrors, setShiftCreationErrors] = useState<Record<string, string>>({});
  const [shiftCreationSubmitting, setShiftCreationSubmitting] = useState(false);
  const [siteModalLoading, setSiteModalLoading] = useState(false);
  const [localShifts, setLocalShifts] = useState<Shift[]>(shifts || []);

  // Update local shifts when props change
  useEffect(() => {
    setLocalShifts(shifts || []);
  }, [shifts]);

  const loadShiftsForLocation = async (locId: string | number) => {
    try {
      const params = locId ? { location_id: String(locId) } : {};
      const res = await getShifts(params);
      if (Array.isArray(res.data)) {
        setLocalShifts(res.data);
      }
    } catch (error: any) {
      console.error('Failed to load shifts for location:', error);
    }
  };

  const openCreateSiteModal = () => {
    const locId = locationId ? String(locationId) : '';
    setSiteForm({
      id: null,
      site_name: '',
      latitude: '',
      longitude: '',
      distance_meters: '',
      shift_ids: [],
      location_id: locId,
    });
    setSiteErrors({});
    setSiteModalMode('create');
    setShowSiteModal(true);
    setSiteModalLoading(false);
    
    // Load shifts for the selected location
    if (locId) {
      loadShiftsForLocation(locId);
    }
  };

  const openEditSiteModal = async (site: Site) => {
    const locId = String(site.location || '');
    // Keep shift_ids as-is (they can be strings or numbers)
    const shiftIds = (site.shift_ids || site.shifts?.map((s: any) => s.id) || []);
    
    setSiteForm({
      id: site.id ?? null,
      site_name: site.site_name || '',
      latitude: String(site.latitude || ''),
      longitude: String(site.longitude || ''),
      distance_meters: String(site.distance_meters || ''),
      location_id: locId,
      shift_ids: shiftIds as any,
    });
    setSiteErrors({});
    setSiteModalMode('edit');
    setShowSiteModal(true);
    setSiteModalLoading(true);

    // Load shifts for this site's location
    if (locId) {
      await loadShiftsForLocation(locId);
    }

    try {
      const res = await getSiteDetail(site.id);
      const detail = res.data || site;
      // Keep shift_ids as-is (they can be strings or numbers)
      const detailShiftIds = (detail.shift_ids || detail.shifts?.map((s: any) => s.id) || []);
      
      setSiteForm({
        id: detail.id ?? null,
        site_name: detail.site_name || '',
        latitude: String(detail.latitude || ''),
        longitude: String(detail.longitude || ''),
        distance_meters: String(detail.distance_meters || ''),
        location_id: String(detail.location || ''),
        shift_ids: detailShiftIds as any,
      });
    } catch (error: any) {
      console.error('Failed to load site details:', error);
      Alert.alert('Error', 'Failed to load site details');
    } finally {
      setSiteModalLoading(false);
    }
  };

  const validateSite = () => {
    const next: Record<string, string> = {};
    if (!siteForm.location_id) next.location_id = 'Location is required';
    if (!siteForm.site_name.trim()) next.site_name = 'Site name is required';
    if (!siteForm.latitude) next.latitude = 'Latitude is required';
    if (!siteForm.longitude) next.longitude = 'Longitude is required';
    if (!siteForm.distance_meters) next.distance_meters = 'Radius is required';
    setSiteErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSiteSubmit = async () => {
    if (!validateSite()) return;

    setSiteSubmitting(true);
    try {
      const payload = {
        site_name: siteForm.site_name.trim(),
        latitude: parseFloat(siteForm.latitude),
        longitude: parseFloat(siteForm.longitude),
        distance_meters: parseFloat(siteForm.distance_meters),
        location: siteForm.location_id,
        shift_ids: siteForm.shift_ids || [],
      };

      if (siteModalMode === 'create') {
        await createSite(payload);
        showToast('Site has been created successfully.');
        onNotify?.('success', 'Site Created', 'Site has been created.');
      } else {
        if (siteForm.id === null) {
          throw new Error('Site ID is required for update');
        }
        await updateSite(siteForm.id, payload);
        showToast('Site has been updated successfully.');
        onNotify?.('success', 'Site Updated', 'Site has been updated.');
      }
      setShowSiteModal(false);
      await refreshSites();
      refreshAll();
    } catch (error) {
      onNotify?.('error', 'Save Failed', 'Unable to save site.', undefined, { durationMs: 5000 });
    } finally {
      setSiteSubmitting(false);
    }
  };

  const handleSiteDelete = (site: Site) => {
    Alert.alert(
      'Delete Site',
      `Are you sure you want to delete "${site.site_name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSite(site.id);
              showToast('Site has been deleted successfully.');
              onNotify?.('success', 'Site Deleted', 'Site has been deleted.');
              await refreshSites();
              refreshAll();
            } catch (error) {
              showToast('Unable to delete site.', 'error');
              onNotify?.('error', 'Delete Failed', 'Unable to delete site.', undefined, { durationMs: 5000 });
            }
          },
        },
      ]
    );
  };

  const validateShiftCreation = () => {
    const next: Record<string, string> = {};
    if (!shiftCreationForm.shift_name.trim()) next.shift_name = 'Shift name is required';
    if (!shiftCreationForm.start_time) next.start_time = 'Start time is required';
    if (!shiftCreationForm.end_time) next.end_time = 'End time is required';
    setShiftCreationErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleShiftCreationSubmit = async () => {
    if (!validateShiftCreation()) return;

    setShiftCreationSubmitting(true);
    try {
      const payload = {
        shift_name: shiftCreationForm.shift_name.trim(),
        start_time: shiftCreationForm.start_time,
        end_time: shiftCreationForm.end_time,
        grace_timing: shiftCreationForm.grace_timing || 30,
      };

      await createShift(payload);
      showToast('Shift has been created successfully.');
      onNotify?.('success', 'Shift Created', 'Shift has been created successfully.');
      setShiftCreationForm({ shift_name: '', start_time: '', end_time: '', grace_timing: 30 });
      setShiftCreationErrors({});
      setShowShiftCreationModal(false);
      await refreshShifts();
      refreshAll();
    } catch (error) {
      onNotify?.('error', 'Save Failed', 'Unable to create shift.', undefined, { durationMs: 5000 });
    } finally {
      setShiftCreationSubmitting(false);
    }
  };

  const handleShiftToggle = (shiftId: string | number) => {
    setSiteForm((prev) => {
      const stringShiftId = String(shiftId);
      const isSelected = prev.shift_ids.some(id => String(id) === stringShiftId);
      return {
        ...prev,
        shift_ids: isSelected
          ? prev.shift_ids.filter((id) => String(id) !== stringShiftId)
          : [...prev.shift_ids, shiftId as any],
      };
    });
  };

  const renderSite = ({ item }: { item: Site }): React.ReactElement => (
    <View style={styles.siteCard}>
      <View style={styles.siteLeft}>
        <View style={styles.siteIcon}>
          <MaterialIcons name="place" size={24} color="#1976d2" />
        </View>
        <View style={styles.siteInfo}>
          <Text style={styles.siteName}>{item.site_name}</Text>
          <Text style={styles.siteLocation}>{item.location_name || 'No location'}</Text>
          <View style={styles.siteMeta}>
            <Text style={styles.siteMetaText}>
              {item.latitude}, {item.longitude}
            </Text>
            <Text style={styles.siteMetaText}>•</Text>
            <Text style={styles.siteMetaText}>{item.distance_meters}m radius</Text>
          </View>
        </View>
      </View>
      <View style={styles.siteActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openEditSiteModal(item)}
        >
          <MaterialIcons name="edit" size={18} color="#1976d2" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteActionButton]}
          onPress={() => handleSiteDelete(item)}
        >
          <MaterialIcons name="delete" size={18} color="#d32f2f" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {sites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialIcons name="place" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No sites found</Text>
          <Text style={styles.emptyText}>Add your first site to get started</Text>
          <TouchableOpacity style={styles.emptyButton} onPress={openCreateSiteModal}>
            <MaterialIcons name="add" size={20} color="#fff" />
            <Text style={styles.emptyButtonText}>Add First Site</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={sites}
          renderItem={renderSite}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={openCreateSiteModal}>
        <MaterialIcons name="add" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Site Modal */}
      <Modal
        visible={showSiteModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowSiteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {siteModalLoading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#1976d2" />
                <Text style={styles.loadingText}>Loading site details...</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeader}>
                  <View>
                    <Text style={styles.modalTitle}>
                      {siteModalMode === 'create' ? 'Create Site' : 'Edit Site'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.modalCloseButton}
                    onPress={() => setShowSiteModal(false)}
                  >
                    <MaterialIcons name="close" size={24} color="#666" />
                  </TouchableOpacity>
                </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Location *</Text>
                <View
                  style={[
                    styles.pickerWrapper,
                    siteErrors.location_id && styles.formInputError,
                  ]}
                >
                  <MaterialIcons name="location-on" size={20} color={siteErrors.location_id ? '#d32f2f' : '#999'} style={styles.pickerIcon} />
                  <Picker
                    selectedValue={siteForm.location_id}
                    onValueChange={(value) => {
                      const locId = String(value);
                      setSiteForm((p) => ({ 
                        ...p, 
                        location_id: locId,
                        shift_ids: [] // Reset shifts when location changes
                      }));
                      setSiteErrors({});
                      // Load shifts for the selected location
                      if (locId) {
                        loadShiftsForLocation(locId);
                      }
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
                {siteErrors.location_id && (
                  <Text style={styles.errorText}>{siteErrors.location_id}</Text>
                )}
                {locationId && (
                  <Text style={styles.infoText}>You are creating site for your assigned location</Text>
                )}
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Site Name *</Text>
                <View
                  style={[
                    styles.formInputContainer,
                    siteErrors.site_name && styles.formInputError,
                  ]}
                >
                  <MaterialIcons name="place" size={20} color={siteErrors.site_name ? '#d32f2f' : '#999'} />
                  <TextInput
                    style={styles.formInput}
                    placeholder="e.g., Office Main Branch"
                    value={siteForm.site_name}
                    onChangeText={(text) => {
                      setSiteForm((p) => ({ ...p, site_name: text }));
                      setSiteErrors({});
                    }}
                  />
                </View>
                {siteErrors.site_name && (
                  <Text style={styles.errorText}>{siteErrors.site_name}</Text>
                )}
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.formLabel}>Latitude *</Text>
                  <View
                    style={[
                      styles.formInputContainer,
                      siteErrors.latitude && styles.formInputError,
                    ]}
                  >
                    <MaterialIcons name="my-location" size={20} color={siteErrors.latitude ? '#d32f2f' : '#999'} />
                    <TextInput
                      style={styles.formInput}
                      placeholder="e.g., 28.6139"
                      value={siteForm.latitude}
                      onChangeText={(text) => {
                        setSiteForm((p) => ({ ...p, latitude: text }));
                        setSiteErrors({});
                      }}
                      keyboardType="numeric"
                    />
                  </View>
                  {siteErrors.latitude && (
                    <Text style={styles.errorText}>{siteErrors.latitude}</Text>
                  )}
                </View>

                <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.formLabel}>Longitude *</Text>
                  <View
                    style={[
                      styles.formInputContainer,
                      siteErrors.longitude && styles.formInputError,
                    ]}
                  >
                    <MaterialIcons name="my-location" size={20} color={siteErrors.longitude ? '#d32f2f' : '#999'} />
                    <TextInput
                      style={styles.formInput}
                      placeholder="e.g., 77.2090"
                      value={siteForm.longitude}
                      onChangeText={(text) => {
                        setSiteForm((p) => ({ ...p, longitude: text }));
                        setSiteErrors({});
                      }}
                      keyboardType="numeric"
                    />
                  </View>
                  {siteErrors.longitude && (
                    <Text style={styles.errorText}>{siteErrors.longitude}</Text>
                  )}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Radius (meters) *</Text>
                <View
                  style={[
                    styles.formInputContainer,
                    siteErrors.distance_meters && styles.formInputError,
                  ]}
                >
                  <MaterialIcons name="straighten" size={20} color={siteErrors.distance_meters ? '#d32f2f' : '#999'} />
                  <TextInput
                    style={styles.formInput}
                    placeholder="e.g., 100"
                    value={siteForm.distance_meters}
                    onChangeText={(text) => {
                      setSiteForm((p) => ({ ...p, distance_meters: text }));
                      setSiteErrors({});
                    }}
                    keyboardType="numeric"
                  />
                </View>
                {siteErrors.distance_meters && (
                  <Text style={styles.errorText}>{siteErrors.distance_meters}</Text>
                )}
              </View>

              <View style={styles.formGroup}>
                <View style={styles.shiftHeader}>
                  <Text style={styles.formLabel}>Assign Shifts</Text>
                  <TouchableOpacity
                    style={styles.addShiftButton}
                    onPress={() => setShowShiftCreationModal(true)}
                  >
                    <MaterialIcons name="add" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
                {localShifts.length > 0 ? (
                  <View style={styles.checkboxContainer}>
                    {localShifts.map((shift) => (
                      <TouchableOpacity
                        key={String(shift.id)}
                        style={[
                          styles.checkboxOption,
                          siteForm.shift_ids.some(id => String(id) === String(shift.id)) && styles.checkboxOptionSelected,
                        ]}
                        onPress={() => {
                          console.log('Shift toggle pressed:', shift.id);
                          handleShiftToggle(shift.id);
                        }}
                        activeOpacity={0.6}
                      >
                        <MaterialIcons
                          name={siteForm.shift_ids.some(id => String(id) === String(shift.id)) ? 'check-box' : 'check-box-outline-blank'}
                          size={22}
                          color={siteForm.shift_ids.some(id => String(id) === String(shift.id)) ? '#1976d2' : '#999'}
                        />
                        <Text
                          style={[
                            styles.checkboxOptionText,
                            siteForm.shift_ids.some(id => String(id) === String(shift.id)) && styles.checkboxOptionTextSelected,
                          ]}
                        >
                          {shift.shift_name} ({shift.start_time} - {shift.end_time})
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.noShiftsText}>No shifts available. Create one using the + button.</Text>
                )}
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setShowSiteModal(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveButton, siteSubmitting && styles.saveButtonDisabled]}
                  onPress={handleSiteSubmit}
                  disabled={siteSubmitting}
                >
                  {siteSubmitting ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <MaterialIcons name="check" size={20} color="#fff" />
                      <Text style={styles.saveButtonText}>Save</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Shift Creation Modal */}
      <Modal
        visible={showShiftCreationModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowShiftCreationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create New Shift</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => {
                  setShowShiftCreationModal(false);
                  setShiftCreationForm({ shift_name: '', start_time: '', end_time: '', grace_timing: 30 });
                  setShiftCreationErrors({});
                }}
              >
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Shift Name *</Text>
              <View
                style={[
                  styles.formInputContainer,
                  shiftCreationErrors.shift_name && styles.formInputError,
                ]}
              >
                <MaterialIcons name="schedule" size={20} color={shiftCreationErrors.shift_name ? '#d32f2f' : '#999'} />
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g., Morning Shift"
                  value={shiftCreationForm.shift_name}
                  onChangeText={(text) => {
                    setShiftCreationForm((p) => ({ ...p, shift_name: text }));
                    setShiftCreationErrors({});
                  }}
                />
              </View>
              {shiftCreationErrors.shift_name && (
                <Text style={styles.errorText}>{shiftCreationErrors.shift_name}</Text>
              )}
            </View>

            <View style={styles.formRow}>
              <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.formLabel}>Start Time *</Text>
                <View
                  style={[
                    styles.formInputContainer,
                    shiftCreationErrors.start_time && styles.formInputError,
                  ]}
                >
                  <MaterialIcons name="access-time" size={20} color={shiftCreationErrors.start_time ? '#d32f2f' : '#999'} />
                  <TextInput
                    style={styles.formInput}
                    placeholder="09:00"
                    value={shiftCreationForm.start_time}
                    onChangeText={(text) => {
                      setShiftCreationForm((p) => ({ ...p, start_time: text }));
                      setShiftCreationErrors({});
                    }}
                  />
                </View>
                {shiftCreationErrors.start_time && (
                  <Text style={styles.errorText}>{shiftCreationErrors.start_time}</Text>
                )}
              </View>

              <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.formLabel}>End Time *</Text>
                <View
                  style={[
                    styles.formInputContainer,
                    shiftCreationErrors.end_time && styles.formInputError,
                  ]}
                >
                  <MaterialIcons name="access-time" size={20} color={shiftCreationErrors.end_time ? '#d32f2f' : '#999'} />
                  <TextInput
                    style={styles.formInput}
                    placeholder="17:00"
                    value={shiftCreationForm.end_time}
                    onChangeText={(text) => {
                      setShiftCreationForm((p) => ({ ...p, end_time: text }));
                      setShiftCreationErrors({});
                    }}
                  />
                </View>
                {shiftCreationErrors.end_time && (
                  <Text style={styles.errorText}>{shiftCreationErrors.end_time}</Text>
                )}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Grace Time (minutes)</Text>
              <View style={styles.formInputContainer}>
                <MaterialIcons name="timer" size={20} color="#999" />
                <TextInput
                  style={styles.formInput}
                  placeholder="30"
                  value={String(shiftCreationForm.grace_timing || 30)}
                  onChangeText={(text) => {
                    setShiftCreationForm((p) => ({ ...p, grace_timing: parseInt(text) || 30 }));
                  }}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowShiftCreationModal(false);
                  setShiftCreationForm({ shift_name: '', start_time: '', end_time: '', grace_timing: 30 });
                  setShiftCreationErrors({});
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, shiftCreationSubmitting && styles.saveButtonDisabled]}
                onPress={handleShiftCreationSubmit}
                disabled={shiftCreationSubmitting}
              >
                {shiftCreationSubmitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <MaterialIcons name="add" size={20} color="#fff" />
                    <Text style={styles.saveButtonText}>Create</Text>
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
  siteCard: {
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
  siteLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  siteIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e3f2fd',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  siteInfo: {
    flex: 1,
  },
  siteName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  siteLocation: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  siteMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  siteMetaText: {
    fontSize: 12,
    color: '#999',
  },
  siteActions: {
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
    maxHeight: '90%',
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
    gap: 12,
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
  pickerContainer: {
    flex: 1,
    paddingVertical: 8,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#fff',
  },
  pickerOptionSelected: {
    backgroundColor: '#e3f2fd',
  },
  pickerOptionText: {
    fontSize: 15,
    color: '#1a1a1a',
  },
  pickerOptionTextSelected: {
    color: '#1976d2',
    fontWeight: '600',
  },
  shiftHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  addShiftButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1976d2',
    alignItems: 'center',
    justifyContent: 'center',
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
  noShiftsText: {
    textAlign: 'center',
    color: '#999',
    padding: 16,
    fontSize: 14,
  },
  errorText: {
    color: '#d32f2f',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  infoText: {
    color: '#1976d2',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
    fontStyle: 'italic',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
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

