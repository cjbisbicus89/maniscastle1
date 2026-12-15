import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  ModuleDef,
  MenuPage,
  MenuReport,
  EffectiveMenuForUser
} from '../interfaces/user-interfaces';
import { EventBusService } from '../../events/event-bus.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';

/**
 * Menu Management Service - Sprint 1 T1.6
 * Backend Specialist Implementation
 * 
 * Gestión de menú y acceso a módulos/páginas/reportes
 * Integración con ERPNext para Module Def, Page, Report
 */
@Injectable()
export class MenuManagementService {
  private readonly logger = new Logger(MenuManagementService.name);
  private readonly erpNextBaseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly eventBus: EventBusService,
    private readonly erpNextClient: ErpNextClientService
  ) {
    this.erpNextBaseUrl = this.configService.get<string>('ERPNEXT_API_URL') || 'http://erpnext-app:8000';
    this.logger.log(`MenuManagementService initialized with ERPNext URL: ${this.erpNextBaseUrl}`);
  }

  /**
   * Obtener todos los módulos disponibles
   * Endpoint: GET /api/menu/modules
   */
  async getModules(): Promise<ModuleDef[]> {
    this.logger.log('Getting all modules');

    try {
      const response = await this.erpNextClient.get('Module Def', {
        fields: ['*']
      });

      const modules: ModuleDef[] = response.data.map(this.transformErpNextModule);
      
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
      const response = await this.erpNextClient.get('User', email);
      const user = response.data;
      
      // Extraer block_modules del usuario
      const blockedModules = user.block_modules || [];
      const moduleNames = blockedModules.map((bm: any) => bm.module);
      
      this.logger.log(`User ${email} has ${moduleNames.length} blocked modules`);
      return moduleNames;
    } catch (error) {
      this.logger.error(`Error getting blocked modules for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Bloquear un módulo para un usuario
   * Endpoint: POST /api/menu/users/:email/block-module
   */
  async blockModuleForUser(email: string, module: string): Promise<void> {
    this.logger.log(`Blocking module '${module}' for user: ${email}`);

    try {
      const response = await this.erpNextClient.get('User', email);
      const user = response.data;
      
      // Agregar a block_modules si no existe
      const blockModules = user.block_modules || [];
      if (!blockModules.find((bm: any) => bm.module === module)) {
        blockModules.push({
          module: module,
          parent: email,
          parenttype: 'User'
        });
        
        await this.erpNextClient.update('User', email, {
          block_modules: blockModules
        });
        
        this.logger.log(`Module '${module}' blocked for user ${email}`);
      }
    } catch (error) {
      this.logger.error(`Error blocking module '${module}' for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Desbloquear un módulo para un usuario
   * Endpoint: DELETE /api/menu/users/:email/block-module/:module
   */
  async unblockModuleForUser(email: string, module: string): Promise<void> {
    this.logger.log(`Unblocking module '${module}' for user: ${email}`);

    try {
      const response = await this.erpNextClient.get('User', email);
      const user = response.data;
      
      // Eliminar de block_modules
      const blockModules = user.block_modules || [];
      const filteredModules = blockModules.filter((bm: any) => bm.module !== module);
      
      await this.erpNextClient.update('User', email, {
        block_modules: filteredModules
      });
      
      this.logger.log(`Module '${module}' unblocked for user ${email}`);
    } catch (error) {
      this.logger.error(`Error unblocking module '${module}' for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Establecer todos los módulos bloqueados para un usuario
   * Endpoint: PUT /api/menu/users/:email/blocked-modules
   */
  async setUserModules(email: string, blockedModules: string[]): Promise<void> {
    this.logger.log(`Setting blocked modules for user ${email}: ${blockedModules.join(', ')}`);

    try {
      const moduleObjects = blockedModules.map(module => ({
        module: module,
        parent: email,
        parenttype: 'User'
      }));
      
      await this.erpNextClient.update('User', email, {
        block_modules: moduleObjects
      });
      
      this.logger.log(`Blocked modules updated for user ${email}`);
    } catch (error) {
      this.logger.error(`Error setting blocked modules for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Obtener todas las páginas disponibles
   * Endpoint: GET /api/menu/pages
   */
  async getPages(): Promise<MenuPage[]> {
    this.logger.log('Getting all pages');

    try {
      const response = await this.erpNextClient.get('Page', {
        fields: ['*']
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
   * Obtener página específica por nombre
   * Endpoint: GET /api/menu/pages/:name
   */
  async getPage(name: string): Promise<MenuPage> {
    this.logger.log(`Getting page: ${name}`);

    try {
      const response = await this.erpNextClient.get('Page', name);
      const page = this.transformErpNextPage(response.data);
      
      this.logger.log(`Page retrieved: ${name}`);
      return page;
    } catch (error) {
      this.logger.error(`Error getting page ${name}:`, error);
      throw new NotFoundException(`Page ${name} not found`);
    }
  }

  /**
   * Agregar rol a una página
   * Endpoint: POST /api/menu/pages/:pageName/roles
   */
  async addRoleToPage(pageName: string, role: string): Promise<void> {
    this.logger.log(`Adding role '${role}' to page: ${pageName}`);

    try {
      const response = await this.erpNextClient.get('Page', pageName);
      const page = response.data;
      
      // Agregar a has_role si no existe
      const hasRoles = page.has_role || [];
      if (!hasRoles.includes(role)) {
        hasRoles.push(role);
        
        await this.erpNextClient.update('Page', pageName, {
          has_role: hasRoles
        });
        
        this.logger.log(`Role '${role}' added to page ${pageName}`);
      }
    } catch (error) {
      this.logger.error(`Error adding role '${role}' to page ${pageName}:`, error);
      throw error;
    }
  }

  /**
   * Eliminar rol de una página
   * Endpoint: DELETE /api/menu/pages/:pageName/roles/:role
   */
  async removeRoleFromPage(pageName: string, role: string): Promise<void> {
    this.logger.log(`Removing role '${role}' from page: ${pageName}`);

    try {
      const response = await this.erpNextClient.get('Page', pageName);
      const page = response.data;
      
      // Eliminar de has_role
      const hasRoles = (page.has_role || []).filter((r: string) => r !== role);
      
      await this.erpNextClient.update('Page', pageName, {
        has_role: hasRoles
      });
      
      this.logger.log(`Role '${role}' removed from page ${pageName}`);
    } catch (error) {
      this.logger.error(`Error removing role '${role}' from page ${pageName}:`, error);
      throw error;
    }
  }

  /**
   * Obtener todos los reportes disponibles
   * Endpoint: GET /api/menu/reports
   */
  async getReports(): Promise<MenuReport[]> {
    this.logger.log('Getting all reports');

    try {
      const response = await this.erpNextClient.get('Report', {
        fields: ['*']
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
   * Obtener reporte específico por nombre
   * Endpoint: GET /api/menu/reports/:name
   */
  async getReport(name: string): Promise<MenuReport> {
    this.logger.log(`Getting report: ${name}`);

    try {
      const response = await this.erpNextClient.get('Report', name);
      const report = this.transformErpNextReport(response.data);
      
      this.logger.log(`Report retrieved: ${name}`);
      return report;
    } catch (error) {
      this.logger.error(`Error getting report ${name}:`, error);
      throw new NotFoundException(`Report ${name} not found`);
    }
  }

  /**
   * Agregar rol a un reporte
   * Endpoint: POST /api/menu/reports/:reportName/roles
   */
  async addRoleToReport(reportName: string, role: string): Promise<void> {
    this.logger.log(`Adding role '${role}' to report: ${reportName}`);

    try {
      const response = await this.erpNextClient.get('Report', reportName);
      const report = response.data;
      
      // Agregar a has_role si no existe
      const hasRoles = report.has_role || [];
      if (!hasRoles.includes(role)) {
        hasRoles.push(role);
        
        await this.erpNextClient.update('Report', reportName, {
          has_role: hasRoles
        });
        
        this.logger.log(`Role '${role}' added to report ${reportName}`);
      }
    } catch (error) {
      this.logger.error(`Error adding role '${role}' to report ${reportName}:`, error);
      throw error;
    }
  }

  /**
   * Eliminar rol de un reporte
   * Endpoint: DELETE /api/menu/reports/:reportName/roles/:role
   */
  async removeRoleFromReport(reportName: string, role: string): Promise<void> {
    this.logger.log(`Removing role '${role}' from report: ${reportName}`);

    try {
      const response = await this.erpNextClient.get('Report', reportName);
      const report = response.data;
      
      // Eliminar de has_role
      const hasRoles = (report.has_role || []).filter((r: string) => r !== role);
      
      await this.erpNextClient.update('Report', reportName, {
        has_role: hasRoles
      });
      
      this.logger.log(`Role '${role}' removed from report ${reportName}`);
    } catch (error) {
      this.logger.error(`Error removing role '${role}' from report ${reportName}:`, error);
      throw error;
    }
  }

  /**
   * Obtener menú efectivo para un usuario
   * Endpoint: GET /api/menu/users/:email/effective-menu
   */
  async getEffectiveMenuForUser(email: string): Promise<EffectiveMenuForUser> {
    this.logger.log(`Getting effective menu for user: ${email}`);

    try {
      // Obtener todos los datos
      const [allModules, userBlockedModules, allPages, allReports] = await Promise.all([
        this.getModules(),
        this.getUserBlockedModules(email),
        this.getPages(),
        this.getReports()
      ]);

      // Filtrar módulos no bloqueados
      const accessibleModules = allModules.filter(
        module => !userBlockedModules.includes(module.module_name)
      );

      // TODO: Filtrar páginas y reportes según roles del usuario
      // Por ahora retornamos todos (se puede mejorar con consulta de roles)
      
      const effectiveMenu: EffectiveMenuForUser = {
        user_email: email,
        modules: accessibleModules,
        pages: allPages,
        reports: allReports,
        blocked_modules: userBlockedModules,
        last_updated: new Date().toISOString()
      };
      
      this.logger.log(`Effective menu generated for user ${email}`);
      return effectiveMenu;
    } catch (error) {
      this.logger.error(`Error getting effective menu for ${email}:`, error);
      throw error;
    }
  }

  // Private helper methods
  private transformErpNextModule(data: any): ModuleDef {
    return {
      name: data.name,
      module_name: data.module_name || data.name,
      app_name: data.app_name || '',
      category: data.category || '',
      color: data.color || '',
      icon: data.icon || '',
      description: data.description || '',
      style: data.style || '',
      label: data.label || data.name,
      restricted: data.restricted || false,
      standard: data.standard || false,
      custom: data.custom || false,
      hidden: data.hidden || false,
      show_in_menu: data.show_in_menu !== false,
      onboarding: data.onboarding || false,
      // Metadata
      creation: data.creation,
      modified: data.modified,
      owner: data.owner,
      modified_by: data.modified_by,
      docstatus: data.docstatus
    };
  }

  private transformErpNextPage(data: any): MenuPage {
    return {
      name: data.name,
      title: data.title || data.name,
      page_name: data.page_name || data.name,
      standard: data.standard || data.standard === 'Yes',
      content: data.content || '',
      roles: data.roles || [],
      module: data.module || '',
      style: data.style || '',
      public: data.public || false,
      show_in_menu: data.show_in_menu !== false,
      system_page: data.system_page || false,
      has_role: data.has_role || [],
      // Metadata
      creation: data.creation,
      modified: data.modified,
      owner: data.owner,
      modified_by: data.modified_by,
      docstatus: data.docstatus
    };
  }

  private transformErpNextReport(data: any): MenuReport {
    return {
      name: data.name,
      report_name: data.report_name || data.name,
      ref_doctype: data.ref_doctype || '',
      is_standard: data.is_standard || data.is_standard === 'Yes',
      report_type: data.report_type || '',
      disabled: data.disabled || false,
      prepared_report: data.prepared_report || false,
      roles: data.roles || [],
      has_role: data.has_role || [],
      module: data.module || '',
      // Metadata
      creation: data.creation,
      modified: data.modified,
      owner: data.owner,
      modified_by: data.modified_by,
      docstatus: data.docstatus
    };
  }
}
