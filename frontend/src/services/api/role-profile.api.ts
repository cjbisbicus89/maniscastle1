import { ApiResponse, QueryParams } from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

export interface RoleProfile {
  id?: string;
  name: string;
  description?: string;
  roles: string[];
  isActive?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface CreateRoleProfileRequest {
  name: string;
  description?: string;
  roles: string[];
}

export interface UpdateRoleProfileRequest {
  name?: string;
  description?: string;
  roles?: string[];
  isActive?: boolean;
}

class RoleProfileApiService {
  private apiVersion = '/api/v1/role-profiles';

  async getRoleProfiles(params?: QueryParams): Promise<ApiResponse<RoleProfile[]>> {
    const searchParams = new URLSearchParams();
    
    if (params?.search) searchParams.set('search', params.search);
    if (params?.limit) searchParams.set('limit', params.limit.toString());
    if (params?.offset) searchParams.set('offset', params.offset.toString());
    if (params?.field) searchParams.set('field', params.field);
    if (params?.order) searchParams.set('order', params.order);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    const url = `${this.apiVersion}${query}`;
    
    return fetchClient<RoleProfile[]>(url);
  }

  async getRoleProfile(name: string): Promise<ApiResponse<RoleProfile>> {
    return fetchClient<RoleProfile>(`${this.apiVersion}/${encodeURIComponent(name)}`);
  }

  async createRoleProfile(data: CreateRoleProfileRequest): Promise<ApiResponse<RoleProfile>> {
    return fetchClient<RoleProfile>(this.apiVersion, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateRoleProfile(name: string, data: UpdateRoleProfileRequest): Promise<ApiResponse<RoleProfile>> {
    return fetchClient<RoleProfile>(`${this.apiVersion}/${encodeURIComponent(name)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteRoleProfile(name: string): Promise<ApiResponse<void>> {
    return fetchClient<void>(`${this.apiVersion}/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
  }

  async assignRolesToProfile(profileName: string, roles: string[]): Promise<ApiResponse<RoleProfile>> {
    return fetchClient<RoleProfile>(`${this.apiVersion}/${encodeURIComponent(profileName)}/assign-roles`, {
      method: 'POST',
      body: JSON.stringify({ roles }),
    });
  }
}

export const roleProfileApi = new RoleProfileApiService();
