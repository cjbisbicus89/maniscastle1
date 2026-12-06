import React, { useState, useEffect, useCallback } from 'react';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { 
  Share2,
  Users,
  FileText,
  Settings,
  Search,
  Filter,
  RefreshCw,
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  Mail,
  Calendar,
  Clock,
  Shield,
  User,
  Globe,
  Lock,
  Unlock,
  Download,
  Upload,
  Link,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  UserPlus,
  UserMinus,
  FolderOpen,
  Folder,
  Key,
  BarChart3,
  List,
  Grid
} from 'lucide-react';

/**
 * DocShare Manager Component - Sprint 3 Implementation
 * Frontend Specialist Implementation
 * 
 * Gestor de documentos compartidos con control de permisos
 * Interface completa para sharing de documentos
 */

interface DocShare {
  id: string;
  name: string;
  user: string;
  shareDoctype: string;
  shareName: string;
  read: boolean;
  write: boolean;
  share: boolean;
  submit: boolean;
  notifyByEmail: boolean;
  everyone: boolean;
  createdAt: string;
  modifiedAt: string;
  owner: string;
  ownerEmail: string;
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
  metadata: {
    expiresAt?: string;
    accessCount?: number;
    lastAccessed?: string;
  };
}

interface DocShareFilter {
  user?: string;
  shareDoctype?: string;
  shareName?: string;
  owner?: string;
  read?: boolean;
  write?: boolean;
  share?: boolean;
  everyone?: boolean;
  notifyByEmail?: boolean;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
  orderBy?: 'createdAt' | 'modifiedAt' | 'user' | 'shareDoctype';
  orderDirection?: 'asc' | 'desc';
}

interface ShareTemplate {
  id: string;
  name: string;
  description: string;
  permissions: DocShare['permissions'];
  notifyByEmail: boolean;
  expiresAfterDays?: number;
  isDefault: boolean;
  usageCount: number;
}

interface ShareRequest {
  user: string;
  shareDoctype: string;
  shareName: string;
  permissions: Partial<DocShare['permissions']>;
  notifyByEmail?: boolean;
  everyone?: boolean;
  expiresAt?: Date;
  message?: string;
}

interface DocShareManagerProps {
  userId?: string;
  initialFilter?: Partial<DocShareFilter>;
  onShareSelect?: (share: DocShare) => void;
  showFilters?: boolean;
  showTemplates?: boolean;
  maxHeight?: number;
  className?: string;
}

const SELECT_ALL_VALUE = '__all__';

