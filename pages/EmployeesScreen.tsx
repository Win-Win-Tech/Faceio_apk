import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  Platform,
  ScrollView,
  Image,
  ToastAndroid,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getEmployees, registerEmployee, updateEmployee, deleteEmployee, getEmployeeById, getShifts, getSites, getAssignments, createAssignment, updateAssignment, assignUserSites, getUserSites } from '../api/employeeApi';
import { getLocations } from '../api/locationApi';
import { getPayslipConfigs } from '../api/payslipApi';
import DateTimePicker from '@react-native-community/datetimepicker';
import { AssignmentModal } from '../components/AssignmentModal';

import useAuth from '../hooks/useAuth';
import { getAuthData } from '../utils/session';

interface Employee {
  id?: number | string;
  name?: string;
  email?: string;
  designation?: string;
  location_id?: any;
  photo_data?: string;
  [key: string]: any;
}

export const EmployeesScreen: React.FC = (): React.ReactElement => {
  const [permission, requestPermission] = useCameraPermissions();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string | number | ''>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [form, setForm] = useState<any>({
    id: null,
    name: '',
    location_id: '',
    faceImage: null,
    profilePhoto: null,
    // Payslip fields
    gross_salary: '',
    payslip_field_config_id: '',
    // Employee details
    employee_code: '',
    department: '',
    designation: '',
    experience_years: '',
    joining_date: '',
    // Banking details
    bank_account_number: '',
    ifsc_code: '',
    bank_name: '',
    // Identification
    pan_number: '',
    aadhaar_number: '',
    uan_number: '',
    esi_number: '',
    // Contact
    email: '',
    phone: '',
    address: '',
  });
  const [payslipConfigs, setPayslipConfigs] = useState<any[]>([]);
  const [showJoinDatePicker, setShowJoinDatePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const cameraRef = useRef<any | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [facePreview, setFacePreview] = useState<string | null>(null);
  const [profilePreview, setProfilePreview] = useState<string | null>(null);
  const [originalFacePreview, setOriginalFacePreview] = useState<string | null>(null);
  const [originalProfilePreview, setOriginalProfilePreview] = useState<string | null>(null);
  
  // Assignment related state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedEmployeeForAssign, setSelectedEmployeeForAssign] = useState<Employee | null>(null);
  const [shifts, setShifts] = useState<any[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [assignmentForm, setAssignmentForm] = useState({
    shift_id: '',
    site_ids: [] as (number | string)[],
    assignment_from_date: new Date().toISOString().split('T')[0],
    assignment_to_date: new Date().toISOString().split('T')[0],
  });
  const [existingAssignmentId, setExistingAssignmentId] = useState<number | string | null>(null);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [showFromDatePicker, setShowFromDatePicker] = useState(false);
  const [showToDatePicker, setShowToDatePicker] = useState(false);

  const { locationId } = useAuth();

  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert(type === 'success' ? '✓ Success' : '✗ Error', message);
    }
  };

  // Debug: log stored auth on mount
  useEffect(() => {
    (async () => {
      try {
        const auth = await getAuthData();
        console.log('Stored auth on EmployeesScreen mount:', auth);
      } catch (e) {
        console.warn('Failed to read stored auth on mount', e);
      }
    })();
  }, []);

  useEffect(() => {
    loadEmployees();
    loadLocations();
    loadPayslipConfigs();
  }, []);

  const loadPayslipConfigs = async () => {
    try {
      const res = await getPayslipConfigs();
      if (Array.isArray(res?.data)) {
        setPayslipConfigs(res.data);
      }
    } catch (err) {
      console.warn('Failed to load payslip configs:', err);
    }
  };

  const loadLocations = async () => {
    try {
      const res = await getLocations({ include_deleted: false });
      if (Array.isArray(res?.data)) setLocations(res.data);
    } catch (err) {
      // Ignore
    }
  };

  useEffect(() => {
    if (locationId && locations.length > 0) {
      const userLocExists = locations.some((loc: any) => loc.id === locationId);
      if (userLocExists) {
        setSelectedLocation(locationId);
        loadEmployees(locationId);
      }
    }
  }, [locationId, locations]);

  const loadEmployees = async (locationArg?: any) => {
    setLoading(true);
    setError(null);
    try {
      const params: any = { limit: 100 };
      const loc = typeof locationArg !== 'undefined' ? locationArg : selectedLocation;
      if (loc) params.location_id = loc;
      const response = await getEmployees(params);
      setEmployees(Array.isArray(response.data) ? response.data : response.data || []);
    } catch (err: any) {
      const message = err.response?.data?.detail || 'Failed to load employees';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEmployees();
    setRefreshing(false);
  };

  const openCreateModal = () => {
    const userLocId = locationId ? String(locationId) : '';
    setForm({
      id: null,
      name: '',
      location_id: userLocId,
      faceImage: null,
      profilePhoto: null,
      gross_salary: '',
      payslip_field_config_id: '',
      employee_code: '',
      department: '',
      designation: '',
      experience_years: '',
      joining_date: '',
      bank_account_number: '',
      ifsc_code: '',
      bank_name: '',
      pan_number: '',
      aadhaar_number: '',
      uan_number: '',
      esi_number: '',
      email: '',
      phone: '',
      address: '',
    });
    setFacePreview(null);
    setProfilePreview(null);
    setOriginalFacePreview(null);
    setOriginalProfilePreview(null);
    setModalMode('create');
    setShowModal(true);
  };

  const openEditModal = async (employee: Employee) => {
    setForm({
      id: employee.id,
      name: employee.name || '',
      location_id: employee.location_id ? String(employee.location_id) : '',
      faceImage: null,
      profilePhoto: null,
      gross_salary: '',
      payslip_field_config_id: '',
      employee_code: '',
      department: '',
      designation: '',
      experience_years: '',
      joining_date: '',
      bank_account_number: '',
      ifsc_code: '',
      bank_name: '',
      pan_number: '',
      aadhaar_number: '',
      uan_number: '',
      esi_number: '',
      email: '',
      phone: '',
      address: '',
    });
    setFacePreview(null);
    setProfilePreview(null);
    setOriginalFacePreview(null);
    setOriginalProfilePreview(null);
    setModalMode('edit');
    setShowModal(true);

    // Load full employee details
    try {
      const res = await getEmployeeById(employee.id as any);
      const detail = res.data || {};
      const existingPhoto = detail.photo_data || null;
      
      setForm({
        id: detail.id,
        name: detail.name || '',
        location_id: detail.location_id ? String(detail.location_id) : '',
        faceImage: null,
        profilePhoto: null,
        gross_salary: detail.gross_salary || '',
        payslip_field_config_id: detail.payslip_field_config_id || '',
        employee_code: detail.employee_code || '',
        department: detail.department || '',
        designation: detail.designation || '',
        experience_years: detail.experience_years || '',
        joining_date: detail.joining_date || '',
        bank_account_number: detail.bank_account_number || '',
        ifsc_code: detail.ifsc_code || '',
        bank_name: detail.bank_name || '',
        pan_number: detail.pan_number || '',
        aadhaar_number: detail.aadhaar_number || '',
        uan_number: detail.uan_number || '',
        esi_number: detail.esi_number || '',
        email: detail.email || '',
        phone: detail.phone || '',
        address: detail.address || '',
      });
      
      // Set both current and original photo previews for editing
      if (existingPhoto) {
        setFacePreview(existingPhoto);
        setOriginalFacePreview(existingPhoto);
        setProfilePreview(existingPhoto);
        setOriginalProfilePreview(existingPhoto);
      }
    } catch (error: any) {
      console.error('Failed to load employee details:', error);
      Alert.alert('Error', 'Failed to load employee details');
    }
  };

  const handleStartCamera = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert('Permission Denied', 'Camera permission is required to capture face photos');
        return;
      }
    }
    setShowCamera(true);
  };

  const handleCaptureFace = async () => {
    if (!cameraRef.current) {
      Alert.alert('Error', 'Camera is not ready');
      return;
    }
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
      });
      if (photo?.uri) {
        setFacePreview(photo.uri);
        setForm((p: any) => ({ ...p, faceImage: photo }));
        setShowCamera(false);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to capture photo');
      console.log('Camera capture error:', err);
    }
  };

  const pickProfilePhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: false,
    });
    if (!res.canceled && res.assets && res.assets[0]) {
      const uri = res.assets[0].uri;
      setProfilePreview(uri);
      setForm((p: any) => ({ ...p, profilePhoto: { uri } }));
    }
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      Alert.alert('Validation', 'Name is required');
      return;
    }
    if (!form.location_id) {
      Alert.alert('Validation', 'Location is required');
      return;
    }
    if (modalMode === 'create' && !form.faceImage) {
      Alert.alert('Validation', 'Face image is required');
      return;
    }

    setSubmitting(true);
    const authData = await getAuthData().catch(() => null);
    if (!authData || !authData.token) {
      Alert.alert('Authentication required', 'Please sign in before registering employees');
      setSubmitting(false);
      return;
    }
    // helper: convert a local uri to a data URI (works on native via FileSystem, and on web via fetch+FileReader)
    const uriToDataUri = async (uri: string): Promise<string> => {
      // Expo FileSystem may not be available on web
      try {
        if (FileSystem && typeof FileSystem.readAsStringAsync === 'function') {
          const ext = (uri.split('.').pop() || 'jpg').toLowerCase();
          const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
          const b64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
          return `data:${mime};base64,${b64}`;
        }
      } catch (e) {
        console.warn('FileSystem.readAsStringAsync not available or failed, falling back to fetch+FileReader', e);
      }

      const res = await fetch(uri);
      const blob = await res.blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read blob as data URL'));
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
    };

    const uriToFileObject = (uri: string, suggestedName?: string) => {
      const ext = (uri.split('.').pop() || 'jpg').toLowerCase();
      const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
      const name = suggestedName || `photo.${ext}`;
      return { uri, name, type: mime } as any;
    };

    try {
      const formData = new FormData();
      formData.append('name', form.name.trim());
      const locId = form.location_id || (locationId ? String(locationId) : '');
      formData.append('location_id', locId);

      let faceImageAdded = false;
      if (form.faceImage && form.faceImage.uri) {
        try {
          const fileObj = uriToFileObject(form.faceImage.uri, `face_${Date.now()}.jpg`);
          console.log('Appending face image as file object:', fileObj.name, fileObj.type, fileObj.uri);
          formData.append('face_image', fileObj as any);
          faceImageAdded = true;
        } catch (e: any) {
          console.error('Error preparing face image file object:', e);
          throw new Error(`Face image error: ${e.message || e}`);
        }
      }

      if (!faceImageAdded && modalMode === 'create') {
        throw new Error('Face image was not added to form - please capture a new photo');
      }

      if (form.profilePhoto && form.profilePhoto.uri) {
        try {
          const fileObj = uriToFileObject(form.profilePhoto.uri, `profile_${Date.now()}.jpg`);
          console.log('Appending profile photo as file object:', fileObj.name, fileObj.type, fileObj.uri);
          formData.append('profile_photo', fileObj as any);
        } catch (e: any) {
          console.error('Error preparing profile photo file object (non-fatal):', e);
        }
      }

      // Payslip fields
      if (form.gross_salary) formData.append('gross_salary', form.gross_salary);
      if (form.payslip_field_config_id) formData.append('payslip_field_config_id', form.payslip_field_config_id);
      
      // Employee details
      if (form.employee_code) formData.append('employee_code', form.employee_code);
      if (form.department) formData.append('department', form.department);
      if (form.designation) formData.append('designation', form.designation);
      if (form.experience_years) formData.append('experience_years', form.experience_years);
      if (form.joining_date) formData.append('joining_date', form.joining_date);
      
      // Banking details
      if (form.bank_account_number) formData.append('bank_account_number', form.bank_account_number);
      if (form.ifsc_code) formData.append('ifsc_code', form.ifsc_code);
      if (form.bank_name) formData.append('bank_name', form.bank_name);
      
      // Identification
      if (form.pan_number) formData.append('pan_number', form.pan_number);
      if (form.aadhaar_number) formData.append('aadhaar_number', form.aadhaar_number);
      if (form.uan_number) formData.append('uan_number', form.uan_number);
      if (form.esi_number) formData.append('esi_number', form.esi_number);
      
      // Contact
      if (form.email) formData.append('email', form.email);
      if (form.phone) formData.append('phone', form.phone);
      if (form.address) formData.append('address', form.address);

      console.log('Employee form submission - name:', form.name.trim(), 'location:', locId, 'faceImageAdded:', faceImageAdded);

      if (modalMode === 'create') {
        await registerEmployee(formData);
        showToast('Employee has been registered successfully.');
      } else {
        await updateEmployee(form.id, formData);
        showToast('Employee has been updated successfully.');
      }
      setShowModal(false);
      loadEmployees();
    } catch (err: any) {
      console.error('Registration error:', err);
      let errorMessage = err.message || 'Failed to save employee';
      
      if (err.response?.data) {
        const data = err.response.data;
        if (data.location_id && Array.isArray(data.location_id)) {
          errorMessage = 'Location: ' + data.location_id[0];
        } else if (data.location && Array.isArray(data.location)) {
          errorMessage = 'Location: ' + data.location[0];
        } else if (data.face_image && Array.isArray(data.face_image)) {
          errorMessage = 'Face image: ' + data.face_image[0];
        } else if (data.detail) {
          errorMessage = data.detail;
        } else if (data.error) {
          errorMessage = data.error;
        }
      }
      
      Alert.alert('Error', errorMessage);
      console.log('Error details:', { response: err.response?.data, status: err.response?.status });
    } finally {
      setSubmitting(false);
    }
  };

  const openAssignModal = async (employee: Employee) => {
    setSelectedEmployeeForAssign(employee);
    setAssignmentForm({
      shift_id: '',
      site_ids: [],
      assignment_from_date: new Date().toISOString().split('T')[0],
      assignment_to_date: new Date().toISOString().split('T')[0],
    });
    setExistingAssignmentId(null);
    setShowAssignModal(true);

    // Load shifts and sites
    try {
      const [shiftsRes, sitesRes] = await Promise.all([
        getShifts(employee.location_id),
        getSites(employee.location_id),
      ]);
      setShifts(Array.isArray(shiftsRes.data) ? shiftsRes.data : []);
      setSites(Array.isArray(sitesRes.data) ? sitesRes.data : []);
    } catch (error) {
      console.error('Failed to load shifts and sites:', error);
    }

    // Load existing assignments if available
    try {
      const assignmentsRes = await getAssignments({ user_id: employee.id });
      if (Array.isArray(assignmentsRes.data) && assignmentsRes.data.length > 0) {
        const assignment = assignmentsRes.data[0];
        setExistingAssignmentId(assignment.id);

        // Extract shift_id - handle multiple formats from backend
        let shiftId = '';
        if (assignment.shift) {
          shiftId = assignment.shift.id || assignment.shift;
        } else if (assignment.shift_id) {
          shiftId = assignment.shift_id;
        }
        shiftId = shiftId ? String(shiftId) : '';

        setAssignmentForm({
          shift_id: shiftId,
          site_ids: assignment.site_ids || [],
          assignment_from_date: assignment.assignment_from_date || new Date().toISOString().split('T')[0],
          assignment_to_date: assignment.assignment_to_date || new Date().toISOString().split('T')[0],
        });
      }

      // Also load user sites to ensure we have the correct site assignments
      try {
        const userSitesRes = await getUserSites(employee.id as any);
        if (Array.isArray(userSitesRes.data) && userSitesRes.data.length > 0) {
          const siteIds = userSitesRes.data.map((us: any) => us.site || us.site_id).filter(Boolean);
          setAssignmentForm((prev) => ({
            ...prev,
            site_ids: siteIds,
          }));
        }
      } catch (error) {
        console.error('Failed to load user sites:', error);
      }
    } catch (error) {
      console.error('Failed to load assignments:', error);
    }
  };

  const handleAssignmentSubmit = async () => {
    if (!selectedEmployeeForAssign) return;

    setAssignmentLoading(true);
    try {
      const assignmentPayload = {
        user: selectedEmployeeForAssign.id,
        location: selectedEmployeeForAssign.location_id,
        shift: assignmentForm.shift_id || null,
        assignment_from_date: assignmentForm.shift_id ? (assignmentForm.assignment_from_date || null) : null,
        assignment_to_date: assignmentForm.shift_id ? (assignmentForm.assignment_to_date || null) : null,
      };

      // Update or create assignment based on whether it exists
      if (existingAssignmentId) {
        await updateAssignment(existingAssignmentId, assignmentPayload);
      } else {
        await createAssignment(assignmentPayload);
      }

      // Always call assignUserSites to update site assignments
      await assignUserSites(selectedEmployeeForAssign.id as any, {
        site_ids: assignmentForm.site_ids,
      });

      const dateRange = assignmentForm.shift_id
        ? `from ${assignmentForm.assignment_from_date} to ${assignmentForm.assignment_to_date}`
        : 'with no shift';

      Alert.alert('Success', `Shift assigned ${dateRange}.`);
      setShowAssignModal(false);
      setSelectedEmployeeForAssign(null);
      setExistingAssignmentId(null);
    } catch (error: any) {
      const detail = error.response?.data?.detail || error.response?.data?.error || 'Unable to save assignment.';
      Alert.alert('Error', detail);
    } finally {
      setAssignmentLoading(false);
    }
  };

  const filteredSitesForAssignment = useMemo(() => {
    if (!selectedEmployeeForAssign) return [];
    return sites.filter((site: any) => String(site.location) === String(selectedEmployeeForAssign.location_id));
  }, [sites, selectedEmployeeForAssign]);

  const availableAssignmentShifts = useMemo(() => {
    // If no sites selected, show all shifts
    if (assignmentForm.site_ids.length === 0) {
      return shifts;
    }

    // Show only shifts assigned to the selected sites
    const selectedSiteIds = new Set(assignmentForm.site_ids);
    const shiftIds = new Set<number | string>();
    sites.forEach((site: any) => {
      if (selectedSiteIds.has(site.id)) {
        if (Array.isArray(site.shifts) && site.shifts.length > 0) {
          site.shifts.forEach((s: any) => shiftIds.add(s.id));
        } else if (Array.isArray(site.shift_ids) && site.shift_ids.length > 0) {
          site.shift_ids.forEach((id: any) => shiftIds.add(id));
        }
      }
    });
    return shifts.filter((s: any) => shiftIds.has(s.id));
  }, [assignmentForm.site_ids, shifts, sites]);

  const handleDelete = async (employee: Employee) => {
    Alert.alert('Delete Employee', `Delete "${employee.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteEmployee(employee.id as any);
            showToast('Employee has been deleted successfully.');
            loadEmployees();
          } catch (err) {
            showToast('Unable to delete employee.', 'error');
          }
        },
      },
    ]);
  };

  const renderEmployee = ({ item }: { item: Employee }): React.ReactElement => (
    <View style={styles.employeeCard}>
      <View style={styles.employeeAvatar}>
        <MaterialIcons name="person" size={28} color="#1976d2" />
      </View>
      <View style={styles.employeeInfo}>
        <Text style={styles.employeeName}>{item.name || 'Unknown'}</Text>
        {item.email && <Text style={styles.employeeEmail}>{item.email}</Text>}
        {item.designation && (
          <View style={styles.designationBadge}>
            <Text style={styles.designationText}>{item.designation}</Text>
          </View>
        )}
      </View>
      
      <View style={styles.employeeActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openEditModal(item)}
        >
          <MaterialIcons name="edit" size={18} color="#1976d2" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openAssignModal(item)}
        >
          <MaterialIcons name="assignment" size={18} color="#388e3c" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => handleDelete(item)}
        >
          <MaterialIcons name="delete" size={18} color="#d32f2f" />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading && employees.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1976d2" />
          <Text style={styles.loadingText}>Loading employees...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Employees</Text>
          <Text style={styles.headerSubtitle}>
            {employees.length} employee{employees.length !== 1 ? 's' : ''}
          </Text>
          
        </View> 
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={styles.addButton} onPress={openCreateModal}>
            <MaterialIcons name="add" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Location filter */}
      <View style={styles.filterRow}>
        <Picker
          selectedValue={selectedLocation}
          onValueChange={(val) => {
            setSelectedLocation(val);
            // reload employees for new selection (pass value to avoid state race)
            loadEmployees(val);
          }}
          style={styles.picker}
        >
          <Picker.Item label="All locations" value="" />
          {locations.map((loc: any) => (
            <Picker.Item key={String(loc.id)} label={loc.name || String(loc.id)} value={loc.id} />
          ))}
        </Picker>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <MaterialIcons name="error" size={20} color="#d32f2f" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={loadEmployees}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={employees}
        renderItem={renderEmployee}
        keyExtractor={(item) => String(item.id)}
        onRefresh={onRefresh}
        refreshing={refreshing}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="people-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No employees found</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={openCreateModal}>
              <Text style={styles.emptyButtonText}>Add First Employee</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Employee Form Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {modalMode === 'create' ? 'Register Employee' : 'Edit Employee'}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
              {/* Basic Information Section */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Basic Information</Text>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Employee Name *</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Enter full name"
                    value={form.name}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, name: t }))}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Location *</Text>
                  <View style={styles.pickerContainer}>
                    <Picker
                      selectedValue={String(form.location_id || '')}
                      onValueChange={(value) =>
                        setForm((p: any) => ({ ...p, location_id: value }))
                      }
                      style={styles.picker}
                    >
                      <Picker.Item label="Select location" value="" />
                      {locations.map((loc) => (
                        <Picker.Item
                          key={loc.id}
                          label={loc.name || `Location ${loc.id}`}
                          value={String(loc.id)}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>
              </View>

              {/* Photography Section */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Photography</Text>
                
                {/* Face Photo */}
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Face Photo {modalMode === 'create' && '*'}</Text>
                  <View style={styles.photoPreviewBox}>
                    {facePreview ? (
                      <Image source={{ uri: facePreview }} style={styles.photoImage} />
                    ) : (
                      <View style={styles.photoPlaceholder}>
                        <MaterialIcons name="photo-camera" size={48} color="#ccc" />
                        <Text style={styles.photoPlaceholderText}>No face photo</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.imageSection}>
                    <TouchableOpacity style={styles.imageButton} onPress={handleStartCamera}>
                      <MaterialIcons name="photo-camera" size={20} color="#1976d2" />
                      <Text style={styles.imageButtonText}>{facePreview ? 'Retake' : 'Capture'}</Text>
                    </TouchableOpacity>
                    {modalMode === 'edit' && originalFacePreview && facePreview !== originalFacePreview && (
                      <TouchableOpacity 
                        style={[styles.imageButton, styles.imageButtonSecondary]} 
                        onPress={() => {
                          setFacePreview(originalFacePreview);
                          setForm((p: any) => ({ ...p, faceImage: null }));
                        }}
                      >
                        <MaterialIcons name="undo" size={20} color="#666" />
                        <Text style={styles.imageButtonTextSecondary}>Use Original</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Profile Photo */}
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Profile Photo</Text>
                  <View style={styles.photoPreviewBox}>
                    {profilePreview ? (
                      <Image source={{ uri: profilePreview }} style={styles.photoImage} />
                    ) : (
                      <View style={styles.photoPlaceholder}>
                        <MaterialIcons name="photo-library" size={48} color="#ccc" />
                        <Text style={styles.photoPlaceholderText}>No profile photo</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.imageSection}>
                    <TouchableOpacity style={styles.imageButton} onPress={pickProfilePhoto}>
                      <MaterialIcons name="photo-library" size={20} color="#1976d2" />
                      <Text style={styles.imageButtonText}>{profilePreview ? 'Change' : 'Pick'}</Text>
                    </TouchableOpacity>
                    {modalMode === 'edit' && originalProfilePreview && profilePreview !== originalProfilePreview && (
                      <TouchableOpacity 
                        style={[styles.imageButton, styles.imageButtonSecondary]} 
                        onPress={() => {
                          setProfilePreview(originalProfilePreview);
                          setForm((p: any) => ({ ...p, profilePhoto: null }));
                        }}
                      >
                        <MaterialIcons name="undo" size={20} color="#666" />
                        <Text style={styles.imageButtonTextSecondary}>Use Original</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>

              {/* Payroll Information Section */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Payroll Information</Text>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Gross Salary</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Gross salary amount"
                    value={form.gross_salary}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, gross_salary: t }))}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Payslip Config</Text>
                  <View style={styles.pickerContainer}>
                    <Picker
                      selectedValue={String(form.payslip_field_config_id || '')}
                      onValueChange={(value) =>
                        setForm((p: any) => ({ ...p, payslip_field_config_id: value }))
                      }
                      style={styles.picker}
                    >
                      <Picker.Item label="-- Select Payslip Config --" value="" />
                      {payslipConfigs.map((config) => (
                        <Picker.Item
                          key={config.id}
                          label={config.config_name || `Config ${config.id}`}
                          value={String(config.id)}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>
              </View>

              {/* Employee Details Section */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Employee Details</Text>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Employee Code</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Employee code"
                    value={form.employee_code}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, employee_code: t }))}
                    maxLength={50}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Department</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Department"
                    value={form.department}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, department: t }))}
                    maxLength={100}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Designation</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Designation/Job Title"
                    value={form.designation}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, designation: t }))}
                    maxLength={100}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Experience (Years)</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Years of experience"
                    value={form.experience_years}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, experience_years: t }))}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Joining Date</Text>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowJoinDatePicker(true)}
                  >
                    <Text style={styles.dateButtonText}>
                      {form.joining_date || 'Select joining date'}
                    </Text>
                    <MaterialIcons name="calendar-today" size={20} color="#666" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Banking Details Section */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Banking Details</Text>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Bank Account Number</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Account number"
                    value={form.bank_account_number}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, bank_account_number: t }))}
                    maxLength={20}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>IFSC Code</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="IFSC code"
                    value={form.ifsc_code}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, ifsc_code: t.toUpperCase() }))}
                    maxLength={11}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Bank Name</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Bank name"
                    value={form.bank_name}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, bank_name: t }))}
                    maxLength={100}
                  />
                </View>
              </View>

              {/* Government Identification Section */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Government Identification</Text>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>PAN Number</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="PAN number"
                    value={form.pan_number}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, pan_number: t.toUpperCase() }))}
                    maxLength={10}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Aadhaar Number</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Aadhaar number"
                    value={form.aadhaar_number}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, aadhaar_number: t }))}
                    keyboardType="numeric"
                    maxLength={12}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>UAN Number (PF)</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="UAN number"
                    value={form.uan_number}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, uan_number: t }))}
                    keyboardType="numeric"
                    maxLength={12}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>ESI Number</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="ESI number"
                    value={form.esi_number}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, esi_number: t }))}
                    maxLength={17}
                  />
                </View>
              </View>

              {/* Contact Information Section */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Contact Information</Text>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Email Address</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Email address"
                    value={form.email}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, email: t }))}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Phone Number</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Phone number"
                    value={form.phone}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, phone: t }))}
                    keyboardType="phone-pad"
                    maxLength={15}
                  />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Address</Text>
                  <TextInput
                    style={[styles.formInput, styles.textArea]}
                    placeholder="Full address"
                    value={form.address}
                    onChangeText={(t) => setForm((p: any) => ({ ...p, address: t }))}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setShowModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, submitting && styles.saveButtonDisabled]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {modalMode === 'create' ? 'Register' : 'Update'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Camera Modal */}
      <Modal visible={showCamera} animationType="slide" onRequestClose={() => setShowCamera(false)}>
        <SafeAreaView style={styles.cameraContainer}>
          <View style={styles.cameraHeader}>
            <TouchableOpacity onPress={() => setShowCamera(false)}>
              <MaterialIcons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.cameraTitle}>Capture Face Photo</Text>
            <View style={{ width: 28 }} />
          </View>
          <CameraView ref={cameraRef} style={styles.camera} facing="front" />
          <View style={styles.cameraControls}>
            <TouchableOpacity
              style={styles.cameraCaptureButton}
              onPress={handleCaptureFace}
            >
              <MaterialIcons name="camera" size={36} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.cameraHintText}>Tap to capture</Text>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Date Picker Modal */}
      {showJoinDatePicker && (
        <DateTimePicker
          value={form.joining_date ? new Date(form.joining_date) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowJoinDatePicker(Platform.OS === 'ios');
            if (selectedDate) {
              const isoDate = selectedDate.toISOString().split('T')[0];
              setForm((p: any) => ({ ...p, joining_date: isoDate }));
            }
          }}
        />
      )}

      {/* Assignment Modal */}
      {showAssignModal && selectedEmployeeForAssign && (
        <AssignmentModal
          isOpen={showAssignModal}
          onClose={() => {
            setShowAssignModal(false);
            setSelectedEmployeeForAssign(null);
            setExistingAssignmentId(null);
          }}
          title={`${existingAssignmentId ? 'Update' : 'Assign'} Shift & Sites - ${selectedEmployeeForAssign.name}`}
          formData={assignmentForm}
          onFormChange={setAssignmentForm}
          availableShifts={availableAssignmentShifts}
          availableSites={filteredSitesForAssignment}
          isSubmitting={assignmentLoading}
          onSubmit={handleAssignmentSubmit}
        />
      )}
    </SafeAreaView>
  );
};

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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffebee',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: '#d32f2f',
    fontSize: 13,
    fontWeight: '500',
  },
  retryText: {
    color: '#d32f2f',
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
  employeeCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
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
  filterRow: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  picker: {
    height: 60,
    width: '100%',
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#e8e8e8',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f8f9fa',
  },
  employeeAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e3f2fd',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  employeeInfo: {
    flex: 1,
  },
  employeeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  employeeEmail: {
    fontSize: 13,
    color: '#666',
    marginBottom: 6,
  },
  designationBadge: {
    backgroundColor: '#e8f5e9',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  designationText: {
    fontSize: 11,
    color: '#388e3c',
    fontWeight: '600',
  },
  employeeActions: {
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
  deleteButton: {
    backgroundColor: '#ffebee',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 16,
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: '#1976d2',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  emptyButtonText: {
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
    maxHeight: '90%',
  },
  scrollView: {
    maxHeight: '70%',
  },
  section: {
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  textArea: {
    height: 80,
    paddingTop: 14,
  },
  dateButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  dateButtonText: {
    fontSize: 15,
    color: '#1a1a1a',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  formGroup: {
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4a4a4a',
    marginBottom: 8,
  },
  formInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  imageSection: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  imageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e3f2fd',
    padding: 14,
    borderRadius: 12,
    gap: 8,
  },
  imageButtonSecondary: {
    backgroundColor: '#f5f5f5',
  },
  imageButtonText: {
    fontSize: 14,
    color: '#1976d2',
    fontWeight: '600',
  },
  imageButtonTextSecondary: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  photoPreviewBox: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    overflow: 'hidden',
    height: 200,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPlaceholderText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },
  previewSection: {
    backgroundColor: '#e8f5e9',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
  },
  previewText: {
    fontSize: 13,
    color: '#388e3c',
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
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#1976d2',
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  cameraHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  cameraTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  camera: {
    flex: 1,
  },
  cameraControls: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingBottom: 20,
  },
  cameraCaptureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1976d2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#fff',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  cameraHintText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 16,
  },
  cameraCloseButton: {
    padding: 12,
  },
  cameraCloseText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});