import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface ImportExportOperation {
  id: string;
  type: 'import' | 'export';
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  totalRecords: number;
  processedRecords: number;
  successfulRecords: number;
  failedRecords: number;
  skippedRecords: number;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  fileType: 'csv' | 'excel' | 'json';
  fileName: string;
  fileSize: number;
  entityType: string;
  template?: string;
  settings: {
    hasHeaders: boolean;
    delimiter?: string;
    encoding: string;
    batchSize: number;
    skipErrors: boolean;
    dryRun: boolean;
  };
  errors: Array<{
    row: number;
    field: string;
    value: any;
    message: string;
    severity: 'error' | 'warning';
  }>;
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
    downloadUrl?: string;
    preview?: Array<Record<string, any>>;
  };
}

export interface ImportExportResponse {
  operations: ImportExportOperation[];
  total: number;
  hasMore: boolean;
}

export interface StartImportRequest {
  file: File;
  entityType: string;
  template?: string;
  settings: {
    hasHeaders: boolean;
    delimiter?: string;
    encoding: string;
    batchSize: number;
    skipErrors: boolean;
    dryRun: boolean;
  };
}

export interface StartExportRequest {
  entityType: string;
  format: 'csv' | 'excel' | 'json';
  filters?: Record<string, any>;
  fields?: string[];
  settings: {
    hasHeaders: boolean;
    delimiter?: string;
    encoding: string;
  };
}

export interface ImportExportTemplate {
  id: string;
  name: string;
  description: string;
  entityType: string;
  type: 'import' | 'export';
  fields: Array<{
    name: string;
    label: string;
    type: string;
    required: boolean;
    defaultValue?: any;
    options?: string[];
    validation?: {
      min?: number;
      max?: number;
      pattern?: string;
    };
  }>;
  settings: {
    hasHeaders: boolean;
    delimiter?: string;
    encoding: string;
    batchSize: number;
  };
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
    version: number;
    isActive: boolean;
    usageCount: number;
  };
}

export const useImportExport = () => {
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery<ImportExportResponse>({
    queryKey: ['import-export-operations'],
    queryFn: async () => {
      // Mock data - en producción vendría de la API
      return {
        operations: [
          {
            id: 'import-1',
            type: 'import',
            status: 'completed',
            progress: 100,
            totalRecords: 150,
            processedRecords: 150,
            successfulRecords: 145,
            failedRecords: 5,
            skippedRecords: 0,
            startTime: new Date(Date.now() - 3600000),
            endTime: new Date(Date.now() - 3000000),
            duration: 600000,
            fileType: 'csv',
            fileName: 'users_import.csv',
            fileSize: 25600,
            entityType: 'User',
            template: 'user-import-template',
            settings: {
              hasHeaders: true,
              delimiter: ',',
              encoding: 'utf-8',
              batchSize: 50,
              skipErrors: false,
              dryRun: false
            },
            errors: [
              {
                row: 45,
                field: 'email',
                value: 'invalid-email',
                message: 'Invalid email format',
                severity: 'error'
              }
            ],
            metadata: {
              createdBy: 'admin@frutossecos.local',
              createdAt: new Date(Date.now() - 3600000),
              downloadUrl: '/api/import-export/import-1/download'
            }
          }
        ],
        total: 1,
        hasMore: false
      };
    },
    staleTime: 1000 * 60 * 5, // 5 minutos
  });

  const startImport = useMutation({
    mutationFn: async (request: StartImportRequest) => {
      // Mock implementation
      return { 
        id: `import-${Date.now()}`,
        type: 'import' as const,
        status: 'pending' as const,
        progress: 0,
        totalRecords: 0,
        processedRecords: 0,
        successfulRecords: 0,
        failedRecords: 0,
        skippedRecords: 0,
        startTime: new Date(),
        fileType: request.file.name.endsWith('.csv') ? 'csv' : 'excel',
        fileName: request.file.name,
        fileSize: request.file.size,
        entityType: request.entityType,
        settings: request.settings,
        errors: [],
        metadata: {
          createdBy: 'current-user',
          createdAt: new Date()
        }
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['import-export-operations'] });
    },
  });

  const startExport = useMutation({
    mutationFn: async (request: StartExportRequest) => {
      // Mock implementation
      return { 
        id: `export-${Date.now()}`,
        type: 'export' as const,
        status: 'pending' as const,
        progress: 0,
        totalRecords: 0,
        processedRecords: 0,
        successfulRecords: 0,
        failedRecords: 0,
        skippedRecords: 0,
        startTime: new Date(),
        fileType: request.format,
        fileName: `export_${request.entityType}_${Date.now()}.${request.format}`,
        fileSize: 0,
        entityType: request.entityType,
        settings: request.settings,
        errors: [],
        metadata: {
          createdBy: 'current-user',
          createdAt: new Date()
        }
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['import-export-operations'] });
    },
  });

  const cancelOperation = useMutation({
    mutationFn: async (operationId: string) => {
      // Mock implementation
      return { success: true, operationId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['import-export-operations'] });
    },
  });

  const retryFailedRecords = useMutation({
    mutationFn: async (operationId: string) => {
      // Mock implementation
      return { success: true, operationId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['import-export-operations'] });
    },
  });

  const downloadFile = useMutation({
    mutationFn: async (operationId: string) => {
      // Mock implementation
      return { 
        success: true, 
        operationId, 
        downloadUrl: `/api/import-export/${operationId}/download` 
      };
    },
  });

  return {
    data: data || { operations: [], total: 0, hasMore: false },
    isLoading,
    error,
    refetch,
    startImport: startImport.mutateAsync,
    startExport: startExport.mutateAsync,
    cancelOperation: cancelOperation.mutateAsync,
    retryFailedRecords: retryFailedRecords.mutateAsync,
    downloadFile: downloadFile.mutateAsync,
  };
};
