import { 
  ModuleDef,
  MenuPage,
  MenuReport,
  EffectiveMenuForUser,
  ApiResponse
} from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

// Menu Management API - Conexión real con BFF
export const menuManagementApi = {
  // Módulos
  async getModules(): Promise<ApiResponse<ModuleDef[]>> {
    return fetchClient<ModuleDef[]>('/api/v1/menu/modules');
  },

  async getUserBlockedModules(userEmail: string): Promise<ApiResponse<string[]>> {
    return fetchClient<string[]>(`/api/v1/menu/modules/${userEmail}/blocked`);
  },

  async blockModuleForUser(userEmail: string, module: string): Promise<void> {
    await fetchClient(`/api/v1/menu/modules/${userEmail}/block`, {
      method: 'POST',
      body: JSON.stringify({ module }),
    });
  },

  async unblockModuleForUser(userEmail: string, moduleName: string): Promise<void> {
    await fetchClient(`/api/v1/menu/modules/${userEmail}/block/${moduleName}`, {
      method: 'DELETE',
    });
  },

  async setUserModules(userEmail: string, blockedModules: string[]): Promise<void> {
    await fetchClient(`/api/v1/menu/modules/${userEmail}/blocked`, {
      method: 'PUT',
      body: JSON.stringify(blockedModules),
    });
  },

  // Páginas
  async getPages(): Promise<ApiResponse<MenuPage[]>> {
    return fetchClient<MenuPage[]>('/api/v1/menu/pages');
  },

  async getPage(name: string): Promise<ApiResponse<MenuPage>> {
    return fetchClient<MenuPage>(`/api/v1/menu/pages/${name}`);
  },

  // Página específica de Permission Manager
  async getPermissionManagerPage(): Promise<ApiResponse<MenuPage>> {
    return fetchClient<MenuPage>('/api/v1/menu/pages/permission-manager');
  },

  async addRoleToPage(pageName: string, role: string): Promise<void> {
    await fetchClient(`/api/v1/menu/pages/${pageName}/roles`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  async removeRoleFromPage(pageName: string, role: string): Promise<void> {
    await fetchClient(`/api/v1/menu/pages/${pageName}/roles/${role}`, {
      method: 'DELETE',
    });
  },

  // Reportes
  async getReports(): Promise<ApiResponse<MenuReport[]>> {
    return fetchClient<MenuReport[]>('/api/v1/menu/reports');
  },

  async getReport(name: string): Promise<ApiResponse<MenuReport>> {
    return fetchClient<MenuReport>(`/api/v1/menu/reports/${name}`);
  },

  async addRoleToReport(reportName: string, role: string): Promise<void> {
    await fetchClient(`/api/v1/menu/reports/${reportName}/roles`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  async removeRoleFromReport(reportName: string, role: string): Promise<void> {
    await fetchClient(`/api/v1/menu/reports/${reportName}/roles/${role}`, {
      method: 'DELETE',
    });
  },

  // Vista previa de menú efectivo
  async getEffectiveMenuForUser(userEmail: string): Promise<ApiResponse<EffectiveMenuForUser>> {
    return fetchClient<EffectiveMenuForUser>(`/api/v1/menu/effective/${userEmail}`);
  }
};
