import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { LocationsTab } from './organisation/LocationsTab';
import { SitesTab } from './organisation/SitesTab';
import { ShiftsTab } from './organisation/ShiftsTab';
import { BulkAssignmentTab } from './organisation/BulkAssignmentTab';
import { getLocations } from '../api/locationApi';
import { getSites } from '../api/siteApi';
import { getShifts } from '../api/shiftApi';
import { useAuthContext } from '../contexts/AuthContext';

type TabType = 'locations' | 'sites' | 'shifts' | 'bulk-assignment';

interface Location {
  id: number | string;
  name: string;
  [key: string]: any;
}

interface Site {
  id: number | string;
  site_name: string;
  location?: number | string;
  [key: string]: any;
}

interface Shift {
  id: number | string;
  shift_name: string;
  start_time: string;
  end_time: string;
  [key: string]: any;
}

export const OrganisationScreen: React.FC<{ onNotify?: any }> = ({ onNotify }): React.ReactElement => {
  const { locationId } = useAuthContext();
  const [activeTab, setActiveTab] = useState<TabType>('locations');
  
  // Shared data state
  const [locations, setLocations] = useState<Location[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);

  // Load all required data on mount (in parallel for better performance)
  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      // Load all APIs in parallel for faster loading
      const locationParams = locationId ? { id: locationId, include_deleted: false } : { include_deleted: false };
      const siteParams = locationId ? { location: locationId } : {};
      const shiftParams = locationId ? { location_id: locationId } : {};

      const [locationsRes, sitesRes, shiftsRes] = await Promise.all([
        getLocations(locationParams),
        getSites(siteParams),
        getShifts(shiftParams),
      ]);

      // Process locations
      const loadedLocations = Array.isArray(locationsRes?.data) 
        ? locationsRes.data 
        : (Array.isArray(locationsRes) ? locationsRes : []);
      setLocations(loadedLocations);

      // Process sites
      if (Array.isArray(sitesRes?.data)) {
        const filteredSites = locationId
          ? sitesRes.data.filter((site: Site) => String(site.location) === String(locationId))
          : sitesRes.data;
        setSites(filteredSites);
      }

      // Process shifts
      if (Array.isArray(shiftsRes?.data)) {
        setShifts(shiftsRes.data);
      }
    } catch (error) {
      onNotify?.('error', 'Data Loading', 'Failed to load organisation data', undefined, { durationMs: 4000 });
    } finally {
      setLoading(false);
    }
  }, [locationId, onNotify]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Refresh callbacks for tabs to trigger reloads
  const refreshLocations = useCallback(async () => {
    try {
      const params = locationId ? { id: locationId, include_deleted: false } : { include_deleted: false };
      const res = await getLocations(params);
      const loadedLocations = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      setLocations(loadedLocations);
    } catch (error) {
      onNotify?.('error', 'Locations', 'Failed to refresh locations', undefined, { durationMs: 4000 });
    }
  }, [locationId, onNotify]);

  const refreshSites = useCallback(async () => {
    try {
      const params = locationId ? { location: locationId } : {};
      const res = await getSites(params);
      if (Array.isArray(res?.data)) {
        const filteredSites = locationId
          ? res.data.filter((site: Site) => String(site.location) === String(locationId))
          : res.data;
        setSites(filteredSites);
      }
    } catch (error) {
      onNotify?.('error', 'Sites', 'Failed to refresh sites', undefined, { durationMs: 4000 });
    }
  }, [locationId, onNotify]);

  const refreshShifts = useCallback(async () => {
    try {
      const params = locationId ? { location_id: locationId } : {};
      const res = await getShifts(params);
      if (Array.isArray(res?.data)) {
        setShifts(res.data);
      }
    } catch (error) {
      onNotify?.('error', 'Shifts', 'Failed to refresh shifts', undefined, { durationMs: 4000 });
    }
  }, [locationId, onNotify]);

  const refreshAll = useCallback(() => {
    loadAllData();
  }, [loadAllData]);

  const tabs = [
    { id: 'locations' as TabType, label: 'Locations', icon: 'location-on' },
    { id: 'sites' as TabType, label: 'Sites', icon: 'place' },
    { id: 'shifts' as TabType, label: 'Shifts', icon: 'schedule' },
    { id: 'bulk-assignment' as TabType, label: 'Bulk Assignment', icon: 'assignment' },
  ];

  const renderTabContent = () => {
    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1976d2" />
          <Text style={styles.loadingText}>Loading organisation data...</Text>
        </View>
      );
    }

    switch (activeTab) {
      case 'locations':
        return (
          <LocationsTab
            onNotify={onNotify}
            locations={locations}
            refreshLocations={refreshLocations}
            refreshAll={refreshAll}
          />
        );
      case 'sites':
        return (
          <SitesTab
            onNotify={onNotify}
            locations={locations}
            sites={sites}
            shifts={shifts}
            refreshSites={refreshSites}
            refreshShifts={refreshShifts}
            refreshAll={refreshAll}
          />
        );
      case 'shifts':
        return (
          <ShiftsTab
            onNotify={onNotify}
            shifts={shifts}
            refreshShifts={refreshShifts}
            refreshAll={refreshAll}
          />
        );
      case 'bulk-assignment':
        return (
          <BulkAssignmentTab
            onNotify={onNotify}
            locations={locations}
            sites={sites}
            shifts={shifts}
            refreshAll={refreshAll}
          />
        );
      default:
        return (
          <LocationsTab
            onNotify={onNotify}
            locations={locations}
            refreshLocations={refreshLocations}
            refreshAll={refreshAll}
          />
        );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Organisation Setup</Text>
          <Text style={styles.headerSubtitle}>Manage locations, sites, shifts & assignments</Text>
        </View>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <View style={styles.tabNavigation}>
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabButton, isActive && styles.tabButtonActive]}
                onPress={() => setActiveTab(tab.id)}
              >
                <MaterialIcons
                  name={tab.icon as any}
                  size={18}
                  color={isActive ? '#1976d2' : '#999'}
                />
                <Text style={[styles.tabButtonText, isActive && styles.tabButtonTextActive]}>
                  {tab.label}
                </Text>
                {isActive && <View style={styles.tabIndicator} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Tab Content */}
      <View style={styles.tabContent}>{renderTabContent()}</View>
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
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#666',
  },
  tabContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  tabNavigation: {
    flexDirection: 'row',
    paddingHorizontal: 8,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    gap: 6,
    position: 'relative',
  },
  tabButtonActive: {
    backgroundColor: '#f8f9fa',
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#999',
  },
  tabButtonTextActive: {
    color: '#1976d2',
    fontWeight: '600',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#1976d2',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  tabContent: {
    flex: 1,
  },
  loadingContainer: {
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
});
