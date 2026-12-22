'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { IconArrowLeft, IconLock, IconShieldCheck } from '@tabler/icons-react';

interface RbacRouteGuardProps {
  children: React.ReactNode;
}

/**
 * Protege todas las rutas dentro de /dashboard/* validando los permisos reales
 * del rol activo en PostgreSQL (Ver / Crear / Editar / Eliminar).
 */
export function RbacRouteGuard({ children }: RbacRouteGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    canAccessPath,
    activeRole,
    switchableRoles,
    isAdmin,
    isLoading,
    isError,
    switchActiveRole,
    refetch,
  } = useDynamicMenu();

  // Fail-closed: mientras verifica permisos RBAC en servidor, no exponer vistas restringidas
  if (isLoading) {
    return (
      <div className='flex min-h-[60vh] items-center justify-center p-6'>
        <div className='flex flex-col items-center gap-3 text-sm text-muted-foreground'>
          <div className='h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent' />
          <span>Verificando permisos de acceso...</span>
        </div>
      </div>
    );
  }

  // Fail-closed: si falla la consulta de permisos, bloquear y ofrecer reintento en lugar de abrir acceso
  if (isError) {
    return (
      <div className='flex min-h-[70vh] items-center justify-center p-6'>
        <Card className='w-full max-w-md border-amber-200 shadow-md'>
          <CardHeader className='space-y-2 text-center'>
            <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700'>
              <IconLock className='h-6 w-6' />
            </div>
            <CardTitle className='text-lg'>No se pudieron verificar tus permisos</CardTitle>
            <CardDescription>
              Por seguridad, el acceso permanece bloqueado hasta confirmar tus permisos con el servidor.
            </CardDescription>
          </CardHeader>
          <CardContent className='flex justify-center gap-2'>
            <Button variant='outline' onClick={() => router.push('/dashboard/overview')}>
              <IconArrowLeft className='mr-1.5 h-4 w-4' />
              Inicio
            </Button>
            <Button onClick={() => refetch()}>Reintentar</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (canAccessPath(pathname)) {
    return <>{children}</>;
  }

  const adminRole = switchableRoles.find((r) => r.code === 'ADMIN');

  return (
    <div className='flex min-h-[70vh] items-center justify-center p-6'>
      <Card className='w-full max-w-lg rounded-2xl border border-red-200/80 bg-white shadow-sm dark:bg-card'>
        <CardHeader className='space-y-3 text-center'>
          <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600'>
            <IconLock className='h-7 w-7' />
          </div>
          <div className='space-y-1'>
            <Badge variant='destructive' className='mb-1'>
              Error 403 · Acceso Denegado
            </Badge>
            <CardTitle className='text-xl'>
              No tienes permiso para acceder a esta sección
            </CardTitle>
            <CardDescription>
              Tu rol activo no cuenta con autorización en el árbol de permisos para abrir esta ruta.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className='space-y-4'>
          <div className='space-y-1 rounded-xl border border-emerald-950/10 bg-slate-50/70 p-3.5 text-xs'>
            <div className='flex justify-between gap-2'>
              <span className='text-muted-foreground'>Rol activo:</span>
              <span className='font-semibold'>{activeRole?.name || 'Sin rol asignado'}</span>
            </div>
            <div className='flex justify-between gap-2'>
              <span className='text-muted-foreground'>Ruta solicitada:</span>
              <span className='font-mono text-red-700'>{pathname}</span>
            </div>
          </div>

          <div className='flex flex-col gap-2 sm:flex-row sm:justify-center'>
            <Button
              variant='default'
              className='h-9 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800'
              onClick={() => router.push('/dashboard/overview')}
            >
              <IconArrowLeft className='mr-1.5 h-4 w-4' />
              Volver al Dashboard
            </Button>

            {isAdmin && adminRole && activeRole?.id !== adminRole.id && (
              <Button
                variant='outline'
                className='h-9 bg-white text-xs'
                onClick={() => switchActiveRole(adminRole.id)}
              >
                <IconShieldCheck className='mr-1.5 h-4 w-4 text-emerald-600' />
                Restaurar rol Administrador
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
