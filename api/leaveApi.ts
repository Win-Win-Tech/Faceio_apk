import httpClient from './httpClient';

export interface LeaveType {
  id?: number;
  [key: string]: any;
}

export interface Holiday {
  id?: number;
  [key: string]: any;
}

export interface LeaveRequest {
  id?: number;
  [key: string]: any;
}

export interface LeaveBalance {
  id?: number;
  [key: string]: any;
}

export interface ManualAttendance {
  id?: number;
  [key: string]: any;
}

// LeaveType APIs
export const getLeaveTypes = (params?: any): Promise<any> =>
  httpClient.get('/leave-types/', { params });

export const createLeaveType = (data: any): Promise<any> =>
  httpClient.post('/leave-types/', data);

export const getLeaveType = (id: number | string): Promise<any> =>
  httpClient.get(`/leave-types/${id}/`);

export const updateLeaveType = (id: number | string, data: any): Promise<any> =>
  httpClient.patch(`/leave-types/${id}/`, data);

export const deleteLeaveType = (id: number | string): Promise<any> =>
  httpClient.delete(`/leave-types/${id}/`);

// Holiday APIs
export const getHolidays = (params?: any): Promise<any> =>
  httpClient.get('/holidays/', { params });

export const createHoliday = (data: any): Promise<any> =>
  httpClient.post('/holidays/', data);

export const bulkCreateHolidays = (data: any): Promise<any> =>
  httpClient.post('/holidays/bulk/', data);

export const bulkCreateHolidaysGrouped = (data: any): Promise<any> =>
  httpClient.post('/holidays/bulk/grouped-dates/', data);

export const uploadHolidaysExcel = (formData: FormData): Promise<any> =>
  httpClient.post('/holidays/bulk/excel-upload/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const getHoliday = (id: number | string): Promise<any> =>
  httpClient.get(`/holidays/${id}/`);

export const updateHoliday = (id: number | string, data: any): Promise<any> =>
  httpClient.patch(`/holidays/${id}/`, data);

export const deleteHoliday = (id: number | string): Promise<any> =>
  httpClient.delete(`/holidays/${id}/`);

// Location Weekoff APIs
export const getLocationWeekoffs = (params?: any): Promise<any> =>
  httpClient.get('/weekoffs/location/', { params });

export const createOrUpdateLocationWeekoff = (data: any): Promise<any> =>
  httpClient.post('/weekoffs/location/', data);

export const updateLocationWeekoff = (id: number | string, data: any): Promise<any> =>
  httpClient.patch(`/weekoffs/location/${id}/`, data);

export const deleteLocationWeekoff = (id: number | string): Promise<any> =>
  httpClient.delete(`/weekoffs/location/${id}/`);

// Employee Weekoff APIs
export const getEmployeeWeekoffs = (params?: any): Promise<any> =>
  httpClient.get('/weekoffs/employee/', { params });

export const createOrUpdateEmployeeWeekoff = (data: any): Promise<any> =>
  httpClient.post('/weekoffs/employee/', data);

export const updateEmployeeWeekoff = (id: number | string, data: any): Promise<any> =>
  httpClient.patch(`/weekoffs/employee/${id}/`, data);

export const deleteEmployeeWeekoff = (id: number | string): Promise<any> =>
  httpClient.delete(`/weekoffs/employee/${id}/`);

// LeaveRequest APIs
export const getLeaveRequests = (params?: any): Promise<any> =>
  httpClient.get('/leave-requests/', { params });

export const createLeaveRequest = (data: any): Promise<any> =>
  httpClient.post('/leave-requests/', data);

export const bulkCreateLeaveRequests = (data: any): Promise<any> =>
  httpClient.post('/leave-requests/bulk/', data);

export const getLeaveRequest = (id: number | string): Promise<any> =>
  httpClient.get(`/leave-requests/${id}/`);

export const updateLeaveRequest = (id: number | string, data: any): Promise<any> =>
  httpClient.patch(`/leave-requests/${id}/`, data);

export const deleteLeaveRequest = (id: number | string): Promise<any> =>
  httpClient.delete(`/leave-requests/${id}/`);

export const approveLeaveRequest = (id: number | string): Promise<any> =>
  httpClient.post(`/leave-requests/${id}/approve/`);

export const rejectLeaveRequest = (id: number | string, data?: any): Promise<any> =>
  httpClient.post(`/leave-requests/${id}/reject/`, data);

// LeaveBalance APIs
export const getLeaveBalances = (params?: any): Promise<any> =>
  httpClient.get('/leave-balances/', { params });

export const createLeaveBalance = (data: any): Promise<any> =>
  httpClient.post('/leave-balances/', data);

export const getLeaveBalance = (id: number | string): Promise<any> =>
  httpClient.get(`/leave-balances/${id}/`);

export const updateLeaveBalance = (id: number | string, data: any): Promise<any> =>
  httpClient.patch(`/leave-balances/${id}/`, data);

export const deleteLeaveBalance = (id: number | string): Promise<any> =>
  httpClient.delete(`/leave-balances/${id}/`);

// Manual Attendance APIs
export const getManualAttendance = (params?: any): Promise<any> =>
  httpClient.get('/manual-attendance/', { params });

export const createManualAttendance = (data: any): Promise<any> =>
  httpClient.post('/manual-attendance/', data);

export const bulkCreateManualAttendance = (data: any): Promise<any> =>
  httpClient.post('/manual-attendance/bulk/', data);

export const bulkUpdateManualAttendance = (data: any): Promise<any> =>
  httpClient.patch('/manual-attendance/bulk/update/', data);

export const bulkDeleteManualAttendance = (data: any): Promise<any> =>
  httpClient.post('/manual-attendance/bulk/delete/', data);

export const bulkMarkManualAttendance = (data: any): Promise<any> =>
  httpClient.post('/manual-attendance/bulk/mark/', data);

export const getManualAttendanceDetail = (id: number | string): Promise<any> =>
  httpClient.get(`/manual-attendance/${id}/`);

export const updateManualAttendance = (id: number | string, data: any): Promise<any> =>
  httpClient.patch(`/manual-attendance/${id}/`, data);

export const deleteManualAttendance = (id: number | string): Promise<any> =>
  httpClient.delete(`/manual-attendance/${id}/`);

