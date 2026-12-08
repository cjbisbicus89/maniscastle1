import { Controller, Get, Post, Put, Delete, Param, Query, Body, NotFoundException, ConflictException, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RoleManagementService } from './services/role-management.service';
import { Role, RoleFilters } from './interfaces/user-interfaces';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('roles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/roles')
export class RolesController {
  constructor(private readonly roleManagementService: RoleManagementService) {}

  @Get()
  @ApiOperation({ summary: 'Get roles with filters' })
  @ApiResponse({ status: 200, description: 'Roles retrieved successfully' })
  async getRoles(@Query() filters?: RoleFilters): Promise<{ data: Role[]; total: number }> {
    return this.roleManagementService.getRoles(filters);
  }

  @Post()
  @ApiOperation({ summary: 'Create role' })
  @ApiResponse({ status: 201, description: 'Role created successfully' })
  @ApiResponse({ status: 409, description: 'Role already exists' })
  async createRole(@Body() roleData: Partial<Role>): Promise<Role> {
    return this.roleManagementService.createRole(roleData);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get role by name' })
  @ApiResponse({ status: 200, description: 'Role retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Role not found' })
  async getRole(@Param('id') id: string): Promise<Role> {
    return this.roleManagementService.getRole(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update role' })
  @ApiResponse({ status: 200, description: 'Role updated successfully' })
  @ApiResponse({ status: 404, description: 'Role not found' })
  async updateRole(@Param('id') id: string, @Body() roleData: Partial<Role>): Promise<Role> {
    return this.roleManagementService.updateRole(id, roleData);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete role' })
  @ApiResponse({ status: 200, description: 'Role deleted successfully' })
  @ApiResponse({ status: 404, description: 'Role not found' })
  async deleteRole(@Param('id') id: string): Promise<void> {
    return this.roleManagementService.deleteRole(id);
  }

  @Post(':id/clone')
  @ApiOperation({ summary: 'Clone role' })
  @ApiResponse({ status: 201, description: 'Role cloned successfully' })
  async cloneRole(@Param('id') id: string, @Body() body: { targetName: string }): Promise<Role> {
    return this.roleManagementService.cloneRole(id, body.targetName);
  }

  @Get(':id/permissions')
  @ApiOperation({ summary: 'Get role permissions' })
  @ApiResponse({ status: 200, description: 'Role permissions retrieved successfully' })
  async getRolePermissions(@Param('id') id: string): Promise<any[]> {
    return this.roleManagementService.getRolePermissions(id);
  }

  @Put(':id/permissions')
  @ApiOperation({ summary: 'Update role permissions' })
  @ApiResponse({ status: 200, description: 'Role permissions updated successfully' })
  async updateRolePermissions(@Param('id') id: string, @Body() body: { permissions: any[] }): Promise<void> {
    return this.roleManagementService.updateRolePermissions(id, body.permissions);
  }
}
