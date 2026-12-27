import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { AuthModule } from "./modules/auth/auth.module";
import { UsersModule } from "./modules/users/users.module";
import { HealthModule } from "./modules/health/health.module";
import { ResourceModule } from "./modules/resource/resource.module";
import { ProductionModule } from "./modules/production/production.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { VentasModule } from "./modules/ventas/ventas.module";
import { PurchasesModule } from "./modules/purchases/purchases.module";
import { EmailModule } from "./modules/email/email.module";
import { RbacMenuModule } from "./modules/rbac-menu/rbac-menu.module";
import { ErpNotificationsModule } from "./modules/notifications/erp-notifications.module";
import { RbacRoleEntity } from "./modules/rbac-menu/infrastructure/persistence/entities/rbac-role.entity";
import { RbacMenuItemEntity } from "./modules/rbac-menu/infrastructure/persistence/entities/rbac-menu-item.entity";
import { RbacRoleMenuPermissionEntity } from "./modules/rbac-menu/infrastructure/persistence/entities/rbac-role-menu-permission.entity";
import { RbacUserRoleEntity } from "./modules/rbac-menu/infrastructure/persistence/entities/rbac-user-role.entity";
import { AuthLoginAttemptEntity } from "./modules/auth/entities/auth-login-attempt.entity";
import { AuthPasswordResetEntity } from "./modules/auth/entities/auth-password-reset.entity";
import { NotificationReadEntity } from "./modules/notifications/entities/notification-read.entity";
import { AuditRecordEntity } from "./modules/users/entities/audit-record.entity";
import { SystemAuditEventEntity } from "./modules/users/entities/system-audit-event.entity";
import { EmailConfigEntity } from "./modules/email/entities/email-config.entity";
import { EmailLogEntity } from "./modules/email/entities/email-log.entity";
import { DeliveryRouteEntity } from "./modules/inventory/entities/delivery-route.entity";
import { DispatchAssignmentEntity } from "./modules/inventory/entities/dispatch-assignment.entity";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    EventEmitterModule.forRoot(),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('PG_HOST') || 'postgres',
        port: Number(config.get<string>('PG_PORT') || 5432),
        username: config.get<string>('PG_USER') || 'erp_bff',
        password: config.get<string>('PG_PASSWORD') || 'erp_bff_dev',
        database: config.get<string>('PG_DATABASE') || 'erp_bff',
        entities: [
          RbacRoleEntity,
          RbacMenuItemEntity,
          RbacRoleMenuPermissionEntity,
          RbacUserRoleEntity,
          AuthLoginAttemptEntity,
          AuthPasswordResetEntity,
          NotificationReadEntity,
          AuditRecordEntity,
          SystemAuditEventEntity,
          EmailConfigEntity,
          EmailLogEntity,
          DeliveryRouteEntity,
          DispatchAssignmentEntity,
        ],
        synchronize: true,
        retryAttempts: 10,
        retryDelay: 3000,
      }),
    }),
    HttpModule,
    AuthModule,
    UsersModule,
    HealthModule,
    ResourceModule,
    ProductionModule,
    InventoryModule,
    VentasModule,
    PurchasesModule,
    EmailModule,
    RbacMenuModule,
    ErpNotificationsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}