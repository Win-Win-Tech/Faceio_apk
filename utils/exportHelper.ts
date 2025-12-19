import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

interface ExportHelperOptions {
  onSuccess?: (filename: string, uri: string) => void;
  onError?: (error: string) => void;
  apiBaseUrl: string;
}

/**
 * Helper function to trigger a download from an export API response
 * Mimics the web version's triggerDownloadFromResponse behavior
 * 
 * @param response - API response containing file_url
 * @param fallbackName - Default filename if not found in response
 * @param options - Configuration options
 */
export const triggerDownloadFromResponse = async (
  response: any,
  fallbackName: string = 'export.xlsx',
  options: ExportHelperOptions
): Promise<void> => {
  try {
    
    // Check if response.data is the file content itself (binary/string)
    if (typeof response?.data === 'string' && response.data.startsWith('PK')) {
      console.log('[Export Helper] Detected file content in response.data');
      await saveFileFromContent(response.data, fallbackName, options);
      return;
    }
    
    // Extract file URL from response (try multiple keys for compatibility)
    let fileUrl = response?.data?.file_url 
      || response?.file_url 
      || response?.data?.url
      || response?.url;
    
    // If data is an object with file_url property
    if (typeof response?.data === 'object' && response.data?.file_url) {
      fileUrl = response.data.file_url;
    }

    console.log('[Export Helper] Extracted file URL:', fileUrl);
    
    if (!fileUrl) {
      throw new Error(`No file URL or content found in export response. Response keys: ${Object.keys(response || {}).join(', ')}`);
    }

    await downloadAndSaveFile(String(fileUrl), fallbackName, options);
  } catch (error: any) {
    const errorMsg = error.message || 'Failed to process export response';
    console.error('[Export Helper] Error:', errorMsg);
    options.onError?.(errorMsg);
    throw error;
  }
};

const saveFileFromContent = async (
  fileContent: string,
  fallbackName: string,
  options: ExportHelperOptions
): Promise<void> => {
  try {
    const filename = fallbackName;
    const localUri = (FileSystem as any).documentDirectory + filename;
        await (FileSystem as any).writeAsStringAsync(localUri, fileContent, {
      encoding: FileSystem.EncodingType.UTF8
    });

    // Validate file was saved correctly
    await validateDownloadedFile(localUri, filename);
    
    options.onSuccess?.(filename, localUri);
    
    // Show share/save dialog
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      Alert.alert('Export Downloaded', `File saved as ${filename}`, [
        { 
          text: 'Open', 
          onPress: () => Sharing.shareAsync(localUri),
          style: 'default'
        },
        { 
          text: 'OK', 
          style: 'cancel' 
        },
      ]);
    } else {
      Alert.alert('Export Downloaded', `Saved to ${localUri}`);
    }
  } catch (error: any) {
    const errorMsg = error.message || 'Failed to save file';
    console.error('[Export Helper] Save file error:', errorMsg);
    options.onError?.(errorMsg);
    throw error;
  }
};

/**
 * Download a file from URL and save it to device storage
 * Handles URL normalization and file validation
 */
