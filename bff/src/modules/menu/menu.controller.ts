import { Controller, Get, Post, Put, Delete, Param, Query, Body, NotFoundException, BadRequestException, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MenuManagementService } from '../users/services/menu-management.service';
import { 
  ModuleDef, 
  MenuPage, 
  MenuReport,
  BlockModule,
  ApiResponse as UserApiResponse
} from '../users/interfaces/user-interfaces';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@ApiTags('menu-management')
@Controller('api/v1/menu')
export class MenuController {
  constructor(private readonly menuManagementService: MenuManagementService) {}

  // ============================================================================
  // MODULES MANAGEMENT
  // ============================================================================

  @Get('modules')
  @ApiOperation({ summary: 'Get all available modules' })
  @ApiResponse({ status: 200, description: 'Modules retrieved successfully' })
  async getModules(): Promise<UserApiResponse<ModuleDef[]>> {
    try {
      const modules = await this.menuManagementService.getModules();
      return {
        success: true,
        data: modules,
        message: 'Modules retrieved successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to retrieve modules',
        message: error.message
      });
    }
  }

  @Get('modules/:userEmail/blocked')
  @ApiOperation({ summary: 'Get blocked modules for user' })
  @ApiResponse({ status: 200, description: 'Blocked modules retrieved successfully' })
  async getUserBlockedModules(@Param('userEmail') userEmail: string): Promise<UserApiResponse<string[]>> {
    try {
      const blockedModules = await this.menuManagementService.getUserBlockedModules(userEmail);
      return {
        success: true,
        data: blockedModules,
        message: 'Blocked modules retrieved successfully'
      };
    } catch (error) {
      throw new NotFoundException({
        success: false,
        error: 'User not found',
        message: error.message
      });
    }
  }

  @Post('modules/:userEmail/block')
  @ApiOperation({ summary: 'Block module for user' })
  @ApiResponse({ status: 200, description: 'Module blocked successfully' })
  async blockModuleForUser(
    @Param('userEmail') userEmail: string,
    @Body() body: { module: string }
  ): Promise<UserApiResponse<void>> {
    try {
      await this.menuManagementService.blockModuleForUser(userEmail, body.module);
      return {
        success: true,
        message: 'Module blocked successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to block module',
        message: error.message
      });
    }
  }

  @Delete('modules/:userEmail/block/:moduleName')
  @ApiOperation({ summary: 'Unblock module for user' })
  @ApiResponse({ status: 200, description: 'Module unblocked successfully' })
  async unblockModuleForUser(
    @Param('userEmail') userEmail: string,
    @Param('moduleName') moduleName: string
  ): Promise<UserApiResponse<void>> {
    try {
      await this.menuManagementService.unblockModuleForUser(userEmail, moduleName);
      return {
        success: true,
        message: 'Module unblocked successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to unblock module',
        message: error.message
      });
    }
  }

  @Put('modules/:userEmail/blocked')
  @ApiOperation({ summary: 'Set user blocked modules' })
  @ApiResponse({ status: 200, description: 'Blocked modules updated successfully' })
  async setUserModules(
    @Param('userEmail') userEmail: string,
    @Body() blockedModules: string[]
  ): Promise<UserApiResponse<void>> {
    try {
      await this.menuManagementService.setUserModules(userEmail, blockedModules);
      return {
        success: true,
        message: 'Blocked modules updated successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to update blocked modules',
        message: error.message
      });
    }
  }

  // ============================================================================
  // PAGES MANAGEMENT
  // ============================================================================

  @Get('pages')
  @ApiOperation({ summary: 'Get all system pages' })
  @ApiResponse({ status: 200, description: 'Pages retrieved successfully' })
  async getPages(): Promise<UserApiResponse<MenuPage[]>> {
    try {
      const pages = await this.menuManagementService.getPages();
      return {
        success: true,
        data: pages,
        message: 'Pages retrieved successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to retrieve pages',
        message: error.message
      });
    }
  }

  @Get('pages/:pageName')
  @ApiOperation({ summary: 'Get specific page' })
  @ApiResponse({ status: 200, description: 'Page retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Page not found' })
  async getPage(@Param('pageName') pageName: string): Promise<UserApiResponse<MenuPage>> {
    try {
      const page = await this.menuManagementService.getPage(pageName);
      return {
        success: true,
        data: page,
        message: 'Page retrieved successfully'
      };
    } catch (error) {
      throw new NotFoundException({
        success: false,
        error: 'Page not found',
        message: error.message
      });
    }
  }

  @Post('pages/:pageName/roles')
  @ApiOperation({ summary: 'Add role to page' })
  @ApiResponse({ status: 200, description: 'Role added to page successfully' })
  async addRoleToPage(
    @Param('pageName') pageName: string,
    @Body() body: { role: string }
  ): Promise<UserApiResponse<void>> {
    try {
      await this.menuManagementService.addRoleToPage(pageName, body.role);
      return {
        success: true,
        message: 'Role added to page successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to add role to page',
        message: error.message
      });
    }
  }

  @Delete('pages/:pageName/roles/:roleName')
  @ApiOperation({ summary: 'Remove role from page' })
  @ApiResponse({ status: 200, description: 'Role removed from page successfully' })
  async removeRoleFromPage(
    @Param('pageName') pageName: string,
    @Param('roleName') roleName: string
  ): Promise<UserApiResponse<void>> {
    try {
      await this.menuManagementService.removeRoleFromPage(pageName, roleName);
      return {
        success: true,
        message: 'Role removed from page successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to remove role from page',
        message: error.message
      });
    }
  }

  // ============================================================================
  // REPORTS MANAGEMENT
  // ============================================================================

  @Get('reports')
  @ApiOperation({ summary: 'Get all system reports' })
  @ApiResponse({ status: 200, description: 'Reports retrieved successfully' })
  async getReports(): Promise<UserApiResponse<MenuReport[]>> {
    try {
      const reports = await this.menuManagementService.getReports();
      return {
        success: true,
        data: reports,
        message: 'Reports retrieved successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to retrieve reports',
        message: error.message
      });
    }
  }

  @Get('reports/:reportName')
  @ApiOperation({ summary: 'Get specific report' })
  @ApiResponse({ status: 200, description: 'Report retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  async getReport(@Param('reportName') reportName: string): Promise<UserApiResponse<MenuReport>> {
    try {
      const report = await this.menuManagementService.getReport(reportName);
      return {
        success: true,
        data: report,
        message: 'Report retrieved successfully'
      };
    } catch (error) {
      throw new NotFoundException({
        success: false,
        error: 'Report not found',
        message: error.message
      });
    }
  }

  @Post('reports/:reportName/roles')
  @ApiOperation({ summary: 'Add role to report' })
  @ApiResponse({ status: 200, description: 'Role added to report successfully' })
  async addRoleToReport(
    @Param('reportName') reportName: string,
    @Body() body: { role: string }
  ): Promise<UserApiResponse<void>> {
    try {
      await this.menuManagementService.addRoleToReport(reportName, body.role);
      return {
        success: true,
        message: 'Role added to report successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to add role to report',
        message: error.message
      });
    }
  }

  @Delete('reports/:reportName/roles/:roleName')
  @ApiOperation({ summary: 'Remove role from report' })
  @ApiResponse({ status: 200, description: 'Role removed from report successfully' })
  async removeRoleFromReport(
    @Param('reportName') reportName: string,
    @Param('roleName') roleName: string
  ): Promise<UserApiResponse<void>> {
    try {
      await this.menuManagementService.removeRoleFromReport(reportName, roleName);
      return {
        success: true,
        message: 'Role removed from report successfully'
      };
    } catch (error) {
      throw new BadRequestException({
        success: false,
        error: 'Failed to remove role from report',
        message: error.message
      });
    }
  }

  // ============================================================================
  // EFFECTIVE MENU FOR USER
  // ============================================================================

  @Get('effective/:userEmail')
  @ApiOperation({ summary: 'Get effective menu for user' })
  @ApiResponse({ status: 200, description: 'Effective menu retrieved successfully' })
  async getEffectiveMenuForUser(@Param('userEmail') userEmail: string): Promise<UserApiResponse<any>> {
    try {
      const effectiveMenu = await this.menuManagementService.getEffectiveMenuForUser(userEmail);
      return {
        success: true,
        data: effectiveMenu,
        message: 'Effective menu retrieved successfully'
      };
    } catch (error) {
      throw new NotFoundException({
        success: false,
        error: 'User not found',
        message: error.message
      });
    }
  }
}
