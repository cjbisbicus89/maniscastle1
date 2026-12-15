import { ApiResponse, QueryParams, DocPerm, Role } from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

export interface PermissionMatrix {
  doctype: string;
  roles: {
    [roleName: string]: DocPerm;
  };
}

export interface BulkPermissionUpdate {
  doctype: string;
  role: string;
  permissions: Partial<DocPerm>;
}

export interface PermissionCheckRequest {
  user: string;
  doctype: string;
  permission: string;
  forValue?: string;
}

export interface RolePermissionRequest {
  role: string;
  permissions: DocPerm[];
}

class PermissionApiService {
  private apiVersion = '/api/v1/permissions';

  // Get permission matrix
  async getPermissionMatrix(doctype?: string): Promise<ApiResponse<PermissionMatrix[]>> {
    const searchParams = new URLSearchParams();
    if (doctype) searchParams.set('doctype', doctype);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return fetchClient<PermissionMatrix[]>(`${this.apiVersion}/matrix${query}`);
  }

  // Check user permission
  async checkPermission(request: PermissionCheckRequest): Promise<ApiResponse<{ allowed: boolean }>> {
    const searchParams = new URLSearchParams();
    searchParams.set('user', request.user);
    searchParams.set('doctype', request.doctype);
    searchParams.set('permission', request.permission);
    if (request.forValue) searchParams.set('for_value', request.forValue);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return fetchClient<{ allowed: boolean }>(`${this.apiVersion}/check${query}`);
  }

  // Get user permissions
  async getUserPermissions(userId: string): Promise<ApiResponse<any[]>> {
    return fetchClient<any[]>(`${this.apiVersion}/user/${encodeURIComponent(userId)}`);
  }

  // Get role permissions
  async getRolePermissions(roleName: string): Promise<ApiResponse<DocPerm[]>> {
    return fetchClient<DocPerm[]>(`${this.apiVersion}/role/${encodeURIComponent(roleName)}`);
  }

  // Update role permissions
  async updateRolePermissions(roleName: string, permissions: DocPerm[]): Promise<ApiResponse<void>> {
    return fetchClient<void>(`${this.apiVersion}/role/${encodeURIComponent(roleName)}`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    });
  }

  // Grant user permission
  async grantUserPermission(permission: {
    user: string;
    allow: string;
    forValue?: string;
    applicableFor?: string;
    isDefault?: boolean;
    hideDescendants?: boolean;
  }): Promise<ApiResponse<void>> {
    return fetchClient<void>(`${this.apiVersion}/grant`, {
      method: 'POST',
      body: JSON.stringify(permission),
    });
  }

  // Revoke user permission
  async revokeUserPermission(permissionName: string): Promise<ApiResponse<void>> {
    return fetchClient<void>(`${this.apiVersion}/revoke/${encodeURIComponent(permissionName)}`, {
      method: 'DELETE',
    });
  }

  // Bulk permission update
  async bulkUpdatePermissions(updates: BulkPermissionUpdate[]): Promise<ApiResponse<void>> {
    return fetchClient<void>(`${this.apiVersion}/bulk-update`, {
      method: 'POST',
      body: JSON.stringify({ updates }),
    });
  }

  // Get all doctypes with permissions
  async getPermissionDoctypes(): Promise<ApiResponse<string[]>> {
    return fetchClient<string[]>(`${this.apiVersion}/doctypes`);
  }

  // Get permission summary
  async getPermissionSummary(): Promise<ApiResponse<{
    totalDoctypes: number;
    totalRoles: number;
    totalPermissions: number;
    doctypesWithPermissions: string[];
    rolesWithPermissions: string[];
  }>> {
    return fetchClient<any>(`${this.apiVersion}/summary`);
  }

  // Validate VR-003 (circular role assignment)
  async validateCircularRoleAssignment(roleName: string, targetRoles: string[]): Promise<ApiResponse<{
    valid: boolean;
    circularPaths: string[];
  }>> {
    return fetchClient<any>(`${this.apiVersion}/validate/circular`, {
      method: 'POST',
      body: JSON.stringify({ roleName, targetRoles }),
    });
  }

  // Validate VR-004 (not blocking all modules)
  async validateModuleBlock(userId: string, blockedModules: string[]): Promise<ApiResponse<{
    valid: boolean;
    message: string;
    totalModules: number;
    blockedCount: number;
  }>> {
    return fetchClient<any>(`${this.apiVersion}/validate/modules`, {
      method: 'POST',
      body: JSON.stringify({ userId, blockedModules }),
    });
  }
}

export const permissionApi = new PermissionApiService();
