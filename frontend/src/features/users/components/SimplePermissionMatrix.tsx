import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface SimplePermissionMatrixProps {
  onPermissionUpdate?: (role: string, doctype: string, permissions: any) => void;
  className?: string;
}

export const SimplePermissionMatrix: React.FC<SimplePermissionMatrixProps> = ({
  onPermissionUpdate,
  className = ''
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [editingMode, setEditingMode] = useState<boolean>(false);

  // Datos mock simplificados con tipado adecuado
  const mockData = {
    roles: [
      { name: 'Administrator', disabled: false },
      { name: 'System Manager', disabled: false },
      { name: 'Academics User', disabled: false }
    ] as const,
    doctypes: ['User', 'Role', 'Item', 'Sales Order', 'Purchase Order'] as const,
    permissions: {
      'Administrator': {
        'User': { read: true, write: true, create: true, delete: true, print: true },
        'Role': { read: true, write: true, create: true, delete: true, print: true },
        'Item': { read: true, write: true, create: true, delete: true, print: true },
        'Sales Order': { read: true, write: true, create: true, delete: true, print: true },
        'Purchase Order': { read: true, write: true, create: true, delete: true, print: true }
      },
      'System Manager': {
        'User': { read: true, write: false, create: false, delete: false, print: true },
        'Role': { read: false, write: false, create: false, delete: false, print: false },
        'Item': { read: true, write: true, create: true, delete: false, print: true },
        'Sales Order': { read: true, write: true, create: true, delete: false, print: true },
        'Purchase Order': { read: true, write: true, create: true, delete: false, print: true }
      },
      'Academics User': {
        'User': { read: false, write: false, create: false, delete: false, print: false },
        'Role': { read: false, write: false, create: false, delete: false, print: false },
        'Item': { read: true, write: false, create: false, delete: false, print: true },
        'Sales Order': { read: true, write: false, create: false, delete: false, print: true },
        'Purchase Order': { read: false, write: false, create: false, delete: false, print: false }
      }
    } as const
  };

  useEffect(() => {
    // Simular carga rápida
    const timer = setTimeout(() => {
      setLoading(false);
    }, 500);

    return () => clearTimeout(timer);
  }, []);

  const togglePermission = (role: string, doctype: string, permission: string) => {
    if (!editingMode) return;
    
    // Simular toggle de permiso
    console.log(`Toggle ${permission} for ${role} on ${doctype}`);
    onPermissionUpdate?.(role, doctype, { [permission]: true });
  };

  const getPermissionValue = (role: string, doctype: string, permission: string): boolean => {
    return (mockData.permissions as any)[role]?.[doctype]?.[permission] || false;
  };

  const filteredRoles = selectedRole === 'all' || !selectedRole
    ? mockData.roles
    : mockData.roles.filter(r => r.name === selectedRole);

  if (loading) {
    return (
      <Card className={`permission-matrix ${className}`}>
        <CardContent className="p-6">
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`permission-matrix ${className}`}>
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle>Matriz de Permisos</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Ver y editar permisos por rol y tipo de documento
            </p>
          </div>
          
          <div className="flex gap-2">
            <Button
              variant={editingMode ? 'destructive' : 'default'}
              size="sm"
              onClick={() => setEditingMode(!editingMode)}
            >
              {editingMode ? 'Salir Modo Edición' : 'Modo Edición'}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-4">
          {/* Filtro por rol */}
          <div className="flex gap-4 items-center">
            <div className="flex-1 max-w-xs">
              <Select value={selectedRole} onValueChange={setSelectedRole}>
                <SelectTrigger>
                  <SelectValue placeholder="Filtrar por rol" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los Roles</SelectItem>
                  {mockData.roles.map((role) => (
                    <SelectItem key={role.name} value={role.name}>
                      {role.name}
                      <Badge variant="outline" className="ml-2 text-xs">
                        {role.disabled ? 'Deshabilitado' : 'Habilitado'}
                      </Badge>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Matriz de permisos simplificada */}
          <div className="border rounded-lg overflow-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-medium">Rol / Documento</th>
                  {mockData.doctypes.map((doctype) => (
                    <th key={doctype} className="text-center p-3 font-medium text-sm">
                      {doctype}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRoles.map((role) => (
                  <tr key={role.name} className="border-b">
                    <td className="p-3 font-medium">
                      <div className="space-y-1">
                        <div>{role.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {role.disabled ? 'Deshabilitado' : 'Habilitado'}
                        </div>
                      </div>
                    </td>
                    
                    {mockData.doctypes.map((doctype) => (
                      <td key={doctype} className="p-2 text-center">
                        <div className="flex justify-center gap-1">
                          <div className="flex items-center">
                            <Checkbox
                              checked={getPermissionValue(role.name, doctype, 'read')}
                              onCheckedChange={() => togglePermission(role.name, doctype, 'read')}
                              disabled={!editingMode}
                              className="scale-75"
                              title="Leer"
                            />
                          </div>
                          <div className="flex items-center">
                            <Checkbox
                              checked={getPermissionValue(role.name, doctype, 'write')}
                              onCheckedChange={() => togglePermission(role.name, doctype, 'write')}
                              disabled={!editingMode}
                              className="scale-75"
                              title="Escribir"
                            />
                          </div>
                          <div className="flex items-center">
                            <Checkbox
                              checked={getPermissionValue(role.name, doctype, 'create')}
                              onCheckedChange={() => togglePermission(role.name, doctype, 'create')}
                              disabled={!editingMode}
                              className="scale-75"
                              title="Crear"
                            />
                          </div>
                          <div className="flex items-center">
                            <Checkbox
                              checked={getPermissionValue(role.name, doctype, 'delete')}
                              onCheckedChange={() => togglePermission(role.name, doctype, 'delete')}
                              disabled={!editingMode}
                              className="scale-75"
                              title="Eliminar"
                            />
                          </div>
                          <div className="flex items-center">
                            <Checkbox
                              checked={getPermissionValue(role.name, doctype, 'print')}
                              onCheckedChange={() => togglePermission(role.name, doctype, 'print')}
                              disabled={!editingMode}
                              className="scale-75"
                              title="Imprimir"
                            />
                          </div>
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Leyenda */}
          <div className="flex gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Checkbox checked disabled className="scale-75" />
              <span>Leer</span>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox checked disabled className="scale-75" />
              <span>Escribir</span>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox checked disabled className="scale-75" />
              <span>Crear</span>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox checked disabled className="scale-75" />
              <span>Eliminar</span>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox checked disabled className="scale-75" />
              <span>Imprimir</span>
            </div>
          </div>

          {!editingMode && (
            <Alert>
              <AlertDescription>
                Habilita el "Modo Edición" para modificar los permisos de los roles.
              </AlertDescription>
            </Alert>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default SimplePermissionMatrix;
