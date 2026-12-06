import { Controller, Post, Body, Get, Request, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({ status: 201, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() loginDto: { email: string; password: string }) {
    console.log('Login request received:', JSON.stringify(loginDto, null, 2));
    try {
      const result = await this.authService.login({
        usr: loginDto.email,
        pwd: loginDto.password,
      });
      console.log('Login successful:', JSON.stringify(result, null, 2));
      return result;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  @Get('me')
  @ApiOperation({ summary: 'Get current user' })
  @ApiResponse({ status: 200, description: 'User retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCurrentUser(@Request() req) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      throw new UnauthorizedException('No token provided');
    }

    const payload = this.authService.decodeToken(token);
    if (!payload || !payload.user) {
      throw new UnauthorizedException('Invalid token');
    }

    return this.authService.getCurrentUser(payload);
  }

  @Post('logout')
  @ApiOperation({ summary: 'User logout' })
  @ApiResponse({ status: 201, description: 'Logout successful' })
  async logout(@Request() req) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    let sid = '';

    if (token) {
      const payload = this.authService.decodeToken(token);
      sid = payload?.sid || '';
    }

    return this.authService.logout(sid);
  }
}
