import { Test, TestingModule } from '@nestjs/testing';
import { HttpModule } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { UserManagementService } from '../services/user-management.service';
import { EventBusService } from '../../events/event-bus.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { CreateUserDtoType, UpdateUserDtoType, UserFiltersDtoType } from '../dto/user-validation.dto';

/**
 * Integration Tests - User Management Service
 * Verifier Agent Implementation
 * 
 * Tests de integración con mock de ERPNext
 * Cobertura de todos los endpoints y validaciones
 */
describe('UserManagementService Integration', () => {
  let service: UserManagementService;
  let eventBus: EventBusService;
  let erpNextClient: ErpNextClientService;
  let configService: ConfigService;
  let module: TestingModule;

  // Mock de ERPNext Client
  const mockErpNextClient = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    call: jest.fn()
  };

  // Mock de EventBus
  const mockEventBus = {
    publishUserEvent: jest.fn(),
    subscribeToUserEvents: jest.fn()
  };

  // Mock de ConfigService
  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config = {
        'ERPNEXT_API_URL': 'http://localhost:8000',
        'NATS_URL': 'nats://localhost:4222',
        'CACHE_TTL': 3600,
        'CACHE_KEY_PREFIX': 'erp:'
      };
      return config[key];
    })
  };

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [HttpModule],
      providers: [
        UserManagementService,
        EventBusService,
        ErpNextClientService,
        ConfigService,
      ],
    })
    .overrideProvider(ConfigService)
    .useValue(mockConfigService)
    .overrideProvider(ErpNextClientService)
    .useValue(mockErpNextClient)
    .overrideProvider(EventBusService)
    .useValue(mockEventBus)
    .compile();

    service = module.get<UserManagementService>(UserManagementService);
    eventBus = module.get<EventBusService>(EventBusService);
    erpNextClient = module.get<ErpNextClientService>(ErpNextClientService);
    configService = module.get<ConfigService>(ConfigService);

    // Reset mocks
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await module.close();
  });

  describe(' getUsers() - PERF-001', () => {
    it('should return users list in < 2s with 1000 users', async () => {
      const startTime = Date.now();
      
      // Mock de 1000 usuarios
      const mockUsers = Array.from({ length: 1000 }, (_, i) => ({
        name: `user${i}@test.com`,
        email: `user${i}@test.com`,
        first_name: `User ${i}`,
        last_name: 'Test',
        full_name: `User ${i} Test`,
        user_type: 'System User',
        enabled: true,
        roles: [{ parent: `user${i}@test.com`, role: 'Employee', parenttype: 'User' }],
        creation: new Date().toISOString(),
        modified: new Date().toISOString(),
        docstatus: 0
      }));

      mockErpNextClient.get.mockResolvedValue({
        data: mockUsers
      });

      const result = await service.getUsers({ limit: 1000, offset: 0 });

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(2000); // < 2s requirement
      expect(result.data).toHaveLength(1000);
      expect(result.total).toBe(1000);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('User', {
        filters: expect.any(Object),
        fields: ['*'],
        limit_page_length: 1000,
        start: 0
      });
    });
  });

  describe('getUser() - Integration Test', () => {
    it('should get user by email', async () => {
      const mockUser = {
        name: 'test@example.com',
        email: 'test@example.com',
        first_name: 'Test',
        last_name: 'User',
        full_name: 'Test User',
        user_type: 'System User',
        enabled: true,
        roles: [],
        creation: '2024-01-01T00:00:00.000Z',
        modified: '2024-01-01T00:00:00.000Z',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: mockUser });

      const result = await service.getUser('test@example.com');

      expect(result).toEqual(mockUser);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('User', 'test@example.com');
    });

    it('should throw NotFoundException when user not found', async () => {
      mockErpNextClient.get.mockRejectedValue(new Error('User not found'));

      await expect(service.getUser('nonexistent@example.com')).rejects.toThrow();
    });
  });

  describe('createUser() - Integration Test', () => {
    it('should create user and publish event', async () => {
      const userData: Partial<CreateUserDtoType> = {
        email: 'newuser@example.com',
        first_name: 'New',
        last_name: 'User',
        user_type: 'System User',
        enabled: true
      };

      const createdUser = {
        ...userData,
        name: userData.email,
        full_name: 'New User',
        roles: [],
        creation: new Date().toISOString(),
        modified: new Date().toISOString(),
        docstatus: 0
      };

      mockErpNextClient.post.mockResolvedValue({ data: createdUser });

      const result = await service.createUser(userData);

      expect(result).toEqual(createdUser);
      expect(mockErpNextClient.post).toHaveBeenCalledWith('User', userData);
      expect(mockEventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_created',
        payload: { user: createdUser },
        triggered_by: 'system'
      });
    });

    it('should handle duplicate email error', async () => {
      const userData = {
        email: 'existing@example.com',
        first_name: 'Test',
        user_type: 'System User'
      };

      mockErpNextClient.post.mockRejectedValue(new Error('Email already exists'));

      await expect(service.createUser(userData)).rejects.toThrow();
    });
  });

  describe('updateUser() - Integration Test', () => {
    it('should update user and publish event', async () => {
      const updateData: Partial<UpdateUserDtoType> = {
        first_name: 'Updated',
        last_name: 'Name'
      };

      const updatedUser = {
        name: 'test@example.com',
        email: 'test@example.com',
        first_name: 'Updated',
        last_name: 'Name',
        full_name: 'Updated Name',
        user_type: 'System User',
        enabled: true,
        roles: [],
        creation: '2024-01-01T00:00:00.000Z',
        modified: '2024-01-02T00:00:00.000Z',
        docstatus: 0
      };

      mockErpNextClient.put.mockResolvedValue({ data: updatedUser });

      const result = await service.updateUser('test@example.com', updateData);

      expect(result).toEqual(updatedUser);
      expect(mockErpNextClient.put).toHaveBeenCalledWith('User', 'test@example.com', updateData);
      expect(mockEventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_updated',
        payload: { user: updatedUser },
        triggered_by: 'system'
      });
    });
  });

  describe('deleteUser() - Integration Test', () => {
    it('should delete user and publish event', async () => {
      const deletedUser = {
        name: 'test@example.com',
        email: 'test@example.com',
        first_name: 'Test',
        last_name: 'User',
        full_name: 'Test User',
        user_type: 'System User',
        enabled: false,
        roles: [],
        creation: '2024-01-01T00:00:00.000Z',
        modified: '2024-01-02T00:00:00.000Z',
        docstatus: 2 // Deleted
      };

      mockErpNextClient.delete.mockResolvedValue({ data: deletedUser });

      await service.deleteUser('test@example.com');

      expect(mockErpNextClient.delete).toHaveBeenCalledWith('User', 'test@example.com');
      expect(mockEventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_deleted',
        payload: { user: deletedUser },
        triggered_by: 'system'
      });
    });
  });

  describe('hasPermission() - PERF-002', () => {
    it('should check permission in < 100ms', async () => {
      const startTime = Date.now();
      
      // Mock de respuesta de permiso
      mockErpNextClient.call.mockResolvedValue({
        data: true
      });

      const result = await service.hasPermission('test@example.com', 'User', 'read');

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(100); // < 100ms requirement
      expect(result).toBe(true);
      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.client.has_permission', {
        doctype: 'User',
        name: 'test@example.com',
        ptype: 'read'
      });
    });
  });

  describe('bulk operations - STRESS-001', () => {
    it('should handle 100 simultaneous user creations >95% success', async () => {
      const users = Array.from({ length: 100 }, (_, i) => ({
        email: `bulkuser${i}@test.com`,
        first_name: `Bulk User ${i}`,
        user_type: 'System User',
        enabled: true
      }));

      // Simular 95% éxito, 5% fallo
      mockErpNextClient.post.mockImplementation((endpoint, userData) => {
        if (Math.random() > 0.05) {
          return Promise.resolve({
            data: {
              ...userData,
              name: userData.email,
              full_name: `${userData.first_name} Test`,
              roles: [],
              creation: new Date().toISOString(),
              modified: new Date().toISOString(),
              docstatus: 0
            }
          });
        } else {
          return Promise.reject(new Error('Random failure'));
        }
      });

      const promises = users.map(user => service.createUser(user));
      const results = await Promise.allSettled(promises);

      const successful = results.filter(r => r.status === 'fulfilled').length;
      const successRate = (successful / users.length) * 100;

      expect(successRate).toBeGreaterThan(95); // >95% success requirement
      expect(successful).toBeGreaterThan(94);
    });
  });

  describe('error handling - Integration Test', () => {
    it('should handle ERPNext connection errors gracefully', async () => {
      mockErpNextClient.get.mockRejectedValue(new Error('Connection timeout'));

      await expect(service.getUsers()).rejects.toThrow();
    });

    it('should validate user data before sending to ERPNext', async () => {
      const invalidUserData = {
        email: 'invalid-email', // Email inválido
        first_name: '', // Nombre vacío
        user_type: 'Invalid Type' // Tipo inválido
      };

      await expect(service.createUser(invalidUserData)).rejects.toThrow();
      expect(mockErpNextClient.post).not.toHaveBeenCalled();
    });
  });
});
