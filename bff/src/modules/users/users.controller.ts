import { Controller, Get, Post, Put, Delete, Param, Query, Body, NotFoundException, ConflictException, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { UserManagementService } from './services/user-management.service';
import { CreateUserDto, UpdateUserDto, UserFiltersDto } from './dto/user-validation.dto';
import { User } from './interfaces/user-interfaces';
import { createRateLimitGuard } from './guards/rate-limiting-guard-v2';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/users')
export class UsersController {
  constructor(private readonly userManagementService: UserManagementService) {}

  @Post()
  @ApiOperation({ summary: 'Create user' })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @ApiResponse({ status: 409, description: 'User already exists' })
  @ApiBody({ description: 'User data to create', schema: { type: 'object', properties: { email: { type: 'string', format: 'email' }, first_name: { type: 'string' }, last_name: { type: 'string' } }, required: ['email'] } })
  @UseGuards(createRateLimitGuard({ maxRequests: 10, windowMs: 60000 })) // 10 usuarios por minuto
  async createUser(@Body() createUserDto: Partial<User>): Promise<User> {
    return this.userManagementService.createUser(createUserDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get users with filters' })
  @ApiResponse({ status: 200, description: 'Users retrieved successfully' })
  async getUsers(@Query() filters?: UserFiltersDto): Promise<{ data: User[]; total: number }> {
    return this.userManagementService.getUsers(filters);
  }

  @Get('avatar/lookup')
  @ApiOperation({ summary: 'Lookup profile avatar by email (ERPNext / Gravatar / public provider)' })
  async lookupAvatar(
    @Query('email') email: string,
  ): Promise<{ found: boolean; url: string | null; source: string }> {
    return this.userManagementService.lookupAvatarByEmail(email || '');
  }

  @Get('config/role-profiles')
  @ApiOperation({ summary: 'Get available Role Profiles' })
  async getRoleProfiles(): Promise<any[]> {
    return this.userManagementService.getRoleProfiles();
  }

  @Get('config/module-profiles')
  @ApiOperation({ summary: 'Get available Module Profiles' })
  async getModuleProfiles(): Promise<any[]> {
    return this.userManagementService.getModuleProfiles();
  }

  @Get('config/modules')
  @ApiOperation({ summary: 'Get all available modules' })
  async getAllModules(): Promise<any[]> {
    return this.userManagementService.getAllModules();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by email' })
  @ApiResponse({ status: 200, description: 'User retrieved successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getUser(@Param('id') id: string): Promise<User> {
    return this.userManagementService.getUser(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update user' })
  @ApiResponse({ status: 200, description: 'User updated successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async updateUser(@Param('id') id: string, @Body() updateUserDto: Partial<User>): Promise<User> {
    return this.userManagementService.updateUser(id, updateUserDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete user' })
  @ApiResponse({ status: 200, description: 'User deleted successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async deleteUser(@Param('id') id: string): Promise<void> {
    return this.userManagementService.deleteUser(id);
  }

  @Post(':id/enable')
  @ApiOperation({ summary: 'Enable user' })
  @ApiResponse({ status: 200, description: 'User enabled successfully' })
  async enableUser(@Param('id') id: string): Promise<void> {
    return this.userManagementService.enableUser(id);
  }

  @Post(':id/disable')
  @ApiOperation({ summary: 'Disable user' })
  @ApiResponse({ status: 200, description: 'User disabled successfully' })
  async disableUser(@Param('id') id: string): Promise<void> {
    return this.userManagementService.disableUser(id);
  }

  @Post(':id/reset-password')
  @ApiOperation({ summary: 'Reset user password' })
  @ApiResponse({ status: 200, description: 'Password reset initiated' })
  @UseGuards(createRateLimitGuard({ maxRequests: 5, windowMs: 3600000 })) // 5 reseteos por hora
  async resetPassword(@Param('id') id: string): Promise<void> {
    return this.userManagementService.resetPassword(id);
  }

  @Get(':id/roles')
  @ApiOperation({ summary: 'Get user roles' })
  @ApiResponse({ status: 200, description: 'User roles retrieved successfully' })
  async getUserRoles(@Param('id') id: string): Promise<string[]> {
    return this.userManagementService.getUserRoles(id);
  }

  @Post(':id/roles')
  @ApiOperation({ summary: 'Assign role to user' })
  @ApiResponse({ status: 200, description: 'Role assigned successfully' })
  async assignRole(@Param('id') id: string, @Body() body: { role: string }): Promise<void> {
    return this.userManagementService.assignRole(id, body.role);
  }

  @Delete(':id/roles/:role')
  @ApiOperation({ summary: 'Remove role from user' })
  @ApiResponse({ status: 200, description: 'Role removed successfully' })
  async removeRole(@Param('id') id: string, @Param('role') role: string): Promise<void> {
    return this.userManagementService.removeRole(id, role);
  }
}
