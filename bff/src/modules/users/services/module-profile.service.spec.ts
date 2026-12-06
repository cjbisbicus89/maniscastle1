import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { ModuleProfileService } from '../services/module-profile.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';
import { ModuleProfile, ApiResponse, CreateModuleProfileDtoType, UpdateModuleProfileDtoType } from '../interfaces/user-interfaces';

/**
 * Module Profile Service Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para ModuleProfileService
 * Cobertura de CRUD, gestión de módulos y validaciones
 */
describe('ModuleProfileService', () => {
  let service: ModuleProfileService;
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
        ModuleProfileService,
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

    service = module.get<ModuleProfileService>(ModuleProfileService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock ERPNext client
    (service as any).erpNextClient = mockErpNextClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getModuleProfiles', () => {
    it('should return module profiles successfully', async () => {
      // Arrange
      const mockProfiles = [
        {
          name: 'Sales User',
          module_profile_name: 'Sales User',
          disabled: 0,
          is_standard: 1,
          description: 'Access to sales modules',
          modules: [{ name: 'Selling' }, { name: 'CRM' }],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        },
        {
          name: 'Accounts User',
          module_profile_name: 'Accounts User',
          disabled: 0,
          is_standard: 1,
          description: 'Access to accounting modules',
          modules: [{ name: 'Accounts' }],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        }
      ];

      mockErpNextClient.get.mockResolvedValue({
        data: mockProfiles
      });

      // Act
      const result = await service.getModuleProfiles();

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(result.data[0].name).toBe('Sales User');
      expect(result.data[0].disabled).toBe(false);
      expect(result.data[0].is_standard).toBe(true);
      expect(result.total).toBe(2);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Module Profile', {
        fields: ['*'],
        order_by: 'module_profile_name asc'
      });
    });

    it('should apply filters correctly', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [] });

      // Act
      await service.getModuleProfiles({
        disabled: false,
        is_standard: true,
        limit: 10,
        offset: 0
      });

      // Assert
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Module Profile', {
        fields: ['*'],
        order_by: 'module_profile_name asc',
        filters: [['disabled', '=', 0]],
        limit_page_length: 10,
        start: 0
      });
    });

    it('should handle errors gracefully', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Database error'));

      // Act & Assert
      await expect(service.getModuleProfiles()).rejects.toThrow('Database error');
    });
  });

  describe('getModuleProfile', () => {
    it('should return specific module profile', async () => {
      // Arrange
      const mockProfile = {
        name: 'Sales User',
        module_profile_name: 'Sales User',
        disabled: 0,
        is_standard: 1,
        description: 'Access to sales modules',
        modules: [{ name: 'Selling' }, { name: 'CRM' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: mockProfile }) // First call for profile
        .mockResolvedValueOnce({ data: [{ name: 'Selling' }, { name: 'CRM' }] }); // Second call for modules

      // Act
      const result = await service.getModuleProfile('Sales User');

      // Assert
      expect(result.name).toBe('Sales User');
      expect(result.modules).toHaveLength(2);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Module Profile', 'Sales User', {
        fields: ['*']
      });
    });

    it('should throw NotFoundException when profile not found', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Not found'));

      // Act & Assert
      await expect(service.getModuleProfile('Nonexistent')).rejects.toThrow('Module profile Nonexistent not found');
    });
  });

  describe('createModuleProfile', () => {
    it('should create module profile successfully', async () => {
      // Arrange
      const profileData: CreateModuleProfileDtoType = {
        module_profile_name: 'Test Profile',
        description: 'Test description',
        disabled: false,
        is_standard: false,
        modules: ['Selling', 'CRM']
      };

      const createdProfile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockResolvedValue({ data: createdProfile });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.createModuleProfile(profileData);

      // Assert
      expect(result.name).toBe('Test Profile');
      expect(result.disabled).toBe(false);
      expect(result.is_standard).toBe(false);
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('Module Profile', {
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: ['Selling', 'CRM']
      });
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'module_profile_created',
        payload: expect.objectContaining({
          module_profile: expect.objectContaining({ name: 'Test Profile' })
        })
      });
      expect(cacheService.delete).toHaveBeenCalledWith('module_profiles:list');
    });

    it('should throw error when profile name already exists', async () => {
      // Arrange
      const profileData: CreateModuleProfileDtoType = {
        module_profile_name: 'Existing Profile',
        description: 'Test',
        disabled: false,
        is_standard: false,
        modules: []
      };

      mockErpNextClient.get.mockResolvedValue({ data: [{ name: 'Existing Profile' }] });

      // Act & Assert
      await expect(service.createModuleProfile(profileData)).rejects.toThrow('Module profile Existing Profile already exists');
    });

    it('should validate that modules exist', async () => {
      // Arrange
      const profileData: CreateModuleProfileDtoType = {
        module_profile_name: 'Test Profile',
        description: 'Test',
        disabled: false,
        is_standard: false,
        modules: ['Nonexistent Module']
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.get.mockRejectedValue(new Error('Module not found')); // Module doesn't exist

      // Act & Assert
      await expect(service.createModuleProfile(profileData)).rejects.toThrow('Module Nonexistent Module not found');
    });
  });

  describe('updateModuleProfile', () => {
    it('should update module profile successfully', async () => {
      // Arrange
      const updateData: UpdateModuleProfileDtoType = {
        module_profile_name: 'Updated Profile',
        description: 'Updated description',
        disabled: true,
        is_standard: false,
        modules: ['Accounts', 'Stock']
      };

      const existingProfile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const updatedProfile = {
        ...existingProfile,
        module_profile_name: 'Updated Profile',
        description: 'Updated description',
        disabled: 1,
        modified: '2024-01-01 00:00:01'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingProfile });
      mockErpNextClient.update.mockResolvedValue({ data: updatedProfile });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.updateModuleProfile('Test Profile', updateData);

      // Assert
      expect(result.module_profile_name).toBe('Updated Profile');
      expect(result.disabled).toBe(true);
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Module Profile', 'Test Profile', {
        module_profile_name: 'Updated Profile',
        disabled: 1,
        is_standard: 0,
        description: 'Updated description',
        modules: ['Accounts', 'Stock']
      });
      expect(cacheService.delete).toHaveBeenCalledWith('module_profiles:list');
      expect(cacheService.delete).toHaveBeenCalledWith('module_profile:Test Profile');
    });

    it('should throw error when profile not found', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Not found'));

      // Act & Assert
      await expect(service.updateModuleProfile('Nonexistent', {})).rejects.toThrow('Module profile Nonexistent not found');
    });
  });

  describe('deleteModuleProfile', () => {
    it('should delete module profile successfully', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingProfile });
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No users assigned
      mockErpNextClient.delete.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.deleteModuleProfile('Test Profile');

      // Assert
      expect(mockErpNextClient.delete).toHaveBeenCalledWith('Module Profile', 'Test Profile');
      expect(cacheService.delete).toHaveBeenCalledWith('module_profiles:list');
      expect(cacheService.delete).toHaveBeenCalledWith('module_profile:Test Profile');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'module_profile_deleted',
        payload: expect.objectContaining({
          module_profile: expect.objectContaining({ name: 'Test Profile' })
        })
      });
    });

    it('should throw error when trying to delete standard profile', async () => {
      // Arrange
      const standardProfile = {
        name: 'Sales User',
        module_profile_name: 'Sales User',
        disabled: 0,
        is_standard: 1,
        description: 'Standard profile',
        modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: standardProfile });

      // Act & Assert
      await expect(service.deleteModuleProfile('Sales User')).rejects.toThrow('Cannot delete standard module profiles');
    });

    it('should throw error when profile has assigned users', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingProfile })
        .mockResolvedValueOnce({ data: [{ email: 'user1@frutossecos.local' }, { email: 'user2@frutossecos.local' }] });

      // Act & Assert
      await expect(service.deleteModuleProfile('Test Profile')).rejects.toThrow('Cannot delete module profile Test Profile. It is assigned to 2 users');
    });
  });

  describe('addModuleToProfile', () => {
    it('should add module to profile successfully', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [{ name: 'Selling' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingProfile });
      mockErpNextClient.get.mockResolvedValue({ data: { name: 'Accounts' } }); // Module exists
      mockErpNextClient.update.mockResolvedValue({ data: existingProfile });

      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.addModuleToProfile('Test Profile', 'Accounts');

      // Assert
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Module Profile', 'Test Profile', expect.objectContaining({
        modules: expect.arrayContaining([{ name: 'Selling' }, { name: 'Accounts' }])
      }));
    });

    it('should throw error when module does not exist', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingProfile })
        .mockRejectedValueOnce(new Error('Module not found'));

      // Act & Assert
      await expect(service.addModuleToProfile('Test Profile', 'Nonexistent Module')).rejects.toThrow('Module Nonexistent Module not found');
    });

    it('should not add module if already exists in profile', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [{ name: 'Selling' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingProfile })
        .mockResolvedValueOnce({ data: { name: 'Selling' } }); // Module exists

      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.addModuleToProfile('Test Profile', 'Selling');

      // Assert
      expect(mockErpNextClient.update).not.toHaveBeenCalled();
    });
  });

  describe('removeModuleFromProfile', () => {
    it('should remove module from profile successfully', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [{ name: 'Selling' }, { name: 'Accounts' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingProfile });
      mockErpNextClient.update.mockResolvedValue({ data: existingProfile });

      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.removeModuleFromProfile('Test Profile', 'Selling');

      // Assert
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Module Profile', 'Test Profile', expect.objectContaining({
        modules: expect.arrayContaining([{ name: 'Accounts' }])
      }));
    });
  });

  describe('assignModuleProfileToUser', () => {
    it('should assign module profile to user successfully', async () => {
      // Arrange
      const profile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [{ name: 'Selling' }, { name: 'CRM' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const existingUser = {
        name: 'user1@frutossecos.local',
        email: 'user1@frutossecos.local',
        first_name: 'User',
        last_name: 'One',
        enabled: 1,
        user_type: 'System User'
      };

      const allModules = ['Selling', 'CRM', 'Accounts', 'Stock', 'Manufacturing'];

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: profile }) // Get profile
        .mockResolvedValueOnce({ data: existingUser }) // Get user
        .mockResolvedValueOnce({ data: allModules.map(m => ({ name: m })) }) // Get all modules
        .mockResolvedValue({ data: [] }); // No existing blocked modules
      mockErpNextClient.update.mockResolvedValue({ data: existingUser });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.assignModuleProfileToUser('user1@frutossecos.local', 'Test Profile');

      // Assert
      expect(mockErpNextClient.update).toHaveBeenCalledWith('User', 'user1@frutossecos.local', {
        module_profile: 'Test Profile'
      });
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'module_profile_assigned',
        payload: expect.objectContaining({
          user: expect.objectContaining({ email: 'user1@frutossecos.local' }),
          module_profile: profile
        })
      });
    });

    it('should block modules not in profile', async () => {
      // Arrange
      const profile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [{ name: 'Selling' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const existingUser = {
        name: 'user1@frutossecos.local',
        email: 'user1@frutossecos.local',
        first_name: 'User',
        last_name: 'One',
        enabled: 1,
        user_type: 'System User'
      };

      const allModules = ['Selling', 'CRM', 'Accounts', 'Stock'];

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: profile }) // Get profile
        .mockResolvedValueOnce({ data: existingUser }) // Get user
        .mockResolvedValueOnce({ data: allModules.map(m => ({ name: m })) }) // Get all modules
        .mockResolvedValue({ data: [] }); // No existing blocked modules
      mockErpNextClient.update.mockResolvedValue({ data: existingUser });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.assignModuleProfileToUser('user1@frutossecos.local', 'Test Profile');

      // Assert
      expect(mockErpNextClient.update).toHaveBeenCalledWith('User', 'user1@frutossecos.local', {
        module_profile: 'Test Profile',
        block_modules: expect.arrayContaining([
          expect.objectContaining({ module: 'CRM' }),
          expect.objectContaining({ module: 'Accounts' }),
          expect.objectContaining({ module: 'Stock' })
        ])
      });
    });

    it('should throw error when profile not found', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Profile not found'));

      // Act & Assert
      await expect(service.assignModuleProfileToUser('user1@frutossecos.local', 'Nonexistent')).rejects.toThrow('Module profile Nonexistent not found');
    });
  });

  describe('cloneModuleProfile', () => {
    it('should clone module profile successfully', async () => {
      // Arrange
      const sourceProfile = {
        name: 'Source Profile',
        module_profile_name: 'Source Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Source description',
        modules: [{ name: 'Selling' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const clonedProfile = {
        ...sourceProfile,
        name: 'Cloned Profile',
        module_profile_name: 'Cloned Profile'
      };

      mockErpNextClient.get.mockResolvedValue({ data: sourceProfile });
      mockErpNextClient.insert.mockResolvedValue({ data: clonedProfile });

      // Act
      const result = await service.cloneModuleProfile('Source Profile', 'Cloned Profile');

      // Assert
      expect(result.name).toBe('Cloned Profile');
      expect(result.modules).toEqual(sourceProfile.modules);
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('Module Profile', {
        module_profile_name: 'Cloned Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Cloned from Source Profile',
        modules: ['Selling']
      });
    });
  });

  describe('applyModuleProfileToUsers', () => {
    it('should apply module profile to multiple users successfully', async () => {
      // Arrange
      const profile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [{ name: 'Selling' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const users = ['user1@frutossecos.local', 'user2@frutossecos.local'];

      const allModules = ['Selling', 'CRM', 'Accounts'];

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: profile }) // Get profile
        .mockResolvedValueOnce({ data: allModules.map(m => ({ name: m })) }) // Get all modules
        .mockResolvedValueOnce({ data: [] }) // No existing blocked modules
        .mockResolvedValueOnce({ data: {} }) // User exists
        .mockResolvedValue({ data: [] }); // No existing blocked modules for each user
      mockErpNextClient.update.mockResolvedValue({ data: {} });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.applyModuleProfileToUsers('Test Profile', users);

      // Assert
      expect(result.successful).toEqual(users);
      expect(result.failed).toHaveLength(0);
      expect(mockErpNextClient.update).toHaveBeenCalledTimes(users.length * 2); // 2 updates per user (module_profile + block_modules)
    });

    it('should handle failures gracefully', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Profile not found'));

      const users = ['user1@frutossecos.local', 'user2@frutossecos.local'];

      // Act
      const result = await service.applyModuleProfileToUsers('Test Profile', users);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(2);
      expect(result.failed[0].email).toBe('user1@frutossecos.local');
      expect(result.failed[0].error).toBeDefined();
    });
  });

  describe('getEffectiveMenuFromProfile', () => {
    it('should return effective menu from profile', async () => {
      // Arrange
      const profile = {
        name: 'Test Profile',
        module_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        modules: [{ name: 'Selling' }, { name: 'CRM' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const pages = [
        { name: 'Sales Order', title: 'Sales Order', module: 'Selling' },
        { name: 'Customer', title: 'Customer', module: 'CRM' }
      ];

      const reports = [
        { name: 'Sales Report', report_name: 'Sales Report', module: 'Selling' },
        { name: 'Customer Report', report_name: 'Customer Report', module: 'CRM' }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: profile });
      mockErpNextClient.get
        .mockResolvedValueOnce({ data: pages }) // Get pages
        .mockResolvedValueOnce({ data: reports }); // Get reports

      // Act
      const result = await service.getEffectiveMenuFromProfile('Test Profile');

      // Assert
      expect(result.modules).toEqual(['Selling', 'CRM']);
      expect(result.pages).toEqual(pages);
      expect(result.reports).toEqual(reports);
    });

    it('should return empty arrays when profile has no modules', async () => {
      // Arrange
      const profile = {
        name: 'Empty Profile',
        module_profile_name: 'Empty Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Empty profile',
        modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: profile });
      mockErpNextClient.get
        .mockResolvedValueOnce({ data: [] }) // Get pages
        .mockResolvedValueOnce({ data: [] }); // Get reports

      // Act
      const result = await service.getEffectiveMenuFromProfile('Empty Profile');

      // Assert
      expect(result.modules).toEqual([]);
      expect(result.pages).toEqual([]);
      expect(result.reports).toEqual([]);
    });
  });

  describe('createStandardModuleProfiles', () => {
    it('should create standard module profiles', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No existing profiles
      mockErpNextClient.insert.mockResolvedValue({ data: {} });

      jest.spyOn(service as any, 'createModuleProfile').mockResolvedValue({});

      // Act
      await service.createStandardModuleProfiles();

      // Assert
      expect(service['createModuleProfile']).toHaveBeenCalledTimes(7); // 7 standard profiles
    });

    it('should skip existing standard profiles', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [{ name: 'Sales User' }] }); // Profile exists
      mockErpNextClient.insert.mockResolvedValue({ data: {} });

      jest.spyOn(service as any, 'createModuleProfile').mockRejectedValue(new Error('already exists'));

      // Act
      await service.createStandardModuleProfiles();

      // Assert
      // Should not throw error for existing profiles
      expect(service['createModuleProfile']).toHaveBeenCalled();
    });
  });
});
