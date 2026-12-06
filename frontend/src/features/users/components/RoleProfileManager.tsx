import React, { useState, useEffect } from 'react';
import { RoleProfile, CreateRoleProfileRequest, UpdateRoleProfileRequest } from '@/services/api/role-profile.api';
import { useRoleProfileStore } from '@/features/users/store/role-profile.store';
import { useUserManagementStore } from '@/features/users/store/user-management.store';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Input,
  Label,
  Textarea,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  Badge,
  Switch,
  LoadingSpinner,
  Alert,
  AlertDescription,
  ScrollArea,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Checkbox,
  Separator,
} from '@/components/ui';

/**
 * RoleProfileManager Component - Gestión de Perfiles de Rol
 * 
 * Permite crear, editar, eliminar y gestionar perfiles de rol con asignación masiva de roles
 * Prioridad 1 - Ítem #1 del Top 10 Faltantes
 */
export const RoleProfileManager: React.FC = () => {
  const {
    roleProfiles,
    currentProfile,
    loading,
    error,
    fetchRoleProfiles,
    fetchRoleProfile,
    createRoleProfile,
    updateRoleProfile,
    deleteRoleProfile,
    assignRolesToProfile,
    clearError,
    setCurrentProfile,
  } = useRoleProfileStore();

  const { roles } = useUserManagementStore();
  
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAssignRolesDialogOpen, setIsAssignRolesDialogOpen] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [formData, setFormData] = useState<CreateRoleProfileRequest>({
    name: '',
    description: '',
    roles: [],
  });

  useEffect(() => {
    fetchRoleProfiles();
  }, [fetchRoleProfiles]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => clearError(), 5000);
      return () => clearTimeout(timer);
    }
  }, [error, clearError]);

  const handleCreateProfile = async () => {
    if (!formData.name.trim()) return;
    
    try {
      await createRoleProfile({
        ...formData,
        roles: selectedRoles,
      });
      
      // Reset form
      setFormData({ name: '', description: '', roles: [] });
      setSelectedRoles([]);
      setIsCreateDialogOpen(false);
    } catch (error) {
      console.error('Error creating role profile:', error);
    }
  };

  const handleUpdateProfile = async () => {
    if (!currentProfile?.name || !formData.name.trim()) return;
    
    try {
      await updateRoleProfile(currentProfile.name, {
        name: formData.name,
        description: formData.description,
        roles: selectedRoles,
      });
      
      setIsEditDialogOpen(false);
      setCurrentProfile(null);
    } catch (error) {
      console.error('Error updating role profile:', error);
    }
  };

  const handleDeleteProfile = async (profileName: string) => {
    if (!confirm(`¿Está seguro de eliminar el perfil "${profileName}"?`)) return;
    
    try {
      await deleteRoleProfile(profileName);
    } catch (error) {
      console.error('Error deleting role profile:', error);
    }
  };

  const handleEditProfile = (profile: RoleProfile) => {
    setCurrentProfile(profile);
    setFormData({
      name: profile.name,
      description: profile.description || '',
      roles: profile.roles,
    });
    setSelectedRoles(profile.roles);
    setIsEditDialogOpen(true);
  };

  const handleAssignRoles = async () => {
    if (!currentProfile?.name) return;
    
    try {
      await assignRolesToProfile(currentProfile.name, selectedRoles);
      setIsAssignRolesDialogOpen(false);
      setSelectedRoles([]);
    } catch (error) {
      console.error('Error assigning roles:', error);
    }
  };

  const openAssignRolesDialog = (profile: RoleProfile) => {
    setCurrentProfile(profile);
    setSelectedRoles(profile.roles);
    setIsAssignRolesDialogOpen(true);
  };

  const toggleRoleSelection = (roleName: string) => {
    setSelectedRoles(prev => 
      prev.includes(roleName)
        ? prev.filter(r => r !== roleName)
        : [...prev, roleName]
    );
  };

  if (loading && roleProfiles.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <LoadingSpinner className="mr-2" />
          Cargando perfiles de rol...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Gestión de Perfiles de Rol</h2>
          <p className="text-muted-foreground">
            Administra perfiles predefinidos de roles para asignación rápida
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>Nuevo Perfil</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Crear Perfil de Rol</DialogTitle>
              <DialogDescription>
                Crea un nuevo perfil de rol con roles predefinidos
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="profile-name">Nombre del Perfil</Label>
                  <Input
                    id="profile-name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Ej: Gerente de Ventas"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profile-description">Descripción</Label>
                  <Textarea
                    id="profile-description"
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Describe el propósito y uso de este perfil"
                    rows={3}
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <Label>Roles a Incluir</Label>
                <ScrollArea className="h-64 border rounded-md p-4">
                  <div className="space-y-3">
                    {roles.map((role) => (
                      <div key={role.name} className="flex items-center space-x-2">
                        <Checkbox
                          id={`role-${role.name}`}
                          checked={selectedRoles.includes(role.name)}
                          onCheckedChange={() => toggleRoleSelection(role.name)}
                        />
                        <Label htmlFor={`role-${role.name}`} className="flex-1">
                          {role.name}
                        </Label>
                        <Badge variant={role.disabled ? 'secondary' : 'default'}>
                          {role.disabled ? 'Inactivo' : 'Activo'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
                <p className="text-sm text-muted-foreground">
                  {selectedRoles.length} roles seleccionados
                </p>
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={handleCreateProfile} disabled={!formData.name.trim()}>
                  Crear Perfil
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Profiles Table */}
      <Card>
        <CardHeader>
          <CardTitle>Perfiles de Rol Existentes</CardTitle>
        </CardHeader>
        <CardContent>
          {roleProfiles.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No hay perfiles de rol configurados
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Descripción</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Creado</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roleProfiles.map((profile) => (
                  <TableRow key={profile.name}>
                    <TableCell className="font-medium">{profile.name}</TableCell>
                    <TableCell>{profile.description || '-'}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {profile.roles.slice(0, 3).map((role) => (
                          <Badge key={role} variant="secondary" className="text-xs">
                            {role}
                          </Badge>
                        ))}
                        {profile.roles.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{profile.roles.length - 3}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={profile.isActive ? 'default' : 'secondary'}>
                        {profile.isActive ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell>{profile.createdAt?.split(' ')[0] || '-'}</TableCell>
                    <TableCell>
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditProfile(profile)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openAssignRolesDialog(profile)}
                        >
                          Asignar Roles
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteProfile(profile.name)}
                        >
                          Eliminar
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar Perfil de Rol</DialogTitle>
            <DialogDescription>
              Modifica el perfil de rol: {currentProfile?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-profile-name">Nombre del Perfil</Label>
                <Input
                  id="edit-profile-name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ej: Gerente de Ventas"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-profile-description">Descripción</Label>
                <Textarea
                  id="edit-profile-description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe el propósito y uso de este perfil"
                  rows={3}
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleUpdateProfile} disabled={!formData.name.trim()}>
                Actualizar Perfil
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Roles Dialog */}
      <Dialog open={isAssignRolesDialogOpen} onOpenChange={setIsAssignRolesDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Asignar Roles a Perfil</DialogTitle>
            <DialogDescription>
              Selecciona los roles para el perfil: {currentProfile?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <ScrollArea className="h-64 border rounded-md p-4">
              <div className="space-y-3">
                {roles.map((role) => (
                  <div key={role.name} className="flex items-center space-x-2">
                    <Checkbox
                      id={`assign-role-${role.name}`}
                      checked={selectedRoles.includes(role.name)}
                      onCheckedChange={() => toggleRoleSelection(role.name)}
                    />
                    <Label htmlFor={`assign-role-${role.name}`} className="flex-1">
                      {role.name}
                    </Label>
                    <Badge variant={role.disabled ? 'secondary' : 'default'}>
                      {role.disabled ? 'Inactivo' : 'Activo'}
                    </Badge>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <p className="text-sm text-muted-foreground">
              {selectedRoles.length} roles seleccionados
            </p>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setIsAssignRolesDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAssignRoles}>
                Asignar Roles
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RoleProfileManager;
