import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Platform,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import useAuth from '../hooks/useAuth';
import { getTodayAttendanceSummary } from '../api/attendanceApi';
import { getEmployees } from '../api/employeeApi';
import { navigateToScreen } from '../utils/screenNavigationService';

interface QuickActionCard {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  bgColor: string;
  route: string;
  roles?: string[];
}

const allQuickActions: QuickActionCard[] = [
  // {
  //   id: 'attendance',
  //   title: 'Mark Attendance',
  //   subtitle: 'Scan your face',
  //   icon: 'photo-camera',
  //   iconColor: '#1976d2',
  //   bgColor: '#e3f2fd',
  //   route: 'AttendanceTab',
  //   roles: ['superadmin', 'admin'],
  // },
  {
    id: 'employees',
    title: 'Employees',
    subtitle: 'Manage team',
    icon: 'people',
    iconColor: '#388e3c',
    bgColor: '#e8f5e9',
    route: 'EmployeesTab',
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'reports',
    title: 'Reports',
    subtitle: 'View analytics',
    icon: 'assessment',
    iconColor: '#f57c00',
    bgColor: '#fff3e0',
    route: 'ReportsTab',
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'users',
    title: 'Users',
    subtitle: 'Manage users',
    icon: 'group',
    iconColor: '#7b1fa2',
    bgColor: '#f3e5f5',
    route: 'UsersTab',
    roles: ['superadmin'],
  },
  {
    id: 'organisation',
    title: 'Organisation',
    subtitle: 'Locations',
    icon: 'business',
    iconColor: '#d32f2f',
    bgColor: '#ffebee',
    route: 'OrganisationTab',
    roles: ['superadmin'],
  },
  {
    id: 'about',
    title: 'About',
    subtitle: 'App info',
    icon: 'info',
    iconColor: '#0288d1',
    bgColor: '#e1f5fe',
    route: 'AboutTab',
    roles: ['superadmin', 'admin'],
  },
];

interface StatCard {
  id: string;
  title: string;
  value: string;
  icon: string;
  iconColor: string;
  bgColor: string;
  trend?: string;
  trendUp?: boolean;
}


