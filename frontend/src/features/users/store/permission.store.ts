import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { UserPermission } from '@/types/user.types';
import { userPermissionApi } from '@/services/api/user-permission.api';
import { 
  PermissionMatrix, 
  BulkPermissionUpdate,
  PermissionCheckRequest 
} from '@/services/api/permission.api';
import { permissionApi } from '@/services/api/permission.api';

interface PermissionState {
  // State
  permissions: any[];
  userPermissions: UserPermission[];
  permissionMatrix: PermissionMatrix[];
  doctypes: string[];
  summary: any;
  activityLogs: any[];
  accessLogs: any[];
  loading: boolean;
  error: string | null;

  // Actions - Permissions
  fetchPermissions: () => Promise<void>;
  grantPermission: (perm: any) => Promise<void>;
  revokePermission: (id: string) => Promise<void>;
  checkPermission: (user: string, doctype: string, permission: string) => Promise<boolean>;

  // Actions - User Permissions
  fetchUserPermissions: (userId: string) => Promise<void>;
  grantUserPermission: (permission: Partial<UserPermission>) => Promise<void>;
  revokeUserPermission: (id: string) => Promise<void>;

  // Actions - Permission Matrix
  fetchPermissionMatrix: (doctype?: string) => Promise<void>;
  updateRolePermissions: (roleName: string, permissions: any[]) => Promise<void>;
  bulkUpdatePermissions: (updates: BulkPermissionUpdate[]) => Promise<void>;
  fetchPermissionDoctypes: () => Promise<void>;
  fetchPermissionSummary: () => Promise<void>;

  // Actions - Audit Logs
  fetchActivityLogs: (filters?: any) => Promise<void>;
  fetchAccessLogs: (filters?: any) => Promise<void>;

  // Utility
  clearError: () => void;
  reset: () => void;
}

export const usePermissionStore = create<PermissionState>()(
  devtools(
    (set, get) => ({
      // Initial state
      permissions: [],
      userPermissions: [],
      permissionMatrix: [],
      doctypes: [],
      summary: null,
      activityLogs: [],
      accessLogs: [],
      loading: false,
      error: null,

  // Permission actions
  fetchPermissions: async () => {
    set({ loading: true, error: null });
    try {
      // Temporarily mock this method since it doesn't exist in the API
      const permissions: any[] = [];
      set({ permissions, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching permissions', loading: false });
    }
  },

  grantPermission: async (perm: any) => {
    set({ loading: true, error: null });
    try {
      // Temporarily mock this method
      set({ loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error granting permission', loading: false });
    }
  },

  revokePermission: async (id: string) => {
    set({ loading: true, error: null });
    try {
      // Temporarily mock this method
      set({ loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error revoking permission', loading: false });
    }
  },

  checkPermission: async (user: string, doctype: string, permission: string) => {
    try {
      const response = await userPermissionApi.checkUserPermission(user, doctype, permission);
      return response;
    } catch (error: any) {
      console.error('Error checking permission:', error);
      return false;
    }
  },

  // User permission actions
  fetchUserPermissions: async (userId: string) => {
    set({ loading: true, error: null });
    try {
      const response = await userPermissionApi.getUserPermissions({ user: userId });
      set({ userPermissions: response.data || [], loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching user permissions', loading: false });
    }
  },

  grantUserPermission: async (permission: Partial<UserPermission>) => {
    set({ loading: true, error: null });
    try {
      const newPermission = await userPermissionApi.grantUserPermission(permission);
      set(state => ({
        userPermissions: [...state.userPermissions, newPermission],
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error granting user permission', loading: false });
    }
  },

  revokeUserPermission: async (id: string) => {
    set({ loading: true, error: null });
    try {
      await userPermissionApi.revokeUserPermission(id);
      set(state => ({
        userPermissions: state.userPermissions.filter(p => p.name !== id),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error revoking user permission', loading: false });
    }
  },

  // Permission Matrix actions
  fetchPermissionMatrix: async (doctype?: string) => {
    set({ loading: true, error: null });
    
    try {
      const response = await permissionApi.getPermissionMatrix(doctype);
      set({ 
        permissionMatrix: response.data || [], 
        loading: false 
      });
    } catch (error: any) {
      set({ 
        error: error.message || 'Failed to fetch permission matrix', 
        loading: false 
      });
    }
  },

  updateRolePermissions: async (roleName: string, permissions: any[]) => {
    set({ loading: true, error: null });
    
    try {
      await permissionApi.updateRolePermissions(roleName, permissions);
      
      // Refresh the matrix after update
      await get().fetchPermissionMatrix();
      
      set({ loading: false });
    } catch (error: any) {
      set({ 
        error: error.message || 'Failed to update role permissions', 
        loading: false 
      });
      throw error;
    }
  },

  bulkUpdatePermissions: async (updates: BulkPermissionUpdate[]) => {
    set({ loading: true, error: null });
    
    try {
      await permissionApi.bulkUpdatePermissions(updates);
      
      // Refresh the matrix after bulk update
      await get().fetchPermissionMatrix();
      
      set({ loading: false });
    } catch (error: any) {
      set({ 
        error: error.message || 'Failed to bulk update permissions', 
        loading: false 
      });
      throw error;
    }
  },

  fetchPermissionDoctypes: async () => {
    set({ loading: true, error: null });
    
    try {
      const response = await permissionApi.getPermissionDoctypes();
      set({ 
        doctypes: response.data || [], 
        loading: false 
      });
    } catch (error: any) {
      set({ 
        error: error.message || 'Failed to fetch permission doctypes', 
        loading: false 
      });
    }
  },

  fetchPermissionSummary: async () => {
    set({ loading: true, error: null });
    
    try {
      const response = await permissionApi.getPermissionSummary();
      set({ 
        summary: response.data, 
        loading: false 
      });
    } catch (error: any) {
      set({ 
        error: error.message || 'Failed to fetch permission summary', 
        loading: false 
      });
    }
  },

  // Audit log actions (mock for now)
  fetchActivityLogs: async (filters?: any) => {
    set({ loading: true, error: null });
    try {
      // Mock implementation - would use auditApi in real implementation
      set({ activityLogs: [], loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching activity logs', loading: false });
    }
  },

  fetchAccessLogs: async (filters?: any) => {
    set({ loading: true, error: null });
    try {
      // Mock implementation - would use auditApi in real implementation
      set({ accessLogs: [], loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching access logs', loading: false });
    }
  },

  // Utility actions
  clearError: () => set({ error: null }),

  reset: () => set({
    permissions: [],
    userPermissions: [],
    permissionMatrix: [],
    doctypes: [],
    summary: null,
    activityLogs: [],
    accessLogs: [],
    loading: false,
    error: null
  })
    })
  )
);
