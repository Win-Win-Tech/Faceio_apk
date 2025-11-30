import React, { useState, useEffect, useMemo } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Platform,
  TextInput,
  Animated,
  Modal,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import {
  getTodayAttendanceSummary,
  getMonthlyAttendanceStatus,
  exportTodayAttendanceSummary,
  exportMonthlyAttendanceStatus,
} from '../api/attendanceApi';
import { getPayroll, generatePayroll, exportPayroll } from '../api/payrollApi';
import { getEmployees } from '../api/employeeApi';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

// Professional color palette
const COLORS = {
  primary: '#2563eb',
  primaryDark: '#1e40af',
  primaryLight: '#dbeafe',
  background: '#f8fafc',
  surface: '#ffffff',
  text: '#0f172a',
  textSecondary: '#64748b',
  textTertiary: '#94a3b8',
  border: '#e2e8f0',
  success: '#10b981',
  error: '#ef4444',
  warning: '#f59e0b',
  info: '#0ea5e9',
};

// Simple mobile-friendly dropdown that shows options in a modal.
// Simple mobile-friendly dropdown that shows options in a modal.
const MobileDropdown: React.FC<any> = ({ value, onValueChange, options = [], containerStyle }) => {
  const [open, setOpen] = useState(false);
  const selected = options.find((o: any) => o.value === value)?.label || options[0]?.label || '';
  return (
    <>
      <TouchableOpacity
        style={[{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border }, containerStyle]}
        onPress={() => setOpen(true)}
        activeOpacity={0.85}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: COLORS.text }}>{selected}</Text>
          <MaterialIcons name="arrow-drop-down" size={22} color={COLORS.textSecondary} />
        </View>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 }}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <View style={{
            width: '100%', maxWidth: 400, backgroundColor: COLORS.surface, borderRadius: 12, paddingVertical: 8, maxHeight: 320, ...Platform.select({
              ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
              },
              android: {
                elevation: 8,
              },
            })
          }}>
            <ScrollView>
              {options.map((opt: any, index: number) => (
                <TouchableOpacity
                  key={String(opt.value)}
                  onPress={() => { onValueChange(opt.value); setOpen(false); }}
                  style={{
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    borderBottomWidth: index < options.length - 1 ? 1 : 0,
                    borderBottomColor: COLORS.border,
                    backgroundColor: opt.value === value ? COLORS.primaryLight : 'transparent'
                  }}
                >
                  <Text style={{
                    color: opt.value === value ? COLORS.primary : COLORS.text,
                    fontWeight: opt.value === value ? '600' : '400',
                    fontSize: 15
                  }}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );

};

interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface Employee {
  id: number | string;
  name: string;
}

export const ReportsScreen: React.FC = (): React.ReactElement => {
  // ensure API base is available for constructing absolute URLs
  // (prevents Android cleartext/network security issues when backend
  // returns relative or http:// URLs)
  // Importing here to keep top-of-file diffs small — module is lightweight.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { API_BASE_URL } = require('../config/apiConfig');
  const [activeTab, setActiveTab] = useState<'today' | 'monthly'>('today');

  // Today's data
  const [todayData, setTodayData] = useState<any[]>([]);
  const [todayLoading, setTodayLoading] = useState(false);
  const [todayError, setTodayError] = useState<string | null>(null);
  // Today's date filter (today, yesterday, week, custom)
  const [todayDateFilter, setTodayDateFilter] = useState<'today' | 'yesterday' | 'week' | 'custom'>('today');
  const [todayCustomStart, setTodayCustomStart] = useState<Date | null>(null);
  const [todayCustomEnd, setTodayCustomEnd] = useState<Date | null>(null);
  const [showTodayPickerFor, setShowTodayPickerFor] = useState<'start' | 'end' | null>(null);

  // Monthly data
  const [monthlyData, setMonthlyData] = useState<any[]>([]);
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [monthlyError, setMonthlyError] = useState<string | null>(null);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [pickerDate, setPickerDate] = useState<Date>(new Date());
  const [employeeList, setEmployeeList] = useState<Employee[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [monthPickerVisible, setMonthPickerVisible] = useState(true);
  const [tempSelectedYear, setTempSelectedYear] = useState(new Date().getFullYear());


  // Payroll data
  const [payrollData, setPayrollData] = useState<any[]>([]);
  const [payrollLoading, setPayrollLoading] = useState(false);
  const [payrollError, setPayrollError] = useState<string | null>(null);
  const [payrollMonth, setPayrollMonth] = useState(getCurrentMonth());

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    return `${months[d.getMonth()]} ${d.getFullYear()}`;
  });

  const [tempSelectedMonth, setTempSelectedMonth] = useState(() => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    return months[new Date().getMonth()];
  });

  const convertToAPIFormat = (monthYear: string): string => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];

    const [monthName, year] = monthYear.split(' ');
    const monthIndex = months.indexOf(monthName);

    if (monthIndex === -1) return monthYear; // Already in YYYY-MM format

    const monthNumber = String(monthIndex + 1).padStart(2, '0');
    return `${year}-${monthNumber}`;
  };

  const renderMonthlyItem = ({ item }: { item: any }) => {
    const present = Number(item.present ?? 0);
    const absent = Number(item.absent ?? 0);
    const percentage = calculateAttendancePercentage(present, absent);
    const status = getAttendanceStatus(percentage);

    return (
      <View style={styles.monthlyCard}>
        <View style={styles.monthlyCardHeader}>
          <View style={styles.monthlyEmployeeInfo}>
            <View style={styles.employeeAvatar}>
              <Text style={styles.employeeAvatarText}>{String(item.name || '?').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.employeeDetails}>
              <Text style={styles.monthlyEmployeeName} numberOfLines={1}>{item.name || '—'}</Text>
              <Text style={styles.monthlyEmployeeId}>Present: {present} • Absent: {absent}</Text>
            </View>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: `${status.color}22` }]}>
            <Text style={[styles.statusBadgeText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Attendance</Text>
            <Text style={[styles.progressPercentage, { color: status.color }]}>{percentage}%</Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${percentage}%`, backgroundColor: status.color }]} />
            </View>
          </View>
        </View>

        <View style={styles.monthlyCardStats}>
          <View style={styles.monthlyStat}>
            <View style={[styles.monthlyStatIcon, { backgroundColor: COLORS.success + '15' }]}>
              <MaterialIcons name="check-circle" size={18} color={COLORS.success} />
            </View>
            <View style={styles.monthlyStatContent}>
              <Text style={styles.monthlyStatLabel}>Present</Text>
              <Text style={styles.monthlyStatValue}>{present}</Text>
            </View>
          </View>

          <View style={styles.monthlyStat}>
            <View style={[styles.monthlyStatIcon, { backgroundColor: COLORS.error + '15' }]}>
              <MaterialIcons name="cancel" size={18} color={COLORS.error} />
            </View>
            <View style={styles.monthlyStatContent}>
              <Text style={styles.monthlyStatLabel}>Absent</Text>
              <Text style={styles.monthlyStatValue}>{absent}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [lastLoadParams, setLastLoadParams] = useState<any>(null);
  const [lastLoadRaw, setLastLoadRaw] = useState<any>(null);
  const [lastNormalizedLength, setLastNormalizedLength] = useState<number | null>(null);
  const [lastFilteredLength, setLastFilteredLength] = useState<number | null>(null);

  function getCurrentMonth(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  // helper to format a Date to YYYY-MM
  const formatToMonth = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

  const showToast = (message: string, type: ToastMessage['type'] = 'info') => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => removeToast(id), 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // API calls
  // loadToday accepts an optional override filter so callers (like the dropdown)
  // can pass the intended filter immediately without waiting for state updates.
  const loadToday = async (filterOverride?: 'today' | 'yesterday' | 'week' | 'custom') => {
    const filter = filterOverride ?? todayDateFilter;

    // validate custom range
    if (filter === 'custom') {
      if (!todayCustomStart || !todayCustomEnd) {
        setTodayError('Please select both start and end dates for custom range.');
        return;
      }
      if (todayCustomStart > todayCustomEnd) {
        setTodayError('Start date cannot be after end date.');
        return;
      }
    }

    setTodayLoading(true);
    setTodayError(null);
    // clear existing data while loading to avoid stale table
    setTodayData([]);
    console.log('[Reports] loadToday - filter:', filter);
    try {
      const today = new Date();
      const fmt = (d: Date) => d.toISOString().slice(0, 10);
      const params: Record<string, string> = {};
      if (filter === 'today') {
        params.start_date = fmt(today);
        params.end_date = fmt(today);
      } else if (filter === 'yesterday') {
        const y = new Date(today);
        y.setDate(y.getDate() - 1);
        params.start_date = fmt(y);
        params.end_date = fmt(y);
      } else if (filter === 'week') {
        // This week = previous 6 days + today (7 days total)
        const d = new Date(today);
        const sixDaysAgo = new Date(d);
        sixDaysAgo.setDate(d.getDate() - 6);
        params.start_date = fmt(sixDaysAgo);
        params.end_date = fmt(today);
      } else if (filter === 'custom') {
        params.start_date = todayCustomStart ? fmt(todayCustomStart) : '';
        params.end_date = todayCustomEnd ? fmt(todayCustomEnd) : '';
      }      // Use api helper so httpClient attaches auth headers
      console.log('[Reports] loadToday - params:', params);
      setLastLoadParams(params);
      const res = await getTodayAttendanceSummary(params);
      console.log('[Reports] loadToday - response status:', res?.status);
      const data = res?.data;
      console.log('[Reports] loadToday - raw data:', data);
      setLastLoadRaw(data);
      let normalized: any[] = [];
      if (Array.isArray(data)) normalized = data;
      else if (data && Array.isArray(data.data)) normalized = data.data;
      else if (data && Array.isArray(data.results)) normalized = data.results;
      else if (data && typeof data === 'object') {
        // try to infer array-like values
        const possible = Object.values(data).find((v) => Array.isArray(v));
        if (Array.isArray(possible)) normalized = possible as any[];
      }

      console.log('[Reports] loadToday - normalized length:', normalized.length);
      setLastNormalizedLength(normalized.length);

      // If we requested a specific date range, filter the returned rows to only
      // include rows whose `date` matches the requested range. This guards against
      // server-side timezone issues where the payload may include adjacent dates.
      let finalData = normalized;
      const start = params.start_date;
      const end = params.end_date;
      if (start && end) {
        const allowed: string[] = [];
        try {
          const s = new Date(start);
          const e = new Date(end);
          for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
            allowed.push(d.toISOString().slice(0, 10));
          }
        } catch (ex) {
          // ignore
        }
        const filtered = normalized.filter((r: any) => allowed.includes(String(r.date)));
        setLastFilteredLength(filtered.length);
        if (filtered.length !== normalized.length) {
          console.warn('[Reports] loadToday - server returned rows outside requested range', { params, normalizedLength: normalized.length, filteredLength: filtered.length });
        }
        finalData = filtered;
      } else {
        setLastFilteredLength(null);
      }

      setTodayData(Array.isArray(finalData) ? finalData : []);
    } catch (error: any) {
      const msg = error.message || 'Failed to load today\'s attendance';
      setTodayError(msg);
      showToast(msg, 'error');
    } finally {
      setTodayLoading(false);
    }
  };

  const loadMonthly = async (month: string) => {
    setMonthlyLoading(true);
    setMonthlyError(null);
    try {
      const formattedMonth = convertToAPIFormat(month); // Ensure correct format
      const res = await getMonthlyAttendanceStatus({ month: formattedMonth });
      setMonthlyData(Array.isArray(res.data) ? res.data : []);
    } catch (error: any) {
      const msg = error.response?.data?.detail || 'Failed to load monthly attendance';
      setMonthlyError(msg);
      showToast(msg, 'error');
    } finally {
      setMonthlyLoading(false);
    }
  };

  // const loadPayroll = async (month: string) => {
  //   if (!month) {
  //     setPayrollError('Select a month to view payroll data');
  //     return;
  //   }
  //   setPayrollLoading(true);
  //   setPayrollError(null);
  //   try {
  //     const res = await getPayroll(month);
  //     setPayrollData(Array.isArray(res.data) ? res.data : []);
  //   } catch (error: any) {
  //     const msg = error.response?.data?.detail || 'Failed to load payroll data';
  //     setPayrollError(msg);
  //     showToast(msg, 'error');
  //   } finally {
  //     setPayrollLoading(false);
  //   }
  // };

  const loadEmployees = async () => {
    try {
      const res = await getEmployees({ limit: 1000 });
      setEmployeeList(Array.isArray(res.data) ? res.data : []);
    } catch (error: any) {
      console.warn('Failed to load employees', error);
    }
  };

  const generateYears = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let i = 0; i < 5; i++) {
      years.push(currentYear - i);
    }
    return years;
  };

  // Helper function to get months
  const getMonths = () => {
    return [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
  };

  const downloadAndOpen = async (fileUrl: string) => {
    try {
      console.log('Downloading from URL:', fileUrl);
      // Normalize URL: handle relative URLs and prefer https over http
      let normalizedUrl = String(fileUrl || '');
      // If backend returned a relative path like "/media/...", make absolute
      if (normalizedUrl.startsWith('/')) {
        const base = String(API_BASE_URL).replace(/\/api\/?$/i, '');
        normalizedUrl = base + normalizedUrl;
        console.log('Converted relative file URL to absolute:', normalizedUrl);
      }
      // If URL is http://, try to prefer https:// to avoid Android cleartext block
      if (/^http:\/\//i.test(normalizedUrl)) {
        const httpsUrl = normalizedUrl.replace(/^http:\/\//i, 'https://');
        console.log('Rewriting http:// -> https:// for download URL:', httpsUrl);
        normalizedUrl = httpsUrl;
      }

      const parts = normalizedUrl.split('/');
      const last = parts[parts.length - 1] || `report_${Date.now()}.xlsx`;
      const filename = last.split('?')[0];
      const localUri = (FileSystem as any).documentDirectory + filename;

      console.log('Local URI:', localUri);
      console.log('Starting download from normalized URL:', normalizedUrl);
      const downloadRes = await FileSystem.downloadAsync(normalizedUrl, localUri);
      console.log('Download finished:', downloadRes);

      // Validate downloaded file looks like an XLSX (ZIP) - XLSX files start with PK\x03\x04
      try {
        const base64 = await (FileSystem as any).readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.Base64 });
        const isZipBase64 = typeof base64 === 'string' && base64.startsWith('UEsDB'); // 'PK\x03\x04' in base64
        if (!isZipBase64) {
          // read as text to see if it's an HTML error page
          const maybeText = await (FileSystem as any).readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.UTF8 });
          console.warn('Downloaded file does not look like XLSX. Sample text:', maybeText.slice(0, 500));
          // showToast('Download completed but file format looks invalid (possibly HTML error page). Check server/auth.', 'error');
          // keep file for inspection and open share dialog so developer can inspect file
          const canShare2 = await Sharing.isAvailableAsync();
          if (canShare2) {
            await Sharing.shareAsync(localUri, { mimeType: 'text/plain' });
          }
          return;
        }

        showToast(`Downloaded ${filename}`, 'success');
      } catch (vfErr) {
        console.error('Failed to validate downloaded file', vfErr);
        showToast(`Downloaded ${filename} (validation failed)`, 'info');
      }

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        Alert.alert('Export downloaded', `Saved to ${downloadRes.uri}`, [
          { text: 'Open', onPress: () => Sharing.shareAsync(downloadRes.uri) },
          { text: 'OK', style: 'cancel' },
        ]);
      } else {
        Alert.alert('Export downloaded', `Saved to ${downloadRes.uri}`);
      }
    } catch (err: any) {
      console.error('Download failed:', err.message, err);
      showToast(`Download failed: ${err.message || 'Unknown error'}`, 'error');
    }
  };

  // const handleGeneratePayroll = async () => {
  //   if (!payrollMonth) {
  //     showToast('Select a month first', 'error');
  //     return;
  //   }
  //   setPayrollLoading(true);
  //   try {
  //     await generatePayroll(payrollMonth);
  //     showToast('Payroll generated successfully', 'success');
  //     await loadPayroll(payrollMonth);
  //   } catch (error: any) {
  //     const msg = error.response?.data?.detail || 'Failed to generate payroll';
  //     setPayrollError(msg);
  //     showToast(msg, 'error');
  //   } finally {
  //     setPayrollLoading(false);
  //   }
  // };

  const handleExportToday = async (filterOverride?: 'today' | 'yesterday' | 'week' | 'custom') => {
    try {
      console.log('Starting export today...');
      const filter = filterOverride ?? todayDateFilter;
      const today = new Date();
      const fmt = (d: Date) => d.toISOString().slice(0, 10);
      const params: Record<string, string> = {};
      if (filter === 'today') {
        params.start_date = fmt(today);
        params.end_date = fmt(today);
      } else if (filter === 'yesterday') {
        const y = new Date(today);
        y.setDate(y.getDate() - 1);
        params.start_date = fmt(y);
        params.end_date = fmt(y);
      } else if (filter === 'week') {
        // This week = previous 6 days + today (7 days total)
        const d = new Date(today);
        const sixDaysAgo = new Date(d);
        sixDaysAgo.setDate(d.getDate() - 6);
        params.start_date = fmt(sixDaysAgo);
        params.end_date = fmt(today);
      } else if (filter === 'custom') {
        if (!todayCustomStart || !todayCustomEnd) {
          showToast('Please pick both start and end dates before exporting', 'error');
          return;
        }
        if (todayCustomStart > todayCustomEnd) {
          showToast('Start date cannot be after end date', 'error');
          return;
        }
        params.start_date = todayCustomStart ? fmt(todayCustomStart) : '';
        params.end_date = todayCustomEnd ? fmt(todayCustomEnd) : '';
      }

      console.log('[Reports] handleExportToday - params:', params);
      const res = await exportTodayAttendanceSummary(params);
      console.log('Export response:', res);
      const fileUrl = res?.data?.file_url || res?.file_url;
      console.log('File URL:', fileUrl);
      if (fileUrl) {
        await downloadAndOpen(fileUrl);
      } else {
        console.error('No file URL in response:', res);
        showToast('Export created but no download URL returned', 'error');
      }
    } catch (error: any) {
      console.error('Export today failed:', error.message, error.response?.data);
      showToast(`Export failed: ${error.message || 'Unknown error'}`, 'error');
    }
  };

  const handleExportMonthly = async () => {
    try {
      const formattedMonth = convertToAPIFormat(selectedMonth); // Convert to YYYY-MM format
      console.log('Starting monthly export for month:', formattedMonth);
      const res = await exportMonthlyAttendanceStatus({ month: formattedMonth });
      console.log('Export response:', res);
      const fileUrl = res?.data?.file_url || res?.file_url;
      console.log('File URL:', fileUrl);
      if (fileUrl) {
        await downloadAndOpen(fileUrl);
      } else {
        console.error('No file URL in response:', res);
        showToast('Export created but no download URL returned', 'error');
      }
    } catch (error: any) {
      console.error('Export monthly failed:', error.message, error.response?.data);
      showToast(`Export failed: ${error.message || 'Unknown error'}`, 'error');
    }
  };


  const handleExportPayroll = async () => {
    try {
      const res = await exportPayroll(payrollMonth);
      const fileUrl = res?.data?.file_url || res?.file_url;
      if (fileUrl) {
        await downloadAndOpen(fileUrl);
      } else {
        showToast('Export created but no download URL returned', 'error');
      }
    } catch (error: any) {
      console.error('Export payroll failed', error);
      showToast('Failed to export payroll', 'error');
    }
  };

  useEffect(() => {
    loadToday();
    loadEmployees();
  }, []);

  // Auto-load when custom date range is completed or when filter changes to a non-custom value
  useEffect(() => {
    if (todayDateFilter === 'custom') {
      if (todayCustomStart && todayCustomEnd) {
        // only load when both dates selected
        loadToday();
      }
    }
    // note: non-custom selections load immediately in Picker onValueChange
  }, [todayDateFilter, todayCustomStart, todayCustomEnd]);

  useEffect(() => {
    if (activeTab === 'monthly') {
      const apiFormat = convertToAPIFormat(selectedMonth);
      loadMonthly(apiFormat);
    }
  }, [activeTab, selectedMonth]);

  const onChangeDate = (event: any, date?: Date) => {
    // On Android, picker closes automatically; on iOS you'll get continuous updates
    if (Platform.OS === 'android') setDatePickerVisible(false);
    if (!date) return;
    setPickerDate(date);
    const m = formatToMonth(date);
    setSelectedMonth(m);
    if (activeTab === 'monthly') loadMonthly(m);
  };

  // useEffect(() => {
  //   if (activeTab === 'payroll') loadPayroll(payrollMonth);
  // }, [activeTab, payrollMonth]);

  const selectedEmployeeName = useMemo(() => {
    if (!employeeFilter) return '';
    return employeeList.find((e) => String(e.id) === String(employeeFilter))?.name || '';
  }, [employeeFilter, employeeList]);

  const transformedMonthlyData = useMemo(() => {
    return monthlyData.map((record: any) => {
      let present = 0;
      let absent = 0;
      for (const [key, value] of Object.entries(record)) {
        if (key === 'name') continue;
        if (value === 'P') present++;
        else if (value === 'A') absent++;
      }
      return {
        ...record,
        present,
        absent,
      };
    });
  }, [monthlyData]);

  const filteredMonthlyData = useMemo(() => {
    return transformedMonthlyData.filter((record) => {
      if (selectedEmployeeName && record.name !== selectedEmployeeName) return false;
      if (statusFilter === 'present' && !record.present) return false;
      if (statusFilter === 'absent' && record.present) return false;
      return true;
    });
  }, [transformedMonthlyData, selectedEmployeeName, statusFilter]);

  // Stat cards for Today's tab
  const getTodayStats = () => {
    const present = todayData.filter(r => r.checkout).length;
    const ongoing = todayData.filter(r => !r.checkout && r.checkin).length;
    const total = todayData.length;

    return [
      { label: 'Total Records', value: total, icon: 'receipt', color: COLORS.info },
      { label: 'Completed', value: present, icon: 'check-circle', color: COLORS.success },
      { label: 'Ongoing', value: ongoing, icon: 'schedule', color: COLORS.warning },
    ];
  };

  const renderStatCard = ({ label, value, icon, color }: any) => (
    <View style={[styles.statCard, { borderLeftColor: color }]} key={label}>
      <View style={[styles.statIconContainer, { backgroundColor: `${color}15` }]}>
        <MaterialIcons name={icon} size={24} color={color} />
      </View>
      <View style={styles.statContent}>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </View>
  );

  const renderTodayItem = ({ item }: { item: any }) => {
    const status = item.checkout ? 'Completed' : item.checkin ? 'Ongoing' : 'Absent';
    const statusColor = item.checkout ? COLORS.success : item.checkin ? COLORS.warning : COLORS.error;

    return (
      <TouchableOpacity style={[styles.todayCard]} activeOpacity={0.85}>
        <View style={styles.todayCardHeader}>
          <View style={styles.monthlyEmployeeInfo}>
            <View style={styles.employeeAvatar}>
              <Text style={styles.employeeAvatarText}>{String(item.employee || '—').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.employeeDetails}>
              <Text style={styles.monthlyEmployeeName} numberOfLines={1}>{item.employee || item.name || '—'}</Text>
              <Text style={styles.monthlyEmployeeId}>{item.date || '—'}</Text>
            </View>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: `${statusColor}22` }]}>
            <Text style={[styles.statusBadgeText, { color: statusColor }]}>{status}</Text>
          </View>
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Check-in</Text>
            <Text style={styles.progressLabel}>{item.checkin || '—'}</Text>
          </View>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Check-out</Text>
            <Text style={styles.progressLabel}>{item.checkout || '—'}</Text>
          </View>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Duration</Text>
            <Text style={styles.progressLabel}>{item.duration || '—'}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderTodayTab = () => (
    <View style={styles.tabContent}>
      {/* Stats Section */}
      <View style={styles.statsSection}>
        {getTodayStats().map(renderStatCard)}
      </View>

      {/* Controls */}
      <View style={styles.controlsSection}>
        <View style={[styles.filterRow, { alignItems: 'center' }]}>
          {/* <Text style={styles.filterLabel}>
              <MaterialIcons name="date-range" size={14} color={COLORS.textSecondary} />{' '}
              Range
            </Text> */}

        </View>
      </View>



      {/* Action Buttons */}
      <View style={styles.controlsRowRight}>
        <MobileDropdown
          value={todayDateFilter}
          onValueChange={(val: string) => {
            setTodayDateFilter(val as any);
            if (val === 'custom') {
              // open the start date picker so user can select range
              setTodayCustomStart(null);
              setTodayCustomEnd(null);
              setShowTodayPickerFor('start');
              setPickerDate(new Date());
            } else {
              setTodayCustomStart(null);
              setTodayCustomEnd(null);
              // pass the selected value so loadToday uses the new filter immediately
              loadToday(val as any);
            }
          }}
          options={[
            { label: 'Today', value: 'today' },
            { label: 'Yesterday', value: 'yesterday' },
            { label: 'This week', value: 'week' },
            { label: 'Date range', value: 'custom' },
          ]}
          containerStyle={{}}
        />
        <TouchableOpacity
          style={[styles.iconButton, styles.refreshButton]}
          onPress={() => loadToday()}
          disabled={todayLoading || (todayDateFilter === 'custom' && (!todayCustomStart || !todayCustomEnd || (todayCustomStart && todayCustomEnd && todayCustomStart > todayCustomEnd)))}
        >
          <MaterialIcons name="refresh" size={20} color={COLORS.primary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.primaryButton, todayData.length === 0 && styles.disabledButton]}
          onPress={() => handleExportToday()}
          disabled={todayData.length === 0 || (todayDateFilter === 'custom' && (!todayCustomStart || !todayCustomEnd || (todayCustomStart && todayCustomEnd && todayCustomStart > todayCustomEnd)))}
        >
          <MaterialIcons name="file-download" size={18} color={COLORS.surface} />
          <Text style={styles.primaryButtonText}>Export</Text>
        </TouchableOpacity>
      </View>

      {todayDateFilter === 'custom' && (
        <View style={styles.customDateContainer}>
          <View style={styles.customDateRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.datePickerLabel}>From</Text>
              <TouchableOpacity
                style={[styles.dateSelectBtn, todayCustomStart && styles.dateSelectBtnActive]}
                onPress={() => { setShowTodayPickerFor('start'); setPickerDate(todayCustomStart || new Date()); }}
                activeOpacity={0.8}
              >
                <MaterialIcons name="calendar-today" size={16} color={todayCustomStart ? COLORS.primary : COLORS.textSecondary} />
                <Text style={[styles.dateSelectText, todayCustomStart && styles.dateSelectTextActive]}>
                  {todayCustomStart ? todayCustomStart.toISOString().slice(0, 10) : 'Select date'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={{ alignItems: 'center', justifyContent: 'center', marginHorizontal: 8, marginTop: 20 }}>
              <Text style={{ color: COLORS.textTertiary, fontSize: 16, fontWeight: '500' }}>→</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.datePickerLabel}>To</Text>
              <TouchableOpacity
                style={[styles.dateSelectBtn, todayCustomEnd && styles.dateSelectBtnActive]}
                onPress={() => { setShowTodayPickerFor('end'); setPickerDate(todayCustomEnd || new Date()); }}
                activeOpacity={0.8}
              >
                <MaterialIcons name="calendar-today" size={16} color={todayCustomEnd ? COLORS.primary : COLORS.textSecondary} />
                <Text style={[styles.dateSelectText, todayCustomEnd && styles.dateSelectTextActive]}>
                  {todayCustomEnd ? todayCustomEnd.toISOString().slice(0, 10) : 'Select date'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          {todayCustomStart && todayCustomEnd && todayCustomStart > todayCustomEnd && (
            <Text style={styles.dateErrorText}>Start date cannot be after end date</Text>
          )}
        </View>
      )}

      {/* Date picker for custom today range */}
      {showTodayPickerFor && (
        <DateTimePicker
          value={pickerDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          maximumDate={new Date()}
          onChange={(event: any, date?: Date) => {
            // On Android the picker auto-closes and returns null when dismissed
            if (Platform.OS === 'android') setShowTodayPickerFor(null);
            if (!date) return;
            setPickerDate(date);
            if (showTodayPickerFor === 'start') setTodayCustomStart(date);
            else if (showTodayPickerFor === 'end') setTodayCustomEnd(date);
          }}
        />
      )}

      {/* Debug panel toggle */}
      {/* <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 8 }}>
        <TouchableOpacity onPress={() => setShowDebugPanel(s => !s)} style={{ padding: 8 }}>
          <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>{showDebugPanel ? 'Hide debug' : 'Show debug'}</Text>
        </TouchableOpacity>
      </View> */}

      {/* {showDebugPanel && (
        <View style={{ backgroundColor: '#fff4', padding: 12, borderRadius: 8, marginBottom: 12 }}>
          <Text style={{ fontWeight: '700', marginBottom: 6 }}>Debug</Text>
          <Text style={{ color: COLORS.textSecondary }}>Filter: {String(todayDateFilter)}</Text>
          <Text style={{ color: COLORS.textSecondary }}>Custom Start: {todayCustomStart ? todayCustomStart.toISOString().slice(0,10) : '—'}</Text>
          <Text style={{ color: COLORS.textSecondary }}>Custom End: {todayCustomEnd ? todayCustomEnd.toISOString().slice(0,10) : '—'}</Text>
          <Text style={{ color: COLORS.textSecondary, marginTop: 6 }}>Last params: {lastLoadParams ? JSON.stringify(lastLoadParams) : 'null'}</Text>
          <Text style={{ color: COLORS.textSecondary }}>Last raw length: {lastLoadRaw ? (Array.isArray(lastLoadRaw) ? String(lastLoadRaw.length) : 'object') : 'null'}</Text>
          <Text style={{ color: COLORS.textSecondary }}>Last normalized: {lastNormalizedLength ?? '—'}</Text>
          <Text style={{ color: COLORS.textSecondary }}>Last filtered: {lastFilteredLength ?? '—'}</Text>
          <Text style={{ marginTop: 8, fontWeight: '600' }}>Data preview:</Text>
          <ScrollView style={{ maxHeight: 160, marginTop: 6 }}>
            <Text style={{ fontFamily: Platform.OS === 'ios' ? 'Courier' : undefined, color: COLORS.text }}>{JSON.stringify(todayData.slice(0,10), null, 2)}</Text>
          </ScrollView>
        </View>
      )} */}

      {/* Data Display */}
      {todayLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.centerText}>Loading attendance data...</Text>
        </View>
      ) : todayError ? (
        <View style={styles.centerContainer}>
          <View style={styles.errorIcon}>
            <MaterialIcons name="error-outline" size={48} color={COLORS.error} />
          </View>
          <Text style={styles.errorTitle}>Unable to Load Data</Text>
          <Text style={styles.errorMessage}>{todayError}</Text>
        </View>
      ) : todayData.length === 0 ? (
        <View style={styles.centerContainer}>
          <MaterialIcons name="event-busy" size={64} color={COLORS.border} />
          <Text style={styles.emptyTitle}>No Records Found</Text>
          <Text style={styles.emptyMessage}>No attendance data available for today</Text>
        </View>
      ) : (
        <FlatList
          data={todayData}
          keyExtractor={(it, idx) => String(it.id ?? it.employee ?? idx)}
          renderItem={renderTodayItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );

  // Calculate monthly statistics
  const getMonthlyStats = () => {
    if (filteredMonthlyData.length === 0) return null;

    const totalPresent = filteredMonthlyData.reduce((sum, r) => sum + (r.present || 0), 0);
    const totalAbsent = filteredMonthlyData.reduce((sum, r) => sum + (r.absent || 0), 0);
    const totalEmployees = filteredMonthlyData.length;
    const avgAttendance = totalEmployees > 0
      ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
      : 0;

    return [
      { label: 'Total Employees', value: totalEmployees, icon: 'people', color: COLORS.info },
      { label: 'Total Present', value: totalPresent, icon: 'check-circle', color: COLORS.success },
      { label: 'Total Absent', value: totalAbsent, icon: 'cancel', color: COLORS.error },
      { label: 'Attendance Rate', value: `${avgAttendance}%`, icon: 'trending-up', color: COLORS.warning },
    ];
  };

  const calculateAttendancePercentage = (present: number, absent: number) => {
    const total = present + absent;
    return total > 0 ? Math.round((present / total) * 100) : 0;
  };

  const getAttendanceStatus = (percentage: number) => {
    if (percentage >= 90) return { label: 'Excellent', color: COLORS.success };
    if (percentage >= 75) return { label: 'Good', color: '#10b981' };
    if (percentage >= 60) return { label: 'Average', color: COLORS.warning };
    return { label: 'Poor', color: COLORS.error };
  };

  const renderMonthlyTab = () => {
    const dayKeys = filteredMonthlyData.length > 0
      ? Object.keys(filteredMonthlyData[0]).filter(k => !['name', 'present', 'absent'].includes(k))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      : [];

    const renderMonthlyItem = ({ item }: { item: any }) => {
      // Build date list from dayKeys and compute present/absent
      const attendanceData: Array<{ date: string; status: string }> = [];
      let presentCount = 0;
      let absentCount = 0;

      dayKeys.forEach((k) => {
        const val = item[k] ?? '-';
        if (val === 'P') presentCount++;
        if (val === 'A') absentCount++;
        attendanceData.push({ date: String(k), status: String(val) });
      });

      const totalDays = dayKeys.length;
      const attendanceRate = totalDays > 0 ? Math.round((presentCount / totalDays) * 100) : 0;

      let rateColor = COLORS.success;
      let rateBg = `${COLORS.success}15`;
      if (attendanceRate < 50) {
        rateColor = COLORS.error;
        rateBg = `${COLORS.error}15`;
      } else if (attendanceRate < 75) {
        rateColor = COLORS.warning;
        rateBg = `${COLORS.warning}15`;
      }

      return (
        <View style={styles.monthlyCard}>
          <View style={styles.monthlyCardHeader}>
            <View style={styles.monthlyEmployeeInfo}>
              <View style={styles.employeeAvatar}>
                <Text style={styles.employeeAvatarText}>{String(item.name || '?').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.employeeDetails}>
                <Text style={styles.monthlyEmployeeName} numberOfLines={1}>{item.name || '—'}</Text>
                {/* <Text style={styles.monthlyEmployeeId}>{item.employee_id ? `ID: ${item.employee_id}` : (item.location || '')}</Text> */}
              </View>
            </View>

            {/* <View style={[styles.statusBadge, { backgroundColor: rateBg }]}> 
              <Text style={[styles.statusBadgeText, { color: rateColor }]}>{attendanceRate}%</Text>
            </View> */}
          </View>

          {/* <View style={styles.monthlyCardStats}>
            <View style={styles.monthlyStat}>
              <View style={[styles.monthlyStatIcon, { backgroundColor: COLORS.success + '15' }]}>
                <MaterialIcons name="check-circle" size={18} color={COLORS.success} />
              </View>
              <View style={styles.monthlyStatContent}>
                <Text style={styles.monthlyStatLabel}>Present</Text>
                <Text style={styles.monthlyStatValue}>{presentCount}</Text>
              </View>
            </View>

            <View style={styles.monthlyStat}>
              <View style={[styles.monthlyStatIcon, { backgroundColor: COLORS.error + '15' }]}>
                <MaterialIcons name="cancel" size={18} color={COLORS.error} />
              </View>
              <View style={styles.monthlyStatContent}>
                <Text style={styles.monthlyStatLabel}>Absent</Text>
                <Text style={styles.monthlyStatValue}>{absentCount}</Text>
              </View>
            </View>

            <View style={styles.monthlyStat}>
              <View style={[styles.monthlyStatIcon, { backgroundColor: COLORS.primaryLight }]}>
                <MaterialIcons name="event" size={18} color={COLORS.primary} />
              </View>
              <View style={styles.monthlyStatContent}>
                <Text style={styles.monthlyStatLabel}>Total Days</Text>
                <Text style={styles.monthlyStatValue}>{totalDays}</Text>
              </View>
            </View>
          </View> */}

          <View style={styles.attendanceGridContainer}>
            <View style={styles.attendanceGridHeader}>
              <MaterialIcons name="calendar-view-month" size={18} color={COLORS.primary} />
              <Text style={styles.attendanceGridTitle}>Daily Attendance</Text>
            </View>
            <View style={styles.attendanceGrid}>
              {attendanceData.map(({ date, status }) => {
                let bgColor = COLORS.border;
                let icon = 'remove';
                let iconColor = COLORS.textSecondary;
                if (status === 'P') {
                  bgColor = COLORS.success + '15';
                  icon = 'check';
                  iconColor = COLORS.success;
                } else if (status === 'A') {
                  bgColor = COLORS.error + '15';
                  icon = 'close';
                  iconColor = COLORS.error;
                }

                const dayLabel = String(date).split('-')[0];
                return (
                  <View key={String(date)} style={styles.attendanceGridItem}>
                    <View style={[styles.attendanceDot, { backgroundColor: bgColor }]}>
                      <MaterialIcons name={icon as any} size={12} color={iconColor} />
                    </View>
                    <Text style={styles.attendanceDate}>{dayLabel}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      );
    };

    return (
      <View style={styles.tabContent}>
        {/* Filters */}
        <View style={styles.filterSection}>
          <View style={styles.filterRow}>
            <View style={[styles.filterCard, { flex: 1 }]}>
              <Text style={styles.filterLabel}>
                <MaterialIcons name="calendar-month" size={14} color={COLORS.textSecondary} /> Month
              </Text>
              <TouchableOpacity
                style={styles.filterInput}
                onPress={() => {
                  const [month, year] = selectedMonth.split(' ');
                  setTempSelectedMonth(month);
                  setTempSelectedYear(parseInt(year));
                  setMonthPickerVisible(true);
                }}
                activeOpacity={0.8}
              >
                <Text style={{ color: COLORS.text }}>{selectedMonth}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.iconButton, styles.refreshButton]}
              onPress={() => {
                const apiFormat = convertToAPIFormat(selectedMonth);
                loadMonthly(apiFormat);
              }}
              disabled={monthlyLoading}
            >
              <MaterialIcons name="refresh" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, filteredMonthlyData.length === 0 && styles.disabledButton]}
            onPress={handleExportMonthly}
            disabled={filteredMonthlyData.length === 0}
          >
            <MaterialIcons name="file-download" size={18} color={COLORS.surface} />
            <Text style={styles.primaryButtonText}>Export</Text>
          </TouchableOpacity>
        </View>

        {/* Month & Year Picker Modal */}
        {monthPickerVisible && (
          <Modal
            transparent={true}
            visible={monthPickerVisible}
            onRequestClose={() => setMonthPickerVisible(false)}
            animationType="fade"
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitle}>Select Month & Year</Text>

                {/* Year Selector */}
                <View style={styles.pickerSection}>
                  <Text style={styles.pickerLabel}>Year</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.yearScroll}>
                    {generateYears().map((year) => (
                      <TouchableOpacity
                        key={year}
                        style={[
                          styles.yearOption,
                          tempSelectedYear === year && styles.yearOptionSelected
                        ]}
                        onPress={() => setTempSelectedYear(year)}
                      >
                        <Text style={[
                          styles.yearOptionText,
                          tempSelectedYear === year && styles.yearOptionTextSelected
                        ]}>
                          {year}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                {/* Month Selector */}
                <View style={styles.pickerSection}>
                  <Text style={styles.pickerLabel}>Month</Text>
                  <ScrollView style={styles.monthList}>
                    {getMonths().map((month, index) => (
                      <TouchableOpacity
                        key={month}
                        style={[
                          styles.monthOption,
                          tempSelectedMonth === month && styles.monthOptionSelected
                        ]}
                        onPress={() => setTempSelectedMonth(month)}
                      >
                        <Text style={[
                          styles.monthOptionText,
                          tempSelectedMonth === month && styles.monthOptionTextSelected
                        ]}>
                          {month}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                {/* Action Buttons */}
                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.modalCancelButton]}
                    onPress={() => setMonthPickerVisible(false)}
                  >
                    <Text style={styles.modalCancelButtonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modalButton, styles.modalConfirmButton]}
                    onPress={() => {
                      const formattedMonth = `${tempSelectedMonth} ${tempSelectedYear}`;
                      setSelectedMonth(formattedMonth);
                      loadMonthly(formattedMonth);
                      setMonthPickerVisible(false);
                    }}
                  >
                    <Text style={styles.modalConfirmButtonText}>Confirm</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {monthlyLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.centerText}>Loading monthly data...</Text>
          </View>
        ) : monthlyError ? (
          <View style={styles.centerContainer}>
            <View style={styles.errorIcon}>
              <MaterialIcons name="error-outline" size={48} color={COLORS.error} />
            </View>
            <Text style={styles.errorTitle}>Error Loading Data</Text>
            <Text style={styles.errorMessage}>{monthlyError}</Text>
          </View>
        ) : filteredMonthlyData.length === 0 ? (
          <View style={styles.centerContainer}>
            <MaterialIcons name="calendar-today" size={64} color={COLORS.border} />
            <Text style={styles.emptyTitle}>No Data Available</Text>
            <Text style={styles.emptyMessage}>No monthly attendance records found</Text>
          </View>
        ) : (
          <FlatList
            data={filteredMonthlyData}
            keyExtractor={(it, idx) => String(it.name ?? it.id ?? idx)}
            renderItem={renderMonthlyItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    );
  };


  // const renderPayrollTab = () => (
  //   <View style={styles.tabContent}>
  //     {/* Controls */}
  //     <View style={styles.filterSection}>
  //       <View style={styles.filterCard}>
  //         <Text style={styles.filterLabel}>
  //           <MaterialIcons name="calendar-month" size={14} color={COLORS.textSecondary} /> Payroll Month
  //         </Text>
  //         <TextInput
  //           style={styles.filterInput}
  //           placeholder="YYYY-MM"
  //           value={payrollMonth}
  //           onChangeText={setPayrollMonth}
  //           placeholderTextColor={COLORS.textTertiary}
  //         />
  //       </View>

  //       <View style={styles.buttonRow}>
  //         <TouchableOpacity
  //           style={[styles.secondaryButton, (!payrollMonth || payrollLoading) && styles.disabledButton]}
  //           onPress={handleGeneratePayroll}
  //           disabled={payrollLoading || !payrollMonth}
  //         >
  //           <MaterialIcons name="auto-awesome" size={18} color={COLORS.success} />
  //           <Text style={styles.secondaryButtonText}>
  //             {payrollLoading ? 'Processing...' : 'Generate'}
  //           </Text>
  //         </TouchableOpacity>

  //         <TouchableOpacity
  //           style={[styles.primaryButton, payrollData.length === 0 && styles.disabledButton]}
  //           onPress={handleExportPayroll}
  //           disabled={payrollData.length === 0}
  //         >
  //           <MaterialIcons name="file-download" size={18} color={COLORS.surface} />
  //           <Text style={styles.primaryButtonText}>Export</Text>
  //         </TouchableOpacity>
  //       </View>
  //     </View>

  //     {/* Data Display */}
  //     {payrollLoading ? (
  //       <View style={styles.centerContainer}>
  //         <ActivityIndicator size="large" color={COLORS.primary} />
  //         <Text style={styles.centerText}>Processing payroll...</Text>
  //       </View>
  //     ) : payrollError ? (
  //       <View style={styles.centerContainer}>
  //         <View style={styles.errorIcon}>
  //           <MaterialIcons name="error-outline" size={48} color={COLORS.error} />
  //         </View>
  //         <Text style={styles.errorTitle}>Error Loading Payroll</Text>
  //         <Text style={styles.errorMessage}>{payrollError}</Text>
  //       </View>
  //     ) : payrollData.length === 0 ? (
  //       <View style={styles.centerContainer}>
  //         <MaterialIcons name="receipt-long" size={64} color={COLORS.border} />
  //         <Text style={styles.emptyTitle}>No Payroll Data</Text>
  //         <Text style={styles.emptyMessage}>Generate payroll to view records</Text>
  //       </View>
  //     ) : (
  //       <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tableScroll}>
  //         <View style={styles.table}>
  //           <View style={[styles.tableRow, styles.tableHeader]}>
  //             <Text style={[styles.tableCell, styles.headerCell, { width: 140 }]}>Employee</Text>
  //             <Text style={[styles.tableCell, styles.headerCell, { width: 100 }]}>Month</Text>
  //             <Text style={[styles.tableCell, styles.headerCell, { width: 80 }]}>Present</Text>
  //             <Text style={[styles.tableCell, styles.headerCell, { width: 80 }]}>Absent</Text>
  //             <Text style={[styles.tableCell, styles.headerCell, { width: 100 }]}>Base Salary</Text>
  //             <Text style={[styles.tableCell, styles.headerCell, { width: 100 }]}>Deductions</Text>
  //             <Text style={[styles.tableCell, styles.headerCell, { width: 100 }]}>Net Pay</Text>
  //           </View>
  //           {payrollData.map((row, index) => (
  //             <View key={index} style={[styles.tableRow, styles.dataRow]}>
  //               <Text style={[styles.tableCell, styles.boldCell, { width: 140 }]} numberOfLines={1}>
  //                 {row.employee_name || row.employee || '—'}
  //               </Text>
  //               <Text style={[styles.tableCell, { width: 100 }]}>{row.month || '—'}</Text>
  //               <Text style={[styles.tableCell, { width: 80 }]}>{row.present_days ?? '—'}</Text>
  //               <Text style={[styles.tableCell, { width: 80 }]}>{row.absent_days ?? '—'}</Text>
  //               <Text style={[styles.tableCell, { width: 100 }]}>₹{row.base_salary ?? '—'}</Text>
  //               <Text style={[styles.tableCell, { width: 100 }]}>₹{row.deductions ?? '—'}</Text>
  //               <Text style={[styles.tableCell, styles.boldCell, { width: 100, color: COLORS.success }]}>
  //                 ₹{row.net_pay ?? '—'}
  //               </Text>
  //             </View>
  //           ))}
  //         </View>
  //       </ScrollView>
  //     )}
  //   </View>
  // );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Reports & Analytics</Text>
          <Text style={styles.headerSubtitle}>Track attendance</Text>
        </View>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabBar}>
        {[
          { key: 'today', label: 'Today', icon: 'today' },
          { key: 'monthly', label: 'Monthly', icon: 'calendar-month' },
          // { key: 'payroll', label: 'Payroll', icon: 'payments' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key as any)}
            activeOpacity={0.7}
          >
            <MaterialIcons
              name={tab.icon}
              size={20}
              color={activeTab === tab.key ? COLORS.primary : COLORS.textSecondary}
            />
            <Text style={[
              styles.tabText,
              activeTab === tab.key && styles.tabTextActive,
            ]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tab Content */}
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.contentContainer}
      >
        {activeTab === 'today' && renderTodayTab()}
        {activeTab === 'monthly' && renderMonthlyTab()}
        {/* {activeTab === 'payroll' && renderPayrollTab()} */}
      </ScrollView>

      {/* Native Date Picker */}
      {datePickerVisible && (
        <DateTimePicker
          value={pickerDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'calendar'}
          onChange={onChangeDate}
        />
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <View style={styles.toastContainer}>
          {toasts.map((toast) => (
            <Animated.View
              key={toast.id}
              style={[
                styles.toast,
                toast.type === 'success' && styles.toastSuccess,
                toast.type === 'error' && styles.toastError,
              ]}
            >
              <MaterialIcons
                name={toast.type === 'success' ? 'check-circle' : 'error'}
                size={18}
                color={COLORS.surface}
              />
              <Text style={styles.toastText}>{toast.message}</Text>
            </Animated.View>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 12,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 6,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: COLORS.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  tabContent: {
    flex: 1,
  },
  statsSection: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statContent: {
    gap: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  controlsSection: {
    flexDirection: 'row',
    marginBottom: 8,
    gap: 8,
    paddingHorizontal: 16,
  },
  controlsRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  controlsSpacer: {
    flex: 1,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshButton: {
    backgroundColor: COLORS.primaryLight,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.surface,
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#d1fae5',
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.success,
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterSection: {
    gap: 12,
    marginBottom: 20,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  filterInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  chipGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.surface,
  },
  filterChoice: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  filterChoiceActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChoiceText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterChoiceTextActive: {
    color: COLORS.surface,
  },
  customDateContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
  },
  customDateRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  datePickerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  dateSelectBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  dateSelectText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
    flex: 1,
  },
  dateSelectTextActive: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  dateErrorText: {
    fontSize: 12,
    color: COLORS.error,
    marginTop: 8,
    fontWeight: '500',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  centerText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 16,
    fontWeight: '500',
  },
  errorIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 20,
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  tableScroll: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tableWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 0,
  },
  fixedColumn: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderWidth: 1,
    borderRightWidth: 0,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  fixedCell: {
    backgroundColor: 'transparent',
  },
  table: {
    minWidth: '100%',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tableHeader: {
    backgroundColor: COLORS.background,
  },
  dataRow: {
    backgroundColor: COLORS.surface,
  },
  tableCell: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.text,
  },
  headerCell: {
    fontWeight: '700',
    color: COLORS.textSecondary,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  boldCell: {
    fontWeight: '600',
  },
  monthlyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  todayCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  todayCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthlyCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  monthlyEmployeeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  employeeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  employeeAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primary,
  },
  monthlyEmployeeName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 2,
  },
  monthlyEmployeeId: {
    fontSize: 12,
    color: COLORS.textTertiary,
    fontWeight: '500',
  },
  employeeDetails: {
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  progressSection: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  progressPercentage: {
    fontSize: 16,
    fontWeight: '700',
  },
  progressBarContainer: {
    marginBottom: 4,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: COLORS.background,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  monthlyStatsOverview: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  overviewCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    borderTopWidth: 3,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  overviewIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  overviewValue: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  overviewLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  monthlyCardStats: {
    flexDirection: 'row',
    gap: 12,
  },
  monthlyStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 10,
  },
  monthlyStatIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthlyStatContent: {
    flex: 1,
  },
  monthlyStatLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  monthlyStatValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  monthlyStatDivider: {
    width: 1,
    backgroundColor: COLORS.border,
  },
  attendanceGridContainer: {
    padding: 12,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    marginTop: 8,
  },
  attendanceGridHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  attendanceGridTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  attendanceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  attendanceGridItem: {
    alignItems: 'center',
    width: 36,
  },
  attendanceDot: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  attendanceDate: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  listContent: {
    paddingBottom: 16,
  },
  toastContainer: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.text,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  toastSuccess: {
    backgroundColor: COLORS.success,
  },
  toastError: {
    backgroundColor: COLORS.error,
  },
  toastText: {
    flex: 1,
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 20,
    width: '85%',
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 20,
    textAlign: 'center',
  },
  pickerSection: {
    marginBottom: 16,
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 8,
    marginLeft: 4,
  },
  yearScroll: {
    flexGrow: 0,
  },
  yearOption: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginRight: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  yearOptionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  yearOptionText: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  yearOptionTextSelected: {
    color: COLORS.surface,
    fontWeight: '600',
  },
  monthList: {
    maxHeight: 250,
  },
  monthOption: {
    padding: 14,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  monthOptionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  monthOptionText: {
    fontSize: 16,
    color: COLORS.text,
    textAlign: 'center',
  },
  monthOptionTextSelected: {
    color: COLORS.surface,
    fontWeight: '600',
  },
  modalButtons: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelButton: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalCancelButtonText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
  modalConfirmButton: {
    backgroundColor: COLORS.primary,
  },
  modalConfirmButtonText: {
    color: COLORS.surface,
    fontSize: 16,
    fontWeight: '600',
  },

});


export default ReportsScreen;