export const DashboardScreen: React.FC = (): React.ReactElement => {
  const { name, loading: authLoading, isAuthenticated, role } = useAuth();
  const navigation = useNavigation<any>();
  const [todayCount, setTodayCount] = useState<number>(0);
  const [totalEmployees, setTotalEmployees] = useState<number>(0);
  const [pendingActions, setPendingActions] = useState<number>(0);
  const [loadingStats, setLoadingStats] = useState<boolean>(false);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  const navigateTo = (routeName: string) => {
    // Use the screen navigation service to request drawer navigation
    navigateToScreen(routeName);
  };

  // Get quick actions filtered by user role
  const getVisibleQuickActions = () => {
    const userRole = role?.toLowerCase() || 'admin';
    return allQuickActions.filter((action) => {
      if (!action.roles || action.roles.length === 0) return true;
      return action.roles.includes(userRole);
    });
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  const formatTime = (ts: number | null) => {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  };

  useEffect(() => {
    // Wait for auth to initialize and ensure we are authenticated before loading stats
    if (authLoading) return;
    if (!isAuthenticated) return;
    loadStats();
  }, [authLoading, isAuthenticated]);

  const loadStats = async () => {
    setLoadingStats(true);
    try {
      const [attRes, empRes] = await Promise.all([
        getTodayAttendanceSummary(),
        getEmployees({ limit: 10000 }),
      ]);

      const attendanceData = Array.isArray(attRes.data) ? attRes.data : [];
      const employeesData = Array.isArray(empRes.data) ? empRes.data : [];

      // Count today's attendance: items with a check-in value
      const countToday = attendanceData.filter((it: any) => {
        const checkin = it.check_in ?? it.checkin ?? it.checkIn ?? it.checkInTime ?? it.check_in_time;
        return checkin && checkin !== '-' && checkin !== null;
      }).length;

      // Pending actions: employees with check-in but no check-out (incomplete)
      const pending = attendanceData.filter((it: any) => {
        const checkin = it.check_in ?? it.checkin ?? it.checkIn ?? it.checkInTime ?? it.check_in_time;
        const checkout = it.check_out ?? it.checkout ?? it.checkOut ?? it.check_out_time;
        const hasCheckin = checkin && checkin !== '-' && checkin !== null;
        const hasCheckout = checkout && checkout !== '-' && checkout !== null;
        return hasCheckin && !hasCheckout;
      }).length;

      // Build recent activity list: include check-in and check-out events separately
      const activities: any[] = [];
      attendanceData.forEach((it: any) => {
        const employeeName = it.employee_name ?? it.employee?.name ?? it.name ?? it.user?.name ?? 'Unknown';
        const checkin = it.check_in ?? it.checkin ?? it.checkIn ?? it.checkInTime ?? it.check_in_time;
        const checkout = it.check_out ?? it.checkout ?? it.checkOut ?? it.check_out_time;

        if (checkin && checkin !== '-' && checkin !== null) {
          activities.push({
            id: `${it.id ?? Math.random()}-in`,
            type: 'checkin',
            name: employeeName,
            time: checkin,
          });
        }
        if (checkout && checkout !== '-' && checkout !== null) {
          activities.push({
            id: `${it.id ?? Math.random()}-out`,
            type: 'checkout',
            name: employeeName,
            time: checkout,
          });
        }
      });

      // Normalize times and sort by most recent
      const normalizeTime = (t: any) => {
        const d = new Date(t);
        return isNaN(d.getTime()) ? null : d.getTime();
      };

      const sorted = activities
        .map((a) => ({ ...a, _ts: normalizeTime(a.time) }))
        .filter((a) => a._ts !== null)
        .sort((a, b) => b._ts - a._ts)
        .slice(0, 6);

      setRecentActivity(sorted);

      setTodayCount(countToday);
      setTotalEmployees(employeesData.length);
      setPendingActions(pending);
    } catch (err) {
      console.error('Failed to load dashboard stats', err);
    } finally {
      setLoadingStats(false);
    }
  };

  const statCards: StatCard[] = [
    {
      id: 'today-attendance',
      title: "Today's Attendance",
      value: String(todayCount),
      icon: 'people',
      iconColor: '#1976d2',
      bgColor: '#e3f2fd',
      trend: 'View Details',
    },
    {
      id: 'total-employees',
      title: 'Total Employees',
      value: String(totalEmployees),
      icon: 'badge',
      iconColor: '#388e3c',
      bgColor: '#e8f5e9',
      trend: 'Manage',
    },
    {
      id: 'pending-actions',
      title: 'Pending Actions',
      value: String(pendingActions),
      icon: 'notifications',
      iconColor: '#f57c00',
      bgColor: '#fff3e0',
      trend: 'Review',
    },
  ];

  const handleStatPress = (statId: string) => {
    // Map stat id -> route name
    const map: Record<string, string> = {
      'today-attendance': 'ReportsTab',
      'total-employees': 'EmployeesTab',
      'pending-actions': 'ReportsTab',
    };
    const route = map[statId];
    if (route) {
      navigateTo(route);
    } else {
      // fallback: go to reports
      navigateTo('ReportsTab');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Header */}
        <View style={styles.welcomeCard}>
          <View style={styles.welcomeHeader}>
            <View style={styles.welcomeTextContainer}>
              <Text style={styles.greetingText}>{getGreeting()}</Text>
              <Text style={styles.nameText}>{name || 'User'}!</Text>
              <Text style={styles.welcomeSubtext}>
                Welcome to your attendance dashboard
              </Text>
            </View>
            <View style={styles.welcomeIconContainer}>
              <MaterialIcons name="wb-sunny" size={48} color="#ffffff" />
            </View>
          </View>
        </View>

        {/* Statistics Cards */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Overview</Text>
          <View style={styles.statsContainer}>
            {statCards.map((stat) => (
              <View key={stat.id} style={styles.statCard}>
                <View style={[styles.statIconContainer, { backgroundColor: stat.bgColor }]}>
                  <MaterialIcons name={stat.icon} size={24} color={stat.iconColor} />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statTitle}>{stat.title}</Text>
                  {stat.trend && (
                    <TouchableOpacity onPress={() => handleStatPress(stat.id)}>
                      <Text style={styles.statTrend}>{stat.trend} →</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Quick Actions Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            {getVisibleQuickActions().map((action: QuickActionCard) => (
              <TouchableOpacity
                key={action.id}
                style={styles.actionCard}
                onPress={() => navigateTo(action.route)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.actionIconContainer,
                    { backgroundColor: action.bgColor },
                  ]}
                >
                  <MaterialIcons
                    name={action.icon}
                    size={28}
                    color={action.iconColor}
                  />
                </View>
                <Text style={styles.actionTitle}>{action.title}</Text>
                <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <View style={styles.activityCard}>
            {loadingStats ? (
              <View style={[styles.emptyActivity, { paddingVertical: 24 }]}>
                <ActivityIndicator size="small" color="#1976d2" />
                <Text style={[styles.emptyActivityText, { marginTop: 12 }]}>Loading activity...</Text>
              </View>
            ) : recentActivity.length === 0 ? (
              <View style={styles.emptyActivity}>
                <MaterialIcons name="history" size={48} color="#ccc" />
                <Text style={styles.emptyActivityText}>No recent activity</Text>
                <Text style={styles.emptyActivitySubtext}>
                  Activity will appear here once you start using the app
                </Text>
              </View>
            ) : (
              <FlatList
                data={recentActivity}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <View style={styles.activityItem}>
                    <View style={styles.activityIconWrap}>
                      <MaterialIcons
                        name={item.type === 'checkin' ? 'login' : 'logout'}
                        size={20}
                        color={item.type === 'checkin' ? '#388e3c' : '#d32f2f'}
                      />
                    </View>
                    <View style={styles.activityInfo}>
                      <Text style={styles.activityName}>{item.name}</Text>
                      <Text style={styles.activityText}>
                        {item.type === 'checkin' ? 'Checked in' : 'Checked out'} • {formatTime(item._ts)}
                      </Text>
                    </View>
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  welcomeCard: {
    backgroundColor: '#1976d2',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#1976d2',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  welcomeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  welcomeTextContainer: {
    flex: 1,
  },
  greetingText: {
    fontSize: 16,
    color: '#bbdefb',
    fontWeight: '500',
    marginBottom: 4,
  },
  nameText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  welcomeSubtext: {
    fontSize: 14,
    color: '#e3f2fd',
    fontWeight: '500',
    lineHeight: 20,
  },
  welcomeIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 16,
    letterSpacing: 0.3,
  },
  statsContainer: {
    gap: 12,
  },
  statCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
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
  statIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  statContent: {
    flex: 1,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 2,
  },
  statTitle: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    marginBottom: 4,
  },
  statTrend: {
    fontSize: 12,
    color: '#1976d2',
    fontWeight: '600',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  actionCard: {
    width: '33.33%',
    padding: 6,
  },
  actionIconContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  actionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 2,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  actionSubtitle: {
    fontSize: 10,
    color: '#666',
    fontWeight: '500',
    textAlign: 'center',
  },
  activityCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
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
  emptyActivity: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyActivityText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyActivitySubtext: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
    lineHeight: 18,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomColor: '#f2f2f2',
    borderBottomWidth: 1,
  },
  activityIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
    marginRight: 12,
  },
  activityInfo: {
    flex: 1,
  },
  activityName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#222',
  },
  activityText: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
});