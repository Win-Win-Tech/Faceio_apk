import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, Platform, ToastAndroid } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getLeaveRequests, approveLeaveRequest, rejectLeaveRequest } from '../../api/leaveApi';

interface LeaveRequest {
  id: number | string;
  employee_name?: string;
  leave_type?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
  [key: string]: any;
}

interface LeaveRequestsTabProps {
  onNotify?: any;
}

export const LeaveRequestsTab: React.FC<LeaveRequestsTabProps> = ({ onNotify }): React.ReactElement => {
  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert(type === 'success' ? '✓ Success' : '✗ Error', message);
    }
  };

  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadRequests();
  }, []);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const res = await getLeaveRequests();
      setRequests(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      onNotify?.('error', 'Leave Requests', 'Failed to load leave requests', undefined, { durationMs: 4000 });
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRequests();
    setRefreshing(false);
  };

  const handleApprove = async (request: LeaveRequest) => {
    try {
      await approveLeaveRequest(request.id);
      showToast('Leave request has been approved successfully.');
      onNotify?.('success', 'Request Approved', 'Leave request has been approved.');
      loadRequests();
    } catch (err: any) {
      showToast('Unable to approve request.', 'error');
      onNotify?.('error', 'Approval Failed', 'Unable to approve request.', undefined, { durationMs: 5000 });
    }
  };

  const handleReject = (request: LeaveRequest) => {
    Alert.alert('Reject Request', 'Are you sure you want to reject this leave request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          try {
            await rejectLeaveRequest(request.id);
            showToast('Leave request has been rejected successfully.');
            onNotify?.('success', 'Request Rejected', 'Leave request has been rejected.');
            loadRequests();
          } catch (err: any) {
            showToast('Unable to reject request.', 'error');
            onNotify?.('error', 'Rejection Failed', 'Unable to reject request.', undefined, { durationMs: 5000 });
          }
        },
      },
    ]);
  };

  const getStatusColor = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'approved': return '#4caf50';
      case 'rejected': return '#f44336';
      case 'pending': return '#ff9800';
      default: return '#999';
    }
  };

  const renderRequest = ({ item }: { item: LeaveRequest }): React.ReactElement => (
    <View style={styles.requestCard}>
      <View style={styles.requestInfo}>
        <Text style={styles.requestName}>{item.employee_name || 'Unknown'}</Text>
        <Text style={styles.requestType}>{item.leave_type || '—'}</Text>
        <View style={styles.requestDates}>
          <Text style={styles.requestDate}>
            {item.start_date ? new Date(item.start_date).toLocaleDateString() : '—'}
          </Text>
          <Text style={styles.requestDateSeparator}> to </Text>
          <Text style={styles.requestDate}>
            {item.end_date ? new Date(item.end_date).toLocaleDateString() : '—'}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
            {item.status || 'Pending'}
          </Text>
        </View>
      </View>
      {item.status?.toLowerCase() === 'pending' && (
        <View style={styles.requestActions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.approveButton]}
            onPress={() => handleApprove(item)}
          >
            <MaterialIcons name="check" size={18} color="#4caf50" />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.rejectButton]}
            onPress={() => handleReject(item)}
          >
            <MaterialIcons name="close" size={18} color="#f44336" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  if (loading && requests.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1976d2" />
        <Text style={styles.loadingText}>Loading leave requests...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={requests}
        renderItem={renderRequest}
        keyExtractor={(item) => String(item.id)}
        onRefresh={onRefresh}
        refreshing={refreshing}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="assignment" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No leave requests found</Text>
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
  requestCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 }, android: { elevation: 2 } }),
  },
  requestInfo: { flex: 1 },
  requestName: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', marginBottom: 4 },
  requestType: { fontSize: 13, color: '#666', marginBottom: 4 },
  requestDates: { flexDirection: 'row', marginBottom: 8 },
  requestDate: { fontSize: 12, color: '#999' },
  requestDateSeparator: { fontSize: 12, color: '#999', marginHorizontal: 4 },
  statusBadge: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 4 },
  statusText: { fontSize: 11, fontWeight: '600' },
  requestActions: { flexDirection: 'row', gap: 8 },
  actionButton: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  approveButton: { backgroundColor: '#e8f5e9' },
  rejectButton: { backgroundColor: '#ffebee' },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyText: { fontSize: 16, color: '#999', marginTop: 16 },
});

