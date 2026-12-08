import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { RbacRoleEntity } from '../modules/rbac-menu/infrastructure/persistence/entities/rbac-role.entity';
import { RbacMenuItemEntity } from '../modules/rbac-menu/infrastructure/persistence/entities/rbac-menu-item.entity';
import { RbacRoleMenuPermissionEntity } from '../modules/rbac-menu/infrastructure/persistence/entities/rbac-role-menu-permission.entity';
import { RbacUserRoleEntity } from '../modules/rbac-menu/infrastructure/persistence/entities/rbac-user-role.entity';
import { AuthLoginAttemptEntity } from '../modules/auth/entities/auth-login-attempt.entity';
import { AuthPasswordResetEntity } from '../modules/auth/entities/auth-password-reset.entity';
import { CreateRbacDynamicMenuTables1765140000000 } from './migrations/1765140000000-CreateRbacDynamicMenuTables';
import { CreateAuthSecurityTables1765150000000 } from './migrations/1765150000000-CreateAuthSecurityTables';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.PG_HOST || 'localhost',
  port: Number(process.env.PG_PORT || 5432),
  username: process.env.PG_USER || 'erp_bff',
  password: process.env.PG_PASSWORD || 'erp_bff_dev',
  database: process.env.PG_DATABASE || 'erp_bff',
  entities: [
    RbacRoleEntity,
    RbacMenuItemEntity,
    RbacRoleMenuPermissionEntity,
    RbacUserRoleEntity,
    AuthLoginAttemptEntity,
    AuthPasswordResetEntity,
  ],
  migrations: [
    CreateRbacDynamicMenuTables1765140000000,
    CreateAuthSecurityTables1765150000000,
  ],
  synchronize: false,
});
