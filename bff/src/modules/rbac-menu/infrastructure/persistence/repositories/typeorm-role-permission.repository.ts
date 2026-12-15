import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { IRolePermissionRepository } from '../../../domain/repositories/rbac.repositories.interface';
import { PermissionDomain } from '../../../domain/entities/permission.domain';
import { RbacRoleMenuPermissionEntity } from '../entities/rbac-role-menu-permission.entity';

const PERM_SELECT_FIELDS: (keyof RbacRoleMenuPermissionEntity)[] = [
  'id',
  'roleId',
  'menuItemId',
  'canView',
  'canCreate',
  'canEdit',
  'canDelete',
];

@Injectable()
export class TypeOrmRolePermissionRepository implements IRolePermissionRepository {
  constructor(
    @InjectRepository(RbacRoleMenuPermissionEntity)
    private readonly permRepo: Repository<RbacRoleMenuPermissionEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findByRoleId(roleId: string): Promise<PermissionDomain[]> {
    const rows = await this.permRepo.find({
      select: PERM_SELECT_FIELDS,
      where: { roleId },
      take: 1000,
    });
    return rows.map((e) => this.toDomain(e));
  }

  async findByRoleIds(roleIds: string[]): Promise<PermissionDomain[]> {
    if (!roleIds.length) return [];
    const rows = await this.permRepo.find({
      select: PERM_SELECT_FIELDS,
      where: { roleId: In(roleIds) },
      take: 2000,
    });
    return rows.map((e) => this.toDomain(e));
  }

  /**
   * Transacción atómica con rollback automático (🟠_DATABASE.md).
   */
  async upsertMany(roleId: string, permissions: PermissionDomain[]): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(RbacRoleMenuPermissionEntity);
      const existing = await repo.find({
        select: PERM_SELECT_FIELDS,
        where: { roleId },
        take: 1000,
      });
      const existingMap = new Map(existing.map((p) => [p.menuItemId, p]));
      const toSave: RbacRoleMenuPermissionEntity[] = [];

      for (const perm of permissions) {
        const current = existingMap.get(perm.menuItemId);
        if (current) {
          current.canView = perm.canView;
          current.canCreate = perm.canCreate;
          current.canEdit = perm.canEdit;
          current.canDelete = perm.canDelete;
          toSave.push(current);
        } else if (perm.canView) {
          toSave.push(
            repo.create({
              roleId,
              menuItemId: perm.menuItemId,
              canView: perm.canView,
              canCreate: perm.canCreate,
              canEdit: perm.canEdit,
              canDelete: perm.canDelete,
            }),
          );
        }
      }

      if (toSave.length > 0) {
        await repo.save(toSave);
      }
    });
  }

  async grantFullAccess(roleId: string, menuItemId: string): Promise<void> {
    const current = await this.permRepo.findOne({
      select: PERM_SELECT_FIELDS,
      where: { roleId, menuItemId },
    });
    if (current) {
      current.canView = true;
      current.canCreate = true;
      current.canEdit = true;
      current.canDelete = true;
      await this.permRepo.save(current);
      return;
    }
    await this.permRepo.save(
      this.permRepo.create({
        roleId,
        menuItemId,
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
      }),
    );
  }

  private toDomain(entity: RbacRoleMenuPermissionEntity): PermissionDomain {
    return new PermissionDomain(
      entity.roleId,
      entity.menuItemId,
      entity.canView,
      entity.canCreate,
      entity.canEdit,
      entity.canDelete,
      entity.id,
    );
  }
}
