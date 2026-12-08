import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  IUserRoleRepository,
  UserRoleAssignment,
} from '../../../domain/repositories/rbac.repositories.interface';
import { RoleDomain } from '../../../domain/entities/role.domain';
import { RbacUserRoleEntity } from '../entities/rbac-user-role.entity';

@Injectable()
export class TypeOrmUserRoleRepository implements IUserRoleRepository {
  constructor(
    @InjectRepository(RbacUserRoleEntity)
    private readonly userRoleRepo: Repository<RbacUserRoleEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(): Promise<UserRoleAssignment[]> {
    const rows = await this.userRoleRepo.find({
      relations: ['role'],
      order: { erpnextUserEmail: 'ASC' },
      take: 1000,
    });
    return rows.map((e) => this.toAssignment(e));
  }

  async findByEmail(email: string): Promise<UserRoleAssignment[]> {
    const rows = await this.userRoleRepo.find({
      where: { erpnextUserEmail: email },
      relations: ['role'],
      take: 50,
    });
    return rows.map((e) => this.toAssignment(e));
  }

  /**
   * Transacción atómica con rollback automático (🟠_DATABASE.md).
   */
  async replaceUserRoles(
    email: string,
    roleIds: string[],
    primaryRoleId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(RbacUserRoleEntity);
      await repo.delete({ erpnextUserEmail: email });
      const records = roleIds.map((roleId) =>
        repo.create({
          erpnextUserEmail: email,
          roleId,
          isPrimary: roleId === primaryRoleId,
        }),
      );
      await repo.save(records);
    });
  }

  private toAssignment(entity: RbacUserRoleEntity): UserRoleAssignment {
    return {
      id: entity.id,
      erpnextUserEmail: entity.erpnextUserEmail,
      roleId: entity.roleId,
      isPrimary: entity.isPrimary,
      role: entity.role
        ? new RoleDomain(
            entity.role.id,
            entity.role.code,
            entity.role.name,
            entity.role.description,
            entity.role.isSystem,
            entity.role.isActive,
            entity.role.createdAt,
            entity.role.updatedAt,
          )
        : undefined,
    };
  }
}
