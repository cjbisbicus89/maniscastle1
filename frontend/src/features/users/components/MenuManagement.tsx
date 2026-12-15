import React, { useState, useEffect } from 'react';
import { 
  ModuleDef,
  MenuPage,
  MenuReport,
  EffectiveMenuForUser,
  User,
  Role
} from '@/types/user.types';
import { useMenuManagementStore } from '@/features/users/store/menu-management.store';
import { useUserManagementStore } from '@/features/users/store/user-management.store';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  Button,
  Switch,
  Badge,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Input,
  Label,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  LoadingSpinner,
  ScrollArea,
  Separator,
  // TreeView,
  // TreeItem
} from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * MenuManagement Component - Sección 6 CRÍTICA
 * 
 * Implementación unificada de las 4 sub-pantallas:
 * 6.1 Configuración de Módulos por Usuario (Grid con toggles ON/OFF)
 * 6.2 Control de Acceso a Páginas del Sistema (Tabla con roles por página)
 * 6.3 Control de Acceso a Reportes (Tabla con roles por reporte)
 * 6.4 Vista de Menú Efectivo por Usuario (Árbol de navegación simulado)
 */
interface MenuManagementProps {
  className?: string;
}

export const MenuManagement: React.FC<MenuManagementProps> = ({ className }) => {
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('modules');

  // Stores
  const {
    modules,
    pages,
    reports,
    selectedUserBlockedModules,
    loading,
    error,
    fetchModules,
    fetchPages,
    fetchReports,
    loadUserModuleAccess,
    setUserModules,
    getEffectiveMenu,
    blockModuleForUser,
    unblockModuleForUser,
    addRoleToPage,
    removeRoleFromPage,
    addRoleToReport,
    removeRoleFromReport,
    effectiveMenu,
    clearError
  } = useMenuManagementStore();

  const { users, roles, fetchUsers, fetchRoles } = useUserManagementStore();

  const [modulesList, setModulesList] = useState<ModuleDef[]>([]);

  // Cargar datos iniciales
  useEffect(() => {
    const loadInitialData = async () => {
      await Promise.all([
        fetchModules(),
        fetchPages(),
        fetchReports(),
        fetchUsers(),
        fetchRoles()
      ]);
    };
    loadInitialData();
  }, [fetchModules, fetchPages, fetchReports, fetchUsers, fetchRoles]);

  // Sincronizar modulesList cuando modules cambie en el store
  useEffect(() => {
    setModulesList(modules);
  }, [modules]);

  // Cargar configuración cuando se selecciona un usuario
  useEffect(() => {
    if (selectedUser) {
      loadUserModuleAccess(selectedUser);
      loadEffectiveMenuData();
    }
  }, [selectedUser]);

  const loadEffectiveMenuData = async () => {
    if (selectedUser) {
      try {
        await getEffectiveMenu(selectedUser);
      } catch (error) {
        console.error('Error loading effective menu:', error);
      }
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setModulesList((items) => {
        const oldIndex = items.findIndex((i) => i.name === active.id);
        const newIndex = items.findIndex((i) => i.name === over.id);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        
        // Aquí se llamaría a la API para persistir el orden
        console.log('Nuevo orden de módulos:', newOrder.map(m => m.name));
        toast.info('Orden de módulos actualizado localmente');
        
        return newOrder;
      });
    }
  };
  const handleModuleToggle = async (moduleName: string, isChecked: boolean) => {
    if (!selectedUser) return;

    try {
      if (isChecked) {
        await unblockModuleForUser(selectedUser, moduleName);
      } else {
        await blockModuleForUser(selectedUser, moduleName);
      }
    } catch (error) {
      console.error('Error toggling module:', error);
    }
  };

  const handleRoleAddToPage = async (pageName: string, role: string) => {
    try {
      await addRoleToPage(pageName, role);
    } catch (error) {
      console.error('Error adding role to page:', error);
    }
  };

  const handleRoleRemoveFromPage = async (pageName: string, role: string) => {
    try {
      await removeRoleFromPage(pageName, role);
    } catch (error) {
      console.error('Error removing role from page:', error);
    }
  };

  const handleRoleAddToReport = async (reportName: string, role: string) => {
    try {
      await addRoleToReport(reportName, role);
    } catch (error) {
      console.error('Error adding role to report:', error);
    }
  };

  const handleRoleRemoveFromReport = async (reportName: string, role: string) => {
    try {
      await removeRoleFromReport(reportName, role);
    } catch (error) {
      console.error('Error removing role from report:', error);
    }
  };

  if (error) {
    return (
      <Card className={className}>
        <CardContent className="pt-6">
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <Button onClick={clearError} className="mt-4">
            Reintentar
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Gestión de Menú y Permisos
          <div className="flex items-center gap-4">
            <Label htmlFor="user-select">Usuario:</Label>
            <Select value={selectedUser} onValueChange={setSelectedUser}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Seleccionar usuario..." />
              </SelectTrigger>
              <SelectContent>
                {users.map((user: User) => (
                  <SelectItem key={user.email} value={user.email}>
                    {user.full_name || user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!selectedUser ? (
          <div className="text-center py-8 text-muted-foreground">
            Por favor selecciona un usuario para gestionar su menú y permisos
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="modules">6.1 Módulos</TabsTrigger>
              <TabsTrigger value="pages">6.2 Páginas</TabsTrigger>
              <TabsTrigger value="reports">6.3 Reportes</TabsTrigger>
              <TabsTrigger value="preview">6.4 Vista Previa</TabsTrigger>
            </TabsList>

            {/* 6.1 Configuración de Módulos por Usuario */}
            <TabsContent value="modules" className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">Configuración de Módulos por Usuario</h3>
                  <p className="text-sm text-muted-foreground italic">
                    Arrastra los módulos para reordenar el menú de navegación
                  </p>
                </div>
                <Badge variant="outline">
                  {selectedUserBlockedModules.length} de {modulesList.length} bloqueados
                </Badge>
              </div>
              
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={modulesList.map(m => m.name)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {modulesList.map((module: ModuleDef) => (
                      <SortableModuleCard
                        key={module.name}
                        module={module}
                        isBlocked={selectedUserBlockedModules.includes(module.name)}
                        onToggle={(checked) => handleModuleToggle(module.name, checked)}
                        loading={loading}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              <div className="flex justify-end">
                <Button
                  onClick={() => setUserModules(selectedUser, selectedUserBlockedModules)}
                  disabled={loading}
                >
                  {loading ? <LoadingSpinner className="mr-2" /> : null}
                  Guardar Configuración
                </Button>
              </div>
            </TabsContent>

            {/* 6.2 Control de Acceso a Páginas del Sistema */}
            <TabsContent value="pages" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Control de Acceso a Páginas del Sistema</h3>
                <Badge variant="outline">{pages.length} páginas configuradas</Badge>
              </div>

              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Página</TableHead>
                      <TableHead>Módulo</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Roles con Acceso</TableHead>
                      <TableHead>Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pages.map((page: MenuPage) => (
                      <PageRoleRow
                        key={page.name}
                        page={page}
                        availableRoles={roles}
                        onRoleAdd={handleRoleAddToPage}
                        onRoleRemove={handleRoleRemoveFromPage}
                        loading={loading}
                      />
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </TabsContent>

            {/* 6.3 Control de Acceso a Reportes */}
            <TabsContent value="reports" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Control de Acceso a Reportes</h3>
                <Badge variant="outline">{reports.length} reportes configurados</Badge>
              </div>

              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reporte</TableHead>
                      <TableHead>Módulo</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Roles con Acceso</TableHead>
                      <TableHead>Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reports.map((report: MenuReport) => (
                      <ReportRoleRow
                        key={report.name}
                        report={report}
                        availableRoles={roles}
                        onRoleAdd={handleRoleAddToReport}
                        onRoleRemove={handleRoleRemoveFromReport}
                        loading={loading}
                      />
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </TabsContent>

            {/* 6.4 Vista de Menú Efectivo por Usuario */}
            <TabsContent value="preview" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Vista de Menú Efectivo por Usuario</h3>
                <Button onClick={loadEffectiveMenuData} disabled={loading} variant="outline">
                  {loading ? <LoadingSpinner className="mr-2" /> : null}
                  Actualizar Vista
                </Button>
              </div>

              {effectiveMenu && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Módulos Accesibles</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {effectiveMenu.modules.map((module: any) => {
                          const name = typeof module === 'string' ? module : (module.module_name || module.name);
                          return (
                            <Badge key={name} variant="secondary" className="mr-2">
                              {name}
                            </Badge>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Páginas Accesibles</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {effectiveMenu.pages.map((page: MenuPage) => (
                          <div key={page.name} className="flex items-center justify-between p-2 border rounded">
                            <span className="text-sm font-medium">{page.title}</span>
                            <Badge variant="outline">{page.module}</Badge>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Reportes Accesibles</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {effectiveMenu.reports.map((report: MenuReport) => (
                          <div key={report.name} className="flex items-center justify-between p-2 border rounded">
                            <span className="text-sm font-medium">{report.report_name}</span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{report.module}</Badge>
                              {report.disabled && <Badge variant="destructive">Deshabilitado</Badge>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              <Separator />

              <div>
                <h4 className="text-md font-semibold mb-4">Árbol de Navegación Simulado</h4>
                <EffectiveMenuTree menu={effectiveMenu} />
              </div>
            </TabsContent>
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
};

// Componente auxiliar para módulos con Drag-Drop
const SortableModuleCard: React.FC<{
  module: ModuleDef;
  isBlocked: boolean;
  onToggle: (checked: boolean) => void;
  loading: boolean;
}> = ({ module, isBlocked, onToggle, loading }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: module.name });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 0,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Card 
      ref={setNodeRef} 
      style={style} 
      className={cn(
        "p-4 transition-all duration-200",
        isDragging && "ring-2 ring-primary shadow-lg scale-[1.02]"
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div 
            {...attributes} 
            {...listeners} 
            className="cursor-grab active:cursor-grabbing p-1 hover:bg-muted rounded"
            title="Arrastrar para reordenar"
          >
            <svg width="12" height="20" viewBox="0 0 12 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M4 4H4.01M4 10H4.01M4 16H4.01M8 4H8.01M8 10H8.01M8 16H8.01" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="space-y-1">
            <Label className="font-medium">{module.module_name}</Label>
            <p className="text-sm text-muted-foreground">
              {module.app_name} • {module.custom ? 'Custom' : 'Estándar'}
            </p>
          </div>
        </div>
        <Switch
          checked={!isBlocked}
          onCheckedChange={onToggle}
          disabled={loading}
        />
      </div>
    </Card>
  );
};
const PageRoleRow: React.FC<{
  page: MenuPage;
  availableRoles: Role[];
  onRoleAdd: (pageName: string, role: string) => void;
  onRoleRemove: (pageName: string, role: string) => void;
  loading: boolean;
}> = ({ page, availableRoles, onRoleAdd, onRoleRemove, loading }) => {
  const [newRole, setNewRole] = useState<string>('');

  const handleAddRole = () => {
    if (newRole.trim()) {
      onRoleAdd(page.name, newRole.trim());
      setNewRole('');
    }
  };

  return (
    <TableRow>
      <TableCell>
        <div>
          <div className="font-medium">{page.title}</div>
          <div className="text-sm text-muted-foreground">{page.name}</div>
        </div>
      </TableCell>
      <TableCell>{page.module}</TableCell>
      <TableCell>
        <Badge variant={page.standard === 'Yes' ? 'default' : 'secondary'}>
          {page.standard}
        </Badge>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {page.roles.map((role, index) => (
            <Badge key={index} variant="outline" className="text-xs">
              {role.role}
              <button
                onClick={() => onRoleRemove(page.name, role.role)}
                className="ml-1 text-xs hover:text-destructive"
                disabled={loading}
              >
                ×
              </button>
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Select value={newRole} onValueChange={setNewRole} disabled={loading}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Seleccionar rol..." />
            </SelectTrigger>
            <SelectContent>
              {availableRoles.map((role) => (
                <SelectItem key={role.name} value={role.name}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleAddRole} disabled={loading || !newRole} size="sm">
            Agregar
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
};

// Componente auxiliar para filas de reportes
const ReportRoleRow: React.FC<{
  report: MenuReport;
  availableRoles: Role[];
  onRoleAdd: (reportName: string, role: string) => void;
  onRoleRemove: (reportName: string, role: string) => void;
  loading: boolean;
}> = ({ report, availableRoles, onRoleAdd, onRoleRemove, loading }) => {
  const [newRole, setNewRole] = useState<string>('');

  const handleAddRole = () => {
    if (newRole.trim()) {
      onRoleAdd(report.name, newRole.trim());
      setNewRole('');
    }
  };

  return (
    <TableRow>
      <TableCell>
        <div>
          <div className="font-medium">{report.report_name}</div>
          <div className="text-sm text-muted-foreground">{report.name}</div>
        </div>
      </TableCell>
      <TableCell>{report.module}</TableCell>
      <TableCell>
        <Badge variant={report.report_type === 'Report Builder' ? 'default' : 'secondary'}>
          {report.report_type}
        </Badge>
      </TableCell>
      <TableCell>
        <Badge variant={report.disabled ? 'destructive' : 'default'}>
          {report.disabled ? 'Deshabilitado' : 'Activo'}
        </Badge>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {report.roles.map((role, index) => (
            <Badge key={index} variant="outline" className="text-xs">
              {role.role}
              <button
                onClick={() => onRoleRemove(report.name, role.role)}
                className="ml-1 text-xs hover:text-destructive"
                disabled={loading}
              >
                ×
              </button>
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Select value={newRole} onValueChange={setNewRole} disabled={loading}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Seleccionar rol..." />
            </SelectTrigger>
            <SelectContent>
              {availableRoles.map((role) => (
                <SelectItem key={role.name} value={role.name}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleAddRole} disabled={loading || !newRole} size="sm">
            Agregar
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
};

// Componente auxiliar para árbol de navegación
const EffectiveMenuTree: React.FC<{ menu: EffectiveMenuForUser | null }> = ({ menu }) => {
  if (!menu) return <div className="text-muted-foreground">Selecciona un usuario para ver el menú</div>;

  return (
    <div className="border rounded-lg p-4 bg-muted/50">
      <div className="space-y-2">
        <div className="font-semibold text-lg">ERP Frutos Secos</div>
        
        {/* Módulos */}
        <div className="ml-4">
          <div className="font-medium text-blue-600">Módulos</div>
          <div className="ml-4 space-y-1">
            {menu.modules.map((module: any) => {
              const name = typeof module === 'string' ? module : (module.module_name || module.name);
              return (
                <div key={name} className="text-sm text-muted-foreground">
                  📁 {name}
                </div>
              );
            })}
          </div>
        </div>
        
        {/* Páginas */}
        <div className="ml-4">
          <div className="font-medium text-green-600">Páginas del Sistema</div>
          <div className="ml-4 space-y-1">
            {menu.pages.map((page: MenuPage) => (
              <div key={page.name} className="text-sm text-muted-foreground">
                📄 {page.title} ({page.module})
              </div>
            ))}
          </div>
        </div>
        
        {/* Reportes */}
        <div className="ml-4">
          <div className="font-medium text-purple-600">Reportes</div>
          <div className="ml-4 space-y-1">
            {menu.reports.map((report: MenuReport) => (
              <div key={report.name} className="text-sm text-muted-foreground">
                📊 {report.report_name} ({report.module})
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MenuManagement;
