import { 
  User,
  UserFilters,
  Role,
  ApiResponse,
  CreateRoleDto,
  DocPerm
} from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

// User Management API - Conexión real con BFF
export const userManagementApi = {
  // Users
  async getUsers(filters?: UserFilters): Promise<ApiResponse<User[]>> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.enabled !== undefined) params.append('enabled', filters.enabled.toString());
    if (filters?.user_type) params.append('user_type', filters.user_type);
    if (filters?.role) params.append('role', filters.role);
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchClient<User[]>(`/api/v1/users${query}`);
  },

  async getUser(email: string): Promise<ApiResponse<User>> {
    return fetchClient<User>(`/api/v1/users/${encodeURIComponent(email)}`);
  },

  async lookupAvatar(
    email: string
  ): Promise<ApiResponse<{ found: boolean; url: string | null; source: string }>> {
    return fetchClient<{ found: boolean; url: string | null; source: string }>(
      `/api/v1/users/avatar/lookup?email=${encodeURIComponent(email)}`
    );
  },

  async createUser(user: Partial<User>): Promise<User> {
    const response = await fetchClient<User>('/api/v1/users', {
      method: 'POST',
      body: JSON.stringify(user),
    });
    return response.data;
  },

  async updateUser(email: string, updates: Partial<User>): Promise<User> {
    const response = await fetchClient<User>(`/api/v1/users/${encodeURIComponent(email)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return response.data;
  },

  async deleteUser(email: string): Promise<void> {
    await fetchClient(`/api/v1/users/${encodeURIComponent(email)}`, { method: 'DELETE' });
  },

  async getUserRoles(email: string): Promise<ApiResponse<Role[]>> {
    return fetchClient<Role[]>(`/api/v1/users/${email}/roles`);
  },

  async checkUserPermission(userEmail: string, doctype: string, permission: string, documentId?: string): Promise<boolean> {
    const params = new URLSearchParams();
    params.append('doctype', doctype);
    params.append('permission', permission);
    if (documentId) params.append('documentId', documentId);

    const response = await fetchClient<{ allowed: boolean }>(`/api/v1/users/${userEmail}/permissions/check?${params.toString()}`);
    return response.data.allowed;
  },

  async exportUsers(format: string): Promise<any> {
    return fetchClient(`/api/v1/users/export?format=${format}`);
  },

  async getRoleProfiles(): Promise<ApiResponse<{ name: string }[]>> {
    return fetchClient<{ name: string }[]>(`/api/v1/users/config/role-profiles`);
  },

  async getModuleProfiles(): Promise<ApiResponse<{ name: string }[]>> {
    return fetchClient<{ name: string }[]>(`/api/v1/users/config/module-profiles`);
  },

  async getAllModules(): Promise<ApiResponse<{ name: string }[]>> {
    return fetchClient<{ name: string }[]>(`/api/v1/users/config/modules`);
  },

  // Role Management Methods
  async getRoles(filters?: any): Promise<ApiResponse<Role[]>> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.enabled !== undefined) params.append('enabled', filters.enabled.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchClient<Role[]>(`/api/v1/roles${query}`);
  },

  async createRole(role: Partial<Role>): Promise<ApiResponse<Role>> {
    return fetchClient<Role>('/api/v1/roles', {
      method: 'POST',
      body: JSON.stringify(role),
    });
  },

  async updateRole(name: string, updates: Partial<Role>): Promise<ApiResponse<Role>> {
    return fetchClient<Role>(`/api/v1/roles/${name}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async deleteRole(name: string): Promise<void> {
    await fetchClient(`/api/v1/roles/${name}`, { method: 'DELETE' });
  },

  async addRoleToUser(email: string, role: string): Promise<void> {
    await fetchClient(`/api/v1/users/${email}/roles`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  async removeRoleFromUser(email: string, role: string): Promise<void> {
    await fetchClient(`/api/v1/users/${email}/roles/${role}`, { method: 'DELETE' });
  },

  // User management methods adicionales
  async enableUser(email: string): Promise<ApiResponse<User>> {
    return fetchClient<User>(`/api/v1/users/${encodeURIComponent(email)}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled: true }),
    });
  },

  async disableUser(email: string): Promise<ApiResponse<User>> {
    return fetchClient<User>(`/api/v1/users/${encodeURIComponent(email)}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled: false }),
    });
  },

  async resetPassword(email: string): Promise<void> {
    await fetchClient(`/api/v1/users/${encodeURIComponent(email)}/reset-password`, { method: 'POST' });
  },

  async assignRole(email: string, role: string): Promise<void> {
    await fetchClient(`/api/v1/users/${email}/roles`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  async removeRole(email: string, role: string): Promise<void> {
    await fetchClient(`/api/v1/users/${email}/roles/${role}`, { method: 'DELETE' });
  },

  // Role permissions
  async getRolePermissions(roleName: string): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>(`/api/v1/roles/${roleName}/permissions`);
  }
};

// Role Management API - Conexión real con BFF
export const roleManagementApi = {
  async getRoles(filters?: any): Promise<ApiResponse<Role[]>> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.enabled !== undefined) params.append('enabled', filters.enabled.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchClient<Role[]>(`/api/v1/roles${query}`);
  },

  async getRole(name: string): Promise<ApiResponse<Role>> {
    return fetchClient<Role>(`/api/v1/roles/${name}`);
  },

  async createRole(role: CreateRoleDto): Promise<ApiResponse<Role>> {
    return fetchClient<Role>('/api/v1/roles', {
      method: 'POST',
      body: JSON.stringify(role),
    });
  },

  async updateRole(name: string, role: any): Promise<ApiResponse<Role>> {
    return fetchClient<Role>(`/api/v1/roles/${name}`, {
      method: 'PUT',
      body: JSON.stringify(role),
    });
  },

  async getRolePermissions(roleName: string): Promise<ApiResponse<DocPerm[]>> {
    return fetchClient<DocPerm[]>(`/api/v1/roles/${roleName}/permissions`);
  },

  async updateRolePermissions(roleName: string, permissions: Partial<DocPerm>[]): Promise<ApiResponse<void>> {
    return fetchClient<void>(`/api/v1/roles/${roleName}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    });
  },

  async deleteRole(name: string): Promise<void> {
    await fetchClient(`/api/v1/roles/${name}`, { method: 'DELETE' });
  },

  async exportRoles(format: string): Promise<any> {
    return fetchClient(`/api/v1/roles/export?format=${format}`);
  }
};

// Permission Management API - Conexión real con BFF
export const permissionManagementApi = {
  async getPermissions(role?: string): Promise<any> {
    const endpoint = role ? `/api/v1/permissions?role=${role}` : '/api/v1/permissions';
    return fetchClient(endpoint);
  }
};
