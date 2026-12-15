import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Request,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from '../../../auth/auth.service';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { ManageRolesUseCase } from '../../application/use-cases/manage-roles.use-case';
import { ManageMenuItemsUseCase } from '../../application/use-cases/manage-menu-items.use-case';
import { ManageRolePermissionsUseCase } from '../../application/use-cases/manage-role-permissions.use-case';
import { ManageUserRolesUseCase } from '../../application/use-cases/manage-user-roles.use-case';
import { GetEffectiveMenuUseCase } from '../../application/use-cases/get-effective-menu.use-case';
import {
  CreateRoleDto,
  UpdateRoleDto,
  CreateMenuItemDto,
  UpdateMenuItemDto,
  UpdateRolePermissionsDto,
  AssignUserRolesDto,
} from '../dto/rbac-menu.dto';

/**
 * Presentation Layer (Clean Architecture - 🟡_ARCHITECTURE.md)
 * Sin Layer Jumping: cada endpoint delega estrictamente a su Use Case.
 * Todos los endpoints exigen JWT verificado (@UseGuards(JwtAuthGuard)) + RbacPermissionGuard.
 */
@ApiTags('rbac-menu')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/rbac')
export class RbacMenuController {
  constructor(
    private readonly authService: AuthService,
    private readonly getEffectiveMenu: GetEffectiveMenuUseCase,
    private readonly manageRoles: ManageRolesUseCase,
    private readonly manageMenuItems: ManageMenuItemsUseCase,
    private readonly managePermissions: ManageRolePermissionsUseCase,
    private readonly manageUserRoles: ManageUserRolesUseCase,
  ) {}

  private extractVerifiedUserEmail(req: any): string {
    if (req?.user?.user) {
      return String(req.user.user);
    }
    const authHeader: string | undefined = req?.headers?.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const payload = this.authService.decodeToken(authHeader.slice(7));
      if (payload?.user) return payload.user;
    }
    throw new UnauthorizedException('Token de sesión inválido o ausente.');
  }

  @Get('my-menu')
  @ApiOperation({ summary: 'Obtener árbol de menú dinámico y permisos efectivos del usuario autenticado' })
  async getMyMenu(
    @Request() req: any,
    @Query('roleId') roleId?: string,
  ) {
    const userEmail = this.extractVerifiedUserEmail(req);
    const data = await this.getEffectiveMenu.execute(userEmail, roleId);
    return { success: true, data };
  }

  @Get('roles')
  @ApiOperation({ summary: 'Listar todos los roles dinámicos' })
  async getRoles() {
    const data = await this.manageRoles.listRoles();
    return { success: true, data };
  }

  @Post('roles')
  @ApiOperation({ summary: 'Crear un nuevo rol dinámico' })
  async createRole(@Body() dto: CreateRoleDto) {
    const data = await this.manageRoles.createRole(dto);
    this.getEffectiveMenu.invalidateCache();
    return { success: true, data, message: 'Rol creado correctamente' };
  }

  @Put('roles/:id')
  @ApiOperation({ summary: 'Actualizar un rol existente' })
  async updateRole(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
    const data = await this.manageRoles.updateRole(id, dto);
    this.getEffectiveMenu.invalidateCache();
    return { success: true, data, message: 'Rol actualizado correctamente' };
  }

  @Delete('roles/:id')
  @ApiOperation({ summary: 'Eliminar (soft delete) un rol dinámico' })
  async deleteRole(@Param('id') id: string) {
    const data = await this.manageRoles.deleteRole(id);
    this.getEffectiveMenu.invalidateCache();
    return { success: true, data, message: 'Rol eliminado correctamente' };
  }

  @Get('roles/:roleId/permissions')
  @ApiOperation({ summary: 'Obtener matriz/árbol de permisos para un rol' })
  async getRolePermissions(@Param('roleId') roleId: string) {
    const data = await this.managePermissions.getRolePermissions(roleId);
    return { success: true, data };
  }

  @Put('roles/:roleId/permissions')
  @ApiOperation({ summary: 'Guardar árbol de permisos dinámicos para un rol' })
  async updateRolePermissions(
    @Param('roleId') roleId: string,
    @Body() dto: UpdateRolePermissionsDto,
  ) {
    const data = await this.managePermissions.updateRolePermissions(roleId, dto.permissions);
    this.getEffectiveMenu.invalidateCache();
    return { success: true, data, message: 'Permisos guardados correctamente' };
  }

  @Get('menu-items')
  @ApiOperation({ summary: 'Obtener ítems del menú en formato plano y árbol' })
  async getMenuItems() {
    const data = await this.manageMenuItems.listMenuItems();
    return { success: true, data };
  }

  @Post('menu-items')
  @ApiOperation({ summary: 'Crear nodo en el árbol del menú dinámico' })
  async createMenuItem(@Body() dto: CreateMenuItemDto) {
    const data = await this.manageMenuItems.createMenuItem(dto);
    this.getEffectiveMenu.invalidateCache();
    return { success: true, data, message: 'Ítem de menú creado correctamente' };
  }

  @Put('menu-items/:id')
  @ApiOperation({ summary: 'Actualizar nodo del árbol de menú' })
  async updateMenuItem(@Param('id') id: string, @Body() dto: UpdateMenuItemDto) {
    const data = await this.manageMenuItems.updateMenuItem(id, dto);
    this.getEffectiveMenu.invalidateCache();
    return { success: true, data, message: 'Ítem de menú actualizado correctamente' };
  }

  @Delete('menu-items/:id')
  @ApiOperation({ summary: 'Eliminar (soft delete) nodo del árbol de menú' })
  async deleteMenuItem(@Param('id') id: string) {
    const data = await this.manageMenuItems.deleteMenuItem(id);
    this.getEffectiveMenu.invalidateCache();
    return { success: true, data, message: 'Ítem de menú eliminado correctamente' };
  }

  @Get('user-roles')
  @ApiOperation({ summary: 'Listar usuarios de ERPNext con sus roles asignados' })
  async getUserRoles() {
    const data = await this.manageUserRoles.listUsersWithRoles();
    return { success: true, data };
  }

  @Put('user-roles/:email')
  @ApiOperation({ summary: 'Asignar o cambiar los roles de un usuario' })
  async assignRolesToUser(
    @Param('email') email: string,
    @Body() dto: AssignUserRolesDto,
  ) {
    const decodedEmail = decodeURIComponent(email);
    const data = await this.manageUserRoles.assignRolesToUser(
      decodedEmail,
      dto.roleIds,
      dto.primaryRoleId,
    );
    this.getEffectiveMenu.invalidateCache(decodedEmail);
    return { success: true, data, message: 'Roles del usuario actualizados correctamente' };
  }
}
