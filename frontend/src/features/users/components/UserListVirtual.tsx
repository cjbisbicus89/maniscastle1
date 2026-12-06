import React, { useState, useMemo } from 'react';
import { User, UserFilters } from '@/types/user.types';
import { VirtualList } from '@/components/ui/virtual-scroll';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Switch,
  LoadingSpinner,
  Input,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem
} from '@/components/ui';

/**
 * UserListVirtual Component - Optimizado con Virtual Scrolling
 * 
 * Implementación de UserList con virtual scrolling para manejar miles de usuarios
 * sin comprometer el rendimiento del navegador.
 */
interface UserListVirtualProps {
  users: User[];
  loading?: boolean;
  onUserSelect?: (user: User) => void;
  onUserEdit?: (user: User) => void;
  onUserDelete?: (user: User) => void;
  onUserToggle?: (user: User, enabled: boolean) => void;
  className?: string;
  containerHeight?: number;
}

export const UserListVirtual: React.FC<UserListVirtualProps> = ({
  users,
  loading = false,
  onUserSelect,
  onUserEdit,
  onUserDelete,
  onUserToggle,
  className,
  containerHeight = 600
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Filtrar usuarios
  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      // Filtro de búsqueda
      const searchMatch = !searchTerm || 
        user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.full_name?.toLowerCase().includes(searchTerm.toLowerCase());

      // Filtro de tipo de usuario
      const typeMatch = userTypeFilter === 'all' || user.user_type === userTypeFilter;

      // Filtro de estado
      const statusMatch = statusFilter === 'all' || 
        (statusFilter === 'enabled' && user.enabled) ||
        (statusFilter === 'disabled' && !user.enabled);

      return searchMatch && typeMatch && statusMatch;
    });
  }, [users, searchTerm, userTypeFilter, statusFilter]);

  // Función de filtrado para VirtualList
  const filterUser = (user: User, term: string): boolean => {
    const lowerTerm = term.toLowerCase();
    return (
      user.email?.toLowerCase().includes(lowerTerm) ||
      user.first_name?.toLowerCase().includes(lowerTerm) ||
      user.last_name?.toLowerCase().includes(lowerTerm) ||
      user.full_name?.toLowerCase().includes(lowerTerm) ||
      user.user_type?.toLowerCase().includes(lowerTerm)
    );
  };

  // Renderizado de item individual
  const renderUserItem = (user: User, index: number) => {
    const initials = user.full_name
      ? user.full_name.split(' ').map(n => n[0]).join('').toUpperCase()
      : user.email.substring(0, 2).toUpperCase();

    return (
      <div className="flex items-center justify-between p-4 border-b hover:bg-gray-50 transition-colors">
        {/* Información del usuario */}
        <div className="flex items-center space-x-4 flex-1 min-w-0">
          <Avatar className="h-10 w-10 flex-shrink-0">
            <AvatarImage src={user.user_image} alt={user.full_name || user.email} />
            <AvatarFallback className="bg-blue-100 text-blue-600">
              {initials}
            </AvatarFallback>
          </Avatar>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <h4 className="font-medium text-gray-900 truncate">
                {user.full_name || 'Sin nombre'}
              </h4>
              <Badge variant={user.enabled ? 'default' : 'secondary'}>
                {user.enabled ? 'Activo' : 'Inactivo'}
              </Badge>
            </div>
            <p className="text-sm text-gray-500 truncate">{user.email}</p>
            <div className="flex items-center space-x-2 mt-1">
              <Badge variant="outline" className="text-xs">
                {user.user_type}
              </Badge>
              {user.roles && user.roles.length > 0 && (
                <span className="text-xs text-gray-500">
                  {user.roles.length} rol(es)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Acciones */}
        <div className="flex items-center space-x-2 flex-shrink-0">
          {onUserToggle && (
            <Switch
              checked={user.enabled}
              onCheckedChange={(checked) => onUserToggle(user, checked)}
              disabled={loading}
            />
          )}
          
          {onUserSelect && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onUserSelect(user)}
              disabled={loading}
            >
              Ver
            </Button>
          )}
          
          {onUserEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onUserEdit(user)}
              disabled={loading}
            >
              Editar
            </Button>
          )}
          
          {onUserDelete && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onUserDelete(user)}
              disabled={loading}
            >
              Eliminar
            </Button>
          )}
        </div>
      </div>
    );
  };

  // Obtener key para usuario
  const getUserKey = (user: User, index: number) => user.email || index;

  if (loading && users.length === 0) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center justify-center h-96">
          <div className="text-center">
            <LoadingSpinner className="mx-auto mb-4" />
            <p className="text-gray-500">Cargando usuarios...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Lista de Usuarios
          <Badge variant="outline">
            {filteredUsers.length} de {users.length}
          </Badge>
        </CardTitle>
        
        {/* Filtros */}
        <div className="flex flex-col sm:flex-row gap-4">
          <Input
            placeholder="Buscar por nombre, email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1"
          />
          
          <Select value={userTypeFilter} onValueChange={setUserTypeFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Tipo de usuario" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los tipos</SelectItem>
              <SelectItem value="System User">System User</SelectItem>
              <SelectItem value="Website User">Website User</SelectItem>
              <SelectItem value="System Manager">System Manager</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="enabled">Activos</SelectItem>
              <SelectItem value="disabled">Inactivos</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      
      <CardContent className="p-0">
        <VirtualList
          items={filteredUsers}
          itemHeight={100} // Altura aproximada de cada fila
          containerHeight={containerHeight}
          renderItem={renderUserItem}
          getItemKey={getUserKey}
          filterFn={filterUser}
          searchableFields={['email', 'first_name', 'last_name', 'full_name']}
          searchPlaceholder="Buscar usuarios..."
        />
      </CardContent>
    </Card>
  );
};

export default UserListVirtual;
