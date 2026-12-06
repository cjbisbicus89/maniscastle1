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
  Play, 
  Pause, 
  Square, 
  RotateCcw, 
  Check, 
  X, 
  AlertTriangle, 
  Info, 
  FileText, 
  Users, 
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
  Grid3X3,
  List,
  Search,
  Filter,
  MoreHorizontal
} from 'lucide-react';

/**
 * Advanced Bulk Editor Component - Sprint 4 Implementation
 * Frontend Specialist Implementation
 * 
 * Componente avanzado para edición masiva con drag & drop
 * Soporte para plantillas, validación en tiempo real y seguimiento
 */

interface BulkOperation {
  id: string;
  type: 'create' | 'update' | 'delete' | 'import' | 'export';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  totalItems: number;
  processedItems: number;
  successfulItems: number;
  failedItems: number;
  skippedItems: number;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  template?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  createdBy: string;
  errors: Array<{
    id: string;
    message: string;
    details?: any;
  }>;
  metadata: {
    entityType: string;
    fields: string[];
    validation: {
      strictMode: boolean;
      skipErrors: boolean;
      dryRun: boolean;
    };
  };
}

interface BulkTemplate {
  id: string;
  name: string;
  description: string;
  type: string;
  entityType: string;
  fields: Array<{
    name: string;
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
    batchSize: number;
    maxRetries: number;
    timeout: number;
    priority: string;
  };
  isActive: boolean;
  usageCount: number;
  createdBy: string;
  createdAt: Date;
}

interface BulkItem {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'skipped';
  data: Record<string, any>;
  errors: Array<{
    field: string;
    message: string;
    severity: 'error' | 'warning';
  }>;
  warnings: Array<{
    field: string;
    message: string;
  }>;
  validationResult?: {
    valid: boolean;
    score: number;
    issues: string[];
  };
}

interface ValidationRule {
  id: string;
  field: string;
  type: 'required' | 'format' | 'range' | 'custom';
  rule: string;
  message: string;
  severity: 'error' | 'warning';
  enabled: boolean;
}

