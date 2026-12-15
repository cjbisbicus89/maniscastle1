import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  MenuPage, 
  MenuReport, 
  ModuleDef,
  HasRole
} from '../../users/interfaces/user-interfaces';
import { ErpNextClientService } from '../../users/erpnext/erpnext-client.service';

/**
 * Menu Management Service - Sprint 1 T1.7
 * Backend Specialist Implementation
 * 
 * Gestión de menú y navegación del sistema
 * Control de acceso a módulos, páginas y reportes por rol
 */
@Injectable()
export class MenuManagementService {
  private readonly logger = new Logger(MenuManagementService.name);
  private readonly erpNextBaseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly erpNextClient: ErpNextClientService
  ) {
    this.erpNextBaseUrl = this.configService.get<string>('ERPNEXT_API_URL') || 'http://erpnext-app:8000';
    this.logger.log(`MenuManagementService initialized with ERPNext URL: ${this.erpNextBaseUrl}`);
  }

  // ============================================================================
  // GESTIÓN DE MÓDULOS
  // ============================================================================

  /**
   * Obtener todos los módulos disponibles
   * Endpoint: GET /api/menu/modules
   */
  async getModules(): Promise<ModuleDef[]> {
    this.logger.log('Getting all available modules');

    try {
      const response = await this.erpNextClient.get('Module Def', {
        fields: ['name', 'module_name', 'app_name', 'custom'],
        order_by: 'module_name asc'
      });

      const modules: ModuleDef[] = response.data.map(this.transformErpNextModuleDef);
      
      this.logger.log(`Retrieved ${modules.length} modules`);
      return modules;
    } catch (error) {
      this.logger.error('Error getting modules:', error);
      throw error;
    }
  }

  /**
   * Obtener módulos bloqueados para un usuario
   * Endpoint: GET /api/menu/users/:email/blocked-modules
   */
  async getUserBlockedModules(email: string): Promise<string[]> {
    this.logger.log(`Getting blocked modules for user: ${email}`);

    try {
      const userResponse = await this.erpNextClient.get('User', email, {
        fields: ['block_modules']
      });

      const blockedModules = userResponse.data.block_modules || [];
      const moduleNames = blockedModules.map((bm: any) => bm.module);
      
      this.logger.log(`User ${email} has ${moduleNames.length} blocked modules`);
      return moduleNames;
    } catch (error) {
      this.logger.error(`Error getting blocked modules for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Bloquear módulo para usuario
   * Endpoint: POST /api/menu/users/:email/block-module
   */
  async blockModuleForUser(email: string, module: string): Promise<void> {
    this.logger.log(`Blocking module ${module} for user ${email}`);

    try {
      // Validar que el módulo exista
      await this.validateModuleExists(module);

      // Obtener usuario actual
      const userResponse = await this.erpNextClient.get('User', email, {
        fields: ['block_modules']
      });

      const user = userResponse.data;
      const blockedModules = user.block_modules || [];

      // Verificar que no esté ya bloqueado
      if (blockedModules.some((bm: any) => bm.module === module)) {
        this.logger.warn(`Module ${module} already blocked for user ${email}`);
        return;
      }

      // Agregar nuevo bloqueo
      blockedModules.push({
        parent: email,
        module: module,
        parenttype: 'User'
      });

      // Actualizar usuario
      await this.erpNextClient.update('User', email, {
        block_modules: blockedModules
      });

      this.logger.log(`Module ${module} blocked successfully for user ${email}`);
    } catch (error) {
      this.logger.error(`Error blocking module ${module} for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Desbloquear módulo para usuario
   * Endpoint: DELETE /api/menu/users/:email/block-module/:module
   */
  async unblockModuleForUser(email: string, module: string): Promise<void> {
    this.logger.log(`Unblocking module ${module} for user ${email}`);

    try {
      // Obtener usuario actual
      const userResponse = await this.erpNextClient.get('User', email, {
        fields: ['block_modules']
      });

      const user = userResponse.data;
      const blockedModules = user.block_modules || [];

      // Filtrar para remover el módulo específico
      const updatedBlockedModules = blockedModules.filter((bm: any) => bm.module !== module);

      // Actualizar usuario
      await this.erpNextClient.update('User', email, {
        block_modules: updatedBlockedModules
      });

      this.logger.log(`Module ${module} unblocked successfully for user ${email}`);
    } catch (error) {
      this.logger.error(`Error unblocking module ${module} for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Establecer lista completa de módulos bloqueados para usuario
   * Endpoint: PUT /api/menu/users/:email/blocked-modules
   */
  async setUserModules(email: string, blockedModules: string[]): Promise<void> {
    this.logger.log(`Setting blocked modules for user ${email}: ${blockedModules.join(', ')}`);

    try {
      // Validar que todos los módulos existan
      for (const module of blockedModules) {
        await this.validateModuleExists(module);
      }

      // Validar que no se bloqueen todos los módulos (VR-004)
      const allModules = await this.getModules();
      if (blockedModules.length === allModules.length) {
        throw new Error('VR-004: No se pueden bloquear todos los módulos');
      }

      // Transformar a formato ERPNext
      const erpNextBlockedModules = blockedModules.map(module => ({
        parent: email,
        module: module,
        parenttype: 'User'
      }));

      // Actualizar usuario
      await this.erpNextClient.update('User', email, {
        block_modules: erpNextBlockedModules
      });

      this.logger.log(`Blocked modules set successfully for user ${email}`);
    } catch (error) {
      this.logger.error(`Error setting blocked modules for ${email}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // GESTIÓN DE PÁGINAS
  // ============================================================================

  /**
   * Obtener todas las páginas del sistema
   * Endpoint: GET /api/menu/pages
   */
  async getPages(): Promise<MenuPage[]> {
    this.logger.log('Getting all system pages');

    try {
      const response = await this.erpNextClient.get('Page', {
        fields: ['name', 'title', 'module', 'standard', 'system_page', 'roles'],
        order_by: 'title asc'
      });

      const pages: MenuPage[] = response.data.map(this.transformErpNextPage);
      
      this.logger.log(`Retrieved ${pages.length} pages`);
      return pages;
    } catch (error) {
      this.logger.error('Error getting pages:', error);
      throw error;
    }
  }

  /**
   * Obtener página específica
   * Endpoint: GET /api/menu/pages/:name
   */
  async getPage(name: string): Promise<MenuPage> {
    this.logger.log(`Getting page: ${name}`);

    try {
      const response = await this.erpNextClient.get('Page', name, {
        fields: ['*']
      });

      const page = this.transformErpNextPage(response.data);
      
      this.logger.log(`Page retrieved: ${name}`);
      return page;
    } catch (error) {
      this.logger.error(`Error getting page ${name}:`, error);
      throw new NotFoundException(`Page ${name} not found`);
    }
  }

  /**
   * Agregar rol a página
   * Endpoint: POST /api/menu/pages/:pageName/roles
   */
  async addRoleToPage(pageName: string, role: string): Promise<void> {
    this.logger.log(`Adding role ${role} to page ${pageName}`);

    try {
      // Validar que la página exista
      const page = await this.getPage(pageName);

      // Validar que el rol exista
      await this.validateRoleExists(role);

      // Verificar que el rol no esté ya asignado
      if (page.roles.some(r => r.role === role)) {
        this.logger.warn(`Role ${role} already assigned to page ${pageName}`);
        return;
      }

      // Agregar rol a la lista
      const updatedRoles = [...page.roles, { role, parent: pageName, parenttype: 'Page' }];

      // Actualizar página
      await this.erpNextClient.update('Page', pageName, {
        roles: updatedRoles
      });

      this.logger.log(`Role ${role} added to page ${pageName} successfully`);
    } catch (error) {
      this.logger.error(`Error adding role ${role} to page ${pageName}:`, error);
      throw error;
    }
  }

  /**
   * Remover rol de página
   * Endpoint: DELETE /api/menu/pages/:pageName/roles/:role
   */
  async removeRoleFromPage(pageName: string, role: string): Promise<void> {
    this.logger.log(`Removing role ${role} from page ${pageName}`);

    try {
      // Obtener página actual
      const page = await this.getPage(pageName);

      // Filtrar para remover el rol específico
      const updatedRoles = page.roles.filter(r => r.role !== role);

      // Actualizar página
      await this.erpNextClient.update('Page', pageName, {
        roles: updatedRoles
      });

      this.logger.log(`Role ${role} removed from page ${pageName} successfully`);
    } catch (error) {
      this.logger.error(`Error removing role ${role} from page ${pageName}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // GESTIÓN DE REPORTES
  // ============================================================================

  /**
   * Obtener todos los reportes del sistema
   * Endpoint: GET /api/menu/reports
   */
  async getReports(): Promise<MenuReport[]> {
    this.logger.log('Getting all system reports');

    try {
      const response = await this.erpNextClient.get('Report', {
        fields: ['name', 'report_name', 'ref_doctype', 'module', 'is_standard', 'report_type', 'disabled', 'roles'],
        order_by: 'report_name asc'
      });

      const reports: MenuReport[] = response.data.map(this.transformErpNextReport);
      
      this.logger.log(`Retrieved ${reports.length} reports`);
      return reports;
    } catch (error) {
      this.logger.error('Error getting reports:', error);
      throw error;
    }
  }

  /**
   * Obtener reporte específico
   * Endpoint: GET /api/menu/reports/:name
   */
  async getReport(name: string): Promise<MenuReport> {
    this.logger.log(`Getting report: ${name}`);

    try {
      const response = await this.erpNextClient.get('Report', name, {
        fields: ['*']
      });

      const report = this.transformErpNextReport(response.data);
      
      this.logger.log(`Report retrieved: ${name}`);
      return report;
    } catch (error) {
      this.logger.error(`Error getting report ${name}:`, error);
      throw new NotFoundException(`Report ${name} not found`);
    }
  }

  /**
   * Agregar rol a reporte
   * Endpoint: POST /api/menu/reports/:reportName/roles
   */
  async addRoleToReport(reportName: string, role: string): Promise<void> {
    this.logger.log(`Adding role ${role} to report ${reportName}`);

    try {
      // Validar que el reporte exista
      const report = await this.getReport(reportName);

      // Validar que el rol exista
      await this.validateRoleExists(role);

      // Verificar que el rol no esté ya asignado
      if (report.roles.some(r => r.role === role)) {
        this.logger.warn(`Role ${role} already assigned to report ${reportName}`);
        return;
      }

      // Agregar rol a la lista
      const updatedRoles = [...report.roles, { role, parent: reportName, parenttype: 'Report' }];

      // Actualizar reporte
      await this.erpNextClient.update('Report', reportName, {
        roles: updatedRoles
      });

      this.logger.log(`Role ${role} added to report ${reportName} successfully`);
    } catch (error) {
      this.logger.error(`Error adding role ${role} to report ${reportName}:`, error);
      throw error;
    }
  }

  /**
   * Remover rol de reporte
   * Endpoint: DELETE /api/menu/reports/:reportName/roles/:role
   */
  async removeRoleFromReport(reportName: string, role: string): Promise<void> {
    this.logger.log(`Removing role ${role} from report ${reportName}`);

    try {
      // Obtener reporte actual
      const report = await this.getReport(reportName);

      // Filtrar para remover el rol específico
      const updatedRoles = report.roles.filter(r => r.role !== role);

      // Actualizar reporte
      await this.erpNextClient.update('Report', reportName, {
        roles: updatedRoles
      });

      this.logger.log(`Role ${role} removed from report ${reportName} successfully`);
    } catch (error) {
      this.logger.error(`Error removing role ${role} from report ${reportName}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // VISTA DE MENÚ EFECTIVO
  // ============================================================================

  /**
   * Obtener menú efectivo para un usuario
   * Endpoint: GET /api/menu/effective/:email
   */
  async getEffectiveMenuForUser(email: string): Promise<{
    modules: string[];
    pages: MenuPage[];
    reports: MenuReport[];
  }> {
    this.logger.log(`Getting effective menu for user: ${email}`);

    try {
      // 1. Obtener módulos disponibles y bloqueados
      const allModules = await this.getModules();
      const blockedModules = await this.getUserBlockedModules(email);
      const availableModules = allModules
        .filter(m => !blockedModules.includes(m.name))
        .map(m => m.name);

      // 2. Obtener roles del usuario
      const userRolesResponse = await this.erpNextClient.get('Has Role', {
        filters: [['parent', '=', email]],
        fields: ['role']
      });
      const userRoles = userRolesResponse.data.map((hr: any) => hr.role);

      // 3. Obtener páginas accesibles por rol
      const allPages = await this.getPages();
      const accessiblePages = allPages.filter(page => {
        // Si no tiene roles, todos pueden acceder
        if (page.roles.length === 0) return true;
        
        // Verificar si el usuario tiene alguno de los roles requeridos
        return page.roles.some(pageRole => userRoles.includes(pageRole.role));
      });

      // 4. Obtener reportes accesibles por rol
      const allReports = await this.getReports();
      const accessibleReports = allReports.filter(report => {
        // Ignorar reportes deshabilitados
        if (report.disabled) return false;
        
        // Si no tiene roles, todos pueden acceder
        if (report.roles.length === 0) return true;
        
        // Verificar si el usuario tiene alguno de los roles requeridos
        return report.roles.some(reportRole => userRoles.includes(reportRole.role));
      });

      const effectiveMenu = {
        modules: availableModules,
        pages: accessiblePages,
        reports: accessibleReports
      };

      this.logger.log(`Effective menu generated for ${email}: ${availableModules.length} modules, ${accessiblePages.length} pages, ${accessibleReports.length} reports`);
      return effectiveMenu;
    } catch (error) {
      this.logger.error(`Error getting effective menu for ${email}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // MÉTODOS PRIVADOS - UTILIDADES
  // ============================================================================

  /**
   * Transformar ModuleDef de ERPNext a nuestra interfaz
   */
  private transformErpNextModuleDef(erpModule: any): ModuleDef {
    return {
      name: erpModule.name,
      module_name: erpModule.module_name,
      app_name: erpModule.app_name,
      custom: erpModule.custom === 1
    };
  }

  /**
   * Transformar Page de ERPNext a nuestra interfaz
   */
  private transformErpNextPage(erpPage: any): MenuPage {
    return {
      name: erpPage.name,
      title: erpPage.title,
      module: erpPage.module,
      standard: erpPage.standard,
      system_page: erpPage.system_page === 1,
      icon: erpPage.icon,
      roles: erpPage.roles || []
    };
  }

  /**
   * Transformar Report de ERPNext a nuestra interfaz
   */
  private transformErpNextReport(erpReport: any): MenuReport {
    return {
      name: erpReport.name,
      report_name: erpReport.report_name,
      ref_doctype: erpReport.ref_doctype,
      module: erpReport.module,
      is_standard: erpReport.is_standard,
      report_type: erpReport.report_type,
      disabled: erpReport.disabled === 1,
      roles: erpReport.roles || []
    };
  }

  /**
   * Validar que un módulo exista
   */
  private async validateModuleExists(module: string): Promise<void> {
    try {
      await this.erpNextClient.get('Module Def', module);
    } catch (error) {
      throw new NotFoundException(`Module ${module} not found`);
    }
  }

  /**
   * Validar que un rol exista
   */
  private async validateRoleExists(role: string): Promise<void> {
    try {
      await this.erpNextClient.get('Role', role);
    } catch (error) {
      throw new NotFoundException(`Role ${role} not found`);
    }
  }
}
