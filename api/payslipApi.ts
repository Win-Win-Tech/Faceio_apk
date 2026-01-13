import httpClient from './httpClient';

export interface Payslip {
  id?: number;
  [key: string]: any;
}

export interface PayslipConfig {
  id?: number;
  config_name?: string;
  [key: string]: any;
}

/**
 * Get all payslips
 */
export const listPayslips = (params?: any): Promise<any> =>
  httpClient.get('/payslips/', { params });

/**
 * Generate payslip
 */
export const generatePayslip = (payload: any): Promise<any> =>
  httpClient.post('/payslips/generate/', payload);

/**
 * Get a specific payslip by ID
 */
export const getPayslip = (id: number | string, config?: any): Promise<any> =>
  httpClient.get(`/payslips/${id}/`, { responseType: 'blob', ...config });

/**
 * Download payslip PDF
 */
export const downloadPayslipPDF = (id: number | string, config?: any): Promise<any> =>
  httpClient.get(`/payslips/${id}/download/`, { responseType: 'blob', ...config });

/**
 * Get payslip reports
 */
export const payslipReports = (params?: any): Promise<any> =>
  httpClient.get('/payslips/reports/', { params });

/**
 * Delete payslip
 */
export const deletePayslip = (id: number | string): Promise<any> =>
  httpClient.delete(`/payslips/${id}/`);

/**
 * Get all payslip field configurations
 */
export const getPayslipConfigs = (): Promise<any> =>
  httpClient.get('/payslip-field-configs/');

/**
 * Get a specific payslip field configuration by ID
 */
export const getPayslipConfigById = (id: number | string): Promise<any> =>
  httpClient.get(`/payslip-field-configs/${id}/`);

/**
 * Create payslip field configuration
 */
export const createPayslipConfig = (payload: any): Promise<any> =>
  httpClient.post('/payslip-field-configs/', payload);

/**
 * Update payslip field configuration
 */
export const updatePayslipConfig = (id: number | string, payload: any): Promise<any> =>
  httpClient.patch(`/payslip-field-configs/${id}/`, payload);

/**
 * Delete payslip field configuration
 */
export const deletePayslipConfig = (id: number | string): Promise<any> =>
  httpClient.delete(`/payslip-field-configs/${id}/`);

/**
 * List fields for a payslip config
 */
export const listFields = (configId: number | string): Promise<any> =>
  httpClient.get(`/payslip-field-configs/${configId}/fields/`);

/**
 * Create field for a payslip config
 */
export const createField = (configId: number | string, payload: any): Promise<any> =>
  httpClient.post(`/payslip-field-configs/${configId}/fields/`, payload);

/**
 * Update field for a payslip config
 */
export const updateField = (configId: number | string, fieldId: number | string, payload: any): Promise<any> =>
  httpClient.patch(`/payslip-field-configs/${configId}/fields/${fieldId}/`, payload);

/**
 * Delete field for a payslip config
 */
export const deleteField = (configId: number | string, fieldId: number | string): Promise<any> =>
  httpClient.delete(`/payslip-field-configs/${configId}/fields/${fieldId}/`);

/**
 * List payslip templates
 */
export const listTemplates = (params?: any): Promise<any> =>
  httpClient.get('/payslip-templates/', { params });

/**
 * Create payslip template
 */
export const createTemplate = (payload: any): Promise<any> =>
  httpClient.post('/payslip-templates/', payload);

/**
 * Update payslip template
 */
export const updateTemplate = (id: number | string, payload: any): Promise<any> =>
  httpClient.patch(`/payslip-templates/${id}/`, payload);

/**
 * Delete payslip template
 */
export const deleteTemplate = (id: number | string): Promise<any> =>
  httpClient.delete(`/payslip-templates/${id}/`);

/**
 * Approve payslip
 */
export const approvePayslip = (id: number | string): Promise<any> =>
  httpClient.post(`/payslips/${id}/approve/`);

