import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthSecurityService } from './auth-security.service';
import { SessionService } from './session.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { AuthLoginAttemptEntity } from './entities/auth-login-attempt.entity';
import { AuthPasswordResetEntity } from './entities/auth-password-reset.entity';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SharedModule } from '../shared/shared.module';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    HttpModule,
    ConfigModule,
    TypeOrmModule.forFeature([AuthLoginAttemptEntity, AuthPasswordResetEntity]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET') || 'erp-frutos-secos-jwt-secret-2026',
        signOptions: { expiresIn: '2h' },
      }),
    }),
    UsersModule,
    NotificationsModule,
    SharedModule,
    EmailModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthSecurityService, SessionService, JwtStrategy],
  exports: [AuthService, AuthSecurityService, SessionService, JwtStrategy, PassportModule],
})
export class AuthModule {}