export default function AdvancedBulkEditor() {
  const [activeTab, setActiveTab] = useState('editor');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [bulkOperations, setBulkOperations] = useState<BulkOperation[]>([]);
  const [templates, setTemplates] = useState<BulkTemplate[]>([]);
  const [currentOperation, setCurrentOperation] = useState<BulkOperation | null>(null);
  const [bulkItems, setBulkItems] = useState<BulkItem[]>([]);
  const [validationRules, setValidationRules] = useState<ValidationRule[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Mock data
  useEffect(() => {
    // Mock templates
    const mockTemplates: BulkTemplate[] = [
      {
        id: 'user-bulk-create',
        name: 'Bulk User Creation',
        description: 'Create multiple users from CSV/Excel data',
        type: 'create',
        entityType: 'User',
        fields: [
          { name: 'email', type: 'email', required: true },
          { name: 'first_name', type: 'text', required: true },
          { name: 'last_name', type: 'text', required: true },
          { name: 'role', type: 'select', required: true, options: ['Sales User', 'Accounts Manager', 'System Manager'] },
          { name: 'enabled', type: 'boolean', required: false, defaultValue: true }
        ],
        settings: {
          batchSize: 50,
          maxRetries: 3,
          timeout: 30000,
          priority: 'medium'
        },
        isActive: true,
        usageCount: 156,
        createdBy: 'admin@frutossecos.local',
        createdAt: new Date('2026-03-15')
      },
      {
        id: 'role-bulk-assignment',
        name: 'Bulk Role Assignment',
        description: 'Assign roles to multiple users',
        type: 'update',
        entityType: 'User',
        fields: [
          { name: 'users', type: 'multiselect', required: true },
          { name: 'role', type: 'select', required: true, options: ['Sales User', 'Accounts Manager', 'System Manager'] },
          { name: 'replace_existing', type: 'boolean', required: false, defaultValue: false }
        ],
        settings: {
          batchSize: 100,
          maxRetries: 2,
          timeout: 15000,
          priority: 'high'
        },
        isActive: true,
        usageCount: 89,
        createdBy: 'admin@frutossecos.local',
        createdAt: new Date('2026-03-10')
      }
    ];
    setTemplates(mockTemplates);

    // Mock operations
    const mockOperations: BulkOperation[] = [
      {
        id: 'op-1',
        type: 'create',
        status: 'completed',
        progress: 100,
        totalItems: 150,
        processedItems: 150,
        successfulItems: 145,
        failedItems: 5,
        skippedItems: 0,
        startTime: new Date('2026-04-05T10:30:00'),
        endTime: new Date('2026-04-05T10:35:00'),
        duration: 300000,
        template: 'user-bulk-create',
        priority: 'medium',
        createdBy: 'admin@frutossecos.local',
        errors: [],
        metadata: {
          entityType: 'User',
          fields: ['email', 'first_name', 'last_name', 'role'],
          validation: {
            strictMode: true,
            skipErrors: false,
            dryRun: false
          }
        }
      },
      {
        id: 'op-2',
        type: 'update',
        status: 'running',
        progress: 65,
        totalItems: 200,
        processedItems: 130,
        successfulItems: 125,
        failedItems: 3,
        skippedItems: 2,
        startTime: new Date('2026-04-06T09:15:00'),
        template: 'role-bulk-assignment',
        priority: 'high',
        createdBy: 'manager@frutossecos.local',
        errors: [
          { id: 'err-1', message: 'User not found: user45@example.com' },
          { id: 'err-2', message: 'Invalid role: InvalidRole' }
        ],
        metadata: {
          entityType: 'User',
          fields: ['users', 'role'],
          validation: {
            strictMode: false,
            skipErrors: true,
            dryRun: false
          }
        }
      }
    ];
    setBulkOperations(mockOperations);

    // Mock validation rules
    const mockValidationRules: ValidationRule[] = [
      {
        id: 'email-required',
        field: 'email',
        type: 'required',
        rule: 'required',
        message: 'Email is required',
        severity: 'error',
        enabled: true
      },
      {
        id: 'email-format',
        field: 'email',
        type: 'format',
        rule: 'email',
        message: 'Invalid email format',
        severity: 'error',
        enabled: true
      },
      {
        id: 'name-min-length',
        field: 'first_name',
        type: 'range',
        rule: 'min:2',
        message: 'First name must be at least 2 characters',
        severity: 'warning',
        enabled: true
      }
    ];
    setValidationRules(mockValidationRules);
  }, []);

  // Generate mock bulk items
  const generateMockItems = useCallback((count: number): BulkItem[] => {
    const items: BulkItem[] = [];
    for (let i = 0; i < count; i++) {
      items.push({
        id: `item-${i + 1}`,
        status: 'pending',
        data: {
          email: `user${i + 1}@example.com`,
          first_name: `User${i + 1}`,
          last_name: `Test${i + 1}`,
          role: ['Sales User', 'Accounts Manager', 'System Manager'][Math.floor(Math.random() * 3)]
        },
        errors: [],
        warnings: [],
        validationResult: {
          valid: Math.random() > 0.1,
          score: Math.floor(Math.random() * 100),
          issues: Math.random() > 0.7 ? ['Missing field', 'Invalid format'] : []
        }
      });
    }
    return items;
  }, []);

  // Filter operations
  const filteredOperations = useMemo(() => {
    return bulkOperations.filter(op => {
      const matchesSearch = searchTerm === '' || 
        op.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        op.type.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesType = filterType === 'all' || op.type === filterType;
      const matchesStatus = filterStatus === 'all' || op.status === filterStatus;
      
      return matchesSearch && matchesType && matchesStatus;
    });
  }, [bulkOperations, searchTerm, filterType, filterStatus]);

  // Calculate statistics
  const statistics = useMemo(() => {
    const total = bulkOperations.length;
    const completed = bulkOperations.filter(op => op.status === 'completed').length;
    const failed = bulkOperations.filter(op => op.status === 'failed').length;
    const running = bulkOperations.filter(op => op.status === 'running').length;
    
    return {
      total,
      completed,
      failed,
      running,
      successRate: total > 0 ? (completed / total) * 100 : 0
    };
  }, [bulkOperations]);

  // Handle template selection
  const handleTemplateSelect = (template: BulkTemplate) => {
    const newOperation: BulkOperation = {
      id: `op-${Date.now()}`,
      type: template.type as any,
      status: 'pending',
      progress: 0,
      totalItems: 0,
      processedItems: 0,
      successfulItems: 0,
      failedItems: 0,
      skippedItems: 0,
      startTime: new Date(),
      template: template.name,
      priority: template.settings.priority as any,
      createdBy: 'current-user',
      errors: [],
      metadata: {
        entityType: template.entityType,
        fields: template.fields.map(f => f.name),
        validation: {
          strictMode: true,
          skipErrors: false,
          dryRun: false
        }
      }
    };
    
    setCurrentOperation(newOperation);
    setShowTemplates(false);
    
    // Generate mock items based on template
    const mockItems = generateMockItems(50);
    setBulkItems(mockItems);
  };

  // Handle operation execution
  const handleExecuteOperation = async (dryRun: boolean = false) => {
    if (!currentOperation) return;
    
    setIsProcessing(true);
    
    // Update operation status
    const updatedOperation = { ...currentOperation };
    updatedOperation.status = dryRun ? 'pending' : 'running';
    updatedOperation.totalItems = bulkItems.length;
    setCurrentOperation(updatedOperation);
    
    // Simulate processing
    for (let i = 0; i < bulkItems.length; i++) {
      const item = bulkItems[i];
      item.status = 'processing';
      
      // Simulate validation
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Simulate processing result
      const success = Math.random() > 0.1;
      item.status = success ? 'completed' : 'failed';
      
      if (success) {
        updatedOperation.successfulItems++;
      } else {
        updatedOperation.failedItems++;
        item.errors.push({
          field: 'email',
          message: 'Processing failed',
          severity: 'error'
        });
      }
      
      updatedOperation.processedItems++;
      updatedOperation.progress = Math.round((updatedOperation.processedItems / updatedOperation.totalItems) * 100);
      
      setBulkItems([...bulkItems]);
      setCurrentOperation({ ...updatedOperation });
    }
    
    if (!dryRun) {
      updatedOperation.status = updatedOperation.failedItems > 0 ? 'failed' : 'completed';
      updatedOperation.endTime = new Date();
      updatedOperation.duration = Date.now() - updatedOperation.startTime.getTime();
      
      setBulkOperations([...bulkOperations, updatedOperation]);
    }
    
    setIsProcessing(false);
  };

  // Handle item selection
  const handleItemSelect = (itemId: string) => {
    const newSelected = new Set(selectedItems);
    if (newSelected.has(itemId)) {
      newSelected.delete(itemId);
    } else {
      newSelected.add(itemId);
    }
    setSelectedItems(newSelected);
  };

  // Handle item validation
  const handleValidateItem = (item: BulkItem) => {
    const issues: string[] = [];
    
    validationRules.forEach(rule => {
      if (!rule.enabled) return;
      
      const value = item.data[rule.field];
      
      switch (rule.type) {
        case 'required':
          if (!value || value === '') {
            issues.push(rule.message);
          }
          break;
        case 'format':
          if (rule.rule === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            issues.push(rule.message);
          }
          break;
        case 'range':
          if (rule.rule.startsWith('min:') && value && value.length < parseInt(rule.rule.split(':')[1])) {
            issues.push(rule.message);
          }
          break;
      }
    });
    
    item.validationResult = {
      valid: issues.length === 0,
      score: Math.max(0, 100 - (issues.length * 20)),
      issues
    };
    
    setBulkItems([...bulkItems]);
  };

  // Render operation status badge
  const renderStatusBadge = (status: string) => {
    const variants = {
      pending: 'secondary',
      running: 'default',
      completed: 'default',
      failed: 'destructive',
      cancelled: 'secondary'
    } as const;
    
    return (
      <Badge variant={variants[status as keyof typeof variants]} className="capitalize">
        {status}
      </Badge>
    );
  };

  // Render priority badge
  const renderPriorityBadge = (priority: string) => {
    const colors = {
      low: 'bg-gray-100 text-gray-800',
      medium: 'bg-blue-100 text-blue-800',
      high: 'bg-orange-100 text-orange-800',
      critical: 'bg-red-100 text-red-800'
    };
    
    return (
      <Badge className={colors[priority as keyof typeof colors]}>
        {priority}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Advanced Bulk Editor</h2>
          <p className="text-muted-foreground">
            Advanced bulk operations with validation and monitoring
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            onClick={() => setShowTemplates(true)}
          >
            <FileText className="w-4 h-4 mr-2" />
            Templates
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowValidation(true)}
          >
            <Settings className="w-4 h-4 mr-2" />
            Validation Rules
          </Button>
          <Button onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}>
            {viewMode === 'grid' ? <List className="w-4 h-4" /> : <Grid3X3 className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Operations</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statistics.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <Check className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statistics.successRate.toFixed(1)}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Running</CardTitle>
            <Play className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statistics.running}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
            <X className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statistics.failed}</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="editor">Editor</TabsTrigger>
          <TabsTrigger value="operations">Operations</TabsTrigger>
          <TabsTrigger value="monitoring">Monitoring</TabsTrigger>
        </TabsList>

        {/* Editor Tab */}
        <TabsContent value="editor" className="space-y-4">
          {currentOperation ? (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{currentOperation.template}</CardTitle>
                    <CardDescription>
                      {currentOperation.type} operation for {currentOperation.metadata.entityType}
                    </CardDescription>
                  </div>
                  <div className="flex items-center space-x-2">
                    {renderPriorityBadge(currentOperation.priority)}
                    <Button
                      variant="outline"
                      onClick={() => setShowPreview(true)}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      Preview
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleExecuteOperation(true)}
                      disabled={isProcessing}
                    >
                      <EyeOff className="w-4 h-4 mr-2" />
                      Dry Run
                    </Button>
                    <Button
                      onClick={() => handleExecuteOperation(false)}
                      disabled={isProcessing}
                    >
                      <Play className="w-4 h-4 mr-2" />
                      {isProcessing ? 'Processing...' : 'Execute'}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {/* Progress */}
                {isProcessing && (
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">Progress</span>
                      <span className="text-sm text-muted-foreground">
                        {currentOperation.processedItems} / {currentOperation.totalItems}
                      </span>
                    </div>
                    <Progress value={currentOperation.progress} className="w-full" />
                  </div>
                )}

                {/* Items Grid/List */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Items ({bulkItems.length})</h3>
                    <div className="flex items-center space-x-2">
                      <Input
                        placeholder="Search items..."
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
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="processing">Processing</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                          <SelectItem value="failed">Failed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {bulkItems.map((item) => (
                        <Card key={item.id} className="cursor-pointer">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  checked={selectedItems.has(item.id)}
                                  onCheckedChange={() => handleItemSelect(item.id)}
                                />
                                <span className="text-sm font-medium">{item.id}</span>
                              </div>
                              {renderStatusBadge(item.status)}
                            </div>
                            
                            <div className="space-y-2">
                              {Object.entries(item.data).map(([key, value]) => (
                                <div key={key} className="flex items-center justify-between">
                                  <span className="text-sm text-muted-foreground">{key}:</span>
                                  <span className="text-sm font-medium">{String(value)}</span>
                                </div>
                              ))}
                            </div>

                            {item.validationResult && (
                              <div className="mt-3 pt-3 border-t">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-sm font-medium">Validation</span>
                                  <Badge variant={item.validationResult.valid ? 'default' : 'destructive'}>
                                    {item.validationResult.score}%
                                  </Badge>
                                </div>
                                {item.validationResult.issues.length > 0 && (
                                  <div className="space-y-1">
                                    {item.validationResult.issues.map((issue, index) => (
                                      <Alert key={index} className="py-1">
                                        <AlertTriangle className="h-3 w-3" />
                                        <AlertDescription className="text-xs">
                                          {issue}
                                        </AlertDescription>
                                      </Alert>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {item.errors.length > 0 && (
                              <div className="mt-3 pt-3 border-t">
                                <div className="space-y-1">
                                  {item.errors.map((error, index) => (
                                    <Alert key={index} variant="destructive" className="py-1">
                                      <X className="h-3 w-3" />
                                      <AlertDescription className="text-xs">
                                        {error.field}: {error.message}
                                      </AlertDescription>
                                    </Alert>
                                  ))}
                                </div>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="border rounded-lg">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left p-3">
                              <Checkbox
                                checked={selectedItems.size === bulkItems.length}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setSelectedItems(new Set(bulkItems.map(item => item.id)));
                                  } else {
                                    setSelectedItems(new Set());
                                  }
                                }}
                              />
                            </th>
                            <th className="text-left p-3">ID</th>
                            <th className="text-left p-3">Status</th>
                            <th className="text-left p-3">Data</th>
                            <th className="text-left p-3">Validation</th>
                            <th className="text-left p-3">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bulkItems.map((item) => (
                            <tr key={item.id} className="border-b">
                              <td className="p-3">
                                <Checkbox
                                  checked={selectedItems.has(item.id)}
                                  onCheckedChange={() => handleItemSelect(item.id)}
                                />
                              </td>
                              <td className="p-3 font-medium">{item.id}</td>
                              <td className="p-3">{renderStatusBadge(item.status)}</td>
                              <td className="p-3">
                                <div className="space-y-1">
                                  {Object.entries(item.data).map(([key, value]) => (
                                    <div key={key} className="text-sm">
                                      <span className="font-medium">{key}:</span> {String(value)}
                                    </div>
                                  ))}
                                </div>
                              </td>
                              <td className="p-3">
                                {item.validationResult && (
                                  <Badge variant={item.validationResult.valid ? 'default' : 'destructive'}>
                                    {item.validationResult.score}%
                                  </Badge>
                                )}
                              </td>
                              <td className="p-3">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleValidateItem(item)}
                                >
                                  <RefreshCw className="w-3 h-3" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileText className="w-12 h-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Operation Selected</h3>
                <p className="text-muted-foreground mb-4">Select a template to start a bulk operation</p>
                <Button onClick={() => setShowTemplates(true)}>
                  <FileText className="w-4 h-4 mr-2" />
                  Select Template
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Operations Tab */}
        <TabsContent value="operations" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Operation History</CardTitle>
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="Search operations..."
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
                      <SelectItem value="create">Create</SelectItem>
                      <SelectItem value="update">Update</SelectItem>
                      <SelectItem value="delete">Delete</SelectItem>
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
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredOperations.map((operation) => (
                  <Card key={operation.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <h3 className="font-semibold">{operation.template}</h3>
                            {renderStatusBadge(operation.status)}
                            {renderPriorityBadge(operation.priority)}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {operation.type} • {operation.metadata.entityType} • {operation.createdBy}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {operation.startTime.toLocaleString()} • 
                            {operation.endTime ? ` • ${operation.endTime.toLocaleString()}` : ''}
                          </div>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="text-sm">
                            <span className="font-medium">{operation.processedItems}</span> / {operation.totalItems}
                          </div>
                          <Progress value={operation.progress} className="w-32" />
                          <div className="text-xs text-muted-foreground">
                            {operation.successfulItems} success • {operation.failedItems} failed
                          </div>
                        </div>
                      </div>
                      
                      {operation.errors.length > 0 && (
                        <div className="mt-3 pt-3 border-t">
                          <div className="space-y-1">
                            {operation.errors.map((error) => (
                              <Alert key={error.id} variant="destructive" className="py-2">
                                <AlertTriangle className="h-3 w-3" />
                                <AlertDescription className="text-xs">
                                  {error.message}
                                </AlertDescription>
                              </Alert>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Monitoring Tab */}
        <TabsContent value="monitoring" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>System Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">CPU Usage</span>
                    <span className="text-sm">45%</span>
                  </div>
                  <Progress value={45} />
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Memory Usage</span>
                    <span className="text-sm">62%</span>
                  </div>
                  <Progress value={62} />
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Queue Size</span>
                    <span className="text-sm">23</span>
                  </div>
                  <Progress value={23} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {bulkOperations.slice(0, 5).map((operation) => (
                    <div key={operation.id} className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className={`w-2 h-2 rounded-full ${
                          operation.status === 'completed' ? 'bg-green-500' :
                          operation.status === 'failed' ? 'bg-red-500' :
                          operation.status === 'running' ? 'bg-blue-500' : 'bg-gray-500'
                        }`} />
                        <span className="text-sm">{operation.template}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {operation.startTime.toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Templates Dialog */}
      <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Select Template</DialogTitle>
            <DialogDescription>
              Choose a template to start a bulk operation
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {templates.map((template) => (
              <Card key={template.id} className="cursor-pointer hover:bg-accent">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <h3 className="font-semibold">{template.name}</h3>
                      <p className="text-sm text-muted-foreground">{template.description}</p>
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">{template.type}</Badge>
                        <Badge variant="outline">{template.entityType}</Badge>
                        <span className="text-xs text-muted-foreground">
                          Used {template.usageCount} times
                        </span>
                      </div>
                    </div>
                    <Button onClick={() => handleTemplateSelect(template)}>
                      Select
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Validation Rules Dialog */}
      <Dialog open={showValidation} onOpenChange={setShowValidation}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Validation Rules</DialogTitle>
            <DialogDescription>
              Configure validation rules for bulk operations
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {validationRules.map((rule) => (
              <Card key={rule.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <h3 className="font-semibold">{rule.field}</h3>
                      <p className="text-sm text-muted-foreground">{rule.message}</p>
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">{rule.type}</Badge>
                        <Badge variant={rule.severity === 'error' ? 'destructive' : 'secondary'}>
                          {rule.severity}
                        </Badge>
                      </div>
                    </div>
                    <Switch
                      checked={rule.enabled}
                      onCheckedChange={(enabled) => {
                        const updatedRules = validationRules.map(r => 
                          r.id === rule.id ? { ...r, enabled } : r
                        );
                        setValidationRules(updatedRules);
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Operation Preview</DialogTitle>
            <DialogDescription>
              Preview the bulk operation before execution
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {currentOperation && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-semibold">Operation Details</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Type:</span>
                        <span>{currentOperation.type}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Entity:</span>
                        <span>{currentOperation.metadata.entityType}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Priority:</span>
                        {renderPriorityBadge(currentOperation.priority)}
                      </div>
                      <div className="flex justify-between">
                        <span>Validation:</span>
                        <span>{currentOperation.metadata.validation.strictMode ? 'Strict' : 'Lenient'}</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold">Summary</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Total Items:</span>
                        <span>{bulkItems.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Valid Items:</span>
                        <span>{bulkItems.filter(item => item.validationResult?.valid).length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Invalid Items:</span>
                        <span>{bulkItems.filter(item => !item.validationResult?.valid).length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Estimated Duration:</span>
                        <span>~{bulkItems.length * 2}s</span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div>
                  <h3 className="font-semibold mb-2">Sample Items</h3>
                  <div className="border rounded-lg p-4">
                    <div className="space-y-2">
                      {bulkItems.slice(0, 3).map((item, index) => (
                        <div key={item.id} className="border-b pb-2 last:border-b-0">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{item.id}</span>
                            {renderStatusBadge(item.status)}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {Object.entries(item.data).map(([key, value]) => (
                              <span key={key} className="mr-4">
                                {key}: {String(value)}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
