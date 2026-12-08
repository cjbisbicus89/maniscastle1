import { Controller, Get, Post, Delete, Query, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PermissionManagementService } from './services/permission-management.service';
import { UserPermission } from './interfaces/user-interfaces';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('permissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/permissions')
export class PermissionsController {
  constructor(private readonly permissionService: PermissionManagementService) {}

  @Get('check')
  @ApiOperation({ summary: 'Check user permission' })
  @ApiResponse({ status: 200, description: 'Permission check result' })
  async checkPermission(
    @Query('user') user: string,
    @Query('doctype') doctype: string,
    @Query('permission') permission: string
  ): Promise<{ hasPermission: boolean }> {
    const hasPermission = await this.permissionService.hasPermission(user, doctype, permission);
    return { hasPermission };
  }

  @Get('user/:id')
  @ApiOperation({ summary: 'Get user permissions' })
  @ApiResponse({ status: 200, description: 'User permissions retrieved successfully' })
  async getUserPermissions(@Param('id') id: string): Promise<UserPermission[]> {
    return this.permissionService.getUserPermissions(id);
  }

  @Post('grant')
  @ApiOperation({ summary: 'Grant user permission' })
  @ApiResponse({ status: 201, description: 'Permission granted successfully' })
  async grantUserPermission(@Body() permissionData: Partial<UserPermission>): Promise<void> {
    await this.permissionService.grantUserPermission(permissionData);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Revoke user permission' })
  @ApiResponse({ status: 200, description: 'Permission revoked successfully' })
  async revokeUserPermission(@Param('id') id: string): Promise<void> {
    return this.permissionService.revokeUserPermission(id);
  }

  @Get('matrix')
  @ApiOperation({ summary: 'Get permission matrix' })
  @ApiResponse({ status: 200, description: 'Permission matrix retrieved successfully' })
  async getPermissionMatrix(): Promise<any> {
    return this.permissionService.getPermissionMatrix();
  }
}
