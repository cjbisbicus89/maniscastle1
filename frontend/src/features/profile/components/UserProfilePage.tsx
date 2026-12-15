'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { fetchClient } from '@/lib/api/fetch-client';
import { sessionManager } from '@/lib/auth/session-manager';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { BRANDING } from '@/config/branding.config';
import {
  RefreshCw,
  LogOut,
  Shield,
  Activity,
  Lock,
  Mail,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  User as UserIcon,
} from 'lucide-react';

interface RecentActivityItem {
  name: string;
  operation: string;
  subject: string;
  status: string;
  creation: string;
}

interface RealUserProfile {
  email: string;
  username?: string;
  fullName: string;
  image?: string;
  enabled: boolean;
  phone?: string;
  mobileNo?: string;
  location?: string;
  language?: string;
  timeZone?: string;
  twoFactorAuth: boolean;
  simultaneousSessions: number;
  lastLogin?: string | null;
  lastActive?: string | null;
  lastIp?: string | null;
  activityStats?: {
    totalOperations: number;
    todayLogins: number;
    recent: RecentActivityItem[];
  };
}

function formatDateTime(value?: string | null): string {
  if (!value) return 'No registrado';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function UserProfilePage() {
  const { activeRole, assignedRoles, menu } = useDynamicMenu();
  const [user, setUser] = useState<RealUserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadUserProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetchClient<RealUserProfile>('/auth/profile');
      if (res.success && res.data) {
        setUser(res.data);
      } else {
        setUser(null);
      }
    } catch (err: any) {
      console.error('Error loading user profile:', err);
      setError(err?.message || 'No se pudo cargar la información del perfil');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUserProfile();
  }, [loadUserProfile]);

  const handleLogout = async () => {
    try {
      await fetchClient('/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Error during logout:', err);
    } finally {
      await sessionManager.handleSessionExpired();
    }
  };

  // Resumen real de permisos por módulo según el menú RBAC activo
  const modulePermissionsSummary = useMemo(() => {
    return (menu || []).map((root) => {
      const p = root.permissions;
      const isFull = Boolean(p?.canView && p?.canCreate && p?.canEdit && p?.canDelete);
      const isWrite = Boolean(p?.canView && (p?.canCreate || p?.canEdit));
      const level = isFull ? 'Completo' : isWrite ? 'Operativo' : 'Solo lectura';
      return {
        code: root.code,
        title: root.title,
        level,
        submenusCount: Array.isArray(root.items) ? root.items.length : 0,
      };
    });
  }, [menu]);

  const initials = useMemo(() => {
    const name = user?.fullName || user?.email || 'US';
    return (
      name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('') || 'US'
    );
  }, [user]);

  if (loading) {
    return (
      <div className='container mx-auto max-w-6xl py-6'>
        <Card>
          <CardHeader>
            <CardTitle>Mi Perfil</CardTitle>
          </CardHeader>
          <CardContent>
            <div className='flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground'>
              <RefreshCw className='h-4 w-4 animate-spin text-emerald-600' />
              <span>Cargando información real del perfil...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className='container mx-auto max-w-6xl py-6'>
        <Card>
          <CardHeader>
            <CardTitle>Mi Perfil</CardTitle>
          </CardHeader>
          <CardContent>
            <div className='py-10 text-center'>
              <p className='mb-4 text-sm text-red-600'>
                {error || 'No se pudo cargar la información del usuario'}
              </p>
              <Button onClick={loadUserProfile} variant='outline' size='sm' className='gap-1.5'>
                <RefreshCw className='h-3.5 w-3.5' />
                Reintentar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className='container mx-auto max-w-6xl space-y-6 py-6'>
      {/* Tarjeta Principal de Perfil */}
      <Card>
        <CardHeader>
          <div className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
            <div>
              <CardTitle className='text-xl'>Mi Perfil de Usuario</CardTitle>
              <CardDescription>
                Información de tu cuenta, rol activo y actividad reciente en {BRANDING.name}.
              </CardDescription>
            </div>
            <div className='flex items-center gap-2'>
              <Button
                variant='outline'
                size='sm'
                onClick={loadUserProfile}
                disabled={loading}
                className='gap-1.5'
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Actualizar
              </Button>
              <Button
                onClick={handleLogout}
                variant='destructive'
                size='sm'
                className='gap-1.5'
              >
                <LogOut className='h-3.5 w-3.5' />
                Cerrar Sesión
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className='space-y-6'>
          {/* Cabecera con Avatar y Roles Reales */}
          <div className='flex flex-col gap-4 sm:flex-row sm:items-center'>
            <Avatar className='h-20 w-20 shrink-0 border-2 border-emerald-200 ring-2 ring-emerald-500/20'>
              {user.image ? <AvatarImage src={user.image} alt={user.fullName} /> : null}
              <AvatarFallback className='bg-emerald-50 text-xl font-bold text-emerald-700'>
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className='min-w-0 flex-1 space-y-1.5'>
              <div className='flex flex-wrap items-center gap-2'>
                <h2 className='text-2xl font-bold tracking-tight text-foreground'>
                  {user.fullName}
                </h2>
                <Badge
                  variant='outline'
                  className={
                    user.enabled
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-slate-300 bg-slate-100 text-slate-600'
                  }
                >
                  <CheckCircle2 className='mr-1 h-3 w-3' />
                  {user.enabled ? 'Activo' : 'Inactivo'}
                </Badge>
              </div>
              <p className='text-sm text-muted-foreground'>{user.email}</p>

              <div className='flex flex-wrap items-center gap-1.5 pt-1'>
                {activeRole && (
                  <Badge
                    variant='outline'
                    className='border-emerald-400 bg-emerald-50 text-xs font-semibold text-emerald-800'
                  >
                    Rol activo: {activeRole.name}
                  </Badge>
                )}
                {assignedRoles
                  .filter((r) => r.id !== activeRole?.id)
                  .map((role) => (
                    <Badge key={role.id} variant='outline' className='text-xs'>
                      {role.name}
                    </Badge>
                  ))}
              </div>
            </div>
          </div>

          <Separator />

          {/* Detalles reales de cuenta y conexión */}
          <div className='grid gap-6 md:grid-cols-2'>
            <div className='space-y-3'>
              <h3 className='flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground'>
                <UserIcon className='h-4 w-4 text-emerald-600' />
                Información de Cuenta
              </h3>
              <div className='space-y-2.5 rounded-xl border bg-muted/15 p-4 text-sm'>
                <div className='flex items-center justify-between gap-2'>
                  <span className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                    <Mail className='h-3.5 w-3.5' /> Correo electrónico
                  </span>
                  <span className='font-mono text-xs font-medium'>{user.email}</span>
                </div>
                <div className='flex items-center justify-between gap-2'>
                  <span className='text-xs text-muted-foreground'>Usuario</span>
                  <span className='font-mono text-xs font-medium'>@{user.username || user.email}</span>
                </div>
                <div className='flex items-center justify-between gap-2'>
                  <span className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                    <Phone className='h-3.5 w-3.5' /> Teléfono / Celular
                  </span>
                  <span className='text-xs font-medium'>
                    {user.mobileNo || user.phone || 'No registrado'}
                  </span>
                </div>
                <div className='flex items-center justify-between gap-2'>
                  <span className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                    <MapPin className='h-3.5 w-3.5' /> Ubicación / Sede
                  </span>
                  <span className='text-xs font-medium'>{user.location || 'No registrada'}</span>
                </div>
              </div>
            </div>

            <div className='space-y-3'>
              <h3 className='flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground'>
                <Clock className='h-4 w-4 text-emerald-600' />
                Sesión y Entorno
              </h3>
              <div className='space-y-2.5 rounded-xl border bg-muted/15 p-4 text-sm'>
                <div className='flex items-center justify-between gap-2'>
                  <span className='text-xs text-muted-foreground'>Estado de conexión</span>
                  <span className='inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700'>
                    <span className='h-2 w-2 rounded-full bg-emerald-500' />
                    Conectado
                  </span>
                </div>
                <div className='flex items-center justify-between gap-2'>
                  <span className='text-xs text-muted-foreground'>Último inicio de sesión</span>
                  <span className='text-xs font-medium'>{formatDateTime(user.lastLogin)}</span>
                </div>
                <div className='flex items-center justify-between gap-2'>
                  <span className='text-xs text-muted-foreground'>Última actividad</span>
                  <span className='text-xs font-medium'>{formatDateTime(user.lastActive)}</span>
                </div>
                <div className='flex items-center justify-between gap-2'>
                  <span className='text-xs text-muted-foreground'>Zona horaria / Idioma</span>
                  <span className='text-xs font-medium'>
                    {user.timeZone || 'America/Bogota'} ({(user.language || 'es').toUpperCase()})
                  </span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tarjetas Reales: Permisos RBAC, Actividad y Seguridad */}
      <div className='grid gap-4 lg:grid-cols-3'>
        {/* Permisos RBAC reales */}
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Shield className='h-4 w-4 text-emerald-600' />
              Permisos de tu Rol Activo
            </CardTitle>
            <CardDescription className='text-xs'>
              Módulos habilitados para {activeRole?.name || 'tu usuario'}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {modulePermissionsSummary.length === 0 ? (
              <p className='text-xs text-muted-foreground'>Sin módulos asignados.</p>
            ) : (
              <div className='space-y-2'>
                {modulePermissionsSummary.map((mod) => (
                  <div
                    key={mod.code}
                    className='flex items-center justify-between rounded-lg border bg-muted/15 px-3 py-1.5 text-xs'
                  >
                    <span className='font-medium'>{mod.title}</span>
                    <Badge
                      variant='outline'
                      className={
                        mod.level === 'Completo'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 text-[10px]'
                          : mod.level === 'Operativo'
                            ? 'border-amber-300 bg-amber-50 text-amber-800 text-[10px]'
                            : 'border-sky-300 bg-sky-50 text-sky-800 text-[10px]'
                      }
                    >
                      {mod.level}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Actividad real */}
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Activity className='h-4 w-4 text-emerald-600' />
              Actividad Registrada
            </CardTitle>
            <CardDescription className='text-xs'>
              Operaciones reales registradas en el sistema.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='grid grid-cols-2 gap-2.5'>
              <div className='rounded-lg border bg-muted/15 p-3'>
                <p className='text-[11px] text-muted-foreground'>Ingresos hoy</p>
                <p className='mt-0.5 text-xl font-bold'>
                  {user.activityStats?.todayLogins ?? 0}
                </p>
              </div>
              <div className='rounded-lg border bg-muted/15 p-3'>
                <p className='text-[11px] text-muted-foreground'>Eventos totales</p>
                <p className='mt-0.5 text-xl font-bold'>
                  {user.activityStats?.totalOperations ?? 0}
                </p>
              </div>
            </div>

            {user.activityStats?.recent && user.activityStats.recent.length > 0 ? (
              <div className='space-y-1.5'>
                <p className='text-[11px] font-medium text-muted-foreground'>Últimos eventos</p>
                {user.activityStats.recent.slice(0, 3).map((ev) => (
                  <div
                    key={ev.name}
                    className='rounded-md border bg-background px-2.5 py-1.5 text-[11px]'
                  >
                    <p className='truncate font-medium text-foreground'>
                      {ev.operation || ev.subject}
                    </p>
                    <p className='text-[10px] text-muted-foreground'>
                      {formatDateTime(ev.creation)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className='text-xs text-muted-foreground'>
                Sin eventos recientes registrados para esta cuenta.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Seguridad real */}
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Lock className='h-4 w-4 text-emerald-600' />
              Seguridad de Acceso
            </CardTitle>
            <CardDescription className='text-xs'>
              Configuración actual de protección de la cuenta.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className='space-y-2.5 text-xs'>
              <div className='flex items-center justify-between rounded-lg border bg-muted/15 px-3 py-2'>
                <span className='text-muted-foreground'>Autenticación 2FA</span>
                <Badge
                  variant='outline'
                  className={
                    user.twoFactorAuth
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-slate-300 bg-slate-50 text-slate-600'
                  }
                >
                  {user.twoFactorAuth ? 'Activado' : 'Desactivado'}
                </Badge>
              </div>
              <div className='flex items-center justify-between rounded-lg border bg-muted/15 px-3 py-2'>
                <span className='text-muted-foreground'>Sesiones simultáneas permitidas</span>
                <span className='font-semibold'>{user.simultaneousSessions}</span>
              </div>
              <div className='flex items-center justify-between rounded-lg border bg-muted/15 px-3 py-2'>
                <span className='text-muted-foreground'>Última IP registrada</span>
                <span className='font-mono text-[11px] font-medium'>
                  {user.lastIp || 'Local / Interna'}
                </span>
              </div>
              <div className='flex items-center justify-between rounded-lg border bg-muted/15 px-3 py-2'>
                <span className='text-muted-foreground'>Sistema</span>
                <span className='font-medium'>{BRANDING.name}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
