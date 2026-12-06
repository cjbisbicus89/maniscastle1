import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';

/**
 * Workflow Automation Service - Sprint 4 Implementation
 * Backend Specialist Implementation
 * 
 * Servicio de automatización de flujos de trabajo
 * Diseñador visual y ejecución de workflows complejos
 */

export interface Workflow {
  id: string;
  name: string;
  description: string;
  category: 'user_management' | 'role_management' | 'permission_management' | 'approval' | 'notification' | 'integration' | 'custom';
  version: number;
  isActive: boolean;
  isPublished: boolean;
  trigger: WorkflowTrigger;
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  variables: WorkflowVariable[];
  settings: WorkflowSettings;
  permissions: {
    canView: string[];
    canEdit: string[];
    canExecute: string[];
    canDelete: string[];
  };
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
    tags: Record<string, string>;
    category: string;
  };
}

export interface WorkflowTrigger {
  type: 'manual' | 'event' | 'schedule' | 'webhook' | 'condition';
  config: {
    eventType?: string;
    schedule?: {
      cron: string;
      timezone: string;
    };
    webhook?: {
      url: string;
      method: 'GET' | 'POST' | 'PUT' | 'DELETE';
      headers?: Record<string, string>;
    };
    condition?: {
      field: string;
      operator: 'eq' | 'ne' | 'gt' | 'lt' | 'gte' | 'lte' | 'in' | 'not_in' | 'contains';
      value: any;
    };
  };
}

export interface WorkflowNode {
  id: string;
  type: 'start' | 'end' | 'task' | 'decision' | 'parallel' | 'merge' | 'delay' | 'webhook' | 'script' | 'approval' | 'notification';
  name: string;
  description?: string;
  position: {
    x: number;
    y: number;
  };
  config: {
    // Generic
    type?: string;
    recipients?: string[];
    template?: string;
    data?: Record<string, any>;
    requiredApprovals?: number;
    approvers?: string[];
    [key: string]: any;
    
    // Task node
    taskType?: string;
    taskData?: Record<string, any>;
    
    // Decision node
    condition?: {
      field: string;
      operator: string;
      value: any;
    };
    
    // Delay node
    delay?: {
      type: 'fixed' | 'business';
      duration: number;
      unit?: 'seconds' | 'minutes' | 'hours' | 'days';
      businessCalendar?: string;
    };
    
    // Webhook node
    webhook?: {
      url: string;
      method: 'GET' | 'POST' | 'PUT' | 'DELETE';
      headers?: Record<string, string>;
      body?: Record<string, any>;
    };
    
    // Script node
    script?: {
      language: 'javascript' | 'python';
      code: string;
      timeout?: number;
    };
    
    // Approval node
    approval?: {
      approvers: string[];
      requiredApprovals: number;
      timeout?: number;
      escalationRules?: Array<{
        condition: string;
        action: string;
        target: string;
      }>;
    };
    
    // Notification node
    notification?: {
      type: 'email' | 'sms' | 'push' | 'in_app';
      recipients: string[];
      template?: string;
      data?: Record<string, any>;
    };
    
    // Parallel node
    branches?: Array<{
      id: string;
      name: string;
      nodes: string[];
    }>;
    
    // Merge node
    mergeType?: 'all' | 'any' | 'first';
  };
  validation: {
    required: boolean;
    timeout?: number;
    retryPolicy?: {
      maxRetries: number;
      retryDelay: number;
      backoffMultiplier?: number;
    };
  };
}

export interface WorkflowConnection {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourcePort?: string;
  targetPort?: string;
  condition?: {
    field: string;
    operator: string;
    value: any;
  };
  label?: string;
}

export interface WorkflowVariable {
  id: string;
  name: string;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'date';
  defaultValue?: any;
  description?: string;
  isRequired: boolean;
  isInput: boolean;
  isOutput: boolean;
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
    enum?: any[];
  };
}

export interface WorkflowSettings {
  timeout: number;
  retryPolicy: {
    maxRetries: number;
    retryDelay: number;
    backoffMultiplier: number;
  };
  errorHandling: {
    continueOnError: boolean;
    errorNode?: string;
    notifyOnError: boolean;
    errorRecipients: string[];
  };
  logging: {
    enabled: boolean;
    level: 'debug' | 'info' | 'warn' | 'error';
    includeSensitiveData: boolean;
  };
  performance: {
    maxConcurrentExecutions: number;
    priority: 'low' | 'medium' | 'high' | 'critical';
  };
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  workflowName: string;
  workflowVersion: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'paused';
  progress: number;
  currentNodeId?: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  triggeredBy: string;
  triggeredByEmail: string;
  triggerData?: Record<string, any>;
  variables: Record<string, any>;
  executionPath: string[];
  nodeExecutions: WorkflowNodeExecution[];
  errors: WorkflowError[];
  logs: WorkflowLog[];
  metadata: {
    requestId: string;
    correlationId: string;
    source: string;
    version: string;
    environment: string;
  };
}

