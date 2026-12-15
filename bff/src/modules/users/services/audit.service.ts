import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  ActivityLog, 
  DocShare, 
  ActivityFilters, 
  AccessFilters, 
  ShareFilters 
} from '../interfaces/user-interfaces';
import { AccessLog } from '../interfaces/access-log.interface';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
/**
 * Audit Service - Sprint 1 T1.5
 * Backend Specialist Implementation
 * 
 * Gestión de auditoría y logs del sistema
 * Integración con ERPNext para Activity Log, Access Log y DocShare
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  private readonly erpNextBaseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly erpNextClient: ErpNextClientService,
  ) {
    this.erpNextBaseUrl = this.configService.get<string>('ERPNEXT_API_URL') || 'http://erpnext-app:8000';
    this.logger.log(`AuditService initialized with ERPNext URL: ${this.erpNextBaseUrl}`);
  }

  /**
   * Obtener logs de actividad con filtros
   * Endpoint: GET /api/audit/activity
   */
  async getActivityLogs(filters?: ActivityFilters): Promise<{ data: ActivityLog[]; total: number }> {
    this.logger.log(`Getting activity logs with filters: ${JSON.stringify(filters)}`);

    try {
      // Construir filtros para ERPNext API
      const erpFilters = this.buildActivityFilters(filters);
      
      // Llamar a ERPNext API (paginación real con limit_start)
      const limit = Math.max(1, Math.min(200, Number(filters?.limit) || 50));
      const offset = Math.max(0, Number(filters?.offset) || 0);
      const [response, countResponse] = await Promise.all([
        this.erpNextClient.get('Activity Log', {
          filters: erpFilters,
          fields: ['*'],
          limit_page_length: limit,
          limit_start: offset,
          order_by: 'creation desc',
        }),
        this.erpNextClient.count('Activity Log', erpFilters),
      ]);

      const rawList = Array.isArray(response?.data) ? response.data : [];
      const logs: ActivityLog[] = rawList.map((row: any) => this.transformErpNextActivityLog(row));
      
      this.logger.log(`Retrieved ${logs.length} activity logs`);
      
      return {
        data: logs,
        total: countResponse > 0 ? countResponse : logs.length,
      };
    } catch (error) {
      this.logger.error('Error getting activity logs:', error);
      throw error;
    }
  }

  /**
   * Obtener logs de acceso con filtros
   * Endpoint: GET /api/audit/access
   */
  async getAccessLogs(filters?: AccessFilters): Promise<{ data: AccessLog[]; total: number }> {
    this.logger.log(`Getting access logs with filters: ${JSON.stringify(filters)}`);

    try {
      // Construir filtros para ERPNext API
      const erpFilters = this.buildAccessFilters(filters);
      
      // Llamar a ERPNext API (paginación real con limit_start)
      const limit = Math.max(1, Math.min(200, Number(filters?.limit) || 50));
      const offset = Math.max(0, Number(filters?.offset) || 0);
      const [response, countResponse] = await Promise.all([
        this.erpNextClient.get('Access Log', {
          filters: erpFilters,
          fields: ['*'],
          limit_page_length: limit,
          limit_start: offset,
          order_by: 'creation desc',
        }),
        this.erpNextClient.count('Access Log', erpFilters),
      ]);

      const rawList = Array.isArray(response?.data) ? response.data : [];
      const logs: AccessLog[] = rawList.map((row: any) => this.transformErpNextAccessLog(row));
      
      this.logger.log(`Retrieved ${logs.length} access logs`);
      
      return {
        data: logs,
        total: countResponse > 0 ? countResponse : logs.length,
      };
    } catch (error) {
      this.logger.error('Error getting access logs:', error);
      throw error;
    }
  }

  /**
   * Obtener documentos compartidos con filtros
   * Endpoint: GET /api/audit/shared-documents
   */
  async getSharedDocuments(filters?: ShareFilters): Promise<{ data: DocShare[]; total: number }> {
    this.logger.log(`Getting shared documents with filters: ${JSON.stringify(filters)}`);

    try {
      // Construir filtros para ERPNext API
      const erpFilters = this.buildShareFilters(filters);
      
      // Llamar a ERPNext API (paginación real con limit_start)
      const limit = Math.max(1, Math.min(200, Number(filters?.limit) || 50));
      const offset = Math.max(0, Number(filters?.offset) || 0);
      const [response, countResponse] = await Promise.all([
        this.erpNextClient.get('DocShare', {
          filters: erpFilters,
          fields: ['*'],
          limit_page_length: limit,
          limit_start: offset,
          order_by: 'creation desc',
        }),
        this.erpNextClient.count('DocShare', erpFilters),
      ]);

      const rawList = Array.isArray(response?.data) ? response.data : [];
      const documents: DocShare[] = rawList.map((row: any) => this.transformErpNextDocShare(row));
      
      this.logger.log(`Retrieved ${documents.length} shared documents`);
      
      return {
        data: documents,
        total: countResponse > 0 ? countResponse : documents.length,
      };
    } catch (error) {
      this.logger.error('Error getting shared documents:', error);
      throw error;
    }
  }

  /**
   * Compartir documento con usuario
   * Endpoint: POST /api/audit/share-document
   */
  async shareDocument(share: Partial<DocShare>): Promise<DocShare> {
    this.logger.log(`Sharing document: ${share.share_doctype}/${share.share_name} with ${share.user}`);

    try {
      // Validaciones
      await this.validateDocumentShare(share);

      // Transformar a formato ERPNext
      const erpNextData = this.transformToErpNextDocShare(share);

      // Crear en ERPNext
      const response = await this.erpNextClient.insert('DocShare', erpNextData);
      const newShare = this.transformErpNextDocShare(response.data);

      this.logger.log(`Document shared successfully: ${share.share_doctype}/${share.share_name}`);
      return newShare;
    } catch (error) {
      this.logger.error('Error sharing document:', error);
      throw error;
    }
  }

  /**
   * Revocar compartición de documento
   * Endpoint: DELETE /api/audit/share-document/:name
   */
  async revokeShare(name: string): Promise<void> {
    this.logger.log(`Revoking document share: ${name}`);

    try {
      // Eliminar en ERPNext
      await this.erpNextClient.delete('DocShare', name);

      this.logger.log(`Document share revoked successfully: ${name}`);
    } catch (error) {
      this.logger.error(`Error revoking document share ${name}:`, error);
      throw error;
    }
  }

  /**
   * Obtener estadísticas de auditoría
   * Endpoint: GET /api/audit/statistics
   */
  async getAuditStatistics(dateFrom?: string, dateTo?: string): Promise<{
    total_activities: number;
    total_accesses: number;
    total_shares: number;
    top_users: Array<{ user: string; activities: number }>;
    top_doctypes: Array<{ doctype: string; activities: number }>;
    recent_activities: ActivityLog[];
  }> {
    this.logger.log(`Getting audit statistics from ${dateFrom} to ${dateTo}`);

    try {
      const dateFilters: any[] = [];
      if (dateFrom) dateFilters.push(['creation', '>=', dateFrom]);
      if (dateTo) dateFilters.push(['creation', '<=', dateTo]);

      // Contar actividades
      const activityCount = await this.erpNextClient.count('Activity Log', {
        filters: dateFilters
      });

      // Contar accesos
      const accessCount = await this.erpNextClient.count('Access Log', {
        filters: dateFilters
      });

      // Contar shares
      const shareCount = await this.erpNextClient.count('DocShare', {
        filters: dateFilters
      });

      // Top usuarios por actividad
      const topUsersResponse = await this.erpNextClient.call('frappe.db.sql', {
        sql: `
          SELECT user, COUNT(*) as activities 
          FROM \`tabActivity Log\` 
          WHERE user IS NOT NULL 
          ${dateFrom ? `AND creation >= '${dateFrom}'` : ''}
          ${dateTo ? `AND creation <= '${dateTo}'` : ''}
          GROUP BY user 
          ORDER BY activities DESC 
          LIMIT 10
        `
      });

      // Top doctypes por actividad
      const topDoctypesResponse = await this.erpNextClient.call('frappe.db.sql', {
        sql: `
          SELECT reference_doctype as doctype, COUNT(*) as activities 
          FROM \`tabActivity Log\` 
          WHERE reference_doctype IS NOT NULL 
          ${dateFrom ? `AND creation >= '${dateFrom}'` : ''}
          ${dateTo ? `AND creation <= '${dateTo}'` : ''}
          GROUP BY reference_doctype 
          ORDER BY activities DESC 
          LIMIT 10
        `
      });

      // Actividades recientes
      const recentResponse = await this.erpNextClient.get('Activity Log', {
        filters: dateFilters,
        fields: ['*'],
        limit_page_length: 5,
        order_by: 'creation desc'
      });

      const statistics = {
        total_activities: activityCount,
        total_accesses: accessCount,
        total_shares: shareCount,
        top_users: topUsersResponse.data || [],
        top_doctypes: topDoctypesResponse.data || [],
        recent_activities: (Array.isArray(recentResponse?.data) ? recentResponse.data : []).map((row: any) =>
          this.transformErpNextActivityLog(row),
        )
      };

      this.logger.log('Audit statistics retrieved successfully');
      return statistics;
    } catch (error) {
      this.logger.error('Error getting audit statistics:', error);
      throw error;
    }
  }

  /**
   * Exportar logs a CSV
   * Endpoint: GET /api/audit/export/:type
   */
  async exportLogs(type: 'activity' | 'access' | 'shares', filters?: any): Promise<string> {
    this.logger.log(`Exporting ${type} logs with filters: ${JSON.stringify(filters)}`);

    try {
      let data: any[];
      let headers: string[];

      switch (type) {
        case 'activity':
          const activityResult = await this.getActivityLogs(filters);
          data = activityResult.data;
          headers = ['User', 'Operation', 'Subject', 'Status', 'DocType', 'Document', 'Timestamp'];
          break;
        case 'access':
          const accessResult = await this.getAccessLogs(filters);
          data = accessResult.data;
          headers = ['User', 'Export Type', 'DocType', 'Report', 'Page', 'Method', 'Timestamp'];
          break;
        case 'shares':
          const shareResult = await this.getSharedDocuments(filters);
          data = shareResult.data;
          headers = ['User', 'Document Type', 'Document', 'Read', 'Write', 'Share', 'Submit', 'Notify', 'Everyone'];
          break;
        default:
          throw new NotFoundException('Invalid export type');
      }

      // Convertir a CSV
      const csv = this.convertToCSV(data, headers);
      
      this.logger.log(`${type} logs exported successfully`);
      return csv;
    } catch (error) {
      this.logger.error(`Error exporting ${type} logs:`, error);
      throw error;
    }
  }

  // ============================================================================
  // MÉTODOS PRIVADOS - UTILIDADES
  // ============================================================================

  /**
   * Construir filtros para Activity Log
   */
  private buildActivityFilters(filters?: ActivityFilters): any[] {
    const erpFilters: any[] = [];

    if (filters?.user) {
      erpFilters.push(['user', '=', filters.user]);
    }

    if (filters?.operation) {
      erpFilters.push(['operation', '=', filters.operation]);
    }

    if (filters?.status) {
      erpFilters.push(['status', '=', filters.status]);
    }

    if (filters?.doctype) {
      erpFilters.push(['reference_doctype', '=', filters.doctype]);
    }

    if (filters?.date_from) {
      erpFilters.push(['creation', '>=', filters.date_from]);
    }

    if (filters?.date_to) {
      erpFilters.push(['creation', '<=', filters.date_to]);
    }

    return erpFilters;
  }

  /**
   * Construir filtros para Access Log
   */
  private buildAccessFilters(filters?: AccessFilters): any[] {
    const erpFilters: any[] = [];

    if (filters?.user) {
      erpFilters.push(['user', '=', filters.user]);
    }

    if (filters?.export_type) {
      erpFilters.push(['export_type', '=', filters.export_type]);
    }

    if (filters?.doctype) {
      erpFilters.push(['reference_doctype', '=', filters.doctype]);
    }

    if (filters?.report) {
      erpFilters.push(['report_name', '=', filters.report]);
    }

    if (filters?.page) {
      erpFilters.push(['page', '=', filters.page]);
    }

    if (filters?.date_from) {
      erpFilters.push(['creation', '>=', filters.date_from]);
    }

    if (filters?.date_to) {
      erpFilters.push(['creation', '<=', filters.date_to]);
    }

    return erpFilters;
  }

  /**
   * Construir filtros para DocShare
   */
  private buildShareFilters(filters?: ShareFilters): any[] {
    const erpFilters: any[] = [];

    if (filters?.user) {
      erpFilters.push(['user', '=', filters.user]);
    }

    if (filters?.doctype) {
      erpFilters.push(['share_doctype', '=', filters.doctype]);
    }

    return erpFilters;
  }

  /**
   * Transformar Activity Log de ERPNext a nuestra interfaz
   */
  private transformErpNextActivityLog(erpLog: any): ActivityLog {
    return {
      name: erpLog.name,
      creation: erpLog.creation || new Date().toISOString(),
      modified: erpLog.modified || new Date().toISOString(),
      owner: erpLog.owner,
      modified_by: erpLog.modified_by,
      docstatus: erpLog.docstatus || 0,
      user: erpLog.user,
      operation: erpLog.operation,
      doctype: erpLog.doctype || 'Activity Log',
      docname: erpLog.docname || erpLog.name,
      subject: erpLog.subject,
      status: erpLog.status,
      reference_doctype: erpLog.reference_doctype,
      reference_name: erpLog.reference_name,
    };
  }

  /**
   * Transformar Access Log de ERPNext a nuestra interfaz
   */
  private transformErpNextAccessLog(erpLog: any): AccessLog {
    return {
      name: erpLog.name,
      creation: erpLog.creation || new Date().toISOString(),
      modified: erpLog.modified || new Date().toISOString(),
      owner: erpLog.owner,
      modified_by: erpLog.modified_by,
      docstatus: erpLog.docstatus || 0,
      user: erpLog.user,
      operation: erpLog.operation || 'Export',
      doctype: erpLog.doctype || 'Access Log',
      docname: erpLog.docname || erpLog.name,
      export_type: erpLog.export_type,
      reference_doctype: erpLog.reference_doctype,
      report_name: erpLog.report_name,
      page: erpLog.page,
      method: erpLog.method,
    };
  }

  /**
   * Transformar DocShare de ERPNext a nuestra interfaz
   */
  private transformErpNextDocShare(erpShare: any): DocShare {
    return {
      name: erpShare.name,
      user: erpShare.user,
      share_doctype: erpShare.share_doctype,
      share_name: erpShare.share_name,
      read: erpShare.read === 1,
      write: erpShare.write === 1,
      share: erpShare.share === 1,
      submit: erpShare.submit === 1,
      everyone: erpShare.everyone === 1,
      notify_by_email: erpShare.notify_by_email === 1
    };
  }

  /**
   * Transformar nuestra interfaz a formato ERPNext
   */
  private transformToErpNextDocShare(share: Partial<DocShare>): any {
    const erpData: any = {};

    if (share.user) erpData.user = share.user;
    if (share.share_doctype) erpData.share_doctype = share.share_doctype;
    if (share.share_name) erpData.share_name = share.share_name;
    if (share.read !== undefined) erpData.read = share.read ? 1 : 0;
    if (share.write !== undefined) erpData.write = share.write ? 1 : 0;
    if (share.share !== undefined) erpData.share = share.share ? 1 : 0;
    if (share.submit !== undefined) erpData.submit = share.submit ? 1 : 0;
    if (share.everyone !== undefined) erpData.everyone = share.everyone ? 1 : 0;
    if (share.notify_by_email !== undefined) erpData.notify_by_email = share.notify_by_email ? 1 : 0;

    return erpData;
  }

  /**
   * Validar compartición de documento
   */
  private async validateDocumentShare(share: Partial<DocShare>): Promise<void> {
    if (!share.user && !share.everyone) {
      throw new NotFoundException('User or "everyone" is required');
    }

    if (!share.share_doctype) {
      throw new NotFoundException('Document type is required');
    }

    if (!share.share_name) {
      throw new NotFoundException('Document name is required');
    }

    // Verificar que el documento exista
    try {
      await this.erpNextClient.get(share.share_doctype, share.share_name);
    } catch (error) {
      throw new NotFoundException(`Document ${share.share_doctype}/${share.share_name} not found`);
    }

    // Verificar que el usuario exista (si no es everyone)
    if (share.user && share.user !== 'everyone') {
      try {
        await this.erpNextClient.get('User', share.user);
      } catch (error) {
        throw new NotFoundException(`User ${share.user} not found`);
      }
    }
  }

  /**
   * Convertir datos a CSV
   */
  private convertToCSV(data: any[], headers: string[]): string {
    const csvRows: string[] = [];

    // Agregar headers
    csvRows.push(headers.join(','));

    // Agregar datos
    for (const item of data) {
      const values = headers.map(header => {
        const value = this.getNestedValue(item, header.toLowerCase().replace(' ', '_'));
        if (value === null || value === undefined) return '';
        if (typeof value === 'string' && value.includes(',')) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      });
      csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
  }

  /**
   * Obtener valor anidado de objeto
   */
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current && current[key], obj);
  }
}
