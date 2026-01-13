import httpClient from './httpClient';

export interface Site {
  id?: number;
  site_name?: string;
  latitude?: number | string;
  longitude?: number | string;
  distance_meters?: number | string;
  location?: number | string;
  location_name?: string;
  [key: string]: any;
}

export const getSites = (params?: any): Promise<any> =>
  httpClient.get('/sites/', { params });

export const createSite = (payload: any): Promise<any> =>
  httpClient.post('/sites/', payload);

export const updateSite = (id: number | string, payload: any): Promise<any> =>
  httpClient.patch(`/sites/${id}/`, payload);

export const deleteSite = (id: number | string): Promise<any> =>
  httpClient.delete(`/sites/${id}/`);

export const getSiteDetail = (id: number | string): Promise<any> =>
  httpClient.get(`/sites/${id}/`);

export const assignShiftsToSite = (siteId: number | string, payload: any): Promise<any> =>
  httpClient.post(`/sites/${siteId}/bulk-shifts/`, payload);