export interface WorkflowNodeExecution {
  id: string;
  executionId: string;
  nodeId: string;
  nodeName: string;
  nodeType: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  startTime: number;
  endTime?: number;
  duration?: number;
  input: Record<string, any>;
  output?: Record<string, any>;
  error?: WorkflowError;
  retryCount: number;
  logs: WorkflowLog[];
}

export interface WorkflowError {
  id: string;
  nodeId: string;
  executionId: string;
  code: string;
  message: string;
  details?: any;
  stack?: string;
  timestamp: Date;
  retryable: boolean;
  resolved: boolean;
}

export interface WorkflowLog {
  id: string;
  executionId: string;
  nodeId?: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  data?: any;
  timestamp: Date;
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  workflow: Omit<Workflow, 'id' | 'metadata'>;
  isPublic: boolean;
  usageCount: number;
  rating: number;
  createdBy: string;
  createdAt: Date;
  tags: string[];
}

@Injectable()
export class WorkflowAutomationService implements OnModuleInit {
  private readonly logger = new Logger(WorkflowAutomationService.name);
  private readonly workflows: Map<string, Workflow> = new Map();
  private readonly executions: Map<string, WorkflowExecution> = new Map();
  private readonly templates: Map<string, WorkflowTemplate> = new Map();
  private readonly activeExecutions: Map<string, WorkflowExecution> = new Map();
  private readonly maxConcurrentExecutions = 10;

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async onModuleInit() {
    this.logger.log('Workflow Automation Service initialized');
    await this.initializeDefaultWorkflows();
    await this.setupEventListeners();
    await this.startExecutionProcessor();
  }

