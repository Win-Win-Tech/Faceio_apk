import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getManualAttendance } from '../../api/leaveApi';

interface ManualAttendance {
  id: number | string;
  employee_name?: string;
  date?: string;
  status?: string;
  [key: string]: any;
}

interface ManualAttendanceTabProps {
  onNotify?: any;
}

export const ManualAttendanceTab: React.FC<ManualAttendanceTabProps> = ({ onNotify }): React.ReactElement => {
  const [attendances, setAttendances] = useState<ManualAttendance[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadAttendances();
  }, []);

  const loadAttendances = async () => {
    setLoading(true);
    try {
      const res = await getManualAttendance();
      setAttendances(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      onNotify?.('error', 'Manual Attendance', 'Failed to load manual attendance', undefined, { durationMs: 4000 });
      setAttendances([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAttendances();
    setRefreshing(false);
  };

  const renderAttendance = ({ item }: { item: ManualAttendance }): React.ReactElement => (
    <View style={styles.attendanceCard}>
      <View style={styles.attendanceInfo}>
        <Text style={styles.attendanceName}>{item.employee_name || 'Unknown'}</Text>
        <Text style={styles.attendanceDate}>
          {item.date ? new Date(item.date).toLocaleDateString() : '—'}
        </Text>
        <View style={[styles.statusBadge, { backgroundColor: (item.status === 'P' ? '#4caf50' : '#f44336') + '20' }]}>
          <Text style={[styles.statusText, { color: item.status === 'P' ? '#4caf50' : '#f44336' }]}>
            {item.status === 'P' ? 'Present' : item.status === 'A' ? 'Absent' : item.status || '—'}
          </Text>
        </View>
      </View>
    </View>
  );

  if (loading && attendances.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1976d2" />
        <Text style={styles.loadingText}>Loading manual attendance...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={attendances}
        renderItem={renderAttendance}
        keyExtractor={(item) => String(item.id)}
        onRefresh={onRefresh}
        refreshing={refreshing}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="edit-calendar" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No manual attendance records found</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, color: '#666' },
  listContent: { padding: 16 },
  attendanceCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 }, android: { elevation: 2 } }),
  },
  attendanceInfo: { flex: 1 },
  attendanceName: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', marginBottom: 4 },
  attendanceDate: { fontSize: 13, color: '#666', marginBottom: 8 },
  statusBadge: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 4 },
  statusText: { fontSize: 11, fontWeight: '600' },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyText: { fontSize: 16, color: '#999', marginTop: 16 },
});

