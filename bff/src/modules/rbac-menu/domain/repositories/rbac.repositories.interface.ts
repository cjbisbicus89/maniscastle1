import { RoleDomain } from '../entities/role.domain';
import { MenuItemDomain } from '../entities/menu-item.domain';
import { PermissionDomain } from '../entities/permission.domain';

export const ROLE_REPOSITORY = Symbol('ROLE_REPOSITORY');
export const MENU_ITEM_REPOSITORY = Symbol('MENU_ITEM_REPOSITORY');
export const ROLE_PERMISSION_REPOSITORY = Symbol('ROLE_PERMISSION_REPOSITORY');
export const USER_ROLE_REPOSITORY = Symbol('USER_ROLE_REPOSITORY');
export const ERP_USER_DIRECTORY = Symbol('ERP_USER_DIRECTORY');

export interface IRoleRepository {
  findAllWithStats(): Promise<RoleDomain[]>;
  findActive(): Promise<RoleDomain[]>;
  findById(id: string): Promise<RoleDomain | null>;
  findByIds(ids: string[]): Promise<RoleDomain[]>;
  findByCode(code: string): Promise<RoleDomain | null>;
  save(role: {
    id?: string;
    code: string;
    name: string;
    description: string | null;
    isSystem: boolean;
    isActive: boolean;
  }): Promise<RoleDomain>;
  softDelete(id: string): Promise<void>;
}

export interface IMenuItemRepository {
  findAll(): Promise<MenuItemDomain[]>;
  findActive(): Promise<MenuItemDomain[]>;
  findById(id: string): Promise<MenuItemDomain | null>;
  findByCode(code: string): Promise<MenuItemDomain | null>;
  findByCodes(codes: string[]): Promise<MenuItemDomain[]>;
  save(item: {
    id?: string;
    code: string;
    parentId: string | null;
    title: string;
    url: string;
    icon: string;
    sortOrder: number;
    isActive: boolean;
    shortcut: string | null;
  }): Promise<MenuItemDomain>;
  softDelete(id: string): Promise<void>;
}

export interface IRolePermissionRepository {
  findByRoleId(roleId: string): Promise<PermissionDomain[]>;
  findByRoleIds(roleIds: string[]): Promise<PermissionDomain[]>;
  upsertMany(roleId: string, permissions: PermissionDomain[]): Promise<void>;
  grantFullAccess(roleId: string, menuItemId: string): Promise<void>;
}

export interface UserRoleAssignment {
  id: string;
  erpnextUserEmail: string;
  roleId: string;
  isPrimary: boolean;
  role?: RoleDomain;
}

export interface IUserRoleRepository {
  findAll(): Promise<UserRoleAssignment[]>;
  findByEmail(email: string): Promise<UserRoleAssignment[]>;
  replaceUserRoles(email: string, roleIds: string[], primaryRoleId: string): Promise<void>;
}

export interface ErpUserSummary {
  email: string;
  fullName: string;
  enabled: boolean;
}

export interface IErpUserDirectory {
  listUsers(): Promise<ErpUserSummary[]>;
}
