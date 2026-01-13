import React, { useState } from 'react';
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
import { LeaveTypesTab } from './leavemanagement/LeaveTypesTab';
import { HolidaysTab } from './leavemanagement/HolidaysTab';
import { LeaveRequestsTab } from './leavemanagement/LeaveRequestsTab';
import { LeaveBalancesTab } from './leavemanagement/LeaveBalancesTab';
import { ManualAttendanceTab } from './leavemanagement/ManualAttendanceTab';
import { WeekoffsTab } from './leavemanagement/WeekoffsTab';

type TabType = 'leave-types' | 'holidays' | 'requests' | 'balances' | 'manual-attendance' | 'weekoffs';

export const LeaveManagementScreen: React.FC<{ onNotify?: any }> = ({ onNotify }): React.ReactElement => {
  const [activeTab, setActiveTab] = useState<TabType>('leave-types');
  const [loading, setLoading] = useState(false);

  const tabs = [
    { id: 'leave-types' as TabType, label: 'Types', icon: 'category' },
    { id: 'holidays' as TabType, label: 'Holidays', icon: 'event' },
    { id: 'requests' as TabType, label: 'Requests', icon: 'assignment' },
    { id: 'balances' as TabType, label: 'Balances', icon: 'account-balance-wallet' },
    { id: 'manual-attendance' as TabType, label: 'Manual', icon: 'edit-calendar' },
    { id: 'weekoffs' as TabType, label: 'Weekoffs', icon: 'weekend' },
  ];

  const renderTabContent = () => {
    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1976d2" />
          <Text style={styles.loadingText}>Loading leave management data...</Text>
        </View>
      );
    }

    switch (activeTab) {
      case 'leave-types':
        return <LeaveTypesTab onNotify={onNotify} />;
      case 'holidays':
        return <HolidaysTab onNotify={onNotify} />;
      case 'requests':
        return <LeaveRequestsTab onNotify={onNotify} />;
      case 'balances':
        return <LeaveBalancesTab onNotify={onNotify} />;
      case 'manual-attendance':
        return <ManualAttendanceTab onNotify={onNotify} />;
      case 'weekoffs':
        return <WeekoffsTab onNotify={onNotify} />;
      default:
        return <LeaveTypesTab onNotify={onNotify} />;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Leave Management</Text>
          <Text style={styles.headerSubtitle}>Manage leaves, holidays & attendance</Text>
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
                  size={16}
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
  tabContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
  },
  tabNavigation: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    paddingVertical: 8,
    flexWrap: 'wrap',
  },
  tabButton: {
    flex: 1,
    minWidth: '30%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 8,
    gap: 4,
    position: 'relative',
    margin: 2,
  },
  tabButtonActive: {
    backgroundColor: '#e3f2fd',
  },
  tabButtonText: {
    fontSize: 12,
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
    marginLeft: -15,
    width: 30,
    height: 2,
    backgroundColor: '#1976d2',
    borderRadius: 1,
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

export default LeaveManagementScreen;

