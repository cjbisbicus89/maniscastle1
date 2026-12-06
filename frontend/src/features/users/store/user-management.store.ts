import { create } from 'zustand';
import { User, Role } from '@/types/user.types';
import { userManagementApi } from '@/services/api/user-management.api';

interface UserManagementState {
  // State
  users: User[];
  roles: Role[];
  loading: boolean;
  error: string | null;

  // Actions - Users
  fetchUsers: (filters?: any) => Promise<void>;
  fetchRoles: (filters?: any) => Promise<void>;
  createUser: (user: Partial<User>) => Promise<void>;
  updateUser: (email: string, user: Partial<User>) => Promise<void>;
  deleteUser: (email: string) => Promise<void>;
  enableUser: (email: string) => Promise<void>;
  disableUser: (email: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  
  // Actions - Roles
  assignRole: (email: string, role: string) => Promise<void>;
  removeRole: (email: string, role: string) => Promise<void>;
  getUserRoles: (email: string) => Promise<string[]>;

  // Actions - Roles Management
  getRoles: (filters?: any) => Promise<void>;
  createRole: (role: Partial<Role>) => Promise<void>;
  updateRole: (name: string, role: Partial<Role>) => Promise<void>;
  deleteRole: (name: string) => Promise<void>;

  // Utility
  clearError: () => void;
  reset: () => void;
}

export const useUserManagementStore = create<UserManagementState>((set, get) => ({
  // Initial state
  users: [],
  roles: [],
  loading: false,
  error: null,

  // User actions
  fetchUsers: async (filters?: any) => {
    set({ loading: true, error: null });
    try {
      const response = await userManagementApi.getUsers(filters);
      set({ users: response.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching users', loading: false });
    }
  },

  fetchRoles: async (filters?: any) => {
    set({ loading: true, error: null });
    try {
      const response = await userManagementApi.getRoles(filters);
      set({ roles: response.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching roles', loading: false });
    }
  },

  createUser: async (user: Partial<User>) => {
    set({ loading: true, error: null });
    try {
      const newUser = await userManagementApi.createUser(user);
      set(state => ({ 
        users: [...state.users, newUser], 
        loading: false 
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error creating user', loading: false });
    }
  },

  updateUser: async (email: string, user: Partial<User>) => {
    set({ loading: true, error: null });
    try {
      const updatedUser = await userManagementApi.updateUser(email, user);
      set(state => ({
        users: state.users.map(u => u.email === email ? updatedUser : u),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error updating user', loading: false });
    }
  },

  deleteUser: async (email: string) => {
    set({ loading: true, error: null });
    try {
      await userManagementApi.deleteUser(email);
      set(state => ({
        users: state.users.filter(u => u.email !== email),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error deleting user', loading: false });
    }
  },

  enableUser: async (email: string) => {
    set({ loading: true, error: null });
    try {
      await userManagementApi.enableUser(email);
      set(state => ({
        users: state.users.map(u => u.email === email ? { ...u, enabled: true } : u),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error enabling user', loading: false });
    }
  },

  disableUser: async (email: string) => {
    set({ loading: true, error: null });
    try {
      await userManagementApi.disableUser(email);
      set(state => ({
        users: state.users.map(u => u.email === email ? { ...u, enabled: false } : u),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error disabling user', loading: false });
    }
  },

  resetPassword: async (email: string) => {
    set({ loading: true, error: null });
    try {
      await userManagementApi.resetPassword(email);
      set({ loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error resetting password', loading: false });
    }
  },

  // Role assignment actions
  assignRole: async (email: string, role: string) => {
    set({ loading: true, error: null });
    try {
      await userManagementApi.assignRole(email, role);
      // Refresh user data to get updated roles
      const updatedUserResponse = await userManagementApi.getUser(email);
      set(state => ({
        users: state.users.map(u => u.email === email ? updatedUserResponse.data : u),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error assigning role', loading: false });
    }
  },

  removeRole: async (email: string, role: string) => {
    set({ loading: true, error: null });
    try {
      await userManagementApi.removeRole(email, role);
      // Refresh user data to get updated roles
      const updatedUserResponse = await userManagementApi.getUser(email);
      set(state => ({
        users: state.users.map(u => u.email === email ? updatedUserResponse.data : u),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error removing role', loading: false });
    }
  },

  getUserRoles: async (email: string): Promise<string[]> => {
    try {
      const response = await userManagementApi.getUserRoles(email);
      return response.data.map(role => typeof role === 'string' ? role : role.name);
    } catch (error: any) {
      console.error('Error getting user roles:', error);
      return [];
    }
  },

  // Role management actions
  getRoles: async (filters?: any) => {
    set({ loading: true, error: null });
    try {
      const response = await userManagementApi.getRoles(filters);
      set({ roles: response.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error getting roles', loading: false });
    }
  },

  createRole: async (role: Partial<Role>) => {
    set({ loading: true, error: null });
    try {
      const response = await userManagementApi.createRole(role);
      set(state => ({
        roles: [...state.roles, response.data],
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error creating role', loading: false });
    }
  },

  updateRole: async (name: string, updates: Partial<Role>) => {
    set({ loading: true, error: null });
    try {
      const response = await userManagementApi.updateRole(name, updates);
      set(state => ({
        roles: state.roles.map(r => r.name === name ? response.data : r),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error updating role', loading: false });
    }
  },

  deleteRole: async (name: string) => {
    set({ loading: true, error: null });
    try {
      await userManagementApi.deleteRole(name);
      set(state => ({
        roles: state.roles.filter(r => r.name !== name),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error deleting role', loading: false });
    }
  },

  // Utility actions
  clearError: () => set({ error: null }),

  reset: () => set({
    users: [],
    roles: [],
    loading: false,
    error: null
  })
}));
