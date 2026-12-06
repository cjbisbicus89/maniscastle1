import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  User, 
  UserFilters, 
  ApiResponse 
} from '@/types/user.types';
import { userManagementApi } from '@/services/api/user-management.api';
import { 
  Table, 
  TableHeader, 
  TableBody, 
  TableRow, 
  TableCell,
  TableHead,
  Button,
  Input,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Badge,
  Pagination,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  LoadingSpinner,
  Alert,
  AlertDescription
} from '@/components/ui';
import { Search, Filter, MoreHorizontal, Edit, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/**
 * UserList Component - Sprint 1 T1.9
 * Frontend Specialist Implementation
 * 
 * Componente de listado de usuarios con filtros avanzados
 * Integración con API del BFF
 * UI responsiva y accesible
 */
interface UserListProps {
  onUserSelect?: (user: User) => void;
  onUserEdit?: (user: User) => void;
  onUserDelete?: (user: User) => void;
  showActions?: boolean;
  className?: string;
  useVirtualScrolling?: boolean; // Nueva opción para virtual scrolling
  containerHeight?: number; // Altura para virtual scrolling
}

export const UserList: React.FC<UserListProps> = ({
  onUserSelect,
  onUserEdit,
  onUserDelete,
  showActions = true,
  className = '',
  useVirtualScrolling = false,
  containerHeight = 600
}) => {
  const { t } = useTranslation('userList');
  // Estado del componente
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState<number>(0);
  
  // Estado de filtros
  const [filters, setFilters] = useState<UserFilters>({
    limit: 10,
    offset: 0
  });
  
  // Estado de paginación
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize] = useState<number>(10);

  // Cargar usuarios cuando cambian los filtros
  useEffect(() => {
    loadUsers();
  }, [filters]);

  /**
   * Cargar usuarios desde la API
   */
  const loadUsers = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await userManagementApi.getUsers(filters);
      
      if (response.data) {
        setUsers(response.data || []);
        setTotal(response.total || 0);
      } else {
        setError(t('errors.loading'));
      }
    } catch (err) {
      setError(t('errors.network'));
      console.error('Error loading users:', err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Manejar cambio de filtros
   */
  const handleFilterChange = (newFilters: Partial<UserFilters>) => {
    setFilters(prev => ({
      ...prev,
      ...newFilters,
      offset: 0 // Resetear offset cuando cambian filtros
    }));
    setCurrentPage(1);
  };

  /**
   * Manejar cambio de página
   */
  const handlePageChange = (page: number) => {
    const offset = (page - 1) * pageSize;
    setFilters(prev => ({ ...prev, offset }));
    setCurrentPage(page);
  };

  /**
   * Manejar búsqueda por email
   */
  const handleEmailSearch = (value: string) => {
    handleFilterChange({ 
      email: value || undefined 
    });
  };

  /**
   * Manejar filtro por estado
   */
  const handleStatusFilter = (value: string) => {
    if (value === 'all') {
      handleFilterChange({ enabled: undefined });
    } else {
      handleFilterChange({ enabled: value === 'enabled' });
    }
  };

  /**
   * Manejar filtro por tipo de usuario
   */
  const handleUserTypeFilter = (value: string) => {
    if (value === 'all') {
      handleFilterChange({ user_type: undefined });
    } else {
      handleFilterChange({ user_type: value as any });
    }
  };

  /**
   * Manejar filtro por rol
   */
  const handleRoleFilter = (value: string) => {
    if (value === 'all') {
      handleFilterChange({ role: undefined });
    } else {
      handleFilterChange({ role: value || undefined });
    }
  };

  /**
   * Formatear fecha
   */
  const formatDate = (dateString: string | undefined): string => {
    if (!dateString) return t('table.lastLogin.never');
    
    try {
      return new Date(dateString).toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return t('errors.invalidDate');
    }
  };

  /**
   * Obtener color de badge según estado
   */
  const getStatusBadge = (enabled: boolean) => {
    return enabled ? (
      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
        Activo
      </Badge>
    ) : (
      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
        Inactivo
      </Badge>
    );
  };

  /**
   * Obtener color de badge según tipo de usuario
   */
  const getUserTypeBadge = (userType: string) => {
    switch (userType) {
      case 'System Manager':
        return <Badge variant="destructive" className="bg-amber-600 hover:bg-amber-700">Manager</Badge>;
      case 'System User':
        return <Badge className="bg-green-600 hover:bg-green-700">System</Badge>;
      case 'Website User':
        return <Badge variant="secondary" className="bg-amber-100 text-amber-800 hover:bg-amber-200">Web</Badge>;
      default:
        return <Badge variant="outline">{userType}</Badge>;
    }
  };

  // Calcular páginas totales
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-muted/30 p-4 rounded-lg border border-border/50">
        <div className="relative w-full md:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('searchPlaceholder')}
            onChange={(e) => handleEmailSearch(e.target.value)}
            className="pl-9 bg-background"
            data-testid="email-search-input"
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <Select onValueChange={handleStatusFilter} defaultValue="all">
            <SelectTrigger className="w-[130px] bg-background">
              <Filter className="w-3 h-3 mr-2" />
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="enabled">Activos</SelectItem>
              <SelectItem value="disabled">Inactivos</SelectItem>
            </SelectContent>
          </Select>

          <Select onValueChange={handleUserTypeFilter} defaultValue="all">
            <SelectTrigger className="w-[150px] bg-background">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los Tipos</SelectItem>
              <SelectItem value="System User">System User</SelectItem>
              <SelectItem value="Website User">Website User</SelectItem>
              <SelectItem value="System Manager">System Manager</SelectItem>
            </SelectContent>
          </Select>

          <Select onValueChange={handleRoleFilter} defaultValue="all">
            <SelectTrigger className="w-[150px] bg-background">
              <SelectValue placeholder="Rol" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los Roles</SelectItem>
              {Array.from(new Set(users.flatMap(u => u.roles.map(r => r.role)))).map(role => (
                <SelectItem key={role} value={role}>{role}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-md border bg-card text-card-foreground shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-20" data-testid="loading-spinner">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="w-[200px] font-semibold text-foreground uppercase text-[10px] tracking-wider">Usuario / Email</TableHead>
                <TableHead className="font-semibold text-foreground uppercase text-[10px] tracking-wider">Username</TableHead>
                <TableHead className="font-semibold text-foreground uppercase text-[10px] tracking-wider">Tipo</TableHead>
                <TableHead className="font-semibold text-foreground uppercase text-[10px] tracking-wider">Estado</TableHead>
                <TableHead className="font-semibold text-foreground uppercase text-[10px] tracking-wider">Roles Asignados</TableHead>
                <TableHead className="font-semibold text-foreground uppercase text-[10px] tracking-wider text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    No se encontraron usuarios con los filtros aplicados.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow
                    key={user.email}
                    className="group hover:bg-muted/30 transition-colors"
                  >
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">
                          {user.first_name} {user.last_name}
                        </span>
                        <span className="text-xs text-muted-foreground">{user.email}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {user.username ? (
                        <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground font-mono">
                          @{user.username}
                        </code>
                      ) : (
                        <span className="text-[10px] text-muted-foreground italic">No definido</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {getUserTypeBadge(user.user_type)}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(user.enabled)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {user.roles.slice(0, 2).map((role) => (
                          <Badge key={role.role} variant="outline" className="text-[10px] h-5 px-1.5 border-amber-200 text-amber-800 bg-amber-50">
                            {role.role}
                          </Badge>
                        ))}
                        {user.roles.length > 2 && (
                          <Badge variant="outline" className="text-[10px] h-5 px-1.5">
                            +{user.roles.length - 2}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {showActions && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-[160px]">
                            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => onUserEdit?.(user)}>
                              <Edit className="mr-2 h-4 w-4" />
                              <span>Editar</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              className="text-red-600 focus:text-red-600 focus:bg-red-50"
                              onClick={() => {
                                if (window.confirm(`¿Estás seguro de eliminar a ${user.email}?`)) {
                                  onUserDelete?.(user);
                                }
                              }}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              <span>Eliminar</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {total > 0 && (
        <div className="flex items-center justify-between px-2">
          <div className="text-sm text-muted-foreground">
            Mostrando {((currentPage - 1) * pageSize) + 1} a {Math.min(currentPage * pageSize, total)} de {total} registros
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1 || loading}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">
              Página {currentPage} de {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages || loading}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserList;