  /**
   * Inicializar workflows predeterminados
   */
  private async initializeDefaultWorkflows(): Promise<void> {
    const defaultWorkflows: Workflow[] = [
      {
        id: 'user-onboarding',
        name: 'User Onboarding Workflow',
        description: 'Automated onboarding process for new users',
        category: 'user_management',
        version: 1,
        isActive: true,
        isPublished: true,
        trigger: {
          type: 'event',
          config: {
            eventType: 'user_created'
          }
        },
        nodes: [
          {
            id: 'start',
            type: 'start',
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            validation: { required: true }
          },
          {
            id: 'create-profile',
            type: 'task',
            name: 'Create User Profile',
            position: { x: 300, y: 100 },
            config: {
              taskType: 'create_user_profile',
              taskData: {
                sendWelcomeEmail: true,
                assignDefaultRole: 'Sales User'
              }
            },
            validation: { required: true, timeout: 30000 }
          },
          {
            id: 'notify-manager',
            type: 'notification',
            name: 'Notify Manager',
            position: { x: 500, y: 100 },
            config: {
              type: 'email',
              recipients: ['manager@example.com'],
              template: 'new_user_notification',
              data: {
                userType: 'new_employee'
              }
            },
            validation: { required: true }
          },
          {
            id: 'end',
            type: 'end',
            name: 'End',
            position: { x: 700, y: 100 },
            config: {},
            validation: { required: true }
          }
        ],
        connections: [
          {
            id: 'conn1',
            sourceNodeId: 'start',
            targetNodeId: 'create-profile',
            label: 'Start Onboarding'
          },
          {
            id: 'conn2',
            sourceNodeId: 'create-profile',
            targetNodeId: 'notify-manager',
            label: 'Profile Created'
          },
          {
            id: 'conn3',
            sourceNodeId: 'notify-manager',
            targetNodeId: 'end',
            label: 'Notification Sent'
          }
        ],
        variables: [
          {
            id: 'user_id',
            name: 'User ID',
            type: 'string',
            isRequired: true,
            isInput: true,
            isOutput: false
          },
          {
            id: 'user_email',
            name: 'User Email',
            type: 'string',
            isRequired: true,
            isInput: true,
            isOutput: false
          },
          {
            id: 'profile_created',
            name: 'Profile Created',
            type: 'boolean',
            defaultValue: false,
            isRequired: false,
            isInput: false,
            isOutput: true
          }
        ],
        settings: {
          timeout: 300000, // 5 minutos
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 5000,
            backoffMultiplier: 2
          },
          errorHandling: {
            continueOnError: false,
            notifyOnError: true,
            errorRecipients: ['admin@frutossecos.local']
          },
          logging: {
            enabled: true,
            level: 'info',
            includeSensitiveData: false
          },
          performance: {
            maxConcurrentExecutions: 5,
            priority: 'medium'
          }
        },
        permissions: {
          canView: ['Administrator', 'System Manager', 'HR Manager'],
          canEdit: ['Administrator', 'System Manager'],
          canExecute: ['Administrator', 'System Manager', 'HR Manager'],
          canDelete: ['Administrator']
        },
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
          tags: {
            category: 'user_management',
            automation: 'onboarding'
          },
          category: 'user_management'
        }
      },
      {
        id: 'role-approval',
        name: 'Role Assignment Approval',
        description: 'Approval workflow for role assignments',
        category: 'approval',
        version: 1,
        isActive: true,
        isPublished: true,
        trigger: {
          type: 'event',
          config: {
            eventType: 'role_assignment_requested'
          }
        },
        nodes: [
          {
            id: 'start',
            type: 'start',
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            validation: { required: true }
          },
          {
            id: 'check-permissions',
            type: 'decision',
            name: 'Check Permissions',
            position: { x: 300, y: 100 },
            config: {
              condition: {
                field: 'user_role',
                operator: 'in',
                value: ['Administrator', 'System Manager']
              }
            },
            validation: { required: true }
          },
          {
            id: 'auto-approve',
            type: 'task',
            name: 'Auto Approve',
            position: { x: 500, y: 50 },
            config: {
              taskType: 'auto_approve_role',
              taskData: {
                reason: 'High privilege user'
              }
            },
            validation: { required: true }
          },
          {
            id: 'manual-approve',
            type: 'approval',
            name: 'Manual Approval',
            position: { x: 500, y: 150 },
            config: {
              approvers: ['manager@example.com'],
              requiredApprovals: 1,
              timeout: 86400000 // 24 horas
            },
            validation: { required: true, timeout: 86400000 }
          },
          {
            id: 'end',
            type: 'end',
            name: 'End',
            position: { x: 700, y: 100 },
            config: {},
            validation: { required: true }
          }
        ],
        connections: [
          {
            id: 'conn1',
            sourceNodeId: 'start',
            targetNodeId: 'check-permissions',
            label: 'Start Approval'
          },
          {
            id: 'conn2',
            sourceNodeId: 'check-permissions',
            targetNodeId: 'auto-approve',
            label: 'High Privilege',
            condition: {
              field: 'is_high_privilege',
              operator: 'eq',
              value: true
            }
          },
          {
            id: 'conn3',
            sourceNodeId: 'check-permissions',
            targetNodeId: 'manual-approve',
            label: 'Standard Approval',
            condition: {
              field: 'is_high_privilege',
              operator: 'eq',
              value: false
            }
          },
          {
            id: 'conn4',
            sourceNodeId: 'auto-approve',
            targetNodeId: 'end',
            label: 'Auto Approved'
          },
          {
            id: 'conn5',
            sourceNodeId: 'manual-approve',
            targetNodeId: 'end',
            label: 'Manual Approved'
          }
        ],
        variables: [
          {
            id: 'user_role',
            name: 'User Role',
            type: 'string',
            isRequired: true,
            isInput: true,
            isOutput: false
          },
          {
            id: 'is_high_privilege',
            name: 'Is High Privilege',
            type: 'boolean',
            isRequired: false,
            isInput: false,
            isOutput: true
          },
          {
            id: 'approval_status',
            name: 'Approval Status',
            type: 'string',
            isRequired: false,
            isInput: false,
            isOutput: true
          }
        ],
        settings: {
          timeout: 86400000, // 24 horas
          retryPolicy: {
            maxRetries: 2,
            retryDelay: 10000,
            backoffMultiplier: 1.5
          },
          errorHandling: {
            continueOnError: false,
            notifyOnError: true,
            errorRecipients: ['admin@frutossecos.local']
          },
          logging: {
            enabled: true,
            level: 'info',
            includeSensitiveData: false
          },
          performance: {
            maxConcurrentExecutions: 3,
            priority: 'high'
          }
        },
        permissions: {
          canView: ['Administrator', 'System Manager'],
          canEdit: ['Administrator'],
          canExecute: ['Administrator', 'System Manager'],
          canDelete: ['Administrator']
        },
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
          tags: {
            category: 'approval',
            automation: 'role_management'
          },
          category: 'approval'
        }
      }
    ];

    defaultWorkflows.forEach(workflow => {
      this.workflows.set(workflow.id, workflow);
    });

    this.logger.log(`Initialized ${defaultWorkflows.length} default workflows`);
  }

  /**
   * Configurar listeners de eventos
   */
  private async setupEventListeners(): Promise<void> {
    this.eventBus.subscribe('user_created', (event) => {
      this.triggerWorkflow('user-onboarding', event.payload);
    });

    this.eventBus.subscribe('role_assignment_requested', (event) => {
      this.triggerWorkflow('role-approval', event.payload);
    });

    this.eventBus.subscribe('workflow_triggered', (event) => {
      this.executeWorkflow(event.payload.workflowId, event.payload.triggerData, event.payload.userId, event.payload.userEmail);
    });

    this.logger.log('Event listeners setup completed');
  }

  /**
   * Iniciar procesador de ejecuciones
   */
  private async startExecutionProcessor(): Promise<void> {
    setInterval(() => {
      this.processExecutionQueue();
    }, 10000); // Cada 10 segundos

    this.logger.log('Execution processor started');
  }

  /**
   * Crear workflow
   */
  async createWorkflow(workflow: Omit<Workflow, 'id' | 'metadata'>, userId: string, userEmail: string): Promise<Workflow> {
    this.logger.log(`Creating workflow: ${workflow.name}`);

    try {
      // Validar workflow
      await this.validateWorkflow(workflow);

      // Crear workflow
      const newWorkflow: Workflow = {
        id: this.generateWorkflowId(),
        ...workflow,
        metadata: {
          createdBy: userId,
          createdAt: new Date(),
          tags: workflow.settings?.performance ? {
            priority: workflow.settings.performance.priority
          } : {},
          category: workflow.category
        }
      };

      // Guardar workflow
      this.workflows.set(newWorkflow.id, newWorkflow);

      // Guardar en ERPNext
      await this.erpNextClient.insert('Workflow', {
        name: newWorkflow.id,
        workflow_name: newWorkflow.name,
        description: newWorkflow.description,
        category: newWorkflow.category,
        version: newWorkflow.version,
        is_active: newWorkflow.isActive ? 1 : 0,
        is_published: newWorkflow.isPublished ? 1 : 0,
        trigger: JSON.stringify(newWorkflow.trigger),
        nodes: JSON.stringify(newWorkflow.nodes),
        connections: JSON.stringify(newWorkflow.connections),
        variables: JSON.stringify(newWorkflow.variables),
        settings: JSON.stringify(newWorkflow.settings),
        permissions: JSON.stringify(newWorkflow.permissions),
        created_by: userId,
        creation: newWorkflow.metadata.createdAt.toISOString()
      });

      // Publicar evento
      await this.eventBus.publishWorkflowEvent({
        type: 'workflow_created',
        payload: { workflow: newWorkflow, createdBy: userEmail, timestamp: new Date().toISOString(), triggered_by: userEmail }
      });

      this.logger.log(`Workflow created successfully: ${newWorkflow.id}`);
      return newWorkflow;
    } catch (error) {
      this.logger.error(`Failed to create workflow: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtener workflow
   */
  async getWorkflow(workflowId: string): Promise<Workflow | null> {
    try {
      return this.workflows.get(workflowId) || null;
    } catch (error) {
      this.logger.error(`Failed to get workflow ${workflowId}: ${(error as Error).message}`, error);
      return null;
    }
  }

  /**
   * Obtener workflows
   */
  async getWorkflows(filter?: {
    category?: string;
    isActive?: boolean;
    isPublished?: boolean;
    createdBy?: string;
    tags?: Record<string, string>;
  }): Promise<Workflow[]> {
    try {
      let workflows = Array.from(this.workflows.values());

      if (filter) {
        if (filter.category) {
          workflows = workflows.filter(w => w.category === filter.category);
        }
        if (filter.isActive !== undefined) {
          workflows = workflows.filter(w => w.isActive === filter.isActive);
        }
        if (filter.isPublished !== undefined) {
          workflows = workflows.filter(w => w.isPublished === filter.isPublished);
        }
        if (filter.createdBy) {
          workflows = workflows.filter(w => w.metadata.createdBy === filter.createdBy);
        }
        if (filter.tags) {
          workflows = workflows.filter(w => {
            return Object.entries(filter.tags).every(([key, value]) => w.metadata.tags[key] === value);
          });
        }
      }

      return workflows.sort((a, b) => b.metadata.createdAt.getTime() - a.metadata.createdAt.getTime());
    } catch (error) {
      this.logger.error(`Failed to get workflows: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Ejecutar workflow
   */
  async executeWorkflow(
    workflowId: string,
    triggerData?: Record<string, any>,
    userId?: string,
    userEmail?: string
  ): Promise<WorkflowExecution> {
    this.logger.log(`Executing workflow: ${workflowId}`);

    try {
      // Obtener workflow
      const workflow = this.workflows.get(workflowId);
      if (!workflow) {
        throw new Error(`Workflow not found: ${workflowId}`);
      }

      // Verificar permisos
      if (userId && !this.checkWorkflowPermissions(workflow, userId, 'canExecute')) {
        throw new Error(`User ${userId} does not have permission to execute workflow ${workflowId}`);
      }

      // Verificar límite de ejecuciones concurrentes
      if (this.activeExecutions.size >= workflow.settings.performance.maxConcurrentExecutions) {
        throw new Error(`Maximum concurrent executions reached for workflow ${workflowId}`);
      }

      // Crear ejecución
      const execution: WorkflowExecution = {
        id: this.generateExecutionId(),
        workflowId,
        workflowName: workflow.name,
        workflowVersion: workflow.version,
        status: 'pending',
        progress: 0,
        startTime: new Date(),
        triggeredBy: userId || 'system',
        triggeredByEmail: userEmail || 'system@frutossecos.local',
        triggerData,
        variables: this.initializeWorkflowVariables(workflow, triggerData),
        executionPath: [],
        nodeExecutions: [],
        errors: [],
        logs: [],
        metadata: {
          requestId: this.generateRequestId(),
          correlationId: this.generateCorrelationId(),
          source: 'ERP Frutos Secos',
          version: '1.0.0',
          environment: this.configService.get('NODE_ENV') || 'development'
        }
      };

      // Guardar ejecución
      this.executions.set(execution.id, execution);
      this.activeExecutions.set(execution.id, execution);

      // Iniciar ejecución asíncrona
      this.processWorkflowExecution(execution.id);

      // Publicar evento
      await this.eventBus.publishWorkflowEvent({
        type: 'workflow_execution_started',
        payload: { execution, workflow, timestamp: new Date().toISOString(), triggered_by: 'system' }
      });

      this.logger.log(`Workflow execution started: ${execution.id}`);
      return execution;
    } catch (error) {
      this.logger.error(`Failed to execute workflow ${workflowId}: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtener ejecución de workflow
   */
  async getWorkflowExecution(executionId: string): Promise<WorkflowExecution | null> {
    try {
      return this.executions.get(executionId) || null;
    } catch (error) {
      this.logger.error(`Failed to get workflow execution ${executionId}: ${(error as Error).message}`, error);
      return null;
    }
  }

  /**
   * Obtener ejecuciones de workflow
   */
  async getWorkflowExecutions(filter?: {
    workflowId?: string;
    status?: string;
    triggeredBy?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }): Promise<{
    executions: WorkflowExecution[];
    total: number;
  }> {
    try {
      let executions = Array.from(this.executions.values());

      if (filter) {
        if (filter.workflowId) {
          executions = executions.filter(e => e.workflowId === filter.workflowId);
        }
        if (filter.status) {
          executions = executions.filter(e => e.status === filter.status);
        }
        if (filter.triggeredBy) {
          executions = executions.filter(e => e.triggeredBy === filter.triggeredBy);
        }
        if (filter.startDate) {
          executions = executions.filter(e => e.startTime >= filter.startDate);
        }
        if (filter.endDate) {
          executions = executions.filter(e => e.startTime <= filter.endDate);
        }
      }

      // Ordenar por fecha de inicio descendente
      executions.sort((a, b) => b.startTime.getTime() - a.startTime.getTime());

      // Aplicar paginación
      const total = executions.length;
      const start = filter?.offset || 0;
      const end = start + (filter?.limit || 50);
      const paginatedExecutions = executions.slice(start, end);

      return {
        executions: paginatedExecutions,
        total
      };
    } catch (error) {
      this.logger.error(`Failed to get workflow executions: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Cancelar ejecución de workflow
   */
  async cancelWorkflowExecution(executionId: string, userId: string): Promise<void> {
    try {
      const execution = this.executions.get(executionId);
      
      if (!execution) {
        throw new Error(`Workflow execution not found: ${executionId}`);
      }

      if (execution.status !== 'pending' && execution.status !== 'running') {
        throw new Error(`Cannot cancel execution in status: ${execution.status}`);
      }

      // Verificar permisos
      const workflow = this.workflows.get(execution.workflowId);
      if (workflow && !this.checkWorkflowPermissions(workflow, userId, 'canExecute')) {
        throw new Error(`User ${userId} does not have permission to cancel workflow execution ${executionId}`);
      }

      // Actualizar estado
      execution.status = 'cancelled';
      execution.endTime = new Date();
      execution.duration = execution.endTime.getTime() - execution.startTime.getTime();

      // Agregar log
      execution.logs.push({
        id: this.generateLogId(),
        executionId: execution.id,
        level: 'info',
        message: `Execution cancelled by ${userId}`,
        timestamp: new Date()
      });

      // Publicar evento
      await this.eventBus.publishWorkflowEvent({
        type: 'workflow_execution_cancelled',
        payload: { execution, cancelledBy: userId, timestamp: new Date().toISOString(), triggered_by: userId }
      });

      // Limpiar de ejecuciones activas
      this.activeExecutions.delete(executionId);

      this.logger.log(`Workflow execution cancelled: ${executionId} by ${userId}`);
    } catch (error) {
      this.logger.error(`Failed to cancel workflow execution ${executionId}: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Crear plantilla de workflow
   */
  async createWorkflowTemplate(template: Omit<WorkflowTemplate, 'id' | 'usageCount' | 'rating' | 'createdAt'>, userId: string): Promise<WorkflowTemplate> {
    this.logger.log(`Creating workflow template: ${template.name}`);

    try {
      // Validar plantilla
      await this.validateWorkflowTemplate(template);

      // Crear plantilla
      const newTemplate: WorkflowTemplate = {
        id: this.generateTemplateId(),
        ...template,
        usageCount: 0,
        rating: 0,
        createdBy: userId,
        createdAt: new Date(),
        tags: []
      };

      // Guardar plantilla
      this.templates.set(newTemplate.id, newTemplate);

      // Guardar en ERPNext
      await this.erpNextClient.insert('Workflow Template', {
        name: newTemplate.id,
        template_name: newTemplate.name,
        description: newTemplate.description,
        category: newTemplate.category,
        workflow: JSON.stringify(newTemplate.workflow),
        is_public: newTemplate.isPublic ? 1 : 0,
        created_by: userId,
        creation: newTemplate.createdAt.toISOString()
      });

      // Publicar evento
      await this.eventBus.publishWorkflowEvent({
        type: 'workflow_template_created',
        payload: { template: newTemplate, createdBy: userId, timestamp: new Date().toISOString(), triggered_by: userId }
      });

      this.logger.log(`Workflow template created successfully: ${newTemplate.id}`);
      return newTemplate;
    } catch (error) {
      this.logger.error(`Failed to create workflow template: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtener plantillas de workflow
   */
  async getWorkflowTemplates(filter?: {
    category?: string;
    isPublic?: boolean;
    createdBy?: string;
    tags?: string[];
  }): Promise<WorkflowTemplate[]> {
    try {
      let templates = Array.from(this.templates.values());

      if (filter) {
        if (filter.category) {
          templates = templates.filter(t => t.category === filter.category);
        }
        if (filter.isPublic !== undefined) {
          templates = templates.filter(t => t.isPublic === filter.isPublic);
        }
        if (filter.createdBy) {
          templates = templates.filter(t => t.createdBy === filter.createdBy);
        }
        if (filter.tags && filter.tags.length > 0) {
          templates = templates.filter(t => 
            filter.tags.some(tag => t.tags.includes(tag))
          );
        }
      }

      return templates.sort((a, b) => b.usageCount - a.usageCount);
    } catch (error) {
      this.logger.error(`Failed to get workflow templates: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Métodos privados
   */
  private async validateWorkflow(workflow: any): Promise<void> {
    if (!workflow.name) {
      throw new Error('Workflow name is required');
    }

    if (!workflow.category) {
      throw new Error('Workflow category is required');
    }

    if (!workflow.nodes || workflow.nodes.length === 0) {
      throw new Error('Workflow must have at least one node');
    }

    // Validar que tenga nodos de inicio y fin
    const hasStart = workflow.nodes.some((node: any) => node.type === 'start');
    const hasEnd = workflow.nodes.some((node: any) => node.type === 'end');

    if (!hasStart) {
      throw new Error('Workflow must have a start node');
    }

    if (!hasEnd) {
      throw new Error('Workflow must have an end node');
    }

    // Validar conexiones
    if (workflow.connections) {
      for (const connection of workflow.connections) {
        const sourceNode = workflow.nodes.find((n: any) => n.id === connection.sourceNodeId);
        const targetNode = workflow.nodes.find((n: any) => n.id === connection.targetNodeId);

        if (!sourceNode) {
          throw new Error(`Invalid connection: source node ${connection.sourceNodeId} not found`);
        }

        if (!targetNode) {
          throw new Error(`Invalid connection: target node ${connection.targetNodeId} not found`);
        }
      }
    }
  }

  private async validateWorkflowTemplate(template: any): Promise<void> {
    if (!template.name) {
      throw new Error('Template name is required');
    }

    if (!template.category) {
      throw new Error('Template category is required');
    }

    if (!template.workflow) {
      throw new Error('Template workflow is required');
    }

    // Validar el workflow dentro de la plantilla
    await this.validateWorkflow(template.workflow);
  }

  private checkWorkflowPermissions(workflow: Workflow, userId: string, permission: string): boolean {
    // Simplificación - en producción esto verificaría permisos reales
    const allowedRoles = workflow.permissions[permission] || [];
    return allowedRoles.includes('Administrator') || allowedRoles.includes(userId);
  }

  private initializeWorkflowVariables(workflow: Workflow, triggerData?: Record<string, any>): Record<string, any> {
    const variables: Record<string, any> = {};

    // Inicializar variables con valores por defecto
    workflow.variables.forEach(variable => {
      variables[variable.name] = variable.defaultValue;
    });

    // Aplicar datos del trigger
    if (triggerData) {
      Object.assign(variables, triggerData);
    }

    return variables;
  }

  private async triggerWorkflow(workflowId: string, triggerData: Record<string, any>): Promise<void> {
    try {
      const workflow = this.workflows.get(workflowId);
      if (!workflow || !workflow.isActive) {
        return;
      }

      // Verificar trigger
      if (workflow.trigger.type === 'event' && workflow.trigger.config.eventType) {
        // El workflow ya fue disparado por el evento correcto
        await this.executeWorkflow(workflowId, triggerData);
      }
    } catch (error) {
      this.logger.error(`Failed to trigger workflow ${workflowId}: ${(error as Error).message}`, error);
    }
  }

  private async processWorkflowExecution(executionId: string): Promise<void> {
    const execution = this.executions.get(executionId);
    if (!execution) return;

    try {
      const workflow = this.workflows.get(execution.workflowId);
      if (!workflow) {
        throw new Error(`Workflow not found: ${execution.workflowId}`);
      }

      // Actualizar estado
      execution.status = 'running';

      // Encontrar nodo de inicio
      const startNode = workflow.nodes.find(node => node.type === 'start');
      if (!startNode) {
        throw new Error('Start node not found');
      }

      // Ejecutar workflow
      await this.executeNode(execution, startNode.id);

      // Completar ejecución
      execution.status = 'completed';
      execution.endTime = new Date();
      execution.duration = execution.endTime.getTime() - execution.startTime.getTime();
      execution.progress = 100;

      // Publicar evento
      await this.eventBus.publishWorkflowEvent({
        type: 'workflow_execution_completed',
        payload: { execution, workflow, timestamp: new Date().toISOString(), triggered_by: 'system' }
      });

      this.logger.log(`Workflow execution completed: ${executionId}`);
    } catch (error) {
      // Manejar error
      execution.status = 'failed';
      execution.endTime = new Date();
      execution.duration = execution.endTime.getTime() - execution.startTime.getTime();

      execution.errors.push({
        id: this.generateErrorId(),
        nodeId: execution.currentNodeId || 'unknown',
        executionId: execution.id,
        code: 'EXECUTION_ERROR',
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        retryable: false,
        resolved: false
      });

      // Publicar evento
      await this.eventBus.publishWorkflowEvent({
        type: 'workflow_execution_failed',
        payload: { execution, error: String(error.message), timestamp: new Date().toISOString(), triggered_by: 'system' }
      });

      this.logger.error(`Workflow execution failed: ${executionId} - ${(error as Error).message}`, error);
    } finally {
      // Limpiar de ejecuciones activas
      this.activeExecutions.delete(executionId);
    }
  }

  private async executeNode(execution: WorkflowExecution, nodeId: string): Promise<any> {
    const workflow = this.workflows.get(execution.workflowId);
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    const node = workflow.nodes.find(n => n.id === nodeId);
    if (!node) {
      throw new Error(`Node not found: ${nodeId}`);
    }

    // Actualizar nodo actual
    execution.currentNodeId = nodeId;

    // Crear ejecución de nodo
    const nodeExecution: WorkflowNodeExecution = {
      id: this.generateNodeExecutionId(),
      executionId: execution.id,
      nodeId,
      nodeName: node.name,
      nodeType: node.type,
      status: 'running',
      startTime: Date.now(),
      input: { ...execution.variables },
      retryCount: 0,
      logs: []
    };

    execution.nodeExecutions.push(nodeExecution);
    execution.executionPath.push(nodeId);

    try {
      let result: any;

      switch (node.type) {
        case 'start':
          result = await this.executeStartNode(execution, node);
          break;
        case 'task':
          result = await this.executeTaskNode(execution, node);
          break;
        case 'decision':
          result = await this.executeDecisionNode(execution, node);
          break;
        case 'approval':
          result = await this.executeApprovalNode(execution, node);
          break;
        case 'notification':
          result = await this.executeNotificationNode(execution, node);
          break;
        case 'delay':
          result = await this.executeDelayNode(execution, node);
          break;
        case 'webhook':
          result = await this.executeWebhookNode(execution, node);
          break;
        case 'script':
          result = await this.executeScriptNode(execution, node);
          break;
        case 'parallel':
          result = await this.executeParallelNode(execution, node);
          break;
        case 'merge':
          result = await this.executeMergeNode(execution, node);
          break;
        case 'end':
          result = await this.executeEndNode(execution, node);
          break;
        default:
          throw new Error(`Unsupported node type: ${node.type}`);
      }

      // Actualizar ejecución de nodo
      nodeExecution.status = 'completed';
      const endTime = Date.now();
      nodeExecution.endTime = endTime;
      nodeExecution.duration = endTime - nodeExecution.startTime;
      nodeExecution.output = result;

      // Actualizar variables del workflow
      if (result && typeof result === 'object') {
        Object.assign(execution.variables, result);
      }

      // Encontrar siguientes nodos
      const nextNodes = this.getNextNodes(execution, nodeId, result);
      
      // Ejecutar siguientes nodos
      for (const nextNodeId of nextNodes) {
        await this.executeNode(execution, nextNodeId);
      }

      return result;
    } catch (error) {
      // Manejar error de nodo
      nodeExecution.status = 'failed';
      const errorEndTime = Date.now();
      nodeExecution.endTime = errorEndTime;
      nodeExecution.duration = errorEndTime - nodeExecution.startTime;
      nodeExecution.error = {
        id: this.generateErrorId(),
        nodeId,
        executionId: execution.id,
        code: 'NODE_ERROR',
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        retryable: true,
        resolved: false
      };

      execution.errors.push(nodeExecution.error);

      // Aplicar política de reintentos
      if (node.validation.retryPolicy && nodeExecution.retryCount < node.validation.retryPolicy.maxRetries) {
        nodeExecution.retryCount++;
        await this.delay(node.validation.retryPolicy.retryDelay * (node.validation.retryPolicy.backoffMultiplier || 1));
        return this.executeNode(execution, nodeId);
      }

      throw error;
    }
  }

  private async executeStartNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Starting workflow execution: ${execution.workflowName}`);
    return { started: true };
  }

  private async executeTaskNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Executing task: ${node.name}`);
    
    // Simular ejecución de tarea
    await this.delay(1000);
    
    return {
      taskType: node.config.taskType,
      result: 'success',
      data: node.config.taskData
    };
  }

  private async executeDecisionNode(execution: WorkflowExecution, node: WorkflowNode): Promise<boolean> {
    this.addLog(execution, 'info', `Evaluating decision: ${node.name}`);
    
    if (!node.config.condition) {
      throw new Error('Decision node requires condition');
    }

    const { field, operator, value } = node.config.condition;
    const fieldValue = execution.variables[field];

    let result = false;
    switch (operator) {
      case 'eq':
        result = fieldValue === value;
        break;
      case 'ne':
        result = fieldValue !== value;
        break;
      case 'gt':
        result = fieldValue > value;
        break;
      case 'lt':
        result = fieldValue < value;
        break;
      case 'gte':
        result = fieldValue >= value;
        break;
      case 'lte':
        result = fieldValue <= value;
        break;
      case 'in':
        result = Array.isArray(value) && value.includes(fieldValue);
        break;
      case 'not_in':
        result = Array.isArray(value) && !value.includes(fieldValue);
        break;
      case 'contains':
        result = typeof fieldValue === 'string' && fieldValue.includes(value);
        break;
      default:
        throw new Error(`Unsupported operator: ${operator}`);
    }

    this.addLog(execution, 'info', `Decision result: ${result}`);
    return result;
  }

  private async executeApprovalNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Requesting approval: ${node.name}`);
    
    if (!node.config.approval) {
      throw new Error('Approval node requires approval config');
    }

    // Simular proceso de aprobación
    await this.delay(2000);
    
    return {
      approved: true,
      approvers: node.config.approval.approvers,
      approvedAt: new Date()
    };
  }

  private async executeNotificationNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Sending notification: ${node.name}`);
    
    if (!node.config.notification) {
      throw new Error('Notification node requires notification config');
    }

    // Simular envío de notificación
    await this.delay(500);
    
    return {
      sent: true,
      type: node.config.notification.type,
      recipients: node.config.notification.recipients
    };
  }

  private async executeDelayNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Delaying execution: ${node.name}`);
    
    if (!node.config.delay) {
      throw new Error('Delay node requires delay config');
    }

    const { duration, unit = 'seconds' } = node.config.delay;
    const delayMs = this.convertDuration(duration, unit);
    
    await this.delay(delayMs);
    
    return {
      delayed: true,
      duration: delayMs
    };
  }

  private async executeWebhookNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Calling webhook: ${node.name}`);
    
    if (!node.config.webhook) {
      throw new Error('Webhook node requires webhook config');
    }

    // Simular llamada a webhook
    await this.delay(1000);
    
    return {
      status: 'success',
      response: { message: 'Webhook called successfully' }
    };
  }

  private async executeScriptNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Executing script: ${node.name}`);
    
    if (!node.config.script) {
      throw new Error('Script node requires script config');
    }

    // Simular ejecución de script
    await this.delay(1500);
    
    return {
      executed: true,
      output: 'Script executed successfully'
    };
  }

  private async executeParallelNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any[]> {
    this.addLog(execution, 'info', `Executing parallel branches: ${node.name}`);
    
    if (!node.config.branches) {
      throw new Error('Parallel node requires branches config');
    }

    const results: any[] = [];
    
    for (const branch of node.config.branches) {
      const branchResults: any[] = [];
      
      for (const nodeId of branch.nodes) {
        const result = await this.executeNode(execution, nodeId);
        branchResults.push(result);
      }
      
      results.push(branchResults);
    }
    
    return results;
  }

  private async executeMergeNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Merging branches: ${node.name}`);
    
    // Simular merge
    await this.delay(500);
    
    return {
      merged: true,
      mergeType: node.config.mergeType || 'all'
    };
  }

  private async executeEndNode(execution: WorkflowExecution, node: WorkflowNode): Promise<any> {
    this.addLog(execution, 'info', `Workflow execution completed: ${execution.workflowName}`);
    
    return {
      completed: true,
      endTime: new Date()
    };
  }

  private getNextNodes(execution: WorkflowExecution, currentNodeId: string, result?: any): string[] {
    const workflow = this.workflows.get(execution.workflowId);
    if (!workflow) {
      return [];
    }

    const connections = workflow.connections.filter(conn => conn.sourceNodeId === currentNodeId);
    const nextNodes: string[] = [];

    for (const connection of connections) {
      // Evaluar condición si existe
      if (connection.condition) {
        const { field, operator, value } = connection.condition;
        const fieldValue = result?.[field] || execution.variables[field];
        
        let conditionMet = false;
        switch (operator) {
          case 'eq':
            conditionMet = fieldValue === value;
            break;
          case 'ne':
            conditionMet = fieldValue !== value;
            break;
          default:
            conditionMet = false;
        }

        if (conditionMet) {
          nextNodes.push(connection.targetNodeId);
        }
      } else {
        nextNodes.push(connection.targetNodeId);
      }
    }

    return nextNodes;
  }

  private addLog(execution: WorkflowExecution, level: 'debug' | 'info' | 'warn' | 'error', message: string, data?: any): void {
    const log: WorkflowLog = {
      id: this.generateLogId(),
      executionId: execution.id,
      nodeId: execution.currentNodeId,
      level,
      message,
      data,
      timestamp: new Date()
    };

    execution.logs.push(log);
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private convertDuration(duration: number, unit: string): number {
    switch (unit) {
      case 'milliseconds':
        return duration;
      case 'seconds':
        return duration * 1000;
      case 'minutes':
        return duration * 60 * 1000;
      case 'hours':
        return duration * 60 * 60 * 1000;
      case 'days':
        return duration * 24 * 60 * 60 * 1000;
      default:
        return duration;
    }
  }

  private async processExecutionQueue(): Promise<void> {
    // Implementación simplificada - en producción esto procesaría la cola de ejecuciones
  }

  private generateWorkflowId(): string {
    return `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateExecutionId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateNodeExecutionId(): string {
    return `node_exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTemplateId(): string {
    return `template_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateCorrelationId(): string {
    return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateLogId(): string {
    return `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateErrorId(): string {
    return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
