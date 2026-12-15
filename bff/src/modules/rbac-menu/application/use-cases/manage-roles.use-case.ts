import {
  Inject,
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import {
  IRoleRepository,
  IMenuItemRepository,
  IRolePermissionRepository,
  ROLE_REPOSITORY,
  MENU_ITEM_REPOSITORY,
  ROLE_PERMISSION_REPOSITORY,
} from '../../domain/repositories/rbac.repositories.interface';
import { RoleDomain } from '../../domain/entities/role.domain';
import { PermissionDomain } from '../../domain/entities/permission.domain';
import { RoleChangedEvent } from '../../domain/events/rbac.events';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class ManageRolesUseCase {
  private readonly logger = new Logger(ManageRolesUseCase.name);

  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roleRepo: IRoleRepository,
    @Inject(MENU_ITEM_REPOSITORY) private readonly menuRepo: IMenuItemRepository,
    @Inject(ROLE_PERMISSION_REPOSITORY) private readonly permRepo: IRolePermissionRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async listRoles(): Promise<RoleDomain[]> {
    return this.roleRepo.findAllWithStats();
  }

  async createRole(input: {
    code: string;
    name: string;
    description?: string;
    isActive?: boolean;
    cloneFromRoleId?: string;
  }): Promise<RoleDomain> {
    const normalizedCode = RoleDomain.normalizeCode(input.code);
    const existing = await this.roleRepo.findByCode(normalizedCode);
    if (existing) {
      throw new ConflictException(`Ya existe un rol con el código "${normalizedCode}"`);
    }

    const created = await this.roleRepo.save({
      code: normalizedCode,
      name: RoleDomain.validateName(input.name),
      description: input.description?.trim() || null,
      isSystem: false,
      isActive: input.isActive ?? true,
    });

    await this.initializeRolePermissions(created.id, input.cloneFromRoleId);
    this.eventEmitter.emit('rbac.role.changed', new RoleChangedEvent('created', created.id, created.code));
    this.logger.log(`Rol creado: ${created.code} (${created.id})`);
    return created;
  }

  async updateRole(
    id: string,
    input: { code?: string; name?: string; description?: string; isActive?: boolean },
  ): Promise<RoleDomain> {
    const role = await this.roleRepo.findById(id);
    if (!role) throw new NotFoundException('Rol no encontrado');

    try {
      role.updateDetails(input);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    const duplicate = await this.roleRepo.findByCode(role.code);
    if (duplicate && duplicate.id !== id) {
      throw new ConflictException(`Ya existe un rol con el código "${role.code}"`);
    }

    const updated = await this.roleRepo.save(role);
    this.eventEmitter.emit('rbac.role.changed', new RoleChangedEvent('updated', updated.id, updated.code));
    return updated;
  }

  async deleteRole(id: string): Promise<{ deleted: true; id: string }> {
    const role = await this.roleRepo.findById(id);
    if (!role) throw new NotFoundException('Rol no encontrado');

    try {
      role.assertDeletable();
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    await this.roleRepo.softDelete(id);
    this.eventEmitter.emit('rbac.role.changed', new RoleChangedEvent('deleted', id, role.code));
    return { deleted: true, id };
  }

  private async initializeRolePermissions(
    roleId: string,
    cloneFromRoleId?: string,
  ): Promise<void> {
    if (cloneFromRoleId) {
      const sourcePerms = await this.permRepo.findByRoleId(cloneFromRoleId);
      const cloned = sourcePerms.map(
        (p) =>
          new PermissionDomain(roleId, p.menuItemId, p.canView, p.canCreate, p.canEdit, p.canDelete),
      );
      await this.permRepo.upsertMany(roleId, cloned);
      return;
    }

    const baseItems = await this.menuRepo.findByCodes(['dashboard', 'cuenta', 'cuenta.perfil']);
    const defaults = baseItems.map(
      (item) =>
        new PermissionDomain(roleId, item.id, true, false, item.code === 'cuenta.perfil', false),
    );
    await this.permRepo.upsertMany(roleId, defaults);
  }
}
