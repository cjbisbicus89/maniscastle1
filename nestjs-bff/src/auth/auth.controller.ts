import { Controller, Post, Body, Get, Headers, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService, LoginDto, LoginResponse } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: { email: string; password: string }): Promise<LoginResponse> {
    // Transformar email/password a usr/pwd para ERPNext
    const credentials = {
      usr: loginDto.email,
      pwd: loginDto.password,
    };
    return this.authService.login(credentials);
  }

  @Get('validate')
  async validateSession(@Headers('authorization') authorization: string) {
    const token = authorization?.replace('Bearer ', '');
    if (!token) {
      return {
        valid: false,
        message: 'No token provided',
      };
    }

    const validation = await this.authService.validateSession(token);
    return {
      ...validation,
      message: validation.valid ? 'Token valid' : 'Token invalid',
    };
  }

  @Get('me')
  async getCurrentUser(@Headers('authorization') authorization: string) {
    const token = authorization?.replace('Bearer ', '');
    if (!token) {
      return {
        valid: false,
        message: 'No token provided',
      };
    }

    const validation = await this.authService.validateSession(token);
    if (!validation.valid) {
      return {
        valid: false,
        message: 'Invalid token',
      };
    }

    return {
      valid: true,
      user: validation.user,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout() {
    return {
      success: true,
      message: 'Logout successful',
    };
  }
}
