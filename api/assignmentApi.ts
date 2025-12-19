import httpClient from './httpClient';

export interface Assignment {
  id?: number;
  employee_id?: number | string;
  shift_id?: number | string;
  location_id?: number | string;
  site_ids?: number[];
  [key: string]: any;
}

export const getAssignments = (params?: any): Promise<any> =>
  httpClient.get('/assignments/', { params });

export const createAssignment = (payload: any): Promise<any> =>
  httpClient.post('/assignments/', payload);

export const bulkCreateAssignments = (payload: any): Promise<any> =>
  httpClient.post('/assignments/bulk/', payload);

export const updateAssignment = (id: number | string, payload: any): Promise<any> =>
  httpClient.patch(`/assignments/${id}/`, payload);

export const deleteAssignment = (id: number | string): Promise<any> =>
  httpClient.delete(`/assignments/${id}/`);

export const getAssignmentDetail = (id: number | string): Promise<any> =>
  httpClient.get(`/assignments/${id}/`);

