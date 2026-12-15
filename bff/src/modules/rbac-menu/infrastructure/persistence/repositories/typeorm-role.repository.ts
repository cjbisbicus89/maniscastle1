import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { IRoleRepository } from '../../../domain/repositories/rbac.repositories.interface';
import { RoleDomain } from '../../../domain/entities/role.domain';
import { RbacRoleEntity } from '../entities/rbac-role.entity';
import { RbacRoleMenuPermissionEntity } from '../entities/rbac-role-menu-permission.entity';
import { RbacUserRoleEntity } from '../entities/rbac-user-role.entity';

const ROLE_SELECT_FIELDS: (keyof RbacRoleEntity)[] = [
  'id',
  'code',
  'name',
  'description',
  'isSystem',
  'isActive',
  'createdAt',
  'updatedAt',
];

@Injectable()
export class TypeOrmRoleRepository implements IRoleRepository {
  constructor(
    @InjectRepository(RbacRoleEntity)
    private readonly roleRepo: Repository<RbacRoleEntity>,
    @InjectRepository(RbacRoleMenuPermissionEntity)
    private readonly permRepo: Repository<RbacRoleMenuPermissionEntity>,
    @InjectRepository(RbacUserRoleEntity)
    private readonly userRoleRepo: Repository<RbacUserRoleEntity>,
  ) {}

  async findAllWithStats(): Promise<RoleDomain[]> {
    const [roles, permCounts, userCounts] = await Promise.all([
      this.roleRepo.find({
        select: ROLE_SELECT_FIELDS,
        order: { isSystem: 'DESC', name: 'ASC' },
        take: 200,
      }),
      this.permRepo
        .createQueryBuilder('p')
        .select('p.role_id', 'roleId')
        .addSelect('COUNT(*)', 'count')
        .where('p.can_view = true')
        .groupBy('p.role_id')
        .getRawMany(),
      this.userRoleRepo
        .createQueryBuilder('ur')
        .select('ur.role_id', 'roleId')
        .addSelect('COUNT(*)', 'count')
        .groupBy('ur.role_id')
        .getRawMany(),
    ]);

    const permMap = new Map(permCounts.map((r) => [r.roleId, Number(r.count)]));
    const userMap = new Map(userCounts.map((r) => [r.roleId, Number(r.count)]));

    return roles.map((e) =>
      this.toDomain(e, permMap.get(e.id) || 0, userMap.get(e.id) || 0),
    );
  }

  async findActive(): Promise<RoleDomain[]> {
    const rows = await this.roleRepo.find({
      select: ROLE_SELECT_FIELDS,
      where: { isActive: true },
      order: { isSystem: 'DESC', name: 'ASC' },
      take: 200,
    });
    return rows.map((e) => this.toDomain(e));
  }

  async findById(id: string): Promise<RoleDomain | null> {
    const entity = await this.roleRepo.findOne({
      select: ROLE_SELECT_FIELDS,
      where: { id },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByIds(ids: string[]): Promise<RoleDomain[]> {
    if (!ids.length) return [];
    const rows = await this.roleRepo.find({
      select: ROLE_SELECT_FIELDS,
      where: { id: In(ids) },
      take: 200,
    });
    return rows.map((e) => this.toDomain(e));
  }

  async findByCode(code: string): Promise<RoleDomain | null> {
    const entity = await this.roleRepo.findOne({
      select: ROLE_SELECT_FIELDS,
      where: { code },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async save(role: {
    id?: string;
    code: string;
    name: string;
    description: string | null;
    isSystem: boolean;
    isActive: boolean;
  }): Promise<RoleDomain> {
    const entity = this.roleRepo.create(role);
    const saved = await this.roleRepo.save(entity);
    return this.toDomain(saved);
  }

  async softDelete(id: string): Promise<void> {
    await this.roleRepo.softDelete(id);
  }

  private toDomain(
    entity: RbacRoleEntity,
    visibleMenusCount = 0,
    assignedUsersCount = 0,
  ): RoleDomain {
    return new RoleDomain(
      entity.id,
      entity.code,
      entity.name,
      entity.description,
      entity.isSystem,
      entity.isActive,
      entity.createdAt,
      entity.updatedAt,
      visibleMenusCount,
      assignedUsersCount,
    );
  }
}
