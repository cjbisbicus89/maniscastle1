import React, { useState, useEffect } from 'react';
import { ModuleProfile, CreateModuleProfileRequest, UpdateModuleProfileRequest } from '@/services/api/module-profile.api';
import { useModuleProfileStore } from '@/features/users/store/module-profile.store';
import { useMenuManagementStore } from '@/features/users/store/menu-management.store';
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
  Checkbox,
  Separator,
} from '@/components/ui';

/**
 * ModuleProfileManager Component - Gestión de Perfiles de Módulo
 * 
 * Permite crear, editar, eliminar y gestionar perfiles de módulo con asignación masiva de módulos
 * Prioridad 1 - Ítem #2 del Top 10 Faltantes
 */
export const ModuleProfileManager: React.FC = () => {
  const {
    moduleProfiles,
    currentProfile,
    loading,
    error,
    fetchModuleProfiles,
    fetchModuleProfile,
    createModuleProfile,
    updateModuleProfile,
    deleteModuleProfile,
    assignModulesToProfile,
    clearError,
    setCurrentProfile,
  } = useModuleProfileStore();

  const { modules } = useMenuManagementStore();
  
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAssignModulesDialogOpen, setIsAssignModulesDialogOpen] = useState(false);
  const [selectedModules, setSelectedModules] = useState<string[]>([]);
  const [formData, setFormData] = useState<CreateModuleProfileRequest>({
    name: '',
    description: '',
    modules: [],
  });

  useEffect(() => {
    fetchModuleProfiles();
  }, [fetchModuleProfiles]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => clearError(), 5000);
      return () => clearTimeout(timer);
    }
  }, [error, clearError]);

  const handleCreateProfile = async () => {
    if (!formData.name.trim()) return;
    
    try {
      await createModuleProfile({
        ...formData,
        modules: selectedModules,
      });
      
      // Reset form
      setFormData({ name: '', description: '', modules: [] });
      setSelectedModules([]);
      setIsCreateDialogOpen(false);
    } catch (error) {
      console.error('Error creating module profile:', error);
    }
  };

  const handleUpdateProfile = async () => {
    if (!currentProfile?.name || !formData.name.trim()) return;
    
    try {
      await updateModuleProfile(currentProfile.name, {
        name: formData.name,
        description: formData.description,
        modules: selectedModules,
      });
      
      setIsEditDialogOpen(false);
      setCurrentProfile(null);
    } catch (error) {
      console.error('Error updating module profile:', error);
    }
  };

  const handleDeleteProfile = async (profileName: string) => {
    if (!confirm(`¿Está seguro de eliminar el perfil "${profileName}"?`)) return;
    
    try {
      await deleteModuleProfile(profileName);
    } catch (error) {
      console.error('Error deleting module profile:', error);
    }
  };

  const handleEditProfile = (profile: ModuleProfile) => {
    setCurrentProfile(profile);
    setFormData({
      name: profile.name,
      description: profile.description || '',
      modules: profile.modules,
    });
    setSelectedModules(profile.modules);
    setIsEditDialogOpen(true);
  };

  const handleAssignModules = async () => {
    if (!currentProfile?.name) return;
    
    try {
      await assignModulesToProfile(currentProfile.name, selectedModules);
      setIsAssignModulesDialogOpen(false);
      setSelectedModules([]);
    } catch (error) {
      console.error('Error assigning modules:', error);
    }
  };

  const openAssignModulesDialog = (profile: ModuleProfile) => {
    setCurrentProfile(profile);
    setSelectedModules(profile.modules);
    setIsAssignModulesDialogOpen(true);
  };

  const toggleModuleSelection = (moduleName: string) => {
    setSelectedModules(prev => 
      prev.includes(moduleName)
        ? prev.filter(m => m !== moduleName)
        : [...prev, moduleName]
    );
  };

  const getModuleDisplayName = (moduleName: string) => {
    const module = modules.find(m => m.name === moduleName);
    return module?.module_name || moduleName;
  };

  if (loading && moduleProfiles.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <LoadingSpinner className="mr-2" />
          Cargando perfiles de módulo...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Gestión de Perfiles de Módulo</h2>
          <p className="text-muted-foreground">
            Administra perfiles predefinidos de acceso a módulos del sistema
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>Nuevo Perfil</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Crear Perfil de Módulo</DialogTitle>
              <DialogDescription>
                Crea un nuevo perfil de módulo con acceso predefinido a módulos específicos
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="module-profile-name">Nombre del Perfil</Label>
                  <Input
                    id="module-profile-name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Ej: Acceso Básico Ventas"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="module-profile-description">Descripción</Label>
                  <Textarea
                    id="module-profile-description"
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Describe el propósito y los módulos incluidos en este perfil"
                    rows={3}
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <Label>Módulos a Incluir</Label>
                <ScrollArea className="h-64 border rounded-md p-4">
                  <div className="space-y-3">
                    {modules.map((module) => (
                      <div key={module.name} className="flex items-center space-x-2">
                        <Checkbox
                          id={`module-${module.name}`}
                          checked={selectedModules.includes(module.name)}
                          onCheckedChange={() => toggleModuleSelection(module.name)}
                        />
                        <Label htmlFor={`module-${module.name}`} className="flex-1">
                          {module.module_name || module.name}
                        </Label>
                        <Badge variant={module.custom ? 'default' : 'secondary'}>
                          {module.custom ? 'Custom' : 'Standard'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
                <p className="text-sm text-muted-foreground">
                  {selectedModules.length} módulos seleccionados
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
          <CardTitle>Perfiles de Módulo Existentes</CardTitle>
        </CardHeader>
        <CardContent>
          {moduleProfiles.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No hay perfiles de módulo configurados
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Descripción</TableHead>
                  <TableHead>Módulos</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Creado</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {moduleProfiles.map((profile) => (
                  <TableRow key={profile.name}>
                    <TableCell className="font-medium">{profile.name}</TableCell>
                    <TableCell>{profile.description || '-'}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {profile.modules.slice(0, 3).map((module) => (
                          <Badge key={module} variant="secondary" className="text-xs">
                            {getModuleDisplayName(module)}
                          </Badge>
                        ))}
                        {profile.modules.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{profile.modules.length - 3}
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
                          onClick={() => openAssignModulesDialog(profile)}
                        >
                          Asignar Módulos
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
            <DialogTitle>Editar Perfil de Módulo</DialogTitle>
            <DialogDescription>
              Modifica el perfil de módulo: {currentProfile?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-module-profile-name">Nombre del Perfil</Label>
                <Input
                  id="edit-module-profile-name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ej: Acceso Básico Ventas"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-module-profile-description">Descripción</Label>
                <Textarea
                  id="edit-module-profile-description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe el propósito y los módulos incluidos en este perfil"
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

      {/* Assign Modules Dialog */}
      <Dialog open={isAssignModulesDialogOpen} onOpenChange={setIsAssignModulesDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Asignar Módulos a Perfil</DialogTitle>
            <DialogDescription>
              Selecciona los módulos para el perfil: {currentProfile?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <ScrollArea className="h-64 border rounded-md p-4">
              <div className="space-y-3">
                {modules.map((module) => (
                  <div key={module.name} className="flex items-center space-x-2">
                    <Checkbox
                      id={`assign-module-${module.name}`}
                      checked={selectedModules.includes(module.name)}
                      onCheckedChange={() => toggleModuleSelection(module.name)}
                    />
                    <Label htmlFor={`assign-module-${module.name}`} className="flex-1">
                      {module.module_name || module.name}
                    </Label>
                    <Badge variant={module.custom ? 'default' : 'secondary'}>
                      {module.custom ? 'Custom' : 'Standard'}
                    </Badge>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <p className="text-sm text-muted-foreground">
              {selectedModules.length} módulos seleccionados
            </p>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setIsAssignModulesDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAssignModules}>
                Asignar Módulos
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ModuleProfileManager;
