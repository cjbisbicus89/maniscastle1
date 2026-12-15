import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ERPNextClient } from '../../../common/clients/erpnext.client';

/**
 * ERPNext Client Service - Wrapper para ERPNext Client
 * 
 * Servicio adaptador para mantener compatibilidad con el código existente
 * mientras se usa el cliente ERPNext real.
 * Auto-login on startup to maintain a valid session.
 */
@Injectable()
export class ErpNextClientService implements OnModuleInit {
  private readonly logger = new Logger(ErpNextClientService.name);
  private erpNextClient: ERPNextClient;
  private currentSid: string | null = null;
  private reloginPromise: Promise<void> | null = null;

  constructor(private readonly configService: ConfigService) {
    this.erpNextClient = new ERPNextClient(configService);
  }

  async onModuleInit() {
    const user = this.configService.get<string>('ERPNEXT_ADMIN_USER') || 'Administrator';
    const pass = this.configService.get<string>('ERPNEXT_ADMIN_PASSWORD') || 'admin';
    try {
      await this.login(user, pass);
      this.logger.log(`ERPNext session auto-initialized for ${user}`);
    } catch (error) {
      this.logger.warn(`Failed to auto-login to ERPNext on startup: ${error.message}. Requests will fail until login succeeds.`);
    }
  }

  /**
   * Ensure we have a valid session; re-login if needed (con bloqueo para evitar logins duplicados).
   */
  private async ensureSession(forceRefresh = false): Promise<void> {
    if (this.currentSid && !forceRefresh) return;
    if (this.reloginPromise) {
      await this.reloginPromise;
      return;
    }
    const user = this.configService.get<string>('ERPNEXT_ADMIN_USER') || 'Administrator';
    const pass = this.configService.get<string>('ERPNEXT_ADMIN_PASSWORD') || 'admin';
    this.reloginPromise = (async () => {
      try {
        this.currentSid = null;
        await this.login(user, pass);
      } finally {
        this.reloginPromise = null;
      }
    })();
    await this.reloginPromise;
  }

  private isExpiredSessionError(error: any): boolean {
    const status = error?.response?.status;
    if (status === 401 || status === 403) return true;
    const msg = String(error?.response?.data?.exc_type || error?.message || '').toLowerCase();
    return msg.includes('authenticationerror') || msg.includes('session expired');
  }

  private async withSessionRetry<T>(operation: () => Promise<T>): Promise<T> {
    await this.ensureSession();
    try {
      return await operation();
    } catch (error: any) {
      if (this.isExpiredSessionError(error)) {
        this.logger.warn('Sesión de ERPNext expirada o reiniciada; renovando sid automáticamente...');
        await this.ensureSession(true);
        return await operation();
      }
      throw error;
    }
  }

  /**
   * Obtener documentos de ERPNext
   */
  async get(doctype: string, nameOrParams?: any, params?: any): Promise<any> {
    try {
      return await this.withSessionRetry(() => {
        if (typeof nameOrParams === 'string') {
          return this.erpNextClient.getResource(doctype, nameOrParams, params, this.currentSid);
        }
        return this.erpNextClient.getResource(doctype, undefined, nameOrParams || params, this.currentSid);
      });
    } catch (error) {
      this.logger.error(`Error getting ${doctype}:`, error.message || error);
      throw error;
    }
  }

  /**
   * Insertar documento en ERPNext
   */
  async insert(doctype: string, data: any): Promise<any> {
    try {
      return await this.withSessionRetry(() =>
        this.erpNextClient.createResource(doctype, data, this.currentSid),
      );
    } catch (error: any) {
      this.logger.error(`Error inserting ${doctype}:`, error.message || error);
      throw error;
    }
  }

  /**
   * Actualizar documento en ERPNext
   */
  async update(doctype: string, name: string, data: any): Promise<any> {
    try {
      return await this.withSessionRetry(() =>
        this.erpNextClient.updateResource(doctype, name, data, this.currentSid),
      );
    } catch (error) {
      this.logger.error(`Error updating ${doctype}:`, error.message || error);
      throw error;
    }
  }

  /**
   * Eliminar documento en ERPNext
   */
  async delete(doctype: string, name: string): Promise<any> {
    try {
      return await this.withSessionRetry(() =>
        this.erpNextClient.deleteResource(doctype, name, this.currentSid),
      );
    } catch (error) {
      this.logger.error(`Error deleting ${doctype}:`, error.message || error);
      throw error;
    }
  }

  /**
   * Login en ERPNext
   */
  async login(email: string, password: string): Promise<any> {
    try {
      const result = await this.erpNextClient.login(email, password);
      if (result.sid) {
        this.currentSid = result.sid;
        this.logger.log(`Session established for ${email}`);
      }
      return result;
    } catch (error) {
      this.logger.error(`Error login for ${email}:`, error.message || error);
      throw error;
    }
  }

  /**
   * Contar documentos en ERPNext usando frappe.client.get_count
   */
  async count(doctype: string, filters?: any): Promise<number> {
    try {
      const result = await this.withSessionRetry(() =>
        this.erpNextClient.callMethod(
          'frappe.client.get_count',
          { doctype, filters: filters || {} },
          this.currentSid,
        ),
      );
      const count = result?.message ?? 0;
      this.logger.log(`Count ${doctype}: ${count}`);
      return typeof count === 'number' ? count : parseInt(count, 10) || 0;
    } catch (error) {
      this.logger.error(`Error counting ${doctype}:`, error.message || error);
      return 0;
    }
  }

  /**
   * Llamar método de ERPNext
   */
  async call(method: string, data?: any): Promise<any> {
    try {
      return await this.withSessionRetry(() =>
        this.erpNextClient.callMethod(method, data, this.currentSid),
      );
    } catch (error) {
      this.logger.error(`Error calling method ${method}:`, error.message || error);
      throw error;
    }
  }

  /**
   * Establecer sesión manualmente
   */
  setSession(sid: string): void {
    this.currentSid = sid;
    this.logger.log(`Session set manually`);
  }

  /**
   * Obtener sesión actual
   */
  getCurrentSession(): string | null {
    return this.currentSid;
  }
}
