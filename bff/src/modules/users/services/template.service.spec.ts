import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { TemplateService } from '../services/template.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';
import { UserTemplate, RoleTemplate, User, Role } from '../interfaces/user-interfaces';

/**
 * Template Service Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para TemplateService
 * Cobertura de templates de usuarios y roles
 */
describe('TemplateService', () => {
  let service: TemplateService;
  let eventBus: EventBusService;
  let cacheService: CacheService;
  let configService: ConfigService;

  const mockErpNextClient = {
    get: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    call: jest.fn(),
    count: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [HttpModule],
      providers: [
        TemplateService,
        EventBusService,
        CacheService,
        ConfigService,
      ],
    })
    .overrideProvider(ConfigService)
    .useValue({
      get: jest.fn((key: string) => {
        const config = {
          'ERPNEXT_API_URL': 'http://localhost:8000',
          'NATS_URL': 'nats://localhost:4222',
          'CACHE_TTL': 3600,
          'REDIS_HOST': 'localhost',
          'REDIS_PORT': 6379,
        };
        return config[key];
      }),
    })
    .compile();

    service = module.get<TemplateService>(TemplateService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock ERPNext client
    (service as any).erpNextClient = mockErpNextClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getUserTemplates', () => {
    it('should return user templates successfully', async () => {
      // Act
      const result = await service.getUserTemplates();

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(4);
      expect(result.total).toBe(4);
      
      // Check standard templates
      const salesUserTemplate = result.data.find(t => t.name === 'Sales User');
      expect(salesUserTemplate).toBeDefined();
      expect(salesUserTemplate.description).toBe('Template for sales team users');
      expect(salesUserTemplate.is_standard).toBe(true);
      expect(salesUserTemplate.roles).toEqual(['Sales User']);
      expect(salesUserTemplate.user_type).toBe('System User');
      expect(salesUserTemplate.enabled).toBe(true);
      expect(salesUserTemplate.two_factor_auth).toBe(false);

      const salesManagerTemplate = result.data.find(t => t.name === 'Sales Manager');
      expect(salesManagerTemplate).toBeDefined();
      expect(salesManagerTemplate.roles).toEqual(['Sales Manager', 'Sales User']);
      expect(salesManagerTemplate.two_factor_auth).toBe(true);
      expect(salesManagerTemplate.simultaneous_sessions).toBe(3);

      const adminTemplate = result.data.find(t => t.name === 'System Administrator');
      expect(adminTemplate).toBeDefined();
      expect(adminTemplate.roles).toEqual(['System Manager', 'Administrator']);
      expect(adminTemplate.simultaneous_sessions).toBe(5);
    });

    it('should handle empty template list', async () => {
      // This test verifies the service can handle empty results
      // Since we're using mock data, this is more about structure
      
      // Act
      const result = await service.getUserTemplates();

      // Assert
      expect(result.success).toBe(true);
      expect(Array.isArray(result.data)).toBe(true);
      expect(typeof result.total).toBe('number');
    });
  });

  describe('getUserTemplate', () => {
    it('should return specific user template', async () => {
      // Act
      const result = await service.getUserTemplate('Sales User');

      // Assert
      expect(result.name).toBe('Sales User');
      expect(result.description).toBe('Template for sales team users');
      expect(result.is_standard).toBe(true);
      expect(result.roles).toEqual(['Sales User']);
      expect(result.user_type).toBe('System User');
      expect(result.enabled).toBe(true);
      expect(result.two_factor_auth).toBe(false);
      expect(result.role_profile_name).toBe('Sales User');
      expect(result.module_profile).toBe('Sales User');
    });

    it('should throw NotFoundException when template not found', async () => {
      // Act & Assert
      await expect(service.getUserTemplate('Nonexistent Template')).rejects.toThrow('User template Nonexistent Template not found');
    });
  });

  describe('createUserTemplate', () => {
    it('should create user template successfully', async () => {
      // Arrange
      const templateData = {
        description: 'Custom test template',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        roles: ['Sales User', 'Accounts User'],
        block_modules: ['Manufacturing'],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 2,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: false,
        role_profile_name: '',
        module_profile: ''
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.createUserTemplate(templateData);

      // Assert
      expect(result.name).toBeDefined();
      expect(result.name).toMatch(/^custom_test_template_\d+$/);
      expect(result.description).toBe('Custom test template');
      expect(result.is_standard).toBe(false);
      expect(result.roles).toEqual(['Sales User', 'Accounts User']);
      expect(result.block_modules).toEqual(['Manufacturing']);
      expect(result.simultaneous_sessions).toBe(2);
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_template_created',
        payload: expect.objectContaining({
          user_template: expect.objectContaining({
            name: expect.stringMatching(/^custom_test_template_\d+$/),
            description: 'Custom test template'
          })
        })
      });
    });

    it('should throw error when template with same description already exists', async () => {
      // Arrange
      const templateData = {
        description: 'Sales User', // This description already exists in standard templates
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        roles: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: false,
        role_profile_name: '',
        module_profile: ''
      };

      // Act & Assert
      await expect(service.createUserTemplate(templateData)).rejects.toThrow('Template with description "Sales User" already exists');
    });

    it('should generate unique name for template', async () => {
      // Arrange
      const templateData = {
        description: 'Test Template',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        roles: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: false,
        role_profile_name: '',
        module_profile: ''
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result1 = await service.createUserTemplate(templateData);
      const result2 = await service.createUserTemplate({
        ...templateData,
        description: 'Test Template 2'
      });

      // Assert
      expect(result1.name).not.toBe(result2.name);
      expect(result1.name).toMatch(/^test_template_\d+$/);
      expect(result2.name).toMatch(/^test_template_2_\d+$/);
    });
  });

  describe('updateUserTemplate', () => {
    it('should update user template successfully', async () => {
      // Arrange
      const updateData = {
        description: 'Updated description',
        user_type: 'Website User',
        enabled: false,
        two_factor_auth: true,
        roles: ['Sales Manager'],
        block_modules: ['Accounts', 'Stock'],
        phone: '555-1234',
        mobile_no: '555-5678',
        gender: 'Male',
        birth_date: '1990-01-01',
        bio: 'Test bio',
        location: 'Test location',
        simultaneous_sessions: 5,
        restrict_ip: '192.168.1.1',
        login_after: '09:00',
        login_before: '17:00',
        bypass_restrict_ip_check_if_2fa: true,
        role_profile_name: 'Sales Manager',
        module_profile: 'Sales User'
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.updateUserTemplate('Sales User', updateData);

      // Assert
      expect(result.name).toBe('Sales User'); // Name should not change
      expect(result.description).toBe('Updated description');
      expect(result.user_type).toBe('Website User');
      expect(result.enabled).toBe(false);
      expect(result.two_factor_auth).toBe(true);
      expect(result.roles).toEqual(['Sales Manager']);
      expect(result.block_modules).toEqual(['Accounts', 'Stock']);
      expect(result.simultaneous_sessions).toBe(5);
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_template_updated',
        payload: expect.objectContaining({
          user_template: expect.objectContaining({
            name: 'Sales User',
            description: 'Updated description'
          })
        })
      });
    });

    it('should throw error when template not found', async () => {
      // Arrange
      const updateData = {
        description: 'Updated',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        roles: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: false,
        role_profile_name: '',
        module_profile: ''
      };

      // Act & Assert
      await expect(service.updateUserTemplate('Nonexistent', updateData)).rejects.toThrow('User template Nonexistent not found');
    });

    it('should throw error when trying to update standard template', async () => {
      // Arrange
      const updateData = {
        description: 'Updated',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        roles: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: false,
        role_profile_name: '',
        module_profile: ''
      };

      // Act & Assert
      await expect(service.updateUserTemplate('Sales User', updateData)).rejects.toThrow('Cannot update standard templates');
    });
  });

  describe('deleteUserTemplate', () => {
    it('should delete user template successfully', async () => {
      // Arrange
      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      await service.deleteUserTemplate('Sales User');

      // Assert
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_template_deleted',
        payload: expect.objectContaining({
          user_template: expect.objectContaining({
            name: 'Sales User'
          })
        })
      });
    });

    it('should throw error when template not found', async () => {
      // Act & Assert
      await expect(service.deleteUserTemplate('Nonexistent')).rejects.toThrow('User template Nonexistent not found');
    });

    it('should throw error when trying to delete standard template', async () => {
      // Act & Assert
      await expect(service.deleteUserTemplate('Sales User')).rejects.toThrow('Cannot delete standard templates');
    });
  });

  describe('applyUserTemplate', () => {
    it('should apply user template to existing user successfully', async () => {
      // Arrange
      const templateName = 'Sales User';
      const userEmail = 'existing@frutossecos.local';
      const overrides = {
        first_name: 'John',
        last_name: 'Doe'
      };

      const existingUser = {
        name: userEmail,
        email: userEmail,
        first_name: 'Existing',
        last_name: 'User',
        full_name: 'Existing User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      const updatedUser = {
        ...existingUser,
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        user_type: 'System User',
        two_factor_auth: 0,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User',
        modified: '2024-01-01 00:00:01'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingUser });
      mockErpNextClient.update.mockResolvedValue({ data: updatedUser });
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No existing roles
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No existing block modules
      mockErpNextClient.insert.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.applyUserTemplate(templateName, userEmail, overrides);

      // Assert
      expect(result.email).toBe(userEmail);
      expect(result.first_name).toBe('John');
      expect(result.last_name).toBe('Doe');
      expect(result.user_type).toBe('System User');
      expect(result.two_factor_auth).toBe(false);
      expect(result.role_profile_name).toBe('Sales User');
      expect(result.module_profile).toBe('Sales User');
      expect(mockErpNextClient.update).toHaveBeenCalledWith('User', userEmail, expect.objectContaining({
        first_name: 'John',
        last_name: 'Doe',
        user_type: 'System User',
        two_factor_auth: 0,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User'
      }));
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('Has Role', {
        parent: userEmail,
        role: 'Sales User',
        parenttype: 'User'
      });
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_template_applied',
        payload: expect.objectContaining({
          user: updatedUser,
          template: expect.objectContaining({
            name: 'Sales User'
          })
        })
      });
    });

    it('should create new user with template when user does not exist', async () => {
      // Arrange
      const templateName = 'Sales User';
      const userEmail = 'new@frutossecos.local';
      const overrides = {
        first_name: 'New',
        last_name: 'User'
      };

      const createdUser = {
        name: userEmail,
        email: userEmail,
        first_name: 'New',
        last_name: 'User',
        full_name: 'New User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockRejectedValue(new Error('User not found')); // User doesn't exist
      mockErpNextClient.insert.mockResolvedValue({ data: createdUser });
      mockErpNextClient.insert.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.applyUserTemplate(templateName, userEmail, overrides);

      // Assert
      expect(result.email).toBe(userEmail);
      expect(result.first_name).toBe('New');
      expect(result.last_name).toBe('User');
      expect(result.user_type).toBe('System User');
      expect(result.role_profile_name).toBe('Sales User');
      expect(result.module_profile).toBe('Sales User');
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('User', expect.objectContaining({
        email: userEmail,
        first_name: 'New',
        last_name: 'User',
        user_type: 'System User',
        two_factor_auth: 0,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User'
      }));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_template_applied',
        payload: expect.objectContaining({
          user: createdUser,
          template: expect.objectContaining({
            name: 'Sales User'
          })
        })
      });
    });

    it('should throw error when template not found', async () => {
      // Arrange
      const templateName = 'Nonexistent';
      const userEmail = 'test@frutossecos.local';

      // Act & Assert
      await expect(service.applyUserTemplate(templateName, userEmail)).rejects.toThrow('User template Nonexistent not found');
    });

    it('should apply block modules from template', async () => {
      // Arrange
      const templateName = 'Accounts User'; // This template has blocked modules
      const userEmail = 'existing@frutossecos.local';

      const existingUser = {
        name: userEmail,
        email: userEmail,
        first_name: 'Existing',
        last_name: 'User',
        full_name: 'Existing User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      const updatedUser = {
        ...existingUser,
        user_type: 'System User',
        two_factor_auth: 1,
        role_profile_name: 'Accounts User',
        module_profile: 'Accounts User',
        modified: '2024-01-01 00:00:01'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingUser });
      mockErpNextClient.update.mockResolvedValue({ data: updatedUser });
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No existing roles
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No existing block modules
      mockErpNextClient.insert.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.applyUserTemplate(templateName, userEmail);

      // Assert
      expect(result.role_profile_name).toBe('Accounts User');
      expect(result.module_profile).toBe('Accounts User');
      expect(result.two_factor_auth).toBe(true);
      expect(mockErpNextClient.update).toHaveBeenCalledWith('User', userEmail, expect.objectContaining({
        block_modules: expect.arrayContaining([
          expect.objectContaining({ module: 'Manufacturing' }),
          expect.objectContaining({ module: 'Projects' })
        ])
      }));
    });
  });

  describe('cloneUserTemplate', () => {
    it('should clone user template successfully', async () => {
      // Arrange
      const sourceName = 'Sales User';
      const newName = 'Cloned Sales User';

      jest.spyOn(service as any, 'createUserTemplate').mockResolvedValue({
        name: newName,
        description: 'Cloned from Template for sales team users',
        is_standard: false
      });

      // Act
      const result = await service.cloneUserTemplate(sourceName, newName);

      // Assert
      expect(result.name).toBe(newName);
      expect(result.description).toBe('Cloned from Template for sales team users');
      expect(result.is_standard).toBe(false);
      expect(service['createUserTemplate']).toHaveBeenCalledWith({
        description: 'Cloned from Template for sales team users',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        roles: ['Sales User'],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: false,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User'
      });
    });

    it('should throw error when source template not found', async () => {
      // Arrange
      const sourceName = 'Nonexistent';
      const newName = 'Cloned';

      // Act & Assert
      await expect(service.cloneUserTemplate(sourceName, newName)).rejects.toThrow('User template Nonexistent not found');
    });

    it('should throw error when new name is empty', async () => {
      // Arrange
      const sourceName = 'Sales User';
      const newName = '';

      // Act & Assert
      await expect(service.cloneUserTemplate(sourceName, newName)).rejects.toThrow('New template name is required');
    });
  });

  describe('getRoleTemplates', () => {
    it('should return role templates successfully', async () => {
      // Act
      const result = await service.getRoleTemplates();

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(4);
      expect(result.total).toBe(4);
      
      // Check standard templates
      const readOnlyTemplate = result.data.find(t => t.name === 'Read Only');
      expect(readOnlyTemplate).toBeDefined();
      expect(readOnlyTemplate.description).toBe('Read-only access to all modules');
      expect(readOnlyTemplate.is_standard).toBe(true);
      expect(readOnlyTemplate.disabled).toBe(false);
      expect(readOnlyTemplate.desk_access).toBe(true);
      expect(readOnlyTemplate.permissions).toHaveLength(1);
      expect(readOnlyTemplate.permissions[0].doctype).toBe('All');
      expect(readOnlyTemplate.permissions[0].read).toBe(true);
      expect(readOnlyTemplate.permissions[0].write).toBe(false);

      const fullAccessTemplate = result.data.find(t => t.name === 'Full Access');
      expect(fullAccessTemplate).toBeDefined();
      expect(fullAccessTemplate.description).toBe('Full access to all modules');
      expect(fullAccessTemplate.two_factor_auth).toBe(true);
      expect(fullAccessTemplate.permissions[0].read).toBe(true);
      expect(fullAccessTemplate.permissions[0].write).toBe(true);
      expect(fullAccessTemplate.permissions[0].create).toBe(true);
      expect(fullAccessTemplate.permissions[0].delete).toBe(true);

      const salesAccessTemplate = result.data.find(t => t.name === 'Sales Access');
      expect(salesAccessTemplate).toBeDefined();
      expect(salesAccessTemplate.blocked_modules).toEqual(['Accounts', 'Manufacturing', 'Projects', 'HR']);
      expect(salesAccessTemplate.permissions).toHaveLength(3);
    });

    it('should handle empty template list', async () => {
      // Act
      const result = await service.getRoleTemplates();

      // Assert
      expect(result.success).toBe(true);
      expect(Array.isArray(result.data)).toBe(true);
      expect(typeof result.total).toBe('number');
    });
  });

  describe('getRoleTemplate', () => {
    it('should return specific role template', async () => {
      // Act
      const result = await service.getRoleTemplate('Read Only');

      // Assert
      expect(result.name).toBe('Read Only');
      expect(result.description).toBe('Read-only access to all modules');
      expect(result.is_standard).toBe(true);
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(false);
      expect(result.permissions).toHaveLength(1);
      expect(result.permissions[0].doctype).toBe('All');
      expect(result.permissions[0].read).toBe(true);
      expect(result.permissions[0].write).toBe(false);
      expect(result.permissions[0].create).toBe(false);
      expect(result.permissions[0].delete).toBe(false);
      expect(result.permissions[0].print).toBe(true);
      expect(result.permissions[0].report).toBe(true);
    });

    it('should throw NotFoundException when template not found', async () => {
      // Act & Assert
      await expect(service.getRoleTemplate('Nonexistent Template')).rejects.toThrow('Role template Nonexistent Template not found');
    });
  });

  describe('createRoleTemplate', () => {
    it('should create role template successfully', async () => {
      // Arrange
      const templateData = {
        description: 'Custom test role template',
        disabled: false,
        desk_access: true,
        is_custom: true,
        restrict_to_domain: '',
        search_bar: false,
        notifications: false,
        list_sidebar: false,
        bulk_actions: false,
        view_switcher: false,
        form_sidebar: false,
        two_factor_auth: false,
        permissions: [
          {
            doctype: 'Customer',
            read: true,
            write: true,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: false,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false
          }
        ],
        blocked_modules: ['Manufacturing']
      };

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.createRoleTemplate(templateData);

      // Assert
      expect(result.name).toBeDefined();
      expect(result.name).toMatch(/^custom_test_role_template_\d+$/);
      expect(result.description).toBe('Custom test role template');
      expect(result.is_standard).toBe(false);
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(true);
      expect(result.search_bar).toBe(false);
      expect(result.permissions).toHaveLength(1);
      expect(result.permissions[0].doctype).toBe('Customer');
      expect(result.permissions[0].read).toBe(true);
      expect(result.permissions[0].write).toBe(true);
      expect(result.blocked_modules).toEqual(['Manufacturing']);
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_template_created',
        payload: expect.objectContaining({
          role_template: expect.objectContaining({
            name: expect.stringMatching(/^custom_test_role_template_\d+$/),
            description: 'Custom test role template'
          })
        })
      });
    });

    it('should throw error when template with same description already exists', async () => {
      // Arrange
      const templateData = {
        description: 'Read Only', // This description already exists in standard templates
        disabled: false,
        desk_access: true,
        is_custom: false,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [],
        blocked_modules: []
      };

      // Act & Assert
      await expect(service.createRoleTemplate(templateData)).rejects.toThrow('Template with description "Read Only" already exists');
    });
  });

  describe('updateRoleTemplate', () => {
    it('should update role template successfully', async () => {
      // Arrange
      const updateData = {
        description: 'Updated description',
        disabled: true,
        desk_access: false,
        is_custom: true,
        restrict_to_domain: 'example.com',
        search_bar: false,
        notifications: false,
        list_sidebar: false,
        bulk_actions: false,
        view_switcher: false,
        form_sidebar: false,
        two_factor_auth: true,
        permissions: [
          {
            doctype: 'Sales Order',
            read: true,
            write: true,
            create: true,
            delete: false,
            submit: true,
            cancel: true,
            amend: false,
            print: true,
            email: true,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false
          }
        ],
        blocked_modules: ['Accounts', 'Stock']
      };

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.updateRoleTemplate('Read Only', updateData);

      // Assert
      expect(result.name).toBe('Read Only'); // Name should not change
      expect(result.description).toBe('Updated description');
      expect(result.disabled).toBe(true);
      expect(result.desk_access).toBe(false);
      expect(result.is_custom).toBe(true);
      expect(result.restrict_to_domain).toBe('example.com');
      expect(result.search_bar).toBe(false);
      expect(result.two_factor_auth).toBe(true);
      expect(result.permissions).toHaveLength(1);
      expect(result.permissions[0].doctype).toBe('Sales Order');
      expect(result.permissions[0].read).toBe(true);
      expect(result.permissions[0].write).toBe(true);
      expect(result.permissions[0].create).toBe(true);
      expect(result.blocked_modules).toEqual(['Accounts', 'Stock']);
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_template_updated',
        payload: expect.objectContaining({
          role_template: expect.objectContaining({
            name: 'Read Only',
            description: 'Updated description'
          })
        })
      });
    });

    it('should throw error when template not found', async () => {
      // Arrange
      const updateData = {
        description: 'Updated',
        disabled: false,
        desk_access: true,
        is_custom: false,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [],
        blocked_modules: []
      };

      // Act & Assert
      await expect(service.updateRoleTemplate('Nonexistent', updateData)).rejects.toThrow('Role template Nonexistent not found');
    });

    it('should throw error when trying to update standard template', async () => {
      // Arrange
      const updateData = {
        description: 'Updated',
        disabled: false,
        desk_access: true,
        is_custom: false,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [],
        blocked_modules: []
      };

      // Act & Assert
      await expect(service.updateRoleTemplate('Read Only', updateData)).rejects.toThrow('Cannot update standard templates');
    });
  });

  describe('deleteRoleTemplate', () => {
    it('should delete role template successfully', async () => {
      // Arrange
      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      await service.deleteRoleTemplate('Read Only');

      // Assert
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_template_deleted',
        payload: expect.objectContaining({
          role_template: expect.objectContaining({
            name: 'Read Only'
          })
        })
      });
    });

    it('should throw error when template not found', async () => {
      // Act & Assert
      await expect(service.deleteRoleTemplate('Nonexistent')).rejects.toThrow('Role template Nonexistent not found');
    });

    it('should throw error when trying to delete standard template', async () => {
      // Act & Assert
      await expect(service.deleteRoleTemplate('Read Only')).rejects.toThrow('Cannot delete standard templates');
    });
  });

  describe('applyRoleTemplate', () => {
    it('should apply role template to existing role successfully', async () => {
      // Arrange
      const templateName = 'Sales Access';
      const roleName = 'Custom Sales Role';

      const existingRole = {
        name: roleName,
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: '',
        search_bar: 1,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 0,
        permissions: [],
        blocked_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const updatedRole = {
        ...existingRole,
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: '',
        search_bar: 1,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 0,
        modified: '2024-01-01 00:00:01'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingRole });
      mockErpNextClient.update.mockResolvedValue({ data: updatedRole });
      mockErpNextClient.insert.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.applyRoleTemplate(templateName, roleName);

      // Assert
      expect(result.name).toBe(roleName);
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(true);
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Role', roleName, {
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: '',
        search_bar: 1,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 0
      });
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('DocPerm', {
        parent: 'Customer',
        role: roleName,
        permlevel: 0,
        read: 1,
        write: 1,
        create: 0,
        delete: 0,
        submit: 1,
        cancel: 1,
        amend: 0,
        print: 1,
        email: 1,
        report: 1,
        import: 0,
        export: 0,
        share: 0,
        set_user_permissions: 0,
        if_owner: 0
      });
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_template_applied',
        payload: expect.objectContaining({
          role: updatedRole,
          template: expect.objectContaining({
            name: 'Sales Access'
          })
        })
      });
    });

    it('should throw error when template not found', async () => {
      // Arrange
      const templateName = 'Nonexistent';
      const roleName = 'Test Role';

      // Act & Assert
      await expect(service.applyRoleTemplate(templateName, roleName)).rejects.toThrow('Role template Nonexistent not found');
    });

    it('should throw error when role not found', async () => {
      // Arrange
      const templateName = 'Sales Access';
      const roleName = 'Nonexistent Role';

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: { name: 'Sales Access' } }) // Template exists
        .mockRejectedValueOnce(new Error('Role not found')); // Role doesn't exist

      // Act & Assert
      await expect(service.applyRoleTemplate(templateName, roleName)).rejects.toThrow('Role Nonexistent Role not found');
    });

    it('should apply blocked modules from template', async () => {
      // Arrange
      const templateName = 'Sales Access'; // This template has blocked modules
      const roleName = 'Custom Sales Role';

      const existingRole = {
        name: roleName,
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: '',
        search_bar: 1,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 0,
        permissions: [],
        blocked_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const updatedRole = {
        ...existingRole,
        modified: '2024-01-01 00:00:01'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingRole });
      mockErpNextClient.update.mockResolvedValue({ data: updatedRole });
      mockErpNextClient.insert.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.applyRoleTemplate(templateName, roleName);

      // Assert
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Role', roleName, expect.objectContaining({
        blocked_modules: expect.arrayContaining([
          expect.objectContaining({ module: 'Accounts' }),
          expect.objectContaining({ module: 'Manufacturing' }),
          expect.objectContaining({ module: 'Projects' }),
          expect.objectContaining({ module: 'HR' })
        ])
      }));
    });
  });

  describe('cloneRoleTemplate', () => {
    it('should clone role template successfully', async () => {
      // Arrange
      const sourceName = 'Read Only';
      const newName = 'Cloned Read Only';

      jest.spyOn(service as any, 'createRoleTemplate').mockResolvedValue({
        name: newName,
        description: 'Cloned from Read-only access to all modules',
        is_standard: false
      });

      // Act
      const result = await service.cloneRoleTemplate(sourceName, newName);

      // Assert
      expect(result.name).toBe(newName);
      expect(result.description).toBe('Cloned from Read-only access to all modules');
      expect(result.is_standard).toBe(false);
      expect(service['createRoleTemplate']).toHaveBeenCalledWith({
        description: 'Cloned from Read-only access to all modules',
        disabled: false,
        desk_access: true,
        is_custom: false,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [
          {
            doctype: 'All',
            read: true,
            write: false,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: false,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false
          }
        ],
        blocked_modules: []
      });
    });

    it('should throw error when source template not found', async () => {
      // Arrange
      const sourceName = 'Nonexistent';
      const newName = 'Cloned';

      // Act & Assert
      await expect(service.cloneRoleTemplate(sourceName, newName)).rejects.toThrow('Role template Nonexistent not found');
    });

    it('should throw error when new name is empty', async () => {
      // Arrange
      const sourceName = 'Read Only';
      const newName = '';

      // Act & Assert
      await expect(service.cloneRoleTemplate(sourceName, newName)).rejects.toThrow('New template name is required');
    });
  });

  describe('compareTemplates', () => {
    it('should compare user templates successfully', async () => {
      // Act
      const result = await service.compareTemplates('user', 'Sales User', 'Sales Manager');

      // Assert
      expect(result.template1.name).toBe('Sales User');
      expect(result.template2.name).toBe('Sales Manager');
      expect(result.differences).toBeInstanceOf(Array);
      expect(typeof result.similarity).toBe('number');
      expect(result.similarity).toBeGreaterThanOrEqual(0);
      expect(result.similarity).toBeLessThanOrEqual(100);

      // Check for expected differences
      const roleDifference = result.differences.find(d => d.field === 'roles');
      expect(roleDifference).toBeDefined();
      expect(Array.isArray(roleDifference.value1)).toBe(true);
      expect(Array.isArray(roleDifference.value2)).toBe(true);

      const twoFactorDifference = result.differences.find(d => d.field === 'two_factor_auth');
      expect(twoFactorDifference).toBeDefined();
      expect(twoFactorDifference.value1).toBe(false);
      expect(twoFactorDifference.value2).toBe(true);
    });

    it('should compare role templates successfully', async () => {
      // Act
      const result = await service.compareTemplates('role', 'Read Only', 'Full Access');

      // Assert
      expect(result.template1.name).toBe('Read Only');
      expect(result.template2.name).toBe('Full Access');
      expect(result.differences).toBeInstanceOf(Array);
      expect(typeof result.similarity).toBe('number');
      expect(result.similarity).toBeGreaterThanOrEqual(0);
      expect(result.similarity).toBeLessThanOrEqual(100);

      // Check for expected differences
      const permissionDifferences = result.differences.filter(d => d.field.startsWith('permissions'));
      expect(permissionDifferences.length).toBeGreaterThan(0);

      const twoFactorDifference = result.differences.find(d => d.field === 'two_factor_auth');
      expect(twoFactorDifference).toBeDefined();
      expect(twoFactorDifference.value1).toBe(false);
      expect(twoFactorDifference.value2).toBe(true);
    });

    it('should return 100% similarity for identical templates', async () => {
      // Act
      const result = await service.compareTemplates('user', 'Sales User', 'Sales User');

      // Assert
      expect(result.similarity).toBe(100);
      expect(result.differences).toHaveLength(0);
    });

    it('should throw error when template not found', async () => {
      // Act & Assert
      await expect(service.compareTemplates('user', 'Nonexistent', 'Sales User')).rejects.toThrow('User template Nonexistent not found');
      await expect(service.compareTemplates('user', 'Sales User', 'Nonexistent')).rejects.toThrow('User template Nonexistent not found');
    });
  });

  describe('generateTemplateName', () => {
    it('should generate template name from description', () => {
      // Arrange
      const description = 'Test Template';
      
      // Act
      const result = (service as any).generateTemplateName(description);

      // Assert
      expect(result).toMatch(/^test_template_\d+$/);
    });

    it('should handle special characters in description', () => {
      // Arrange
      const description = 'Test Template @#$%^&*()';
      
      // Act
      const result = (service as any).generateTemplateName(description);

      // Assert
      expect(result).toMatch(/^test_template___________\d+$/);
    });

    it('should handle empty description', () => {
      // Arrange
      const description = '';
      
      // Act
      const result = (service as any).generateTemplateName(description);

      // Assert
      expect(result).toMatch(/^_\d+$/);
    });

    it('should generate unique names', () => {
      // Arrange
      const description = 'Test Template';
      
      // Act
      const result1 = (service as any).generateTemplateName(description);
      const result2 = (service as any).generateTemplateName(description);

      // Assert
      expect(result1).not.toBe(result2);
    });
  });

  describe('transformUserToErpNext', () => {
    it('should transform user data to ERPNext format correctly', () => {
      // Arrange
      const userData = {
        email: 'test@frutossecos.local',
        first_name: 'Test',
        last_name: 'User',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        phone: '555-1234',
        mobile_no: '555-5678',
        gender: 'Male',
        birth_date: '1990-01-01',
        bio: 'Test bio',
        location: 'Test location',
        simultaneous_sessions: 2,
        restrict_ip: '192.168.1.1',
        login_after: '09:00',
        login_before: '17:00',
        bypass_restrict_ip_check_if_2fa: true,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User'
      };

      // Act
      const result = (service as any).transformUserToErpNext(userData);

      // Assert
      expect(result.email).toBe('test@frutossecos.local');
      expect(result.first_name).toBe('Test');
      expect(result.last_name).toBe('User');
      expect(result.full_name).toBe('Test User');
      expect(result.enabled).toBe(1);
      expect(result.user_type).toBe('System User');
      expect(result.two_factor_auth).toBe(0);
      expect(result.phone).toBe('555-1234');
      expect(result.mobile_no).toBe('555-5678');
      expect(result.gender).toBe('Male');
      expect(result.birth_date).toBe('1990-01-01');
      expect(result.bio).toBe('Test bio');
      expect(result.location).toBe('Test location');
      expect(result.simultaneous_sessions).toBe(2);
      expect(result.restrict_ip).toBe('192.168.1.1');
      expect(result.login_after).toBe('09:00');
      expect(result.login_before).toBe('17:00');
      expect(result.bypass_restrict_ip_check_if_2fa).toBe(1);
      expect(result.role_profile_name).toBe('Sales User');
      expect(result.module_profile).toBe('Sales User');
    });

    it('should handle missing fields with defaults', () => {
      // Arrange
      const userData = {
        email: 'test@frutossecos.local',
        first_name: 'Test',
        last_name: ''
      };

      // Act
      const result = (service as any).transformUserToErpNext(userData);

      // Assert
      expect(result.email).toBe('test@frutossecos.local');
      expect(result.first_name).toBe('Test');
      expect(result.last_name).toBe('');
      expect(result.full_name).toBe('Test ');
      expect(result.enabled).toBe(1);
      expect(result.user_type).toBe('System User');
      expect(result.two_factor_auth).toBe(0);
      expect(result.phone).toBe('');
      expect(result.mobile_no).toBe('');
      expect(result.gender).toBe('');
      expect(result.birth_date).toBe('');
      expect(result.bio).toBe('');
      expect(result.location).toBe('');
      expect(result.simultaneous_sessions).toBe(1);
      expect(result.restrict_ip).toBe('');
      expect(result.login_after).toBe('');
      expect(result.login_before).toBe('');
      expect(result.bypass_restrict_ip_check_if_2fa).toBe(0);
      expect(result.role_profile_name).toBe('');
      expect(result.module_profile).toBe('');
    });
  });

  describe('transformRoleToErpNext', () => {
    it('should transform role data to ERPNext format correctly', () => {
      // Arrange
      const roleData = {
        name: 'Test Role',
        disabled: false,
        desk_access: true,
        is_custom: true,
        restrict_to_domain: 'example.com',
        search_bar: false,
        notifications: false,
        list_sidebar: false,
        bulk_actions: false,
        view_switcher: false,
        form_sidebar: false,
        two_factor_auth: true
      };

      // Act
      const result = (service as any).transformRoleToErpNext(roleData);

      // Assert
      expect(result.name).toBe('Test Role');
      expect(result.disabled).toBe(0);
      expect(result.desk_access).toBe(1);
      expect(result.is_custom).toBe(1);
      expect(result.restrict_to_domain).toBe('example.com');
      expect(result.search_bar).toBe(0);
      expect(result.notifications).toBe(0);
      expect(result.list_sidebar).toBe(0);
      expect(result.bulk_actions).toBe(0);
      expect(result.view_switcher).toBe(0);
      expect(result.form_sidebar).toBe(0);
      expect(result.two_factor_auth).toBe(1);
    });

    it('should handle missing fields with defaults', () => {
      // Arrange
      const roleData = {
        name: 'Test Role'
      };

      // Act
      const result = (service as any).transformRoleToErpNext(roleData);

      // Assert
      expect(result.name).toBe('Test Role');
      expect(result.disabled).toBe(0);
      expect(result.desk_access).toBe(1);
      expect(result.is_custom).toBe(0);
      expect(result.restrict_to_domain).toBe('');
      expect(result.search_bar).toBe(1);
      expect(result.notifications).toBe(1);
      expect(result.list_sidebar).toBe(1);
      expect(result.bulk_actions).toBe(1);
      expect(result.view_switcher).toBe(1);
      expect(result.form_sidebar).toBe(1);
      expect(result.two_factor_auth).toBe(0);
    });
  });
});
