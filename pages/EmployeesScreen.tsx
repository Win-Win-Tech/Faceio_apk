import React, { useState, useEffect, useRef } from 'react';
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
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getEmployees, registerEmployee, updateEmployee, deleteEmployee } from '../api/employeeApi';
import { getLocations } from '../api/locationApi';
import { Image } from 'react-native';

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
  });
  const [submitting, setSubmitting] = useState(false);
  const cameraRef = useRef<any | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [facePreview, setFacePreview] = useState<string | null>(null);
  const [profilePreview, setProfilePreview] = useState<string | null>(null);

  const { locationId } = useAuth();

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
  }, []);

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
    setForm({ id: null, name: '', location_id: '', faceImage: null, profilePhoto: null });
    setFacePreview(null);
    setProfilePreview(null);
    setModalMode('create');
    setShowModal(true);
  };

  const openEditModal = (employee: Employee) => {
    setForm({
      id: employee.id,
      name: employee.name || '',
      location_id: employee.location_id || '',
      faceImage: null,
      profilePhoto: null,
    });
    setFacePreview(employee.photo_data || null);
    setProfilePreview(employee.photo_data || null);
    setModalMode('edit');
    setShowModal(true);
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
      formData.append('location_id', String(form.location_id));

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

      console.log('Employee form submission - name:', form.name.trim(), 'location:', String(form.location_id), 'faceImageAdded:', faceImageAdded);

      if (modalMode === 'create') {
        await registerEmployee(formData);
        Alert.alert('Success', 'Employee registered successfully!');
      } else {
        await updateEmployee(form.id, formData);
        Alert.alert('Success', 'Employee updated successfully!');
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

  const handleDelete = async (employee: Employee) => {
    Alert.alert('Delete Employee', `Delete "${employee.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteEmployee(employee.id as any);
            loadEmployees();
          } catch (err) {
            Alert.alert('Error', 'Unable to delete employee');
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

            <View style={styles.imageSection}>
              <TouchableOpacity style={styles.imageButton} onPress={handleStartCamera}>
                <MaterialIcons name="photo-camera" size={24} color="#1976d2" />
                <Text style={styles.imageButtonText}>Capture Face</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.imageButton} onPress={pickProfilePhoto}>
                <MaterialIcons name="photo-library" size={24} color="#1976d2" />
                <Text style={styles.imageButtonText}>Pick Photo</Text>
              </TouchableOpacity>
            </View>

            {(facePreview || profilePreview) && (
              <View style={styles.previewSection}>
                {facePreview && <Text style={styles.previewText}>✓ Face image selected</Text>}
                {profilePreview && <Text style={styles.previewText}>✓ Profile photo selected</Text>}
              </View>
            )}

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
  imageButtonText: {
    fontSize: 14,
    color: '#1976d2',
    fontWeight: '600',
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