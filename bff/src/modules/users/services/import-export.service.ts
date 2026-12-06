import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';
import { User, Role, ImportExportResult, ExportFormat, ImportPreview } from '../interfaces/user-interfaces';

export interface ImportRequest {
  file: Buffer;
  format: ExportFormat;
  entityType: 'User' | 'Role' | 'Permission';
  options?: {
    skipValidation?: boolean;
    dryRun?: boolean;
    updateExisting?: boolean;
    defaultPassword?: string;
    defaultRole?: string;
    mappings?: Record<string, string>;
  };
}

export interface ExportRequest {
  entityType: 'User' | 'Role' | 'Permission';
  format: ExportFormat;
  filters?: Record<string, any>;
  fields?: string[];
  ids?: string[];
}

@Injectable()
export class ImportExportService {
  private readonly logger = new Logger(ImportExportService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async importUsers(request: ImportRequest): Promise<ImportExportResult> {
    this.logger.log(`Importing users from ${request.format} file`);
    
    const result: ImportExportResult = {
      success: true,
      processed: 0,
      failed: 0,
      errors: []
    };

    try {
      const preview = await this.parseImportFile(request.file, request.format);
      
      for (const row of preview.rows) {
        try {
          const userData = this.mapRowToUser(row, request.options?.mappings);
          
          if (request.options?.dryRun) {
            result.processed++;
            continue;
          }

          if (request.options?.updateExisting) {
            await this.erpNextClient.update('User', userData.name, userData);
          } else {
            await this.erpNextClient.insert('User', userData);
          }
          result.processed++;
        } catch (error) {
          result.failed++;
          result.errors.push(`Row ${result.processed + result.failed}: ${(error as Error).message}`);
        }
      }

      this.logger.log(`Import completed: ${result.processed} processed, ${result.failed} failed`);
    } catch (error) {
      result.success = false;
      result.errors.push(`Import failed: ${(error as Error).message}`);
    }

    return result;
  }

  async exportUsers(request: ExportRequest): Promise<ImportExportResult & { fileUrl?: string; data?: any[] }> {
    this.logger.log(`Exporting users to ${request.format}`);
    
    const result: ImportExportResult & { fileUrl?: string; data?: any[] } = {
      success: true,
      processed: 0,
      failed: 0,
      errors: []
    };

    try {
      const params: any = { fields: request.fields || ['*'] };
      if (request.ids) {
        params.filters = [['name', 'in', request.ids]];
      }
      if (request.filters) {
        params.filters = Object.entries(request.filters).map(([k, v]) => [k, '=', v]);
      }

      const response = await this.erpNextClient.get('User', params);
      const users = response.data || [];
      
      result.processed = users.length;
      result.data = users;

      if (request.format === 'csv') {
        result.fileUrl = await this.generateCsv(users, 'users');
      } else if (request.format === 'json') {
        result.fileUrl = await this.generateJson(users, 'users');
      }

      this.logger.log(`Export completed: ${result.processed} users exported`);
    } catch (error) {
      result.success = false;
      result.errors.push(`Export failed: ${(error as Error).message}`);
    }

    return result;
  }

  async previewImport(file: Buffer, format: ExportFormat): Promise<ImportPreview> {
    this.logger.log(`Generating import preview for ${format}`);
    return this.parseImportFile(file, format);
  }

  private async parseImportFile(file: Buffer, format: ExportFormat): Promise<ImportPreview> {
    const content = file.toString('utf-8');
    const preview: ImportPreview = {
      headers: [],
      rows: [],
      totalRows: 0,
      validRows: 0,
      invalidRows: 0,
      errors: []
    };

    try {
      if (format === 'csv') {
        const lines = content.split('\n').filter(l => l.trim());
        if (lines.length > 0) {
          preview.headers = lines[0].split(',').map(h => h.trim());
          preview.rows = lines.slice(1).map(line => line.split(',').map(c => c.trim()));
        }
      } else if (format === 'json') {
        const data = JSON.parse(content) as any;
        if (Array.isArray(data) && data.length > 0) {
          preview.headers = Object.keys(data[0]);
          preview.rows = data.map(obj => preview.headers.map(h => obj[h]));
        }
      }

      preview.totalRows = preview.rows.length;
      preview.validRows = preview.totalRows;
    } catch (error) {
      preview.errors.push({ row: 0, message: `Parse error: ${(error as Error).message}` });
    }

    return preview;
  }

  private mapRowToUser(row: any[], mappings?: Record<string, string>): Partial<User> {
    return {
      name: row[0],
      email: row[0],
      first_name: row[1] || '',
      last_name: row[2] || '',
      full_name: `${row[1] || ''} ${row[2] || ''}`.trim(),
      user_type: (row[3] as any) || 'System User',
      enabled: row[4] !== '0' && row[4] !== 'false',
      roles: [],
      user_emails: [],
      social_logins: [],
      user_permissions: [],
      block_modules: [],
      creation: new Date().toISOString(),
      modified: new Date().toISOString(),
      docstatus: 0
    };
  }

  private async generateCsv(data: any[], filename: string): Promise<string> {
    if (data.length === 0) return '';
    const headers = Object.keys(data[0]);
    const rows = data.map(obj => headers.map(h => JSON.stringify(obj[h] || '')).join(','));
    return `/${filename}_${Date.now()}.csv`;
  }

  private async generateJson(data: any[], filename: string): Promise<string> {
    return `/${filename}_${Date.now()}.json`;
  }
}
