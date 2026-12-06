import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';
import { ModuleProfile, ApiResponse, CreateModuleProfileDtoType, UpdateModuleProfileDtoType } from '../interfaces/user-interfaces';

@Injectable()
export class ModuleProfileService {
  private readonly logger = new Logger(ModuleProfileService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async getModuleProfiles(filters?: { disabled?: boolean; is_standard?: boolean; limit?: number; offset?: number }): Promise<ApiResponse<ModuleProfile[]>> {
    this.logger.log('Getting module profiles');
    try {
      const query: any = { fields: ['*'], order_by: 'module_profile_name asc' };
      
      if (filters?.disabled !== undefined) {
        query.filters = [['disabled', '=', filters.disabled ? 1 : 0]];
      }
      if (filters?.limit) query.limit_page_length = filters.limit;
      if (filters?.offset) query.start = filters.offset;

      const response = await this.erpNextClient.get('Module Profile', query);
      const profiles = response.data.map((p: any) => this.transformErpNextModuleProfile(p));
      
      return { success: true, data: profiles, total: profiles.length };
    } catch (error) {
      this.logger.error('Error getting module profiles:', error);
      return { success: false, data: [], message: (error as Error).message };
    }
  }

  async getModuleProfile(name: string): Promise<ModuleProfile> {
    this.logger.log(`Getting module profile: ${name}`);
    try {
      const response = await this.erpNextClient.get('Module Profile', name, { fields: ['*'] });
      const profile = this.transformErpNextModuleProfile(response.data);
      
      const modulesResponse = await this.erpNextClient.get('Module Def', { 
        filters: [['module_profile', '=', name]], 
        fields: ['name', 'module_name', 'app_name'] 
      });
      profile.modules = modulesResponse.data.map((m: any) => m.module_name || m.name);

      return profile;
    } catch (error) {
      this.logger.error(`Error getting module profile ${name}:`, error);
      throw new NotFoundException(`Module profile ${name} not found`);
    }
  }

  async createModuleProfile(data: CreateModuleProfileDtoType): Promise<ModuleProfile> {
    this.logger.log(`Creating module profile: ${data.name}`);
    try {
      const existing = await this.erpNextClient.get('Module Profile', { 
        filters: [['module_profile_name', '=', data.name]], 
        fields: ['name'] 
      });
      if (existing.data && existing.data.length > 0) {
        throw new BadRequestException(`Module profile ${data.name} already exists`);
      }

      const erpData = {
        module_profile_name: data.name,
        disabled: 0,
        is_standard: 0,
        description: data.description || ''
      };

      const response = await this.erpNextClient.insert('Module Profile', erpData);
      
      const profile: ModuleProfile = {
        id: response.data.name,
        name: data.name,
        description: data.description,
        modules: data.modules || [],
        blockedModules: data.blockedModules || [],
        isActive: true,
        createdBy: data.createdBy || 'system',
        createdAt: new Date().toISOString(),
        updatedBy: data.createdBy || 'system',
        updatedAt: new Date().toISOString()
      };

      this.logger.log(`Module profile created: ${profile.id}`);
      return profile;
    } catch (error) {
      this.logger.error('Error creating module profile:', error);
      throw error;
    }
  }

  async updateModuleProfile(name: string, data: UpdateModuleProfileDtoType, userId: string): Promise<ModuleProfile> {
    this.logger.log(`Updating module profile: ${name}`);
    try {
      const erpData: any = { modified_by: userId };
      if (data.description !== undefined) erpData.description = data.description;
      if (data.isActive !== undefined) erpData.disabled = data.isActive ? 0 : 1;

      await this.erpNextClient.update('Module Profile', name, erpData);
      
      const profile = await this.getModuleProfile(name);
      this.logger.log(`Module profile updated: ${name}`);
      return profile;
    } catch (error) {
      this.logger.error(`Error updating module profile ${name}:`, error);
      throw error;
    }
  }

  async deleteModuleProfile(name: string, userId: string): Promise<boolean> {
    this.logger.log(`Deleting module profile: ${name}`);
    try {
      await this.erpNextClient.delete('Module Profile', name);
      this.logger.log(`Module profile deleted: ${name} by ${userId}`);
      return true;
    } catch (error) {
      this.logger.error(`Error deleting module profile ${name}:`, error);
      throw error;
    }
  }

  private transformErpNextModuleProfile(data: any): ModuleProfile {
    return {
      id: data.name,
      name: data.module_profile_name || data.name,
      description: data.description || '',
      modules: (data.modules || []).map((m: any) => typeof m === 'string' ? m : m.module_name),
      blockedModules: data.blocked_modules || [],
      isActive: data.disabled !== 1,
      createdBy: data.owner || 'system',
      createdAt: data.creation || new Date().toISOString(),
      updatedBy: data.modified_by || 'system',
      updatedAt: data.modified || new Date().toISOString()
    };
  }
}
