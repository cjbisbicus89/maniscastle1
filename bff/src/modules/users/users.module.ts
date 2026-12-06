import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { SharedModule } from '../shared/shared.module';

// Controllers
import { UsersController } from './users.controller';
import { RolesController } from './roles.controller';
import { PermissionsController } from './permissions.controller';
import { AuditController } from './audit.controller';
import { ErrorsController } from './errors.controller';
import { MenuController } from '../menu/menu.controller';

// Services
import { UserManagementService } from './services/user-management.service';
import { RoleManagementService } from './services/role-management.service';
import { PermissionManagementService } from './services/permission-management.service';
import { AuditService } from './services/audit.service';
import { MenuManagementService } from './services/menu-management.service';
import { ErpNextClientService } from './erpnext/erpnext-client.service';

// Additional Services (Sprint 2-4)
import { RoleProfileService } from './services/role-profile.service';
import { ModuleProfileService } from './services/module-profile.service';
import { UserPermissionService } from './services/user-permissions.service';
import { BulkOperationsService } from './services/bulk-operations.service';
import { ImportExportService } from './services/import-export.service';
import { AdvancedValidationService } from './services/advanced-validation.service';
import { WorkflowAutomationService } from './services/workflow-automation.service';
import { NotificationService } from './services/notification-service.service';
import { AuditTrailService } from './services/audit-trail.service';
import { AccessLogService } from './services/access-log.service';
import { SessionService } from './services/session.service';

// Shared Services
import { CacheService } from './services/cache.service';

// Event Handlers
import { UserEventHandlers } from './handlers/user-event.handlers';

// Critical Services for 100% Completion
import { MailService } from './services/mail.service';

@Module({
  imports: [
    HttpModule,
    ConfigModule,
    SharedModule,
  ],
  controllers: [
    UsersController,
    RolesController,
    PermissionsController,
    AuditController,
    ErrorsController,
    MenuController,
  ],
  providers: [
    // Core Services
    CacheService,
    UserManagementService,
    RoleManagementService,
    PermissionManagementService,
    AuditService,
    MenuManagementService,
    ErpNextClientService,
    
    // Additional Services
    RoleProfileService,
    ModuleProfileService,
    UserPermissionService,
    BulkOperationsService,
    ImportExportService,
    AdvancedValidationService,
    WorkflowAutomationService,
    NotificationService,
    AuditTrailService,
    AccessLogService,
    
    // Session
    SessionService,
    
    // Event Handlers
    UserEventHandlers,
    
    // Critical Services for 100% Completion
    MailService,
  ],
  exports: [
    CacheService,
    UserManagementService,
    RoleManagementService,
    PermissionManagementService,
    AuditService,
    MenuManagementService,
    ErpNextClientService,
  ],
})
export class UsersModule {}
