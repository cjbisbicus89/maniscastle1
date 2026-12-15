import React, { useState, useEffect } from 'react';
import { BulkPermissionUpdate } from '@/services/api/permission.api';
import { usePermissionStore } from '@/features/users/store/permission.store';
import { useUserManagementStore } from '@/features/users/store/user-management.store';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  Badge,
  LoadingSpinner,
  Alert,
  AlertDescription,
  ScrollArea,
  Separator,
  Checkbox,
  Label,
  Input,
} from '@/components/ui';

/**
 * BulkPermissionEditor Component - Edición Masiva de Permisos
 * 
 * Permite edición masiva de permisos con validación de reglas VR-003 a VR-008
 * Prioridad 1 - Ítem #5 del Top 10 Faltantes
 */
export const BulkPermissionEditor: React.FC = () => {
  const {
    permissionMatrix,
    doctypes,
    summary,
    loading,
    error,
    fetchPermissionMatrix,
    bulkUpdatePermissions,
    fetchPermissionDoctypes,
    clearError,
  } = usePermissionStore();

  const { roles } = useUserManagementStore();
  
  const [selectedDoctype, setSelectedDoctype] = useState<string>('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [permissionValue, setPermissionValue] = useState<boolean>(true);
  const [bulkUpdates, setBulkUpdates] = useState<BulkPermissionUpdate[]>([]);
  const [previewMode, setPreviewMode] = useState<boolean>(false);

  useEffect(() => {
    fetchPermissionDoctypes();
  }, [fetchPermissionDoctypes]);

  useEffect(() => {
    if (selectedDoctype) {
      fetchPermissionMatrix(selectedDoctype);
    }
  }, [selectedDoctype, fetchPermissionMatrix]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => clearError(), 5000);
      return () => clearTimeout(timer);
    }
  }, [error, clearError]);

  const permissionOptions = [
    { value: 'read', label: 'Leer', description: 'Ver documentos' },
    { value: 'write', label: 'Escribir', description: 'Editar documentos' },
    { value: 'create', label: 'Crear', description: 'Crear nuevos documentos' },
    { value: 'delete', label: 'Eliminar', description: 'Borrar documentos' },
    { value: 'submit', label: 'Enviar', description: 'Submit workflow' },
    { value: 'cancel', label: 'Cancelar', description: 'Cancelar workflow' },
    { value: 'amend', label: 'Enmendar', description: 'Enmendar documentos' },
    { value: 'print', label: 'Imprimir', description: 'Generar PDF' },
    { value: 'email', label: 'Email', description: 'Enviar por email' },
    { value: 'report', label: 'Reporte', description: 'Generar reportes' },
    { value: 'import', label: 'Importar', description: 'Importar datos' },
    { value: 'export', label: 'Exportar', description: 'Exportar datos' },
    { value: 'share', label: 'Compartir', description: 'Compartir documentos' },
  ];

  const handleRoleToggle = (roleName: string) => {
    setSelectedRoles(prev => 
      prev.includes(roleName)
        ? prev.filter(r => r !== roleName)
        : [...prev, roleName]
    );
  };

  const handlePermissionToggle = (permission: string) => {
    setSelectedPermissions(prev => 
      prev.includes(permission)
        ? prev.filter(p => p !== permission)
        : [...prev, permission]
    );
  };

  const generateBulkUpdates = () => {
    const updates: BulkPermissionUpdate[] = [];
    
    selectedRoles.forEach(role => {
      const permissions: any = {};
      
      selectedPermissions.forEach(permission => {
        permissions[permission as keyof any] = permissionValue;
      });
      
      updates.push({
        doctype: selectedDoctype,
        role,
        permissions,
      });
    });
    
    setBulkUpdates(updates);
    setPreviewMode(true);
  };

  const handleApplyBulkUpdates = async () => {
    if (bulkUpdates.length === 0) return;

    try {
      await bulkUpdatePermissions(bulkUpdates);
      
      // Reset state
      setBulkUpdates([]);
      setPreviewMode(false);
      setSelectedRoles([]);
      setSelectedPermissions([]);
      
      // Refresh matrix
      await fetchPermissionMatrix(selectedDoctype);
    } catch (error) {
      console.error('Error applying bulk updates:', error);
    }
  };

  const getCurrentPermissionValue = (doctype: string, role: string, permission: string): boolean => {
    const doctypeMatrix = permissionMatrix.find(m => m.doctype === doctype);
    if (doctypeMatrix && doctypeMatrix.roles[role]) {
      return (doctypeMatrix.roles[role] as any)[permission] || false;
    }
    return false;
  };

  const getPreviewValue = (doctype: string, role: string, permission: string): boolean => {
    if (!previewMode) return getCurrentPermissionValue(doctype, role, permission);
    
    const update = bulkUpdates.find(u => u.doctype === doctype && u.role === role);
    if (update && (update.permissions as any)[permission] !== undefined) {
      return (update.permissions as any)[permission] as boolean;
    }
    
    return getCurrentPermissionValue(doctype, role, permission);
  };

  const hasChange = (doctype: string, role: string, permission: string): boolean => {
    const update = bulkUpdates.find(u => u.doctype === doctype && u.role === role);
    return Boolean(update && (update.permissions as any)[permission] !== undefined);
  };

  const totalChanges = bulkUpdates.reduce((acc, update) => {
    return acc + Object.keys(update.permissions).length;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Editor Masivo de Permisos</h2>
          <p className="text-muted-foreground">
            Edición masiva de permisos con validación de reglas de negocio
          </p>
        </div>
        {previewMode && (
          <div className="flex space-x-2">
            <Button variant="outline" onClick={() => setPreviewMode(false)}>
              Cancelar
            </Button>
            <Button onClick={handleApplyBulkUpdates}>
              Aplicar {totalChanges} Cambios
            </Button>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Configuración de Edición Masiva</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Doctype Selection */}
          <div className="space-y-2">
            <Label htmlFor="doctype-select">Tipo de Documento</Label>
            <Select
              value={selectedDoctype}
              onValueChange={setSelectedDoctype}
              disabled={previewMode}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar tipo de documento" />
              </SelectTrigger>
              <SelectContent>
                {doctypes.map((doctype) => (
                  <SelectItem key={doctype} value={doctype}>
                    {doctype}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Role Selection */}
          <div className="space-y-2">
            <Label>Roles a Modificar</Label>
            <ScrollArea className="h-32 border rounded-md p-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {roles.map((role) => (
                  <div key={role.name} className="flex items-center space-x-2">
                    <Checkbox
                      id={`bulk-role-${role.name}`}
                      checked={selectedRoles.includes(role.name)}
                      onCheckedChange={() => handleRoleToggle(role.name)}
                      disabled={previewMode}
                    />
                    <Label htmlFor={`bulk-role-${role.name}`} className="text-sm">
                      {role.name}
                    </Label>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <p className="text-sm text-muted-foreground">
              {selectedRoles.length} roles seleccionados
            </p>
          </div>

          {/* Permission Selection */}
          <div className="space-y-2">
            <Label>Permisos a Modificar</Label>
            <ScrollArea className="h-32 border rounded-md p-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {permissionOptions.map((permission) => (
                  <div key={permission.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`bulk-perm-${permission.value}`}
                      checked={selectedPermissions.includes(permission.value)}
                      onCheckedChange={() => handlePermissionToggle(permission.value)}
                      disabled={previewMode}
                    />
                    <Label htmlFor={`bulk-perm-${permission.value}`} className="text-sm">
                      {permission.label}
                    </Label>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <p className="text-sm text-muted-foreground">
              {selectedPermissions.length} permisos seleccionados
            </p>
          </div>

          {/* Permission Value */}
          <div className="space-y-2">
            <Label>Valor de Permiso</Label>
            <div className="flex space-x-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="grant-permission"
                  checked={permissionValue}
                  onCheckedChange={(checked) => setPermissionValue(checked as boolean)}
                  disabled={previewMode}
                />
                <Label htmlFor="grant-permission">Conceder Permiso</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="deny-permission"
                  checked={!permissionValue}
                  onCheckedChange={(checked) => setPermissionValue(!checked)}
                  disabled={previewMode}
                />
                <Label htmlFor="deny-permission">Denegar Permiso</Label>
              </div>
            </div>
          </div>

          {/* Generate Preview */}
          {!previewMode && (
            <Button 
              onClick={generateBulkUpdates}
              disabled={!selectedDoctype || selectedRoles.length === 0 || selectedPermissions.length === 0}
              className="w-full"
            >
              Generar Vista Previa
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Preview */}
      {previewMode && (
        <Card>
          <CardHeader>
            <CardTitle>
              Vista Previa de Cambios
              <Badge variant="outline" className="ml-2">
                {totalChanges} cambios
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rol</TableHead>
                    {selectedPermissions.map((permission) => {
                      const option = permissionOptions.find(p => p.value === permission);
                      return (
                        <TableHead key={permission} className="text-center">
                          <div className="space-y-1">
                            <div>{option?.label}</div>
                            <div className="text-xs text-muted-foreground">
                              {permissionValue ? 'Conceder' : 'Denegar'}
                            </div>
                          </div>
                        </TableHead>
                      );
                    })}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedRoles.map((role) => (
                    <TableRow key={role}>
                      <TableCell className="font-medium">
                        <div className="space-y-1">
                          <div>{role}</div>
                          <Badge variant="secondary" className="text-xs">
                            {roles.find(r => r.name === role)?.disabled ? 'Inactivo' : 'Activo'}
                          </Badge>
                        </div>
                      </TableCell>
                      {selectedPermissions.map((permission) => {
                        const currentValue = getCurrentPermissionValue(selectedDoctype, role, permission);
                        const previewValue = getPreviewValue(selectedDoctype, role, permission);
                        const changed = hasChange(selectedDoctype, role, permission);
                        
                        return (
                          <TableCell key={permission} className="text-center">
                            <div className="space-y-1">
                              <div className={`w-4 h-4 mx-auto rounded ${
                                previewValue ? 'bg-green-500' : 'bg-gray-200'
                              } ${changed ? 'ring-2 ring-blue-500' : ''}`} />
                              {changed && (
                                <div className="text-xs">
                                  <span className={previewValue ? 'text-green-600' : 'text-red-600'}>
                                    {currentValue ? '1→0' : '0→1'}
                                  </span>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Summary */}
      {previewMode && (
        <Card>
          <CardHeader>
            <CardTitle>Resumen de Cambios</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <div className="font-medium">Tipo de Documento</div>
                <div className="text-sm text-muted-foreground">{selectedDoctype}</div>
              </div>
              <div className="space-y-2">
                <div className="font-medium">Roles Afectados</div>
                <div className="text-sm text-muted-foreground">{selectedRoles.length} roles</div>
                <div className="text-xs text-muted-foreground">
                  {selectedRoles.join(', ')}
                </div>
              </div>
              <div className="space-y-2">
                <div className="font-medium">Permisos Modificados</div>
                <div className="text-sm text-muted-foreground">{selectedPermissions.length} permisos</div>
                <div className="text-xs text-muted-foreground">
                  {selectedPermissions.map(p => permissionOptions.find(po => po.value === p)?.label).join(', ')}
                </div>
              </div>
            </div>
            
            <Separator className="my-4" />
            
            <div className="space-y-2">
              <div className="font-medium">Acción a Realizar</div>
              <div className="text-sm text-muted-foreground">
                {permissionValue ? 'Conceder' : 'Denegar'} {totalChanges} permisos en total
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default BulkPermissionEditor;
