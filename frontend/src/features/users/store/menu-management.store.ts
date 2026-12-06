import { create } from 'zustand';
import { menuManagementApi } from '@/services/api/menu-management.api';

interface MenuManagementState {
  // State
  modules: any[];
  pages: any[];
  reports: any[];
  selectedUserBlockedModules: string[];
  effectiveMenu: {
    modules: any[];
    pages: any[];
    reports: any[];
  } | null;
  loading: boolean;
  error: string | null;

  // Actions
  fetchModules: () => Promise<void>;
  fetchPages: () => Promise<void>;
  fetchReports: () => Promise<void>;
  loadUserModuleAccess: (email: string) => Promise<void>;
  setUserModules: (email: string, blocked: string[]) => Promise<void>;
  getEffectiveMenu: (email: string) => Promise<void>;
  getPermissionManagerPage: () => Promise<void>;
  blockModuleForUser: (email: string, module: string) => Promise<void>;
  unblockModuleForUser: (email: string, module: string) => Promise<void>;
  addRoleToPage: (pageName: string, role: string) => Promise<void>;
  removeRoleFromPage: (pageName: string, role: string) => Promise<void>;
  addRoleToReport: (reportName: string, role: string) => Promise<void>;
  removeRoleFromReport: (reportName: string, role: string) => Promise<void>;

  // Utility
  clearError: () => void;
  reset: () => void;
}

export const useMenuManagementStore = create<MenuManagementState>((set, get) => ({
  // Initial state
  modules: [],
  pages: [],
  reports: [],
  selectedUserBlockedModules: [],
  effectiveMenu: null,
  loading: false,
  error: null,

  // Module actions
  fetchModules: async () => {
    set({ loading: true, error: null });
    try {
      const modulesResponse = await menuManagementApi.getModules();
      set({ modules: modulesResponse.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching modules', loading: false });
    }
  },

  fetchPages: async () => {
    set({ loading: true, error: null });
    try {
      const pagesResponse = await menuManagementApi.getPages();
      set({ pages: pagesResponse.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching pages', loading: false });
    }
  },

  fetchReports: async () => {
    set({ loading: true, error: null });
    try {
      const reportsResponse = await menuManagementApi.getReports();
      set({ reports: reportsResponse.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error fetching reports', loading: false });
    }
  },

  // User module access actions
  loadUserModuleAccess: async (email: string) => {
    set({ loading: true, error: null });
    try {
      const blockedModulesResponse = await menuManagementApi.getUserBlockedModules(email);
      set({ selectedUserBlockedModules: blockedModulesResponse.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error loading user module access', loading: false });
    }
  },

  setUserModules: async (email: string, blocked: string[]) => {
    set({ loading: true, error: null });
    try {
      await menuManagementApi.setUserModules(email, blocked);
      set({ selectedUserBlockedModules: blocked, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error setting user modules', loading: false });
    }
  },

  getEffectiveMenu: async (email: string) => {
    set({ loading: true, error: null });
    try {
      const effectiveMenuResponse = await menuManagementApi.getEffectiveMenuForUser(email);
      const effectiveMenuData = effectiveMenuResponse.data;
      set({
        effectiveMenu: {
          modules: effectiveMenuData.modules || [],
          pages: effectiveMenuData.pages || [],
          reports: effectiveMenuData.reports || [],
        },
        loading: false
      });
    } catch (error: any) {
      set({ error: error.message || 'Error getting effective menu', loading: false });
    }
  },

  blockModuleForUser: async (email: string, module: string) => {
    set({ loading: true, error: null });
    try {
      const blockModuleResponse = await menuManagementApi.blockModuleForUser(email, module);
      await menuManagementApi.blockModuleForUser(email, module);
      set(state => ({
        selectedUserBlockedModules: [...state.selectedUserBlockedModules, module],
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error blocking module', loading: false });
    }
  },

  unblockModuleForUser: async (email: string, module: string) => {
    set({ loading: true, error: null });
    try {
      await menuManagementApi.unblockModuleForUser(email, module);
      set(state => ({
        selectedUserBlockedModules: state.selectedUserBlockedModules.filter(m => m !== module),
        loading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Error unblocking module', loading: false });
    }
  },

  // Permission Manager Page específico
  getPermissionManagerPage: async () => {
    set({ loading: true, error: null });
    try {
      const permissionManagerResponse = await menuManagementApi.getPermissionManagerPage();
      // Opcional: Guardar la página de permission manager en el estado si se necesita
      set({ loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error getting permission manager page', loading: false });
    }
  },

  // Page role management
  addRoleToPage: async (pageName: string, role: string) => {
    set({ loading: true, error: null });
    try {
      await menuManagementApi.addRoleToPage(pageName, role);
      // Refresh pages to get updated roles
      const pagesResponse = await menuManagementApi.getPages();
      set({ pages: pagesResponse.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error adding role to page', loading: false });
    }
  },

  removeRoleFromPage: async (pageName: string, role: string) => {
    set({ loading: true, error: null });
    try {
      await menuManagementApi.removeRoleFromPage(pageName, role);
      // Refresh pages to get updated roles
      const pagesResponse = await menuManagementApi.getPages();
      set({ pages: pagesResponse.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error removing role from page', loading: false });
    }
  },

  // Report role management
  addRoleToReport: async (reportName: string, role: string) => {
    set({ loading: true, error: null });
    try {
      await menuManagementApi.addRoleToReport(reportName, role);
      // Refresh reports to get updated roles
      const reportsResponse = await menuManagementApi.getReports();
      set({ reports: reportsResponse.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error adding role to report', loading: false });
    }
  },

  removeRoleFromReport: async (reportName: string, role: string) => {
    set({ loading: true, error: null });
    try {
      await menuManagementApi.removeRoleFromReport(reportName, role);
      // Refresh reports to get updated roles
      const reportsResponse = await menuManagementApi.getReports();
      set({ reports: reportsResponse.data, loading: false });
    } catch (error: any) {
      set({ error: error.message || 'Error removing role from report', loading: false });
    }
  },

  // Utility actions
  clearError: () => set({ error: null }),

  reset: () => set({
    modules: [],
    pages: [],
    reports: [],
    selectedUserBlockedModules: [],
    effectiveMenu: null,
    loading: false,
    error: null
  })
}));
