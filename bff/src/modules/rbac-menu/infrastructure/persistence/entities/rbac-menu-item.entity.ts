import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
  Check,
} from 'typeorm';
import { Length, Min } from 'class-validator';
import { RbacRoleMenuPermissionEntity } from './rbac-role-menu-permission.entity';

@Entity('rbac_menu_items')
@Check('chk_rbac_menu_items_sort_order', '"sort_order" >= 0')
@Index('idx_rbac_menu_items_parent_order', ['parentId', 'sortOrder'])
@Index('idx_rbac_menu_items_active', ['isActive'])
@Index('idx_rbac_menu_items_active_not_deleted', ['parentId', 'sortOrder'], {
  where: '"deleted_at" IS NULL',
})
export class RbacMenuItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_rbac_menu_items_code', { unique: true })
  @Column({ name: 'code', type: 'varchar', length: 100, unique: true })
  @Length(2, 100)
  code: string;

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId: string | null;

  @ManyToOne(() => RbacMenuItemEntity, (item) => item.children, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'parent_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_rbac_menu_items_rbac_menu_items_parent_id',
  })
  parent: RbacMenuItemEntity | null;

  @OneToMany(() => RbacMenuItemEntity, (item) => item.parent)
  children: RbacMenuItemEntity[];

  @Column({ name: 'title', type: 'varchar', length: 140 })
  @Length(2, 140)
  title: string;

  @Column({ name: 'url', type: 'varchar', length: 255, default: '#' })
  @Length(1, 255)
  url: string;

  @Column({ name: 'icon', type: 'varchar', length: 64, default: 'page' })
  icon: string;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  @Min(0)
  sortOrder: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'shortcut', type: 'varchar', length: 32, nullable: true })
  shortcut: string | null;

  @OneToMany(() => RbacRoleMenuPermissionEntity, (perm) => perm.menuItem, {
    cascade: true,
  })
  permissions: RbacRoleMenuPermissionEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date | null;
}
