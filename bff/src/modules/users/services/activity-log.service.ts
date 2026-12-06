import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';
import { ActivityLog, ActivityFilters } from '../interfaces/user-interfaces';

@Injectable()
export class ActivityLogService {
  private readonly logger = new Logger(ActivityLogService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async getActivities(filters?: ActivityFilters): Promise<{ activities: ActivityLog[]; total: number }> {
    this.logger.log('Getting activity logs');
    try {
      const params: any = { fields: ['*'], order_by: 'creation desc' };
      if (filters?.user) params.filters = [['user', '=', filters.user]];
      if (filters?.operation) params.filters = [['operation', '=', filters.operation]];
      if (filters?.limit) params.limit_page_length = filters.limit;
      if (filters?.offset) params.start = filters.offset;

      const response = await this.erpNextClient.get('Activity Log', params);
      const activities = (response.data || []).map((a: any) => this.transformActivity(a));
      return { activities, total: activities.length };
    } catch (error) {
      this.logger.error('Error getting activities:', error);
      return { activities: [], total: 0 };
    }
  }

  async getActivity(id: string): Promise<ActivityLog | null> {
    try {
      const response = await this.erpNextClient.get('Activity Log', id, { fields: ['*'] });
      return this.transformActivity(response.data);
    } catch (error) {
      return null;
    }
  }

  private transformActivity(erpLog: any): ActivityLog {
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
}
