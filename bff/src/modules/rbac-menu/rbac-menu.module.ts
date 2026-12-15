import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';

// Infrastructure: Persistence Entities
import { RbacRoleEntity } from './infrastructure/persistence/entities/rbac-role.entity';
import { RbacMenuItemEntity } from './infrastructure/persistence/entities/rbac-menu-item.entity';
import { RbacRoleMenuPermissionEntity } from './infrastructure/persistence/entities/rbac-role-menu-permission.entity';
import { RbacUserRoleEntity } from './infrastructure/persistence/entities/rbac-user-role.entity';

// Infrastructure: Repositories & Adapters
import { TypeOrmRoleRepository } from './infrastructure/persistence/repositories/typeorm-role.repository';
import { TypeOrmMenuItemRepository } from './infrastructure/persistence/repositories/typeorm-menu-item.repository';
import { TypeOrmRolePermissionRepository } from './infrastructure/persistence/repositories/typeorm-role-permission.repository';
import { TypeOrmUserRoleRepository } from './infrastructure/persistence/repositories/typeorm-user-role.repository';
import { ErpNextUserDirectoryAdapter } from './infrastructure/erpnext/erpnext-user-directory.adapter';
import { RbacSeedService } from './infrastructure/seed/rbac-seed.service';

// Domain: Repository Tokens (DIP)
import {
  ROLE_REPOSITORY,
  MENU_ITEM_REPOSITORY,
  ROLE_PERMISSION_REPOSITORY,
  USER_ROLE_REPOSITORY,
  ERP_USER_DIRECTORY,
} from './domain/repositories/rbac.repositories.interface';

// Application: Use Cases (SRP)
import { ManageRolesUseCase } from './application/use-cases/manage-roles.use-case';
import { ManageMenuItemsUseCase } from './application/use-cases/manage-menu-items.use-case';
import { ManageRolePermissionsUseCase } from './application/use-cases/manage-role-permissions.use-case';
import { ManageUserRolesUseCase } from './application/use-cases/manage-user-roles.use-case';
import { GetEffectiveMenuUseCase } from './application/use-cases/get-effective-menu.use-case';

// Presentation: Controller & Guard
import { RbacMenuController } from './presentation/controllers/rbac-menu.controller';
import { RbacPermissionGuard } from './presentation/guards/rbac-permission.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RbacRoleEntity,
      RbacMenuItemEntity,
      RbacRoleMenuPermissionEntity,
      RbacUserRoleEntity,
    ]),
    AuthModule,
    UsersModule,
  ],
  controllers: [RbacMenuController],
  providers: [
    // Dependency Inversion bindings (Interface Token → Concrete Infrastructure)
    { provide: ROLE_REPOSITORY, useClass: TypeOrmRoleRepository },
    { provide: MENU_ITEM_REPOSITORY, useClass: TypeOrmMenuItemRepository },
    { provide: ROLE_PERMISSION_REPOSITORY, useClass: TypeOrmRolePermissionRepository },
    { provide: USER_ROLE_REPOSITORY, useClass: TypeOrmUserRoleRepository },
    { provide: ERP_USER_DIRECTORY, useClass: ErpNextUserDirectoryAdapter },

    // Use Cases
    ManageRolesUseCase,
    ManageMenuItemsUseCase,
    ManageRolePermissionsUseCase,
    ManageUserRolesUseCase,
    GetEffectiveMenuUseCase,

    // Bootstrap Seed
    RbacSeedService,

    // Global RBAC Permission Guard (valida Ver/Crear/Editar/Eliminar contra PostgreSQL)
    { provide: APP_GUARD, useClass: RbacPermissionGuard },
  ],
  exports: [GetEffectiveMenuUseCase, ManageRolesUseCase],
})
export class RbacMenuModule {}
