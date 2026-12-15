import React, { useState, useEffect } from 'react';
import type { 
  UserPermission,
  UserPermissionFilters,
  ApiResponse,
  User,
  Role
} from '@/types/user.types';
import { userPermissionApi } from '@/services/api/user-permission.api';
import { userManagementApi } from '@/services/api/user-management.api';
import { roleManagementApi } from '@/services/api/role-management.api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { 
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Plus,
  Edit,
  Trash2,
  Search,
  Filter,
  Shield,
  Users,
  FileText,
  Lock,
  Unlock,
  RefreshCw,
  Eye,
  EyeOff
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * UserPermission Component - Sprint 2 T2.11 (Partial)
 * Frontend Specialist Implementation
 * 
 * Gestión de Permisos Específicos de Usuario
 * Listado y formulario de User Permissions
 */

interface UserPermissionProps {
  className?: string;
}

const SELECT_ALL_VALUE = '__all__';

const UserPermission: React.FC<UserPermissionProps> = ({ className }) => {
  const [permissions, setPermissions] = useState<UserPermission[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [doctypes, setDoctypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState<UserPermissionFilters>({});
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedPermission, setSelectedPermission] = useState<UserPermission | null>(null);
  const [formData, setFormData] = useState({
    user: '',
    allow: '',
    for_value: '',
    applicable_for: '',
    is_default: false,
    hide_descendants: false
  });

  // Cargar datos iniciales
  useEffect(() => {
    loadPermissions();
    loadUsers();
    loadRoles();
    loadDoctypes();
  }, [searchTerm, filters]);

  const loadPermissions = async () => {
    setLoading(true);
    try {
      const apiFilters: UserPermissionFilters = {
        search: searchTerm,
        user: filters.user,
        allow: filters.allow,
        applicable_for: filters.applicable_for,
        is_default: filters.is_default,
        limit: 100
      };

      const response = await userPermissionApi.getUserPermissions(apiFilters);
      setPermissions(response.data);
    } catch (error) {
      console.error('Error loading permissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await userManagementApi.getUsers({ limit: 100 });
      setUsers(response.data);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const loadRoles = async () => {
    try {
      const response = await roleManagementApi.getRoles();
      setRoles(response.data);
    } catch (error) {
      console.error('Error loading roles:', error);
    }
  };

  const loadDoctypes = async () => {
    // Simular carga de doctypes
    const mockDoctypes = [
      'User', 'Role', 'Item', 'Sales Order', 'Purchase Order', 
      'Customer', 'Supplier', 'Invoice', 'Payment Entry', 'Journal Entry',
      'Stock Entry', 'Delivery Note', 'Purchase Receipt', 'Timesheet',
      'Project', 'Task', 'Issue', 'Leave Application', 'Expense Claim'
    ];
    setDoctypes(mockDoctypes);
  };

  const handleCreate = async () => {
    try {
      await userPermissionApi.grantUserPermission(formData);
      setIsCreateDialogOpen(false);
      resetForm();
      loadPermissions();
    } catch (error) {
      console.error('Error creating permission:', error);
    }
  };

  const handleUpdate = async () => {
    if (!selectedPermission) return;

    try {
      await userPermissionApi.updateUserPermission(selectedPermission.name, formData);
      setIsEditDialogOpen(false);
      setSelectedPermission(null);
      resetForm();
      loadPermissions();
    } catch (error) {
      console.error('Error updating permission:', error);
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`¿Está seguro de eliminar este permiso?`)) {
      return;
    }

    try {
      await userPermissionApi.revokeUserPermission(name);
      loadPermissions();
    } catch (error) {
      console.error('Error deleting permission:', error);
    }
  };

  const handleEdit = (permission: UserPermission) => {
    setSelectedPermission(permission);
    setFormData({
      user: permission.user,
      allow: permission.allow,
      for_value: permission.for_value || '',
      applicable_for: permission.applicable_for || '',
      is_default: permission.is_default || false,
      hide_descendants: permission.hide_descendants || false
    });
    setIsEditDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      user: '',
      allow: '',
      for_value: '',
      applicable_for: '',
      is_default: false,
      hide_descendants: false
    });
  };

  const getUserName = (email: string) => {
    const user = users.find(u => u.email === email);
    return user ? user.full_name || user.email : email;
  };

  const getDoctypeLabel = (doctype: string) => {
    return doctype.replace(/([A-Z])/g, ' $1').trim();
  };

  const renderPermissionBadge = (permission: UserPermission) => {
    const badges = [];

    if (permission.is_default) {
      badges.push(
        <Badge key="default" variant="default" className="text-xs">
          Por Defecto
        </Badge>
      );
    }

    if (permission.hide_descendants) {
      badges.push(
        <Badge key="hidden" variant="secondary" className="text-xs">
          <EyeOff className="h-3 w-3 mr-1" />
          Ocultar Descendientes
        </Badge>
      );
    }

    return <div className="flex gap-1">{badges}</div>;
  };

  const renderPermissionForm = (isEdit: boolean = false) => {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Usuario</label>
            <Select
              value={formData.user}
              onValueChange={(value) => setFormData(prev => ({ ...prev, user: value }))}
              disabled={isEdit}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar usuario" />
              </SelectTrigger>
              <SelectContent>
                {users.map(user => (
                  <SelectItem key={user.email} value={user.email}>
                    {user.full_name || user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isEdit && (
              <p className="text-xs text-muted-foreground mt-1">
                No se puede modificar el usuario en edición
              </p>
            )}
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">DocType (Permiso)</label>
            <Select
              value={formData.allow}
              onValueChange={(value) => setFormData(prev => ({ ...prev, allow: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar DocType" />
              </SelectTrigger>
              <SelectContent>
                {doctypes.map(doctype => (
                  <SelectItem key={doctype} value={doctype}>
                    {getDoctypeLabel(doctype)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Documento Específico (Opcional)</label>
            <Input
              placeholder="DOC-00123 o dejar vacío para todos"
              value={formData.for_value}
              onChange={(e) => setFormData(prev => ({ ...prev, for_value: e.target.value }))}
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Aplicable Para (Opcional)</label>
            <Select
              value={formData.applicable_for || SELECT_ALL_VALUE}
              onValueChange={(value) =>
                setFormData(prev => ({ ...prev, applicable_for: value === SELECT_ALL_VALUE ? '' : value }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar DocType aplicable" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SELECT_ALL_VALUE}>Todos los documentos</SelectItem>
                {doctypes.map(doctype => (
                  <SelectItem key={doctype} value={doctype}>
                    {getDoctypeLabel(doctype)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="is_default"
              checked={formData.is_default}
              onChange={(e) => setFormData(prev => ({ ...prev, is_default: e.target.checked }))}
            />
            <label htmlFor="is_default" className="text-sm">
              Permiso por defecto para este usuario
            </label>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="hide_descendants"
              checked={formData.hide_descendants}
              onChange={(e) => setFormData(prev => ({ ...prev, hide_descendants: e.target.checked }))}
            />
            <label htmlFor="hide_descendants" className="text-sm">
              Ocultar documentos descendientes
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button
            variant="outline"
            onClick={() => {
              if (isEdit) {
                setIsEditDialogOpen(false);
                setSelectedPermission(null);
              } else {
                setIsCreateDialogOpen(false);
              }
              resetForm();
            }}
          >
            Cancelar
          </Button>
          <Button
            onClick={isEdit ? handleUpdate : handleCreate}
            disabled={!formData.user || !formData.allow}
          >
            {isEdit ? 'Actualizar' : 'Conceder'}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className={cn("w-full space-y-6", className)}>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Permisos Específicos de Usuario
              </CardTitle>
              <CardDescription>
                Gestiona permisos granulares para usuarios específicos sobre documentos
              </CardDescription>
            </div>
            
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Conceder Permiso
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Conceder Permiso Específico</DialogTitle>
                  <DialogDescription>
                    Otorga un permiso granular a un usuario sobre un tipo de documento
                  </DialogDescription>
                </DialogHeader>
                {renderPermissionForm(false)}
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-4">
          {/* Filtros y búsqueda */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar permisos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            <div className="flex gap-2">
              <Select
                value={filters.user ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  setFilters(prev => ({ ...prev, user: value === SELECT_ALL_VALUE ? undefined : value }))
                }
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filtrar por usuario" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los usuarios</SelectItem>
                  {users.map(user => (
                    <SelectItem key={user.email} value={user.email}>
                      {user.full_name || user.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select
                value={filters.allow ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  setFilters(prev => ({ ...prev, allow: value === SELECT_ALL_VALUE ? undefined : value }))
                }
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filtrar por DocType" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los DocTypes</SelectItem>
                  {doctypes.map(doctype => (
                    <SelectItem key={doctype} value={doctype}>
                      {getDoctypeLabel(doctype)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Button variant="outline" onClick={loadPermissions}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Tabla de permisos */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Permiso</TableHead>
                  <TableHead>Documento</TableHead>
                  <TableHead>Aplicable Para</TableHead>
                  <TableHead>Configuración</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="flex items-center justify-center">
                        <RefreshCw className="h-6 w-6 animate-spin" />
                      </div>
                    </TableCell>
                  </TableRow>
                ) : permissions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="text-muted-foreground">
                        <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p className="text-lg font-medium">No se encontraron permisos</p>
                        <p className="text-sm">Concede permisos específicos para comenzar</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  permissions.map((permission) => (
                    <TableRow key={permission.name}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4" />
                          <div>
                            <div className="font-medium">{getUserName(permission.user)}</div>
                            <div className="text-sm text-muted-foreground">{permission.user}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          <div>
                            <div className="font-medium">{getDoctypeLabel(permission.allow)}</div>
                            <div className="text-sm text-muted-foreground">{permission.allow}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {permission.for_value ? (
                          <Badge variant="outline" className="text-xs">
                            {permission.for_value}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">Todos</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {permission.applicable_for ? (
                          <Badge variant="secondary" className="text-xs">
                            {getDoctypeLabel(permission.applicable_for)}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">Todos</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {renderPermissionBadge(permission)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(permission)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(permission.name)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Diálogo de edición */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Permiso Específico</DialogTitle>
            <DialogDescription>
              Modifica los detalles del permiso del usuario
            </DialogDescription>
          </DialogHeader>
          {renderPermissionForm(true)}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserPermission;
