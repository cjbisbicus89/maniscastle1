import { ApiResponse } from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

// Permission Management API - Conexión real con BFF
export const permissionManagementApi = {
  async checkPermission(user: string, doctype: string, permission: string): Promise<ApiResponse<{ hasPermission: boolean }>> {
    const params = new URLSearchParams({ user, doctype, permission });
    return fetchClient<{ hasPermission: boolean }>(`/api/v1/permissions/check?${params.toString()}`);
  },

  async getUserPermissions(userId: string): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>(`/api/v1/permissions/user/${userId}`);
  },

  async grantUserPermission(permissionData: any): Promise<ApiResponse<void>> {
    return fetchClient<void>('/api/v1/permissions/grant', {
      method: 'POST',
      body: JSON.stringify(permissionData),
    });
  },

  async revokeUserPermission(permissionId: string): Promise<ApiResponse<void>> {
    return fetchClient<void>(`/api/v1/permissions/${permissionId}`, {
      method: 'DELETE',
    });
  },

  async getPermissionMatrix(): Promise<ApiResponse<any>> {
    return fetchClient<any>('/api/v1/permissions/matrix');
  },

  // Legacy methods for backward compatibility
  async getPermissions(role?: string): Promise<ApiResponse<any[]>> {
    // For backward compatibility, return permission matrix
    return this.getPermissionMatrix();
  },

  async createPermission(permission: any): Promise<ApiResponse<any>> {
    // Map to grant user permission for compatibility
    return this.grantUserPermission(permission);
  },

  async updatePermission(name: string, permission: any): Promise<ApiResponse<any>> {
    // Map to grant user permission for compatibility  
    return this.grantUserPermission({ ...permission, name });
  },

  async deletePermission(name: string): Promise<ApiResponse<void>> {
    // Map to revoke user permission for compatibility
    return this.revokeUserPermission(name);
  }
};
