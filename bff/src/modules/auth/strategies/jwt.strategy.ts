/**
 * 🔐 JWT STRATEGY - Estrategia de autenticación JWT
 * 
 * Valida tokens JWT y extrae el payload (user, fullName, sid)
 */

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';

export interface JwtPayload {
  user: string;
  fullName: string;
  sid: string;
  iat: number;
  exp: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') || 'erp-frutos-secos-jwt-secret-2026',
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    // Validar que el payload tenga los campos necesarios
    if (!payload.user || !payload.sid) {
      throw new UnauthorizedException('Invalid token payload');
    }

    // Retornar el payload que se asignará a request.user
    return payload;
  }
}