export const downloadAndSaveFile = async (
  fileUrl: string,
  fallbackName: string = 'export.xlsx',
  options: ExportHelperOptions
): Promise<void> => {
  try {
    // Normalize URL: handle relative URLs and prefer https over http
    let normalizedUrl = String(fileUrl || '');
    
    // If backend returned a relative path like "/media/...", make absolute
    if (normalizedUrl.startsWith('/')) {
      const base = String(options.apiBaseUrl).replace(/\/api\/?$/i, '');
      normalizedUrl = base + normalizedUrl;
      console.log('[Export Helper] Converted relative URL to absolute:', normalizedUrl);
    }
    
    // If URL is http://, try to prefer https:// to avoid Android cleartext block
    if (/^http:\/\//i.test(normalizedUrl)) {
      const httpsUrl = normalizedUrl.replace(/^http:\/\//i, 'https://');
      console.log('[Export Helper] Rewriting http:// -> https://:', httpsUrl);
      normalizedUrl = httpsUrl;
    }

    // Extract filename from URL
    const parts = normalizedUrl.split('/');
    const last = parts[parts.length - 1] || fallbackName;
    const filename = last.split('?')[0] || fallbackName;
    
    const localUri = (FileSystem as any).documentDirectory + filename;

    console.log('[Export Helper] Downloading from:', normalizedUrl);
    console.log('[Export Helper] Saving to:', localUri);
    
    const downloadRes = await FileSystem.downloadAsync(normalizedUrl, localUri);
    console.log('[Export Helper] Download completed:', downloadRes);

    // Validate downloaded file format
    await validateDownloadedFile(localUri, filename);
    
    options.onSuccess?.(filename, downloadRes.uri);
    
    // Show share/save dialog
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      Alert.alert('Export Downloaded', `File saved as ${filename}`, [
        { 
          text: 'Open', 
          onPress: () => Sharing.shareAsync(downloadRes.uri),
          style: 'default'
        },
        { 
          text: 'OK', 
          style: 'cancel' 
        },
      ]);
    } else {
      Alert.alert('Export Downloaded', `Saved to ${downloadRes.uri}`);
    }
  } catch (error: any) {
    const errorMsg = error.message || 'Download failed';
    console.error('[Export Helper] Download error:', errorMsg);
    options.onError?.(errorMsg);
    throw error;
  }
};

/**
 * Validate that downloaded file is a valid XLSX file
 * XLSX files are ZIP archives starting with PK\x03\x04
 */
const validateDownloadedFile = async (localUri: string, filename: string): Promise<void> => {
  try {
    const base64 = await (FileSystem as any).readAsStringAsync(localUri, { 
      encoding: FileSystem.EncodingType.Base64 
    });
    
    // Check if base64 starts with UEsDB (which is 'PK\x03\x04' in base64)
    const isValidZip = typeof base64 === 'string' && base64.startsWith('UEsDB');
    
    if (!isValidZip) {
      // Might be HTML error page or other non-XLSX content
      const maybeText = await (FileSystem as any).readAsStringAsync(localUri, { 
        encoding: FileSystem.EncodingType.UTF8 
      });
      
      console.warn('[Export Helper] File validation failed. Content sample:', maybeText.slice(0, 500));
      
      // Check if it's an HTML error page
      if (maybeText.includes('<!DOCTYPE') || maybeText.includes('<html')) {
        throw new Error('Server returned an error page instead of a file. Check your authentication and permissions.');
      }
      
      throw new Error('Downloaded file does not appear to be a valid XLSX file');
    }
    
    console.log('[Export Helper] File validation passed for:', filename);
  } catch (error: any) {
    if (error.message.includes('File validation') || error.message.includes('Server returned')) {
      throw error;
    }
    console.warn('[Export Helper] File validation error:', error.message);
    // Don't throw - file might still be usable, just warn
  }
};

/**
 * Batch export helper - exports multiple reports
 * Useful for exporting today + monthly + payroll in one go
 */
export const batchExport = async (
  exports: Array<{
    name: string;
    fileUrl: string;
  }>,
  options: ExportHelperOptions
): Promise<void> => {
  try {
    console.log('[Export Helper] Starting batch export of', exports.length, 'files');
    
    const results: Array<{ success: boolean; name: string; message: string }> = [];
    
    for (const exportItem of exports) {
      try {
        await downloadAndSaveFile(exportItem.fileUrl, `${exportItem.name}.xlsx`, options);
        results.push({
          success: true,
          name: exportItem.name,
          message: 'Downloaded successfully'
        });
      } catch (error: any) {
        results.push({
          success: false,
          name: exportItem.name,
          message: error.message
        });
      }
    }
    
    const successCount = results.filter(r => r.success).length;
    const summary = `${successCount}/${exports.length} files exported successfully`;
    console.log('[Export Helper] Batch export complete:', summary);
    
    Alert.alert('Export Summary', summary);
  } catch (error: any) {
    const errorMsg = `Batch export failed: ${error.message}`;
    console.error('[Export Helper]', errorMsg);
    options.onError?.(errorMsg);
    throw error;
  }
};
