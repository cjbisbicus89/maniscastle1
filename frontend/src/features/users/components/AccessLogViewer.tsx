import React, { useState, useEffect, useCallback } from 'react';
import { format, formatDistanceToNow, parseISO, startOfDay, endOfDay, subDays } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Download,
  FileText,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Search,
  Filter,
  Calendar,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Shield,
  Activity,
  Clock,
  User,
  Globe,
  Database,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Eye,
  EyeOff
} from 'lucide-react';

/**
 * Access Log Viewer Component - Sprint 3 Implementation
 * Frontend Specialist Implementation
 * 
 * Visualizador de logs de acceso y exportaciones
 * Con métricas de seguridad y detección de patrones sospechosos
 */

interface AccessLog {
  id: string;
  timestamp: string;
  userId: string;
  userEmail: string;
  exportType: 'csv' | 'excel' | 'pdf' | 'json' | 'print' | 'email';
  doctype: string;
  docname: string;
  reportName?: string;
  page?: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  parameters: Record<string, any>;
  filters: Record<string, any>;
  rowCount: number;
  fileSize?: number;
  duration: number;
  status: 'success' | 'failed' | 'cancelled';
  errorMessage?: string;
  ipAddress: string;
  userAgent: string;
  sessionId: string;
  module: string;
  complianceFlags: string[];
}

interface AccessFilter {
  userId?: string;
  userEmail?: string;
  exportType?: string;
  doctype?: string;
  docname?: string;
  reportName?: string;
  page?: string;
  method?: string;
  status?: string;
  module?: string;
  startDate?: Date;
  endDate?: Date;
  ipAddress?: string;
  sessionId?: string;
  complianceFlags?: string[];
  minDuration?: number;
  maxDuration?: number;
  minRowCount?: number;
  maxRowCount?: number;
  limit?: number;
  offset?: number;
  orderBy?: 'timestamp' | 'user' | 'exportType' | 'duration' | 'rowCount';
  orderDirection?: 'asc' | 'desc';
}

interface AccessSummary {
  totalAccesses: number;
  accessesByUser: Record<string, number>;
  accessesByExportType: Record<string, number>;
  accessesByDoctype: Record<string, number>;
  accessesByModule: Record<string, number>;
  accessesByStatus: Record<string, number>;
  topUsers: Array<{ user: string; count: number; email: string }>;
  topExportTypes: Array<{ exportType: string; count: number }>;
  topDoctypes: Array<{ doctype: string; count: number }>;
  recentAccesses: AccessLog[];
  averageDuration: number;
  totalDataExported: number;
  errorRate: number;
  complianceScore: number;
}

interface SecurityAlert {
  id: string;
  timestamp: string;
  type: 'suspicious_access' | 'bulk_export' | 'unusual_pattern' | 'compliance_violation' | 'failed_access';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  userId?: string;
  userEmail?: string;
  details: Record<string, any>;
  ipAddress: string;
  affectedRecords: number;
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
}

interface AccessLogViewerProps {
  userId?: string;
  initialFilter?: Partial<AccessFilter>;
  onAccessSelect?: (access: AccessLog) => void;
  showFilters?: boolean;
  showSummary?: boolean;
  showSecurityAlerts?: boolean;
  maxHeight?: number;
  className?: string;
}

const SELECT_ALL_VALUE = '__all__';

