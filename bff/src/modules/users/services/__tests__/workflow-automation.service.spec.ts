import { Test, TestingModule } from '@nestjs/testing';
import { WorkflowAutomationService } from '../workflow-automation.service';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';
import { EventBusService } from '../../../events/event-bus.service';
import { CacheService } from '../cache.service';

describe('WorkflowAutomationService', () => {
  let service: WorkflowAutomationService;
  let configService: jest.Mocked<ConfigService>;
  let erpNextClient: jest.Mocked<ErpNextClientService>;
  let eventBus: jest.Mocked<EventBusService>;
  let cacheService: jest.Mocked<CacheService>;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn(),
    };
    const mockErpNextClient = {
      insert: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      get: jest.fn(),
      get_list: jest.fn(),
    };
    const mockEventBus = {
      publishUserEvent: jest.fn(),
      subscribe: jest.fn(),
    };
    const mockCacheService = {
      get: jest.fn(),
      set: jest.fn(),
      delete: jest.fn(),
      clear: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkflowAutomationService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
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
      ],
    }).compile();

    service = module.get<WorkflowAutomationService>(WorkflowAutomationService);
    configService = module.get(ConfigService);
    erpNextClient = module.get(ErpNextClientService);
    eventBus = module.get(EventBusService);
    cacheService = module.get(CacheService);
  });

  describe('onModuleInit', () => {
    it('should initialize service successfully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await service.onModuleInit();
      
      expect(consoleSpy).toHaveBeenCalledWith('Workflow Automation Service initialized');
      expect(eventBus.subscribe).toHaveBeenCalledTimes(5); // 5 event listeners
      
      consoleSpy.mockRestore();
    });
  });

  describe('createWorkflow', () => {
    it('should create workflow successfully', async () => {
      const workflowRequest = {
        name: 'User Approval Workflow',
        description: 'Workflow for user approval process',
        category: 'user_management',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'approval-node',
            type: 'approval' as const,
            name: 'Manager Approval',
            position: { x: 300, y: 100 },
            config: {
              approvers: ['manager@example.com'],
              requiredApprovals: 1,
              timeout: 86400000
            },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'approval-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [
          {
            name: 'userId',
            type: 'string',
            defaultValue: '',
            required: true
          }
        ],
        triggers: [
          {
            id: 'trigger-1',
            type: 'event' as const,
            config: {
              eventType: 'user.created',
              conditions: []
            }
          }
        ],
        settings: {
          maxConcurrentExecutions: 5,
          timeout: 3600000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 5000,
            backoffMultiplier: 2
          }
        },
        isActive: true,
        createdBy: 'test-user'
      };

      const result = await service.createWorkflow(workflowRequest);

      expect(result).toBeDefined();
      expect(result.name).toBe('User Approval Workflow');
      expect(result.category).toBe('user_management');
      expect(result.nodes).toHaveLength(2);
      expect(result.connections).toHaveLength(1);
      expect(result.variables).toHaveLength(1);
      expect(result.triggers).toHaveLength(1);
      expect(result.isActive).toBe(true);
      expect(result.createdBy).toBe('test-user');
      expect(erpNextClient.insert).toHaveBeenCalledWith('Workflow', expect.any(Object));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'workflow_created',
        payload: expect.objectContaining({
          workflow: expect.objectContaining({
            name: 'User Approval Workflow'
          })
        })
      });
    });

    it('should validate workflow structure', async () => {
      const invalidWorkflowRequest = {
        name: 'Invalid Workflow',
        description: 'Workflow with invalid structure',
        category: 'user_management',
        nodes: [], // No start node
        connections: [],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      };

      await expect(service.createWorkflow(invalidWorkflowRequest)).rejects.toThrow('Workflow must have at least one start node');
    });

    it('should validate connections', async () => {
      const invalidWorkflowRequest = {
        name: 'Invalid Workflow',
        description: 'Workflow with invalid connections',
        category: 'user_management',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'non-existent-node',
            targetNodeId: 'start-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      };

      await expect(service.createWorkflow(invalidWorkflowRequest)).rejects.toThrow('Connection references non-existent node');
    });
  });

  describe('executeWorkflow', () => {
    it('should execute workflow successfully', async () => {
      // Create workflow first
      const workflow = await service.createWorkflow({
        name: 'Test Workflow',
        description: 'Test workflow execution',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'task-node',
            type: 'task' as const,
            name: 'Simple Task',
            position: { x: 300, y: 100 },
            config: {
              action: 'log',
              parameters: { message: 'Hello World' }
            },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'task-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {
          maxConcurrentExecutions: 5,
          timeout: 60000
        },
        isActive: true,
        createdBy: 'test-user'
      });

      const executionRequest = {
        workflowId: workflow.id,
        variables: {},
        context: {
          userId: 'test-user',
          correlationId: 'test-correlation',
          requestId: 'test-request'
        },
        dryRun: false
      };

      const result = await service.executeWorkflow(executionRequest);

      expect(result).toBeDefined();
      expect(result.workflowId).toBe(workflow.id);
      expect(result.status).toBe('completed');
      expect(result.nodesExecuted).toHaveLength(2);
      expect(result.duration).toBeGreaterThan(0);
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'workflow_execution_started',
        payload: expect.objectContaining({
          execution: expect.objectContaining({
            workflowId: workflow.id
          })
        })
      });
    });

    it('should handle dry run mode', async () => {
      const workflow = await service.createWorkflow({
        name: 'Test Workflow',
        description: 'Test workflow dry run',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'approval-node',
            type: 'approval' as const,
            name: 'Approval',
            position: { x: 300, y: 100 },
            config: {
              approvers: ['manager@example.com'],
              requiredApprovals: 1
            },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'approval-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      const executionRequest = {
        workflowId: workflow.id,
        variables: {},
        context: { userId: 'test-user' },
        dryRun: true
      };

      const result = await service.executeWorkflow(executionRequest);

      expect(result.status).toBe('completed');
      expect(result.nodesExecuted).toHaveLength(2);
      // In dry run mode, approval nodes should be auto-approved
      expect(result.nodesExecuted[1].status).toBe('completed');
    });

    it('should handle conditional routing', async () => {
      const workflow = await service.createWorkflow({
        name: 'Conditional Workflow',
        description: 'Test conditional routing',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'decision-node',
            type: 'decision' as const,
            name: 'Decision',
            position: { x: 300, y: 100 },
            config: {
              condition: 'variables.userRole === "admin"',
              truePath: 'admin-task',
              falsePath: 'user-task'
            },
            connections: []
          },
          {
            id: 'admin-task',
            type: 'task' as const,
            name: 'Admin Task',
            position: { x: 500, y: 50 },
            config: { action: 'admin_operation' },
            connections: []
          },
          {
            id: 'user-task',
            type: 'task' as const,
            name: 'User Task',
            position: { x: 500, y: 150 },
            config: { action: 'user_operation' },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'decision-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          },
          {
            id: 'conn-2',
            sourceNodeId: 'decision-node',
            targetNodeId: 'admin-task',
            sourcePort: 'true',
            targetPort: 'input',
            condition: null
          },
          {
            id: 'conn-3',
            sourceNodeId: 'decision-node',
            targetNodeId: 'user-task',
            sourcePort: 'false',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [
          {
            name: 'userRole',
            type: 'string',
            defaultValue: 'user',
            required: true
          }
        ],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      // Test admin path
      const adminExecution = await service.executeWorkflow({
        workflowId: workflow.id,
        variables: { userRole: 'admin' },
        context: { userId: 'test-user' },
        dryRun: false
      });

      expect(adminExecution.nodesExecuted).toHaveLength(3);
      expect(adminExecution.nodesExecuted[1].nodeId).toBe('decision-node');
      expect(adminExecution.nodesExecuted[2].nodeId).toBe('admin-task');

      // Test user path
      const userExecution = await service.executeWorkflow({
        workflowId: workflow.id,
        variables: { userRole: 'user' },
        context: { userId: 'test-user' },
        dryRun: false
      });

      expect(userExecution.nodesExecuted).toHaveLength(3);
      expect(userExecution.nodesExecuted[1].nodeId).toBe('decision-node');
      expect(userExecution.nodesExecuted[2].nodeId).toBe('user-task');
    });

    it('should handle parallel execution', async () => {
      const workflow = await service.createWorkflow({
        name: 'Parallel Workflow',
        description: 'Test parallel execution',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'parallel-node',
            type: 'parallel' as const,
            name: 'Parallel Split',
            position: { x: 300, y: 100 },
            config: {
              branches: ['task-1', 'task-2']
            },
            connections: []
          },
          {
            id: 'task-1',
            type: 'task' as const,
            name: 'Task 1',
            position: { x: 500, y: 50 },
            config: { action: 'task1_operation' },
            connections: []
          },
          {
            id: 'task-2',
            type: 'task' as const,
            name: 'Task 2',
            position: { x: 500, y: 150 },
            config: { action: 'task2_operation' },
            connections: []
          },
          {
            id: 'merge-node',
            type: 'merge' as const,
            name: 'Merge',
            position: { x: 700, y: 100 },
            config: {
              waitForAll: true
            },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'parallel-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          },
          {
            id: 'conn-2',
            sourceNodeId: 'parallel-node',
            targetNodeId: 'task-1',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          },
          {
            id: 'conn-3',
            sourceNodeId: 'parallel-node',
            targetNodeId: 'task-2',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          },
          {
            id: 'conn-4',
            sourceNodeId: 'task-1',
            targetNodeId: 'merge-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          },
          {
            id: 'conn-5',
            sourceNodeId: 'task-2',
            targetNodeId: 'merge-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      const result = await service.executeWorkflow({
        workflowId: workflow.id,
        variables: {},
        context: { userId: 'test-user' },
        dryRun: false
      });

      expect(result.status).toBe('completed');
      expect(result.nodesExecuted.length).toBeGreaterThan(4);
      // Should execute both parallel tasks
      const task1Executed = result.nodesExecuted.some(n => n.nodeId === 'task-1');
      const task2Executed = result.nodesExecuted.some(n => n.nodeId === 'task-2');
      expect(task1Executed).toBe(true);
      expect(task2Executed).toBe(true);
    });

    it('should handle timeout', async () => {
      const workflow = await service.createWorkflow({
        name: 'Timeout Workflow',
        description: 'Test timeout handling',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'delay-node',
            type: 'delay' as const,
            name: 'Long Delay',
            position: { x: 300, y: 100 },
            config: {
              delay: 5000, // 5 seconds
              unit: 'milliseconds'
            },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'delay-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {
          timeout: 1000 // 1 second timeout
        },
        isActive: true,
        createdBy: 'test-user'
      });

      const result = await service.executeWorkflow({
        workflowId: workflow.id,
        variables: {},
        context: { userId: 'test-user' },
        dryRun: false
      });

      expect(result.status).toBe('failed');
      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('timeout');
    });
  });

  describe('getWorkflow', () => {
    it('should return workflow by id', async () => {
      const workflow = await service.createWorkflow({
        name: 'Test Workflow',
        description: 'Test workflow retrieval',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          }
        ],
        connections: [],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      const result = await service.getWorkflow(workflow.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(workflow.id);
      expect(result.name).toBe('Test Workflow');
    });

    it('should throw error for non-existent workflow', async () => {
      await expect(service.getWorkflow('non-existent-id')).rejects.toThrow('Workflow not found');
    });
  });

  describe('getWorkflows', () => {
    it('should return filtered workflows', async () => {
      // Create multiple workflows
      const workflows = [];
      for (let i = 0; i < 5; i++) {
        const workflow = await service.createWorkflow({
          name: `Test Workflow ${i}`,
          description: `Test workflow ${i}`,
          category: i % 2 === 0 ? 'user_management' : 'system',
          nodes: [
            {
              id: 'start-node',
              type: 'start' as const,
              name: 'Start',
              position: { x: 100, y: 100 },
              config: {},
              connections: []
            }
          ],
          connections: [],
          variables: [],
          triggers: [],
          settings: {},
          isActive: i % 2 === 0,
          createdBy: 'test-user'
        });
        workflows.push(workflow);
      }

      const result = await service.getWorkflows({
        category: 'user_management',
        isActive: true,
        createdBy: 'test-user'
      });

      expect(result.workflows).toHaveLength(3);
      expect(result.total).toBe(3);
      result.workflows.forEach(wf => {
        expect(wf.category).toBe('user_management');
        expect(wf.isActive).toBe(true);
        expect(wf.createdBy).toBe('test-user');
      });
    });

    it('should handle pagination', async () => {
      // Create multiple workflows
      for (let i = 0; i < 25; i++) {
        await service.createWorkflow({
          name: `Test Workflow ${i}`,
          description: `Test workflow ${i}`,
          category: 'test',
          nodes: [
            {
              id: 'start-node',
              type: 'start' as const,
              name: 'Start',
              position: { x: 100, y: 100 },
              config: {},
              connections: []
            }
          ],
          connections: [],
          variables: [],
          triggers: [],
          settings: {},
          isActive: true,
          createdBy: 'test-user'
        });
      }

      const result = await service.getWorkflows({
        createdBy: 'test-user',
        pagination: {
          offset: 0,
          limit: 10
        }
      });

      expect(result.workflows).toHaveLength(10);
      expect(result.total).toBe(25);
      expect(result.hasMore).toBe(true);
    });
  });

  describe('updateWorkflow', () => {
    it('should update workflow successfully', async () => {
      const workflow = await service.createWorkflow({
        name: 'Original Workflow',
        description: 'Original description',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          }
        ],
        connections: [],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      const updates = {
        name: 'Updated Workflow',
        description: 'Updated description',
        isActive: false
      };

      const result = await service.updateWorkflow(workflow.id, updates);

      expect(result.name).toBe('Updated Workflow');
      expect(result.description).toBe('Updated description');
      expect(result.isActive).toBe(false);
      expect(result.updatedAt).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'workflow_updated',
        payload: expect.objectContaining({
          workflow: expect.objectContaining({
            name: 'Updated Workflow'
          })
        })
      });
    });

    it('should throw error for non-existent workflow', async () => {
      await expect(service.updateWorkflow('non-existent-id', {})).rejects.toThrow('Workflow not found');
    });
  });

  describe('deleteWorkflow', () => {
    it('should delete workflow successfully', async () => {
      const workflow = await service.createWorkflow({
        name: 'Test Workflow',
        description: 'Test workflow deletion',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          }
        ],
        connections: [],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      await service.deleteWorkflow(workflow.id);

      await expect(service.getWorkflow(workflow.id)).rejects.toThrow('Workflow not found');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'workflow_deleted',
        payload: expect.objectContaining({
          workflowId: workflow.id
        })
      });
    });

    it('should throw error for non-existent workflow', async () => {
      await expect(service.deleteWorkflow('non-existent-id')).rejects.toThrow('Workflow not found');
    });
  });

  describe('getWorkflowExecutions', () => {
    it('should return workflow executions', async () => {
      const workflow = await service.createWorkflow({
        name: 'Test Workflow',
        description: 'Test workflow executions',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          }
        ],
        connections: [],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      // Execute workflow multiple times
      for (let i = 0; i < 5; i++) {
        await service.executeWorkflow({
          workflowId: workflow.id,
          variables: {},
          context: { userId: 'test-user' },
          dryRun: false
        });
      }

      const result = await service.getWorkflowExecutions(workflow.id);

      expect(result.executions).toHaveLength(5);
      expect(result.total).toBe(5);
      result.executions.forEach(execution => {
        expect(execution.workflowId).toBe(workflow.id);
      });
    });

    it('should filter executions by status', async () => {
      const workflow = await service.createWorkflow({
        name: 'Test Workflow',
        description: 'Test workflow status filter',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          }
        ],
        connections: [],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      // Execute workflow
      await service.executeWorkflow({
        workflowId: workflow.id,
        variables: {},
        context: { userId: 'test-user' },
        dryRun: false
      });

      const result = await service.getWorkflowExecutions(workflow.id, {
        status: 'completed'
      });

      expect(result.executions).toHaveLength(1);
      expect(result.executions[0].status).toBe('completed');
    });
  });

  describe('getStatistics', () => {
    it('should return statistics for time range', async () => {
      // Create some workflows to have statistics
      for (let i = 0; i < 5; i++) {
        const workflow = await service.createWorkflow({
          name: `Test Workflow ${i}`,
          description: `Test workflow ${i}`,
          category: 'test',
          nodes: [
            {
              id: 'start-node',
              type: 'start' as const,
              name: 'Start',
              position: { x: 100, y: 100 },
              config: {},
              connections: []
            }
          ],
          connections: [],
          variables: [],
          triggers: [],
          settings: {},
          isActive: true,
          createdBy: 'test-user'
        });

        // Execute workflow
        await service.executeWorkflow({
          workflowId: workflow.id,
          variables: {},
          context: { userId: 'test-user' },
          dryRun: false
        });
      }

      const statistics = await service.getStatistics('day');

      expect(statistics).toBeDefined();
      expect(statistics.totalWorkflows).toBe(5);
      expect(statistics.activeWorkflows).toBe(5);
      expect(statistics.totalExecutions).toBe(5);
      expect(statistics.workflowsByCategory).toBeDefined();
      expect(statistics.workflowsByStatus).toBeDefined();
      expect(statistics.averageExecutionTime).toBeGreaterThanOrEqual(0);
      expect(statistics.successRate).toBeGreaterThanOrEqual(0);
      expect(statistics.errorRate).toBeGreaterThanOrEqual(0);
    });

    it('should cache statistics', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.getStatistics('day');

      expect(cacheService.get).toHaveBeenCalledWith('workflow_stats_day');
      expect(cacheService.set).toHaveBeenCalledWith(
        'workflow_stats_day',
        expect.any(String),
        300
      );
    });
  });

  describe('validateWorkflow', () => {
    it('should validate workflow structure', () => {
      const validWorkflow = {
        name: 'Valid Workflow',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'end-node',
            type: 'end' as const,
            name: 'End',
            position: { x: 300, y: 100 },
            config: {},
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'end-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {}
      };

      const result = service.validateWorkflow(validWorkflow);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect invalid workflow structure', () => {
      const invalidWorkflow = {
        name: 'Invalid Workflow',
        category: 'test',
        nodes: [], // No nodes
        connections: [],
        variables: [],
        triggers: [],
        settings: {}
      };

      const result = service.validateWorkflow(invalidWorkflow);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should detect circular dependencies', () => {
      const circularWorkflow = {
        name: 'Circular Workflow',
        category: 'test',
        nodes: [
          {
            id: 'node-1',
            type: 'task' as const,
            name: 'Node 1',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'node-2',
            type: 'task' as const,
            name: 'Node 2',
            position: { x: 300, y: 100 },
            config: {},
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'node-1',
            targetNodeId: 'node-2',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          },
          {
            id: 'conn-2',
            sourceNodeId: 'node-2',
            targetNodeId: 'node-1',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {}
      };

      const result = service.validateWorkflow(circularWorkflow);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.includes('circular'))).toBe(true);
    });
  });

  describe('Performance Tests', () => {
    it('should handle complex workflows efficiently', async () => {
      const startTime = Date.now();
      
      // Create complex workflow with many nodes
      const nodes = [
        {
          id: 'start-node',
          type: 'start' as const,
          name: 'Start',
          position: { x: 100, y: 100 },
          config: {},
          connections: []
        }
      ];

      const connections = [];

      // Add 50 task nodes
      for (let i = 0; i < 50; i++) {
        nodes.push({
          id: `task-node-${i}`,
          type: 'task' as const,
          name: `Task ${i}`,
          position: { x: 200 + (i * 50), y: 100 },
          config: { action: `task_${i}` },
          connections: []
        });

        // Connect nodes sequentially
        connections.push({
          id: `conn-${i}`,
          sourceNodeId: i === 0 ? 'start-node' : `task-node-${i - 1}`,
          targetNodeId: `task-node-${i}`,
          sourcePort: 'output',
          targetPort: 'input',
          condition: null
        });
      }

      const workflow = await service.createWorkflow({
        name: 'Complex Workflow',
        description: 'Complex workflow with many nodes',
        category: 'test',
        nodes,
        connections,
        variables: [],
        triggers: [],
        settings: {
          timeout: 30000
        },
        isActive: true,
        createdBy: 'test-user'
      });

      const result = await service.executeWorkflow({
        workflowId: workflow.id,
        variables: {},
        context: { userId: 'test-user' },
        dryRun: false
      });

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(result.status).toBe('completed');
      expect(result.nodesExecuted).toHaveLength(51); // 50 tasks + 1 start
      expect(duration).toBeLessThan(15000); // Should complete within 15 seconds
    });

    it('should handle concurrent workflow executions', async () => {
      const workflow = await service.createWorkflow({
        name: 'Concurrent Test Workflow',
        description: 'Test concurrent executions',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'task-node',
            type: 'task' as const,
            name: 'Simple Task',
            position: { x: 300, y: 100 },
            config: { action: 'simple_task' },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'task-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {
          maxConcurrentExecutions: 10
        },
        isActive: true,
        createdBy: 'test-user'
      });

      const concurrentExecutions = 5;
      const promises = [];

      for (let i = 0; i < concurrentExecutions; i++) {
        promises.push(
          service.executeWorkflow({
            workflowId: workflow.id,
            variables: {},
            context: { userId: 'test-user', executionId: i },
            dryRun: false
          })
        );
      }

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result.status).toBe('completed');
        expect(result.nodesExecuted).toHaveLength(2);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle node execution errors', async () => {
      const workflow = await service.createWorkflow({
        name: 'Error Test Workflow',
        description: 'Test error handling',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'error-node',
            type: 'task' as const,
            name: 'Error Task',
            position: { x: 300, y: 100 },
            config: {
              action: 'throw_error'
            },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'error-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {},
        isActive: true,
        createdBy: 'test-user'
      });

      const result = await service.executeWorkflow({
        workflowId: workflow.id,
        variables: {},
        context: { userId: 'test-user' },
        dryRun: false
      });

      expect(result.status).toBe('failed');
      expect(result.error).toBeDefined();
      expect(result.nodesExecuted.some(n => n.status === 'failed')).toBe(true);
    });

    it('should handle workflow execution timeout', async () => {
      const workflow = await service.createWorkflow({
        name: 'Timeout Test Workflow',
        description: 'Test timeout handling',
        category: 'test',
        nodes: [
          {
            id: 'start-node',
            type: 'start' as const,
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            connections: []
          },
          {
            id: 'infinite-node',
            type: 'task' as const,
            name: 'Infinite Task',
            position: { x: 300, y: 100 },
            config: {
              action: 'infinite_loop'
            },
            connections: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start-node',
            targetNodeId: 'infinite-node',
            sourcePort: 'output',
            targetPort: 'input',
            condition: null
          }
        ],
        variables: [],
        triggers: [],
        settings: {
          timeout: 1000 // 1 second timeout
        },
        isActive: true,
        createdBy: 'test-user'
      });

      const result = await service.executeWorkflow({
        workflowId: workflow.id,
        variables: {},
        context: { userId: 'test-user' },
        dryRun: false
      });

      expect(result.status).toBe('failed');
      expect(result.error.message).toContain('timeout');
    });
  });
});
