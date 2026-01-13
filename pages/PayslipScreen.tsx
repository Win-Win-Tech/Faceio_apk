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
import { Picker } from '@react-native-picker/picker';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { RecordsTab } from './payslip/RecordsTab';
import { GenerateTab } from './payslip/GenerateTab';
import { ConfigsTab } from './payslip/ConfigsTab';
import { TemplatesTab } from './payslip/TemplatesTab';
import { getLocations } from '../api/locationApi';
import { useAuthContext } from '../contexts/AuthContext';

type TabType = 'records' | 'generate' | 'configs' | 'templates';

interface Location {
  id: number | string;
  name: string;
  [key: string]: any;
}

export const PayslipScreen: React.FC<{ onNotify?: any }> = ({ onNotify }): React.ReactElement => {
  const { locationId } = useAuthContext();
  const [activeTab, setActiveTab] = useState<TabType>('records');
  const [loading, setLoading] = useState(false);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string>(
    locationId ? String(locationId) : ''
  );
  const [locationsLoading, setLocationsLoading] = useState(false);

  // Load locations on mount
  useEffect(() => {
    loadLocations();
  }, []);

  const loadLocations = useCallback(async () => {
    setLocationsLoading(true);
    try {
      const params = locationId ? { id: locationId, include_deleted: false } : { include_deleted: false };
      const res = await getLocations(params);
      if (Array.isArray(res?.data)) {
        setLocations(res.data);
      }
    } catch (error) {
      console.error('Failed to load locations:', error);
      setLocations([]);
    } finally {
      setLocationsLoading(false);
    }
  }, [locationId]);

  const tabs = [
    { id: 'records' as TabType, label: 'Records', icon: 'description' },
    { id: 'generate' as TabType, label: 'Generate', icon: 'add-circle' },
    { id: 'configs' as TabType, label: 'Configs', icon: 'settings' },
    { id: 'templates' as TabType, label: 'Templates', icon: 'format-align-left' },
  ];

  const renderTabContent = () => {
    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1976d2" />
          <Text style={styles.loadingText}>Loading payslip data...</Text>
        </View>
      );
    }

    switch (activeTab) {
      case 'records':
        return <RecordsTab onNotify={onNotify} locationId={selectedLocation} />;
      case 'generate':
        return <GenerateTab onNotify={onNotify} locationId={selectedLocation} />;
      case 'configs':
        return <ConfigsTab onNotify={onNotify} locationId={selectedLocation} />;
      case 'templates':
        return <TemplatesTab onNotify={onNotify} locationId={selectedLocation} />;
      default:
        return <RecordsTab onNotify={onNotify} locationId={selectedLocation} />;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Payslip Management</Text>
          <Text style={styles.headerSubtitle}>Manage payslips, configs & templates</Text>
        </View>
      </View>

      {/* Location Filter */}
      <View style={styles.filterSection}>
        <View style={styles.filterContent}>
          <MaterialIcons name="location-on" size={20} color="#666" />
          <View style={styles.pickerWrapper}>
            <Picker
              selectedValue={selectedLocation}
              onValueChange={(value) => setSelectedLocation(String(value))}
              style={styles.picker}
              enabled={locationId === null || locationId === undefined}
            >
              <Picker.Item label="All Locations" value="" />
              {locations.map((loc) => (
                <Picker.Item key={String(loc.id)} label={loc.name} value={String(loc.id)} />
              ))}
            </Picker>
          </View>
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
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  filterSection: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
  },
  filterContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e8e8e8',
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 12,
  },
  pickerWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  picker: {
    color: '#1a1a1a',
  },
  tabContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
  },
  tabNavigation: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 6,
    position: 'relative',
  },
  tabButtonActive: {
    backgroundColor: '#e3f2fd',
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
    left: '50%',
    marginLeft: -20,
    width: 40,
    height: 3,
    backgroundColor: '#1976d2',
    borderRadius: 2,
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
  },
});

export default PayslipScreen;

