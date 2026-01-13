import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Platform,
  Modal,
  TextInput,
  ToastAndroid,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getUsers, createUser, updateUser, deleteUser, getTimezones } from '../api/userApi';
import { getLocations } from '../api/locationApi';
import { ScrollView } from 'react-native';

interface User {
  id?: number | string;
  name?: string;
  email?: string;
  role?: string;
  [key: string]: any;
}

export const UsersScreen: React.FC = (): React.ReactElement => {
  const [users, setUsers] = useState<User[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [timezones, setTimezones] = useState<any[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string | number | ''>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<any>({
    id: null,
    name: '',
    email: '',
    role: 'admin',
    location_id: '',
    timezone: 'Asia/Kolkata',
    password: '',
  });

  // Helper function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert(type === 'success' ? '✓ Success' : '✗ Error', message);
    }
  };

  useEffect(() => {
    loadUsers();
    loadLocations();
    loadTimezones();
  }, []);

  const loadTimezones = async () => {
    try {
      const res = await getTimezones();
      if (Array.isArray(res?.data)) {
        setTimezones(res.data);
      }
    } catch (err) {
      console.warn('Failed to load timezones:', err);
    }
  };

  const loadUsers = async (locationArg?: any) => {
    setLoading(true);
    setError(null);
    try {
      const params: any = { limit: 100, role: 'admin' };
      const loc = typeof locationArg !== 'undefined' ? locationArg : selectedLocation;
      if (loc) params.location_id = loc;
      const response = await getUsers(params);
      setUsers(Array.isArray(response.data) ? response.data : []);
    } catch (err: any) {
      const message = err.response?.data?.detail || 'Failed to load users';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const loadLocations = async () => {
    try {
      const res = await getLocations({ include_deleted: false });
      if (Array.isArray(res?.data)) setLocations(res.data);
    } catch (err) {
      // ignore
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadUsers();
    setRefreshing(false);
  };

  const openCreateModal = () => {
    setForm({
      id: null,
      name: '',
      email: '',
      role: 'admin',
      location_id: '',
      timezone: 'Asia/Kolkata',
      password: '',
    });
    setModalMode('create');
    setShowModal(true);
  };

  const openEditModal = (user: User) => {
    setForm({
      id: user.id,
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'admin',
      location_id: user.location_id || '',
      timezone: user.timezone || 'Asia/Kolkata',
      password: '',
    });
    setModalMode('edit');
    setShowModal(true);
  };

  const validateForm = (): boolean => {
    if (!form.name.trim()) {
      Alert.alert('Validation', 'Name is required');
      return false;
    }
    if (!form.email.trim()) {
      Alert.alert('Validation', 'Email is required');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      Alert.alert('Validation', 'Please provide a valid email');
      return false;
    }
    if (form.role === 'admin' && !form.location_id) {
      Alert.alert('Validation', 'Location is required for admins');
      return false;
    }
    if (modalMode === 'create' && !form.password.trim()) {
      Alert.alert('Validation', 'Password is required for new users');
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        timezone: form.timezone || 'Asia/Kolkata',
      };

      if (form.role === 'admin') {
        payload.location_id = form.location_id || null;
      }

      if (form.password.trim()) {
        payload.password = form.password.trim();
      }

      if (modalMode === 'create') {
        await createUser(payload);
        showToast('User has been created successfully.');
      } else {
        await updateUser(form.id, payload);
        showToast('User has been updated successfully.');
      }
      setShowModal(false);
      loadUsers();
    } catch (err: any) {
      const errorMessage = err.response?.data?.detail || err.response?.data?.error || err.message || 'Failed to save user';
      showToast(errorMessage, 'error');
      console.log('error', err.response?.data || err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (user: User) => {
    Alert.alert('Delete User', `Delete "${user.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteUser(user.id as any);
            showToast('User has been deleted successfully.');
            loadUsers();
          } catch (err: any) {
            showToast('Unable to delete user.', 'error');
          }
        },
      },
    ]);
  };

  const getRoleColor = (role?: string) => {
    switch (role?.toLowerCase()) {
      case 'admin':
        return '#2262a2ff';
      case 'superadmin':
        return '#1976d2';
      case 'manager':
        return '#388e3c';
      default:
        return '#666';
    }
  };

  const renderUser = ({ item }: { item: User }): React.ReactElement => (
    <View style={styles.userCard}>
      <View style={styles.userIcon}>
        <MaterialIcons name="person" size={24} color="#1976d2" />
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.name || 'Unknown'}</Text>
        <Text style={styles.userEmail}>{item.email || 'No email'}</Text>
      </View>
      <View style={[styles.roleBadge, { backgroundColor: getRoleColor(item.role) }]}>
        <Text style={styles.roleText}>{item.role || 'User'}</Text>
      </View>
      <View style={styles.userActions}>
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

  if (loading && users.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1976d2" />
          <Text style={styles.loadingText}>Loading users...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Users</Text>
          <Text style={styles.headerSubtitle}>
            {users.length} user{users.length !== 1 ? 's' : ''}
          </Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={openCreateModal}>
          <MaterialIcons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <MaterialIcons name="error" size={20} color="#d32f2f" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadUsers()}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}
       <View style={styles.filterRow}>
        <Picker
          selectedValue={selectedLocation}
          onValueChange={(val) => {
            setSelectedLocation(val);
            loadUsers(val);
          }}
          style={styles.picker}
        >
          <Picker.Item label="All locations" value="" />
          {locations.map((loc: any) => (
            <Picker.Item key={String(loc.id)} label={loc.name || String(loc.id)} value={loc.id} />
          ))}
        </Picker>
      </View>

      <FlatList
        data={users}
        renderItem={renderUser}
        keyExtractor={(item: User) => String(item.id)}
        onRefresh={onRefresh}
        refreshing={refreshing}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="people-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No users found</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={openCreateModal}>
              <Text style={styles.emptyButtonText}>Create First User</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* User Form Modal */}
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
                {modalMode === 'create' ? 'Create User' : 'Edit User'}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <MaterialIcons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Name *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Enter user name"
                value={form.name}
                onChangeText={(t) => setForm((p: any) => ({ ...p, name: t }))}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Email *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="user@example.com"
                value={form.email}
                onChangeText={(t) => setForm((p: any) => ({ ...p, email: t }))}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Role *</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={form.role}
                  onValueChange={(value) => setForm((p: any) => ({ ...p, role: value }))}
                  style={styles.picker}
                >
                  <Picker.Item label="Admin" value="admin" />
                  <Picker.Item label="Superadmin" value="superadmin" />
                </Picker>
              </View>
            </View>

            {form.role === 'admin' && (
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Location *</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={String(form.location_id || '')}
                    onValueChange={(value) => setForm((p: any) => ({ ...p, location_id: value }))}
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
            )}

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Time Region</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={form.timezone || 'Asia/Kolkata'}
                  onValueChange={(value) => setForm((p: any) => ({ ...p, timezone: value }))}
                  style={styles.picker}
                >
                  {timezones.map((tz) => (
                    <Picker.Item
                      key={tz.value}
                      label={tz.label || tz.value}
                      value={tz.value}
                    />
                  ))}
                </Picker>
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>
                Password {modalMode === 'edit' && '(optional)'}
                {modalMode === 'create' && ' *'}
              </Text>
              <TextInput
                style={styles.formInput}
                placeholder={modalMode === 'edit' ? 'Leave blank to keep current password' : 'Enter password'}
                value={form.password}
                onChangeText={(t) => setForm((p: any) => ({ ...p, password: t }))}
                secureTextEntry
              />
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
                    {modalMode === 'create' ? 'Create' : 'Update'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
  userCard: {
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
  userIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e3f2fd',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 13,
    color: '#666',
  },
  roleBadge: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginRight: 12,
  },
  roleText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  userActions: {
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
    maxHeight: '65%',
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
});
