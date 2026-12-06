import React, { useState, useEffect } from 'react';
import { 
  UserType,
  UserTypeFilters,
  ApiResponse 
} from '@/types/user.types';
import { userTypeManagementApi } from '@/services/api/user-type-management.api';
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
  Plus,
  Edit,
  Trash2,
  Search,
  Filter,
  Users,
  Settings,
  Shield,
  RefreshCw
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * UserTypeManagement Component - Sprint 2 T2.11 (Partial)
 * Frontend Specialist Implementation
 * 
 * Gestión de Tipos de Usuario
 * Listado y formulario de User Types
 */

interface UserTypeManagementProps {
  className?: string;
}

const UserTypeManagement: React.FC<UserTypeManagementProps> = ({ className }) => {
  const [userTypes, setUserTypes] = useState<UserType[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState<UserTypeFilters>({});
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedUserType, setSelectedUserType] = useState<UserType | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    is_standard: false,
    role: ''
  });

  // Cargar tipos de usuario
  useEffect(() => {
    loadUserTypes();
  }, [searchTerm, filters]);

  const loadUserTypes = async () => {
    setLoading(true);
    try {
      const apiFilters: UserTypeFilters = {
        search: searchTerm,
        is_standard: filters.is_standard,
        limit: 100
      };

      const response = await userTypeManagementApi.getUserTypes(apiFilters);
      setUserTypes(response.data);
    } catch (error) {
      console.error('Error loading user types:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      await userTypeManagementApi.createUserType(formData);
      setIsCreateDialogOpen(false);
      resetForm();
      loadUserTypes();
    } catch (error) {
      console.error('Error creating user type:', error);
    }
  };

  const handleUpdate = async () => {
    if (!selectedUserType) return;

    try {
      await userTypeManagementApi.updateUserType(selectedUserType.name, formData);
      setIsEditDialogOpen(false);
      setSelectedUserType(null);
      resetForm();
      loadUserTypes();
    } catch (error) {
      console.error('Error updating user type:', error);
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`¿Está seguro de eliminar el tipo de usuario "${name}"?`)) {
      return;
    }

    try {
      await userTypeManagementApi.deleteUserType(name);
      loadUserTypes();
    } catch (error) {
      console.error('Error deleting user type:', error);
    }
  };

  const handleEdit = (userType: UserType) => {
    setSelectedUserType(userType);
    setFormData({
      name: userType.name,
      is_standard: userType.is_standard,
      role: userType.role || ''
    });
    setIsEditDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      is_standard: false,
      role: ''
    });
  };

  const renderUserTypeBadge = (userType: UserType) => {
    return (
      <div className="flex items-center gap-2">
        <Badge variant={userType.is_standard ? "default" : "secondary"}>
          {userType.is_standard ? 'Estándar' : 'Personalizado'}
        </Badge>
        {userType.role && (
          <Badge variant="outline" className="text-xs">
            <Shield className="h-3 w-3 mr-1" />
            {userType.role}
          </Badge>
        )}
      </div>
    );
  };

  const renderUserTypeForm = (isEdit: boolean = false) => {
    return (
      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium mb-1 block">Nombre del Tipo</label>
          <Input
            placeholder="Ej: Vendedor, Supervisor, Gerente"
            value={formData.name}
            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            disabled={isEdit && selectedUserType?.is_standard}
          />
          {isEdit && selectedUserType?.is_standard && (
            <p className="text-xs text-muted-foreground mt-1">
              Los tipos estándar no se pueden editar
            </p>
          )}
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Rol por Defecto</label>
          <Input
            placeholder="Ej: Sales User, Manager"
            value={formData.role}
            onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
          />
        </div>

        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            id="is_standard"
            checked={formData.is_standard}
            onChange={(e) => setFormData(prev => ({ ...prev, is_standard: e.target.checked }))}
            disabled={isEdit}
          />
          <label htmlFor="is_standard" className="text-sm">
            Tipo estándar del sistema
          </label>
          {isEdit && (
            <p className="text-xs text-muted-foreground">
              No se puede modificar en edición
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button
            variant="outline"
            onClick={() => {
              if (isEdit) {
                setIsEditDialogOpen(false);
                setSelectedUserType(null);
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
            disabled={!formData.name || (isEdit && selectedUserType?.is_standard)}
          >
            {isEdit ? 'Actualizar' : 'Crear'}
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
                <Users className="h-5 w-5" />
                Gestión de Tipos de Usuario
              </CardTitle>
              <CardDescription>
                Administra los tipos de usuario del sistema y sus roles por defecto
              </CardDescription>
            </div>
            
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo Tipo
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Crear Nuevo Tipo de Usuario</DialogTitle>
                  <DialogDescription>
                    Define un nuevo tipo de usuario con su rol por defecto
                  </DialogDescription>
                </DialogHeader>
                {renderUserTypeForm(false)}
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
                  placeholder="Buscar tipos de usuario..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            <div className="flex gap-2">
              <select
                value={filters.is_standard === undefined ? '' : filters.is_standard.toString()}
                onChange={(e) => setFilters(prev => ({
                  ...prev,
                  is_standard: e.target.value === '' ? undefined : e.target.value === 'true'
                }))}
                className="px-3 py-2 border rounded"
              >
                <option value="">Todos los tipos</option>
                <option value="true">Estándar</option>
                <option value="false">Personalizados</option>
              </select>
              
              <Button variant="outline" onClick={loadUserTypes}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Tabla de tipos de usuario */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Rol por Defecto</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      <div className="flex items-center justify-center">
                        <RefreshCw className="h-6 w-6 animate-spin" />
                      </div>
                    </TableCell>
                  </TableRow>
                ) : userTypes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      <div className="text-muted-foreground">
                        <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p className="text-lg font-medium">No se encontraron tipos de usuario</p>
                        <p className="text-sm">Crea tu primer tipo de usuario para comenzar</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  userTypes.map((userType) => (
                    <TableRow key={userType.name}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Settings className="h-4 w-4" />
                          {userType.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        {renderUserTypeBadge(userType)}
                      </TableCell>
                      <TableCell>
                        {userType.role ? (
                          <Badge variant="outline" className="text-xs">
                            <Shield className="h-3 w-3 mr-1" />
                            {userType.role}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">Sin rol</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={userType.is_standard ? "default" : "secondary"}>
                          {userType.is_standard ? 'Estándar' : 'Personalizado'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(userType)}
                            disabled={userType.is_standard}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(userType.name)}
                            disabled={userType.is_standard}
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
            <DialogTitle>Editar Tipo de Usuario</DialogTitle>
            <DialogDescription>
              Modifica los detalles del tipo de usuario
            </DialogDescription>
          </DialogHeader>
          {renderUserTypeForm(true)}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserTypeManagement;
