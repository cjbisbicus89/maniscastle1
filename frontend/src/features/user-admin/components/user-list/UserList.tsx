// UserList Component - ERP Frutos Secos con Branding
import React, { useState, useEffect, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import {
  MoreHorizontal,
  Search,
  Filter,
  Download,
  Upload,
  UserPlus,
  Edit,
  Trash2,
  Eye,
  Key,
  Shield,
  Users,
  Mail,
  Phone,
  Calendar,
  Activity,
  Ban,
  CheckCircle
} from 'lucide-react';

import {
  User,
  UserListProps,
  UserFilters,
  FRUTOS_SECOS_COLORS,
  USER_STATUSES,
  FRUTOS_SECOS_ANIMATIONS,
  BrandedStatus
} from '../../types/user-admin.types';

// Componentes con branding
const BrandedBadge = ({ children, variant = 'default' }: { children: React.ReactNode; variant?: 'default' | 'success' | 'warning' | 'error' }) => {
  const variants = {
    default: 'bg-amber-100 text-amber-800 border-amber-200',
    success: 'bg-green-100 text-green-800 border-green-200',
    warning: 'bg-orange-100 text-orange-800 border-orange-200',
    error: 'bg-red-100 text-red-800 border-red-200'
  };

  return (
    <Badge className={variants[variant]} variant="outline">
      {children}
    </Badge>
  );
};

const BrandedAvatar = ({ user, size = 'sm' }: { user: User; size?: 'sm' | 'md' | 'lg' }) => {
  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-12 w-12'
  };

  return (
    <Avatar className={`${sizeClasses[size]} border-2 border-amber-200`}>
      <AvatarImage src={user.userImage} alt={user.displayName} />
      <AvatarFallback className="bg-green-100 text-green-800 font-semibold">
        {user.firstName.charAt(0)}{user.lastName?.charAt(0)}
      </AvatarFallback>
    </Avatar>
  );
};

