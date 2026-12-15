import { ApiResponse } from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetchClient<T>(endpoint, options);
  return response.data as T;
}

export const importExportApi = {
  async exportUsers(format: string, filters?: any): Promise<{success: boolean, data: Blob, mimeType: string, filename: string}> {
    const params = new URLSearchParams();
    params.append('format', format);
    if (filters) params.append('filters', JSON.stringify(filters));
    
    // fetchClient no soporta Blob directamente todavía, lo manejamos manualmente pero con el token correcto
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_access_token') : null;
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/users/export?${params.toString()}`, {
      method: 'GET',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      }
    });

    if (!response.ok) {
      if (response.status === 401) {
        const { sessionManager } = await import('@/lib/auth/session-manager');
        await sessionManager.handleSessionExpired();
        return new Promise(() => {});
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const blob = await response.blob();
    const mimeType = response.headers.get('content-type') || 'application/octet-stream';
    
    return { success: true, data: blob, mimeType, filename: `users_export.${format}` };
  },

  async exportRoles(format: string): Promise<Blob> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_access_token') : null;
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/roles/export?format=${format}`, {
      method: 'GET',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      }
    });

    if (!response.ok) {
      if (response.status === 401) {
        const { sessionManager } = await import('@/lib/auth/session-manager');
        await sessionManager.handleSessionExpired();
        return new Promise(() => {});
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.blob();
  },

  async importUsers(format: string, data: string | File | Uint8Array, options?: any): Promise<any> {
    const formData = new FormData();
    formData.append('format', format);
    if (typeof data === 'string') {
      formData.append('data', data);
    } else if (data instanceof Uint8Array) {
      const dataString = new TextDecoder().decode(data);
      const blob = new Blob([dataString], { type: 'text/csv' });
      formData.append('file', blob, 'import.csv');
    } else {
      formData.append('file', data);
    }
    if (options) {
      formData.append('options', JSON.stringify(options));
    }

    const response = await fetchClient('/api/users/import', {
      method: 'POST',
      body: formData,
      headers: {
        // fetchClient pondrá Content-Type application/json por defecto, 
        // pero para FormData debemos dejar que el navegador lo ponga con el boundary
      }
    });
    return response.data;
  },

  async importRoles(format: string, data: string | File, options?: any): Promise<any> {
    const formData = new FormData();
    formData.append('format', format);
    if (typeof data === 'string') {
      formData.append('data', data);
    } else {
      formData.append('file', data);
    }
    if (options) {
      formData.append('options', JSON.stringify(options));
    }

    const response = await fetchClient('/api/roles/import', {
      method: 'POST',
      body: formData,
    });
    return response.data;
  },

  async previewUserImport(data: Uint8Array | string, format: string): Promise<any> {
    const dataString = data instanceof Uint8Array ? new TextDecoder().decode(data) : data;
    return request('/api/users/import/preview', {
      method: 'POST',
      body: JSON.stringify({ format, data: dataString }),
    });
  },
};
