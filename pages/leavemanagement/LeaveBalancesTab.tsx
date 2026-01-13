import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getLeaveBalances } from '../../api/leaveApi';

interface LeaveBalance {
  id: number | string;
  employee_name?: string;
  leave_type?: string;
  balance?: number;
  [key: string]: any;
}

interface LeaveBalancesTabProps {
  onNotify?: any;
}

export const LeaveBalancesTab: React.FC<LeaveBalancesTabProps> = ({ onNotify }): React.ReactElement => {
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadBalances();
  }, []);

  const loadBalances = async () => {
    setLoading(true);
    try {
      const res = await getLeaveBalances();
      setBalances(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      onNotify?.('error', 'Leave Balances', 'Failed to load leave balances', undefined, { durationMs: 4000 });
      setBalances([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBalances();
    setRefreshing(false);
  };

  const renderBalance = ({ item }: { item: LeaveBalance }): React.ReactElement => (
    <View style={styles.balanceCard}>
      <View style={styles.balanceInfo}>
        <Text style={styles.balanceName}>{item.employee_name || 'Unknown'}</Text>
        <Text style={styles.balanceType}>{item.leave_type || '—'}</Text>
      </View>
      <View style={styles.balanceAmount}>
        <Text style={styles.balanceValue}>{item.balance ?? 0}</Text>
        <Text style={styles.balanceLabel}>days</Text>
      </View>
    </View>
  );

  if (loading && balances.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1976d2" />
        <Text style={styles.loadingText}>Loading leave balances...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={balances}
        renderItem={renderBalance}
        keyExtractor={(item) => String(item.id)}
        onRefresh={onRefresh}
        refreshing={refreshing}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="account-balance-wallet" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No leave balances found</Text>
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
  balanceCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 }, android: { elevation: 2 } }),
  },
  balanceInfo: { flex: 1 },
  balanceName: { fontSize: 16, fontWeight: '600', color: '#1a1a1a', marginBottom: 4 },
  balanceType: { fontSize: 13, color: '#666' },
  balanceAmount: { alignItems: 'flex-end' },
  balanceValue: { fontSize: 24, fontWeight: '700', color: '#1976d2' },
  balanceLabel: { fontSize: 12, color: '#999', marginTop: 2 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyText: { fontSize: 16, color: '#999', marginTop: 16 },
});

