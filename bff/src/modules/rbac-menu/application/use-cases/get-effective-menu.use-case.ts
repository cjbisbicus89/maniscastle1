import { Inject, Injectable } from '@nestjs/common';
import {
  IRoleRepository,
  IMenuItemRepository,
  IRolePermissionRepository,
  IUserRoleRepository,
  ROLE_REPOSITORY,
  MENU_ITEM_REPOSITORY,
  ROLE_PERMISSION_REPOSITORY,
  USER_ROLE_REPOSITORY,
} from '../../domain/repositories/rbac.repositories.interface';
import { RoleDomain } from '../../domain/entities/role.domain';
import { MenuItemDomain } from '../../domain/entities/menu-item.domain';
import {
  DynamicMenuNode,
  EffectivePermission,
  PermissionDomain,
} from '../../domain/entities/permission.domain';

@Injectable()
export class GetEffectiveMenuUseCase {
  private readonly cache = new Map<string, { value: any; expiresAt: number }>();
  private readonly CACHE_TTL_MS = 20_000; // 20s: acelera todas las rutas y se invalida al instante en mutaciones RBAC

  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roleRepo: IRoleRepository,
    @Inject(MENU_ITEM_REPOSITORY) private readonly menuRepo: IMenuItemRepository,
    @Inject(ROLE_PERMISSION_REPOSITORY) private readonly permRepo: IRolePermissionRepository,
    @Inject(USER_ROLE_REPOSITORY) private readonly userRoleRepo: IUserRoleRepository,
  ) {}

  invalidateCache(userEmail?: string): void {
    if (!userEmail) {
      this.cache.clear();
      return;
    }
    const prefix = `${userEmail.trim().toLowerCase()}::`;
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  async execute(userEmail: string, requestedRoleId?: string) {
    const cleanEmail = (userEmail || 'Administrator').trim();
    const cacheKey = `${cleanEmail.toLowerCase()}::${requestedRoleId || ''}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const isSuperAdmin =
      cleanEmail.toLowerCase() === 'administrator' ||
      cleanEmail.toLowerCase() === 'administrator@frutossecos.local';

    const [allActiveRoles, userRoleRows, activeItems] = await Promise.all([
      this.roleRepo.findActive(),
      this.userRoleRepo.findByEmail(cleanEmail),
      this.menuRepo.findActive(),
    ]);

    const assignedRoles = this.resolveAssignedRoles(
      userRoleRows.map((ur) => ur.role).filter((r): r is RoleDomain => Boolean(r && r.isActive)),
      allActiveRoles,
      isSuperAdmin,
    );

    const isAdmin = isSuperAdmin || assignedRoles.some((r) => r.code === 'ADMIN' || r.isSystem);
    const switchableRoles = isAdmin ? allActiveRoles : assignedRoles;
    const primaryRoleId = userRoleRows.find((ur) => ur.isPrimary)?.roleId;

    const { effectiveRoles, activeRole } = this.resolveActiveSelection(
      assignedRoles,
      switchableRoles,
      requestedRoleId,
      primaryRoleId,
    );

    const perms = await this.permRepo.findByRoleIds(effectiveRoles.map((r) => r.id));
    const permByItem = this.mergePermissionsByItem(perms);
    const menu = this.buildFilteredTree(activeItems, permByItem);

    const result = {
      userEmail: cleanEmail,
      isAdmin,
      activeRole: activeRole ? { id: activeRole.id, code: activeRole.code, name: activeRole.name } : null,
      assignedRoles: assignedRoles.map((r) => ({ id: r.id, code: r.code, name: r.name, description: r.description })),
      switchableRoles: switchableRoles.map((r) => ({ id: r.id, code: r.code, name: r.name, description: r.description })),
      menu,
    };

    this.cache.set(cacheKey, { value: result, expiresAt: Date.now() + this.CACHE_TTL_MS });
    return result;
  }

  private resolveAssignedRoles(
    current: RoleDomain[],
    allActive: RoleDomain[],
    isSuperAdmin: boolean,
  ): RoleDomain[] {
    if (current.length > 0) return current;
    const fallbackCode = isSuperAdmin ? 'ADMIN' : 'CONSULTA';
    const fallback = allActive.find((r) => r.code === fallbackCode) || allActive[0];
    return fallback ? [fallback] : [];
  }

  private resolveActiveSelection(
    assignedRoles: RoleDomain[],
    switchableRoles: RoleDomain[],
    requestedRoleId?: string,
    primaryRoleId?: string,
  ): { effectiveRoles: RoleDomain[]; activeRole: RoleDomain | null } {
    if (requestedRoleId) {
      const target = switchableRoles.find((r) => r.id === requestedRoleId);
      if (target) return { effectiveRoles: [target], activeRole: target };
    }
    const activeRole =
      assignedRoles.find((r) => r.id === primaryRoleId) || assignedRoles[0] || null;
    return { effectiveRoles: assignedRoles, activeRole };
  }

  private mergePermissionsByItem(perms: PermissionDomain[]): Map<string, EffectivePermission> {
    const map = new Map<string, EffectivePermission>();
    for (const p of perms) {
      const prev = map.get(p.menuItemId) || PermissionDomain.empty();
      map.set(p.menuItemId, PermissionDomain.merge(prev, p));
    }
    return map;
  }

  private buildFilteredTree(
    items: MenuItemDomain[],
    permByItem: Map<string, EffectivePermission>,
  ): DynamicMenuNode[] {
    const byParent = new Map<string | null, MenuItemDomain[]>();
    for (const item of items) {
      const list = byParent.get(item.parentId || null) || [];
      list.push(item);
      byParent.set(item.parentId || null, list);
    }

    const walk = (parentId: string | null): DynamicMenuNode[] => {
      const nodes: DynamicMenuNode[] = [];
      for (const item of byParent.get(parentId) || []) {
        const subNodes = walk(item.id);
        const perm = permByItem.get(item.id) || PermissionDomain.empty();
        if (!perm.canView && subNodes.length === 0) continue;
        if (item.url === '#' && subNodes.length === 0) continue;

        nodes.push({
          id: item.id,
          code: item.code,
          parentId: item.parentId,
          title: item.title,
          url: item.url,
          icon: item.icon,
          sortOrder: item.sortOrder,
          isActive: item.isActive,
          shortcut: item.getShortcutArray(),
          permissions: perm,
          items: subNodes,
        });
      }
      return nodes;
    };

    return walk(null);
  }
}
