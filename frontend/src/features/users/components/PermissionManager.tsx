import React, { useState, useEffect } from 'react';
import { PermissionMatrix, BulkPermissionUpdate } from '@/services/api/permission.api';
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
  Switch,
  Label,
  Input,
} from '@/components/ui';

/**
 * PermissionManager Component - Matriz Interactiva de Permisos
 * 
 * Permite gestionar permisos de rol por doctype con validación de reglas VR-003 a VR-008
 * Prioridad 1 - Ítem #4 del Top 10 Faltantes
 */
export const SELECT_ALL_VALUE = '__all__';

const PermissionManager: React.FC = () => {
  const {
    permissionMatrix,
    doctypes,
    summary,
    loading,
    error,
    fetchPermissionMatrix,
    updateRolePermissions,
    bulkUpdatePermissions,
    fetchPermissionDoctypes,
    fetchPermissionSummary,
    clearError,
  } = usePermissionStore();

  const { roles } = useUserManagementStore();
  
  const [selectedDoctype, setSelectedDoctype] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [editingMode, setEditingMode] = useState<boolean>(false);
  const [bulkUpdates, setBulkUpdates] = useState<BulkPermissionUpdate[]>([]);
  const [changesMade, setChangesMade] = useState<boolean>(false);

  useEffect(() => {
    fetchPermissionDoctypes();
    fetchPermissionSummary();
  }, [fetchPermissionDoctypes, fetchPermissionSummary]);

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

  const handlePermissionToggle = (doctype: string, role: string, permission: string, value: boolean) => {
    const update: BulkPermissionUpdate = {
      doctype,
      role,
      permissions: {
        [permission as keyof any]: value,
      },
    };

    setBulkUpdates(prev => {
      const existingIndex = prev.findIndex(
        u => u.doctype === doctype && u.role === role
      );

      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          permissions: {
            ...updated[existingIndex].permissions,
            [permission as keyof any]: value,
          },
        };
        return updated;
      } else {
        return [...prev, update];
      }
    });

    setChangesMade(true);
  };

  const handleSaveChanges = async () => {
    if (bulkUpdates.length === 0) return;

    try {
      await bulkUpdatePermissions(bulkUpdates);
      setBulkUpdates([]);
      setChangesMade(false);
      setEditingMode(false);
    } catch (error) {
      console.error('Error saving permission changes:', error);
    }
  };

  const handleDiscardChanges = () => {
    setBulkUpdates([]);
    setChangesMade(false);
    setEditingMode(false);
  };

  const getPermissionValue = (doctype: string, role: string, permission: string): boolean => {
    // Check if there's a pending update
    const pendingUpdate = bulkUpdates.find(
      u => u.doctype === doctype && u.role === role
    );
    
    if (pendingUpdate && (pendingUpdate.permissions as any)[permission] !== undefined) {
      return (pendingUpdate.permissions as any)[permission] as boolean;
    }

    // Get current value from matrix
    const doctypeMatrix = permissionMatrix.find(m => m.doctype === doctype);
    if (doctypeMatrix && doctypeMatrix.roles[role]) {
      return (doctypeMatrix.roles[role] as any)[permission] || false;
    }

    return false;
  };

  const hasPendingChanges = (doctype: string, role: string, permission: string): boolean => {
    const pendingUpdate = bulkUpdates.find(
      u => u.doctype === doctype && u.role === role
    );
    
    return Boolean(pendingUpdate && (pendingUpdate.permissions as any)[permission] !== undefined);
  };

  const getPermissionBadge = (permission: string): string => {
    const badges: Record<string, string> = {
      'read': 'Leer',
      'write': 'Escribir',
      'create': 'Crear',
      'delete': 'Eliminar',
      'submit': 'Enviar',
      'cancel': 'Cancelar',
      'amend': 'Enmendar',
      'print': 'Imprimir',
      'email': 'Email',
      'report': 'Reporte',
      'import': 'Importar',
      'export': 'Exportar',
      'share': 'Compartir',
      'set_user_permissions': 'Set User Perms',
    };
    
    return badges[permission] || permission;
  };

  const permissionColumns = [
    'read', 'write', 'create', 'delete', 'submit', 'cancel', 
    'amend', 'print', 'email', 'report', 'import', 'export', 'share'
  ];

  const filteredRoles = selectedRole 
    ? roles.filter(r => r.name === selectedRole)
    : roles;

  const currentMatrix = permissionMatrix.find(m => m.doctype === selectedDoctype);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Gestión de Permisos</h2>
          <p className="text-muted-foreground">
            Matriz interactiva de permisos por rol y tipo de documento
          </p>
        </div>
        <div className="flex space-x-2">
          {changesMade && (
            <>
              <Button variant="outline" onClick={handleDiscardChanges}>
                Descartar Cambios
              </Button>
              <Button onClick={handleSaveChanges}>
                Guardar Cambios ({bulkUpdates.length})
              </Button>
            </>
          )}
          <Button 
            variant={editingMode ? "default" : "outline"}
            onClick={() => setEditingMode(!editingMode)}
          >
            {editingMode ? 'Modo Edición' : 'Modo Vista'}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{summary.totalDoctypes}</div>
              <p className="text-xs text-muted-foreground">Tipos de Documento</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{summary.totalRoles}</div>
              <p className="text-xs text-muted-foreground">Roles</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{summary.totalPermissions}</div>
              <p className="text-xs text-muted-foreground">Permisos Totales</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{changesMade ? bulkUpdates.length : 0}</div>
              <p className="text-xs text-muted-foreground">Cambios Pendientes</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="doctype-filter">Tipo de Documento</Label>
              <Select
                value={selectedDoctype}
                onValueChange={setSelectedDoctype}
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

            <div className="space-y-2">
              <Label htmlFor="role-filter">Rol (Opcional)</Label>
              <Select
                value={selectedRole || SELECT_ALL_VALUE}
                onValueChange={(value) => setSelectedRole(value === SELECT_ALL_VALUE ? '' : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los roles</SelectItem>
                  {roles.map((role) => (
                    <SelectItem key={role.name} value={role.name}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Permission Matrix */}
      {selectedDoctype && (
        <Card>
          <CardHeader>
            <CardTitle>
              Matriz de Permisos: {selectedDoctype}
              {changesMade && (
                <Badge variant="outline" className="ml-2">
                  {bulkUpdates.length} cambios pendientes
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <LoadingSpinner className="mr-2" />
                Cargando matriz de permisos...
              </div>
            ) : (
              <ScrollArea className="h-[600px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[200px]">Rol</TableHead>
                      {permissionColumns.map((permission) => (
                        <TableHead key={permission} className="text-center min-w-[80px]">
                          <div className="space-y-1">
                            <div>{getPermissionBadge(permission)}</div>
                            {editingMode && (
                              <div className="text-xs text-muted-foreground">
                                Click para cambiar
                              </div>
                            )}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRoles.map((role) => (
                      <TableRow key={role.name}>
                        <TableCell className="font-medium">
                          <div className="space-y-1">
                            <div>{role.name}</div>
                            <Badge variant={role.disabled ? 'secondary' : 'default'} className="text-xs">
                              {role.disabled ? 'Inactivo' : 'Activo'}
                            </Badge>
                          </div>
                        </TableCell>
                        {permissionColumns.map((permission) => {
                          const value = getPermissionValue(selectedDoctype, role.name, permission);
                          const hasPendingChange = hasPendingChanges(selectedDoctype, role.name, permission);
                          
                          return (
                            <TableCell key={permission} className="text-center">
                              {editingMode ? (
                                <Checkbox
                                  checked={value}
                                  onCheckedChange={(checked) => 
                                    handlePermissionToggle(selectedDoctype, role.name, permission, checked as boolean)
                                  }
                                  className={hasPendingChange ? 'border-blue-500' : ''}
                                />
                              ) : (
                                <div className={`w-4 h-4 mx-auto rounded ${
                                  value ? 'bg-green-500' : 'bg-gray-200'
                                }`} />
                              )}
                              {hasPendingChange && (
                                <div className="text-xs text-blue-500 mt-1">•</div>
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      )}

      {/* Legend */}
      <Card>
        <CardHeader>
          <CardTitle>Leyenda de Permisos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            <div className="space-y-2">
              <div className="font-medium">Leer</div>
              <div className="text-sm text-muted-foreground">Ver documentos</div>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Escribir</div>
              <div className="text-sm text-muted-foreground">Editar documentos</div>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Crear</div>
              <div className="text-sm text-muted-foreground">Crear nuevos</div>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Eliminar</div>
              <div className="text-sm text-muted-foreground">Borrar documentos</div>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Enviar</div>
              <div className="text-sm text-muted-foreground">Submit workflow</div>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Imprimir</div>
              <div className="text-sm text-muted-foreground">Generar PDF</div>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Exportar</div>
              <div className="text-sm text-muted-foreground">Exportar datos</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PermissionManager;
