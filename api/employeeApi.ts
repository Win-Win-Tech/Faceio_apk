import httpClient from './httpClient';
import { API_BASE_URL } from '../config/apiConfig';
import { getAuthData } from '../utils/session';

export interface Employee {
  id?: number;
  [key: string]: any;
}

export const getEmployees = (params?: any): Promise<any> =>
  httpClient.get('/employees/', { params });

export const registerEmployee = async (formData: FormData): Promise<any> => {
  // Use fetch for file uploads (more reliable in React Native)
  const auth = await getAuthData();
  const token = auth?.token;
  try {
    const url = `${API_BASE_URL}/register/`;
    try {
      const parts = (formData as any)?._parts;
      if (Array.isArray(parts)) {
        console.log('[registerEmployee] FormData parts:', parts.map((p: any) => p[0]));
      }
    } catch (e) {
      // ignore
    }

    console.log('[registerEmployee] POST', url, 'tokenPresent:', !!token);

    const res = await fetch(url, {
      method: 'POST',
      headers: token ? { Authorization: `Token ${token}` } : undefined,
      body: formData,
    });

    // Read response safely: try json, fall back to text for better debugging
    let data: any = null;
    try {
      data = await res.json();
    } catch (e) {
      try {
        const text = await res.text();
        data = { _rawText: text };
      } catch (e2) {
        data = null;
      }
    }

    console.log('[registerEmployee] Response status:', res.status, 'data:', data);

    if (res.ok) {
      return { data, status: res.status };
    }

    const err: any = new Error('Request failed');
    err.response = { data, status: res.status };
    throw err;
  } catch (e: any) {
    // Re-throw with a similar shape to axios errors where possible
    if (e?.response) throw e;
    const err: any = new Error(e?.message || 'Network Error');
    throw err;
  }
};

export const updateEmployee = (id: number | string, payload: any): Promise<any> => {
  const isFormData = payload instanceof FormData;
  const config = isFormData
    ? { headers: { 'Content-Type': 'multipart/form-data' } }
    : undefined;
  return httpClient.patch(`/employees/${id}/`, payload, config);
};

export const deleteEmployee = (id: number | string): Promise<any> =>
  httpClient.delete(`/employees/${id}/`);

export const getEmployeeById = (id: number | string): Promise<any> =>
  httpClient.get(`/employees/${id}/`);

// Shift and Site APIs - Support multiple endpoint variations
export const getShifts = (locationId?: number | string): Promise<any> => {
  const params = locationId ? { location_id: locationId } : {};
  // Try multiple possible endpoints
  return httpClient.get('/shifts/', { params })
    .catch(() => {
      // Fallback: try createshift endpoint
      return httpClient.get('/createshift/shifts/', { params })
        .catch(() => {
          // Return empty array if both fail
          return Promise.resolve({ data: [] });
        });
    });
};

export const getSites = (locationId?: number | string): Promise<any> => {
  const params = locationId ? { location_id: locationId } : {};
  return httpClient.get('/sites/', { params })
    .catch(() => {
      // Fallback: try alternative endpoint
      return httpClient.get('/createshift/sites/', { params })
        .catch(() => {
          return Promise.resolve({ data: [] });
        });
    });
};

// Assignment APIs
export const getAssignments = (params?: any): Promise<any> =>
  httpClient.get('/assignments/', { params })
    .catch(() => {
      // Return empty array if endpoint not found
      return Promise.resolve({ data: [] });
    });

export const createAssignment = (payload: any): Promise<any> =>
  httpClient.post('/assignments/', payload);

export const updateAssignment = (id: number | string, payload: any): Promise<any> =>
  httpClient.patch(`/assignments/${id}/`, payload);

export const deleteAssignment = (id: number | string): Promise<any> =>
  httpClient.delete(`/assignments/${id}/`);

// User Site APIs
export const getUserSites = (userId: number | string): Promise<any> =>
  httpClient.get(`/users/${userId}/sites/`)
    .catch(() => {
      return Promise.resolve({ data: [] });
    });

export const assignUserSites = (userId: number | string, payload: any): Promise<any> =>
  httpClient.post(`/users/${userId}/sites/`, payload);