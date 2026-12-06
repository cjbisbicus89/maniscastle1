import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { 
  Upload, 
  Download, 
  FileText, 
  FileSpreadsheet, 
  Database, 
  Code, 
  Image, 
  File,
  Globe,
  Shield,
  Play, 
  Pause, 
  Square, 
  RotateCcw, 
  Check, 
  X, 
  AlertTriangle, 
  Info, 
  Settings, 
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Edit,
  Save,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ChevronUp,
  Grid3X3,
  List,
  Search,
  Filter,
  MoreHorizontal,
  Plus,
  Minus,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Move,
  MousePointer,
  Zap,
  BarChart3,
  Clock,
  Users,
  Map,
  FilterX,
  DownloadCloud,
  UploadCloud,
  FileDown,
  FileUp,
  Table,
  Columns,
  Key,
  Lock,
  Unlock,
  Calendar,
  TrendingUp,
  Activity,
  GitBranch,
  Merge,
  Split,
  ArrowRightLeft,
  Shuffle,
  Layers,
  Package
} from 'lucide-react';

/**
 * Advanced Import/Export Component - Sprint 4 Implementation
 * Frontend Specialist Implementation
 * 
 * Sistema avanzado de importación/exportación con múltiples formatos
 * Mapeo inteligente de datos, validación y procesamiento por lotes
 */

interface ImportExportJob {
  id: string;
  type: 'import' | 'export';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'validating';
  format: 'csv' | 'excel' | 'json' | 'xml' | 'sql' | 'api';
  entityType: string;
  fileName?: string;
  fileSize?: number;
  filePath?: string;
  downloadUrl?: string;
  progress: number;
  totalRecords: number;
  processedRecords: number;
  successfulRecords: number;
  failedRecords: number;
  skippedRecords: number;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  createdBy: string;
  settings: {
    batchSize: number;
    skipHeader: boolean;
    delimiter?: string;
    encoding: string;
    dateFormat: string;
    numberFormat: string;
    timezone: string;
    validation: {
      strictMode: boolean;
      skipErrors: boolean;
      stopOnError: boolean;
      customRules: Array<{
        field: string;
        rule: string;
        message: string;
        severity: 'error' | 'warning';
      }>;
    };
    mapping: {
      fieldMapping: Record<string, string>;
      defaultValues: Record<string, any>;
      transformations: Array<{
        field: string;
        operation: string;
        parameters: Record<string, any>;
      }>;
    };
    notifications: {
      enabled: boolean;
      recipients: string[];
      onCompletion: boolean;
      onError: boolean;
    };
  };
  errors: Array<{
    id: string;
    row?: number;
    field?: string;
    message: string;
    severity: 'error' | 'warning';
    data?: any;
  }>;
  warnings: Array<{
    id: string;
    row?: number;
    field?: string;
    message: string;
    data?: any;
  }>;
  logs: Array<{
    timestamp: Date;
    level: 'info' | 'warn' | 'error';
    message: string;
    details?: any;
  }>;
  statistics: {
    validationErrors: number;
    dataErrors: number;
    transformationErrors: number;
    databaseErrors: number;
    processingTime: number;
    throughput: number;
  };
}

interface DataMapping {
  id: string;
  name: string;
  description: string;
  entityType: string;
  format: string;
  sourceFields: Array<{
    name: string;
    type: string;
    required: boolean;
    sampleValue?: string;
  }>;
  targetFields: Array<{
    name: string;
    type: string;
    required: boolean;
    defaultValue?: any;
    validation?: {
      pattern?: string;
      min?: number;
      max?: number;
      enum?: any[];
    };
  }>;
  mapping: Record<string, {
    sourceField: string;
    targetField: string;
    transformation?: string;
    defaultValue?: any;
    required: boolean;
  }>;
  transformations: Array<{
    id: string;
    name: string;
    description: string;
    inputType: string;
    outputType: string;
    parameters: Record<string, any>;
  }>;
  isActive: boolean;
  isPublic: boolean;
  usageCount: number;
  createdBy: string;
  createdAt: Date;
  updatedAt?: Date;
}

interface ValidationRule {
  id: string;
  name: string;
  description: string;
  entityType: string;
  field: string;
  type: 'required' | 'format' | 'range' | 'pattern' | 'custom' | 'reference' | 'uniqueness';
  rule: string;
  parameters: Record<string, any>;
  errorMessage: string;
  severity: 'error' | 'warning';
  isActive: boolean;
  priority: number;
  createdBy: string;
  createdAt: Date;
}

interface ImportExportStatistics {
  totalJobs: number;
  jobsByType: Record<string, number>;
  jobsByFormat: Record<string, number>;
  jobsByStatus: Record<string, number>;
  jobsByEntityType: Record<string, number>;
  averageProcessingTime: number;
  successRate: number;
  failureRate: number;
  totalRecordsProcessed: number;
  averageRecordsPerJob: number;
  topEntities: Array<{
    entityType: string;
    count: number;
    successRate: number;
  }>;
  topFormats: Array<{
    format: string;
    count: number;
    successRate: number;
  }>;
  recentJobs: ImportExportJob[];
  performance: {
    throughput: number;
    errorRate: number;
    averageJobDuration: number;
    peakProcessingTimes: Array<{
      hour: string;
      jobs: number;
      records: number;
    }>;
  };
}

