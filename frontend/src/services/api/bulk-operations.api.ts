import { fetchClient } from '@/lib/api/fetch-client';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const res = await fetchClient<T>(endpoint, options);
  return res.data as T;
}

export const bulkOperationsApi = {
  async previewUserImport(format: string, data: string): Promise<any> {
    return request('/api/v1/users/bulk/preview', {
      method: 'POST',
      body: JSON.stringify({ format, data }),
    });
  },

  async previewRoleImport(format: string, data: string): Promise<any> {
    return request('/api/v1/roles/bulk/preview', {
      method: 'POST',
      body: JSON.stringify({ format, data }),
    });
  },

  async importUsers(format: string, data: string, options?: any): Promise<any> {
    return request('/api/v1/users/bulk/import', {
      method: 'POST',
      body: JSON.stringify({ format, data, options }),
    });
  },

  async importRoles(format: string, data: string, options?: any): Promise<any> {
    return request('/api/v1/roles/bulk/import', {
      method: 'POST',
      body: JSON.stringify({ format, data, options }),
    });
  },

  async bulkToggleUserStatus(emails: string[], enabled: boolean): Promise<any> {
    return request('/api/v1/users/bulk/toggle-status', {
      method: 'POST',
      body: JSON.stringify({ emails, enabled }),
    });
  },

  async bulkDeleteUsers(emails: string[]): Promise<any> {
    return request('/api/v1/users/bulk/delete', {
      method: 'POST',
      body: JSON.stringify({ emails }),
    });
  },

  async bulkDeleteRoles(roles: string[]): Promise<any> {
    return request('/api/v1/roles/bulk/delete', {
      method: 'POST',
      body: JSON.stringify({ roles }),
    });
  },
};
