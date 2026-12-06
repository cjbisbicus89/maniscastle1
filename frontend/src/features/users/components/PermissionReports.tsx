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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { 
  Shield,
  FileText,
  Users,
  Settings,
  Search,
  Filter,
  RefreshCw,
  Download,
  Eye,
  EyeOff,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Info,
  BarChart3,
  PieChart,
  Activity,
  Clock,
  User,
  Lock,
  Unlock,
  Key,
  Database,
  Globe,
  Calendar,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  FileSpreadsheet,
  FileCheck,
  FileX,
  FileQuestion,
  FileWarning
} from 'lucide-react';

const SELECT_ALL_VALUE = '__all__';

/**
 * Permission Reports Component - Sprint 3 Implementation
 * Frontend Specialist Implementation
 * 
 * Sistema completo de reportes de permisos
 * Con análisis de seguridad y cumplimiento
 */

interface PermissionReport {
  id: string;
  name: string;
  description: string;
  type: 'role_permissions' | 'user_permissions' | 'doctype_permissions' | 'compliance_report' | 'security_audit';
  generatedAt: string;
  generatedBy: string;
  period: {
    startDate: string;
    endDate: string;
  };
  data: {
    totalUsers: number;
    totalRoles: number;
    totalDoctypes: number;
    totalPermissions: number;
    userPermissions: UserPermissionData[];
    rolePermissions: RolePermissionData[];
    doctypePermissions: DoctypePermissionData[];
    complianceIssues: ComplianceIssue[];
    securityAlerts: SecurityAlert[];
    summary: PermissionSummary;
  };
}

interface UserPermissionData {
  user: string;
  email: string;
  roles: string[];
  permissions: string[];
  accessLevel: 'low' | 'medium' | 'high' | 'critical';
  lastLogin: string;
  status: 'active' | 'inactive' | 'suspended';
}

interface RolePermissionData {
  role: string;
  users: number;
  permissions: string[];
  accessLevel: 'low' | 'medium' | 'high' | 'critical';
  doctypes: string[];
  isActive: boolean;
  isCustom: boolean;
}

interface DoctypePermissionData {
  doctype: string;
  permissions: PermissionData[];
  totalRoles: number;
  totalUsers: number;
  accessLevel: 'low' | 'medium' | 'high' | 'critical';
  isCustom: boolean;
  module: string;
}

interface PermissionData {
  role: string;
  permissions: {
    read: boolean;
    write: boolean;
    create: boolean;
    delete: boolean;
    submit: boolean;
    cancel: boolean;
    amend: boolean;
    print: boolean;
    email: boolean;
    report: boolean;
    import: boolean;
    export: boolean;
    share: boolean;
    set_user_permissions: boolean;
  };
}

interface ComplianceIssue {
  id: string;
  type: 'excessive_permissions' | 'inactive_users' | 'unused_roles' | 'security_violation' | 'compliance_gap';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  affectedEntities: string[];
  recommendation: string;
  detectedAt: string;
}

interface SecurityAlert {
  id: string;
  type: 'privilege_escalation' | 'unauthorized_access' | 'permission_abuse' | 'security_breach';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  user?: string;
  role?: string;
  doctype?: string;
  timestamp: string;
  resolved: boolean;
}

interface PermissionSummary {
  totalUsers: number;
  totalRoles: number;
  totalDoctypes: number;
  totalPermissions: number;
  averagePermissionsPerUser: number;
  averagePermissionsPerRole: number;
  highPrivilegeUsers: number;
  inactiveUsers: number;
  unusedRoles: number;
  complianceScore: number;
  securityScore: number;
  accessDistribution: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
}

interface PermissionReportsProps {
  userId?: string;
  initialFilter?: Partial<PermissionFilter>;
  onReportSelect?: (report: PermissionReport) => void;
  showFilters?: boolean;
  showCharts?: boolean;
  maxHeight?: number;
  className?: string;
}

interface PermissionFilter {
  type?: string;
  severity?: string;
  startDate?: Date;
  endDate?: Date;
  user?: string;
  role?: string;
  doctype?: string;
  module?: string;
  accessLevel?: string;
  status?: string;
}

