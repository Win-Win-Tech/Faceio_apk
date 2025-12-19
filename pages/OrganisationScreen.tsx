import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
  Platform,
  Animated,
  ScrollView,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getLocations, createLocation, updateLocation, deleteLocation } from '../api/locationApi';
import { getSites, createSite, updateSite, deleteSite } from '../api/siteApi';
import { getShifts, createShift, updateShift, deleteShift } from '../api/shiftApi';
import { getEmployees } from '../api/employeeApi';
import { bulkCreateAssignments } from '../api/assignmentApi';
import { useAuthContext } from '../contexts/AuthContext';

interface Location {
  id: number | string;
  name: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
}

interface Site {
  id: number | string;
  site_name: string;
  latitude?: number | string;
  longitude?: number | string;
  distance_meters?: number | string;
  location?: number | string;
  location_name?: string;
  [key: string]: any;
}

interface Shift {
  id: number | string;
  shift_name: string;
  start_time?: string;
  end_time?: string;
  [key: string]: any;
}

interface Employee {
  id: number | string;
  name: string;
  [key: string]: any;
}

export const OrganisationScreen: React.FC = (): React.ReactElement => {
  const { locationId } = useAuthContext();

  const [activeTab, setActiveTab] = useState<'locations' | 'sites' | 'shifts' | 'bulk-assignment'>('locations');

  // Locations state
  const [locations, setLocations] = useState<Location[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [locationModalMode, setLocationModalMode] = useState<'create' | 'edit'>('create');
  const [locationForm, setLocationForm] = useState<{ id: any; name: string }>({ id: null, name: '' });
  const [locationSubmitting, setLocationSubmitting] = useState(false);
  const [locationErrors, setLocationErrors] = useState<Record<string, string>>({});
  const [locationSearchQuery, setLocationSearchQuery] = useState('');

  // Sites state
  const [sites, setSites] = useState<Site[]>([]);
  const [sitesLoading, setSitesLoading] = useState(false);
  const [showSiteModal, setShowSiteModal] = useState(false);
  const [siteModalMode, setSiteModalMode] = useState<'create' | 'edit'>('create');
  const [siteForm, setSiteForm] = useState<any>({
    id: null,
    site_name: '',
    latitude: '',
    longitude: '',
    distance_meters: '',
    location_id: '',
  });
  const [siteSubmitting, setSiteSubmitting] = useState(false);
  const [siteErrors, setSiteErrors] = useState<Record<string, string>>({});

  // Shifts state
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [shiftModalMode, setShiftModalMode] = useState<'create' | 'edit'>('create');
  const [shiftForm, setShiftForm] = useState<any>({
    id: null,
    shift_name: '',
    start_time: '',
    end_time: '',
  });
  const [shiftSubmitting, setShiftSubmitting] = useState(false);
  const [shiftErrors, setShiftErrors] = useState<Record<string, string>>({});

  // Bulk assignment state
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [bulkAssignForm, setBulkAssignForm] = useState<{
    employee_ids: Array<number | string>;
    shift_id: number | string | '';
    location_id: number | string | '';
    site_ids: Array<number | string>;
  }>({
    employee_ids: [],
    shift_id: '',
    location_id: locationId || '',
    site_ids: [],
  });
  const [bulkAssignSubmitting, setBulkAssignSubmitting] = useState(false);
  const [bulkAssignErrors, setBulkAssignErrors] = useState<Record<string, string>>({});

  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  // Derived helpers
  const filteredLocations = useMemo(
    () =>
      locations.filter((loc) =>
        loc.name.toLowerCase().includes(locationSearchQuery.toLowerCase())
      ),
    [locations, locationSearchQuery]
  );

  const assignmentLocations = useMemo(
    () =>
      sites.filter((site) =>
        bulkAssignForm.location_id
          ? String(site.location) === String(bulkAssignForm.location_id)
          : false
      ),
    [sites, bulkAssignForm.location_id]
  );

  const selectedEmployeesCount = bulkAssignForm.employee_ids.length;

  // Data loading
  const loadLocations = useCallback(async () => {
    setLocationsLoading(true);
    try {
      const params = locationId ? { id: locationId, include_deleted: false } : { include_deleted: false };
      const res = await getLocations(params);
      if (Array.isArray(res?.data)) setLocations(res.data);
      else if (Array.isArray(res)) setLocations(res);
      else setLocations([]);
    } catch (err: any) {
      Alert.alert('Error', 'Failed to load locations');
      setLocations([]);
    } finally {
      setLocationsLoading(false);
    }
  }, [locationId]);

  const loadSites = useCallback(async () => {
    setSitesLoading(true);
    try {
      const params = locationId ? { location: locationId } : {};
      const res = await getSites(params);
      if (Array.isArray(res?.data)) {
        const data = res.data as Site[];
        const filtered = locationId
          ? data.filter((s) => String(s.location) === String(locationId))
          : data;
        setSites(filtered);
      } else if (Array.isArray(res)) {
        setSites(res as Site[]);
      } else {
        setSites([]);
      }
    } catch (err: any) {
      Alert.alert('Error', 'Failed to load sites');
      setSites([]);
    } finally {
      setSitesLoading(false);
    }
  }, [locationId]);

  const loadShifts = useCallback(async () => {
    setShiftsLoading(true);
    try {
      const res = await getShifts();
      if (Array.isArray(res?.data)) setShifts(res.data);
      else if (Array.isArray(res)) setShifts(res);
      else setShifts([]);
    } catch (err: any) {
      Alert.alert('Error', 'Failed to load shifts');
      setShifts([]);
    } finally {
      setShiftsLoading(false);
    }
  }, []);

  const loadEmployeesForLocation = useCallback(
    async (locId: string | number | '') => {
      if (!locId) {
        setEmployees([]);
        return;
      }
      try {
        const res = await getEmployees({ location_id: locId });
        if (Array.isArray(res?.data)) setEmployees(res.data);
        else if (Array.isArray(res)) setEmployees(res as Employee[]);
        else setEmployees([]);
      } catch (err) {
        setEmployees([]);
      }
    },
    []
  );

  // Initial load
  useEffect(() => {
    loadLocations();
    loadSites();
    loadShifts();
  }, [loadLocations, loadSites, loadShifts]);

  // Animations for list
  useEffect(() => {
    if (locations.length > 0) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
      }).start();
    }
  }, [locations, fadeAnim]);

  // React to bulk assignment location change
  useEffect(() => {
    loadEmployeesForLocation(bulkAssignForm.location_id);
  }, [bulkAssignForm.location_id, loadEmployeesForLocation]);

  // --- Location handlers ---
  const openCreateLocationModal = () => {
    setLocationForm({ id: null, name: '' });
    setLocationErrors({});
    setLocationModalMode('create');
    setShowLocationModal(true);
  };

  const openEditLocationModal = (loc: Location) => {
    setLocationForm({ id: loc.id, name: loc.name || '' });
    setLocationErrors({});
    setLocationModalMode('edit');
    setShowLocationModal(true);
  };

  const validateLocation = () => {
    const next: Record<string, string> = {};
    if (!locationForm.name.trim()) next.name = 'Location name is required';
    if (locationForm.name.trim().length < 3) next.name = 'Name must be at least 3 characters';

    const trimmedName = locationForm.name.trim().toLowerCase();
    const isDuplicate = locations.some(
      (loc) => loc.name.toLowerCase() === trimmedName && loc.id !== locationForm.id
    );
    if (isDuplicate) next.name = 'A location with this name already exists';

    setLocationErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleLocationSubmit = async () => {
    if (!validateLocation()) return;
    setLocationSubmitting(true);
    try {
      if (locationModalMode === 'create') {
        await createLocation({ name: locationForm.name.trim() });
        Alert.alert('Success', 'Location created successfully');
      } else {
        await updateLocation(locationForm.id, { name: locationForm.name.trim() });
        Alert.alert('Success', 'Location updated successfully');
      }
      setShowLocationModal(false);
      loadLocations();
    } catch (err: any) {
      let errorMessage = 'Unable to save location';
      if (err?.response?.data) {
        const data = err.response.data;
        if (data.name && Array.isArray(data.name)) {
          errorMessage = data.name[0];
          if (
            typeof errorMessage === 'string' &&
            (errorMessage.toLowerCase().includes('duplicate') ||
              errorMessage.toLowerCase().includes('already'))
          ) {
            setLocationErrors({ name: errorMessage });
            setLocationSubmitting(false);
            return;
          }
        } else if (data.detail) {
          errorMessage = data.detail;
        }
      } else if (err?.message) {
        errorMessage = err.message;
      }
      Alert.alert('Error', errorMessage);
    } finally {
      setLocationSubmitting(false);
    }
  };

  const handleLocationDelete = (loc: Location) => {
    Alert.alert(
      'Delete Location',
      `Are you sure you want to delete "${loc.name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteLocation(loc.id);
              Alert.alert('Success', 'Location deleted successfully');
              loadLocations();
            } catch (err: any) {
              Alert.alert('Error', 'Unable to delete location');
            }
          },
        },
      ]
    );
  };

  // --- Site handlers ---
  const openCreateSiteModal = () => {
    setSiteForm({
      id: null,
      site_name: '',
      latitude: '',
      longitude: '',
      distance_meters: '',
      location_id: locationId || '',
    });
    setSiteErrors({});
    setSiteModalMode('create');
    setShowSiteModal(true);
  };

  const openEditSiteModal = (site: Site) => {
    setSiteForm({
      id: site.id,
      site_name: site.site_name || '',
      latitude: site.latitude ?? '',
      longitude: site.longitude ?? '',
      distance_meters: site.distance_meters ?? '',
      location_id: site.location ?? '',
    });
    setSiteErrors({});
    setSiteModalMode('edit');
    setShowSiteModal(true);
  };

  const validateSite = () => {
    const next: Record<string, string> = {};
    if (!siteForm.location_id) next.location_id = 'Location is required';
    if (!siteForm.site_name?.trim()) next.site_name = 'Site name is required';
    if (!siteForm.latitude && siteForm.latitude !== 0) next.latitude = 'Latitude is required';
    if (!siteForm.longitude && siteForm.longitude !== 0) next.longitude = 'Longitude is required';
    if (!siteForm.distance_meters && siteForm.distance_meters !== 0)
      next.distance_meters = 'Radius is required';
    setSiteErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSiteSubmit = async () => {
    if (!validateSite()) return;
    setSiteSubmitting(true);
    try {
      const payload = {
        site_name: siteForm.site_name.trim(),
        latitude: parseFloat(String(siteForm.latitude)),
        longitude: parseFloat(String(siteForm.longitude)),
        distance_meters: parseFloat(String(siteForm.distance_meters)),
        location: siteForm.location_id,
      };

      if (siteModalMode === 'create') {
        await createSite(payload);
        Alert.alert('Success', 'Site created successfully');
      } else {
        await updateSite(siteForm.id, payload);
        Alert.alert('Success', 'Site updated successfully');
      }
      setShowSiteModal(false);
      loadSites();
    } catch (err: any) {
      let errorMessage = 'Unable to save site';
      if (err?.response?.data?.detail) {
        errorMessage = err.response.data.detail;
      } else if (err?.message) {
        errorMessage = err.message;
      }
      Alert.alert('Error', errorMessage);
    } finally {
      setSiteSubmitting(false);
    }
  };

  const handleSiteDelete = (site: Site) => {
    Alert.alert(
      'Delete Site',
      `Are you sure you want to delete "${site.site_name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSite(site.id);
              Alert.alert('Success', 'Site deleted successfully');
              loadSites();
            } catch (err: any) {
              Alert.alert('Error', 'Unable to delete site');
            }
          },
        },
      ]
    );
  };

  // --- Shift handlers ---
  const openCreateShiftModal = () => {
    setShiftForm({ id: null, shift_name: '', start_time: '', end_time: '' });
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
    });
    setShiftErrors({});
    setShiftModalMode('edit');
    setShowShiftModal(true);
  };

  const validateShift = () => {
    const next: Record<string, string> = {};
    if (!shiftForm.shift_name?.trim()) next.shift_name = 'Shift name is required';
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
      };

      if (shiftModalMode === 'create') {
        await createShift(payload);
        Alert.alert('Success', 'Shift created successfully');
      } else {
        await updateShift(shiftForm.id, payload);
        Alert.alert('Success', 'Shift updated successfully');
      }
      setShowShiftModal(false);
      loadShifts();
    } catch (err: any) {
      let errorMessage = 'Unable to save shift';
      if (err?.response?.data?.detail) {
        errorMessage = err.response.data.detail;
      } else if (err?.message) {
        errorMessage = err.message;
      }
      Alert.alert('Error', errorMessage);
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
              Alert.alert('Success', 'Shift deleted successfully');
              loadShifts();
            } catch (err: any) {
              Alert.alert('Error', 'Unable to delete shift');
            }
          },
        },
      ]
    );
  };

  // --- Bulk assignment handlers ---
  const validateBulkAssignment = () => {
    const next: Record<string, string> = {};
    if (!bulkAssignForm.location_id) next.location_id = 'Select a location';
    if (bulkAssignForm.employee_ids.length === 0) next.employee_ids = 'Select at least one employee';
    if (!bulkAssignForm.shift_id) next.shift_id = 'Select a shift';
    setBulkAssignErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleBulkAssignSubmit = async () => {
    if (!validateBulkAssignment()) return;
    setBulkAssignSubmitting(true);
    try {
      await bulkCreateAssignments({
        employee_ids: bulkAssignForm.employee_ids,
        shift_id: bulkAssignForm.shift_id,
        location_id: bulkAssignForm.location_id,
        site_ids: bulkAssignForm.site_ids,
      });
      Alert.alert(
        'Success',
        `${bulkAssignForm.employee_ids.length} assignment(s) created successfully.`
      );
      setBulkAssignForm({
        employee_ids: [],
        shift_id: '',
        location_id: locationId || '',
        site_ids: [],
      });
    } catch (err: any) {
      let errorMessage = 'Unable to create assignments';
      if (err?.response?.data?.detail) {
        errorMessage = err.response.data.detail;
      } else if (err?.message) {
        errorMessage = err.message;
      }
      Alert.alert('Error', errorMessage);
    } finally {
      setBulkAssignSubmitting(false);
    }
  };

  const toggleEmployee = (id: number | string) => {
    setBulkAssignForm((prev) => {
      const exists = prev.employee_ids.includes(id);
      return {
        ...prev,
        employee_ids: exists
          ? prev.employee_ids.filter((e) => e !== id)
          : [...prev.employee_ids, id],
      };
    });
  };

  const toggleSite = (id: number | string) => {
    setBulkAssignForm((prev) => {
      const exists = prev.site_ids.includes(id);
      return {
        ...prev,
        site_ids: exists ? prev.site_ids.filter((s) => s !== id) : [...prev.site_ids, id],
      };
    });
  };

  const handleSelectAllEmployees = () => {
    if (employees.length === 0) return;
    const allSelected = employees.every((e) => bulkAssignForm.employee_ids.includes(e.id));
    setBulkAssignForm((prev) => ({
      ...prev,
      employee_ids: allSelected ? [] : employees.map((e) => e.id),
    }));
  };

  // --- Render helpers ---
  const renderLocationCard = (item: Location) => (
    <Animated.View
      key={item.id}
      style={[
        styles.locationCard,
        {
          opacity: fadeAnim,
          transform: [
            {
              translateY: fadeAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [20, 0],
              }),
            },
          ],
        },
      ]}
    >
      <View style={styles.locationLeft}>
        <View style={styles.locationIcon}>
          <MaterialIcons name="location-on" size={24} color="#1976d2" />
        </View>
        <View style={styles.locationInfo}>
          <Text style={styles.locationName}>{item.name}</Text>
          <View style={styles.locationMeta}>
            <MaterialIcons name="schedule" size={14} color="#999" />
            <Text style={styles.locationDate}>
              {item.created_at
                ? `Created ${new Date(item.created_at).toLocaleDateString()}`
                : 'No date'}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.locationActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openEditLocationModal(item)}
        >
          <MaterialIcons name="edit" size={18} color="#1976d2" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteActionButton]}
          onPress={() => handleLocationDelete(item)}
        >
          <MaterialIcons name="delete" size={18} color="#d32f2f" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );

  const renderSiteCard = (item: Site) => (
    <View key={item.id} style={styles.entityCard}>
      <View style={styles.entityLeft}>
        <View style={styles.entityIcon}>
          <MaterialIcons name="place" size={22} color="#1976d2" />
        </View>
        <View style={styles.entityInfo}>
          <Text style={styles.entityTitle}>{item.site_name}</Text>
          <Text style={styles.entitySubtitle}>
            {item.location_name || `Location #${item.location ?? '—'}`}
          </Text>
          <Text style={styles.entityMetaText}>
            Lat: {item.latitude ?? '—'} | Lng: {item.longitude ?? '—'} | Radius:{' '}
            {item.distance_meters ?? '—'} m
          </Text>
        </View>
      </View>
      <View style={styles.locationActions}>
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

  const renderShiftCard = (item: Shift) => (
    <View key={item.id} style={styles.entityCard}>
      <View style={styles.entityLeft}>
        <View style={styles.entityIcon}>
          <MaterialIcons name="schedule" size={22} color="#1976d2" />
        </View>
        <View style={styles.entityInfo}>
          <Text style={styles.entityTitle}>{item.shift_name}</Text>
          <Text style={styles.entityMetaText}>
            {item.start_time || '—'} - {item.end_time || '—'}
          </Text>
        </View>
      </View>
      <View style={styles.locationActions}>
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

  // --- Render ---
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Organisation</Text>
          <Text style={styles.headerSubtitle}>Manage locations, sites, shifts & assignments</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {[
          { key: 'locations', label: 'Locations', icon: 'business' },
          { key: 'sites', label: 'Sites', icon: 'place' },
          { key: 'shifts', label: 'Shifts', icon: 'schedule' },
          { key: 'bulk-assignment', label: 'Bulk Assign', icon: 'group' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.tabButton,
              activeTab === tab.key && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab(tab.key as any)}
          >
            <MaterialIcons
              name={tab.icon as any}
              size={18}
              color={activeTab === tab.key ? '#1976d2' : '#777'}
            />
            <Text
              style={[
                styles.tabButtonText,
                activeTab === tab.key && styles.tabButtonTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Locations Tab */}
        {activeTab === 'locations' && (
          <>
            <View style={styles.statsCard}>
              <View style={styles.statItem}>
                <MaterialIcons name="business" size={32} color="#1976d2" />
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{locations.length}</Text>
                  <Text style={styles.statLabel}>
                    Location{locations.length !== 1 ? 's' : ''}
                  </Text>
                </View>
                <TouchableOpacity style={styles.addButton} onPress={openCreateLocationModal}>
                  <MaterialIcons name="add" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            {locations.length > 0 && (
              <View style={styles.searchSection}>
                <View style={styles.searchContainer}>
                  <MaterialIcons
                    name="search"
                    size={20}
                    color="#999"
                    style={styles.searchIcon}
                  />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search locations..."
                    placeholderTextColor="#999"
                    value={locationSearchQuery}
                    onChangeText={setLocationSearchQuery}
                  />
                  {locationSearchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setLocationSearchQuery('')}>
                      <MaterialIcons name="close" size={20} color="#999" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            {locationsLoading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#1976d2" />
                <Text style={styles.loadingText}>Loading locations...</Text>
              </View>
            ) : filteredLocations.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View className="emptyIconContainer" style={styles.emptyIconContainer}>
                  <MaterialIcons
                    name={locationSearchQuery ? 'search-off' : 'business'}
                    size={64}
                    color="#ccc"
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {locationSearchQuery ? 'No locations found' : 'No locations yet'}
                </Text>
                <Text style={styles.emptyText}>
                  {locationSearchQuery
                    ? 'Try adjusting your search'
                    : 'Add your first office location to get started'}
                </Text>
                {!locationSearchQuery && (
                  <TouchableOpacity style={styles.emptyButton} onPress={openCreateLocationModal}>
                    <MaterialIcons name="add" size={20} color="#fff" />
                    <Text style={styles.emptyButtonText}>Add First Location</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View style={styles.listContent}>
                {filteredLocations.map((loc) => renderLocationCard(loc))}
              </View>
            )}
          </>
        )}

        {/* Sites Tab */}
        {activeTab === 'sites' && (
          <>
            <View style={styles.statsCard}>
              <View style={styles.statItem}>
                <MaterialIcons name="place" size={32} color="#1976d2" />
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{sites.length}</Text>
                  <Text style={styles.statLabel}>Site{sites.length !== 1 ? 's' : ''}</Text>
                </View>
                <TouchableOpacity style={styles.addButton} onPress={openCreateSiteModal}>
                  <MaterialIcons name="add" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            {sitesLoading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#1976d2" />
                <Text style={styles.loadingText}>Loading sites...</Text>
              </View>
            ) : sites.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconContainer}>
                  <MaterialIcons name="place" size={64} color="#ccc" />
                </View>
                <Text style={styles.emptyTitle}>No sites found</Text>
                <Text style={styles.emptyText}>
                  Create sites to define geofenced areas for attendance.
                </Text>
                <TouchableOpacity style={styles.emptyButton} onPress={openCreateSiteModal}>
                  <MaterialIcons name="add-location-alt" size={20} color="#fff" />
                  <Text style={styles.emptyButtonText}>Create First Site</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.listContent}>
                {sites.map((site) => renderSiteCard(site))}
              </View>
            )}
          </>
        )}

        {/* Shifts Tab */}
        {activeTab === 'shifts' && (
          <>
            <View style={styles.statsCard}>
              <View style={styles.statItem}>
                <MaterialIcons name="schedule" size={32} color="#1976d2" />
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{shifts.length}</Text>
                  <Text style={styles.statLabel}>Shift{shifts.length !== 1 ? 's' : ''}</Text>
                </View>
                <TouchableOpacity style={styles.addButton} onPress={openCreateShiftModal}>
                  <MaterialIcons name="add" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            {shiftsLoading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#1976d2" />
                <Text style={styles.loadingText}>Loading shifts...</Text>
              </View>
            ) : shifts.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconContainer}>
                  <MaterialIcons name="schedule" size={64} color="#ccc" />
                </View>
                <Text style={styles.emptyTitle}>No shifts found</Text>
                <Text style={styles.emptyText}>
                  Create shifts to define working hours for your employees.
                </Text>
                <TouchableOpacity style={styles.emptyButton} onPress={openCreateShiftModal}>
                  <MaterialIcons name="add-alarm" size={20} color="#fff" />
                  <Text style={styles.emptyButtonText}>Create First Shift</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.listContent}>
                {shifts.map((shift) => renderShiftCard(shift))}
              </View>
            )}
          </>
        )}

        {/* Bulk Assignment Tab */}
        {activeTab === 'bulk-assignment' && (
          <>
            <View style={styles.statsCard}>
              <View style={styles.statItem}>
                <MaterialIcons name="group" size={32} color="#1976d2" />
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{employees.length}</Text>
                  <Text style={styles.statLabel}>Employees loaded</Text>
                </View>
              </View>
            </View>

            <View style={styles.bulkSection}>
              {/* Location & Shift */}
              <View style={styles.bulkRow}>
                <View style={styles.bulkField}>
                  <Text style={styles.formLabel}>Location</Text>
                  <View
                    style={[
                      styles.formInputContainer,
                      bulkAssignErrors.location_id && styles.formInputError,
                    ]}
                  >
                    <MaterialIcons
                      name="business"
                      size={20}
                      color={bulkAssignErrors.location_id ? '#d32f2f' : '#999'}
                      style={styles.formInputIcon}
                    />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.chipRow}>
                        {locations.map((loc) => (
                          <TouchableOpacity
                            key={loc.id}
                            style={[
                              styles.chip,
                              String(bulkAssignForm.location_id) === String(loc.id) &&
                                styles.chipActive,
                            ]}
                            onPress={() =>
                              setBulkAssignForm((prev) => ({
                                ...prev,
                                location_id:
                                  String(prev.location_id) === String(loc.id) ? '' : loc.id,
                                // reset dependent selections
                                employee_ids: [],
                                site_ids: [],
                              }))
                            }
                          >
                            <Text
                              style={[
                                styles.chipText,
                                String(bulkAssignForm.location_id) === String(loc.id) &&
                                  styles.chipTextActive,
                              ]}
                            >
                              {loc.name}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                  {bulkAssignErrors.location_id && (
                    <View style={styles.errorContainer}>
                      <MaterialIcons name="error" size={14} color="#d32f2f" />
                      <Text style={styles.errorText}>{bulkAssignErrors.location_id}</Text>
                    </View>
                  )}
                </View>
              </View>

              <View style={styles.bulkRow}>
                <View style={styles.bulkField}>
                  <Text style={styles.formLabel}>Shift</Text>
                  <View
                    style={[
                      styles.formInputContainer,
                      bulkAssignErrors.shift_id && styles.formInputError,
                    ]}
                  >
                    <MaterialIcons
                      name="schedule"
                      size={20}
                      color={bulkAssignErrors.shift_id ? '#d32f2f' : '#999'}
                      style={styles.formInputIcon}
                    />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.chipRow}>
                        {shifts.map((shift) => (
                          <TouchableOpacity
                            key={shift.id}
                            style={[
                              styles.chip,
                              String(bulkAssignForm.shift_id) === String(shift.id) &&
                                styles.chipActive,
                            ]}
                            onPress={() =>
                              setBulkAssignForm((prev) => ({
                                ...prev,
                                shift_id:
                                  String(prev.shift_id) === String(shift.id) ? '' : shift.id,
                              }))
                            }
                          >
                            <Text
                              style={[
                                styles.chipText,
                                String(bulkAssignForm.shift_id) === String(shift.id) &&
                                  styles.chipTextActive,
                              ]}
                            >
                              {shift.shift_name} ({shift.start_time} - {shift.end_time})
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                  {bulkAssignErrors.shift_id && (
                    <View style={styles.errorContainer}>
                      <MaterialIcons name="error" size={14} color="#d32f2f" />
                      <Text style={styles.errorText}>{bulkAssignErrors.shift_id}</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Sites */}
              <View style={styles.bulkRow}>
                <View style={styles.bulkField}>
                  <Text style={styles.formLabel}>Select Sites (optional)</Text>
                  <View style={styles.selectionContainer}>
                    {bulkAssignForm.location_id ? (
                      assignmentLocations.length > 0 ? (
                        <View style={styles.chipRow}>
                          {assignmentLocations.map((site) => (
                            <TouchableOpacity
                              key={site.id}
                              style={[
                                styles.chip,
                                bulkAssignForm.site_ids.includes(site.id) &&
                                  styles.chipActive,
                              ]}
                              onPress={() => toggleSite(site.id)}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  bulkAssignForm.site_ids.includes(site.id) &&
                                    styles.chipTextActive,
                                ]}
                              >
                                {site.site_name}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      ) : (
                        <Text style={styles.selectionEmptyText}>
                          No sites available for this location
                        </Text>
                      )
                    ) : (
                      <Text style={styles.selectionEmptyText}>
                        Select a location first to view sites
                      </Text>
                    )}
                  </View>
                </View>
              </View>

              {/* Employees */}
              <View style={styles.bulkRow}>
                <View style={styles.bulkField}>
                  <Text style={styles.formLabel}>Select Employees</Text>
                  <View style={styles.selectionContainer}>
                    {bulkAssignForm.location_id ? (
                      employees.length > 0 ? (
                        <>
                          <TouchableOpacity
                            style={styles.selectAllRow}
                            onPress={handleSelectAllEmployees}
                          >
                            <MaterialIcons
                              name={
                                employees.length > 0 &&
                                employees.every((e) =>
                                  bulkAssignForm.employee_ids.includes(e.id)
                                )
                                  ? 'check-box'
                                  : selectedEmployeesCount > 0
                                  ? 'indeterminate-check-box'
                                  : 'check-box-outline-blank'
                              }
                              size={20}
                              color="#1976d2"
                            />
                            <Text style={styles.selectAllText}>
                              Select all
                              {employees.length > 0 && (
                                <Text style={styles.selectAllCount}>
                                  {' '}
                                  ({selectedEmployeesCount} of {employees.length})
                                </Text>
                              )}
                            </Text>
                          </TouchableOpacity>
                          <View style={styles.divider} />
                          {employees.map((emp) => {
                            const selected = bulkAssignForm.employee_ids.includes(emp.id);
                            return (
                              <TouchableOpacity
                                key={emp.id}
                                style={styles.employeeRow}
                                onPress={() => toggleEmployee(emp.id)}
                              >
                                <MaterialIcons
                                  name={
                                    selected ? 'check-box' : 'check-box-outline-blank'
                                  }
                                  size={20}
                                  color={selected ? '#1976d2' : '#999'}
                                />
                                <Text style={styles.employeeName}>{emp.name}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </>
                      ) : (
                        <Text style={styles.selectionEmptyText}>
                          No employees found for this location
                        </Text>
                      )
                    ) : (
                      <Text style={styles.selectionEmptyText}>
                        Select a location to view employees
                      </Text>
                    )}
                  </View>
                  {bulkAssignErrors.employee_ids && (
                    <View style={styles.errorContainer}>
                      <MaterialIcons name="error" size={14} color="#d32f2f" />
                      <Text style={styles.errorText}>{bulkAssignErrors.employee_ids}</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Actions */}
              <View style={styles.bulkActionsRow}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() =>
                    setBulkAssignForm({
                      employee_ids: [],
                      shift_id: '',
                      location_id: locationId || '',
                      site_ids: [],
                    })
                  }
                >
                  <Text style={styles.cancelButtonText}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    bulkAssignSubmitting && styles.saveButtonDisabled,
                  ]}
                  onPress={handleBulkAssignSubmit}
                  disabled={bulkAssignSubmitting}
                >
                  {bulkAssignSubmitting ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <MaterialIcons name="check" size={20} color="#fff" />
                      <Text style={styles.saveButtonText}>Assign to Selected</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Location Modal */}
      <Modal
        visible={showLocationModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowLocationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {locationModalMode === 'create' ? 'Create Location' : 'Edit Location'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {locationModalMode === 'create'
                    ? 'Add a new office location'
                    : 'Update location details'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowLocationModal(false)}
              >
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Location Name *</Text>
              <View
                style={[
                  styles.formInputContainer,
                  locationErrors.name && styles.formInputError,
                ]}
              >
                <MaterialIcons
                  name="business"
                  size={20}
                  color={locationErrors.name ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Head Office, Branch 1"
                  value={locationForm.name}
                  onChangeText={(text) => {
                    setLocationForm((p) => ({ ...p, name: text }));
                    setLocationErrors({});
                  }}
                  autoFocus
                />
              </View>
              {locationErrors.name && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={14} color="#d32f2f" />
                  <Text style={styles.errorText}>{locationErrors.name}</Text>
                </View>
              )}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setShowLocationModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, locationSubmitting && styles.saveButtonDisabled]}
                onPress={handleLocationSubmit}
                disabled={locationSubmitting}
              >
                {locationSubmitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <MaterialIcons
                      name={locationModalMode === 'create' ? 'add' : 'check'}
                      size={20}
                      color="#fff"
                    />
                    <Text style={styles.saveButtonText}>
                      {locationModalMode === 'create' ? 'Create' : 'Update'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Site Modal */}
      <Modal
        visible={showSiteModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowSiteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {siteModalMode === 'create' ? 'Create Site' : 'Edit Site'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {siteModalMode === 'create'
                    ? 'Add a new geofenced work site'
                    : 'Update site details'}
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
                  styles.formInputContainer,
                  siteErrors.location_id && styles.formInputError,
                ]}
              >
                <MaterialIcons
                  name="business"
                  size={20}
                  color={siteErrors.location_id ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.chipRow}>
                    {locations.map((loc) => (
                      <TouchableOpacity
                        key={loc.id}
                        style={[
                          styles.chip,
                          String(siteForm.location_id) === String(loc.id) &&
                            styles.chipActive,
                        ]}
                        onPress={() =>
                          setSiteForm((prev: any) => ({
                            ...prev,
                            location_id:
                              String(prev.location_id) === String(loc.id) ? '' : loc.id,
                          }))
                        }
                      >
                        <Text
                          style={[
                            styles.chipText,
                            String(siteForm.location_id) === String(loc.id) &&
                              styles.chipTextActive,
                          ]}
                        >
                          {loc.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
              {siteErrors.location_id && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={14} color="#d32f2f" />
                  <Text style={styles.errorText}>{siteErrors.location_id}</Text>
                </View>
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
                <MaterialIcons
                  name="place"
                  size={20}
                  color={siteErrors.site_name ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Main Gate, Branch Office"
                  value={siteForm.site_name}
                  onChangeText={(text) => {
                    setSiteForm((p: any) => ({ ...p, site_name: text }));
                    setSiteErrors({});
                  }}
                />
              </View>
              {siteErrors.site_name && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={14} color="#d32f2f" />
                  <Text style={styles.errorText}>{siteErrors.site_name}</Text>
                </View>
              )}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Latitude *</Text>
              <View
                style={[
                  styles.formInputContainer,
                  siteErrors.latitude && styles.formInputError,
                ]}
              >
                <MaterialIcons
                  name="my-location"
                  size={20}
                  color={siteErrors.latitude ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. 28.6139"
                  keyboardType="numeric"
                  value={String(siteForm.latitude ?? '')}
                  onChangeText={(text) => {
                    setSiteForm((p: any) => ({ ...p, latitude: text }));
                    setSiteErrors({});
                  }}
                />
              </View>
              {siteErrors.latitude && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={14} color="#d32f2f" />
                  <Text style={styles.errorText}>{siteErrors.latitude}</Text>
                </View>
              )}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Longitude *</Text>
              <View
                style={[
                  styles.formInputContainer,
                  siteErrors.longitude && styles.formInputError,
                ]}
              >
                <MaterialIcons
                  name="my-location"
                  size={20}
                  color={siteErrors.longitude ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. 77.2090"
                  keyboardType="numeric"
                  value={String(siteForm.longitude ?? '')}
                  onChangeText={(text) => {
                    setSiteForm((p: any) => ({ ...p, longitude: text }));
                    setSiteErrors({});
                  }}
                />
              </View>
              {siteErrors.longitude && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={14} color="#d32f2f" />
                  <Text style={styles.errorText}>{siteErrors.longitude}</Text>
                </View>
              )}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Radius (meters) *</Text>
              <View
                style={[
                  styles.formInputContainer,
                  siteErrors.distance_meters && styles.formInputError,
                ]}
              >
                <MaterialIcons
                  name="radius"
                  size={20}
                  color={siteErrors.distance_meters ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. 100"
                  keyboardType="numeric"
                  value={String(siteForm.distance_meters ?? '')}
                  onChangeText={(text) => {
                    setSiteForm((p: any) => ({ ...p, distance_meters: text }));
                    setSiteErrors({});
                  }}
                />
              </View>
              {siteErrors.distance_meters && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={14} color="#d32f2f" />
                  <Text style={styles.errorText}>{siteErrors.distance_meters}</Text>
                </View>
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
                    <MaterialIcons
                      name={siteModalMode === 'create' ? 'add' : 'check'}
                      size={20}
                      color="#fff"
                    />
                    <Text style={styles.saveButtonText}>
                      {siteModalMode === 'create' ? 'Create' : 'Update'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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
                    ? 'Add a new working time window'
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
                  placeholder="e.g. Morning Shift"
                  value={shiftForm.shift_name}
                  onChangeText={(text) => {
                    setShiftForm((p: any) => ({ ...p, shift_name: text }));
                    setShiftErrors({});
                  }}
                />
              </View>
              {shiftErrors.shift_name && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error" size={14} color="#d32f2f" />
                  <Text style={styles.errorText}>{shiftErrors.shift_name}</Text>
                </View>
              )}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Start Time *</Text>
              <View
                style={[
                  styles.formInputContainer,
                  shiftErrors.start_time && styles.formInputError,
                ]}
              >
                <MaterialIcons
                  name="play-arrow"
                  size={20}
                  color={shiftErrors.start_time ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <TextInput
                  style={styles.formInput}
                  placeholder="HH:MM (24h)"
                  value={shiftForm.start_time}
                  onChangeText={(text) => {
                    setShiftForm((p: any) => ({ ...p, start_time: text }));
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

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>End Time *</Text>
              <View
                style={[
                  styles.formInputContainer,
                  shiftErrors.end_time && styles.formInputError,
                ]}
              >
                <MaterialIcons
                  name="stop"
                  size={20}
                  color={shiftErrors.end_time ? '#d32f2f' : '#999'}
                  style={styles.formInputIcon}
                />
                <TextInput
                  style={styles.formInput}
                  placeholder="HH:MM (24h)"
                  value={shiftForm.end_time}
                  onChangeText={(text) => {
                    setShiftForm((p: any) => ({ ...p, end_time: text }));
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
    </SafeAreaView>
  );
};

export default OrganisationScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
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
  statsCard: {
    backgroundColor: '#e3f2fd',
    margin: 16,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#bbdefb',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  statContent: {
    flex: 1,
  },
  statValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#1976d2',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: '#1565c0',
    fontWeight: '500',
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a1a',
    paddingVertical: 12,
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
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  locationCard: {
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
  locationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  locationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e3f2fd',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  locationInfo: {
    flex: 1,
  },
  locationName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 6,
  },
  locationMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationDate: {
    fontSize: 12,
    color: '#999',
  },
  locationActions: {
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
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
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
  emptyButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  clearSearchButton: {
    backgroundColor: '#1976d2',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  clearSearchText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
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
    marginBottom: 24,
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
  // Tabs
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 6,
  },
  tabButtonActive: {
    borderBottomWidth: 3,
    borderBottomColor: '#1976d2',
  },
  tabButtonText: {
    fontSize: 13,
    color: '#777',
    fontWeight: '500',
  },
  tabButtonTextActive: {
    color: '#1976d2',
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 24,
  },
  // Generic entity cards (sites, shifts)
  entityCard: {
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
  entityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  entityIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e3f2fd',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  entityInfo: {
    flex: 1,
  },
  entityTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  entitySubtitle: {
    fontSize: 13,
    color: '#4b5563',
    marginBottom: 2,
  },
  entityMetaText: {
    fontSize: 12,
    color: '#6b7280',
  },
  // Bulk assignment
  bulkSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 16,
  },
  bulkRow: {
    marginBottom: 8,
  },
  bulkField: {
    flex: 1,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
  },
  chipActive: {
    backgroundColor: '#1976d2',
  },
  chipText: {
    fontSize: 13,
    color: '#4b5563',
  },
  chipTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  selectionContainer: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#f9fafb',
  },
  selectionEmptyText: {
    fontSize: 13,
    color: '#9ca3af',
  },
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  selectAllText: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
  },
  selectAllCount: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginVertical: 8,
  },
  employeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 8,
  },
  employeeName: {
    fontSize: 14,
    color: '#111827',
  },
  bulkActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
});