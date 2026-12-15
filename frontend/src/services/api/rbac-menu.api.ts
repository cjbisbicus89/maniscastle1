import { apiClient } from '@/lib/api/client';

export interface EffectivePermission {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface DynamicMenuNode {
  id: string;
  code: string;
  parentId: string | null;
  title: string;
  url: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  shortcut?: string[];
  permissions: EffectivePermission;
  items: DynamicMenuNode[];
}

export interface RbacRoleItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  visibleMenusCount?: number;
  assignedUsersCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface RbacMenuFlatItem {
  id: string;
  code: string;
  parentId: string | null;
  title: string;
  url: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  shortcut: string | null;
}

export interface RolePermissionMatrixRow {
  menuItemId: string;
  code: string;
  parentId: string | null;
  title: string;
  url: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface MyMenuResponse {
  userEmail: string;
  isAdmin: boolean;
  activeRole: { id: string; code: string; name: string } | null;
  assignedRoles: Array<{ id: string; code: string; name: string; description?: string | null }>;
  switchableRoles: Array<{ id: string; code: string; name: string; description?: string | null }>;
  menu: DynamicMenuNode[];
}

export interface ErpUserRoleRow {
  email: string;
  fullName: string;
  enabled: boolean;
  roles: Array<{ id: string; code: string; name: string; isPrimary: boolean }>;
}

const BASE = '/api/v1/rbac';

export const rbacMenuApi = {
  async getMyMenu(params?: { roleId?: string | null }): Promise<MyMenuResponse> {
    const query = new URLSearchParams();
    if (params?.roleId) query.set('roleId', params.roleId);
    const qs = query.toString();
    const res = await apiClient.get<{ success: boolean; data: MyMenuResponse }>(
      `${BASE}/my-menu${qs ? `?${qs}` : ''}`
    );
    return res.data.data;
  },

  async getRoles(): Promise<RbacRoleItem[]> {
    const res = await apiClient.get<{ success: boolean; data: RbacRoleItem[] }>(`${BASE}/roles`);
    return res.data.data;
  },

  async createRole(payload: {
    code: string;
    name: string;
    description?: string;
    isActive?: boolean;
    cloneFromRoleId?: string;
  }): Promise<RbacRoleItem> {
    const res = await apiClient.post<{ success: boolean; data: RbacRoleItem }>(`${BASE}/roles`, payload);
    return res.data.data;
  },

  async updateRole(
    id: string,
    payload: { code?: string; name?: string; description?: string; isActive?: boolean }
  ): Promise<RbacRoleItem> {
    const res = await apiClient.put<{ success: boolean; data: RbacRoleItem }>(
      `${BASE}/roles/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteRole(id: string): Promise<void> {
    await apiClient.delete(`${BASE}/roles/${id}`);
  },

  async getRolePermissions(
    roleId: string
  ): Promise<{ role: RbacRoleItem; permissions: RolePermissionMatrixRow[] }> {
    const res = await apiClient.get<{
      success: boolean;
      data: { role: RbacRoleItem; permissions: RolePermissionMatrixRow[] };
    }>(`${BASE}/roles/${roleId}/permissions`);
    return res.data.data;
  },

  async updateRolePermissions(
    roleId: string,
    permissions: Array<{
      menuItemId: string;
      canView: boolean;
      canCreate: boolean;
      canEdit: boolean;
      canDelete: boolean;
    }>
  ) {
    const res = await apiClient.put<{
      success: boolean;
      data: { role: RbacRoleItem; permissions: RolePermissionMatrixRow[] };
    }>(`${BASE}/roles/${roleId}/permissions`, { permissions });
    return res.data.data;
  },

  async getMenuItems(): Promise<{ flat: RbacMenuFlatItem[]; tree: DynamicMenuNode[] }> {
    const res = await apiClient.get<{
      success: boolean;
      data: { flat: RbacMenuFlatItem[]; tree: DynamicMenuNode[] };
    }>(`${BASE}/menu-items`);
    return res.data.data;
  },

  async createMenuItem(payload: {
    code: string;
    parentId?: string | null;
    title: string;
    url: string;
    icon?: string;
    sortOrder?: number;
    isActive?: boolean;
    shortcut?: string | null;
  }): Promise<RbacMenuFlatItem> {
    const res = await apiClient.post<{ success: boolean; data: RbacMenuFlatItem }>(
      `${BASE}/menu-items`,
      payload
    );
    return res.data.data;
  },

  async updateMenuItem(
    id: string,
    payload: Partial<{
      code: string;
      parentId: string | null;
      title: string;
      url: string;
      icon: string;
      sortOrder: number;
      isActive: boolean;
      shortcut: string | null;
    }>
  ): Promise<RbacMenuFlatItem> {
    const res = await apiClient.put<{ success: boolean; data: RbacMenuFlatItem }>(
      `${BASE}/menu-items/${id}`,
      payload
    );
    return res.data.data;
  },

  async deleteMenuItem(id: string): Promise<void> {
    await apiClient.delete(`${BASE}/menu-items/${id}`);
  },

  async getUserRoles(): Promise<{ users: ErpUserRoleRow[]; roles: RbacRoleItem[] }> {
    const res = await apiClient.get<{
      success: boolean;
      data: { users: ErpUserRoleRow[]; roles: RbacRoleItem[] };
    }>(`${BASE}/user-roles`);
    return res.data.data;
  },

  async assignUserRoles(
    email: string,
    payload: { roleIds: string[]; primaryRoleId?: string }
  ) {
    const res = await apiClient.put(
      `${BASE}/user-roles/${encodeURIComponent(email)}`,
      payload
    );
    return res.data;
  },
};
