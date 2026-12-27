import React, { useState, useEffect } from 'react';
import { 
  Role, 
  DocPerm,
  ApiResponse 
} from '@/types/user.types';
import { roleManagementApi } from '@/services/api/role-management.api';
import { permissionManagementApi } from '@/services/api/permission-management.api';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  Button,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Checkbox,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  LoadingSpinner,
  Alert,
  AlertDescription,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Input,
  Label
} from '@/components/ui';

import { toast } from 'sonner';

/**
 * PermissionMatrix Component - Sprint 1 T1.13
 * Frontend Specialist Implementation
 * 
 * Componente de matriz de permisos interactivo
 * Visualización y edición de permisos por rol y doctype
 * UI accesible y responsiva
 */
interface PermissionMatrixProps {
  onPermissionUpdate?: (role: string, doctype: string, permissions: Partial<DocPerm>) => void;
  className?: string;
}

interface PermissionMatrixData {
  roles: Role[];
  doctypes: string[];
  permissions: Map<string, Map<string, DocPerm>>; // role -> doctype -> DocPerm
}

export const ALL_OPTION = '__all__';

export const PermissionMatrix: React.FC<PermissionMatrixProps> = ({
  onPermissionUpdate,
  className = ''
}) => {
  // Estado del componente
  const [data, setData] = useState<PermissionMatrixData>({
    roles: [],
    doctypes: [],
    permissions: new Map()
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [selectedDoctype, setSelectedDoctype] = useState<string>('');
  
  // Estado de edición
  const [editingMode, setEditingMode] = useState<boolean>(false);
  const [pendingChanges, setPendingChanges] = useState<Map<string, Map<string, Partial<DocPerm>>>>(new Map());

  // Cargar datos iniciales
  useEffect(() => {
    loadPermissionMatrix();
  }, []);

  /**
   * Cargar matriz de permisos completa
   */
  const loadPermissionMatrix = async () => {
    setLoading(true);
    setError(null);

    try {
      // Cargar roles
      const rolesResponse = await roleManagementApi.getRoles({ limit: 100 });
      if (!rolesResponse.success) {
        setError(rolesResponse.message || 'Failed to load roles');
        setData({
          roles: [],
          doctypes: [],
          permissions: new Map()
        });
        return;
      }

      // Mock de doctypes - en producción vendría de la API
      const doctypes = [
        'User', 'Role', 'User Permission', 'DocPerm', 'Activity Log',
        'Item', 'Sales Order', 'Purchase Order', 'Customer', 'Supplier',
        'File', 'ToDo', 'Note', 'Page', 'Report', 'Module Def'
      ];

      // Cargar permisos para cada rol con timeout y manejo de errores
      const permissionsMap = new Map<string, Map<string, DocPerm>>();
      
      for (const role of rolesResponse.data || []) {
        const rolePermissions = new Map<string, DocPerm>();
        
        try {
          // Agregar timeout para evitar que la petición se quede colgada
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Timeout')), 5000)
          );
          
          const permsPromise = roleManagementApi.getRolePermissions(role.name);
          const permsResponse = await Promise.race([permsPromise, timeoutPromise]) as ApiResponse<DocPerm[]>;
          
          if (permsResponse.success && permsResponse.data) {
            for (const perm of permsResponse.data) {
              rolePermissions.set(perm.parent, perm);
            }
          } else {
            // Si no hay permisos, crear permisos por defecto (todos en false)
            for (const doctype of doctypes) {
              const defaultPerm: DocPerm = {
                parent: doctype,
                role: role.name,
                permlevel: 0,
                read: false,
                write: false,
                create: false,
                delete: false,
                submit: false,
                cancel: false,
                amend: false,
                print: false,
                email: false,
                report: false,
                import: false,
                export: false,
                share: false,
                set_user_permissions: false,
                if_owner: false
              };
              rolePermissions.set(doctype, defaultPerm);
            }
          }
        } catch (error) {
          console.error(`Error loading permissions for role ${role.name}:`, error);
          // Crear permisos por defecto si hay error
          for (const doctype of doctypes) {
            const defaultPerm: DocPerm = {
              parent: doctype,
              role: role.name,
              permlevel: 0,
              read: role.name === 'Administrator', // Admin tiene read por defecto
              write: false,
              create: false,
              delete: false,
              submit: false,
              cancel: false,
              amend: false,
              print: role.name === 'Administrator',
              email: false,
              report: role.name === 'Administrator',
              import: false,
              export: false,
              share: false,
              set_user_permissions: false,
              if_owner: false
            };
            rolePermissions.set(doctype, defaultPerm);
          }
        }
        
        permissionsMap.set(role.name, rolePermissions);
      }

      setData({
        roles: rolesResponse.data || [],
        doctypes,
        permissions: permissionsMap
      });
    } catch (err) {
      console.error('Error loading permission matrix:', err);
      setError('Failed to load permission matrix. Using fallback data.');
      
      // Fallback: usar datos mock si hay error
      const mockRoles = [
        { 
          name: 'Administrator', 
          disabled: false, 
          desk_access: true, 
          is_custom: false,
          permissions: [],
          blocked_modules: [],
          creation: '2026-01-01',
          modified: '2026-01-01'
        },
        { 
          name: 'System Manager', 
          disabled: false, 
          desk_access: true, 
          is_custom: false,
          permissions: [],
          blocked_modules: [],
          creation: '2026-01-01',
          modified: '2026-01-01'
        },
        { 
          name: 'Academics User', 
          disabled: false, 
          desk_access: true, 
          is_custom: false,
          permissions: [],
          blocked_modules: [],
          creation: '2026-01-01',
          modified: '2026-01-01'
        }
      ];
      
      const mockDoctypes = ['User', 'Role', 'Item', 'Sales Order'];
      const mockPermissions = new Map<string, Map<string, DocPerm>>();
      
      for (const role of mockRoles) {
        const rolePerms = new Map<string, DocPerm>();
        for (const doctype of mockDoctypes) {
          rolePerms.set(doctype, {
            parent: doctype,
            role: role.name,
            permlevel: 0,
            read: role.name === 'Administrator',
            write: role.name === 'Administrator',
            create: role.name === 'Administrator',
            delete: role.name === 'Administrator',
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: false,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false
          });
        }
        mockPermissions.set(role.name, rolePerms);
      }
      
      setData({
        roles: mockRoles,
        doctypes: mockDoctypes,
        permissions: mockPermissions
      });
    } finally {
      setLoading(false);
    }
  };

  /**
   * Toggle permiso específico
   */
  const togglePermission = (role: string, doctype: string, permission: keyof DocPerm) => {
    if (!editingMode) return;

    const currentPermissions = data.permissions.get(role);
    const currentDocPerm = currentPermissions?.get(doctype);
    
    let updatedValue: boolean;
    if (currentDocPerm) {
      updatedValue = !currentDocPerm[permission];
    } else {
      // Si no existe el permiso, crear uno nuevo con el valor opuesto
      updatedValue = true;
    }

    // Actualizar cambios pendientes
    const pendingRoleChanges = pendingChanges.get(role) || new Map<string, Partial<DocPerm>>();
    const pendingDocPerm = pendingRoleChanges.get(doctype) || {};
    
    (pendingDocPerm as any)[permission] = updatedValue;
    pendingRoleChanges.set(doctype, pendingDocPerm);
    pendingChanges.set(role, pendingRoleChanges);

    setPendingChanges(new Map(pendingChanges));
  };

  /**
   * Obtener valor de permiso
   */
  const getPermissionValue = (role: string, doctype: string, permission: keyof DocPerm): boolean => {
    // Primero verificar cambios pendientes
    const pendingRoleChanges = pendingChanges.get(role);
    if (pendingRoleChanges) {
      const pendingDocPerm = pendingRoleChanges.get(doctype);
      if (pendingDocPerm && pendingDocPerm[permission] !== undefined) {
        return pendingDocPerm[permission] as boolean;
      }
    }

    // Si no hay cambios pendientes, usar datos actuales
    const rolePermissions = data.permissions.get(role);
    const docPerm = rolePermissions?.get(doctype);
    
    return Boolean(docPerm ? docPerm[permission] || false : false);
  };

  /**
   * Aplicar cambios pendientes
   */
  const applyChanges = async () => {
    setLoading(true);
    setError(null);

    try {
      for (const [roleName, roleChanges] of pendingChanges.entries()) {
        // Construir array de permisos actualizados
        const updatedPermissions: DocPerm[] = [];
        
        for (const [doctype, pendingDocPerm] of roleChanges.entries()) {
          const currentPermissions = data.permissions.get(roleName);
          const currentDocPerm = currentPermissions?.get(doctype);
          
          // Combinar permisos existentes con cambios
          const updatedDocPerm: DocPerm = {
            parent: doctype,
            role: roleName,
            permlevel: 0,
            read: false,
            write: false,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: false,
            email: false,
            report: false,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false,
            ...currentDocPerm,
            ...pendingDocPerm
          };
          
          updatedPermissions.push(updatedDocPerm);
        }

        // Actualizar permisos del rol
        const response = await roleManagementApi.updateRolePermissions(roleName, updatedPermissions);
        
        if (!response.success) {
          throw new Error(`Failed to update permissions for role ${roleName}`);
        }

        // Notificar callback
        for (const [doctype, pendingDocPerm] of roleChanges.entries()) {
          onPermissionUpdate?.(roleName, doctype, pendingDocPerm);
        }
      }

      // Limpiar cambios pendientes y recargar datos
      setPendingChanges(new Map());
      setEditingMode(false);
      await loadPermissionMatrix();
      
      toast.success('Permissions updated successfully');
    } catch (err) {
      setError('Failed to apply permission changes');
      console.error('Error applying changes:', err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Cancelar cambios pendientes
   */
  const cancelChanges = () => {
    setPendingChanges(new Map());
    setEditingMode(false);
  };

  /**
   * Aplicar plantilla de permisos
   */
  const applyTemplate = async (role: string, template: 'read_only' | 'full_access' | 'no_access') => {
    setLoading(true);
    setError(null);

    try {
      const currentPermissions = data.permissions.get(role);
      const updatedPermissions: DocPerm[] = [];

      for (const doctype of data.doctypes) {
        const currentDocPerm = currentPermissions?.get(doctype);
        
        let newDocPerm: DocPerm = {
          parent: doctype,
          role: role,
          permlevel: 0,
          read: false,
          write: false,
          create: false,
          delete: false,
          submit: false,
          cancel: false,
          amend: false,
          print: false,
          email: false,
          report: false,
          import: false,
          export: false,
          share: false,
          set_user_permissions: false,
          if_owner: false
        };

        switch (template) {
          case 'read_only':
            newDocPerm = {
              ...newDocPerm,
              read: true,
              print: true,
              report: true
            };
            break;
          case 'full_access':
            newDocPerm = {
              ...newDocPerm,
              read: true,
              write: true,
              create: true,
              delete: true,
              submit: true,
              cancel: true,
              amend: true,
              print: true,
              email: true,
              report: true,
              import: true,
              export: true,
              share: true,
              set_user_permissions: true
            };
            break;
          case 'no_access':
            // Todos los permisos en false (ya está configurado)
            break;
        }

        updatedPermissions.push(newDocPerm);
      }

      const response = await roleManagementApi.updateRolePermissions(role, updatedPermissions);
      
      if (!response.success) {
        throw new Error(`Failed to apply template for role ${role}`);
      }

      await loadPermissionMatrix();
      toast.success(`Applied ${template.replace('_', ' ')} template`);
    } catch (err) {
      setError('Failed to apply template');
      console.error('Error applying template:', err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Obtener color de celda según estado
   */
  const getCellVariant = (role: string, doctype: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
    const hasChanges = pendingChanges.get(role)?.has(doctype);
    if (hasChanges) return 'outline';
    
    const hasPermissions = data.permissions.get(role)?.has(doctype);
    return hasPermissions ? 'default' : 'secondary';
  };

  /**
   * Obtener resumen de permisos para un rol
   */
  const getPermissionSummary = (role: string): string => {
    const rolePermissions = data.permissions.get(role);
    if (!rolePermissions) return 'No permissions';
    
    const totalDoctypes = data.doctypes.length;
    const configuredDoctypes = rolePermissions.size;
    const readPermissions = Array.from(rolePermissions.values()).filter(p => p.read).length;
    
    return `${configuredDoctypes}/${totalDoctypes} configured, ${readPermissions} with read access`;
  };

  return (
    <TooltipProvider>
      <Card className={`permission-matrix ${className}`}>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle>Permission Matrix</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                View and edit permissions by role and doctype
              </p>
            </div>
            
            <div className="flex gap-2">
              {editingMode && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={cancelChanges}
                    disabled={loading}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={applyChanges}
                    disabled={loading || pendingChanges.size === 0}
                  >
                    {loading && <LoadingSpinner size="sm" className="mr-2" />}
                    Apply Changes
                  </Button>
                </>
              )}
              
              <Button
                variant={editingMode ? 'destructive' : 'default'}
                size="sm"
                onClick={() => setEditingMode(!editingMode)}
                disabled={loading}
              >
                {editingMode ? 'Exit Edit Mode' : 'Edit Mode'}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {/* Error Alert */}
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Loading State */}
          {loading && (
            <div className="flex justify-center py-8">
              <LoadingSpinner size="lg" />
            </div>
          )}

          {/* Permission Matrix */}
          {!loading && (
            <div className="space-y-4">
              {/* Controls */}
              <div className="flex gap-4 items-center">
                <div className="flex-1">
                  <Select
                    value={selectedRole || ALL_OPTION}
                    onValueChange={(value) => setSelectedRole(value === ALL_OPTION ? '' : value)}
                  >
                    <SelectTrigger className="w-full max-w-xs">
                      <SelectValue placeholder="Filter by role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_OPTION}>All Roles</SelectItem>
                      {data.roles.map((role) => (
                        <SelectItem key={role.name} value={role.name}>
                          {role.name}
                          <Badge variant="outline" className="ml-2 text-xs">
                            {role.disabled ? 'Disabled' : 'Enabled'}
                          </Badge>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex-1">
                  <Select
                    value={selectedDoctype || ALL_OPTION}
                    onValueChange={(value) => setSelectedDoctype(value === ALL_OPTION ? '' : value)}
                  >
                    <SelectTrigger className="w-full max-w-xs">
                      <SelectValue placeholder="Filter by doctype" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_OPTION}>All Doctypes</SelectItem>
                      {data.doctypes.map((doctype) => (
                        <SelectItem key={doctype} value={doctype}>
                          {doctype}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {editingMode && (
                  <div className="flex gap-2">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm">
                          Apply Template
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Apply Permission Template</DialogTitle>
                          <DialogDescription>
                            Select a role and template to apply permissions
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="template-role">Role</Label>
                            <Select value={selectedRole} onValueChange={setSelectedRole}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select role" />
                              </SelectTrigger>
                              <SelectContent>
                                {data.roles.map((role) => (
                                  <SelectItem key={role.name} value={role.name}>
                                    {role.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const select = document.querySelector('#template-role select') as HTMLSelectElement;
                                if (select?.value) {
                                  applyTemplate(select.value, 'no_access');
                                }
                              }}
                            >
                              No Access
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const select = document.querySelector('#template-role select') as HTMLSelectElement;
                                if (select?.value) {
                                  applyTemplate(select.value, 'read_only');
                                }
                              }}
                            >
                              Read Only
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const select = document.querySelector('#template-role select') as HTMLSelectElement;
                                if (select?.value) {
                                  applyTemplate(select.value, 'full_access');
                                }
                              }}
                            >
                              Full Access
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                )}
              </div>

              {/* Matrix Table */}
              <div className="border rounded-lg overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-32">Role / Doctype</TableHead>
                      {data.doctypes
                        .filter(dt => !selectedDoctype || dt === selectedDoctype)
                        .map((doctype) => (
                          <TableHead key={doctype} className="min-w-24">
                            <div className="text-xs">
                              {doctype}
                            </div>
                          </TableHead>
                        ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.roles
                      .filter(role => !selectedRole || role.name === selectedRole)
                      .map((role) => (
                        <TableRow key={role.name}>
                          <TableCell className="font-medium">
                            <div className="space-y-1">
                              <div>{role.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {getPermissionSummary(role.name)}
                              </div>
                              {editingMode && pendingChanges.get(role.name)?.size && (
                                <Badge variant="outline" className="text-xs">
                                  {pendingChanges.get(role.name)!.size} changes
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          
                          {data.doctypes
                            .filter(dt => !selectedDoctype || dt === selectedDoctype)
                            .map((doctype) => (
                              <TableCell 
                                key={doctype}
                                className={`p-1 ${getCellVariant(role.name, doctype)}`}
                              >
                                <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-5 sm:gap-1">
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex justify-center">
                                        <Checkbox
                                          checked={getPermissionValue(role.name, doctype, 'read')}
                                          onCheckedChange={() => togglePermission(role.name, doctype, 'read')}
                                          disabled={!editingMode}
                                          className="scale-75"
                                        />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Read</p>
                                    </TooltipContent>
                                  </Tooltip>

                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex justify-center">
                                        <Checkbox
                                          checked={getPermissionValue(role.name, doctype, 'write')}
                                          onCheckedChange={() => togglePermission(role.name, doctype, 'write')}
                                          disabled={!editingMode}
                                          className="scale-75"
                                        />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Write</p>
                                    </TooltipContent>
                                  </Tooltip>

                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex justify-center">
                                        <Checkbox
                                          checked={getPermissionValue(role.name, doctype, 'create')}
                                          onCheckedChange={() => togglePermission(role.name, doctype, 'create')}
                                          disabled={!editingMode}
                                          className="scale-75"
                                        />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Create</p>
                                    </TooltipContent>
                                  </Tooltip>

                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex justify-center">
                                        <Checkbox
                                          checked={getPermissionValue(role.name, doctype, 'delete')}
                                          onCheckedChange={() => togglePermission(role.name, doctype, 'delete')}
                                          disabled={!editingMode}
                                          className="scale-75"
                                        />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Delete</p>
                                    </TooltipContent>
                                  </Tooltip>

                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex justify-center">
                                        <Checkbox
                                          checked={getPermissionValue(role.name, doctype, 'submit')}
                                          onCheckedChange={() => togglePermission(role.name, doctype, 'submit')}
                                          disabled={!editingMode}
                                          className="scale-75"
                                        />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Submit</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </div>
                              </TableCell>
                            ))}
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>

              {/* Legend */}
              <div className="flex gap-4 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Checkbox checked disabled className="scale-75" />
                  <span>Read</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox checked disabled className="scale-75" />
                  <span>Write</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox checked disabled className="scale-75" />
                  <span>Create</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox checked disabled className="scale-75" />
                  <span>Delete</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox checked disabled className="scale-75" />
                  <span>Submit</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
};

export default PermissionMatrix;
