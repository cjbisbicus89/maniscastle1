import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface WorkflowNode {
  id: string;
  type: 'trigger' | 'action' | 'condition' | 'delay' | 'notification';
  name: string;
  description?: string;
  position: { x: number; y: number };
  config: Record<string, any>;
  inputs: string[];
  outputs: string[];
}

export interface WorkflowConnection {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export interface Workflow {
  id: string;
  name: string;
  description?: string;
  status: 'draft' | 'active' | 'inactive' | 'archived';
  version: number;
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  triggers: Array<{
    type: 'manual' | 'event' | 'schedule';
    config: Record<string, any>;
  }>;
  variables: Record<string, any>;
  settings: {
    timeout?: number;
    retryPolicy?: {
      maxRetries: number;
      backoffMs: number;
    };
    errorHandling?: {
      continueOnError: boolean;
      notifyOnError: boolean;
    };
  };
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
    lastExecuted?: Date;
    executionCount: number;
    successCount: number;
    errorCount: number;
  };
}

export interface WorkflowsResponse {
  workflows: Workflow[];
  total: number;
  hasMore: boolean;
}

export const useWorkflows = () => {
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery<WorkflowsResponse>({
    queryKey: ['workflows'],
    queryFn: async () => {
      // Mock data - en producción vendría de la API
      return {
        workflows: [
          {
            id: 'workflow-1',
            name: 'User Onboarding',
            description: 'Automatic user onboarding workflow',
            status: 'active',
            version: 1,
            nodes: [],
            connections: [],
            triggers: [
              {
                type: 'event',
                config: { event: 'user.created' }
              }
            ],
            variables: {},
            settings: {
              timeout: 300000,
              retryPolicy: {
                maxRetries: 3,
                backoffMs: 1000
              }
            },
            metadata: {
              createdBy: 'admin@frutossecos.local',
              createdAt: new Date(),
              executionCount: 25,
              successCount: 23,
              errorCount: 2
            }
          }
        ],
        total: 1,
        hasMore: false
      };
    },
    staleTime: 1000 * 60 * 5, // 5 minutos
  });

  const createWorkflow = useMutation({
    mutationFn: async (workflow: Omit<Workflow, 'id' | 'metadata'>) => {
      // Mock implementation
      return { id: `workflow-${Date.now()}`, ...workflow };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
  });

  const updateWorkflow = useMutation({
    mutationFn: async ({ id, ...workflow }: Partial<Workflow> & { id: string }) => {
      // Mock implementation
      return { id, ...workflow };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
  });

  const deleteWorkflow = useMutation({
    mutationFn: async (id: string) => {
      // Mock implementation
      return { success: true, id };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
  });

  const executeWorkflow = useMutation({
    mutationFn: async (id: string) => {
      // Mock implementation
      return { success: true, id, executionId: `exec-${Date.now()}` };
    },
  });

  const duplicateWorkflow = useMutation({
    mutationFn: async (id: string) => {
      // Mock implementation
      return { success: true, id, newId: `workflow-${Date.now()}` };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
  });

  return {
    data: data || { workflows: [], total: 0, hasMore: false },
    isLoading,
    error,
    refetch,
    createWorkflow: createWorkflow.mutateAsync,
    updateWorkflow: updateWorkflow.mutateAsync,
    deleteWorkflow: deleteWorkflow.mutateAsync,
    executeWorkflow: executeWorkflow.mutateAsync,
    duplicateWorkflow: duplicateWorkflow.mutateAsync,
  };
};
