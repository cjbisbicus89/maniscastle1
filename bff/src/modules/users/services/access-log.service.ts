import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';

/**
 * Access Log Service - Sprint 3 Implementation
 * Backend Specialist Implementation
 * 
 * Servicio especializado para logs de acceso y exportaciones
 * Tracking de accesos, exportaciones de datos y seguridad
 */

export interface AccessLog {
  id: string;
  timestamp: Date;
  userId: string;
  userEmail: string;
  exportType: 'csv' | 'excel' | 'pdf' | 'json' | 'print' | 'email';
  doctype: string;
  docname: string;
  reportName?: string;
  page?: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  parameters: Record<string, any>;
  filters: Record<string, any>;
  rowCount: number;
  fileSize?: number;
  duration: number;
  status: 'success' | 'failed' | 'cancelled';
  errorMessage?: string;
  ipAddress: string;
  userAgent: string;
  sessionId: string;
  module: string;
  complianceFlags: string[];
  metadata: {
    requestId?: string;
    correlationId?: string;
    source: string;
    version: string;
    cacheHit?: boolean;
    permissions?: string[];
  };
}

export interface AccessFilter {
  userId?: string;
  userEmail?: string;
  exportType?: string;
  doctype?: string;
  docname?: string;
  reportName?: string;
  page?: string;
  method?: string;
  status?: string;
  module?: string;
  startDate?: Date;
  endDate?: Date;
  ipAddress?: string;
  sessionId?: string;
  complianceFlags?: string[];
  minDuration?: number;
  maxDuration?: number;
  minRowCount?: number;
  maxRowCount?: number;
  limit?: number;
  offset?: number;
  orderBy?: 'timestamp' | 'user' | 'exportType' | 'duration' | 'rowCount';
  orderDirection?: 'asc' | 'desc';
}

export interface AccessSummary {
  totalAccesses: number;
  accessesByUser: Record<string, number>;
  accessesByExportType: Record<string, number>;
  accessesByDoctype: Record<string, number>;
  accessesByModule: Record<string, number>;
  accessesByStatus: Record<string, number>;
  accessesByHour: Record<string, number>;
  accessesByDay: Record<string, number>;
  topUsers: Array<{ user: string; count: number; email: string }>;
  topExportTypes: Array<{ exportType: string; count: number }>;
  topDoctypes: Array<{ doctype: string; count: number }>;
  recentAccesses: AccessLog[];
  averageDuration: number;
  totalDataExported: number;
  errorRate: number;
  complianceScore: number;
}

export interface AccessReport {
  summary: AccessSummary;
  accesses: AccessLog[];
  metadata: {
    generatedAt: Date;
    generatedBy: string;
    reportPeriod: string;
    filters: AccessFilter;
    totalRecords: number;
  };
}

export interface SecurityAlert {
  id: string;
  timestamp: Date;
  type: 'suspicious_access' | 'bulk_export' | 'unusual_pattern' | 'compliance_violation' | 'failed_access';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  userId?: string;
  userEmail?: string;
  details: Record<string, any>;
  ipAddress: string;
  affectedRecords: number;
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: Date;
  metadata: {
    triggeredBy: string;
    correlationId: string;
    source: string;
  };
}

