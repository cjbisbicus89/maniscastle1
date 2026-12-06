import { ApiResponse, QueryParams } from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

export interface ModuleProfile {
  id?: string;
  name: string;
  description?: string;
  modules: string[];
  isActive?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface CreateModuleProfileRequest {
  name: string;
  description?: string;
  modules: string[];
}

export interface UpdateModuleProfileRequest {
  name?: string;
  description?: string;
  modules?: string[];
  isActive?: boolean;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetchClient<T>(endpoint, options);
  return response.data as T;
}

export const moduleProfileApi = {
  async getModuleProfiles(params?: QueryParams): Promise<ApiResponse<ModuleProfile[]>> {
    const searchParams = new URLSearchParams();
    
    if (params?.search) searchParams.set('search', params.search);
    if (params?.limit) searchParams.set('limit', params.limit.toString());
    if (params?.offset) searchParams.set('offset', params.offset.toString());
    if (params?.field) searchParams.set('field', params.field);
    if (params?.order) searchParams.set('order', params.order);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return request<ApiResponse<ModuleProfile[]>>(`/api/v1/module-profiles${query}`);
  },

  async getModuleProfile(name: string): Promise<ApiResponse<ModuleProfile>> {
    return request<ApiResponse<ModuleProfile>>(`/api/v1/module-profiles/${encodeURIComponent(name)}`);
  },

  async createModuleProfile(profile: CreateModuleProfileRequest): Promise<ApiResponse<ModuleProfile>> {
    return request<ApiResponse<ModuleProfile>>('/api/v1/module-profiles', {
      method: 'POST',
      body: JSON.stringify(profile),
    });
  },

  async updateModuleProfile(name: string, profile: UpdateModuleProfileRequest): Promise<ApiResponse<ModuleProfile>> {
    return request<ApiResponse<ModuleProfile>>(`/api/v1/module-profiles/${encodeURIComponent(name)}`, {
      method: 'PUT',
      body: JSON.stringify(profile),
    });
  },

  async deleteModuleProfile(name: string): Promise<ApiResponse<void>> {
    return request<ApiResponse<void>>(`/api/v1/module-profiles/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
  },

  async assignModulesToProfile(profileName: string, modules: string[]): Promise<ApiResponse<ModuleProfile>> {
    return request<ApiResponse<ModuleProfile>>(`/api/v1/module-profiles/${encodeURIComponent(profileName)}/assign-modules`, {
      method: 'POST',
      body: JSON.stringify({ modules }),
    });
  },
};
