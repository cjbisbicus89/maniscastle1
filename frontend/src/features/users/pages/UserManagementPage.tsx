'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { User } from '@/types/user.types';
import { UserList } from '@/features/users/components/UserList';
import { UserForm } from '@/features/users/components/UserForm';
import { DynamicRbacMenuManager } from '@/features/users/components/DynamicRbacMenuManager';
import { AuditManagementPanel } from '@/features/users/components/AuditManagementPanel';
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
  Badge,
} from '@/components/ui';
import { toast } from 'sonner';
import { useSearchParams, useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { userManagementApi } from '@/services/api/user-management.api';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { BRANDING } from '@/config/branding.config';

const VALID_TABS = ['users', 'dynamic-menu', 'audit'] as const;

export const UserManagementPage: React.FC = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get('tab');
  const viewParam = searchParams.get('view');
  const { menu, isAdmin } = useDynamicMenu();

  // Detectar permisos granulares para mostrar solo las pestañas autorizadas al rol activo
  const allowedTabs = useMemo(() => {
    if (isAdmin || menu.length === 0) {
      return { users: true, dynamicMenu: true, audit: true };
    }
    const adminRoot = menu.find((n) => n.code === 'administracion');
    const subCodes = new Set((adminRoot?.items || []).map((i) => i.code));
    return {
      users: subCodes.has('administracion.usuarios'),
      dynamicMenu: subCodes.has('administracion.menu'),
      audit:
        subCodes.has('administracion.auditoria') ||
        subCodes.has('administracion.control_dual'),
    };
  }, [menu, isAdmin]);

  // Inicializar directamente con tabParam para evitar montar UserList cuando se entra a ?tab=audit
  const [activeTab, setActiveTab] = useState<string>(() =>
    tabParam && (VALID_TABS as readonly string[]).includes(tabParam) ? tabParam : 'users',
  );
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const [userFormOpen, setUserFormOpen] = useState<boolean>(false);
  const [userFormMode, setUserFormMode] = useState<'create' | 'edit'>('create');

  const [loading, setLoading] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  useEffect(() => {
    if (tabParam && (VALID_TABS as readonly string[]).includes(tabParam)) {
      setActiveTab(tabParam);
      return;
    }
    if (allowedTabs.users) {
      setActiveTab('users');
    } else if (allowedTabs.audit) {
      setActiveTab('audit');
    } else if (allowedTabs.dynamicMenu) {
      setActiveTab('dynamic-menu');
    }
  }, [tabParam, allowedTabs.users, allowedTabs.audit, allowedTabs.dynamicMenu]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    if (nextTab === 'users') {
      router.replace('/dashboard/user-admin');
    } else {
      router.replace(`/dashboard/user-admin?tab=${nextTab}`);
    }
  };

  const handleUserSelect = (user: User) => {
    setSelectedUser(user);
    setUserFormMode('edit');
    setUserFormOpen(true);
  };

  const handleUserEdit = (user: User) => {
    setSelectedUser(user);
    setUserFormMode('edit');
    setUserFormOpen(true);
  };

  const handleUserDelete = async (user: User) => {
    setLoading(true);
    try {
      await userManagementApi.deleteUser(user.email);
      toast.success(`Usuario ${user.email} eliminado correctamente`);
      setRefreshKey((k) => k + 1);
    } catch (error: any) {
      toast.error(error?.message || 'Error al eliminar usuario');
    } finally {
      setLoading(false);
    }
  };

  const handleUserCreate = () => {
    setSelectedUser(null);
    setUserFormMode('create');
    setUserFormOpen(true);
  };

  const handleUserFormSubmit = () => {
    setUserFormOpen(false);
    setSelectedUser(null);
    setRefreshKey((k) => k + 1);
  };

  const handleUserFormCancel = () => {
    setUserFormOpen(false);
    setSelectedUser(null);
  };

  return (
    <PageContainer scrollable>
      {/* Cabecera ejecutiva blanca */}
      <div className='mb-4 flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <ShieldCheck className='h-4 w-4' />
          </span>
          <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
            {activeTab === 'audit'
              ? viewParam === 'records'
                ? 'Control Dual y Aprobaciones'
                : 'Auditoría y Control Interno'
              : 'Administración de Usuarios y Accesos'}
          </h1>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          {allowedTabs.audit && activeTab !== 'audit' && (
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-50/70'
              onClick={() => router.push('/dashboard/user-admin?tab=audit&view=records')}
            >
              <ShieldCheck className='h-4 w-4' />
              Control Dual
            </Button>
          )}
          {allowedTabs.users && activeTab === 'users' && (
            <Dialog open={userFormOpen} onOpenChange={setUserFormOpen}>
              <DialogTrigger asChild>
                <Button
                  size='sm'
                  onClick={handleUserCreate}
                  data-testid='create-user-button'
                  className='h-9 whitespace-nowrap bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800'
                >
                  Crear Usuario
                </Button>
              </DialogTrigger>
              <DialogContent className='max-h-[90vh] max-w-4xl overflow-y-auto'>
                <DialogHeader>
                  <DialogTitle>
                    {userFormMode === 'create' ? 'Crear Nuevo Usuario' : 'Editar Usuario'}
                  </DialogTitle>
                  <DialogDescription>
                    {userFormMode === 'create'
                      ? 'Completa la información para registrar un nuevo usuario.'
                      : 'Modifica la información del usuario seleccionado.'}
                  </DialogDescription>
                </DialogHeader>
                <UserForm
                  key={
                    selectedUser
                      ? `${userFormMode}-${selectedUser.name || selectedUser.email}`
                      : `create-${userFormOpen}`
                  }
                  user={selectedUser}
                  onSubmit={handleUserFormSubmit}
                  onCancel={handleUserFormCancel}
                  loading={loading}
                  mode={userFormMode}
                />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className='space-y-4'>
        {[allowedTabs.users, allowedTabs.dynamicMenu, allowedTabs.audit].filter(Boolean).length >
          1 && (
          <TabsList className='rounded-xl border border-emerald-950/10 bg-white p-1 shadow-xs'>
            {allowedTabs.users && (
              <TabsTrigger value='users' className='rounded-lg text-xs'>
                Usuarios
              </TabsTrigger>
            )}
            {allowedTabs.dynamicMenu && (
              <TabsTrigger value='dynamic-menu' className='rounded-lg text-xs'>
                Menú Dinámico y Roles
              </TabsTrigger>
            )}
            {allowedTabs.audit && (
              <TabsTrigger value='audit' className='rounded-lg text-xs'>
                Auditoría
              </TabsTrigger>
            )}
          </TabsList>
        )}

        {allowedTabs.users && (
          <TabsContent value='users' className='space-y-4'>
            <UserList
              key={refreshKey}
              onUserSelect={handleUserSelect}
              onUserEdit={handleUserEdit}
              onUserDelete={handleUserDelete}
              showActions={true}
            />
          </TabsContent>
        )}

        {allowedTabs.dynamicMenu && (
          <TabsContent value='dynamic-menu' className='space-y-4'>
            <DynamicRbacMenuManager key={`rbac-${refreshKey}`} />
          </TabsContent>
        )}

        {allowedTabs.audit && (
          <TabsContent value='audit' className='space-y-4'>
            <AuditManagementPanel
              initialSubTab={viewParam === 'records' ? 'records' : 'changes'}
            />
          </TabsContent>
        )}
      </Tabs>
    </PageContainer>
  );
};

export default UserManagementPage;
