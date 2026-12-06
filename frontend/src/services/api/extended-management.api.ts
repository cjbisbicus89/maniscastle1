import { ApiResponse } from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

// Audit Management API - Conexión real con BFF
export const auditManagementApi = {
  // Activity Logs
  async getActivityLogs(filters?: any): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (filters?.user) params.append('user', filters.user);
    if (filters?.action) params.append('action', filters.action);
    if (filters?.doctype) params.append('doctype', filters.doctype);
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchClient<any[]>(`/api/v1/audit/activity${query}`);
  },

  // Access Logs
  async getAccessLogs(filters?: any): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (filters?.user) params.append('user', filters.user);
    if (filters?.ip_address) params.append('ip_address', filters.ip_address);
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchClient<any[]>(`/api/v1/audit/access${query}`);
  },

  // Document Shares
  async getDocShares(filters?: any): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (filters?.user) params.append('user', filters.user);
    if (filters?.doctype) params.append('doctype', filters.doctype);
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchClient<any[]>(`/api/v1/audit/shares${query}`);
  }
};

// Menu Management API - Conexión real con BFF
export const menuManagementApi = {
  // Modules
  async getModules(): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>('/api/v1/menu/modules');
  },

  async getBlockedModules(userEmail: string): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>(`/api/v1/menu/modules/${userEmail}/blocked`);
  },

  // Pages
  async getPages(): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>('/api/v1/menu/pages');
  },

  async getPage(pageName: string): Promise<ApiResponse<any>> {
    return fetchClient<any>(`/api/v1/menu/pages/${pageName}`);
  },

  // Reports
  async getReports(): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>('/api/v1/menu/reports');
  },

  // Effective Menu
  async getEffectiveMenu(userEmail: string): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>(`/api/v1/menu/effective/${userEmail}`);
  }
};

// Auth Management API - Conexión real con BFF
export const authManagementApi = {
  // Login
  async login(credentials: { email: string; password: string }): Promise<ApiResponse<{
    accessToken: string;
    expiresIn: number;
    user: any;
  }>> {
    return fetchClient('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },

  // Current User
  async getCurrentUser(): Promise<ApiResponse<any>> {
    return fetchClient('/auth/me');
  },

  // Logout
  async logout(): Promise<ApiResponse<void>> {
    return fetchClient('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  // Refresh Token
  async refreshToken(): Promise<ApiResponse<{
    accessToken: string;
    expiresIn: number;
  }>> {
    return fetchClient('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }
};

// Permission Management API - Extendida
export const permissionManagementApi = {
  // Check Permission
  async checkPermission(params: {
    user: string;
    doctype: string;
    permission: string;
  }): Promise<ApiResponse<{ hasPermission: boolean }>> {
    const queryString = new URLSearchParams(params).toString();
    return fetchClient<{ hasPermission: boolean }>(`/api/v1/permissions/check?${queryString}`);
  },

  // User Permissions
  async getUserPermissions(userEmail: string): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>(`/api/v1/permissions/user/${userEmail}`);
  },

  // Permission Matrix
  async getPermissionMatrix(): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>('/api/v1/permissions/matrix');
  },

  // Role Permissions
  async getRolePermissions(roleName: string): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>(`/api/v1/roles/${roleName}/permissions`);
  }
};
