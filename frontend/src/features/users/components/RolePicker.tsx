import React, { useState, useEffect, useCallback } from 'react';
import { 
  Role, 
  RoleFilters,
  ApiResponse 
} from '@/types/user.types';
import { roleManagementApi } from '@/services/api/role-management.api';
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
  Shield, 
  Search,
  Filter,
  Users,
  Lock,
  Unlock,
  Settings,
  Eye,
  EyeOff
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * RolePicker Component - Sprint 2 T2.9
 * Frontend Specialist Implementation
 * 
 * Selector de roles con búsqueda
 * Indicadores de permisos
 * Vista jerárquica
 */

interface RolePickerProps {
  selectedRoles?: Role[];
  onRolesChange?: (roles: Role[]) => void;
  placeholder?: string;
  disabled?: boolean;
  multiSelect?: boolean;
  showFilters?: boolean;
  showPermissions?: boolean;
  maxSelections?: number;
  excludeDisabled?: boolean;
  className?: string;
}

interface RoleFiltersState {
  disabled?: boolean;
  desk_access?: boolean;
  is_custom?: boolean;
  search?: string;
}

interface RoleHierarchy {
  [key: string]: Role[];
}

const RolePicker: React.FC<RolePickerProps> = ({
  selectedRoles = [],
  onRolesChange,
  placeholder = "Seleccionar roles...",
  disabled = false,
  multiSelect = false,
  showFilters = true,
  showPermissions = true,
  maxSelections,
  excludeDisabled = false,
  className
}) => {
  const [open, setOpen] = useState(false);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState<RoleFiltersState>({});
  const [roleHierarchy, setRoleHierarchy] = useState<RoleHierarchy>({});
  const [viewMode, setViewMode] = useState<'list' | 'hierarchy'>('list');

  // Cargar roles cuando se abre el popover o cambian los filtros
  useEffect(() => {
    if (open) {
      loadRoles();
    }
  }, [open, searchTerm, filters]);

  const loadRoles = useCallback(async () => {
    setLoading(true);
    try {
      const apiFilters: RoleFilters = {
        disabled: excludeDisabled ? false : filters.disabled,
        desk_access: filters.desk_access,
        is_custom: filters.is_custom,
        limit: 100
      };

      const response = await roleManagementApi.getRoles(apiFilters);
      const rolesData = response.data;
      
      setRoles(rolesData);
      
      // Construir jerarquía de roles
      const hierarchy = buildRoleHierarchy(rolesData);
      setRoleHierarchy(hierarchy);
    } catch (error) {
      console.error('Error loading roles:', error);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, filters, excludeDisabled]);

  const buildRoleHierarchy = (rolesList: Role[]): RoleHierarchy => {
    const hierarchy: RoleHierarchy = {};
    
    // Agrupar roles por categoría
    rolesList.forEach(role => {
      let category = 'General';
      
      // Categorizar basado en el nombre del rol
      if (role.name.includes('Manager')) {
        category = 'Managers';
      } else if (role.name.includes('User')) {
        category = 'Users';
      } else if (role.name.includes('System') || role.name.includes('Admin')) {
        category = 'System';
      } else if (role.is_custom) {
        category = 'Custom';
      }
      
      if (!hierarchy[category]) {
        hierarchy[category] = [];
      }
      hierarchy[category].push(role);
    });

    // Ordenar categorías y roles dentro de cada categoría
    Object.keys(hierarchy).forEach(category => {
      hierarchy[category].sort((a, b) => a.name.localeCompare(b.name));
    });

    return hierarchy;
  };

  const handleRoleSelect = useCallback((role: Role) => {
    if (disabled) return;

    if (multiSelect) {
      const isSelected = selectedRoles.some(r => r.name === role.name);
      let newSelection: Role[];

      if (isSelected) {
        newSelection = selectedRoles.filter(r => r.name !== role.name);
      } else {
        if (maxSelections && selectedRoles.length >= maxSelections) {
          return; // Límite alcanzado
        }
        newSelection = [...selectedRoles, role];
      }

      onRolesChange?.(newSelection);
    } else {
      onRolesChange?.([role]);
      setOpen(false);
    }
  }, [selectedRoles, multiSelect, disabled, maxSelections, onRolesChange]);

  const handleRemoveRole = useCallback((roleName: string) => {
    if (disabled) return;
    const newSelection = selectedRoles.filter(r => r.name !== roleName);
    onRolesChange?.(newSelection);
  }, [selectedRoles, disabled, onRolesChange]);

  const isRoleSelected = useCallback((role: Role) => {
    return selectedRoles.some(r => r.name === role.name);
  }, [selectedRoles]);

  const clearAll = useCallback(() => {
    if (disabled) return;
    onRolesChange?.([]);
  }, [disabled, onRolesChange]);

  const renderRoleBadge = (role: Role) => {
    return (
      <Badge 
        key={role.name} 
        variant={role.disabled ? "secondary" : "default"}
        className={cn(
          "mr-1 mb-1",
          role.disabled && "opacity-50 line-through"
        )}
      >
        <Shield className="h-3 w-3 mr-1" />
        {role.name}
        {!disabled && (
          <button
            onClick={() => handleRemoveRole(role.name)}
            className="ml-1 hover:bg-red-200 rounded-full p-0.5"
          >
            ×
          </button>
        )}
      </Badge>
    );
  };

  const renderRoleItem = (role: Role) => {
    const isSelected = isRoleSelected(role);
    const permissionCount = role.permissions?.length || 0;
    const blockedModulesCount = role.blocked_modules?.length || 0;

    return (
      <CommandItem
        key={role.name}
        value={role.name}
        onSelect={() => handleRoleSelect(role)}
        className="flex items-center gap-2 p-3 cursor-pointer hover:bg-accent"
      >
        {multiSelect && (
          <Checkbox
            checked={isSelected}
            className="mr-2"
          />
        )}
        
        <div className="flex items-center gap-3 flex-1">
          <div className="flex items-center gap-2">
            <Shield className={cn(
              "h-5 w-5",
              role.disabled ? "text-muted-foreground" : "text-primary"
            )} />
            {role.disabled && <Lock className="h-3 w-3 text-muted-foreground" />}
            {!role.disabled && <Unlock className="h-3 w-3 text-green-600" />}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={cn(
                "font-medium truncate",
                role.disabled && "line-through opacity-50"
              )}>
                {role.name}
              </span>
              
              <div className="flex items-center gap-1">
                {role.desk_access && (
                  <Badge variant="outline" className="text-xs">
                    <Eye className="h-3 w-3 mr-1" />
                    Desk
                  </Badge>
                )}
                {role.is_custom && (
                  <Badge variant="secondary" className="text-xs">
                    <Settings className="h-3 w-3 mr-1" />
                    Custom
                  </Badge>
                )}
                {role.disabled && (
                  <Badge variant="destructive" className="text-xs">
                    Disabled
                  </Badge>
                )}
              </div>
            </div>
            
            {/* Indicadores de permisos */}
            {showPermissions && (
              <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Check className="h-3 w-3 text-green-600" />
                  {permissionCount} permisos
                </div>
                
                {blockedModulesCount > 0 && (
                  <div className="flex items-center gap-1">
                    <EyeOff className="h-3 w-3 text-red-600" />
                    {blockedModulesCount} módulos bloqueados
                  </div>
                )}
                
                {role.restrict_to_domain && (
                  <div className="flex items-center gap-1">
                    <Filter className="h-3 w-3" />
                    Dominio: {role.restrict_to_domain}
                  </div>
                )}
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

  const renderHierarchyView = () => {
    return (
      <div className="space-y-4">
        {Object.entries(roleHierarchy).map(([category, categoryRoles]) => (
          <div key={category}>
            <div className="px-3 py-2 bg-muted font-medium text-sm sticky top-0">
              {category} ({categoryRoles.length})
            </div>
            <div className="space-y-1">
              {categoryRoles.map(renderRoleItem)}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderListView = () => {
    return (
      <CommandGroup>
        {roles.map(renderRoleItem)}
      </CommandGroup>
    );
  };

  return (
    <div className={cn("w-full", className)}>
      {/* Roles seleccionados */}
      {selectedRoles.length > 0 && (
        <div className="mb-2 p-2 bg-muted rounded-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">
              {selectedRoles.length} rol{selectedRoles.length !== 1 ? 'es' : ''} seleccionado{selectedRoles.length !== 1 ? 's' : ''}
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
            {selectedRoles.map(renderRoleBadge)}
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
              <Shield className="h-4 w-4 text-muted-foreground" />
              <span className="truncate">
                {selectedRoles.length > 0 
                  ? multiSelect 
                    ? `${selectedRoles.length} seleccionados`
                    : selectedRoles[0].name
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
                placeholder="Buscar roles..."
                value={searchTerm}
                onValueChange={setSearchTerm}
                className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            {/* Controles de vista */}
            <div className="flex items-center justify-between border-b px-3 py-2">
              <div className="flex items-center gap-2">
                <Button
                  variant={viewMode === 'list' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('list')}
                  className="text-xs"
                >
                  Lista
                </Button>
                <Button
                  variant={viewMode === 'hierarchy' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('hierarchy')}
                  className="text-xs"
                >
                  Jerarquía
                </Button>
              </div>
              
              <div className="text-xs text-muted-foreground">
                {roles.length} roles
              </div>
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
                    value={filters.disabled === undefined ? '' : filters.disabled.toString()}
                    onChange={(e) => setFilters(prev => ({
                      ...prev,
                      disabled: e.target.value === '' ? undefined : e.target.value === 'true'
                    }))}
                    className="text-sm border rounded p-1"
                  >
                    <option value="">Todos los estados</option>
                    <option value="false">Activos</option>
                    <option value="true">Deshabilitados</option>
                  </select>

                  {/* Filtro por acceso al desk */}
                  <select
                    value={filters.desk_access === undefined ? '' : filters.desk_access.toString()}
                    onChange={(e) => setFilters(prev => ({
                      ...prev,
                      desk_access: e.target.value === '' ? undefined : e.target.value === 'true'
                    }))}
                    className="text-sm border rounded p-1"
                  >
                    <option value="">Todos</option>
                    <option value="true">Con acceso Desk</option>
                    <option value="false">Sin acceso Desk</option>
                  </select>

                  {/* Filtro por tipo */}
                  <select
                    value={filters.is_custom === undefined ? '' : filters.is_custom.toString()}
                    onChange={(e) => setFilters(prev => ({
                      ...prev,
                      is_custom: e.target.value === '' ? undefined : e.target.value === 'true'
                    }))}
                    className="text-sm border rounded p-1"
                  >
                    <option value="">Todos los tipos</option>
                    <option value="true">Personalizados</option>
                    <option value="false">Estándar</option>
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
                ) : roles.length === 0 ? (
                  <CommandEmpty className="p-8 text-center">
                    <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-lg font-medium">No se encontraron roles</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Intenta ajustar los filtros o términos de búsqueda
                    </p>
                  </CommandEmpty>
                ) : viewMode === 'hierarchy' ? (
                  renderHierarchyView()
                ) : (
                  renderListView()
                )}
              </ScrollArea>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Información de límite */}
      {maxSelections && multiSelect && (
        <div className="mt-1 text-xs text-muted-foreground">
          {selectedRoles.length} de {maxSelections} selecciones máximas
        </div>
      )}
    </div>
  );
};

export default RolePicker;
