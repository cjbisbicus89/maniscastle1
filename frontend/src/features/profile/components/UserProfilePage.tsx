'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
  Globe,
  Monitor,
  KeyRound,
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
      <div className='w-full space-y-5 p-4 md:p-6'>
        <div className='flex items-center gap-3 rounded-xl border border-emerald-950/10 bg-white px-5 py-4 shadow-xs'>
          <div className='flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-50 text-emerald-700'>
            <UserIcon className='h-4 w-4' />
          </div>
          <h1 className='text-lg font-bold tracking-tight text-slate-900'>
            Mi Perfil de Usuario
          </h1>
        </div>
        <div className='rounded-xl border border-emerald-950/10 bg-white p-12 shadow-xs'>
          <div className='flex items-center justify-center gap-2 text-sm text-slate-500'>
            <RefreshCw className='h-4 w-4 animate-spin text-emerald-600' />
            <span>Cargando información del perfil...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className='w-full space-y-5 p-4 md:p-6'>
        <div className='flex items-center gap-3 rounded-xl border border-emerald-950/10 bg-white px-5 py-4 shadow-xs'>
          <div className='flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-50 text-emerald-700'>
            <UserIcon className='h-4 w-4' />
          </div>
          <h1 className='text-lg font-bold tracking-tight text-slate-900'>
            Mi Perfil de Usuario
          </h1>
        </div>
        <div className='rounded-xl border border-emerald-950/10 bg-white p-10 text-center shadow-xs'>
          <p className='mb-4 text-sm text-red-600'>
            {error || 'No se pudo cargar la información del usuario'}
          </p>
          <Button
            onClick={loadUserProfile}
            variant='outline'
            size='sm'
            className='h-9 gap-1.5 bg-white text-slate-700 hover:bg-slate-50'
          >
            <RefreshCw className='h-3.5 w-3.5' />
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className='w-full space-y-5 p-4 md:p-6'>
      {/* Cinta Superior Ejecutiva */}
      <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex items-center gap-3'>
          <div className='flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-50 text-emerald-700'>
            <UserIcon className='h-4 w-4' />
          </div>
          <h1 className='text-lg font-bold tracking-tight text-slate-900'>
            Mi Perfil de Usuario
          </h1>
        </div>
        <div className='flex items-center gap-2'>
          <Button
            variant='outline'
            size='sm'
            onClick={loadUserProfile}
            disabled={loading}
            className='h-9 gap-1.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
          <Button
            onClick={handleLogout}
            variant='outline'
            size='sm'
            className='h-9 gap-1.5 border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800'
          >
            <LogOut className='h-3.5 w-3.5' />
            Cerrar Sesión
          </Button>
        </div>
      </div>

      {/* Tarjeta Principal de Identidad y Detalles */}
      <div className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
        {/* Cabecera con Avatar y Roles */}
        <div className='flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex flex-col gap-4 sm:flex-row sm:items-center'>
            <Avatar className='h-16 w-16 shrink-0 border-2 border-emerald-200 ring-2 ring-emerald-500/15'>
              {user.image ? <AvatarImage src={user.image} alt={user.fullName} /> : null}
              <AvatarFallback className='bg-emerald-50 text-lg font-bold text-emerald-700'>
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className='min-w-0 space-y-1'>
              <div className='flex flex-wrap items-center gap-2'>
                <h2 className='text-xl font-bold tracking-tight text-slate-900'>
                  {user.fullName}
                </h2>
                <Badge
                  variant='outline'
                  className={
                    user.enabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-600'
                  }
                >
                  <CheckCircle2 className='mr-1 h-3 w-3' />
                  {user.enabled ? 'Activo' : 'Inactivo'}
                </Badge>
              </div>
              <p className='text-sm text-slate-500'>{user.email}</p>

              <div className='flex flex-wrap items-center gap-1.5 pt-1'>
                {activeRole && (
                  <Badge
                    variant='outline'
                    className='border-emerald-300 bg-emerald-50/80 text-xs font-semibold text-emerald-800'
                  >
                    Rol activo: {activeRole.name}
                  </Badge>
                )}
                {assignedRoles
                  .filter((r) => r.id !== activeRole?.id)
                  .map((role) => (
                    <Badge
                      key={role.id}
                      variant='outline'
                      className='border-slate-200 bg-slate-50 text-xs text-slate-600'
                    >
                      {role.name}
                    </Badge>
                  ))}
              </div>
            </div>
          </div>

          <div className='flex items-center gap-2 self-start rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-1.5 text-xs font-medium text-emerald-700 sm:self-center'>
            <span className='h-2 w-2 rounded-full bg-emerald-500' />
            Sesión conectada
          </div>
        </div>

        {/* Detalles de Cuenta y Sesión */}
        <div className='grid gap-5 p-5 md:grid-cols-2'>
          {/* Información de Cuenta */}
          <div className='rounded-xl border border-slate-200/80 bg-slate-50/40 p-4'>
            <div className='mb-3 flex items-center gap-2'>
              <div className='flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
                <UserIcon className='h-3.5 w-3.5' />
              </div>
              <h3 className='text-xs font-semibold uppercase tracking-wider text-slate-600'>
                Información de Cuenta
              </h3>
            </div>
            <div className='divide-y divide-slate-200/70 text-xs'>
              <div className='flex items-center justify-between gap-2 py-2.5'>
                <span className='flex items-center gap-1.5 text-slate-500'>
                  <Mail className='h-3.5 w-3.5 text-slate-400' />
                  Correo electrónico
                </span>
                <span className='font-mono font-medium text-slate-900'>{user.email}</span>
              </div>
              <div className='flex items-center justify-between gap-2 py-2.5'>
                <span className='flex items-center gap-1.5 text-slate-500'>
                  <UserIcon className='h-3.5 w-3.5 text-slate-400' />
                  Usuario
                </span>
                <span className='font-mono font-medium text-slate-900'>
                  @{user.username || user.email}
                </span>
              </div>
              <div className='flex items-center justify-between gap-2 py-2.5'>
                <span className='flex items-center gap-1.5 text-slate-500'>
                  <Phone className='h-3.5 w-3.5 text-slate-400' />
                  Teléfono / Celular
                </span>
                <span className='font-medium text-slate-700'>
                  {user.mobileNo || user.phone || 'No registrado'}
                </span>
              </div>
              <div className='flex items-center justify-between gap-2 pt-2.5'>
                <span className='flex items-center gap-1.5 text-slate-500'>
                  <MapPin className='h-3.5 w-3.5 text-slate-400' />
                  Ubicación / Sede
                </span>
                <span className='font-medium text-slate-700'>
                  {user.location || 'No registrada'}
                </span>
              </div>
            </div>
          </div>

          {/* Sesión y Entorno */}
          <div className='rounded-xl border border-slate-200/80 bg-slate-50/40 p-4'>
            <div className='mb-3 flex items-center gap-2'>
              <div className='flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
                <Clock className='h-3.5 w-3.5' />
              </div>
              <h3 className='text-xs font-semibold uppercase tracking-wider text-slate-600'>
                Sesión y Entorno
              </h3>
            </div>
            <div className='divide-y divide-slate-200/70 text-xs'>
              <div className='flex items-center justify-between gap-2 py-2.5'>
                <span className='flex items-center gap-1.5 text-slate-500'>
                  <Monitor className='h-3.5 w-3.5 text-slate-400' />
                  Estado de conexión
                </span>
                <span className='inline-flex items-center gap-1.5 font-semibold text-emerald-700'>
                  <span className='h-2 w-2 rounded-full bg-emerald-500' />
                  Conectado
                </span>
              </div>
              <div className='flex items-center justify-between gap-2 py-2.5'>
                <span className='text-slate-500'>Último inicio de sesión</span>
                <span className='font-medium text-slate-900'>
                  {formatDateTime(user.lastLogin)}
                </span>
              </div>
              <div className='flex items-center justify-between gap-2 py-2.5'>
                <span className='text-slate-500'>Última actividad</span>
                <span className='font-medium text-slate-900'>
                  {formatDateTime(user.lastActive)}
                </span>
              </div>
              <div className='flex items-center justify-between gap-2 pt-2.5'>
                <span className='flex items-center gap-1.5 text-slate-500'>
                  <Globe className='h-3.5 w-3.5 text-slate-400' />
                  Zona horaria / Idioma
                </span>
                <span className='font-medium text-slate-900'>
                  {user.timeZone || 'America/Bogota'} ({(user.language || 'es').toUpperCase()})
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tarjetas Inferiores: Permisos RBAC, Actividad y Seguridad */}
      <div className='grid gap-5 lg:grid-cols-3'>
        {/* Permisos RBAC */}
        <div className='rounded-xl border border-emerald-950/10 bg-white p-5 shadow-xs'>
          <div className='mb-4 flex items-center justify-between gap-2'>
            <div className='flex items-center gap-2.5'>
              <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
                <Shield className='h-4 w-4' />
              </div>
              <h3 className='text-sm font-bold text-slate-900'>
                Permisos de tu Rol Activo
              </h3>
            </div>
            <Badge
              variant='outline'
              className='border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-600'
            >
              {modulePermissionsSummary.length} módulos
            </Badge>
          </div>

          {modulePermissionsSummary.length === 0 ? (
            <p className='text-xs text-slate-500'>Sin módulos asignados.</p>
          ) : (
            <div className='divide-y divide-slate-100 rounded-lg border border-slate-200/80'>
              {modulePermissionsSummary.map((mod) => (
                <div
                  key={mod.code}
                  className='flex items-center justify-between px-3 py-2 text-xs transition-colors hover:bg-slate-50/70'
                >
                  <span className='font-medium text-slate-800'>{mod.title}</span>
                  <Badge
                    variant='outline'
                    className={
                      mod.level === 'Completo'
                        ? 'border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-700'
                        : mod.level === 'Operativo'
                          ? 'border-amber-200 bg-amber-50 text-[10px] font-semibold text-amber-700'
                          : 'border-sky-200 bg-sky-50 text-[10px] font-semibold text-sky-700'
                    }
                  >
                    {mod.level}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actividad Registrada */}
        <div className='rounded-xl border border-emerald-950/10 bg-white p-5 shadow-xs'>
          <div className='mb-4 flex items-center gap-2.5'>
            <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
              <Activity className='h-4 w-4' />
            </div>
            <h3 className='text-sm font-bold text-slate-900'>Actividad Registrada</h3>
          </div>

          <div className='space-y-4'>
            <div className='grid grid-cols-2 gap-3'>
              <div className='rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5'>
                <p className='text-[11px] font-medium text-slate-500'>Ingresos hoy</p>
                <p className='mt-1 text-2xl font-bold tracking-tight text-slate-900'>
                  {(user.activityStats?.todayLogins ?? 0).toLocaleString('es-CO')}
                </p>
              </div>
              <div className='rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5'>
                <p className='text-[11px] font-medium text-slate-500'>Eventos totales</p>
                <p className='mt-1 text-2xl font-bold tracking-tight text-emerald-700'>
                  {(user.activityStats?.totalOperations ?? 0).toLocaleString('es-CO')}
                </p>
              </div>
            </div>

            {user.activityStats?.recent && user.activityStats.recent.length > 0 ? (
              <div className='space-y-2'>
                <p className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                  Últimos eventos
                </p>
                <div className='divide-y divide-slate-100 rounded-lg border border-slate-200/80'>
                  {user.activityStats.recent.slice(0, 4).map((ev) => (
                    <div
                      key={ev.name}
                      className='flex items-center justify-between gap-2 px-3 py-2 text-xs'
                    >
                      <span className='truncate font-medium text-slate-800'>
                        {ev.operation || ev.subject}
                      </span>
                      <span className='shrink-0 text-[11px] text-slate-400'>
                        {formatDateTime(ev.creation)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className='text-xs text-slate-500'>
                Sin eventos recientes registrados para esta cuenta.
              </p>
            )}
          </div>
        </div>

        {/* Seguridad de Acceso */}
        <div className='rounded-xl border border-emerald-950/10 bg-white p-5 shadow-xs'>
          <div className='mb-4 flex items-center gap-2.5'>
            <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
              <Lock className='h-4 w-4' />
            </div>
            <h3 className='text-sm font-bold text-slate-900'>Seguridad de Acceso</h3>
          </div>

          <div className='divide-y divide-slate-100 rounded-lg border border-slate-200/80 text-xs'>
            <div className='flex items-center justify-between gap-2 px-3 py-2.5'>
              <span className='flex items-center gap-1.5 text-slate-500'>
                <KeyRound className='h-3.5 w-3.5 text-slate-400' />
                Autenticación 2FA
              </span>
              <Badge
                variant='outline'
                className={
                  user.twoFactorAuth
                    ? 'border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-[10px] font-medium text-slate-600'
                }
              >
                {user.twoFactorAuth ? 'Activado' : 'Desactivado'}
              </Badge>
            </div>
            <div className='flex items-center justify-between gap-2 px-3 py-2.5'>
              <span className='text-slate-500'>Sesiones simultáneas</span>
              <span className='font-semibold text-slate-900'>
                {user.simultaneousSessions}
              </span>
            </div>
            <div className='flex items-center justify-between gap-2 px-3 py-2.5'>
              <span className='text-slate-500'>Última IP registrada</span>
              <span className='font-mono text-[11px] font-medium text-slate-800'>
                {user.lastIp || 'Local / Interna'}
              </span>
            </div>
            <div className='flex items-center justify-between gap-2 px-3 py-2.5'>
              <span className='text-slate-500'>Sistema</span>
              <span className='font-semibold text-emerald-800'>{BRANDING.name}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
