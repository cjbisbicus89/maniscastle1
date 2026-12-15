import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { RbacMenuModule } from '../rbac-menu/rbac-menu.module';
import { AuthLoginAttemptEntity } from '../auth/entities/auth-login-attempt.entity';
import { NotificationReadEntity } from './entities/notification-read.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([NotificationReadEntity, AuthLoginAttemptEntity]),
    AuthModule,
    UsersModule,
    RbacMenuModule,
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class ErpNotificationsModule {}
