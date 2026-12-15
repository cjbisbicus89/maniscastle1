import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CacheService } from './cache.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';

describe('CacheService', () => {
  let service: CacheService;
  let mockErpNextClient: jest.Mocked<ErpNextClientService>;
  let mockConfigService: jest.Mocked<ConfigService>;

  beforeEach(async () => {
    mockErpNextClient = {
      call: jest.fn(),
    } as any;

    mockConfigService = {
      get: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        {
          provide: ErpNextClientService,
          useValue: mockErpNextClient,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<CacheService>(CacheService);

    // Mock default config
    mockConfigService.get.mockImplementation((key: string) => {
      switch (key) {
        case 'CACHE_TTL':
          return 3600;
        case 'CACHE_KEY_PREFIX':
          return 'erp:';
        default:
          return undefined;
      }
    });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('get', () => {
    it('should return parsed data when cache hit', async () => {
      const testData = { id: 1, name: 'test' };
      mockErpNextClient.call.mockResolvedValue({
        data: JSON.stringify(testData)
      });

      const result = await service.get('test-key');

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.get', {
        key: 'erp:test-key'
      });
      expect(result).toEqual(testData);
    });

    it('should return null when cache miss', async () => {
      mockErpNextClient.call.mockResolvedValue({ data: null });

      const result = await service.get('test-key');

      expect(result).toBeNull();
    });

    it('should handle errors gracefully', async () => {
      mockErpNextClient.call.mockRejectedValue(new Error('Cache error'));

      const result = await service.get('test-key');

      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should set cache with default TTL', async () => {
      const testData = { id: 1, name: 'test' };
      mockErpNextClient.call.mockResolvedValue({});

      await service.set('test-key', testData);

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.set', {
        key: 'erp:test-key',
        value: JSON.stringify(testData),
        expiry: 3600
      });
    });

    it('should set cache with custom TTL', async () => {
      const testData = { id: 1, name: 'test' };
      mockErpNextClient.call.mockResolvedValue({});

      await service.set('test-key', testData, 7200);

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.set', {
        key: 'erp:test-key',
        value: JSON.stringify(testData),
        expiry: 7200
      });
    });
  });

  describe('delete', () => {
    it('should delete cache key', async () => {
      mockErpNextClient.call.mockResolvedValue({});

      await service.delete('test-key');

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.delete', {
        key: 'erp:test-key'
      });
    });
  });

  describe('clear', () => {
    it('should clear all cache', async () => {
      mockErpNextClient.call.mockResolvedValue({});

      await service.clear();

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.clear');
    });
  });

  describe('exists', () => {
    it('should return true when key exists', async () => {
      mockErpNextClient.call.mockResolvedValue({ data: true });

      const result = await service.exists('test-key');

      expect(result).toBe(true);
      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.exists', {
        key: 'erp:test-key'
      });
    });

    it('should return false when key does not exist', async () => {
      mockErpNextClient.call.mockResolvedValue({ data: false });

      const result = await service.exists('test-key');

      expect(result).toBe(false);
    });
  });

  describe('increment', () => {
    it('should increment numeric value', async () => {
      mockErpNextClient.call.mockResolvedValue({ data: 5 });

      const result = await service.increment('counter-key', 2);

      expect(result).toBe(5);
      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.incr', {
        key: 'erp:counter-key',
        amount: 2
      });
    });

    it('should return 0 on error', async () => {
      mockErpNextClient.call.mockRejectedValue(new Error('Error'));

      const result = await service.increment('counter-key');

      expect(result).toBe(0);
    });
  });

  describe('decrement', () => {
    it('should decrement numeric value', async () => {
      mockErpNextClient.call.mockResolvedValue({ data: 3 });

      const result = await service.decrement('counter-key', 2);

      expect(result).toBe(3);
      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.decr', {
        key: 'erp:counter-key',
        amount: 2
      });
    });
  });

  describe('getUser', () => {
    it('should get user from cache', async () => {
      const testUser = { email: 'test@example.com', name: 'Test User' };
      mockErpNextClient.call.mockResolvedValue({
        data: JSON.stringify(testUser)
      });

      const result = await service.getUser('test@example.com');

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.get', {
        key: 'erp:user:test@example.com'
      });
      expect(result).toEqual(testUser);
    });
  });

  describe('setUser', () => {
    it('should set user in cache', async () => {
      const testUser = { email: 'test@example.com', name: 'Test User' };
      mockErpNextClient.call.mockResolvedValue({});

      await service.setUser('test@example.com', testUser);

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.set', {
        key: 'erp:user:test@example.com',
        value: JSON.stringify(testUser),
        expiry: 3600
      });
    });
  });

  describe('getRole', () => {
    it('should get role from cache', async () => {
      const testRole = { name: 'Test Role', permissions: ['read'] };
      mockErpNextClient.call.mockResolvedValue({
        data: JSON.stringify(testRole)
      });

      const result = await service.getRole('test-role');

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.get', {
        key: 'erp:role:test-role'
      });
      expect(result).toEqual(testRole);
    });
  });

  describe('setRole', () => {
    it('should set role in cache', async () => {
      const testRole = { name: 'Test Role', permissions: ['read'] };
      mockErpNextClient.call.mockResolvedValue({});

      await service.setRole('test-role', testRole);

      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.set', {
        key: 'erp:role:test-role',
        value: JSON.stringify(testRole),
        expiry: 3600
      });
    });
  });

  describe('healthCheck', () => {
    it('should return healthy status when cache is responsive', async () => {
      mockErpNextClient.call.mockResolvedValue({});

      const result = await service.healthCheck();

      expect(result).toEqual({
        status: 'healthy',
        cache: true,
        latency: expect.any(Number)
      });
      expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.cache.ping');
    });

    it('should return degraded status when cache fails', async () => {
      mockErpNextClient.call.mockRejectedValue(new Error('Cache unavailable'));

      const result = await service.healthCheck();

      expect(result).toEqual({
        status: 'degraded',
        cache: false
      });
    });
  });
});
