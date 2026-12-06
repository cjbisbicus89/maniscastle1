import { Test, TestingModule } from '@nestjs/testing';
import { HttpModule } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { UserManagementService } from '../../services/user-management.service';
import { PermissionManagementService } from '../../services/permission-management.service';
import { EventBusService } from '../../../events/event-bus.service';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';

/**
 * Performance Benchmarks - PERF-001, PERF-002, STRESS-001
 * Verifier Agent Implementation
 * 
 * Tests de rendimiento automatizados con métricas específicas
 * Cobertura de benchmarks críticos del sistema
 */
describe('Performance Benchmarks', () => {
  let module: TestingModule;
  let userService: UserManagementService;
  let permissionService: PermissionManagementService;
  let eventBus: EventBusService;
  let erpNextClient: ErpNextClientService;

  // Mocks optimizados para performance
  const mockErpNextClient = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    call: jest.fn()
  };

  const mockEventBus = {
    publishUserEvent: jest.fn(),
    subscribeToUserEvents: jest.fn()
  };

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
        PermissionManagementService,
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

    userService = module.get<UserManagementService>(UserManagementService);
    permissionService = module.get<PermissionManagementService>(PermissionManagementService);
    eventBus = module.get<EventBusService>(EventBusService);
    erpNextClient = module.get<ErpNextClientService>(ErpNextClientService);

    jest.clearAllMocks();
  });

  afterAll(async () => {
    await module.close();
  });

  /**
   * PERF-001: User list < 2s con 1000 usuarios
   */
  describe('PERF-001: User List Performance', () => {
    it('should load 1000 users in under 2 seconds', async () => {
      // Preparar datos de prueba
      const mockUsers = Array.from({ length: 1000 }, (_, i) => ({
        name: `perfuser${i}@test.com`,
        email: `perfuser${i}@test.com`,
        first_name: `Perf User ${i}`,
        last_name: 'Test',
        full_name: `Perf User ${i} Test`,
        user_type: 'System User' as const,
        enabled: true,
        roles: [{ parent: `perfuser${i}@test.com`, role: 'Employee', parenttype: 'User' }],
        creation: new Date().toISOString(),
        modified: new Date().toISOString(),
        docstatus: 0
      }));

      mockErpNextClient.get.mockResolvedValue({
        data: mockUsers
      });

      // Medir performance
      const startTime = performance.now();
      
      const result = await userService.getUsers({ 
        limit: 1000, 
        offset: 0 
      });

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Validaciones de rendimiento
      expect(duration).toBeLessThan(2000); // < 2s
      expect(result.data).toHaveLength(1000);
      expect(result.total).toBe(1000);

      // Log de métricas
      console.log(`PERF-001: 1000 users loaded in ${duration.toFixed(2)}ms`);
      console.log(`Average per user: ${(duration / 1000).toFixed(2)}ms`);

      // Validaciones adicionales
      expect(duration).toBeLessThan(1500); // Target: < 1.5s
      expect(mockErpNextClient.get).toHaveBeenCalledTimes(1);
    });

    it('should handle pagination efficiently', async () => {
      const pageSize = 50;
      const totalPages = 20; // 1000 users total
      
      for (let page = 0; page < totalPages; page++) {
        const mockUsers = Array.from({ length: pageSize }, (_, i) => ({
          name: `page${page}user${i}@test.com`,
          email: `page${page}user${i}@test.com`,
          first_name: `Page ${page} User ${i}`,
          full_name: `Page ${page} User ${i} Test`,
          user_type: 'System User' as const,
          enabled: true,
          roles: [],
          creation: new Date().toISOString(),
          modified: new Date().toISOString(),
          docstatus: 0
        }));

        mockErpNextClient.get.mockResolvedValueOnce({
          data: mockUsers
        });

        const startTime = performance.now();
        const result = await userService.getUsers({ 
          limit: pageSize, 
          offset: page * pageSize 
        });
        const endTime = performance.now();
        const duration = endTime - startTime;

        expect(duration).toBeLessThan(200); // < 200ms per page
        expect(result.data).toHaveLength(pageSize);
      }
    });
  });

  /**
   * PERF-002: hasPermission < 100ms
   */
  describe('PERF-002: Permission Check Performance', () => {
    it('should check permissions in under 100ms', async () => {
      const testCases = [
        { user: 'test1@example.com', doctype: 'User', permission: 'read' },
        { user: 'test2@example.com', doctype: 'Role', permission: 'write' },
        { user: 'test3@example.com', doctype: 'DocPerm', permission: 'create' },
        { user: 'test4@example.com', doctype: 'User Permission', permission: 'delete' },
        { user: 'test5@example.com', doctype: 'Activity Log', permission: 'submit' }
      ];

      const durations: number[] = [];

      for (const testCase of testCases) {
        // Mock respuesta positiva
        mockErpNextClient.call.mockResolvedValueOnce({ data: true });

        const startTime = performance.now();
        
        const result = await permissionService.hasPermission(
          testCase.user, 
          testCase.doctype, 
          testCase.permission
        );
        
        const endTime = performance.now();
        const duration = endTime - startTime;
        durations.push(duration);

        expect(result).toBe(true);
        expect(duration).toBeLessThan(100); // < 100ms requirement
        expect(mockErpNextClient.call).toHaveBeenCalledWith('frappe.client.has_permission', {
          doctype: testCase.doctype,
          name: testCase.user,
          ptype: testCase.permission
        });
      }

      // Validaciones estadísticas
      const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
      const maxDuration = Math.max(...durations);
      const minDuration = Math.min(...durations);

      console.log(`PERF-002: Permission checks performance:`);
      console.log(`  Average: ${avgDuration.toFixed(2)}ms`);
      console.log(`  Max: ${maxDuration.toFixed(2)}ms`);
      console.log(`  Min: ${minDuration.toFixed(2)}ms`);

      expect(avgDuration).toBeLessThan(50); // Target: < 50ms average
      expect(maxDuration).toBeLessThan(100); // Max < 100ms
    });

    it('should handle concurrent permission checks efficiently', async () => {
      const concurrentChecks = 100;
      const permissionChecks = Array.from({ length: concurrentChecks }, (_, i) => ({
        user: `user${i}@test.com`,
        doctype: 'User',
        permission: 'read'
      }));

      // Mock respuestas
      mockErpNextClient.call.mockResolvedValue({ data: true });

      const startTime = performance.now();

      // Ejecutar checks concurrentes
      const promises = permissionChecks.map(check => 
        permissionService.hasPermission(check.user, check.doctype, check.permission)
      );

      const results = await Promise.all(promises);

      const endTime = performance.now();
      const totalDuration = endTime - startTime;
      const avgDuration = totalDuration / concurrentChecks;

      expect(results).toHaveLength(concurrentChecks);
      expect(results.every(r => r === true)).toBe(true);
      expect(avgDuration).toBeLessThan(20); // Target: < 20ms average for concurrent

      console.log(`PERF-002: ${concurrentChecks} concurrent checks in ${totalDuration.toFixed(2)}ms`);
      console.log(`Average per check: ${avgDuration.toFixed(2)}ms`);
    });
  });

  /**
   * STRESS-001: 100 usuarios creados simultáneamente (>95% success)
   */
  describe('STRESS-001: Concurrent User Creation', () => {
    it('should handle 100 simultaneous user creations with >95% success', async () => {
      const userCount = 100;
      const targetSuccessRate = 95; // 95%

      // Preparar datos de usuarios
      const users = Array.from({ length: userCount }, (_, i) => ({
        email: `stressuser${i}@test.com`,
        first_name: `Stress User ${i}`,
        last_name: 'Test',
        user_type: 'System User' as const,
        enabled: true
      }));

      // Simular 95% éxito, 5% fallo aleatorio
      mockErpNextClient.post.mockImplementation((endpoint, userData) => {
        if (Math.random() > 0.05) {
          // 95% éxito
          return Promise.resolve({
            data: {
              ...userData,
              name: userData.email,
              full_name: `${userData.first_name} ${userData.last_name}`,
              roles: [],
              creation: new Date().toISOString(),
              modified: new Date().toISOString(),
              docstatus: 0
            }
          });
        } else {
          // 5% fallo
          return Promise.reject(new Error('Random failure for stress test'));
        }
      });

      const startTime = performance.now();

      // Ejecutar creaciones concurrentes
      const promises = users.map(user => userService.createUser(user));
      const results = await Promise.allSettled(promises);

      const endTime = performance.now();
      const totalDuration = endTime - startTime;

      // Analizar resultados
      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;
      const successRate = (successful / userCount) * 100;

      // Validaciones de stress
      expect(successRate).toBeGreaterThan(targetSuccessRate);
      expect(successful).toBeGreaterThan(94); // Al menos 94 de 100
      expect(totalDuration).toBeLessThan(10000); // < 10s total

      console.log(`STRESS-001: Concurrent user creation results:`);
      console.log(`  Total users: ${userCount}`);
      console.log(`  Successful: ${successful}`);
      console.log(`  Failed: ${failed}`);
      console.log(`  Success rate: ${successRate.toFixed(1)}%`);
      console.log(`  Total duration: ${totalDuration.toFixed(2)}ms`);
      console.log(`  Average per user: ${(totalDuration / userCount).toFixed(2)}ms`);

      // Validaciones adicionales de rendimiento
      const avgDurationPerUser = totalDuration / userCount;
      expect(avgDurationPerUser).toBeLessThan(100); // < 100ms por usuario
    });

    it('should maintain performance under sustained load', async () => {
      const batches = 5;
      const usersPerBatch = 20;
      const totalUsers = batches * usersPerBatch;

      const allDurations: number[] = [];

      for (let batch = 0; batch < batches; batch++) {
        const batchUsers = Array.from({ length: usersPerBatch }, (_, i) => ({
          email: `sustained${batch}user${i}@test.com`,
          first_name: `Sustained ${batch} User ${i}`,
          last_name: 'Test',
          user_type: 'System User' as const,
          enabled: true
        }));

        // Mock de éxito para este batch
        mockErpNextClient.post.mockImplementation((endpoint, userData) => {
          return Promise.resolve({
            data: {
              ...userData,
              name: userData.email,
              full_name: `${userData.first_name} ${userData.last_name}`,
              roles: [],
              creation: new Date().toISOString(),
              modified: new Date().toISOString(),
              docstatus: 0
            }
          });
        });

        const batchStartTime = performance.now();

        const batchPromises = batchUsers.map(user => userService.createUser(user));
        await Promise.all(batchPromises);

        const batchEndTime = performance.now();
        const batchDuration = batchEndTime - batchStartTime;
        allDurations.push(batchDuration);

        console.log(`Batch ${batch + 1}: ${usersPerBatch} users in ${batchDuration.toFixed(2)}ms`);
      }

      // Validaciones de sustained load
      const totalDuration = allDurations.reduce((a, b) => a + b, 0);
      const avgBatchDuration = totalDuration / batches;
      const maxBatchDuration = Math.max(...allDurations);

      expect(avgBatchDuration).toBeLessThan(2000); // < 2s por batch
      expect(maxBatchDuration).toBeLessThan(3000); // < 3s máximo por batch

      console.log(`SUSTAINED LOAD RESULTS:`);
      console.log(`  Total batches: ${batches}`);
      console.log(`  Users per batch: ${usersPerBatch}`);
      console.log(`  Total users: ${totalUsers}`);
      console.log(`  Average batch duration: ${avgBatchDuration.toFixed(2)}ms`);
      console.log(`  Max batch duration: ${maxBatchDuration.toFixed(2)}ms`);
      console.log(`  Total duration: ${totalDuration.toFixed(2)}ms`);
    });
  });

  /**
   * Memory and Resource Usage Tests
   */
  describe('Memory and Resource Usage', () => {
    it('should handle large datasets without memory leaks', async () => {
      const initialMemory = process.memoryUsage();

      // Procesar múltiples datasets grandes
      for (let i = 0; i < 10; i++) {
        const largeDataset = Array.from({ length: 500 }, (_, j) => ({
          name: `memory${i}user${j}@test.com`,
          email: `memory${i}user${j}@test.com`,
          first_name: `Memory ${i} User ${j}`,
          last_name: 'Test',
          full_name: `Memory ${i} User ${j} Test`,
          user_type: 'System User' as const,
          enabled: true,
          roles: [],
          creation: new Date().toISOString(),
          modified: new Date().toISOString(),
          docstatus: 0
        }));

        mockErpNextClient.get.mockResolvedValueOnce({ data: largeDataset });

        await userService.getUsers({ limit: 500, offset: 0 });

        // Forzar garbage collection si está disponible
        if (global.gc) {
          global.gc();
        }
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreaseMB = memoryIncrease / 1024 / 1024;

      console.log(`MEMORY USAGE:`);
      console.log(`  Initial: ${(initialMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`);
      console.log(`  Final: ${(finalMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`);
      console.log(`  Increase: ${memoryIncreaseMB.toFixed(2)} MB`);

      // Validación de memoria (no debería aumentar más de 50MB)
      expect(memoryIncreaseMB).toBeLessThan(50);
    });
  });
});
