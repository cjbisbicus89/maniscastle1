import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';

export interface RoleProfile {
  id?: string;
  name: string;
  description?: string;
  roles: string[];
  isActive?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
}

@Injectable()
export class RoleProfileService {
  private readonly logger = new Logger(RoleProfileService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async getRoleProfiles(): Promise<RoleProfile[]> {
    this.logger.log('Getting role profiles');
    try {
      const response = await this.erpNextClient.get('Role Profile', { fields: ['*'] });
      return (response.data || []).map((r: any) => this.transformRoleProfile(r));
    } catch (error) {
      this.logger.error('Error getting role profiles:', error);
      return [];
    }
  }

  async getRoleProfile(name: string): Promise<RoleProfile | null> {
    try {
      const response = await this.erpNextClient.get('Role Profile', name, { fields: ['*'] });
      return this.transformRoleProfile(response.data);
    } catch (error) {
      return null;
    }
  }

  private transformRoleProfile(data: any): RoleProfile {
    return {
      id: data.name,
      name: data.role_profile_name || data.name,
      description: data.description,
      roles: data.roles || [],
      isActive: data.disabled !== 1,
      createdBy: data.owner,
      createdAt: data.creation,
      updatedBy: data.modified_by,
      updatedAt: data.modified
    };
  }
}