export function PermissionReports({
  userId,
  initialFilter = {},
  onReportSelect,
  showFilters = true,
  showCharts = true,
  maxHeight = 600,
  className = ''
}: PermissionReportsProps) {
  const [reports, setReports] = useState<PermissionReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<PermissionFilter>({
    ...initialFilter
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [selectedReport, setSelectedReport] = useState<PermissionReport | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'roles' | 'doctypes' | 'compliance' | 'security'>('overview');
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);

  // Mock data para reportes
  const [mockReports, setMockReports] = useState<PermissionReport[]>([]);
  
  const menu = {
    modules: mockReports
  };

  // Cargar reportes
  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Simulación de llamada API - en producción esto llamaría al backend
      const mockReports: PermissionReport[] = [
        {
          id: '1',
          name: 'Monthly Permission Analysis',
          description: 'Comprehensive analysis of user and role permissions',
          type: 'role_permissions',
          generatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
          generatedBy: 'admin@frutossecos.local',
          period: {
            startDate: subDays(new Date(), 30).toISOString(),
            endDate: new Date().toISOString()
          },
          data: {
            totalUsers: 150,
            totalRoles: 47,
            totalDoctypes: 23,
            totalPermissions: 1250,
            userPermissions: [
              {
                user: 'john.doe@frutossecos.local',
                email: 'john.doe@frutossecos.local',
                roles: ['Sales User', 'Sales Manager'],
                permissions: ['read', 'write', 'create', 'print', 'email'],
                accessLevel: 'medium',
                lastLogin: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
                status: 'active'
              },
              {
                user: 'jane.smith@frutossecos.local',
                email: 'jane.smith@frutossecos.local',
                roles: ['Accounts User', 'Accounts Manager'],
                permissions: ['read', 'write', 'create', 'delete', 'submit', 'print', 'email'],
                accessLevel: 'high',
                lastLogin: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
                status: 'active'
              },
              {
                user: 'admin@frutossecos.local',
                email: 'admin@frutossecos.local',
                roles: ['Administrator', 'System Manager', 'All'],
                permissions: ['read', 'write', 'create', 'delete', 'submit', 'cancel', 'amend', 'print', 'email', 'report', 'import', 'export', 'share', 'set_user_permissions'],
                accessLevel: 'critical',
                lastLogin: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
                status: 'active'
              }
            ],
            rolePermissions: [
              {
                role: 'Sales User',
                users: 25,
                permissions: ['read', 'write', 'create', 'print', 'email'],
                accessLevel: 'medium',
                doctypes: ['Sales Order', 'Customer', 'Quotation'],
                isActive: true,
                isCustom: false
              },
              {
                role: 'Accounts Manager',
                users: 5,
                permissions: ['read', 'write', 'create', 'delete', 'submit', 'print', 'email', 'report'],
                accessLevel: 'high',
                doctypes: ['Sales Invoice', 'Payment Entry', 'Journal Entry'],
                isActive: true,
                isCustom: false
              },
              {
                role: 'Administrator',
                users: 1,
                permissions: ['read', 'write', 'create', 'delete', 'submit', 'cancel', 'amend', 'print', 'email', 'report', 'import', 'export', 'share', 'set_user_permissions'],
                accessLevel: 'critical',
                doctypes: ['User', 'Role', 'Permission', 'Custom DocPerm', 'DocType'],
                isActive: true,
                isCustom: false
              }
            ],
            doctypePermissions: [
              {
                doctype: 'Sales Order',
                permissions: [
                  { role: 'Sales User', permissions: { read: true, write: true, create: true, delete: false, submit: true, cancel: false, amend: false, print: true, email: true, report: true, import: false, export: false, share: false, set_user_permissions: false } },
                  { role: 'Sales Manager', permissions: { read: true, write: true, create: true, delete: true, submit: true, cancel: true, amend: true, print: true, email: true, report: true, import: true, export: true, share: true, set_user_permissions: false } }
                ],
                totalRoles: 2,
                totalUsers: 30,
                accessLevel: 'medium',
                isCustom: false,
                module: 'Selling'
              },
              {
                doctype: 'User',
                permissions: [
                  { role: 'Administrator', permissions: { read: true, write: true, create: true, delete: true, submit: true, cancel: true, amend: true, print: true, email: true, report: true, import: true, export: true, share: true, set_user_permissions: true } }
                ],
                totalRoles: 1,
                totalUsers: 1,
                accessLevel: 'critical',
                isCustom: false,
                module: 'Core'
              }
            ],
            complianceIssues: [
              {
                id: '1',
                type: 'excessive_permissions',
                severity: 'medium',
                description: 'Some users have more permissions than necessary for their role',
                affectedEntities: ['john.doe@frutossecos.local', 'jane.smith@frutossecos.local'],
                recommendation: 'Review and adjust user permissions to follow principle of least privilege',
                detectedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString()
              },
              {
                id: '2',
                type: 'inactive_users',
                severity: 'low',
                description: '5 users have not logged in for more than 90 days',
                affectedEntities: ['user1@frutossecos.local', 'user2@frutossecos.local'],
                recommendation: 'Review inactive users and consider disabling or removing accounts',
                detectedAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString()
              }
            ],
            securityAlerts: [
              {
                id: '1',
                type: 'privilege_escalation',
                severity: 'high',
                description: 'User attempted to access restricted doctype without proper permissions',
                user: 'john.doe@frutossecos.local',
                role: 'Sales User',
                doctype: 'User',
                timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
                resolved: false
              }
            ],
            summary: {
              totalUsers: 150,
              totalRoles: 47,
              totalDoctypes: 23,
              totalPermissions: 1250,
              averagePermissionsPerUser: 8.3,
              averagePermissionsPerRole: 26.6,
              highPrivilegeUsers: 5,
              inactiveUsers: 5,
              unusedRoles: 3,
              complianceScore: 78,
              securityScore: 85,
              accessDistribution: {
                low: 80,
                medium: 45,
                high: 20,
                critical: 5
              }
            }
          }
        },
        {
          id: '2',
          name: 'Security Audit Report',
          description: 'Security audit of permission assignments and access controls',
          type: 'security_audit',
          generatedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
          generatedBy: 'admin@frutossecos.local',
          period: {
            startDate: subDays(new Date(), 7).toISOString(),
            endDate: new Date().toISOString()
          },
          data: {
            totalUsers: 150,
            totalRoles: 47,
            totalDoctypes: 23,
            totalPermissions: 1250,
            userPermissions: [],
            rolePermissions: [],
            doctypePermissions: [],
            complianceIssues: [],
            securityAlerts: [
              {
                id: '2',
                type: 'unauthorized_access',
                severity: 'critical',
                description: 'Multiple unauthorized access attempts detected',
                user: 'unknown',
                role: 'unknown',
                doctype: 'User',
                timestamp: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
                resolved: false
              }
            ],
            summary: {
              totalUsers: 150,
              totalRoles: 47,
              totalDoctypes: 23,
              totalPermissions: 1250,
              averagePermissionsPerUser: 8.3,
              averagePermissionsPerRole: 26.6,
              highPrivilegeUsers: 5,
              inactiveUsers: 5,
              unusedRoles: 3,
              complianceScore: 72,
              securityScore: 65,
              accessDistribution: {
                low: 80,
                medium: 45,
                high: 20,
                critical: 5
              }
            }
          }
        }
      ];

      setMockReports(mockReports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load permission reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  // Obtener icono según tipo de reporte
  const getReportIcon = (type: string) => {
    switch (type) {
      case 'role_permissions':
        return <Users className="h-5 w-5 text-blue-600" />;
      case 'user_permissions':
        return <User className="h-5 w-5 text-green-600" />;
      case 'doctype_permissions':
        return <FileText className="h-5 w-5 text-purple-600" />;
      case 'compliance_report':
        return <FileCheck className="h-5 w-5 text-orange-600" />;
      case 'security_audit':
        return <Shield className="h-5 w-5 text-red-600" />;
      default:
        return <BarChart3 className="h-5 w-5 text-gray-600" />;
    }
  };

  // Obtener color según severidad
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

  // Obtener color según nivel de acceso
  const getAccessLevelColor = (level: string) => {
    switch (level) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Obtener icono según nivel de acceso
  const getAccessLevelIcon = (level: string) => {
    switch (level) {
      case 'critical':
        return <Lock className="h-3 w-3" />;
      case 'high':
        return <Key className="h-3 w-3" />;
      case 'medium':
        return <Settings className="h-3 w-3" />;
      case 'low':
        return <Unlock className="h-3 w-3" />;
      default:
        return <Info className="h-3 w-3" />;
    }
  };

  // Formatear fecha
  const formatDate = (dateString: string) => {
    return format(parseISO(dateString), 'MMM d, yyyy HH:mm');
  };

  // Formatear distancia
  const formatDistance = (dateString: string) => {
    return formatDistanceToNow(parseISO(dateString), { addSuffix: true });
  };

  // Generar reporte
  const handleGenerateReport = async (type: string) => {
    try {
      // Simulación de llamada API
      console.log('Generating report:', type);
      await loadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate report');
    }
  };

  // Exportar reporte
  const handleExportReport = async (reportId: string, format: 'pdf' | 'excel' | 'csv') => {
    try {
      // Simulación de llamada API
      console.log(`Exporting report ${reportId} in ${format} format`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export report');
    }
  };

  // Refrescar datos
  const handleRefresh = () => {
    loadReports();
  };

  // Obtener reporte más reciente
  const latestReport = reports.length > 0 ? reports[0] : null;

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Shield className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">Permission Reports</h3>
          <Badge variant="secondary" className="ml-2">
            {reports.length} reports
          </Badge>
        </div>
        <div className="flex items-center space-x-2">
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
          <Button onClick={() => handleGenerateReport('compliance_report')}>
            <FileCheck className="h-4 w-4 mr-2" />
            Generate Report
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
                <label className="text-sm font-medium mb-2 block">Report Type</label>
                <Select
                  value={filter.type ?? SELECT_ALL_VALUE}
                  onValueChange={(value) => setFilter(prev => ({ ...prev, type: value === SELECT_ALL_VALUE ? undefined : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All types</SelectItem>
                    <SelectItem value="role_permissions">Role Permissions</SelectItem>
                    <SelectItem value="user_permissions">User Permissions</SelectItem>
                    <SelectItem value="doctype_permissions">DocType Permissions</SelectItem>
                    <SelectItem value="compliance_report">Compliance Report</SelectItem>
                    <SelectItem value="security_audit">Security Audit</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Severity</label>
                <Select
                  value={filter.severity ?? SELECT_ALL_VALUE}
                  onValueChange={(value) => setFilter(prev => ({ ...prev, severity: value === SELECT_ALL_VALUE ? undefined : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All severities" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All severities</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Access Level</label>
                <Select
                  value={filter.accessLevel ?? SELECT_ALL_VALUE}
                  onValueChange={(value) => setFilter(prev => ({ ...prev, accessLevel: value === SELECT_ALL_VALUE ? undefined : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All levels" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All levels</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Status</label>
                <Select
                  value={filter.status ?? SELECT_ALL_VALUE}
                  onValueChange={(value) => setFilter(prev => ({ ...prev, status: value === SELECT_ALL_VALUE ? undefined : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All statuses</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setFilter({})}>
                Reset filters
              </Button>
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
                  <Skeleton className="h-5 w-5" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-16 ml-auto" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Report más reciente */}
      {!loading && !error && latestReport && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {getReportIcon(latestReport.type)}
                <CardTitle className="text-lg">{latestReport.name}</CardTitle>
                <Badge variant="outline">
                  {latestReport.type.replace('_', ' ').toUpperCase()}
                </Badge>
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportReport(latestReport.id, 'pdf')}
                >
                  <Download className="h-4 w-4 mr-2" />
                  PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportReport(latestReport.id, 'excel')}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedReport(latestReport);
                    setShowDetailsDialog(true);
                  }}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  Details
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <CardDescription>{latestReport.description}</CardDescription>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{latestReport.data.totalUsers}</div>
                <div className="text-xs text-muted-foreground">Total Users</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{latestReport.data.totalRoles}</div>
                <div className="text-xs text-muted-foreground">Total Roles</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">{latestReport.data.totalDoctypes}</div>
                <div className="text-xs text-muted-foreground">Total Doctypes</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">{latestReport.data.totalPermissions}</div>
                <div className="text-xs text-muted-foreground">Total Permissions</div>
              </div>
            </div>

            {/* Métricas de seguridad */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 pt-4 border-t">
              <div className="flex items-center space-x-2">
                <Shield className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Compliance Score:</span>
                <Badge variant={latestReport.data.summary.complianceScore >= 80 ? 'default' : latestReport.data.summary.complianceScore >= 60 ? 'secondary' : 'destructive'}>
                  {latestReport.data.summary.complianceScore}%
                </Badge>
              </div>
              <div className="flex items-center space-x-2">
                <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Security Score:</span>
                <Badge variant={latestReport.data.summary.securityScore >= 80 ? 'default' : latestReport.data.summary.securityScore >= 60 ? 'secondary' : 'destructive'}>
                  {latestReport.data.summary.securityScore}%
                </Badge>
              </div>
              <div className="flex items-center space-x-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">High Privilege Users:</span>
                <Badge variant="outline">
                  {latestReport.data.summary.highPrivilegeUsers}
                </Badge>
              </div>
            </div>

            {/* Alertas de seguridad */}
            {latestReport.data.securityAlerts.length > 0 && (
              <div className="mt-4 pt-4 border-t">
                <h4 className="text-sm font-medium mb-2">Security Alerts</h4>
                <div className="space-y-2">
                  {latestReport.data.securityAlerts.slice(0, 3).map((alert) => (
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
                            <span>{alert.user || 'Unknown'}</span>
                            <span>•</span>
                            <Clock className="h-3 w-3" />
                            <span>{formatDistance(alert.timestamp)}</span>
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
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Lista de reportes */}
      {!loading && !error && (
        <ScrollArea className={`${maxHeight ? `max-h-[${maxHeight}px]` : ''}`}>
          <div className="space-y-4">
            {menu.modules.map((module: any) => (
              <Card key={module.id} className="cursor-pointer hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3 flex-1">
                      <div className="flex-shrink-0 mt-1">
                        {getReportIcon(module.type)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="font-medium text-sm">{module.name}</span>
                          <Badge variant="outline" className="text-xs">
                            {module.type.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </div>
                        
                        <p className="text-sm text-muted-foreground mb-2">{module.description}</p>
                        
                        <div className="flex items-center space-x-2 text-xs text-muted-foreground mb-2">
                          <span>Generated by {module.generatedBy}</span>
                          <span>•</span>
                          <span>{formatDistance(module.generatedAt)}</span>
                          <span>•</span>
                          <span>Period: {format(parseISO(module.period.startDate), 'MMM d')} - {format(parseISO(module.period.endDate), 'MMM d')}</span>
                        </div>
                        
                        <div className="grid grid-cols-4 gap-4 text-xs">
                          <div>
                            <span className="font-medium">Users:</span>
                            <span className="ml-1">{module.data.totalUsers}</span>
                          </div>
                          <div>
                            <span className="font-medium">Roles:</span>
                            <span className="ml-1">{module.data.totalRoles}</span>
                          </div>
                          <div>
                            <span className="font-medium">Doctypes:</span>
                            <span className="ml-1">{module.data.totalDoctypes}</span>
                          </div>
                          <div>
                            <span className="font-medium">Permissions:</span>
                            <span className="ml-1">{module.data.totalPermissions}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleExportReport(module.id, 'pdf')}
                      >
                        <Download className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedReport(module);
                          setShowDetailsDialog(true);
                        }}
                      >
                        <Eye className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          
          {menu.modules.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <FileSpreadsheet className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No permission reports found</h3>
                <p className="text-muted-foreground mb-4">
                  return update && (update.permissions as any)[permission] !== undefined;sights and analytics
                </p>
                <Button onClick={() => handleGenerateReport('compliance_report')}>
                  <FileCheck className="h-4 w-4 mr-2" />
                  Generate Report
                </Button>
              </CardContent>
            </Card>
          )}
        </ScrollArea>
      )}

      {/* Dialog de detalles */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Permission Report Details</DialogTitle>
          </DialogHeader>
          
          {selectedReport && (
            <div className="space-y-6">
              {/* Información general */}
              <div>
                <h4 className="font-medium mb-2">Report Information</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Name:</span>
                    <span className="ml-2 text-muted-foreground">{selectedReport.name}</span>
                  </div>
                  <div>
                    <span className="font-medium">Type:</span>
                    <Badge className="ml-2">
                      {selectedReport.type.replace('_', ' ').toUpperCase()}
                    </Badge>
                  </div>
                  <div>
                    <span className="font-medium">Generated By:</span>
                    <span className="ml-2 text-muted-foreground">{selectedReport.generatedBy}</span>
                  </div>
                  <div>
                    <span className="font-medium">Generated At:</span>
                    <span className="ml-2 text-muted-foreground">{formatDate(selectedReport.generatedAt)}</span>
                  </div>
                  <div>
                    <span className="font-medium">Period:</span>
                    <span className="ml-2 text-muted-foreground">
                      {format(parseISO(selectedReport.period.startDate), 'MMM d, yyyy')} - {format(parseISO(selectedReport.period.endDate), 'MMM d, yyyy')}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium">Description:</span>
                    <span className="ml-2 text-muted-foreground">{selectedReport.description}</span>
                  </div>
                </div>
              </div>

              {/* Resumen */}
              <div>
                <h4 className="font-medium mb-2">Summary</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">{selectedReport.data.summary.totalUsers}</div>
                    <div className="text-xs text-muted-foreground">Total Users</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">{selectedReport.data.summary.totalRoles}</div>
                    <div className="text-xs text-muted-foreground">Total Roles</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-600">{selectedReport.data.summary.totalDoctypes}</div>
                    <div className="text-xs text-muted-foreground">Total Doctypes</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-600">{selectedReport.data.summary.totalPermissions}</div>
                    <div className="text-xs text-muted-foreground">Total Permissions</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-4 border-t">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-600">{selectedReport.data.summary.highPrivilegeUsers}</div>
                    <div className="text-xs text-muted-foreground">High Privilege Users</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-yellow-600">{selectedReport.data.summary.inactiveUsers}</div>
                    <div className="text-xs text-muted-foreground">Inactive Users</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-600">{selectedReport.data.summary.complianceScore}%</div>
                    <div className="text-xs text-muted-foreground">Compliance Score</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">{selectedReport.data.summary.securityScore}%</div>
                    <div className="text-xs text-muted-foreground">Security Score</div>
                  </div>
                </div>
              </div>

              {/* Distribución de acceso */}
              <div>
                <h4 className="font-medium mb-2">Access Distribution</h4>
                <div className="space-y-2">
                  {Object.entries(selectedReport.data.summary.accessDistribution).map(([level, count]) => (
                    <div key={level} className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        {getAccessLevelIcon(level)}
                        <span className="capitalize">{level}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="w-32 bg-gray-200 rounded-full h-2">
                          <div 
                            className={`h-2 rounded-full ${getAccessLevelColor(level)}`}
                            style={{ width: `${(count / selectedReport.data.totalUsers) * 100}%` }}
                          ></div>
                        </div>
                        <span className="text-sm text-muted-foreground w-12">{count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Issues de cumplimiento */}
              {selectedReport.data.complianceIssues.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Compliance Issues</h4>
                  <div className="space-y-2">
                    {selectedReport.data.complianceIssues.map((issue) => (
                      <div key={issue.id} className={`p-3 rounded-lg border ${getSeverityColor(issue.severity)}`}>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <span className="font-medium text-sm">{issue.type.replace('_', ' ').toUpperCase()}</span>
                              <Badge variant="outline" className="text-xs">
                                {issue.severity}
                              </Badge>
                            </div>
                            <p className="text-sm mb-2">{issue.description}</p>
                            <div className="text-xs text-muted-foreground">
                              <div>Recommendation: {issue.recommendation}</div>
                              <div>Detected: {formatDistance(issue.detectedAt)}</div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button variant="outline" size="sm">
                              <Eye className="h-3 w-3 mr-1" />
                              Details
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Alertas de seguridad */}
              {selectedReport.data.securityAlerts.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Security Alerts</h4>
                  <div className="space-y-2">
                    {selectedReport.data.securityAlerts.map((alert) => (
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
                              {alert.user && <><span>User: {alert.user}</span></>}
                              {alert.role && <><span>Role: {alert.role}</span></>}
                              {alert.doctype && <><span>DocType: {alert.doctype}</span></>}
                              <span>•</span>
                              <span>{formatDistance(alert.timestamp)}</span>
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
                </div>
              )}
            </div>
          )}
          
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setShowDetailsDialog(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
