import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = request.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      throw new UnauthorizedException('No token provided');
    }

    const validation = await this.authService.validateSession(token);
    
    if (!validation.valid) {
      throw new UnauthorizedException('Invalid token');
    }

    // Adjuntar usuario al request
    request.user = validation.user;
    return true;
  }
}