const AccessLogViewer: React.FC<AccessLogViewerProps> = ({
  userId,
  initialFilter = {},
  onAccessSelect,
  showFilters = true,
  showSummary = true,
  showSecurityAlerts = true,
  maxHeight = 600,
  className = ''
}: AccessLogViewerProps) => {
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([]);
  const [summary, setSummary] = useState<AccessSummary | null>(null);
  const [securityAlerts, setSecurityAlerts] = useState<SecurityAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AccessFilter>({
    ...initialFilter,
    userId,
    limit: 50,
    orderBy: 'timestamp',
    orderDirection: 'desc'
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [selectedAccess, setSelectedAccess] = useState<AccessLog | null>(null);
  const [viewMode, setViewMode] = useState<'timeline' | 'table'>('table');
  const [showComplianceDetails, setShowComplianceDetails] = useState(false);

  // Cargar logs de acceso
  const loadAccessLogs = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Simulación de llamada API - en producción esto llamaría al backend
      const mockAccessLogs: AccessLog[] = [
        {
          id: '1',
          timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
          userId: 'user1',
          userEmail: 'john.doe@frutossecos.local',
          exportType: 'excel',
          doctype: 'Sales Order',
          docname: 'SO-2024-001',
          method: 'GET',
          parameters: { format: 'excel', include_details: true },
          filters: { date_from: '2024-01-01', date_to: '2024-01-31' },
          rowCount: 250,
          fileSize: 1024000,
          duration: 3500,
          status: 'success',
          ipAddress: '192.168.1.100',
          userAgent: 'Mozilla/5.0',
          sessionId: 'sess_123',
          module: 'Sales',
          complianceFlags: ['bulk_export', 'high_volume']
        },
        {
          id: '2',
          timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
          userId: 'user2',
          userEmail: 'jane.smith@frutossecos.local',
          exportType: 'csv',
          doctype: 'Customer',
          docname: 'customer-list',
          method: 'GET',
          parameters: { format: 'csv', headers: true },
          filters: { status: 'Active' },
          rowCount: 1500,
          fileSize: 512000,
          duration: 2800,
          status: 'success',
          ipAddress: '192.168.1.101',
          userAgent: 'Mozilla/5.0',
          sessionId: 'sess_456',
          module: 'CRM',
          complianceFlags: ['gdpr_personal_data', 'bulk_export']
        },
        {
          id: '3',
          timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
          userId: 'user3',
          userEmail: 'admin@frutossecos.local',
          exportType: 'pdf',
          doctype: 'Report',
          docname: 'financial-summary',
          reportName: 'Financial Summary Q1',
          method: 'POST',
          parameters: { format: 'pdf', landscape: true },
          filters: {},
          rowCount: 50,
          fileSize: 2048000,
          duration: 5000,
          status: 'success',
          ipAddress: '192.168.1.102',
          userAgent: 'Mozilla/5.0',
          sessionId: 'sess_789',
          module: 'Reports',
          complianceFlags: []
        },
        {
          id: '4',
          timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
          userId: 'user1',
          userEmail: 'john.doe@frutossecos.local',
          exportType: 'excel',
          doctype: 'User',
          docname: 'user-list',
          method: 'GET',
          parameters: { format: 'excel', include_permissions: true },
          filters: { role: 'Sales User' },
          rowCount: 75,
          duration: 1500,
          status: 'failed',
          errorMessage: 'Insufficient permissions for user data export',
          ipAddress: '192.168.1.100',
          userAgent: 'Mozilla/5.0',
          sessionId: 'sess_123',
          module: 'User Management',
          complianceFlags: ['gdpr_personal_data', 'failed_access']
        }
      ];

      // Aplicar filtros y búsqueda
      let filteredLogs = mockAccessLogs;

      if (searchQuery) {
        filteredLogs = filteredLogs.filter(log =>
          log.doctype.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.docname.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.userEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.exportType.toLowerCase().includes(searchQuery.toLowerCase())
        );
      }

      if (filter.userId) {
        filteredLogs = filteredLogs.filter(l => l.userId === filter.userId);
      }

      if (filter.exportType) {
        filteredLogs = filteredLogs.filter(l => l.exportType === filter.exportType);
      }

      if (filter.status) {
        filteredLogs = filteredLogs.filter(l => l.status === filter.status);
      }

      if (filter.module) {
        filteredLogs = filteredLogs.filter(l => l.module === filter.module);
      }

      if (filter.minRowCount) {
        filteredLogs = filteredLogs.filter(l => l.rowCount >= filter.minRowCount!);
      }

      if (filter.maxDuration) {
        filteredLogs = filteredLogs.filter(l => l.duration <= filter.maxDuration!);
      }

      setAccessLogs(filteredLogs);

      // Generar resumen
      const mockSummary: AccessSummary = {
        totalAccesses: filteredLogs.length,
        accessesByUser: {
          'john.doe@frutossecos.local': 2,
          'jane.smith@frutossecos.local': 1,
          'admin@frutossecos.local': 1
        },
        accessesByExportType: {
          'excel': 2,
          'csv': 1,
          'pdf': 1
        },
        accessesByDoctype: {
          'Sales Order': 1,
          'Customer': 1,
          'Report': 1,
          'User': 1
        },
        accessesByModule: {
          'Sales': 1,
          'CRM': 1,
          'Reports': 1,
          'User Management': 1
        },
        accessesByStatus: {
          'success': 3,
          'failed': 1
        },
        topUsers: [
          { user: 'john.doe@frutossecos.local', count: 2, email: 'john.doe@frutossecos.local' },
          { user: 'jane.smith@frutossecos.local', count: 1, email: 'jane.smith@frutossecos.local' },
          { user: 'admin@frutossecos.local', count: 1, email: 'admin@frutossecos.local' }
        ],
        topExportTypes: [
          { exportType: 'excel', count: 2 },
          { exportType: 'csv', count: 1 },
          { exportType: 'pdf', count: 1 }
        ],
        topDoctypes: [
          { doctype: 'Sales Order', count: 1 },
          { doctype: 'Customer', count: 1 },
          { doctype: 'Report', count: 1 },
          { doctype: 'User', count: 1 }
        ],
        recentAccesses: filteredLogs.slice(0, 5),
        averageDuration: 3200,
        totalDataExported: 3575000,
        errorRate: 25,
        complianceScore: 75
      };

      setSummary(mockSummary);

      // Generar alertas de seguridad
      const mockSecurityAlerts: SecurityAlert[] = [
        {
          id: '1',
          timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
          type: 'bulk_export',
          severity: 'high',
          description: 'Bulk export detected: 1500 Customer records',
          userId: 'user2',
          userEmail: 'jane.smith@frutossecos.local',
          details: { exportType: 'csv', rowCount: 1500, threshold: 1000 },
          ipAddress: '192.168.1.101',
          affectedRecords: 1500,
          resolved: false
        },
        {
          id: '2',
          timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
          type: 'compliance_violation',
          severity: 'medium',
          description: 'GDPR personal data export attempt without proper authorization',
          userId: 'user1',
          userEmail: 'john.doe@frutossecos.local',
          details: { doctype: 'User', exportType: 'excel', reason: 'Insufficient permissions' },
          ipAddress: '192.168.1.100',
          affectedRecords: 75,
          resolved: false
        }
      ];

      setSecurityAlerts(mockSecurityAlerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load access logs');
    } finally {
      setLoading(false);
    }
  }, [filter, searchQuery]);

  useEffect(() => {
    loadAccessLogs();
  }, [loadAccessLogs]);

  // Obtener icono según tipo de exportación
  const getExportTypeIcon = (exportType: string) => {
    switch (exportType) {
      case 'csv':
        return <Database className="h-4 w-4 text-green-600" />;
      case 'excel':
        return <BarChart3 className="h-4 w-4 text-blue-600" />;
      case 'pdf':
        return <FileText className="h-4 w-4 text-red-600" />;
      case 'json':
        return <Database className="h-4 w-4 text-purple-600" />;
      case 'print':
        return <FileText className="h-4 w-4 text-gray-600" />;
      case 'email':
        return <Globe className="h-4 w-4 text-indigo-600" />;
      default:
        return <Download className="h-4 w-4 text-gray-600" />;
    }
  };

  // Obtener color según estado
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'failed':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'cancelled':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Obtener color según severidad de alerta
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'high':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Formatear tamaño de archivo
  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Formatear duración
  const formatDuration = (duration: number) => {
    if (duration < 1000) return `${duration}ms`;
    if (duration < 60000) return `${(duration / 1000).toFixed(1)}s`;
    return `${(duration / 60000).toFixed(1)}m`;
  };

  // Aplicar filtros
  const applyFilters = (newFilters: Partial<AccessFilter>) => {
    setFilter(prev => ({ ...prev, ...newFilters }));
  };

  // Resetear filtros
  const resetFilters = () => {
    setFilter({
      ...initialFilter,
      userId,
      limit: 50,
      orderBy: 'timestamp',
      orderDirection: 'desc'
    });
    setSearchQuery('');
  };

  // Refrescar datos
  const handleRefresh = () => {
    loadAccessLogs();
  };

  // Exportar logs
  const handleExport = (format: 'csv' | 'excel' | 'json') => {
    // Implementación para exportar logs
    console.log(`Exporting logs in ${format} format`);
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Shield className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">Access Log Viewer</h3>
          {summary && (
            <Badge variant="secondary" className="ml-2">
              {summary.totalAccesses} accesses
            </Badge>
          )}
        </div>
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1">
            <Button
              variant={viewMode === 'table' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('table')}
            >
              <Database className="h-4 w-4 mr-2" />
              Table
            </Button>
            <Button
              variant={viewMode === 'timeline' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('timeline')}
            >
              <Clock className="h-4 w-4 mr-2" />
              Timeline
            </Button>
          </div>
          {showFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFiltersPanel(!showFiltersPanel)}
            >
              <Filter className="h-4 w-4 mr-2" />
              Filters
              {showFiltersPanel ? <ChevronDown className="h-4 w-4 ml-2" /> : <ChevronRight className="h-4 w-4 ml-2" />}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowComplianceDetails(!showComplianceDetails)}
          >
            {showComplianceDetails ? <EyeOff className="h-4 w-4 mr-2" /> : <Eye className="h-4 w-4 mr-2" />}
            Compliance
          </Button>
        </div>
      </div>

      {/* Panel de filtros */}
      {showFilters && showFiltersPanel && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Filters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Export Type</label>
                <Select
                  value={filter.exportType ?? SELECT_ALL_VALUE}
                  onValueChange={(value) => applyFilters({ exportType: value === SELECT_ALL_VALUE ? undefined : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All types</SelectItem>
                    <SelectItem value="csv">CSV</SelectItem>
                    <SelectItem value="excel">Excel</SelectItem>
                    <SelectItem value="pdf">PDF</SelectItem>
                    <SelectItem value="json">JSON</SelectItem>
                    <SelectItem value="print">Print</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Status</label>
                <Select
                  value={filter.status ?? SELECT_ALL_VALUE}
                  onValueChange={(value) => applyFilters({ status: value === SELECT_ALL_VALUE ? undefined : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All statuses</SelectItem>
                    <SelectItem value="success">Success</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Module</label>
                <Select
                  value={filter.module ?? SELECT_ALL_VALUE}
                  onValueChange={(value) => applyFilters({ module: value === SELECT_ALL_VALUE ? undefined : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All modules" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All modules</SelectItem>
                    <SelectItem value="Sales">Sales</SelectItem>
                    <SelectItem value="CRM">CRM</SelectItem>
                    <SelectItem value="Reports">Reports</SelectItem>
                    <SelectItem value="User Management">User Management</SelectItem>
                    <SelectItem value="Inventory">Inventory</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Min Row Count</label>
                <Input
                  type="number"
                  placeholder="Min records"
                  value={filter.minRowCount || ''}
                  onChange={(e) => applyFilters({ minRowCount: e.target.value ? parseInt(e.target.value) : undefined })}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Max Duration (ms)</label>
                <Input
                  type="number"
                  placeholder="Max duration"
                  value={filter.maxDuration || ''}
                  onChange={(e) => applyFilters({ maxDuration: e.target.value ? parseInt(e.target.value) : undefined })}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Sort by</label>
                <Select value={`${filter.orderBy}-${filter.orderDirection}`} onValueChange={(value) => {
                  const [orderBy, orderDirection] = value.split('-');
                  applyFilters({ orderBy: orderBy as any, orderDirection: orderDirection as any });
                }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="timestamp-desc">Newest first</SelectItem>
                    <SelectItem value="timestamp-asc">Oldest first</SelectItem>
                    <SelectItem value="duration-desc">Longest first</SelectItem>
                    <SelectItem value="duration-asc">Shortest first</SelectItem>
                    <SelectItem value="rowCount-desc">Most records</SelectItem>
                    <SelectItem value="rowCount-asc">Least records</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <Button variant="outline" size="sm" onClick={resetFilters}>
                Reset filters
              </Button>
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('excel')}>
                  <Download className="h-4 w-4 mr-2" />
                  Export Excel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Búsqueda */}
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search access logs..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Alertas de seguridad */}
      {showSecurityAlerts && securityAlerts.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center">
                <AlertTriangle className="h-4 w-4 mr-2 text-orange-500" />
                Security Alerts
                <Badge variant="destructive" className="ml-2">
                  {securityAlerts.length}
                </Badge>
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {securityAlerts.map((alert) => (
                <div key={alert.id} className={`p-3 rounded-lg border ${getSeverityColor(alert.severity)}`}>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="font-medium text-sm">{alert.type.replace('_', ' ').toUpperCase()}</span>
                        <Badge variant="outline" className="text-xs">
                          {alert.severity}
                        </Badge>
                      </div>
                      <p className="text-sm mb-2">{alert.description}</p>
                      <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                        <User className="h-3 w-3" />
                        <span>{alert.userEmail || 'System'}</span>
                        <span>•</span>
                        <Clock className="h-3 w-3" />
                        <span>{formatDistanceToNow(parseISO(alert.timestamp), { addSuffix: true })}</span>
                        <span>•</span>
                        <span>{alert.affectedRecords} records affected</span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button variant="outline" size="sm">
                        <Eye className="h-3 w-3 mr-1" />
                        Details
                      </Button>
                      {!alert.resolved && (
                        <Button variant="outline" size="sm">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Resolve
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Resumen */}
      {showSummary && summary && !loading && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{summary.totalAccesses}</div>
                <div className="text-xs text-muted-foreground">Total Accesses</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{summary.accessesByStatus.success || 0}</div>
                <div className="text-xs text-muted-foreground">Successful</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{summary.accessesByStatus.failed || 0}</div>
                <div className="text-xs text-muted-foreground">Failed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">{summary.errorRate.toFixed(1)}%</div>
                <div className="text-xs text-muted-foreground">Error Rate</div>
              </div>
            </div>

            {/* Métricas adicionales */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
              <div className="flex items-center space-x-2">
                <Database className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Total Data Exported:</span>
                <span className="font-medium">{formatFileSize(summary.totalDataExported)}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Avg Duration:</span>
                <span className="font-medium">{formatDuration(summary.averageDuration)}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Shield className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Compliance Score:</span>
                <Badge variant={summary.complianceScore >= 80 ? 'default' : summary.complianceScore >= 60 ? 'secondary' : 'destructive'}>
                  {summary.complianceScore}%
                </Badge>
              </div>
            </div>

            {/* Top export types */}
            <div className="pt-4 border-t">
              <h4 className="text-sm font-medium mb-2">Top Export Types</h4>
              <div className="flex flex-wrap gap-2">
                {summary.topExportTypes.map((type) => (
                  <Badge key={type.exportType} variant="outline" className="text-xs">
                    {type.exportType}: {type.count}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Loading */}
      {loading && (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <Skeleton className="h-4 w-4" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-16 ml-auto" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Tabla de logs */}
      {!loading && !error && viewMode === 'table' && (
        <ScrollArea className={`${maxHeight ? `max-h-[${maxHeight}px]` : ''}`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Document</TableHead>
                <TableHead>Records</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Status</TableHead>
                {showComplianceDetails && <TableHead>Compliance</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {accessLogs.map((log) => (
                <TableRow 
                  key={log.id}
                  className={`cursor-pointer hover:bg-muted/50 ${
                    selectedAccess?.id === log.id ? 'bg-muted' : ''
                  }`}
                  onClick={() => {
                    setSelectedAccess(log);
                    onAccessSelect?.(log);
                  }}
                >
                  <TableCell>
                    <div className="text-sm">
                      <div>{format(parseISO(log.timestamp), 'MMM d, HH:mm')}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDistanceToNow(parseISO(log.timestamp), { addSuffix: true })}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{log.userEmail}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      {getExportTypeIcon(log.exportType)}
                      <span className="text-sm">{log.exportType.toUpperCase()}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <div className="font-medium">{log.doctype}</div>
                      <div className="text-xs text-muted-foreground">{log.docname}</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{log.rowCount.toLocaleString()}</div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{formatFileSize(log.fileSize)}</div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{formatDuration(log.duration)}</div>
                  </TableCell>
                  <TableCell>
                    <Badge className={`text-xs ${getStatusColor(log.status)}`}>
                      {log.status}
                    </Badge>
                  </TableCell>
                  {showComplianceDetails && (
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {log.complianceFlags.map((flag) => (
                          <Badge key={flag} variant="outline" className="text-xs">
                            {flag}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          
          {accessLogs.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <Database className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No access logs found</h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery ? 'Try adjusting your search terms' : 'No access logs match the current filters'}
                </p>
                <Button variant="outline" onClick={resetFilters}>
                  Clear filters
                </Button>
              </CardContent>
            </Card>
          )}
        </ScrollArea>
      )}

      {/* Vista Timeline */}
      {!loading && !error && viewMode === 'timeline' && (
        <ScrollArea className={`${maxHeight ? `max-h-[${maxHeight}px]` : ''}`}>
          <div className="space-y-4">
            {accessLogs.map((log) => (
              <Card key={log.id}>
                <CardContent className="p-4">
                  <div className="flex items-start space-x-3">
                    <div className="flex-shrink-0 mt-1">
                      {getExportTypeIcon(log.exportType)}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="font-medium text-sm">{log.doctype}: {log.docname}</span>
                        <Badge className={`text-xs ${getStatusColor(log.status)}`}>
                          {log.status}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center space-x-2 text-xs text-muted-foreground mb-2">
                        <span>{log.userEmail}</span>
                        <span>•</span>
                        <span>{log.exportType.toUpperCase()}</span>
                        <span>•</span>
                        <span>{log.rowCount.toLocaleString()} records</span>
                        <span>•</span>
                        <span>{formatFileSize(log.fileSize)}</span>
                        <span>•</span>
                        <span>{formatDuration(log.duration)}</span>
                      </div>
                      
                      {log.errorMessage && (
                        <div className="text-sm text-red-600 mb-2">
                          Error: {log.errorMessage}
                        </div>
                      )}
                      
                      {showComplianceDetails && log.complianceFlags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {log.complianceFlags.map((flag) => (
                            <Badge key={flag} variant="outline" className="text-xs">
                              {flag}
                            </Badge>
                          ))}
                        </div>
                      )}
                      
                      <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span>{formatDistanceToNow(parseISO(log.timestamp), { addSuffix: true })}</span>
                        <span>•</span>
                        <span>{format(parseISO(log.timestamp), 'HH:mm:ss')}</span>
                        <span>•</span>
                        <span>{log.ipAddress}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          
          {accessLogs.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No access logs found</h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery ? 'Try adjusting your search terms' : 'No access logs match the current filters'}
                </p>
                <Button variant="outline" onClick={resetFilters}>
                  Clear filters
                </Button>
              </CardContent>
            </Card>
          )}
        </ScrollArea>
      )}

      {/* Detalle de acceso seleccionado */}
      {selectedAccess && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Access Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium">ID:</span>
                <span className="ml-2 text-muted-foreground">{selectedAccess.id}</span>
              </div>
              <div>
                <span className="font-medium">User:</span>
                <span className="ml-2 text-muted-foreground">{selectedAccess.userEmail}</span>
              </div>
              <div>
                <span className="font-medium">Export Type:</span>
                <span className="ml-2 text-muted-foreground">{selectedAccess.exportType}</span>
              </div>
              <div>
                <span className="font-medium">Status:</span>
                <Badge className={`ml-2 ${getStatusColor(selectedAccess.status)}`}>
                  {selectedAccess.status}
                </Badge>
              </div>
              <div>
                <span className="font-medium">Document:</span>
                <span className="ml-2 text-muted-foreground">{selectedAccess.doctype}</span>
              </div>
              <div>
                <span className="font-medium">Records:</span>
                <span className="ml-2 text-muted-foreground">{selectedAccess.rowCount.toLocaleString()}</span>
              </div>
              <div>
                <span className="font-medium">File Size:</span>
                <span className="ml-2 text-muted-foreground">{formatFileSize(selectedAccess.fileSize)}</span>
              </div>
              <div>
                <span className="font-medium">Duration:</span>
                <span className="ml-2 text-muted-foreground">{formatDuration(selectedAccess.duration)}</span>
              </div>
              <div>
                <span className="font-medium">IP Address:</span>
                <span className="ml-2 text-muted-foreground">{selectedAccess.ipAddress}</span>
              </div>
              <div>
                <span className="font-medium">Timestamp:</span>
                <span className="ml-2 text-muted-foreground">
                  {format(parseISO(selectedAccess.timestamp), 'PPpp')}
                </span>
              </div>
            </div>
            
            {selectedAccess.parameters && Object.keys(selectedAccess.parameters).length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Parameters</h4>
                <div className="bg-muted p-3 rounded text-sm">
                  <pre className="whitespace-pre-wrap text-xs">
                    {JSON.stringify(selectedAccess.parameters, null, 2)}
                  </pre>
                </div>
              </div>
            )}
            
            {selectedAccess.filters && Object.keys(selectedAccess.filters).length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Filters</h4>
                <div className="bg-muted p-3 rounded text-sm">
                  <pre className="whitespace-pre-wrap text-xs">
                    {JSON.stringify(selectedAccess.filters, null, 2)}
                  </pre>
                </div>
              </div>
            )}
            
            {selectedAccess.complianceFlags.length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Compliance Flags</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedAccess.complianceFlags.map((flag) => (
                    <Badge key={flag} variant="outline">
                      {flag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
