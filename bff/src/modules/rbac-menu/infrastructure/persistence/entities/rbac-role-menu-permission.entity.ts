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
import { RbacRoleEntity } from './rbac-role.entity';
import { RbacMenuItemEntity } from './rbac-menu-item.entity';

@Entity('rbac_role_menu_permissions')
@Unique('uq_rbac_role_menu_perm', ['roleId', 'menuItemId'])
@Index('idx_rbac_perm_role_view', ['roleId', 'canView'])
export class RbacRoleMenuPermissionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_rbac_perm_role_id')
  @Column({ name: 'role_id', type: 'uuid' })
  roleId: string;

  @ManyToOne(() => RbacRoleEntity, (role) => role.permissions, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'role_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_rbac_role_menu_permissions_rbac_roles_role_id',
  })
  role: RbacRoleEntity;

  @Index('idx_rbac_perm_menu_item_id')
  @Column({ name: 'menu_item_id', type: 'uuid' })
  menuItemId: string;

  @ManyToOne(() => RbacMenuItemEntity, (menuItem) => menuItem.permissions, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({
    name: 'menu_item_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_rbac_role_menu_permissions_rbac_menu_items_menu_item_id',
  })
  menuItem: RbacMenuItemEntity;

  @Column({ name: 'can_view', type: 'boolean', default: false })
  canView: boolean;

  @Column({ name: 'can_create', type: 'boolean', default: false })
  canCreate: boolean;

  @Column({ name: 'can_edit', type: 'boolean', default: false })
  canEdit: boolean;

  @Column({ name: 'can_delete', type: 'boolean', default: false })
  canDelete: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
