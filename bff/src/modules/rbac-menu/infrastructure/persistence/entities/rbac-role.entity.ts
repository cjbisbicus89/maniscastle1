import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { Length } from 'class-validator';
import { RbacRoleMenuPermissionEntity } from './rbac-role-menu-permission.entity';
import { RbacUserRoleEntity } from './rbac-user-role.entity';

@Entity('rbac_roles')
@Index('idx_rbac_roles_active', ['isActive'])
@Index('idx_rbac_roles_active_not_deleted', ['isActive'], {
  where: '"deleted_at" IS NULL',
})
export class RbacRoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_rbac_roles_code', { unique: true })
  @Column({ name: 'code', type: 'varchar', length: 64, unique: true })
  @Length(2, 64)
  code: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  @Length(2, 120)
  name: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'is_system', type: 'boolean', default: false })
  isSystem: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @OneToMany(() => RbacRoleMenuPermissionEntity, (perm) => perm.role, {
    cascade: true,
  })
  permissions: RbacRoleMenuPermissionEntity[];

  @OneToMany(() => RbacUserRoleEntity, (userRole) => userRole.role, {
    cascade: true,
  })
  userRoles: RbacUserRoleEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date | null;
}
