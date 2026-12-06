import { 
  UserPermission,
  UserPermissionFilters,
  ApiResponse
} from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

// User Permission API - Conexión real con BFF
export const userPermissionApi = {
  async getUserPermissions(filters?: UserPermissionFilters): Promise<ApiResponse<UserPermission[]>> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.user) params.append('user', filters.user);
    if (filters?.allow) params.append('allow', filters.allow);
    if (filters?.applicable_for) params.append('applicable_for', filters.applicable_for);
    if (filters?.is_default !== undefined) params.append('is_default', filters.is_default.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchClient<UserPermission[]>(`/api/user-permissions${query}`);
  },

  async grantUserPermission(permission: Partial<UserPermission>): Promise<UserPermission> {
    const response = await fetchClient<UserPermission>('/api/user-permissions', {
      method: 'POST',
      body: JSON.stringify(permission),
    });
    return response.data;
  },

  async revokeUserPermission(name: string): Promise<void> {
    await fetchClient(`/api/user-permissions/${name}`, { method: 'DELETE' });
  },

  async updateUserPermission(name: string, updates: Partial<UserPermission>): Promise<UserPermission> {
    const response = await fetchClient<UserPermission>(`/api/user-permissions/${name}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return response.data;
  },

  async checkUserPermission(userEmail: string, doctype: string, permission: string, documentId?: string): Promise<boolean> {
    const params = new URLSearchParams();
    params.append('doctype', doctype);
    params.append('permission', permission);
    if (documentId) params.append('documentId', documentId);

    const response = await fetchClient<{ allowed: boolean }>(`/api/user-permissions/check?${params.toString()}`);
    return response.data.allowed;
  }
};
