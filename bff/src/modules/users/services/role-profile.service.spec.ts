import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { RoleProfileService } from '../services/role-profile.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';
import { RoleProfile, ApiResponse, CreateRoleProfileDtoType, UpdateRoleProfileDtoType } from '../interfaces/user-interfaces';

/**
 * Role Profile Service Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para RoleProfileService
 * Cobertura de CRUD, asignación automática y validaciones
 */
describe('RoleProfileService', () => {
  let service: RoleProfileService;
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
        RoleProfileService,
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

    service = module.get<RoleProfileService>(RoleProfileService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock ERPNext client
    (service as any).erpNextClient = mockErpNextClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getRoleProfiles', () => {
    it('should return role profiles successfully', async () => {
      // Arrange
      const mockProfiles = [
        {
          name: 'Sales Manager',
          role_profile_name: 'Sales Manager',
          disabled: 0,
          is_standard: 1,
          description: 'Complete access to sales operations',
          roles: [{ role: 'Sales Manager' }, { role: 'Sales User' }],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        },
        {
          name: 'Accounts Manager',
          role_profile_name: 'Accounts Manager',
          disabled: 0,
          is_standard: 1,
          description: 'Complete access to accounting operations',
          roles: [{ role: 'Accounts Manager' }, { role: 'Accounts User' }],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        }
      ];

      mockErpNextClient.get.mockResolvedValue({
        data: mockProfiles
      });

      // Act
      const result = await service.getRoleProfiles();

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(result.data[0].name).toBe('Sales Manager');
      expect(result.data[0].disabled).toBe(false);
      expect(result.data[0].is_standard).toBe(true);
      expect(result.total).toBe(2);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Role Profile', {
        fields: ['*'],
        order_by: 'role_profile_name asc'
      });
    });

    it('should apply filters correctly', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [] });

      // Act
      await service.getRoleProfiles({
        disabled: false,
        is_standard: true,
        limit: 10,
        offset: 0
      });

      // Assert
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Role Profile', {
        fields: ['*'],
        order_by: 'role_profile_name asc',
        filters: [['disabled', '=', 0]],
        limit_page_length: 10,
        start: 0
      });
    });

    it('should handle errors gracefully', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Database error'));

      // Act & Assert
      await expect(service.getRoleProfiles()).rejects.toThrow('Database error');
    });
  });

  describe('getRoleProfile', () => {
    it('should return specific role profile', async () => {
      // Arrange
      const mockProfile = {
        name: 'Sales Manager',
        role_profile_name: 'Sales Manager',
        disabled: 0,
        is_standard: 1,
        description: 'Complete access to sales operations',
        roles: [{ role: 'Sales Manager' }, { role: 'Sales User' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: mockProfile }) // First call for profile
        .mockResolvedValueOnce({ data: [{ role: 'Sales Manager' }, { role: 'Sales User' }] }); // Second call for roles

      // Act
      const result = await service.getRoleProfile('Sales Manager');

      // Assert
      expect(result.name).toBe('Sales Manager');
      expect(result.roles).toHaveLength(2);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Role Profile', 'Sales Manager', {
        fields: ['*']
      });
    });

    it('should throw NotFoundException when profile not found', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Not found'));

      // Act & Assert
      await expect(service.getRoleProfile('Nonexistent')).rejects.toThrow('Role profile Nonexistent not found');
    });
  });

  describe('createRoleProfile', () => {
    it('should create role profile successfully', async () => {
      // Arrange
      const profileData: CreateRoleProfileDtoType = {
        role_profile_name: 'Test Profile',
        description: 'Test description',
        disabled: false,
        is_standard: false,
        roles: ['Sales User']
      };

      const createdProfile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockResolvedValue({ data: createdProfile });

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.createRoleProfile(profileData);

      // Assert
      expect(result.name).toBe('Test Profile');
      expect(result.disabled).toBe(false);
      expect(result.is_standard).toBe(false);
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('Role Profile', {
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: ['Sales User']
      });
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_profile_created',
        payload: expect.objectContaining({
          role_profile: expect.objectContaining({ name: 'Test Profile' })
        })
      });
      expect(cacheService.delete).toHaveBeenCalledWith('role_profiles:list');
    });

    it('should throw error when profile name already exists', async () => {
      // Arrange
      const profileData: CreateRoleProfileDtoType = {
        role_profile_name: 'Existing Profile',
        description: 'Test',
        disabled: false,
        is_standard: false,
        roles: []
      };

      mockErpNextClient.get.mockResolvedValue({ data: [{ name: 'Existing Profile' }] });

      // Act & Assert
      await expect(service.createRoleProfile(profileData)).rejects.toThrow('Role profile Existing Profile already exists');
    });
  });

  describe('updateRoleProfile', () => {
    it('should update role profile successfully', async () => {
      // Arrange
      const updateData: UpdateRoleProfileDtoType = {
        role_profile_name: 'Updated Profile',
        description: 'Updated description',
        disabled: true,
        is_standard: false,
        roles: ['Sales Manager']
      };

      const existingProfile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const updatedProfile = {
        ...existingProfile,
        role_profile_name: 'Updated Profile',
        description: 'Updated description',
        disabled: 1,
        modified: '2024-01-01 00:00:01'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingProfile });
      mockErpNextClient.update.mockResolvedValue({ data: updatedProfile });

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.updateRoleProfile('Test Profile', updateData);

      // Assert
      expect(result.role_profile_name).toBe('Updated Profile');
      expect(result.disabled).toBe(true);
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Role Profile', 'Test Profile', {
        role_profile_name: 'Updated Profile',
        disabled: 1,
        is_standard: 0,
        description: 'Updated description',
        roles: ['Sales Manager']
      });
      expect(cacheService.delete).toHaveBeenCalledWith('role_profiles:list');
      expect(cacheService.delete).toHaveBeenCalledWith('role_profile:Test Profile');
    });

    it('should throw error when profile not found', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Not found'));

      // Act & Assert
      await expect(service.updateRoleProfile('Nonexistent', {})).rejects.toThrow('Role profile Nonexistent not found');
    });
  });

  describe('deleteRoleProfile', () => {
    it('should delete role profile successfully', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingProfile });
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No users assigned
      mockErpNextClient.delete.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.deleteRoleProfile('Test Profile');

      // Assert
      expect(mockErpNextClient.delete).toHaveBeenCalledWith('Role Profile', 'Test Profile');
      expect(cacheService.delete).toHaveBeenCalledWith('role_profiles:list');
      expect(cacheService.delete).toHaveBeenCalledWith('role_profile:Test Profile');
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_profile_deleted',
        payload: expect.objectContaining({
          role_profile: expect.objectContaining({ name: 'Test Profile' })
        })
      });
    });

    it('should throw error when trying to delete standard profile', async () => {
      // Arrange
      const standardProfile = {
        name: 'Sales Manager',
        role_profile_name: 'Sales Manager',
        disabled: 0,
        is_standard: 1,
        description: 'Standard profile',
        roles: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: standardProfile });

      // Act & Assert
      await expect(service.deleteRoleProfile('Sales Manager')).rejects.toThrow('Cannot delete standard role profiles');
    });

    it('should throw error when profile has assigned users', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingProfile })
        .mockResolvedValueOnce({ data: [{ email: 'user1@frutossecos.local' }, { email: 'user2@frutossecos.local' }] });

      // Act & Assert
      await expect(service.deleteRoleProfile('Test Profile')).rejects.toThrow('Cannot delete role profile Test Profile. It is assigned to 2 users');
    });
  });

  describe('addRoleToProfile', () => {
    it('should add role to profile successfully', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [{ role: 'Sales User' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingProfile });
      mockErpNextClient.get.mockResolvedValue({ data: { name: 'Sales Manager' } }); // Role exists
      mockErpNextClient.update.mockResolvedValue({ data: existingProfile });

      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.addRoleToProfile('Test Profile', 'Sales Manager');

      // Assert
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Role Profile', 'Test Profile', expect.objectContaining({
        roles: expect.arrayContaining([{ role: 'Sales User' }, { role: 'Sales Manager' }])
      }));
    });

    it('should throw error when role does not exist', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingProfile })
        .mockRejectedValueOnce(new Error('Role not found'));

      // Act & Assert
      await expect(service.addRoleToProfile('Test Profile', 'Nonexistent Role')).rejects.toThrow('Role Nonexistent Role not found');
    });

    it('should not add role if already exists in profile', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [{ role: 'Sales User' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingProfile })
        .mockResolvedValueOnce({ data: { name: 'Sales User' } }); // Role exists

      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.addRoleToProfile('Test Profile', 'Sales User');

      // Assert
      expect(mockErpNextClient.update).not.toHaveBeenCalled();
    });
  });

  describe('removeRoleFromProfile', () => {
    it('should remove role from profile successfully', async () => {
      // Arrange
      const existingProfile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [{ role: 'Sales User' }, { role: 'Sales Manager' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingProfile });
      mockErpNextClient.update.mockResolvedValue({ data: existingProfile });

      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.removeRoleFromProfile('Test Profile', 'Sales User');

      // Assert
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Role Profile', 'Test Profile', expect.objectContaining({
        roles: expect.arrayContaining([{ role: 'Sales Manager' }])
      }));
    });
  });

  describe('assignRoleProfileToUser', () => {
    it('should assign role profile to user successfully', async () => {
      // Arrange
      const profile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [{ role: 'Sales User' }, { role: 'Sales Manager' }],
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

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: profile }) // Get profile
        .mockResolvedValueOnce({ data: existingUser }) // Get user
        .mockResolvedValue({ data: [] }); // No existing roles
      mockErpNextClient.update.mockResolvedValue({ data: existingUser });
      mockErpNextClient.insert.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.assignRoleProfileToUser('user1@frutossecos.local', 'Test Profile');

      // Assert
      expect(mockErpNextClient.insert).toHaveBeenCalledTimes(2); // Two roles assigned
      expect(mockErpNextClient.update).toHaveBeenCalledWith('User', 'user1@frutossecos.local', {
        role_profile_name: 'Test Profile'
      });
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'role_profile_assigned',
        payload: expect.objectContaining({
          user: expect.objectContaining({ email: 'user1@frutossecos.local' }),
          role_profile: profile
        })
      });
    });

    it('should throw error when profile not found', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Profile not found'));

      // Act & Assert
      await expect(service.assignRoleProfileToUser('user1@frutossecos.local', 'Nonexistent')).rejects.toThrow('Role profile Nonexistent not found');
    });
  });

  describe('cloneRoleProfile', () => {
    it('should clone role profile successfully', async () => {
      // Arrange
      const sourceProfile = {
        name: 'Source Profile',
        role_profile_name: 'Source Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Source description',
        roles: [{ role: 'Sales User' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const clonedProfile = {
        ...sourceProfile,
        name: 'Cloned Profile',
        role_profile_name: 'Cloned Profile'
      };

      mockErpNextClient.get.mockResolvedValue({ data: sourceProfile });
      mockErpNextClient.insert.mockResolvedValue({ data: clonedProfile });

      // Act
      const result = await service.cloneRoleProfile('Source Profile', 'Cloned Profile');

      // Assert
      expect(result.name).toBe('Cloned Profile');
      expect(result.roles).toEqual(sourceProfile.roles);
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('Role Profile', {
        role_profile_name: 'Cloned Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Cloned from Source Profile',
        roles: ['Sales User']
      });
    });
  });

  describe('applyRoleProfileToUsers', () => {
    it('should apply role profile to multiple users successfully', async () => {
      // Arrange
      const profile = {
        name: 'Test Profile',
        role_profile_name: 'Test Profile',
        disabled: 0,
        is_standard: 0,
        description: 'Test description',
        roles: [{ role: 'Sales User' }],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const users = ['user1@frutossecos.local', 'user2@frutossecos.local'];

      mockErpNextClient.get.mockResolvedValue({ data: profile });
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No existing roles
      mockErpNextClient.update.mockResolvedValue({ data: {} });
      mockErpNextClient.insert.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.applyRoleProfileToUsers('Test Profile', users);

      // Assert
      expect(result.successful).toEqual(users);
      expect(result.failed).toHaveLength(0);
      expect(mockErpNextClient.insert).toHaveBeenCalledTimes(users.length * 2); // 2 roles per user
    });

    it('should handle failures gracefully', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Profile not found'));

      const users = ['user1@frutossecos.local', 'user2@frutossecos.local'];

      // Act
      const result = await service.applyRoleProfileToUsers('Test Profile', users);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(2);
      expect(result.failed[0].email).toBe('user1@frutossecos.local');
      expect(result.failed[0].error).toBeDefined();
    });
  });

  describe('createStandardRoleProfiles', () => {
    it('should create standard role profiles', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No existing profiles
      mockErpNextClient.insert.mockResolvedValue({ data: {} });

      jest.spyOn(service as any, 'createRoleProfile').mockResolvedValue({});

      // Act
      await service.createStandardRoleProfiles();

      // Assert
      expect(service['createRoleProfile']).toHaveBeenCalledTimes(5); // 5 standard profiles
    });

    it('should skip existing standard profiles', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [{ name: 'Sales Manager' }] }); // Profile exists
      mockErpNextClient.insert.mockResolvedValue({ data: {} });

      jest.spyOn(service as any, 'createRoleProfile').mockRejectedValue(new Error('already exists'));

      // Act
      await service.createStandardRoleProfiles();

      // Assert
      // Should not throw error for existing profiles
      expect(service['createRoleProfile']).toHaveBeenCalled();
    });
  });
});