export default function AdvancedImportExport() {
  const [activeTab, setActiveTab] = useState('jobs');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [selectedJobs, setSelectedJobs] = useState<Set<string>>(new Set());
  const [jobs, setJobs] = useState<ImportExportJob[]>([]);
  const [mappings, setMappings] = useState<DataMapping[]>([]);
  const [validationRules, setValidationRules] = useState<ValidationRule[]>([]);
  const [statistics, setStatistics] = useState<ImportExportStatistics | null>(null);
  const [selectedJob, setSelectedJob] = useState<ImportExportJob | null>(null);
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [showExportWizard, setShowExportWizard] = useState(false);
  const [showMappingEditor, setShowMappingEditor] = useState(false);
  const [showValidationEditor, setShowValidationEditor] = useState(false);
  const [showStatistics, setShowStatistics] = useState(false);
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterFormat, setFilterFormat] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterEntityType, setFilterEntityType] = useState('all');
  const [dateRange, setDateRange] = useState('today');
  const [sortBy, setSortBy] = useState('startTime');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [importStep, setImportStep] = useState(0);
  const [exportStep, setExportStep] = useState(0);

  // Mock data
  useEffect(() => {
    const mockJobs: ImportExportJob[] = [
      {
        id: 'job-1',
        type: 'import',
        status: 'completed',
        format: 'csv',
        entityType: 'User',
        fileName: 'users_import_20260406.csv',
        fileSize: 245760,
        filePath: '/imports/users_import_20260406.csv',
        progress: 100,
        totalRecords: 1500,
        processedRecords: 1500,
        successfulRecords: 1485,
        failedRecords: 10,
        skippedRecords: 5,
        startTime: new Date('2026-04-06T10:30:00'),
        endTime: new Date('2026-04-06T10:35:00'),
        duration: 300000,
        createdBy: 'admin@frutossecos.local',
        settings: {
          batchSize: 100,
          skipHeader: true,
          delimiter: ',',
          encoding: 'utf-8',
          dateFormat: 'YYYY-MM-DD',
          numberFormat: 'en-US',
          timezone: 'UTC',
          validation: {
            strictMode: false,
            skipErrors: true,
            stopOnError: false,
            customRules: []
          },
          mapping: {
            fieldMapping: {
              'Email': 'email',
              'First Name': 'first_name',
              'Last Name': 'last_name',
              'Role': 'role'
            },
            defaultValues: {
              'enabled': true
            },
            transformations: []
          },
          notifications: {
            enabled: true,
            recipients: ['admin@frutossecos.local'],
            onCompletion: true,
            onError: true
          }
        },
        errors: [
          {
            id: 'err-1',
            row: 125,
            field: 'email',
            message: 'Invalid email format',
            severity: 'error',
            data: { value: 'invalid-email' }
          }
        ],
        warnings: [
          {
            id: 'warn-1',
            row: 200,
            field: 'role',
            message: 'Role not found, using default',
            data: { value: 'UnknownRole', defaultValue: 'Sales User' }
          }
        ],
        logs: [
          {
            timestamp: new Date('2026-04-06T10:30:00'),
            level: 'info',
            message: 'Import job started'
          },
          {
            timestamp: new Date('2026-04-06T10:30:05'),
            level: 'info',
            message: 'File validation completed'
          },
          {
            timestamp: new Date('2026-04-06T10:35:00'),
            level: 'info',
            message: 'Import job completed successfully'
          }
        ],
        statistics: {
          validationErrors: 10,
          dataErrors: 5,
          transformationErrors: 0,
          databaseErrors: 0,
          processingTime: 300000,
          throughput: 5
        }
      },
      {
        id: 'job-2',
        type: 'export',
        status: 'running',
        format: 'excel',
        entityType: 'Role',
        fileName: 'roles_export_20260406.xlsx',
        fileSize: 0,
        progress: 65,
        totalRecords: 500,
        processedRecords: 325,
        successfulRecords: 325,
        failedRecords: 0,
        skippedRecords: 0,
        startTime: new Date('2026-04-06T11:00:00'),
        createdBy: 'manager@frutossecos.local',
        settings: {
          batchSize: 50,
          skipHeader: false,
          encoding: 'utf-8',
          dateFormat: 'YYYY-MM-DD',
          numberFormat: 'en-US',
          timezone: 'UTC',
          validation: {
            strictMode: true,
            skipErrors: false,
            stopOnError: true,
            customRules: []
          },
          mapping: {
            fieldMapping: {
              'name': 'role_name',
              'description': 'description',
              'permissions': 'permissions'
            },
            defaultValues: {},
            transformations: []
          },
          notifications: {
            enabled: true,
            recipients: ['manager@frutossecos.local'],
            onCompletion: true,
            onError: true
          }
        },
        errors: [],
        warnings: [],
        logs: [
          {
            timestamp: new Date('2026-04-06T11:00:00'),
            level: 'info',
            message: 'Export job started'
          },
          {
            timestamp: new Date('2026-04-06T11:01:00'),
            level: 'info',
            message: 'Processing batch 7/10'
          }
        ],
        statistics: {
          validationErrors: 0,
          dataErrors: 0,
          transformationErrors: 0,
          databaseErrors: 0,
          processingTime: 0,
          throughput: 0
        }
      },
      {
        id: 'job-3',
        type: 'import',
        status: 'failed',
        format: 'json',
        entityType: 'Permission',
        fileName: 'permissions_import.json',
        fileSize: 51200,
        progress: 25,
        totalRecords: 200,
        processedRecords: 50,
        successfulRecords: 0,
        failedRecords: 50,
        skippedRecords: 0,
        startTime: new Date('2026-04-06T09:15:00'),
        endTime: new Date('2026-04-06T09:18:00'),
        duration: 180000,
        createdBy: 'admin@frutossecos.local',
        settings: {
          batchSize: 25,
          skipHeader: false,
          encoding: 'utf-8',
          dateFormat: 'YYYY-MM-DD',
          numberFormat: 'en-US',
          timezone: 'UTC',
          validation: {
            strictMode: true,
            skipErrors: false,
            stopOnError: true,
            customRules: []
          },
          mapping: {
            fieldMapping: {
              'permission_name': 'name',
              'permission_type': 'type'
            },
            defaultValues: {},
            transformations: []
          },
          notifications: {
            enabled: true,
            recipients: ['admin@frutossecos.local'],
            onCompletion: true,
            onError: true
          }
        },
        errors: [
          {
            id: 'err-2',
            message: 'Invalid JSON format',
            severity: 'error',
            data: { line: 15, position: 25 }
          }
        ],
        warnings: [],
        logs: [
          {
            timestamp: new Date('2026-04-06T09:15:00'),
            level: 'info',
            message: 'Import job started'
          },
          {
            timestamp: new Date('2026-04-06T09:16:00'),
            level: 'error',
            message: 'JSON parsing failed'
          },
          {
            timestamp: new Date('2026-04-06T09:18:00'),
            level: 'error',
            message: 'Import job failed'
          }
        ],
        statistics: {
          validationErrors: 50,
          dataErrors: 0,
          transformationErrors: 0,
          databaseErrors: 0,
          processingTime: 180000,
          throughput: 0
        }
      }
    ];
    setJobs(mockJobs);

    const mockMappings: DataMapping[] = [
      {
        id: 'mapping-1',
        name: 'User Import Mapping',
        description: 'Standard mapping for user imports',
        entityType: 'User',
        format: 'csv',
        sourceFields: [
          { name: 'Email', type: 'email', required: true },
          { name: 'First Name', type: 'string', required: true },
          { name: 'Last Name', type: 'string', required: true },
          { name: 'Role', type: 'string', required: false, sampleValue: 'Sales User' }
        ],
        targetFields: [
          { name: 'email', type: 'email', required: true },
          { name: 'first_name', type: 'string', required: true },
          { name: 'last_name', type: 'string', required: true },
          { name: 'role', type: 'string', required: false, defaultValue: 'Sales User' }
        ],
        mapping: {
          'email': { sourceField: 'Email', targetField: 'email', required: true },
          'first_name': { sourceField: 'First Name', targetField: 'first_name', required: true },
          'last_name': { sourceField: 'Last Name', targetField: 'last_name', required: true },
          'role': { sourceField: 'Role', targetField: 'role', required: false, defaultValue: 'Sales User' }
        },
        transformations: [],
        isActive: true,
        isPublic: true,
        usageCount: 45,
        createdBy: 'admin@frutossecos.local',
        createdAt: new Date('2026-03-15')
      },
      {
        id: 'mapping-2',
        name: 'Role Export Mapping',
        description: 'Standard mapping for role exports',
        entityType: 'Role',
        format: 'excel',
        sourceFields: [
          { name: 'role_name', type: 'string', required: true },
          { name: 'description', type: 'text', required: false },
          { name: 'permissions', type: 'array', required: false }
        ],
        targetFields: [
          { name: 'name', type: 'string', required: true },
          { name: 'description', type: 'text', required: false },
          { name: 'permissions', type: 'array', required: false }
        ],
        mapping: {
          'name': { sourceField: 'role_name', targetField: 'name', required: true },
          'description': { sourceField: 'description', targetField: 'description', required: false },
          'permissions': { sourceField: 'permissions', targetField: 'permissions', required: false }
        },
        transformations: [],
        isActive: true,
        isPublic: true,
        usageCount: 23,
        createdBy: 'admin@frutossecos.local',
        createdAt: new Date('2026-03-10')
      }
    ];
    setMappings(mockMappings);

    const mockValidationRules: ValidationRule[] = [
      {
        id: 'rule-1',
        name: 'Email Required',
        description: 'Email field is required for user imports',
        entityType: 'User',
        field: 'email',
        type: 'required',
        rule: 'required',
        parameters: {},
        errorMessage: 'Email is required',
        severity: 'error',
        isActive: true,
        priority: 1,
        createdBy: 'admin@frutossecos.local',
        createdAt: new Date('2026-03-15')
      },
      {
        id: 'rule-2',
        name: 'Email Format',
        description: 'Email must be in valid format',
        entityType: 'User',
        field: 'email',
        type: 'pattern',
        rule: '^[\\w\\.-]+@[\\w\\.-]+\\.[a-zA-Z]{2,}$',
        parameters: {},
        errorMessage: 'Invalid email format',
        severity: 'error',
        isActive: true,
        priority: 2,
        createdBy: 'admin@frutossecos.local',
        createdAt: new Date('2026-03-15')
      }
    ];
    setValidationRules(mockValidationRules);

    const mockStatistics: ImportExportStatistics = {
      totalJobs: 156,
      jobsByType: {
        'import': 98,
        'export': 58
      },
      jobsByFormat: {
        'csv': 65,
        'excel': 45,
        'json': 25,
        'xml': 15,
        'sql': 6
      },
      jobsByStatus: {
        'completed': 120,
        'failed': 15,
        'running': 8,
        'pending': 5,
        'cancelled': 3
      },
      jobsByEntityType: {
        'User': 45,
        'Role': 32,
        'Permission': 28,
        'Module': 25,
        'Profile': 26
      },
      averageProcessingTime: 180000,
      successRate: 89.5,
      failureRate: 10.5,
      totalRecordsProcessed: 125000,
      averageRecordsPerJob: 800,
      topEntities: [
        { entityType: 'User', count: 45, successRate: 92.1 },
        { entityType: 'Role', count: 32, successRate: 87.5 },
        { entityType: 'Permission', count: 28, successRate: 85.7 }
      ],
      topFormats: [
        { format: 'csv', count: 65, successRate: 91.2 },
        { format: 'excel', count: 45, successRate: 88.9 },
        { format: 'json', count: 25, successRate: 86.4 }
      ],
      recentJobs: mockJobs.slice(0, 5),
      performance: {
        throughput: 850,
        errorRate: 10.5,
        averageJobDuration: 180000,
        peakProcessingTimes: [
          { hour: '09:00', jobs: 12, records: 9600 },
          { hour: '10:00', jobs: 18, records: 14400 },
          { hour: '11:00', jobs: 15, records: 12000 },
          { hour: '14:00', jobs: 22, records: 17600 },
          { hour: '15:00', jobs: 20, records: 16000 }
        ]
      }
    };
    setStatistics(mockStatistics);
  }, []);

  // Filter jobs
  const filteredJobs = useMemo(() => {
    return jobs.filter(job => {
      const matchesSearch = searchTerm === '' || 
        job.fileName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        job.entityType.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesType = filterType === 'all' || job.type === filterType;
      const matchesFormat = filterFormat === 'all' || job.format === filterFormat;
      const matchesStatus = filterStatus === 'all' || job.status === filterStatus;
      const matchesEntityType = filterEntityType === 'all' || job.entityType === filterEntityType;
      
      // Date range filter
      let matchesDateRange = true;
      const now = new Date();
      switch (dateRange) {
        case 'today':
          matchesDateRange = job.startTime.toDateString() === now.toDateString();
          break;
        case 'yesterday':
          const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          matchesDateRange = job.startTime.toDateString() === yesterday.toDateString();
          break;
        case 'week':
          const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          matchesDateRange = job.startTime >= weekAgo;
          break;
        case 'month':
          const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          matchesDateRange = job.startTime >= monthAgo;
          break;
      }
      
      return matchesSearch && matchesType && matchesFormat && matchesStatus && matchesEntityType && matchesDateRange;
    }).sort((a, b) => {
      const aValue = a[sortBy as keyof ImportExportJob];
      const bValue = b[sortBy as keyof ImportExportJob];
      
      if (aValue instanceof Date && bValue instanceof Date) {
        return sortOrder === 'asc' ? aValue.getTime() - bValue.getTime() : bValue.getTime() - aValue.getTime();
      }
      
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortOrder === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
      }
      
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortOrder === 'asc' ? aValue - bValue : bValue - aValue;
      }
      
      return 0;
    });
  }, [jobs, searchTerm, filterType, filterFormat, filterStatus, filterEntityType, dateRange, sortBy, sortOrder]);

  // Get format icon
  const getFormatIcon = (format: string) => {
    switch (format) {
      case 'csv':
        return FileSpreadsheet;
      case 'excel':
        return FileSpreadsheet;
      case 'json':
        return Code;
      case 'xml':
        return Code;
      case 'sql':
        return Database;
      case 'api':
        return Globe;
      default:
        return FileText;
    }
  };

  // Get status color
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'running':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      case 'validating':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Format duration
  const formatDuration = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  // Handle job selection
  const handleJobSelect = (jobId: string) => {
    const newSelected = new Set(selectedJobs);
    if (newSelected.has(jobId)) {
      newSelected.delete(jobId);
    } else {
      newSelected.add(jobId);
    }
    setSelectedJobs(newSelected);
  };

  // Handle file upload
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      setImportStep(1);
    }
  };

  // Handle bulk actions
  const handleBulkAction = (action: string) => {
    const selectedJobList = jobs.filter(j => selectedJobs.has(j.id));
    
    switch (action) {
      case 'cancel':
        // Cancel selected jobs
        break;
      case 'retry':
        // Retry failed jobs
        break;
      case 'delete':
        // Delete selected jobs
        break;
      case 'export':
        // Export job results
        break;
    }
    
    setSelectedJobs(new Set());
    setShowBulkActions(false);
  };

  // Render job
  const renderJob = (job: ImportExportJob) => {
    const FormatIcon = getFormatIcon(job.format);
    
    return (
      <Card key={job.id} className="cursor-pointer hover:bg-accent">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex items-start space-x-3 flex-1">
              <Checkbox
                checked={selectedJobs.has(job.id)}
                onCheckedChange={() => handleJobSelect(job.id)}
              />
              <div className="flex items-center space-x-2">
                <FormatIcon className="w-4 h-4 text-muted-foreground" />
                <Badge variant="outline" className="capitalize">
                  {job.type}
                </Badge>
                <Badge variant="outline" className="capitalize">
                  {job.format}
                </Badge>
                <Badge className={getStatusColor(job.status)}>
                  {job.status}
                </Badge>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedJob(job)}
              >
                <Eye className="w-4 h-4" />
              </Button>
              {job.status === 'failed' && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    // Retry job logic
                  }}
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
          
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{job.fileName || `${job.entityType} ${job.type}`}</h3>
              <span className="text-sm text-muted-foreground">
                {job.startTime.toLocaleString()}
              </span>
            </div>
            
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Entity: {job.entityType}
              </span>
              {job.fileSize && (
                <span className="text-muted-foreground">
                  Size: {formatFileSize(job.fileSize)}
                </span>
              )}
            </div>
            
            {job.status === 'running' && (
              <div className="mt-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium">Progress</span>
                  <span className="text-sm text-muted-foreground">
                    {job.processedRecords} / {job.totalRecords}
                  </span>
                </div>
                <Progress value={job.progress} className="w-full" />
              </div>
            )}
            
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center space-x-4">
                <span className="text-green-600">✓ {job.successfulRecords}</span>
                {job.failedRecords > 0 && (
                  <span className="text-red-600">✗ {job.failedRecords}</span>
                )}
                {job.skippedRecords > 0 && (
                  <span className="text-yellow-600">⊘ {job.skippedRecords}</span>
                )}
              </div>
              {job.duration && (
                <span className="text-muted-foreground">
                  {formatDuration(job.duration)}
                </span>
              )}
            </div>
            
            {(job.errors.length > 0 || job.warnings.length > 0) && (
              <div className="mt-2 pt-2 border-t">
                <div className="flex items-center space-x-2 text-xs">
                  {job.errors.length > 0 && (
                    <div className="flex items-center space-x-1">
                      <X className="w-3 h-3 text-red-500" />
                      <span className="text-red-500">{job.errors.length} errors</span>
                    </div>
                  )}
                  {job.warnings.length > 0 && (
                    <div className="flex items-center space-x-1">
                      <AlertTriangle className="w-3 h-3 text-yellow-500" />
                      <span className="text-yellow-500">{job.warnings.length} warnings</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Advanced Import/Export</h2>
          <p className="text-muted-foreground">
            Multi-format data import/export with intelligent mapping
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            onClick={() => setShowStatistics(true)}
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            Statistics
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowMappingEditor(true)}
          >
            <Map className="w-4 h-4 mr-2" />
            Mappings
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowValidationEditor(true)}
          >
            <Shield className="w-4 h-4 mr-2" />
            Validation Rules
          </Button>
          <Button onClick={() => setShowImportWizard(true)}>
            <UploadCloud className="w-4 h-4 mr-2" />
            Import
          </Button>
          <Button onClick={() => setShowExportWizard(true)}>
            <DownloadCloud className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      {statistics && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Jobs</CardTitle>
              <Database className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statistics.totalJobs}</div>
              <p className="text-xs text-muted-foreground">
                +8% from last month
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
              <Check className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statistics.successRate.toFixed(1)}%</div>
              <p className="text-xs text-muted-foreground">
                +2.1% from last month
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Records Processed</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statistics.totalRecordsProcessed.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                {statistics.averageRecordsPerJob} avg per job
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Throughput</CardTitle>
              <Zap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statistics.performance.throughput}</div>
              <p className="text-xs text-muted-foreground">
                records/minute
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
          <TabsTrigger value="mappings">Mappings</TabsTrigger>
          <TabsTrigger value="validation">Validation Rules</TabsTrigger>
        </TabsList>

        {/* Jobs Tab */}
        <TabsContent value="jobs" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="Search jobs..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-64"
                  />
                  <Select value={filterType} onValueChange={setFilterType}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="import">Import</SelectItem>
                      <SelectItem value="export">Export</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filterFormat} onValueChange={setFilterFormat}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Formats</SelectItem>
                      <SelectItem value="csv">CSV</SelectItem>
                      <SelectItem value="excel">Excel</SelectItem>
                      <SelectItem value="json">JSON</SelectItem>
                      <SelectItem value="xml">XML</SelectItem>
                      <SelectItem value="sql">SQL</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="failed">Failed</SelectItem>
                      <SelectItem value="running">Running</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filterEntityType} onValueChange={setFilterEntityType}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Entities</SelectItem>
                      <SelectItem value="User">User</SelectItem>
                      <SelectItem value="Role">Role</SelectItem>
                      <SelectItem value="Permission">Permission</SelectItem>
                      <SelectItem value="Module">Module</SelectItem>
                      <SelectItem value="Profile">Profile</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={dateRange} onValueChange={setDateRange}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="today">Today</SelectItem>
                      <SelectItem value="yesterday">Yesterday</SelectItem>
                      <SelectItem value="week">This Week</SelectItem>
                      <SelectItem value="month">This Month</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center space-x-2">
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="startTime">Start Time</SelectItem>
                      <SelectItem value="entityType">Entity Type</SelectItem>
                      <SelectItem value="status">Status</SelectItem>
                      <SelectItem value="progress">Progress</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  >
                    {sortOrder === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </Button>
                  {selectedJobs.size > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowBulkActions(true)}
                    >
                      <MoreHorizontal className="w-4 h-4 mr-2" />
                      Bulk Actions ({selectedJobs.size})
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Jobs List */}
          <div className="space-y-4">
            {filteredJobs.map(renderJob)}
          </div>
        </TabsContent>

        {/* Mappings Tab */}
        <TabsContent value="mappings" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mappings.map((mapping) => (
              <Card key={mapping.id} className="cursor-pointer hover:bg-accent">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">{mapping.name}</h3>
                    <div className="flex items-center space-x-1">
                      <Badge variant="outline">{mapping.format}</Badge>
                      <Switch checked={mapping.isActive} />
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{mapping.description}</p>
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="outline">{mapping.entityType}</Badge>
                    <div className="text-sm text-muted-foreground">
                      {mapping.sourceFields.length} → {mapping.targetFields.length}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      Used {mapping.usageCount} times
                    </div>
                    <div className="flex items-center space-x-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowMappingEditor(true)}
                      >
                        <Edit className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowImportWizard(true)}
                      >
                        <Upload className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Validation Rules Tab */}
        <TabsContent value="validation" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {validationRules.map((rule) => (
              <Card key={rule.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">{rule.name}</h3>
                    <div className="flex items-center space-x-1">
                      <Badge variant="outline">{rule.type}</Badge>
                      <Switch checked={rule.isActive} />
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{rule.description}</p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Entity:</span>
                      <span className="font-medium">{rule.entityType}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Field:</span>
                      <span className="font-medium">{rule.field}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Severity:</span>
                      <Badge variant={rule.severity === 'error' ? 'destructive' : 'secondary'}>
                        {rule.severity}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Import Wizard Dialog */}
      <Dialog open={showImportWizard} onOpenChange={setShowImportWizard}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Import Data</DialogTitle>
            <DialogDescription>
              Import data from various formats with intelligent mapping
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            {/* Progress Steps */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${
                  importStep >= 0 ? 'bg-blue-500' : 'bg-gray-300'
                }`}>
                  1
                </div>
                <div className={`w-16 h-1 ${
                  importStep >= 1 ? 'bg-blue-500' : 'bg-gray-300'
                }`} />
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${
                  importStep >= 1 ? 'bg-blue-500' : 'bg-gray-300'
                }`}>
                  2
                </div>
                <div className={`w-16 h-1 ${
                  importStep >= 2 ? 'bg-blue-500' : 'bg-gray-300'
                }`} />
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${
                  importStep >= 2 ? 'bg-blue-500' : 'bg-gray-300'
                }`}>
                  3
                </div>
                <div className={`w-16 h-1 ${
                  importStep >= 3 ? 'bg-blue-500' : 'bg-gray-300'
                }`} />
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${
                  importStep >= 3 ? 'bg-blue-500' : 'bg-gray-300'
                }`}>
                  4
                </div>
              </div>
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <span>File Upload</span>
                <span>Mapping</span>
                <span>Validation</span>
                <span>Import</span>
              </div>
            </div>

            {/* Step 1: File Upload */}
            {importStep === 0 && (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="file-upload">Select File</Label>
                  <div className="border-2 border-dashed rounded-lg p-8 text-center">
                    <UploadCloud className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground mb-4">
                      Drag and drop your file here, or click to browse
                    </p>
                    <input
                      id="file-upload"
                      type="file"
                      accept=".csv,.xlsx,.xls,.json,.xml"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <Button variant="outline" onClick={() => document.getElementById('file-upload')?.click()}>
                      Select File
                    </Button>
                  </div>
                </div>
                
                {uploadedFile && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-2">
                        <FileText className="w-4 h-4" />
                        <span className="font-medium">{uploadedFile.name}</span>
                        <span className="text-sm text-muted-foreground">
                          ({formatFileSize(uploadedFile.size)})
                        </span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setUploadedFile(null);
                          setImportStep(0);
                        }}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    
                    <div className="flex justify-end space-x-2">
                      <Button variant="outline" onClick={() => setShowImportWizard(false)}>
                        Cancel
                      </Button>
                      <Button onClick={() => setImportStep(1)}>
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Mapping */}
            {importStep === 1 && (
              <div className="space-y-4">
                <div>
                  <Label>Select Mapping Template</Label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="Select mapping template" />
                    </SelectTrigger>
                    <SelectContent>
                      {mappings.map(mapping => (
                        <SelectItem key={mapping.id} value={mapping.id}>
                          {mapping.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setImportStep(0)}>
                    Previous
                  </Button>
                  <Button onClick={() => setImportStep(2)}>
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Validation */}
            {importStep === 2 && (
              <div className="space-y-4">
                <div>
                  <Label>Validation Rules</Label>
                  <div className="space-y-2">
                    {validationRules.map(rule => (
                      <div key={rule.id} className="flex items-center justify-between p-2 border rounded">
                        <div className="flex items-center space-x-2">
                          <Checkbox defaultChecked />
                          <span className="text-sm">{rule.name}</span>
                        </div>
                        <Badge variant="outline">{rule.severity}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setImportStep(1)}>
                    Previous
                  </Button>
                  <Button onClick={() => setImportStep(3)}>
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* Step 4: Import */}
            {importStep === 3 && (
              <div className="space-y-4">
                <div className="space-y-4">
                  <Alert>
                    <Info className="w-4 h-4" />
                    <AlertDescription>
                      Ready to import {uploadedFile?.name}. Click Start Import to begin the process.
                    </AlertDescription>
                  </Alert>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Batch Size</Label>
                      <Input type="number" defaultValue="100" />
                    </div>
                    <div>
                      <Label>Encoding</Label>
                      <Select defaultValue="utf-8">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="utf-8">UTF-8</SelectItem>
                          <SelectItem value="utf-16">UTF-16</SelectItem>
                          <SelectItem value="iso-8859-1">ISO-8859-1</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setImportStep(2)}>
                    Previous
                  </Button>
                  <Button onClick={() => {
                    // Start import logic
                    setShowImportWizard(false);
                    setImportStep(0);
                    setUploadedFile(null);
                  }}>
                    <Play className="w-4 h-4 mr-2" />
                    Start Import
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Export Wizard Dialog */}
      <Dialog open={showExportWizard} onOpenChange={setShowExportWizard}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Export Data</DialogTitle>
            <DialogDescription>
              Export data to various formats with customizable options
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            {/* Progress Steps */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${
                  exportStep >= 0 ? 'bg-blue-500' : 'bg-gray-300'
                }`}>
                  1
                </div>
                <div className={`w-16 h-1 ${
                  exportStep >= 1 ? 'bg-blue-500' : 'bg-gray-300'
                }`} />
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${
                  exportStep >= 1 ? 'bg-blue-500' : 'bg-gray-300'
                }`}>
                  2
                </div>
                <div className={`w-16 h-1 ${
                  exportStep >= 2 ? 'bg-blue-500' : 'bg-gray-300'
                }`} />
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${
                  exportStep >= 2 ? 'bg-blue-500' : 'bg-gray-300'
                }`}>
                  3
                </div>
              </div>
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <span>Configuration</span>
                <span>Options</span>
                <span>Export</span>
              </div>
            </div>

            {/* Step 1: Configuration */}
            {exportStep === 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="export-entity">Entity Type</Label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="Select entity" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="User">User</SelectItem>
                        <SelectItem value="Role">Role</SelectItem>
                        <SelectItem value="Permission">Permission</SelectItem>
                        <SelectItem value="Module">Module</SelectItem>
                        <SelectItem value="Profile">Profile</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="export-format">Format</Label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="Select format" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="csv">CSV</SelectItem>
                        <SelectItem value="excel">Excel</SelectItem>
                        <SelectItem value="json">JSON</SelectItem>
                        <SelectItem value="xml">XML</SelectItem>
                        <SelectItem value="sql">SQL</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setShowExportWizard(false)}>
                    Cancel
                  </Button>
                  <Button onClick={() => setExportStep(1)}>
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Options */}
            {exportStep === 1 && (
              <div className="space-y-4">
                <div className="space-y-4">
                  <div>
                    <Label>Export Options</Label>
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <Checkbox defaultChecked />
                        <Label>Include Headers</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox defaultChecked />
                        <Label>Include Metadata</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox />
                        <Label>Compress Output</Label>
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Field Delimiter (CSV)</Label>
                      <Select defaultValue=",">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value=",">Comma (,)</SelectItem>
                          <SelectItem value=";">Semicolon (;)</SelectItem>
                          <SelectItem value="\t">Tab</SelectItem>
                          <SelectItem value="|">Pipe (|)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Date Format</Label>
                      <Select defaultValue="YYYY-MM-DD">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                          <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                          <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setExportStep(0)}>
                    Previous
                  </Button>
                  <Button onClick={() => setExportStep(2)}>
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Export */}
            {exportStep === 2 && (
              <div className="space-y-4">
                <div className="space-y-4">
                  <Alert>
                    <Info className="w-4 h-4" />
                    <AlertDescription>
                      Ready to export data. Click Start Export to begin the process.
                    </AlertDescription>
                  </Alert>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>File Name</Label>
                      <Input placeholder="export_filename" />
                    </div>
                    <div>
                      <Label>Encoding</Label>
                      <Select defaultValue="utf-8">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="utf-8">UTF-8</SelectItem>
                          <SelectItem value="utf-16">UTF-16</SelectItem>
                          <SelectItem value="iso-8859-1">ISO-8859-1</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setExportStep(1)}>
                    Previous
                  </Button>
                  <Button onClick={() => {
                    // Start export logic
                    setShowExportWizard(false);
                    setExportStep(0);
                  }}>
                    <Download className="w-4 h-4 mr-2" />
                    Start Export
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Mapping Editor Dialog */}
      <Dialog open={showMappingEditor} onOpenChange={setShowMappingEditor}>
        <DialogContent className="max-w-6xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Data Mapping Editor</DialogTitle>
            <DialogDescription>
              Create and edit field mappings for import/export
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4">
              {mappings.map(mapping => (
                <Card key={mapping.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold">{mapping.name}</h3>
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">{mapping.format}</Badge>
                        <Badge variant="outline">{mapping.entityType}</Badge>
                        <Switch checked={mapping.isActive} />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-medium mb-2">Source Fields</h4>
                        <div className="space-y-1">
                          {mapping.sourceFields.map((field, index) => (
                            <div key={index} className="flex items-center justify-between text-sm">
                              <span>{field.name}</span>
                              <Badge variant="outline">{field.type}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      <div>
                        <h4 className="font-medium mb-2">Target Fields</h4>
                        <div className="space-y-1">
                          {mapping.targetFields.map((field, index) => (
                            <div key={index} className="flex items-center justify-between text-sm">
                              <span>{field.name}</span>
                              <Badge variant="outline">{field.type}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-4 pt-4 border-t">
                      <h4 className="font-medium mb-2">Field Mapping</h4>
                      <div className="space-y-2">
                        {Object.entries(mapping.mapping).map(([key, value], index) => (
                          <div key={index} className="flex items-center justify-between text-sm">
                            <span className="font-medium">{value.sourceField}</span>
                            <ArrowRight className="w-4 h-4 text-muted-foreground" />
                            <span>{value.targetField}</span>
                            {value.required && <Badge variant="destructive" className="text-xs">Required</Badge>}
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Validation Editor Dialog */}
      <Dialog open={showValidationEditor} onOpenChange={setShowValidationEditor}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Validation Rules Editor</DialogTitle>
            <DialogDescription>
              Configure validation rules for data import/export
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4">
              {validationRules.map(rule => (
                <Card key={rule.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold">{rule.name}</h3>
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">{rule.type}</Badge>
                        <Badge variant="outline">{rule.entityType}</Badge>
                        <Badge variant={rule.severity === 'error' ? 'destructive' : 'secondary'}>
                          {rule.severity}
                        </Badge>
                        <Switch checked={rule.isActive} />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Field:</span>
                        <span className="font-medium">{rule.field}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Rule:</span>
                        <code className="bg-gray-100 px-2 py-1 rounded">{rule.rule}</code>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Error Message:</span>
                        <span className="font-medium">{rule.errorMessage}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Statistics Dialog */}
      <Dialog open={showStatistics} onOpenChange={setShowStatistics}>
        <DialogContent className="max-w-6xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Import/Export Statistics</DialogTitle>
            <DialogDescription>
              Detailed analytics and performance metrics
            </DialogDescription>
          </DialogHeader>
          {statistics && (
            <div className="space-y-4">
              <Tabs defaultValue="overview">
                <TabsList>
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="performance">Performance</TabsTrigger>
                  <TabsTrigger value="trends">Trends</TabsTrigger>
                </TabsList>
                
                <TabsContent value="overview" className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Total Jobs</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{statistics.totalJobs}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Success Rate</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{statistics.successRate.toFixed(1)}%</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Records Processed</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{statistics.totalRecordsProcessed.toLocaleString()}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Throughput</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{statistics.performance.throughput}</div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>
                
                <TabsContent value="performance" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Top Entities</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {statistics.topEntities.map((entity, index) => (
                          <div key={index} className="flex items-center justify-between">
                            <div>
                              <div className="font-medium">{entity.entityType}</div>
                              <div className="text-sm text-muted-foreground">{entity.count} jobs</div>
                            </div>
                            <div className="text-right">
                              <div className="font-medium">{entity.successRate.toFixed(1)}%</div>
                              <Progress value={entity.successRate} className="w-32" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
                
                <TabsContent value="trends" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Peak Processing Times</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {statistics.performance.peakProcessingTimes.map((time, index) => (
                          <div key={index} className="flex items-center justify-between">
                            <span className="text-sm">{time.hour}</span>
                            <div className="flex items-center space-x-4">
                              <div className="flex items-center space-x-1">
                                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                <span className="text-sm">{time.jobs} jobs</span>
                              </div>
                              <div className="flex items-center space-x-1">
                                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                                <span className="text-sm">{time.records.toLocaleString()} records</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Actions Dialog */}
      <Dialog open={showBulkActions} onOpenChange={setShowBulkActions}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk Actions</DialogTitle>
            <DialogDescription>
              Perform actions on {selectedJobs.size} selected jobs
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Button
                variant="outline"
                onClick={() => handleBulkAction('cancel')}
                className="w-full"
              >
                <Pause className="w-4 h-4 mr-2" />
                Cancel
              </Button>
              <Button
                variant="outline"
                onClick={() => handleBulkAction('retry')}
                className="w-full"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Retry Failed
              </Button>
              <Button
                variant="outline"
                onClick={() => handleBulkAction('delete')}
                className="w-full"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
              <Button
                variant="outline"
                onClick={() => handleBulkAction('export')}
                className="w-full"
              >
                <Download className="w-4 h-4 mr-2" />
                Export Results
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