const DocShareManager: React.FC<DocShareManagerProps> = ({
  userId,
  initialFilter = {},
  onShareSelect,
  showFilters = true,
  showTemplates = true,
  maxHeight = 600,
  className = ''
}: DocShareManagerProps) => {
  const [shares, setShares] = useState<DocShare[]>([]);
  const [templates, setTemplates] = useState<ShareTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<DocShareFilter>({
    ...initialFilter,
    limit: 50,
    orderBy: 'createdAt',
    orderDirection: 'desc'
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [selectedShare, setSelectedShare] = useState<DocShare | null>(null);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [activeTab, setActiveTab] = useState<'my-shares' | 'shared-with-me' | 'all-shares'>('my-shares');

  // Form state para nuevo share
  const [shareForm, setShareForm] = useState<ShareRequest>({
    user: '',
    shareDoctype: '',
    shareName: '',
    permissions: {
      read: true,
      write: false,
      create: false,
      delete: false,
      submit: false,
      cancel: false,
      amend: false,
      print: true,
      email: true,
      report: true,
      import: false,
      export: false,
      share: false,
      set_user_permissions: false
    },
    notifyByEmail: true,
    everyone: false
  });

  // Cargar shares
  const loadShares = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Simulación de llamada API - en producción esto llamaría al backend
      const mockShares: DocShare[] = [
        {
          id: '1',
          name: 'share-1',
          user: 'john.doe@frutossecos.local',
          shareDoctype: 'Sales Order',
          shareName: 'SO-2024-001',
          read: true,
          write: false,
          share: false,
          submit: false,
          notifyByEmail: true,
          everyone: false,
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
          modifiedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
          owner: 'admin@frutossecos.local',
          ownerEmail: 'admin@frutossecos.local',
          permissions: {
            read: true,
            write: false,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: true,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false
          },
          metadata: {
            accessCount: 15,
            lastAccessed: new Date(Date.now() - 1000 * 60 * 30).toISOString()
          }
        },
        {
          id: '2',
          name: 'share-2',
          user: 'jane.smith@frutossecos.local',
          shareDoctype: 'Customer',
          shareName: 'customer-list',
          read: true,
          write: true,
          share: true,
          submit: false,
          notifyByEmail: false,
          everyone: false,
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
          modifiedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
          owner: 'admin@frutossecos.local',
          ownerEmail: 'admin@frutossecos.local',
          permissions: {
            read: true,
            write: true,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: true,
            report: true,
            import: false,
            export: false,
            share: true,
            set_user_permissions: false
          },
          metadata: {
            accessCount: 32,
            lastAccessed: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString()
          }
        },
        {
          id: '3',
          name: 'share-3',
          user: 'everyone',
          shareDoctype: 'Report',
          shareName: 'financial-summary',
          read: true,
          write: false,
          share: false,
          submit: false,
          notifyByEmail: false,
          everyone: true,
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
          modifiedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
          owner: 'admin@frutossecos.local',
          ownerEmail: 'admin@frutossecos.local',
          permissions: {
            read: true,
            write: false,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: true,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false
          },
          metadata: {
            accessCount: 128,
            lastAccessed: new Date(Date.now() - 1000 * 60 * 15).toISOString()
          }
        }
      ];

      // Aplicar filtros y búsqueda
      let filteredShares = mockShares;

      if (searchQuery) {
        filteredShares = filteredShares.filter(share =>
          share.shareDoctype.toLowerCase().includes(searchQuery.toLowerCase()) ||
          share.shareName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          share.user.toLowerCase().includes(searchQuery.toLowerCase())
        );
      }

      if (filter.user) {
        filteredShares = filteredShares.filter(s => s.user === filter.user);
      }

      if (filter.shareDoctype) {
        filteredShares = filteredShares.filter(s => s.shareDoctype === filter.shareDoctype);
      }

      if (filter.everyone !== undefined) {
        filteredShares = filteredShares.filter(s => s.everyone === filter.everyone);
      }

      setShares(filteredShares);

      // Cargar plantillas
      const mockTemplates: ShareTemplate[] = [
        {
          id: 'readonly',
          name: 'Read Only',
          description: 'Solo lectura del documento',
          permissions: {
            read: true,
            write: false,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: true,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false
          },
          notifyByEmail: true,
          expiresAfterDays: 30,
          isDefault: true,
          usageCount: 15
        },
        {
          id: 'readwrite',
          name: 'Read & Write',
          description: 'Lectura y escritura del documento',
          permissions: {
            read: true,
            write: true,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: true,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false
          },
          notifyByEmail: true,
          expiresAfterDays: 30,
          isDefault: false,
          usageCount: 8
        },
        {
          id: 'full',
          name: 'Full Access',
          description: 'Acceso completo al documento',
          permissions: {
            read: true,
            write: true,
            create: true,
            delete: true,
            submit: true,
            cancel: true,
            amend: true,
            print: true,
            email: true,
            report: true,
            import: true,
            export: true,
            share: true,
            set_user_permissions: true
          },
          notifyByEmail: true,
          expiresAfterDays: 7,
          isDefault: false,
          usageCount: 3
        }
      ];

      setTemplates(mockTemplates);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shares');
    } finally {
      setLoading(false);
    }
  }, [filter, searchQuery]);

  useEffect(() => {
    loadShares();
  }, [loadShares]);

  // Obtener icono según doctype
  const getDoctypeIcon = (doctype: string) => {
    switch (doctype) {
      case 'Sales Order':
        return <FileText className="h-4 w-4 text-blue-600" />;
      case 'Customer':
        return <Users className="h-4 w-4 text-green-600" />;
      case 'Report':
        return <BarChart3 className="h-4 w-4 text-purple-600" />;
      case 'User':
        return <User className="h-4 w-4 text-orange-600" />;
      default:
        return <FolderOpen className="h-4 w-4 text-gray-600" />;
    }
  };

  // Obtener color según permisos
  const getPermissionColor = (share: DocShare) => {
    if (share.read && share.write && share.share) {
      return 'bg-green-100 text-green-800 border-green-200';
    } else if (share.read && share.write) {
      return 'bg-blue-100 text-blue-800 border-blue-200';
    } else if (share.read) {
      return 'bg-gray-100 text-gray-800 border-gray-200';
    }
    return 'bg-red-100 text-red-800 border-red-200';
  };

  // Obtener nivel de permisos
  const getPermissionLevel = (share: DocShare) => {
    if (share.read && share.write && share.share) return 'Full Access';
    if (share.read && share.write) return 'Read & Write';
    if (share.read) return 'Read Only';
    return 'No Access';
  };

  // Formatear fecha
  const formatDate = (dateString: string) => {
    return format(parseISO(dateString), 'MMM d, yyyy HH:mm');
  };

  // Formatear distancia
  const formatDistance = (dateString: string) => {
    return formatDistanceToNow(parseISO(dateString), { addSuffix: true });
  };

  // Aplicar plantilla
  const applyTemplate = (template: ShareTemplate) => {
    setShareForm(prev => ({
      ...prev,
      permissions: template.permissions,
      notifyByEmail: template.notifyByEmail,
      expiresAt: template.expiresAfterDays 
        ? new Date(Date.now() + template.expiresAfterDays * 24 * 60 * 60 * 1000)
        : undefined
    }));
  };

  // Crear nuevo share
  const handleCreateShare = async () => {
    try {
      // Validación básica
      if (!shareForm.user && !shareForm.everyone) {
        setError('Please select a user or share with everyone');
        return;
      }

      if (!shareForm.shareDoctype || !shareForm.shareName) {
        setError('Please select a document to share');
        return;
      }

      // Simulación de llamada API
      console.log('Creating share:', shareForm);
      
      // Resetear formulario
      setShareForm({
        user: '',
        shareDoctype: '',
        shareName: '',
        permissions: {
          read: true,
          write: false,
          create: false,
          delete: false,
          submit: false,
          cancel: false,
          amend: false,
          print: true,
          email: true,
          report: true,
          import: false,
          export: false,
          share: false,
          set_user_permissions: false
        },
        notifyByEmail: true,
        everyone: false
      });

      setShowShareDialog(false);
      await loadShares();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share');
    }
  };

  // Eliminar share
  const handleDeleteShare = async (shareId: string) => {
    try {
      // Simulación de llamada API
      console.log('Deleting share:', shareId);
      await loadShares();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete share');
    }
  };

  // Aplicar filtros
  const applyFilters = (newFilters: Partial<DocShareFilter>) => {
    setFilter(prev => ({ ...prev, ...newFilters }));
  };

  // Resetear filtros
  const resetFilters = () => {
    setFilter({
      ...initialFilter,
      limit: 50,
      orderBy: 'createdAt',
      orderDirection: 'desc'
    });
    setSearchQuery('');
  };

  // Refrescar datos
  const handleRefresh = () => {
    loadShares();
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Share2 className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">Document Sharing</h3>
          <Badge variant="secondary" className="ml-2">
            {shares.length} shares
          </Badge>
        </div>
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1">
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4 mr-2" />
              List
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('grid')}
            >
              <Grid className="h-4 w-4 mr-2" />
              Grid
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
          <Button onClick={() => setShowShareDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Share Document
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1">
        <Button
          variant={activeTab === 'my-shares' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('my-shares')}
        >
          My Shares
        </Button>
        <Button
          variant={activeTab === 'shared-with-me' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('shared-with-me')}
        >
          Shared with Me
        </Button>
        <Button
          variant={activeTab === 'all-shares' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('all-shares')}
        >
          All Shares
        </Button>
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
                <label className="text-sm font-medium mb-2 block">Document Type</label>
                <Select
                  value={filter.shareDoctype ?? SELECT_ALL_VALUE}
                  onValueChange={(value) => applyFilters({ shareDoctype: value === SELECT_ALL_VALUE ? undefined : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All types</SelectItem>
                    <SelectItem value="Sales Order">Sales Order</SelectItem>
                    <SelectItem value="Customer">Customer</SelectItem>
                    <SelectItem value="Report">Report</SelectItem>
                    <SelectItem value="User">User</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">User</label>
                <Input
                  placeholder="User email"
                  value={filter.user || ''}
                  onChange={(e) => applyFilters({ user: e.target.value || undefined })}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Public/Private</label>
                <Select
                  value={filter.everyone !== undefined ? (filter.everyone ? 'true' : 'false') : SELECT_ALL_VALUE}
                  onValueChange={(value) =>
                    applyFilters({ everyone: value === SELECT_ALL_VALUE ? undefined : value === 'true' })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SELECT_ALL_VALUE}>All</SelectItem>
                    <SelectItem value="true">Public</SelectItem>
                    <SelectItem value="false">Private</SelectItem>
                  </SelectContent>
                </Select>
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
                    <SelectItem value="createdAt-desc">Newest first</SelectItem>
                    <SelectItem value="createdAt-asc">Oldest first</SelectItem>
                    <SelectItem value="modifiedAt-desc">Recently modified</SelectItem>
                    <SelectItem value="user-desc">User (Z-A)</SelectItem>
                    <SelectItem value="user-asc">User (A-Z)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <Button variant="outline" size="sm" onClick={resetFilters}>
                Reset filters
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Búsqueda */}
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search shares..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Plantillas */}
      {showTemplates && templates.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Quick Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {templates.map((template) => (
                <Button
                  key={template.id}
                  variant="outline"
                  size="sm"
                  onClick={() => applyTemplate(template)}
                  className="justify-start"
                >
                  <Key className="h-4 w-4 mr-2" />
                  <div className="text-left">
                    <div className="font-medium">{template.name}</div>
                    <div className="text-xs text-muted-foreground">{template.description}</div>
                  </div>
                </Button>
              ))}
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

      {/* Vista Lista */}
      {!loading && !error && viewMode === 'list' && (
        <ScrollArea className={`${maxHeight ? `max-h-[${maxHeight}px]` : ''}`}>
          <div className="space-y-4">
            {shares.map((share) => (
              <Card key={share.id} className="cursor-pointer hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3 flex-1">
                      <div className="flex-shrink-0 mt-1">
                        {getDoctypeIcon(share.shareDoctype)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="font-medium text-sm">{share.shareDoctype}: {share.shareName}</span>
                          <Badge className={`text-xs ${getPermissionColor(share)}`}>
                            {getPermissionLevel(share)}
                          </Badge>
                          {share.everyone && (
                            <Badge variant="outline" className="text-xs">
                              <Globe className="h-3 w-3 mr-1" />
                              Public
                            </Badge>
                          )}
                        </div>
                        
                        <div className="flex items-center space-x-2 text-xs text-muted-foreground mb-2">
                          <span>{share.user}</span>
                          <span>•</span>
                          <span>Shared by {share.ownerEmail}</span>
                          <span>•</span>
                          <span>{formatDistance(share.createdAt)}</span>
                        </div>
                        
                        <div className="flex items-center space-x-2 text-xs text-muted-foreground mb-2">
                          {share.read && <Lock className="h-3 w-3" />}
                          {share.write && <Edit className="h-3 w-3" />}
                          {share.share && <Share2 className="h-3 w-3" />}
                          {share.notifyByEmail && <Mail className="h-3 w-3" />}
                          {share.metadata.accessCount && (
                            <>
                              <Eye className="h-3 w-3" />
                              <span>{share.metadata.accessCount} views</span>
                            </>
                          )}
                        </div>
                        
                        {share.metadata.expiresAt && (
                          <div className="flex items-center space-x-2 text-xs text-orange-600">
                            <Clock className="h-3 w-3" />
                            <span>Expires: {formatDate(share.metadata.expiresAt)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedShare(share);
                          setShowDetailsDialog(true);
                        }}
                      >
                        <Eye className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteShare(share.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          
          {shares.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <Share2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No shared documents found</h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery ? 'Try adjusting your search terms' : 'Start by sharing your first document'}
                </p>
                <Button onClick={() => setShowShareDialog(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Share Document
                </Button>
              </CardContent>
            </Card>
          )}
        </ScrollArea>
      )}

      {/* Vista Grid */}
      {!loading && !error && viewMode === 'grid' && (
        <ScrollArea className={`${maxHeight ? `max-h-[${maxHeight}px]` : ''}`}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {shares.map((share) => (
              <Card key={share.id} className="cursor-pointer hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center space-x-2">
                      {getDoctypeIcon(share.shareDoctype)}
                      <span className="font-medium text-sm">{share.shareDoctype}</span>
                    </div>
                    <Badge className={`text-xs ${getPermissionColor(share)}`}>
                      {getPermissionLevel(share)}
                    </Badge>
                  </div>
                  
                  <div className="text-sm mb-2">
                    <div className="font-medium truncate">{share.shareName}</div>
                    <div className="text-xs text-muted-foreground">{share.user}</div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-muted-foreground">
                      {formatDistance(share.createdAt)}
                    </div>
                    <div className="flex items-center space-x-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedShare(share);
                          setShowDetailsDialog(true);
                        }}
                      >
                        <Eye className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteShare(share.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          
          {shares.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No shared documents found</h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery ? 'Try adjusting your search terms' : 'Start by sharing your first document'}
                </p>
                <Button onClick={() => setShowShareDialog(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Share Document
                </Button>
              </CardContent>
            </Card>
          )}
        </ScrollArea>
      )}

      {/* Dialog para nuevo share */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Share Document</DialogTitle>
            <DialogDescription>
              Share a document with users or make it public
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Document selection */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="doctype">Document Type</Label>
                <Select value={shareForm.shareDoctype} onValueChange={(value) => setShareForm(prev => ({ ...prev, shareDoctype: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select document type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sales Order">Sales Order</SelectItem>
                    <SelectItem value="Customer">Customer</SelectItem>
                    <SelectItem value="Report">Report</SelectItem>
                    <SelectItem value="User">User</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="docname">Document Name</Label>
                <Input
                  id="docname"
                  placeholder="Enter document name"
                  value={shareForm.shareName}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setShareForm(prev => ({ ...prev, shareName: e.target.value }))}
                />
              </div>
            </div>

            {/* User selection */}
            <div>
              <Label>Share with</Label>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Switch
                    checked={shareForm.everyone}
                    onCheckedChange={(checked: boolean) => setShareForm(prev => ({ ...prev, everyone: checked }))}
                  />
                  <Label>Share with everyone (public)</Label>
                </div>
                
                {!shareForm.everyone && (
                  <div>
                    <Label htmlFor="user">User Email</Label>
                    <Input
                      id="user"
                      type="email"
                      placeholder="Enter user email"
                      value={shareForm.user}
                      onChange={(e) => setShareForm(prev => ({ ...prev, user: e.target.value }))}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Permissions */}
            <div>
              <Label>Permissions</Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={shareForm.permissions.read}
                      onCheckedChange={(checked: boolean) => setShareForm(prev => ({
                        ...prev,
                        permissions: { ...prev.permissions, read: checked }
                      }))}
                    />
                    <Label>Read</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={shareForm.permissions.write}
                      onCheckedChange={(checked: boolean) => setShareForm(prev => ({
                        ...prev,
                        permissions: { ...prev.permissions, write: checked }
                      }))}
                    />
                    <Label>Write</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={shareForm.permissions.share}
                      onCheckedChange={(checked: boolean) => setShareForm(prev => ({
                        ...prev,
                        permissions: { ...prev.permissions, share: checked }
                      }))}
                    />
                    <Label>Share</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={shareForm.permissions.print}
                      onCheckedChange={(checked: boolean) => setShareForm(prev => ({
                        ...prev,
                        permissions: { ...prev.permissions, print: checked }
                      }))}
                    />
                    <Label>Print</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={shareForm.permissions.export}
                      onCheckedChange={(checked: boolean) => setShareForm(prev => ({
                        ...prev,
                        permissions: { ...prev.permissions, export: checked }
                      }))}
                    />
                    <Label>Export</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={shareForm.permissions.email}
                      onCheckedChange={(checked: boolean) => setShareForm(prev => ({
                        ...prev,
                        permissions: { ...prev.permissions, email: checked }
                      }))}
                    />
                    <Label>Email</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={shareForm.permissions.delete}
                      onCheckedChange={(checked: boolean) => setShareForm(prev => ({
                        ...prev,
                        permissions: { ...prev.permissions, delete: checked }
                      }))}
                    />
                    <Label>Delete</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={shareForm.permissions.submit}
                      onCheckedChange={(checked: boolean) => setShareForm(prev => ({
                        ...prev,
                        permissions: { ...prev.permissions, submit: checked }
                      }))}
                    />
                    <Label>Submit</Label>
                  </div>
                </div>
              </div>
            </div>

            {/* Notification */}
            <div>
              <Label>Notification</Label>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={shareForm.notifyByEmail}
                    onCheckedChange={(checked: boolean) => setShareForm(prev => ({ ...prev, notifyByEmail: checked }))}
                  />
                  <Label>Send email notification</Label>
                </div>
                <Textarea
                  id="message"
                  placeholder="Add a message for the recipient"
                  value={shareForm.message || ''}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setShareForm(prev => ({ ...prev, message: e.target.value }))}
                  rows={3}
                />
              </div>
            </div>
          </div>
          
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setShowShareDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateShare}>
              <Share2 className="h-4 w-4 mr-2" />
              Share Document
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de detalles */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Share Details</DialogTitle>
          </DialogHeader>
          
          {selectedShare && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">Document:</span>
                  <span className="ml-2 text-muted-foreground">
                    {selectedShare.shareDoctype}: {selectedShare.shareName}
                  </span>
                </div>
                <div>
                  <span className="font-medium">Shared with:</span>
                  <span className="ml-2 text-muted-foreground">{selectedShare.user}</span>
                </div>
                <div>
                  <span className="font-medium">Shared by:</span>
                  <span className="ml-2 text-muted-foreground">{selectedShare.ownerEmail}</span>
                </div>
                <div>
                  <span className="font-medium">Permission Level:</span>
                  <Badge className={`ml-2 ${getPermissionColor(selectedShare)}`}>
                    {getPermissionLevel(selectedShare)}
                  </Badge>
                </div>
                <div>
                  <span className="font-medium">Created:</span>
                  <span className="ml-2 text-muted-foreground">{formatDate(selectedShare.createdAt)}</span>
                </div>
                <div>
                  <span className="font-medium">Last Modified:</span>
                  <span className="ml-2 text-muted-foreground">{formatDate(selectedShare.modifiedAt)}</span>
                </div>
              </div>
              
              <div>
                <h4 className="font-medium mb-2">Permissions</h4>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(selectedShare.permissions).map(([key, value]) => (
                    <div key={key} className="flex items-center space-x-2 text-sm">
                      <Checkbox checked={value} disabled />
                      <Label className="capitalize">{key.replace('_', ' ')}</Label>
                    </div>
                  ))}
                </div>
              </div>
              
              {selectedShare.metadata.accessCount && (
                <div>
                  <h4 className="font-medium mb-2">Access Statistics</h4>
                  <div className="text-sm text-muted-foreground">
                    <div>Access Count: {selectedShare.metadata.accessCount}</div>
                    {selectedShare.metadata.lastAccessed && (
                      <div>Last Accessed: {formatDate(selectedShare.metadata.lastAccessed)}</div>
                    )}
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
