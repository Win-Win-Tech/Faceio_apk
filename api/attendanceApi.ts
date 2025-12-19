import httpClient from './httpClient';

export interface AttendanceSummary {
  [key: string]: any;
}

export interface LocationData {
  latitude: number;
  longitude: number;
  location?: string;
}

export const markAttendance = (formData: FormData, locationData?: LocationData): Promise<any> => {
  if (locationData) {
    // Limit to 6 decimal places
    formData.append('latitude', String(Math.round(locationData.latitude * 1000000) / 1000000));
    formData.append('longitude', String(Math.round(locationData.longitude * 1000000) / 1000000));
    if (locationData.location) {
      formData.append('location', locationData.location);
    }
  }
  return httpClient.post('/attendance/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const getTodayAttendanceSummary = (params?: any): Promise<any> =>
  httpClient.get('/attendance-summary/', { params });

export const exportTodayAttendanceSummary = (params?: any, config?: any): Promise<any> =>
  httpClient.get('/attendance-summary/export/', { params, ...config });

export const getMonthlyAttendanceStatus = (params?: any): Promise<any> =>
  httpClient.get('/monthly-attendance-status/', { params });

export const exportMonthlyAttendanceStatus = (params?: any, config?: any): Promise<any> =>
  httpClient.get('/monthly-attendance/export/', { params, ...config });
