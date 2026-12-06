import React, { useState, useEffect } from 'react';
import { User, Role } from '@/types/user.types';
import { UserList } from '@/features/users/components/UserList';
import { UserForm } from '@/features/users/components/UserForm';
import { SimplePermissionMatrix } from '@/features/users/components/SimplePermissionMatrix';
import { ActivityLogs } from '@/features/users/components/ActivityLogs';
import { AccessLogs } from '@/features/users/components/AccessLogs';
import { DocumentShares } from '@/features/users/components/DocumentShares';
import { Heading } from '@/components/ui/heading';
import { Separator } from '@/components/ui/separator';
import PageContainer from '@/components/layout/page-container';
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger,
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Badge
} from '@/components/ui';
import { toast } from 'sonner';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { userManagementApi } from '@/services/api/user-management.api';

/**
 * UserManagementPage Component - Sprint 1 T1.14
 * Frontend Specialist Implementation
 * 
 * Página principal de administración de usuarios
 * Integración de todos los componentes del módulo
 * UI responsiva y accesible
 */
export const UserManagementPage: React.FC = () => {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  
  console.log('=== UserManagementPage RENDERED ===');
  console.log('Tab param from URL:', tabParam);
  
  // Estado de la página
  const [activeTab, setActiveTab] = useState<string>('users');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  
  // Estado de diálogos
  const [userFormOpen, setUserFormOpen] = useState<boolean>(false);
  const [userFormMode, setUserFormMode] = useState<'create' | 'edit'>('create');
  
  // Estado de carga
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  // Efecto para manejar el parámetro tab de la URL
  useEffect(() => {
    if (tabParam && ['users', 'permissions', 'audit'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Efecto para depuración del estado de pestañas
  useEffect(() => {
    console.log('Active tab changed to:', activeTab);
    console.log('Tab param from URL:', tabParam);
  }, [activeTab, tabParam]);

  /**
   * Manejar selección de usuario
   */
  const handleUserSelect = (user: User) => {
    setSelectedUser(user);
    // Abrir formulario de edición
    setUserFormMode('edit');
    setUserFormOpen(true);
  };

  /**
   * Manejar edición de usuario
   */
  const handleUserEdit = (user: User) => {
    setSelectedUser(user);
    setUserFormMode('edit');
    setUserFormOpen(true);
  };

  /**
   * Manejar eliminación de usuario
   */
  const handleUserDelete = async (user: User) => {
    setLoading(true);
    
    try {
      await userManagementApi.deleteUser(user.email);
      toast.success(`Usuario ${user.email} eliminado correctamente`);
      setRefreshKey(k => k + 1);
    } catch (error: any) {
      toast.error(error?.message || 'Error al eliminar usuario');
      console.error('Error deleting user:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Manejar creación de usuario
   */
  const handleUserCreate = () => {
    setSelectedUser(null);
    setUserFormMode('create');
    setUserFormOpen(true);
  };

  /**
   * Manejar envío de formulario de usuario
   */
  const handleUserFormSubmit = (user: User) => {
    setUserFormOpen(false);
    setSelectedUser(null);
    setRefreshKey(k => k + 1);
  };

  /**
   * Manejar cancelación de formulario de usuario
   */
  const handleUserFormCancel = () => {
    setUserFormOpen(false);
    setSelectedUser(null);
  };

  /**
   * Manejar actualización de permisos
   */
  const handlePermissionUpdate = (role: string, doctype: string, permissions: any) => {
    console.log('Permission updated:', role, doctype, permissions);
    toast.success(`Permissions updated for ${role} on ${doctype}`);
  };

  return (
    <PageContainer scrollable>
      <div className="flex items-start justify-between mb-4">
        <Heading
          title="Gestión de Usuarios"
          description="Gestiona usuarios, roles, permisos y control de acceso del sistema"
        />
        <Dialog open={userFormOpen} onOpenChange={setUserFormOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleUserCreate} data-testid="create-user-button" className="bg-green-600 hover:bg-green-700">
              Crear Usuario
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {userFormMode === 'create' ? 'Crear Nuevo Usuario' : 'Editar Usuario'}
              </DialogTitle>
              <DialogDescription>
                {userFormMode === 'create'
                  ? 'Completa la información para crear un nuevo usuario.'
                  : 'Modifica la información del usuario seleccionado.'
                }
              </DialogDescription>
            </DialogHeader>
            <UserForm
              user={selectedUser}
              onSubmit={handleUserFormSubmit}
              onCancel={handleUserFormCancel}
              loading={loading}
              mode={userFormMode}
            />
          </DialogContent>
        </Dialog>
      </div>
      <Separator className="mb-6" />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="users">Usuarios</TabsTrigger>
          <TabsTrigger value="permissions">Permisos</TabsTrigger>
          <TabsTrigger value="audit">Auditoría</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-4">
          <UserList
            key={refreshKey}
            onUserSelect={handleUserSelect}
            onUserEdit={handleUserEdit}
            onUserDelete={handleUserDelete}
            showActions={true}
          />
        </TabsContent>

        <TabsContent value="permissions" className="space-y-4">
          <SimplePermissionMatrix
            onPermissionUpdate={handlePermissionUpdate}
          />
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2">
            <ActivityLogs />
            <AccessLogs />
          </div>
          <DocumentShares />
        </TabsContent>
      </Tabs>

      {/* Status Bar */}
      <div className="mt-8 flex justify-between items-center text-xs text-muted-foreground border-t pt-4">
        <div className="flex gap-4">
          <Badge variant="outline" className="border-green-200 text-green-700">Sprint 1</Badge>
          <Badge variant="secondary" className="bg-amber-50 text-amber-700 hover:bg-amber-100">Phase 1: Fundamentals</Badge>
        </div>
        
        <div className="flex gap-4 items-center">
          <span>Users & Permissions Module</span>
          <span className="h-1 w-1 rounded-full bg-muted-foreground"></span>
          <span>ERP Frutos Secos 2026</span>
        </div>
      </div>
    </PageContainer>
  );
};

export default UserManagementPage;
