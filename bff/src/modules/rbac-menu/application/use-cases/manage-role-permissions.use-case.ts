import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  IRoleRepository,
  IMenuItemRepository,
  IRolePermissionRepository,
  ROLE_REPOSITORY,
  MENU_ITEM_REPOSITORY,
  ROLE_PERMISSION_REPOSITORY,
} from '../../domain/repositories/rbac.repositories.interface';
import { PermissionDomain } from '../../domain/entities/permission.domain';
import { RolePermissionsUpdatedEvent } from '../../domain/events/rbac.events';

@Injectable()
export class ManageRolePermissionsUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roleRepo: IRoleRepository,
    @Inject(MENU_ITEM_REPOSITORY) private readonly menuRepo: IMenuItemRepository,
    @Inject(ROLE_PERMISSION_REPOSITORY) private readonly permRepo: IRolePermissionRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async getRolePermissions(roleId: string) {
    const role = await this.roleRepo.findById(roleId);
    if (!role) throw new NotFoundException('Rol no encontrado');

    const [menuItems, existingPerms] = await Promise.all([
      this.menuRepo.findAll(),
      this.permRepo.findByRoleId(roleId),
    ]);

    const permMap = new Map(existingPerms.map((p) => [p.menuItemId, p]));

    const permissions = menuItems.map((item) => {
      const p = permMap.get(item.id);
      return {
        menuItemId: item.id,
        code: item.code,
        parentId: item.parentId,
        title: item.title,
        url: item.url,
        icon: item.icon,
        sortOrder: item.sortOrder,
        isActive: item.isActive,
        canView: p?.canView ?? false,
        canCreate: p?.canCreate ?? false,
        canEdit: p?.canEdit ?? false,
        canDelete: p?.canDelete ?? false,
      };
    });

    return { role, permissions };
  }

  async updateRolePermissions(
    roleId: string,
    items: Array<{
      menuItemId: string;
      canView: boolean;
      canCreate: boolean;
      canEdit: boolean;
      canDelete: boolean;
    }>,
  ) {
    const role = await this.roleRepo.findById(roleId);
    if (!role) throw new NotFoundException('Rol no encontrado');

    const normalized = items.map((item) =>
      PermissionDomain.normalize({ roleId, ...item }),
    );
    await this.permRepo.upsertMany(roleId, normalized);
    this.eventEmitter.emit(
      'rbac.permissions.updated',
      new RolePermissionsUpdatedEvent(roleId, normalized.length),
    );

    return this.getRolePermissions(roleId);
  }
}