const BrandedStatusBadge = ({ status }: { status: BrandedStatus }) => (
  <div
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border`}
    style={{
      backgroundColor: status.bgColor,
      color: status.color,
      borderColor: status.borderColor
    }}
  >
    <span className="mr-1">{status.icon}</span>
    {status.label}
  </div>
);

export const UserList: React.FC<UserListProps> = ({
  filters: initialFilters = {},
  onUserSelect,
  onUserEdit,
  onUserDelete,
  onUserToggle,
  onUserResetPassword,
  theme = 'light',
  compact = false,
  showAvatars = true,
  showStatusBadges = true,
  showRoleBadges = true
}) => {
  const [filters, setFilters] = useState<UserFilters>(initialFilters);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Mock data - en producción vendría de API
  useEffect(() => {
    setLoading(true);
    // Simular API call
    setTimeout(() => {
      const mockUsers: User[] = [
        {
          id: '1',
          email: 'admin@frutossecos.com',
          firstName: 'Admin',
          lastName: 'User',
          fullName: 'Admin User',
          username: 'admin',
          userType: 'System User',
          isActive: true,
          roleProfileName: 'Administrator',
          roles: [{ name: '1', role: 'Administrator', parent: '1', parenttype: 'User' }],
          userEmails: [],
          socialLogins: [],
          userPermissions: [],
          creation: '2026-03-27T06:04:27.631662',
          modified: '2026-03-27T06:04:27.631662',
          lastActive: '2026-03-27T16:40:03.013736',
          lastLogin: '2026-03-27T16:40:02.889436',
          lastIp: '172.18.0.1',
          displayName: 'Admin User',
          statusBadge: USER_STATUSES.active,
          roleBadges: ['Administrator']
        },
        {
          id: '2',
          email: 'juan.perez@frutossecos.com',
          firstName: 'Juan',
          lastName: 'Pérez',
          fullName: 'Juan Pérez',
          username: 'jperez',
          userType: 'System User',
          isActive: true,
          roleProfileName: 'Sales Manager',
          roles: [
            { name: '2', role: 'Sales Manager', parent: '2', parenttype: 'User' },
            { name: '3', role: 'Stock User', parent: '2', parenttype: 'User' }
          ],
          userEmails: [],
          socialLogins: [],
          userPermissions: [],
          creation: '2026-03-25T10:30:00.000000',
          modified: '2026-03-27T14:20:00.000000',
          lastActive: '2026-03-27T15:30:00.000000',
          lastLogin: '2026-03-27T09:15:00.000000',
          lastIp: '172.18.0.2',
          phone: '+52 555 123 4567',
          mobileNo: '+52 1 555 123 4567',
          displayName: 'Juan Pérez',
          statusBadge: USER_STATUSES.active,
          roleBadges: ['Sales Manager', 'Stock User']
        },
        {
          id: '3',
          email: 'maria.garcia@frutossecos.com',
          firstName: 'María',
          lastName: 'García',
          fullName: 'María García',
          username: 'mgarcia',
          userType: 'Website User',
          isActive: false,
          roles: [],
          userEmails: [],
          socialLogins: [],
          userPermissions: [],
          creation: '2026-03-20T08:45:00.000000',
          modified: '2026-03-27T11:10:00.000000',
          lastActive: '2026-03-25T16:45:00.000000',
          lastLogin: '2026-03-24T14:20:00.000000',
          displayName: 'María García',
          statusBadge: USER_STATUSES.inactive,
          roleBadges: []
        }
      ];
      setUsers(mockUsers);
      setLoading(false);
    }, 1000);
  }, []);

  // Filtrado de usuarios
  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      // Búsqueda
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        return (
          user.displayName.toLowerCase().includes(searchLower) ||
          user.email.toLowerCase().includes(searchLower) ||
          user.username?.toLowerCase().includes(searchLower)
        );
      }

      // Filtros
      if (filters.enabled !== undefined && user.isActive !== filters.enabled) {
        return false;
      }

      if (filters.userType && user.userType !== filters.userType) {
        return false;
      }

      if (filters.roleProfile && user.roleProfileName !== filters.roleProfile) {
        return false;
      }

      return true;
    });
  }, [users, searchTerm, filters]);

  // Manejo de selección
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedUsers(filteredUsers.map(user => user.id));
    } else {
      setSelectedUsers([]);
    }
  };

  const handleSelectUser = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedUsers(prev => [...prev, userId]);
    } else {
      setSelectedUsers(prev => prev.filter(id => id !== userId));
    }
  };

  // Formateo de fecha
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Acciones de usuario
  const handleUserAction = (action: string, user: User) => {
    switch (action) {
      case 'edit':
        onUserEdit?.(user);
        break;
      case 'delete':
        onUserDelete?.(user);
        break;
      case 'toggle':
        onUserToggle?.(user);
        break;
      case 'resetPassword':
        onUserResetPassword?.(user);
        break;
      case 'view':
        onUserSelect?.(user);
        break;
    }
  };

  if (loading) {
    return (
      <Card className="w-full">
        <CardContent className="p-6">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header con branding */}
      <Card className="border-amber-200">
        <CardHeader className="bg-gradient-to-r from-green-50 to-amber-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-green-600 rounded-lg">
                <Users className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-2xl font-bold text-green-800">
                  Administración de Usuarios
                </CardTitle>
                <p className="text-amber-700">
                  Gestiona usuarios, roles y permisos del sistema
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                className="border-amber-300 text-amber-700 hover:bg-amber-50"
              >
                <Download className="h-4 w-4 mr-2" />
                Exportar
              </Button>
              <Button
                variant="outline"
                className="border-amber-300 text-amber-700 hover:bg-amber-50"
              >
                <Upload className="h-4 w-4 mr-2" />
                Importar
              </Button>
              <Button className="bg-green-600 hover:bg-green-700 text-white">
                <UserPlus className="h-4 w-4 mr-2" />
                Nuevo Usuario
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Filtros y búsqueda */}
      <Card className="border-amber-200">
        <CardContent className="p-6">
          <div className="flex flex-col space-y-4 md:flex-row md:space-y-0 md:space-x-4">
            {/* Búsqueda */}
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-amber-600" />
                <Input
                  placeholder="Buscar por nombre, email o username..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 border-amber-300 focus:border-green-500 focus:ring-green-500"
                />
              </div>
            </div>

            {/* Filtros */}
            <Select value={filters.userType || ''} onValueChange={(value) => 
              setFilters(prev => ({ ...prev, userType: value || undefined }))
            }>
              <SelectTrigger className="w-48 border-amber-300">
                <SelectValue placeholder="Tipo de usuario" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los tipos</SelectItem>
                <SelectItem value="System User">System User</SelectItem>
                <SelectItem value="Website User">Website User</SelectItem>
                <SelectItem value="System Manager">System Manager</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filters.enabled?.toString() || ''} onValueChange={(value) => 
              setFilters(prev => ({ ...prev, enabled: value === 'true' ? true : value === 'false' ? false : undefined }))
            }>
              <SelectTrigger className="w-32 border-amber-300">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="true">Activos</SelectItem>
                <SelectItem value="false">Inactivos</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              className="border-amber-300 text-amber-700 hover:bg-amber-50"
            >
              <Filter className="h-4 w-4 mr-2" />
              Más filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabla de usuarios */}
      <Card className="border-amber-200">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gradient-to-r from-green-50 to-amber-50">
                  <TableHead className="w-12">
                    <Checkbox
                      checked={selectedUsers.length === filteredUsers.length && filteredUsers.length > 0}
                      onCheckedChange={handleSelectAll}
                    />
                  </TableHead>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Último Login</TableHead>
                  <TableHead>Última Actividad</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow
                    key={user.id}
                    className="hover:bg-green-50 transition-colors cursor-pointer"
                    onClick={() => onUserSelect?.(user)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedUsers.includes(user.id)}
                        onCheckedChange={(checked) => handleSelectUser(user.id, !!checked)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        {showAvatars && <BrandedAvatar user={user} />}
                        <div>
                          <div className="font-medium text-gray-900">
                            {user.displayName}
                          </div>
                          {user.username && (
                            <div className="text-sm text-gray-500">
                              @{user.username}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Mail className="h-4 w-4 text-amber-600" />
                        <span className="text-sm">{user.email}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <BrandedBadge variant={user.userType === 'System Manager' ? 'error' : 'default'}>
                        {user.userType}
                      </BrandedBadge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {showRoleBadges && user.roleBadges.map((role, index) => (
                          <Badge
                            key={index}
                            variant="outline"
                            className="text-xs border-amber-300 text-amber-700"
                          >
                            {role}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      {showStatusBadges && <BrandedStatusBadge status={user.statusBadge} />}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2 text-sm text-gray-600">
                        <Calendar className="h-4 w-4 text-amber-600" />
                        <span>{formatDate(user.lastLogin)}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2 text-sm text-gray-600">
                        <Activity className="h-4 w-4 text-green-600" />
                        <span>{formatDate(user.lastActive)}</span>
                      </div>
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="border-amber-200">
                          <DropdownMenuItem onClick={() => handleUserAction('view', user)}>
                            <Eye className="h-4 w-4 mr-2 text-amber-600" />
                            Ver detalles
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleUserAction('edit', user)}>
                            <Edit className="h-4 w-4 mr-2 text-amber-600" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleUserAction('resetPassword', user)}>
                            <Key className="h-4 w-4 mr-2 text-amber-600" />
                            Resetear contraseña
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleUserAction('toggle', user)}>
                            {user.isActive ? (
                              <>
                                <Ban className="h-4 w-4 mr-2 text-red-600" />
                                Deshabilitar
                              </>
                            ) : (
                              <>
                                <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                                Habilitar
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleUserAction('delete', user)}
                            className="text-red-600"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Paginación */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-600">
          Mostrando {filteredUsers.length} de {users.length} usuarios
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm" disabled className="border-amber-300">
            Anterior
          </Button>
          <Button variant="outline" size="sm" className="border-amber-300">
            Siguiente
          </Button>
        </div>
      </div>
    </div>
  );
};

export default UserList;
