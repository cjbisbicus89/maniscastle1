import React, { useState, useEffect, useCallback } from 'react';
import { 
  User, 
  UserFilters,
  ApiResponse 
} from '@/types/user.types';
import { userManagementApi } from '@/services/api/user-management.api';
import { 
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  Check, 
  ChevronsUpDown, 
  Users, 
  Search,
  Filter,
  UserCircle,
  Shield,
  Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * UserPicker Component - Sprint 2 T2.9
 * Frontend Specialist Implementation
 * 
 * Selector de usuarios con búsqueda avanzada
 * Soporte para múltiples usuarios
 * Filtros por rol, estado, etc.
 */

interface UserPickerProps {
  selectedUsers?: User[];
  onUsersChange?: (users: User[]) => void;
  placeholder?: string;
  disabled?: boolean;
  multiSelect?: boolean;
  showFilters?: boolean;
  maxSelections?: number;
  className?: string;
}

interface UserFiltersState {
  enabled?: boolean;
  user_type?: string;
  role?: string;
  search?: string;
}

const UserPicker: React.FC<UserPickerProps> = ({
  selectedUsers = [],
  onUsersChange,
  placeholder = "Seleccionar usuarios...",
  disabled = false,
  multiSelect = false,
  showFilters = true,
  maxSelections,
  className
}) => {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState<UserFiltersState>({});
  const [availableRoles, setAvailableRoles] = useState<string[]>([]);

  // Cargar usuarios cuando se abre el popover o cambian los filtros
  useEffect(() => {
    if (open) {
      loadUsers();
      loadAvailableRoles();
    }
  }, [open, searchTerm, filters]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const apiFilters: UserFilters = {
        search: searchTerm,
        enabled: filters.enabled,
        user_type: filters.user_type as any,
        role: filters.role,
        limit: 50
      };

      const response = await userManagementApi.getUsers(apiFilters);
      setUsers(response.data);
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, filters]);

  const loadAvailableRoles = async () => {
    try {
      // Cargar roles disponibles para el filtro
      const rolesResponse = await userManagementApi.getRoles();
      const roles = rolesResponse.data.map(role => role.name);
      setAvailableRoles(roles);
    } catch (error) {
      console.error('Error loading roles:', error);
    }
  };

  const handleUserSelect = useCallback((user: User) => {
    if (disabled) return;

    if (multiSelect) {
      const isSelected = selectedUsers.some(u => u.email === user.email);
      let newSelection: User[];

      if (isSelected) {
        newSelection = selectedUsers.filter(u => u.email !== user.email);
      } else {
        if (maxSelections && selectedUsers.length >= maxSelections) {
          return; // Límite alcanzado
        }
        newSelection = [...selectedUsers, user];
      }

      onUsersChange?.(newSelection);
    } else {
      onUsersChange?.([user]);
      setOpen(false);
    }
  }, [selectedUsers, multiSelect, disabled, maxSelections, onUsersChange]);

  const handleRemoveUser = useCallback((userEmail: string) => {
    if (disabled) return;
    const newSelection = selectedUsers.filter(u => u.email !== userEmail);
    onUsersChange?.(newSelection);
  }, [selectedUsers, disabled, onUsersChange]);

  const isUserSelected = useCallback((user: User) => {
    return selectedUsers.some(u => u.email === user.email);
  }, [selectedUsers]);

  const clearAll = useCallback(() => {
    if (disabled) return;
    onUsersChange?.([]);
  }, [disabled, onUsersChange]);

  const renderUserBadge = (user: User) => {
    const statusColor = user.enabled ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800';
    const statusText = user.enabled ? 'Activo' : 'Inactivo';

    return (
      <Badge 
        key={user.email} 
        variant="secondary" 
        className={cn("mr-1 mb-1", statusColor)}
      >
        {user.full_name || user.email}
        {!disabled && (
          <button
            onClick={() => handleRemoveUser(user.email)}
            className="ml-1 hover:bg-red-200 rounded-full p-0.5"
          >
            ×
          </button>
        )}
      </Badge>
    );
  };

  const renderUserItem = (user: User) => {
    const isSelected = isUserSelected(user);
    const userRoles = user.roles?.map(r => r.role).slice(0, 2);
    const hasMoreRoles = user.roles && user.roles.length > 2;

    return (
      <CommandItem
        key={user.email}
        value={user.email}
        onSelect={() => handleUserSelect(user)}
        className="flex items-center gap-2 p-2 cursor-pointer hover:bg-accent"
      >
        {multiSelect && (
          <Checkbox
            checked={isSelected}
            className="mr-2"
          />
        )}
        
        <div className="flex items-center gap-3 flex-1">
          <UserCircle className="h-8 w-8 text-muted-foreground" />
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium truncate">
                {user.full_name || user.email}
              </span>
              <Badge 
                variant={user.enabled ? "default" : "secondary"}
                className="text-xs"
              >
                {user.enabled ? 'Activo' : 'Inactivo'}
              </Badge>
            </div>
            
            <div className="text-sm text-muted-foreground truncate">
              {user.email}
            </div>
            
            {userRoles && userRoles.length > 0 && (
              <div className="flex items-center gap-1 mt-1">
                <Shield className="h-3 w-3 text-muted-foreground" />
                {userRoles.map((role, index) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {role}
                  </Badge>
                ))}
                {hasMoreRoles && (
                  <span className="text-xs text-muted-foreground">
                    +{user.roles!.length - 2} más
                  </span>
                )}
              </div>
            )}
            
            {user.last_login && (
              <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                Último login: {new Date(user.last_login).toLocaleDateString()}
              </div>
            )}
          </div>
        </div>
        
        {isSelected && (
          <Check className="h-4 w-4 text-green-600" />
        )}
      </CommandItem>
    );
  };

  return (
    <div className={cn("w-full", className)}>
      {/* Usuarios seleccionados */}
      {selectedUsers.length > 0 && (
        <div className="mb-2 p-2 bg-muted rounded-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">
              {selectedUsers.length} usuario{selectedUsers.length !== 1 ? 's' : ''} seleccionado{selectedUsers.length !== 1 ? 's' : ''}
            </span>
            {!disabled && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAll}
                className="text-xs"
              >
                Limpiar todos
              </Button>
            )}
          </div>
          <div className="flex flex-wrap">
            {selectedUsers.map(renderUserBadge)}
          </div>
        </div>
      )}

      {/* Selector principal */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              "w-full justify-between",
              disabled && "opacity-50"
            )}
          >
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="truncate">
                {selectedUsers.length > 0 
                  ? multiSelect 
                    ? `${selectedUsers.length} seleccionados`
                    : selectedUsers[0].full_name || selectedUsers[0].email
                  : placeholder
                }
              </span>
            </div>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        
        <PopoverContent className="w-full p-0" align="start" sideOffset={4}>
          <Command className="w-full">
            <div className="flex items-center border-b px-3">
              <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
              <CommandInput
                placeholder="Buscar usuarios..."
                value={searchTerm}
                onValueChange={setSearchTerm}
                className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            {/* Filtros */}
            {showFilters && (
              <div className="border-b p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Filter className="h-4 w-4" />
                  <span className="text-sm font-medium">Filtros</span>
                </div>
                
                <div className="grid grid-cols-1 gap-2">
                  {/* Filtro por estado */}
                  <select
                    value={filters.enabled === undefined ? '' : filters.enabled.toString()}
                    onChange={(e) => setFilters(prev => ({
                      ...prev,
                      enabled: e.target.value === '' ? undefined : e.target.value === 'true'
                    }))}
                    className="text-sm border rounded p-1"
                  >
                    <option value="">Todos los estados</option>
                    <option value="true">Activos</option>
                    <option value="false">Inactivos</option>
                  </select>

                  {/* Filtro por tipo de usuario */}
                  <select
                    value={filters.user_type || ''}
                    onChange={(e) => setFilters(prev => ({
                      ...prev,
                      user_type: e.target.value || undefined
                    }))}
                    className="text-sm border rounded p-1"
                  >
                    <option value="">Todos los tipos</option>
                    <option value="System User">System User</option>
                    <option value="Website User">Website User</option>
                    <option value="System Manager">System Manager</option>
                  </select>

                  {/* Filtro por rol */}
                  <select
                    value={filters.role || ''}
                    onChange={(e) => setFilters(prev => ({
                      ...prev,
                      role: e.target.value || undefined
                    }))}
                    className="text-sm border rounded p-1"
                  >
                    <option value="">Todos los roles</option>
                    {availableRoles.map(role => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <CommandList>
              <ScrollArea className="h-80">
                {loading ? (
                  <div className="flex items-center justify-center p-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : users.length === 0 ? (
                  <CommandEmpty className="p-8 text-center">
                    <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-lg font-medium">No se encontraron usuarios</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Intenta ajustar los filtros o términos de búsqueda
                    </p>
                  </CommandEmpty>
                ) : (
                  <CommandGroup>
                    {users.map(renderUserItem)}
                  </CommandGroup>
                )}
              </ScrollArea>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Información de límite */}
      {maxSelections && multiSelect && (
        <div className="mt-1 text-xs text-muted-foreground">
          {selectedUsers.length} de {maxSelections} selecciones máximas
        </div>
      )}
    </div>
  );
};

export default UserPicker;
