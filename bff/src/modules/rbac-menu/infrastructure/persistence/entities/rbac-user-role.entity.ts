import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { Length } from 'class-validator';
import { RbacRoleEntity } from './rbac-role.entity';

/**
 * Vincula usuarios de ERPNext con roles dinámicos del BFF.
 * Cumple 🔴_CRITICAL.md y 🟠_DATABASE.md: referencia erpnext_user_email sin FK a ERPNext.
 */
@Entity('rbac_user_roles')
@Unique('uq_rbac_user_role', ['erpnextUserEmail', 'roleId'])
export class RbacUserRoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_rbac_user_roles_erpnext_email')
  @Column({ name: 'erpnext_user_email', type: 'varchar', length: 255 })
  @Length(2, 255)
  erpnextUserEmail: string;

  @Index('idx_rbac_user_roles_role_id')
  @Column({ name: 'role_id', type: 'uuid' })
  roleId: string;

  @ManyToOne(() => RbacRoleEntity, (role) => role.userRoles, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'role_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_rbac_user_roles_rbac_roles_role_id',
  })
  role: RbacRoleEntity;

  @Column({ name: 'is_primary', type: 'boolean', default: false })
  isPrimary: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
