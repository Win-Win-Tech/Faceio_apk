import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform, ScrollView, TextInput } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getLocationWeekoffs, getEmployeeWeekoffs } from '../../api/leaveApi';
import { Picker } from '@react-native-picker/picker';

interface Weekoff {
  id: number | string;
  location_name?: string;
  employee_name?: string;
  day?: string;
  [key: string]: any;
}

interface WeekoffsTabProps {
  onNotify?: any;
}

export const WeekoffsTab: React.FC<WeekoffsTabProps> = ({ onNotify }): React.ReactElement => {
  const [locationWeekoffs, setLocationWeekoffs] = useState<Weekoff[]>([]);
  const [employeeWeekoffs, setEmployeeWeekoffs] = useState<Weekoff[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState<'location' | 'employee'>('location');

  useEffect(() => {
    loadWeekoffs();
  }, [activeView]);

  const loadWeekoffs = async () => {
    setLoading(true);
    try {
      if (activeView === 'location') {
        const res = await getLocationWeekoffs();
        setLocationWeekoffs(Array.isArray(res.data) ? res.data : []);
      } else {
        const res = await getEmployeeWeekoffs();
        setEmployeeWeekoffs(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err: any) {
      onNotify?.('error', 'Weekoffs', 'Failed to load weekoffs', undefined, { durationMs: 4000 });
      if (activeView === 'location') {
        setLocationWeekoffs([]);
      } else {
        setEmployeeWeekoffs([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const currentData = activeView === 'location' ? locationWeekoffs : employeeWeekoffs;

  const renderWeekoff = (item: Weekoff, index: number) => (
    <View key={String(item.id || index)} style={styles.weekoffCard}>
      <View style={styles.weekoffInfo}>
        <Text style={styles.weekoffName}>
          {activeView === 'location' ? item.location_name : item.employee_name || 'Unknown'}
        </Text>
        <Text style={styles.weekoffDay}>{item.day || '—'}</Text>
      </View>
    </View>
  );

  if (loading && currentData.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1976d2" />
        <Text style={styles.loadingText}>Loading weekoffs...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.toggleButton, activeView === 'location' && styles.toggleButtonActive]}
          onPress={() => setActiveView('location')}
        >
          <Text style={[styles.toggleText, activeView === 'location' && styles.toggleTextActive]}>
            Location Weekoffs
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleButton, activeView === 'employee' && styles.toggleButtonActive]}
          onPress={() => setActiveView('employee')}
        >
          <Text style={[styles.toggleText, activeView === 'employee' && styles.toggleTextActive]}>
            Employee Weekoffs
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.listContainer} contentContainerStyle={styles.listContent}>
        {currentData.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialIcons name="weekend" size={64} color="#ccc" />
            <Text style={styles.emptyText}>
              No {activeView === 'location' ? 'location' : 'employee'} weekoffs found
            </Text>
          </View>
        ) : (
          currentData.map((item, index) => renderWeekoff(item, index))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, color: '#666' },
  toggleContainer: { flexDirection: 'row', backgroundColor: '#fff', padding: 8, borderBottomWidth: 1, borderBottomColor: '#e8e8e8' },
  toggleButton: { flex: 1, padding: 12, alignItems: 'center', borderRadius: 8, marginHorizontal: 4 },
  toggleButtonActive: { backgroundColor: '#e3f2fd' },
  toggleText: { fontSize: 14, fontWeight: '500', color: '#999' },
  toggleTextActive: { color: '#1976d2', fontWeight: '600' },
  listContainer: { flex: 1 },
  listContent: { padding: 16 },
  weekoffCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 }, android: { elevation: 2 } }),
  },
  weekoffInfo: { flex: 1 },
  weekoffName: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', marginBottom: 4 },
  weekoffDay: { fontSize: 13, color: '#666' },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyText: { fontSize: 16, color: '#999', marginTop: 16 },
});