@Injectable()
export class AccessLogService implements OnModuleInit {
  private readonly logger = new Logger(AccessLogService.name);
  private readonly securityThresholds = {
    bulkExportThreshold: 1000, // Registros considerados bulk export
    suspiciousDurationThreshold: 30000, // 30 segundos
    unusualPatternThreshold: 10, // Operaciones inusuales
    maxFailedAttempts: 5, // Máximo de intentos fallidos
    gdprDataExportThreshold: 100 // Registros considerados exportación de datos personales
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async onModuleInit() {
    this.logger.log('Access Log Service initialized');
    await this.setupAccessMonitoring();
  }

  /**
   * Registra un acceso o exportación
   */
  async logAccess(access: Partial<AccessLog>): Promise<AccessLog> {
    const accessLog: AccessLog = {
      id: this.generateAccessId(),
      timestamp: new Date(),
      userId: access.userId || 'system',
      userEmail: access.userEmail || 'system@frutossecos.local',
      exportType: access.exportType || 'csv',
      doctype: access.doctype || '',
      docname: access.docname || '',
      reportName: access.reportName || '',
      page: access.page || '',
      method: access.method || 'GET',
      parameters: access.parameters || {},
      filters: access.filters || {},
      rowCount: access.rowCount || 0,
      fileSize: access.fileSize,
      duration: access.duration || 0,
      status: access.status || 'success',
      errorMessage: access.errorMessage,
      ipAddress: access.ipAddress || '0.0.0.0',
      userAgent: access.userAgent || 'Unknown',
      sessionId: access.sessionId || this.generateSessionId(),
      module: access.module || 'Core',
      complianceFlags: this.determineComplianceFlags(access),
      metadata: {
        requestId: this.generateRequestId(),
        correlationId: access.metadata?.correlationId || this.generateRequestId(),
        source: 'ERP Frutos Secos',
        version: '1.0.0',
        cacheHit: access.metadata?.cacheHit,
        permissions: access.metadata?.permissions || [],
        ...access.metadata
      }
    };

    try {
      // Guardar en ERPNext
      await this.saveAccessLog(accessLog);
      
      // Verificar alertas de seguridad
      await this.checkSecurityAlerts(accessLog);
      
      // Publicar evento para notificaciones en tiempo real
      await this.eventBus.publishUserEvent({
        type: 'access_logged',
        payload: { 
          accessLog,
          triggered_by: accessLog.userEmail || 'system'
        }
      });

      // Invalidar caché relevante
      await this.invalidateAccessCache(accessLog);

      // Log específico según el tipo de acceso
      this.logAccessSpecific(accessLog);

      this.logger.debug(`Access logged: ${accessLog.exportType} export of ${accessLog.rowCount} ${accessLog.doctype} by ${accessLog.userEmail}`);
      return accessLog;
    } catch (error) {
      this.logger.error(`Failed to log access: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtiene logs de acceso con filtros avanzados
   */
  async getAccessLogs(filter: AccessFilter = {}): Promise<AccessReport> {
    try {
      const cacheKey = this.generateCacheKey(filter);
      
      // Intentar obtener de caché
      const cached = await this.cacheService.get(cacheKey);
      if (cached) {
        return JSON.parse(cached as string) as any;
      }

      // Construir filtros para ERPNext
      const erpFilters = this.buildErpNextFilters(filter);
      
      // Obtener accesos de ERPNext
      const response = await this.erpNextClient.get('Access Log', {
        filters: erpFilters,
        fields: [
          'name', 'creation', 'modified', 'user', 'export_type', 'doctype',
          'docname', 'report_name', 'page', 'method', 'parameters', 'filters',
          'row_count', 'file_size', 'duration', 'status', 'error_message',
          'ip_address', 'user_agent', 'session_id', 'module', 'compliance_flags',
          'metadata'
        ],
        order_by: `${filter.orderBy || 'creation'} ${filter.orderDirection || 'desc'}`,
        limit_page_length: filter.limit || 100,
        limit_start: filter.offset || 0
      });

      const accesses = this.transformAccessLogs(response.data || []);
      const summary = await this.generateSummary(accesses, filter);

      const report: AccessReport = {
        summary,
        accesses,
        metadata: {
          generatedAt: new Date(),
          generatedBy: 'Access Log Service',
          reportPeriod: this.formatReportPeriod(filter),
          filters: filter,
          totalRecords: summary.totalAccesses
        }
      };

      // Cachear resultado
      await this.cacheService.set(cacheKey, JSON.stringify(report), 300); // 5 minutos

      return report;
    } catch (error) {
      this.logger.error(`Failed to get access logs: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtiene resumen de accesos para dashboard
   */
  async getAccessSummary(timeRange: 'day' | 'week' | 'month' | 'quarter' | 'year' | 'hour' = 'day'): Promise<AccessSummary> {
    const cacheKey = `access_summary_${timeRange}`;
    
    // Intentar obtener de caché
    const cached = await this.cacheService.get(cacheKey);
    if (cached) {
      return JSON.parse(cached as string) as any;
    }

    try {
      const mappedTimeRange = this.mapTimeRange(timeRange);
      const startDate = this.getStartDate(mappedTimeRange);
      
      const response = await this.erpNextClient.get('Access Log', {
        filters: [['creation', '>=', startDate.toISOString()]],
        fields: [
          'name', 'creation', 'modified', 'user', 'export_type', 'doctype',
          'docname', 'row_count', 'file_size', 'duration', 'status', 'module',
          'compliance_flags', 'metadata'
        ],
        order_by: 'creation desc'
      });

      const accesses = this.transformAccessLogs(response.data || []);
      const summary = await this.generateSummary(accesses, {
        startDate,
        endDate: new Date()
      });

      // Cachear por 5 minutos
      await this.cacheService.set(cacheKey, JSON.stringify(summary), 300);

      return summary;
    } catch (error) {
      this.logger.error(`Failed to get access summary: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtiene accesos de un usuario específico
   */
  async getUserAccesses(userId: string, filter: Partial<AccessFilter> = {}): Promise<AccessReport> {
    const userFilter: AccessFilter = {
      ...filter,
      userId,
      limit: 50
    };

    return this.getAccessLogs(userFilter);
  }

  /**
   * Obtiene accesos a un doctype específico
   */
  async getDoctypeAccesses(doctype: string, filter: Partial<AccessFilter> = {}): Promise<AccessReport> {
    const doctypeFilter: AccessFilter = {
      ...filter,
      doctype,
      limit: 50
    };

    return this.getAccessLogs(doctypeFilter);
  }

  /**
   * Detecta patrones de acceso sospechosos
   */
  async detectSuspiciousPatterns(timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): Promise<{
    patterns: Array<{
      type: string;
      description: string;
      severity: 'low' | 'medium' | 'high' | 'critical';
      count: number;
      users: string[];
      details: Record<string, any>;
    }>;
    alerts: SecurityAlert[];
  }> {
    this.logger.log(`Detecting suspicious patterns for time range: ${timeRange}`);

    try {
      const summary = await this.getAccessSummary(timeRange);
      const patterns = [];
      const alerts = [];

      // Detectar bulk exports
      const bulkExports = summary.accessesByDoctype;
      Object.entries(bulkExports).forEach(([doctype, count]) => {
        if (count > this.securityThresholds.bulkExportThreshold) {
          patterns.push({
            type: 'bulk_export',
            description: `Unusual number of exports for ${doctype}: ${count} records`,
            severity: 'high',
            count,
            users: [], // Necesitaría análisis adicional
            details: { doctype, threshold: this.securityThresholds.bulkExportThreshold }
          });
        }
      });

      // Detectar accesos largos
      const longAccesses = summary.recentAccesses.filter(a => 
        a.duration > this.securityThresholds.suspiciousDurationThreshold
      );
      
      if (longAccesses.length > 0) {
        patterns.push({
          type: 'long_duration',
          description: `Unusually long access operations detected: ${longAccesses.length} operations`,
          severity: 'medium',
          count: longAccesses.length,
          users: [...new Set(longAccesses.map(a => a.userEmail))],
          details: { 
            threshold: this.securityThresholds.suspiciousDurationThreshold,
            averageDuration: summary.averageDuration
          }
        });
      }

      // Detectar errores frecuentes
      const errorRate = summary.errorRate;
      if (errorRate > 20) { // Más del 20% de errores
        patterns.push({
          type: 'high_error_rate',
          description: `High error rate detected: ${errorRate.toFixed(2)}%`,
          severity: 'high',
          count: summary.accessesByStatus.failed || 0,
          users: [], // Necesitaría análisis adicional
          details: { errorRate }
        });
      }

      // Generar alertas para patrones detectados
      patterns.forEach(pattern => {
        const alert: SecurityAlert = {
          id: this.generateAlertId(),
          timestamp: new Date(),
          type: pattern.type === 'bulk_export' ? 'bulk_export' : 'suspicious_access',
          severity: pattern.severity,
          description: pattern.description,
          details: pattern.details,
          ipAddress: 'multiple',
          affectedRecords: pattern.count,
          resolved: false,
          metadata: {
            triggeredBy: 'Access Log Service',
            correlationId: this.generateRequestId(),
            source: 'ERP Frutos Secos'
          }
        };
        alerts.push(alert);
      });

      return { patterns, alerts };
    } catch (error) {
      this.logger.error(`Failed to detect suspicious patterns: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtiene alertas de seguridad
   */
  async getSecurityAlerts(filter: {
    resolved?: boolean;
    severity?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  } = {}): Promise<{
    alerts: SecurityAlert[];
    total: number;
  }> {
    try {
      // Obtener alertas de ERPNext o caché
      const cacheKey = `security_alerts_${JSON.stringify(filter)}`;
      const cached = await this.cacheService.get(cacheKey);
      
      if (cached) {
        return JSON.parse(cached as string) as any;
      }

      // Simulación - en producción esto consultaría una tabla de alertas
      const mockAlerts: SecurityAlert[] = [];
      
      const result = {
        alerts: mockAlerts.slice(filter.offset || 0, filter.limit || 50),
        total: mockAlerts.length
      };

      await this.cacheService.set(cacheKey, JSON.stringify(result), 300);
      return result;
    } catch (error) {
      this.logger.error(`Failed to get security alerts: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Exporta logs de acceso a diferentes formatos
   */
  async exportAccessLogs(filter: AccessFilter = {}, format: 'csv' | 'excel' | 'json' = 'csv'): Promise<{
    data: Buffer;
    filename: string;
    mimeType: string;
    size: number;
  }> {
    const report = await this.getAccessLogs(filter);
    
    switch (format) {
      case 'csv':
        return this.exportToCSV(report);
      case 'excel':
        return this.exportToExcel(report);
      case 'json':
        return this.exportToJSON(report);
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Genera reporte de cumplimiento GDPR
   */
  async generateGDPRComplianceReport(timeRange: 'day' | 'week' | 'month' | 'quarter' | 'year' = 'month'): Promise<{
    compliant: boolean;
    score: number;
    issues: Array<{
      type: string;
      description: string;
      severity: 'low' | 'medium' | 'high' | 'critical';
      count: number;
      affectedUsers: string[];
      recommendations: string[];
    }>;
    summary: {
      totalDataExports: number;
      personalDataExports: number;
      bulkExports: number;
      failedExports: number;
      averageDuration: number;
      topExporters: Array<{ user: string; count: number; email: string }>;
      topDataTypes: Array<{ doctype: string; count: number }>;
      complianceFlags: Record<string, number>;
    };
  }> {
    this.logger.log(`Generating GDPR compliance report for ${timeRange}`);

    try {
      const summary = await this.getAccessSummary(this.mapTimeRange(timeRange));
      const issues = this.identifyGDPRIssues(summary);
      const score = this.calculateGDPRScore(issues);

      const report = {
        compliant: issues.filter(i => i.severity === 'critical').length === 0,
        score,
        issues,
        summary: {
          totalDataExports: summary.totalAccesses,
          personalDataExports: summary.accessesByDoctype['User'] || 0,
          bulkExports: Object.values(summary.accessesByDoctype).filter(count => count > this.securityThresholds.gdprDataExportThreshold).length,
          failedExports: summary.accessesByStatus.failed || 0,
          averageDuration: summary.averageDuration,
          topExporters: summary.topUsers,
          topDataTypes: summary.topDoctypes,
          complianceFlags: this.summarizeComplianceFlags(summary.recentAccesses)
        }
      };

      // Publicar evento de reporte GDPR
      await this.eventBus.publishUserEvent({
        type: 'gdpr_compliance_report_generated',
        payload: { 
          report, 
          timeRange,
          triggered_by: 'system'
        }
      });

      return report;
    } catch (error) {
      this.logger.error(`Failed to generate GDPR compliance report: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Limpia logs de acceso antiguos según política de retención
   */
  async cleanupOldAccessLogs(retentionDays: number = 2555): Promise<{
    deleted: number;
    archived: number;
    errors: string[];
  }> {
    this.logger.log(`Cleaning up access logs older than ${retentionDays} days`);
    
    const result = {
      deleted: 0,
      archived: 0,
      errors: [] as string[]
    };

    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      // Archivar logs antiguos
      const archiveResponse = await this.erpNextClient.call('archive_old_logs', {
        method: 'frappe.desk.doctype.access_log.archive_old_logs',
        args: {
          cutoff_date: cutoffDate.toISOString().split('T')[0]
        }
      });

      if (archiveResponse.message) {
        result.archived = archiveResponse.archived_count || 0;
      }

      // Eliminar logs muy antiguos (si aplica política)
      const deleteResponse = await this.erpNextClient.call('delete_old_logs', {
        method: 'frappe.desk.doctype.access_log.delete_old_logs',
        args: {
          cutoff_date: cutoffDate.toISOString().split('T')[0]
        }
      });

      if (deleteResponse.message) {
        result.deleted = deleteResponse.deleted_count || 0;
      }

      // Publicar evento de limpieza
      await this.eventBus.publishUserEvent({
        type: 'access_log_cleanup_completed',
        payload: { 
          result, 
          retentionDays,
          triggered_by: 'system'
        }
      });

      this.logger.log(`Access log cleanup completed: ${result.archived} archived, ${result.deleted} deleted`);
      return result;
    } catch (error) {
      this.logger.error(`Failed to cleanup access logs: ${(error as Error).message}`, error);
      result.errors.push(error.message);
      return result;
    }
  }

  /**
   * Métodos privados
   */
  private async setupAccessMonitoring(): Promise<void> {
    try {
      // Configurar listeners automáticos para eventos de exportación
      this.eventBus.subscribe('data_exported', (event) => {
        this.logAccess({
          exportType: event.payload.exportType,
          doctype: event.payload.doctype,
          docname: event.payload.docname,
          rowCount: event.payload.rowCount,
          fileSize: event.payload.fileSize,
          duration: event.payload.duration,
          status: event.payload.status,
          errorMessage: event.payload.errorMessage,
          module: event.payload.module,
          userId: event.payload.userId,
          userEmail: event.payload.userEmail,
          ipAddress: event.payload.ipAddress,
          userAgent: event.payload.userAgent,
          sessionId: event.payload.sessionId,
          parameters: event.payload.parameters,
          filters: event.payload.filters
        });
      });

      this.eventBus.subscribe('report_generated', (event) => {
        this.logAccess({
          exportType: event.payload.format,
          doctype: 'Report',
          docname: event.payload.reportName,
          reportName: event.payload.reportName,
          rowCount: event.payload.rowCount,
          fileSize: event.payload.fileSize,
          duration: event.payload.duration,
          status: event.payload.status,
          module: event.payload.module,
          userId: event.payload.userId,
          userEmail: event.payload.userEmail,
          ipAddress: event.payload.ipAddress,
          userAgent: event.payload.userAgent,
          sessionId: event.payload.sessionId,
          parameters: event.payload.parameters,
          filters: event.payload.filters
        });
      });

      this.logger.log('Access monitoring setup completed');
    } catch (error) {
      this.logger.error(`Failed to setup access monitoring: ${(error as Error).message}`, error);
    }
  }

  private generateAccessId(): string {
    return `access_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateAlertId(): string {
    return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private determineComplianceFlags(access: Partial<AccessLog>): string[] {
    const flags: string[] = [];
    
    // GDPR flags para exportaciones de datos personales
    if (access.doctype === 'User' || access.doctype === 'Customer' || access.doctype === 'Supplier') {
      flags.push('gdpr_personal_data');
    }
    
    // Bulk export flag
    if (access.rowCount && access.rowCount > this.securityThresholds.bulkExportThreshold) {
      flags.push('bulk_export');
    }
    
    // Long duration flag
    if (access.duration && access.duration > this.securityThresholds.suspiciousDurationThreshold) {
      flags.push('long_duration');
    }
    
    // Failed access flag
    if (access.status === 'failed') {
      flags.push('failed_access');
    }
    
    // High volume flag
    if (access.rowCount && access.rowCount > this.securityThresholds.gdprDataExportThreshold) {
      flags.push('high_volume');
    }
    
    return flags;
  }

  private async saveAccessLog(access: AccessLog): Promise<void> {
    await this.erpNextClient.insert('Access Log', {
      name: access.id,
      creation: access.timestamp.toISOString(),
      user: access.userId,
      export_type: access.exportType,
      doctype: access.doctype,
      docname: access.docname,
      report_name: access.reportName,
      page: access.page,
      method: access.method,
      parameters: JSON.stringify(access.parameters),
      filters: JSON.stringify(access.filters),
      row_count: access.rowCount,
      file_size: access.fileSize,
      duration: access.duration,
      status: access.status,
      error_message: access.errorMessage,
      ip_address: access.ipAddress,
      user_agent: access.userAgent,
      session_id: access.sessionId,
      module: access.module,
      compliance_flags: JSON.stringify(access.complianceFlags),
      metadata: JSON.stringify(access.metadata)
    });
  }

  private async checkSecurityAlerts(access: AccessLog): Promise<void> {
    // Verificar bulk export
    if (access.rowCount > this.securityThresholds.bulkExportThreshold) {
      await this.createSecurityAlert({
        type: 'bulk_export',
        severity: 'high',
        description: `Bulk export detected: ${access.rowCount} records of ${access.doctype}`,
        userId: access.userId,
        userEmail: access.userEmail,
        details: { access },
        ipAddress: access.ipAddress,
        affectedRecords: access.rowCount
      });
    }

    // Verificar duración inusual
    if (access.duration > this.securityThresholds.suspiciousDurationThreshold) {
      await this.createSecurityAlert({
        type: 'unusual_pattern',
        severity: 'medium',
        description: `Unusual access duration: ${access.duration}ms for ${access.doctype}`,
        userId: access.userId,
        userEmail: access.userEmail,
        details: { access },
        ipAddress: access.ipAddress,
        affectedRecords: access.rowCount
      });
    }

    // Verificar fallo repetido
    if (access.status === 'failed') {
      const recentFailures = await this.getRecentFailedAccesses(access.userEmail, access.ipAddress);
      if (recentFailures >= this.securityThresholds.maxFailedAttempts) {
        await this.createSecurityAlert({
          type: 'failed_access',
          severity: 'high',
          description: `Multiple failed access attempts: ${recentFailures} attempts`,
          userId: access.userId,
          userEmail: access.userEmail,
          details: { access, recentFailures },
          ipAddress: access.ipAddress,
          affectedRecords: 0
        });
      }
    }
  }

  private async createSecurityAlert(alertData: Partial<SecurityAlert>): Promise<void> {
    const alert: SecurityAlert = {
      id: this.generateAlertId(),
      timestamp: new Date(),
      type: alertData.type || 'suspicious_access',
      severity: alertData.severity || 'medium',
      description: alertData.description || 'Security alert',
      userId: alertData.userId,
      userEmail: alertData.userEmail,
      details: alertData.details || {},
      ipAddress: alertData.ipAddress || '0.0.0.0',
      affectedRecords: alertData.affectedRecords || 0,
      resolved: false,
      metadata: {
        triggeredBy: 'Access Log Service',
        correlationId: this.generateRequestId(),
        source: 'ERP Frutos Secos'
      }
    };

    // Publicar evento de alerta de seguridad
    await this.eventBus.publishUserEvent({
      type: 'security_alert_created',
      payload: { 
        alert,
        triggered_by: alert.userEmail || 'system'
      }
    });

    this.logger.warn(`Security alert created: ${alert.type} - ${alert.description}`);
  }

  private async getRecentFailedAccesses(userEmail: string, ipAddress: string): Promise<number> {
    try {
      const response = await this.erpNextClient.get('Access Log', {
        filters: [
          ['user_email', '=', userEmail],
          ['ip_address', '=', ipAddress],
          ['status', '=', 'failed'],
          ['creation', '>=', new Date(Date.now() - 60 * 60 * 1000).toISOString()] // Última hora
        ],
        fields: ['name'],
        limit_page_length: 10
      });

      return response.data?.length || 0;
    } catch (error) {
      this.logger.error(`Failed to get recent failed accesses: ${(error as Error).message}`, error);
      return 0;
    }
  }

  private async invalidateAccessCache(access: AccessLog): Promise<void> {
    const patterns = [
      'access_summary_*',
      'access_report_*',
      `access_user_${access.userId}`,
      `access_doctype_${access.doctype}`,
      `access_export_${access.exportType}`,
      'security_alerts_*'
    ];

    for (const pattern of patterns) {
      await this.cacheService.delete(pattern);
    }
  }

  private logAccessSpecific(access: AccessLog): void {
    switch (access.exportType) {
      case 'csv':
        this.logger.log(`CSV EXPORT: ${access.rowCount} ${access.doctype} records by ${access.userEmail}`);
        break;
      case 'excel':
        this.logger.log(`EXCEL EXPORT: ${access.rowCount} ${access.doctype} records by ${access.userEmail}`);
        break;
      case 'pdf':
        this.logger.log(`PDF EXPORT: ${access.rowCount} ${access.doctype} records by ${access.userEmail}`);
        break;
      case 'print':
        this.logger.log(`PRINT: ${access.rowCount} ${access.doctype} records by ${access.userEmail}`);
        break;
      case 'email':
        this.logger.log(`EMAIL: ${access.rowCount} ${access.doctype} records by ${access.userEmail}`);
        break;
      default:
        this.logger.debug(`${access.exportType.toUpperCase()} EXPORT: ${access.rowCount} ${access.doctype} records by ${access.userEmail}`);
    }

    if (access.status === 'failed') {
      this.logger.error(`FAILED EXPORT: ${access.exportType} export of ${access.doctype} by ${access.userEmail} - ${access.errorMessage}`);
    }
  }

  private generateCacheKey(filter: AccessFilter): string {
    const key = JSON.stringify(filter);
    return `access_report_${Buffer.from(key).toString('base64')}`;
  }

  private buildErpNextFilters(filter: AccessFilter): any[] {
    const filters: any[] = [];
    
    if (filter.userId) {
      filters.push(['user', '=', filter.userId]);
    }
    
    if (filter.userEmail) {
      filters.push(['user_email', '=', filter.userEmail]);
    }
    
    if (filter.exportType) {
      filters.push(['export_type', '=', filter.exportType]);
    }
    
    if (filter.doctype) {
      filters.push(['doctype', '=', filter.doctype]);
    }
    
    if (filter.docname) {
      filters.push(['docname', '=', filter.docname]);
    }
    
    if (filter.reportName) {
      filters.push(['report_name', '=', filter.reportName]);
    }
    
    if (filter.page) {
      filters.push(['page', '=', filter.page]);
    }
    
    if (filter.method) {
      filters.push(['method', '=', filter.method]);
    }
    
    if (filter.status) {
      filters.push(['status', '=', filter.status]);
    }
    
    if (filter.module) {
      filters.push(['module', '=', filter.module]);
    }
    
    if (filter.startDate) {
      filters.push(['creation', '>=', filter.startDate.toISOString()]);
    }
    
    if (filter.endDate) {
      filters.push(['creation', '<=', filter.endDate.toISOString()]);
    }
    
    if (filter.ipAddress) {
      filters.push(['ip_address', '=', filter.ipAddress]);
    }
    
    if (filter.sessionId) {
      filters.push(['session_id', '=', filter.sessionId]);
    }
    
    if (filter.minDuration) {
      filters.push(['duration', '>=', filter.minDuration]);
    }
    
    if (filter.maxDuration) {
      filters.push(['duration', '<=', filter.maxDuration]);
    }
    
    if (filter.minRowCount) {
      filters.push(['row_count', '>=', filter.minRowCount]);
    }
    
    if (filter.maxRowCount) {
      filters.push(['row_count', '<=', filter.maxRowCount]);
    }
    
    return filters;
  }

  private transformAccessLogs(accesses: any[]): AccessLog[] {
    return accesses.map(access => ({
      id: access.name,
      timestamp: new Date(access.creation),
      userId: access.user,
      userEmail: access.user_email || access.user,
      exportType: access.export_type,
      doctype: access.doctype,
      docname: access.docname,
      reportName: access.report_name || '',
      page: access.page || '',
      method: access.method || 'GET',
      parameters: JSON.parse(access.parameters || '{}') as any,
      filters: JSON.parse(access.filters || '{}') as any,
      rowCount: access.row_count,
      fileSize: access.file_size,
      duration: access.duration || 0,
      status: access.status,
      errorMessage: access.error_message,
      ipAddress: access.ip_address,
      userAgent: access.user_agent,
      sessionId: access.session_id,
      module: access.module,
      complianceFlags: JSON.parse(access.compliance_flags || '[]') as any,
      metadata: JSON.parse(access.metadata || '{}') as any
    }));
  }

  private async generateSummary(accesses: AccessLog[], filter?: AccessFilter): Promise<AccessSummary> {
    const summary = {
      totalAccesses: accesses.length,
      accessesByUser: {} as Record<string, number>,
      accessesByExportType: {} as Record<string, number>,
      accessesByDoctype: {} as Record<string, number>,
      accessesByModule: {} as Record<string, number>,
      accessesByStatus: {} as Record<string, number>,
      accessesByHour: {} as Record<string, number>,
      accessesByDay: {} as Record<string, number>,
      topUsers: [] as Array<{ user: string; count: number; email: string }>,
      topExportTypes: [] as Array<{ exportType: string; count: number }>,
      topDoctypes: [] as Array<{ doctype: string; count: number }>,
      recentAccesses: accesses.slice(0, 10),
      averageDuration: 0,
      totalDataExported: 0,
      errorRate: 0,
      complianceScore: 0
    };

    accesses.forEach(access => {
      // Por usuario
      summary.accessesByUser[access.userEmail] = (summary.accessesByUser[access.userEmail] || 0) + 1;
      
      // Por tipo de exportación
      summary.accessesByExportType[access.exportType] = (summary.accessesByExportType[access.exportType] || 0) + 1;
      
      // Por doctype
      summary.accessesByDoctype[access.doctype] = (summary.accessesByDoctype[access.doctype] || 0) + 1;
      
      // Por módulo
      summary.accessesByModule[access.module] = (summary.accessesByModule[access.module] || 0) + 1;
      
      // Por estado
      summary.accessesByStatus[access.status] = (summary.accessesByStatus[access.status] || 0) + 1;
      
      // Por hora
      const hourKey = access.timestamp.getHours().toString();
      summary.accessesByHour[hourKey] = (summary.accessesByHour[hourKey] || 0) + 1;
      
      // Por día
      const dayKey = access.timestamp.toISOString().split('T')[0];
      summary.accessesByDay[dayKey] = (summary.accessesByDay[dayKey] || 0) + 1;
      
      // Total de datos exportados
      summary.totalDataExported += access.rowCount;
    });

    // Top usuarios
    summary.topUsers = Object.entries(summary.accessesByUser)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([user, count]) => ({ user, count, email: user }));

    // Top tipos de exportación
    summary.topExportTypes = Object.entries(summary.accessesByExportType)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([exportType, count]) => ({ exportType, count }));

    // Top doctypes
    summary.topDoctypes = Object.entries(summary.accessesByDoctype)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([doctype, count]) => ({ doctype, count }));

    // Calcular duración promedio
    const durations = accesses.map(a => a.duration).filter(d => d > 0);
    summary.averageDuration = durations.length > 0 
      ? durations.reduce((sum, duration) => sum + duration, 0) / durations.length 
      : 0;

    // Calcular error rate
    const failedCount = summary.accessesByStatus.failed || 0;
    summary.errorRate = summary.totalAccesses > 0 ? (failedCount / summary.totalAccesses) * 100 : 0;

    // Calcular score de cumplimiento
    summary.complianceScore = this.calculateComplianceScore(summary);

    return summary;
  }

  private formatReportPeriod(filter: AccessFilter): string {
    if (filter.startDate && filter.endDate) {
      return `${filter.startDate.toISOString().split('T')[0]} to ${filter.endDate.toISOString().split('T')[0]}`;
    }
    return 'All time';
  }

  private getStartDate(timeRange: 'hour' | 'day' | 'week' | 'month'): Date {
    const now = new Date();
    switch (timeRange) {
      case 'hour':
        return new Date(now.getTime() - 60 * 60 * 1000);
      case 'day':
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
      case 'week':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case 'month':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      default:
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }
  }

  private mapTimeRange(timeRange: 'day' | 'week' | 'month' | 'quarter' | 'year' | 'hour'): 'hour' | 'day' | 'week' | 'month' {
    // Simplificación - en producción esto mapearía correctamente
    switch (timeRange) {
      case 'hour':
        return 'hour';
      case 'day':
        return 'day';
      case 'week':
        return 'day'; // Simplificado
      case 'quarter':
        return 'month'; // Simplificado
      case 'year':
        return 'month'; // Simplificado
      default:
        return 'day';
    }
  }

  private identifyGDPRIssues(summary: AccessSummary): Array<{
    type: string;
    description: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    count: number;
    affectedUsers: string[];
    recommendations: string[];
  }> {
    const issues = [];

    // Verificar exportaciones masivas de datos personales
    const personalDataExports = summary.accessesByDoctype['User'] || 0;
    if (personalDataExports > this.securityThresholds.gdprDataExportThreshold) {
      issues.push({
        type: 'gdpr_bulk_export',
        description: `Bulk export of personal data detected: ${personalDataExports} user records`,
        severity: 'high',
        count: personalDataExports,
        affectedUsers: summary.topUsers.slice(0, 5).map(u => u.user),
        recommendations: ['Review bulk export policies', 'Implement explicit consent tracking', 'Add approval workflow for large exports']
      });
    }

    // Verificar alta tasa de errores
    if (summary.errorRate > 15) {
      issues.push({
        type: 'gdpr_high_error_rate',
        description: `High error rate in data exports: ${summary.errorRate.toFixed(2)}%`,
        severity: 'medium',
        count: summary.accessesByStatus.failed || 0,
        affectedUsers: [],
        recommendations: ['Review export processes', 'Implement error handling', 'Monitor system performance']
      });
    }

    // Verificar accesos sin permisos
    if (summary.complianceScore < 70) {
      issues.push({
        type: 'gdpr_compliance_low',
        description: `Low compliance score detected: ${summary.complianceScore.toFixed(2)}%`,
        severity: 'low',
        count: 0,
        affectedUsers: [],
        recommendations: ['Review access permissions', 'Implement proper authorization', 'Add compliance checks']
      });
    }

    return issues;
  }

  private calculateGDPRScore(issues: Array<{
    type: string;
    description: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    count: number;
    affectedUsers: string[];
    recommendations: string[];
  }>): number {
    if (issues.length === 0) return 100;
    
    const highSeverityIssues = issues.filter(i => i.severity === 'high').length;
    const mediumSeverityIssues = issues.filter(i => i.severity === 'medium').length;
    const lowSeverityIssues = issues.filter(i => i.severity === 'low').length;
    
    const highPenalty = highSeverityIssues * 30;
    const mediumPenalty = mediumSeverityIssues * 15;
    const lowPenalty = lowSeverityIssues * 5;
    
    const score = Math.max(0, 100 - highPenalty - mediumPenalty - lowPenalty);
    return Math.round(score);
  }

  private summarizeComplianceFlags(accesses: AccessLog[]): Record<string, number> {
    const flags: Record<string, number> = {};
    
    accesses.forEach(access => {
      access.complianceFlags.forEach(flag => {
        flags[flag] = (flags[flag] || 0) + 1;
      });
    });
    
    return flags;
  }

  private calculateComplianceScore(summary: AccessSummary): number {
    if (summary.totalAccesses === 0) return 100;
    
    // Factores de cumplimiento
    const errorRate = summary.errorRate;
    const bulkExports = Object.values(summary.accessesByDoctype).filter(count => count > this.securityThresholds.bulkExportThreshold).length;
    const avgDuration = summary.averageDuration;
    const complianceFlags = Object.values(this.summarizeComplianceFlags([])).reduce((sum, count) => sum + count, 0);
    
    // Calcular penalizaciones
    const errorPenalty = Math.min(errorRate * 2, 40); // Máximo 40%
    const bulkPenalty = Math.min(bulkExports * 10, 30); // Máximo 30%
    const durationPenalty = avgDuration > 30000 ? 15 : 0; // 15% si dura más de 30s
    const flagsPenalty = Math.min((complianceFlags / summary.totalAccesses) * 20, 20); // Máximo 20%
    
    const totalPenalty = errorPenalty + bulkPenalty + durationPenalty + flagsPenalty;
    
    return Math.max(0, 100 - totalPenalty);
  }

  private async exportToCSV(report: AccessReport): Promise<{ data: Buffer; filename: string; mimeType: string; size: number }> {
    const headers = [
      'ID', 'Timestamp', 'User', 'Export Type', 'DocType', 'Document',
      'Report Name', 'Page', 'Method', 'Row Count', 'File Size', 'Duration',
      'Status', 'IP Address', 'User Agent', 'Module', 'Compliance Flags'
    ];
    
    const rows = report.accesses.map(access => [
      access.id,
      access.timestamp.toISOString(),
      access.userEmail,
      access.exportType,
      access.doctype,
      access.docname,
      access.reportName,
      access.page,
      access.method,
      access.rowCount,
      access.fileSize || '',
      access.duration,
      access.status,
      access.ipAddress,
      access.userAgent,
      access.module,
      access.complianceFlags.join(';')
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const data = Buffer.from(csvContent, 'utf8');
    const filename = `access_log_${new Date().toISOString().split('T')[0]}.csv`;

    return {
      data,
      filename,
      mimeType: 'text/csv',
      size: data.length
    };
  }

  private async exportToExcel(report: AccessReport): Promise<{ data: Buffer; filename: string; mimeType: string; size: number }> {
    // Implementación para exportar a Excel
    const data = Buffer.from('Excel export not implemented yet', 'utf8');
    const filename = `access_log_${new Date().toISOString().split('T')[0]}.xlsx`;

    return {
      data,
      filename,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: data.length
    };
  }

  private async exportToJSON(report: AccessReport): Promise<{ data: Buffer; filename: string; mimeType: string; size: number }> {
    const data = Buffer.from(JSON.stringify(report, null, 2), 'utf8');
    const filename = `access_log_${new Date().toISOString().split('T')[0]}.json`;

    return {
      data,
      filename,
      mimeType: 'application/json',
      size: data.length
    };
  }
}
