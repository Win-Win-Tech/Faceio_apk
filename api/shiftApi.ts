import httpClient from './httpClient';

export interface Shift {
  id?: number;
  shift_name?: string;
  start_time?: string;
  end_time?: string;
  [key: string]: any;
}

export const getShifts = (params?: any): Promise<any> =>
  httpClient.get('/shifts/', { params });

export const createShift = (payload: any): Promise<any> =>
  httpClient.post('/shifts/', payload);

export const updateShift = (id: number | string, payload: any): Promise<any> =>
  httpClient.patch(`/shifts/${id}/`, payload);

export const deleteShift = (id: number | string): Promise<any> =>
  httpClient.delete(`/shifts/${id}/`);

export const getShiftDetail = (id: number | string): Promise<any> =>
  httpClient.get(`/shifts/${id}/`);

