import { Test, TestingModule } from '@nestjs/testing';
import { UserPermissionService } from './user-permissions.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';

describe('UserPermissionService', () => {
  let service: UserPermissionService;
  let mockErpNextClient: jest.Mocked<ErpNextClientService>;
  let mockEventBus: jest.Mocked<EventBusService>;
  let mockCacheService: jest.Mocked<CacheService>;
  let mockConfigService: jest.Mocked<ConfigService>;

  beforeEach(async () => {
    mockErpNextClient = {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
      call: jest.fn(),
    } as any;

    mockEventBus = {
      publishPermissionEvent: jest.fn(),
    } as any;

    mockCacheService = {
      get: jest.fn(),
      set: jest.fn(),
      delete: jest.fn(),
      exists: jest.fn(),
    } as any;

    mockConfigService = {
      get: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserPermissionService,
        {
          provide: ErpNextClientService,
          useValue: mockErpNextClient,
        },
        {
          provide: EventBusService,
          useValue: mockEventBus,
        },
        {
          provide: CacheService,
          useValue: mockCacheService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        Logger,
      ],
    }).compile();

    service = module.get<UserPermissionService>(UserPermissionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getUserPermissions', () => {
    it('should return user permissions from cache', async () => {
      const email = 'test@example.com';
      const cachedPermissions = [
        { name: 'perm1', user: email, allow: 'User', for_value: 'test@example.com' }
      ];

      mockCacheService.get.mockResolvedValue(cachedPermissions);

      const result = await service.getUserPermissions(email);

      expect(mockCacheService.get).toHaveBeenCalledWith(`user_permissions:${email}`);
      expect(result).toEqual(cachedPermissions);
    });

    it('should fetch user permissions from ERPNext when not cached', async () => {
      const email = 'test@example.com';
      const erpPermissions = [
        { name: 'perm1', user: email, allow: 'User', for_value: 'test@example.com' }
      ];

      mockCacheService.get.mockResolvedValue(null);
      mockErpNextClient.get.mockResolvedValue({ data: erpPermissions });
      mockCacheService.set.mockResolvedValue();

      const result = await service.getUserPermissions(email);

      expect(mockErpNextClient.get).toHaveBeenCalledWith('User Permission', {
        filters: [['user', '=', email]]
      });
      expect(mockCacheService.set).toHaveBeenCalled();
      expect(result).toEqual(erpPermissions);
    });

    it('should handle errors gracefully', async () => {
      const email = 'test@example.com';

      mockCacheService.get.mockResolvedValue(null);
      mockErpNextClient.get.mockRejectedValue(new Error('ERPNext error'));

      const result = await service.getUserPermissions(email);

      expect(result).toEqual([]);
    });
  });

  describe('grantUserPermission', () => {
    it('should grant user permission successfully', async () => {
      const permission = {
        user: 'test@example.com',
        allow: 'User',
        for_value: 'test@example.com',
        is_default: false
      };

      const createdPermission = {
        name: 'perm-123',
        ...permission,
        creation: new Date().toISOString(),
        modified: new Date().toISOString()
      };

      mockErpNextClient.post.mockResolvedValue({ data: createdPermission });
      mockCacheService.delete.mockResolvedValue();
      mockEventBus.publishPermissionEvent.mockResolvedValue();

      const result = await service.grantUserPermission(permission);

      expect(mockErpNextClient.post).toHaveBeenCalledWith('User Permission', permission);
      expect(mockCacheService.delete).toHaveBeenCalledWith(`permissions:test@example.com`);
      expect(mockEventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_granted',
        payload: expect.objectContaining({
          target_type: 'user',
          target_name: 'test@example.com'
        })
      });
      expect(result).toEqual(createdPermission);
    });

    it('should handle validation errors', async () => {
      const permission = {
        user: '', // Invalid empty user
        allow: 'User'
      };

      await expect(service.grantUserPermission(permission)).rejects.toThrow();
    });
  });

  describe('revokeUserPermission', () => {
    it('should revoke user permission successfully', async () => {
      const permissionName = 'perm-123';
      const permission = {
        name: permissionName,
        user: 'test@example.com',
        allow: 'User'
      };

      mockErpNextClient.delete.mockResolvedValue({ data: permission });
      mockCacheService.delete.mockResolvedValue();
      mockEventBus.publishPermissionEvent.mockResolvedValue();

      await service.revokeUserPermission(permissionName);

      expect(mockErpNextClient.delete).toHaveBeenCalledWith('User Permission', permissionName);
      expect(mockCacheService.delete).toHaveBeenCalledWith(`permissions:test@example.com`);
      expect(mockEventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_revoked',
        payload: expect.objectContaining({
          target_type: 'user'
        })
      });
    });

    it('should handle permission not found', async () => {
      const permissionName = 'non-existent-perm';

      mockErpNextClient.delete.mockRejectedValue(new Error('Permission not found'));

      await expect(service.revokeUserPermission(permissionName)).rejects.toThrow();
    });
  });

  describe('updateUserPermission', () => {
    it('should update user permission successfully', async () => {
      const permissionName = 'perm-123';
      const updates = {
        is_default: true,
        hide_descendants: true
      };

      const updatedPermission = {
        name: permissionName,
        user: 'test@example.com',
        allow: 'User',
        ...updates,
        modified: new Date().toISOString()
      };

      mockErpNextClient.put.mockResolvedValue({ data: updatedPermission });
      mockCacheService.delete.mockResolvedValue();
      mockEventBus.publishPermissionEvent.mockResolvedValue();

      const result = await service.updateUserPermission(permissionName, updates);

      expect(mockErpNextClient.put).toHaveBeenCalledWith('User Permission', permissionName, updates);
      expect(mockCacheService.delete).toHaveBeenCalledWith(`permissions:test@example.com`);
      expect(mockEventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_updated',
        payload: expect.objectContaining({
          target_type: 'user'
        })
      });
      expect(result).toEqual(updatedPermission);
    });
  });

  describe('checkUserPermission', () => {
    it('should return cached permission check result', async () => {
      const email = 'test@example.com';
      const doctype = 'User';
      const permission = 'read';
      const cacheKey = `permission_check:${email}:${doctype}:${permission}`;
      const cachedResult = true;

      mockCacheService.get.mockResolvedValue(cachedResult);

      const result = await service.checkUserPermission(email, doctype, permission);

      expect(mockCacheService.get).toHaveBeenCalledWith(cacheKey);
      expect(result).toBe(cachedResult);
    });

    it('should check permission via ERPNext when not cached', async () => {
      const email = 'test@example.com';
      const doctype = 'User';
      const permission = 'read';
      const cacheKey = `permission_check:${email}:${doctype}:${permission}`;

      mockCacheService.get.mockResolvedValue(null);
      mockErpNextClient.call.mockResolvedValue({ data: true });
      mockCacheService.set.mockResolvedValue();

      const result = await service.checkUserPermission(email, doctype, permission);

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.client.has_permission', {
        doctype: doctype,
        ptype: permission,
        user: email
      });
      expect(mockCacheService.set).toHaveBeenCalledWith(cacheKey, true, 300);
      expect(result).toBe(true);
    });

    it('should return false on ERPNext error', async () => {
      const email = 'test@example.com';
      const doctype = 'User';
      const permission = 'read';

      mockCacheService.get.mockResolvedValue(null);
      mockErpNextClient.call.mockRejectedValue(new Error('Permission check failed'));

      const result = await service.checkUserPermission(email, doctype, permission);

      expect(result).toBe(false);
    });
  });

  describe('getEffectivePermissions', () => {
    it('should combine user and role permissions', async () => {
      const email = 'test@example.com';
      const doctype = 'User';

      const userPermissions = [
        { allow: doctype, for_value: 'specific-user' }
      ];

      const rolePermissions = [
        { doctype: doctype, permission: 'read' },
        { doctype: doctype, permission: 'write' }
      ];

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: userPermissions })
        .mockResolvedValueOnce({ data: rolePermissions });

      const result = await service.getEffectivePermissions(email, doctype);

      expect(result).toContain(`${doctype}:read`);
      expect(result).toContain(`${doctype}:write`);
      expect(result).toContain('specific-user:User');
    });

    it('should handle empty permissions', async () => {
      const email = 'test@example.com';
      const doctype = 'NonExistent';

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: [] })
        .mockResolvedValueOnce({ data: [] });

      const result = await service.getEffectivePermissions(email, doctype);

      expect(result).toEqual([]);
    });
  });
});
