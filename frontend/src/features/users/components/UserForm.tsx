'use client';

import React, { useState, useEffect, useRef } from 'react';
import { User } from '@/types/user.types';
import { userManagementApi } from '@/services/api/user-management.api';
import { rbacMenuApi, type RbacRoleItem } from '@/services/api/rbac-menu.api';
import { notifyRbacMenuUpdated } from '@/hooks/use-dynamic-menu';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { LoadingSpinner, Alert, AlertDescription } from '@/components/ui';
import {
  UserCircle,
  Shield,
  Key,
  Settings,
  Globe,
  Clock,
  Phone,
  MapPin,
  Mail,
  User as UserIcon,
  Lock,
  CheckCircle2,
  RefreshCw,
  Calendar,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';

interface UserFormProps {
  user?: User | null;
  onSubmit: (user: User) => void;
  onCancel: () => void;
  loading?: boolean;
  mode: 'create' | 'edit';
}

const isValidImageValue = (val?: string) => {
  if (!val || val.trim() === '') return true;
  const trimmed = val.trim();
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const userFormSchema = z.object({
  email: z.string().email('Ingresa un correo electrónico válido'),
  first_name: z.string().min(1, 'El nombre es obligatorio').max(50, 'Máximo 50 caracteres'),
  last_name: z.string().max(50, 'Máximo 50 caracteres').optional().or(z.literal('')),
  username: z
    .string()
    .max(50, 'Máximo 50 caracteres')
    .refine((v) => !v || v.length >= 3, 'El nombre de usuario debe tener al menos 3 caracteres')
    .optional()
    .or(z.literal('')),
  user_type: z.enum(['System User', 'Website User', 'System Manager']),
  enabled: z.boolean(),
  user_image: z
    .string()
    .refine(isValidImageValue, 'URL o imagen de perfil no válida')
    .optional()
    .or(z.literal('')),
  language: z.string().optional().or(z.literal('')),
  time_zone: z.string().optional().or(z.literal('')),
  phone: z
    .string()
    .regex(/^[+]?[\d\s\-\(\)]*$/, 'Número de teléfono no válido')
    .optional()
    .or(z.literal('')),
  mobile_no: z
    .string()
    .regex(/^[+]?[\d\s\-\(\)]*$/, 'Número de celular no válido')
    .optional()
    .or(z.literal('')),
  gender: z.string().optional().or(z.literal('')),
  birth_date: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Formato de fecha inválido (YYYY-MM-DD)')
    .optional()
    .or(z.literal('')),
  bio: z.string().max(500, 'Máximo 500 caracteres').optional().or(z.literal('')),
  location: z.string().max(200, 'Máximo 200 caracteres').optional().or(z.literal('')),
  simultaneous_sessions: z.number().int().min(1, 'Mínimo 1').max(10, 'Máximo 10'),
  restrict_ip: z.string().optional().or(z.literal('')),
  login_after: z
    .string()
    .regex(/^(([01]?[0-9]|2[0-3]):[0-5][0-9])?$/, 'Formato de hora inválido (HH:MM)')
    .optional()
    .or(z.literal('')),
  login_before: z
    .string()
    .regex(/^(([01]?[0-9]|2[0-3]):[0-5][0-9])?$/, 'Formato de hora inválido (HH:MM)')
    .optional()
    .or(z.literal('')),
  bypass_restrict_ip_check_if_2fa: z.boolean().optional(),
  two_factor_auth: z.boolean(),
  new_password: z
    .string()
    .refine((v) => !v || v.length >= 6, 'La contraseña debe tener al menos 6 caracteres')
    .optional()
    .or(z.literal('')),
});

type UserFormData = z.infer<typeof userFormSchema>;

type TabKey = 'basic' | 'personal' | 'security' | 'permissions';

const FIELD_TO_TAB: Record<string, TabKey> = {
  email: 'basic',
  first_name: 'basic',
  last_name: 'basic',
  username: 'basic',
  user_type: 'basic',
  enabled: 'basic',
  user_image: 'personal',
  language: 'personal',
  time_zone: 'personal',
  phone: 'personal',
  mobile_no: 'personal',
  gender: 'personal',
  birth_date: 'personal',
  bio: 'personal',
  location: 'personal',
  simultaneous_sessions: 'security',
  restrict_ip: 'security',
  login_after: 'security',
  login_before: 'security',
  bypass_restrict_ip_check_if_2fa: 'security',
  two_factor_auth: 'security',
  new_password: 'security',
};

function normalizeTimeValue(val: any): string {
  if (val === null || val === undefined || val === '' || Number(val) === 0) return '';
  if (typeof val === 'number') {
    if (val >= 0 && val <= 23) return `${String(Math.floor(val)).padStart(2, '0')}:00`;
    return '';
  }
  const str = String(val).trim();
  if (/^\d{1,2}:\d{2}/.test(str)) {
    const [h, m] = str.split(':');
    return `${h.padStart(2, '0')}:${m.slice(0, 2)}`;
  }
  const num = Number(str);
  if (!Number.isNaN(num) && num > 0 && num <= 23) {
    return `${String(Math.floor(num)).padStart(2, '0')}:00`;
  }
  return '';
}

function buildDefaultValues(u?: User | null): UserFormData {
  return {
    email: u?.email || '',
    first_name: u?.first_name || '',
    last_name: u?.last_name || '',
    username: u?.username || '',
    user_type: u?.user_type || 'System User',
    enabled: u?.enabled ?? true,
    user_image: u?.user_image || '',
    language: u?.language || 'es',
    time_zone: u?.time_zone || 'America/Bogota',
    phone: u?.phone || '',
    mobile_no: u?.mobile_no || '',
    gender: u?.gender || 'none',
    birth_date: u?.birth_date || '',
    bio: u?.bio || '',
    location: u?.location || '',
    simultaneous_sessions: Number(u?.simultaneous_sessions) || 1,
    restrict_ip: u?.restrict_ip || '',
    login_after: normalizeTimeValue(u?.login_after),
    login_before: normalizeTimeValue(u?.login_before),
    bypass_restrict_ip_check_if_2fa: Boolean(u?.bypass_restrict_ip_check_if_2fa),
    two_factor_auth: Boolean(u?.two_factor_auth),
    new_password: '',
  };
}

export const UserForm: React.FC<UserFormProps> = ({
  user,
  onSubmit,
  onCancel,
  loading = false,
  mode,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('basic');
  const [submitting, setSubmitting] = useState(false);
  const [loadingFullUser, setLoadingFullUser] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Roles RBAC (PostgreSQL)
  const [rbacRoles, setRbacRoles] = useState<RbacRoleItem[]>([]);
  const [selectedRbacRoleIds, setSelectedRbacRoleIds] = useState<string[]>([]);
  const [primaryRbacRoleId, setPrimaryRbacRoleId] = useState<string>('');
  const [loadingRbacRoles, setLoadingRbacRoles] = useState(false);

  // Detección automática de foto de perfil por correo (sin selección manual)
  const [lookingUpAvatar, setLookingUpAvatar] = useState(false);
  const [detectedAvatarUrl, setDetectedAvatarUrl] = useState<string>('');
  const [avatarBroken, setAvatarBroken] = useState(false);
  const lastLookedUpEmailRef = useRef<string>('');

  const form = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: buildDefaultValues(user),
  });

  const { handleSubmit: hookFormSubmit } = form;
  const watchedEmail = form.watch('email') || '';
  const watchedFirstName = form.watch('first_name') || '';
  const watchedLastName = form.watch('last_name') || '';
  const watchedUserImage = form.watch('user_image') || '';

  const effectiveAvatarUrl = !avatarBroken
    ? watchedUserImage.trim() || detectedAvatarUrl
    : '';
  const hasVisibleAvatar = Boolean(effectiveAvatarUrl);

  // Cargar detalle completo del usuario en modo edición
  useEffect(() => {
    let cancelled = false;

    const loadFullUser = async () => {
      if (mode !== 'edit' || !user) {
        form.reset(buildDefaultValues(null));
        return;
      }

      form.reset(buildDefaultValues(user));
      setLoadingFullUser(true);
      try {
        const identifier = user.name || user.email;
        const res = await userManagementApi.getUser(identifier);
        if (!cancelled && res.data) {
          form.reset(buildDefaultValues(res.data));
          if (res.data.user_image) {
            setAvatarBroken(false);
          }
        }
      } catch {
        // Conservar datos base de la tabla si falla la recarga detallada
      } finally {
        if (!cancelled) setLoadingFullUser(false);
      }
    };

    loadFullUser();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, user?.name, user?.email]);

  // Cargar roles RBAC desde PostgreSQL y los asignados al usuario
  useEffect(() => {
    let cancelled = false;

    const loadRbac = async () => {
      setLoadingRbacRoles(true);
      try {
        const [rolesList, userRolesRes] = await Promise.all([
          rbacMenuApi.getRoles(),
          rbacMenuApi.getUserRoles(),
        ]);
        if (cancelled) return;

        const activeRoles = (rolesList || []).filter((r) => r.isActive);
        setRbacRoles(activeRoles);

        if (mode === 'edit' && user?.email) {
          const emailLower = user.email.toLowerCase();
          const nameLower = (user.name || '').toLowerCase();
          const match = (userRolesRes?.users || []).find(
            (u) =>
              u.email.toLowerCase() === emailLower ||
              u.email.toLowerCase() === nameLower
          );
          if (match && match.roles.length > 0) {
            const ids = match.roles.map((r) => r.id);
            const primary = match.roles.find((r) => r.isPrimary)?.id || ids[0];
            setSelectedRbacRoleIds(ids);
            setPrimaryRbacRoleId(primary);
          } else {
            setSelectedRbacRoleIds([]);
            setPrimaryRbacRoleId('');
          }
        } else {
          // Por defecto en creación, sugerir rol "Consulta" o primer rol no-admin si existe
          const defaultRole =
            activeRoles.find((r) => r.code === 'CONSULTA') ||
            activeRoles.find((r) => r.code !== 'ADMIN') ||
            activeRoles[0];
          if (defaultRole) {
            setSelectedRbacRoleIds([defaultRole.id]);
            setPrimaryRbacRoleId(defaultRole.id);
          }
        }
      } catch {
        // Sin bloqueo si el usuario actual no tiene permisos RBAC de lectura
      } finally {
        if (!cancelled) setLoadingRbacRoles(false);
      }
    };

    loadRbac();
    return () => {
      cancelled = true;
    };
  }, [mode, user?.email, user?.name]);

  // Sincronización automática de foto de perfil desde el correo (sin botones ni selección manual)
  const runAvatarLookup = async (emailValue: string) => {
    const clean = emailValue.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      if (!watchedUserImage) {
        setDetectedAvatarUrl('');
      }
      return;
    }

    if (lastLookedUpEmailRef.current === clean) {
      return;
    }

    lastLookedUpEmailRef.current = clean;
    setLookingUpAvatar(true);
    try {
      const res = await userManagementApi.lookupAvatar(clean);
      const data = (res as any)?.data ?? res;
      if (data?.found && data.url) {
        setDetectedAvatarUrl(data.url);
        setAvatarBroken(false);

        const currentInput = form.getValues('user_image') || '';
        if (!currentInput.trim()) {
          form.setValue('user_image', data.url, { shouldDirty: false });
        }
      } else {
        setDetectedAvatarUrl('');
      }
    } catch {
      // Silencioso: si no hay foto pública disponible, se muestran las iniciales automáticamente
    } finally {
      setLookingUpAvatar(false);
    }
  };

  useEffect(() => {
    const clean = watchedEmail.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      return;
    }
    const timer = setTimeout(() => {
      runAvatarLookup(clean);
    }, 350);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedEmail]);

  // Resetear flag de imagen rota cuando cambia la URL
  useEffect(() => {
    setAvatarBroken(false);
  }, [watchedUserImage, detectedAvatarUrl]);

  const toggleRbacRole = (roleId: string, checked: boolean) => {
    setSelectedRbacRoleIds((prev) => {
      const next = checked ? Array.from(new Set([...prev, roleId])) : prev.filter((id) => id !== roleId);
      if (checked && !primaryRbacRoleId) {
        setPrimaryRbacRoleId(roleId);
      } else if (!checked && primaryRbacRoleId === roleId) {
        setPrimaryRbacRoleId(next[0] || '');
      }
      return next;
    });
  };

  const handleResetPasswordAction = async () => {
    const targetEmail = user?.email || watchedEmail;
    if (!targetEmail) return;
    setResettingPassword(true);
    try {
      await userManagementApi.resetPassword(targetEmail);
      toast.success(`Se inició el restablecimiento de contraseña para ${targetEmail}`);
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo iniciar el restablecimiento de contraseña');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleSubmit = async (data: UserFormData) => {
    setError(null);
    setSubmitting(true);

    const payload: Record<string, any> = {
      email: data.email.trim(),
      first_name: data.first_name.trim(),
      last_name: (data.last_name || '').trim(),
      username: (data.username || '').trim() || undefined,
      user_type: data.user_type,
      enabled: data.enabled,
      user_image: (data.user_image || detectedAvatarUrl || '').trim(),
      language: data.language || 'es',
      time_zone: data.time_zone || 'America/Bogota',
      phone: (data.phone || '').trim(),
      mobile_no: (data.mobile_no || '').trim(),
      gender: data.gender && data.gender !== 'none' ? data.gender : '',
      birth_date: (data.birth_date || '').trim(),
      bio: (data.bio || '').trim(),
      location: (data.location || '').trim(),
      simultaneous_sessions: Number(data.simultaneous_sessions) || 1,
      restrict_ip: (data.restrict_ip || '').trim(),
      login_after: (data.login_after || '').trim(),
      login_before: (data.login_before || '').trim(),
      bypass_restrict_ip_check_if_2fa: Boolean(data.bypass_restrict_ip_check_if_2fa),
      two_factor_auth: Boolean(data.two_factor_auth),
    };

    if (data.new_password && data.new_password.trim().length >= 6) {
      payload.new_password = data.new_password.trim();
    }

    try {
      let savedUser: User;
      if (mode === 'create') {
        savedUser = await userManagementApi.createUser(payload as any);
      } else {
        const identifier = user!.name || user!.email;
        savedUser = await userManagementApi.updateUser(identifier, payload as any);
      }

      // Sincronizar roles RBAC en PostgreSQL si hay roles seleccionados
      const targetEmail = savedUser?.email || data.email.trim();
      if (selectedRbacRoleIds.length > 0 && targetEmail) {
        try {
          await rbacMenuApi.assignUserRoles(targetEmail, {
            roleIds: selectedRbacRoleIds,
            primaryRoleId: primaryRbacRoleId || selectedRbacRoleIds[0],
          });
          notifyRbacMenuUpdated();
        } catch (rbacErr: any) {
          toast.warning(
            `Usuario guardado, pero no se pudieron actualizar los roles RBAC: ${rbacErr?.message || 'sin permiso'}`
          );
        }
      }

      toast.success(
        mode === 'create'
          ? 'Usuario creado correctamente'
          : 'Cambios guardados correctamente'
      );
      onSubmit(savedUser);
    } catch (err: any) {
      const errorMessage =
        err?.message ||
        (mode === 'create' ? 'Error al crear el usuario' : 'Error al actualizar el usuario');
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const onError = (errors: Record<string, any>) => {
    const errorFields = Object.keys(errors);
    if (errorFields.length > 0) {
      const firstField = errorFields[0];
      const targetTab = FIELD_TO_TAB[firstField];
      if (targetTab) {
        setActiveTab(targetTab);
      }
      const firstMsg = errors[firstField]?.message || `Revisa el campo "${firstField}"`;
      toast.error(firstMsg);
    } else {
      toast.error('Revisa los campos obligatorios del formulario');
    }
  };

  const getInitials = (firstName: string, lastName: string, email: string): string => {
    const fromNames = `${firstName.charAt(0)}${lastName.charAt(0)}`.trim().toUpperCase();
    if (fromNames) return fromNames;
    return email ? email.charAt(0).toUpperCase() : 'U';
  };

  const initials = getInitials(watchedFirstName, watchedLastName, watchedEmail);
  const isBusy = loading || submitting;

  const renderTabAvatarOrIcon = (fallback: React.ReactNode) => {
    if (hasVisibleAvatar) {
      return (
        <Avatar className='mr-1.5 h-5 w-5 shrink-0 ring-2 ring-emerald-500/70'>
          <AvatarImage
            src={effectiveAvatarUrl}
            alt={watchedFirstName || watchedEmail}
            onError={() => setAvatarBroken(true)}
          />
          <AvatarFallback className='bg-emerald-100 text-[9px] font-bold text-emerald-800'>
            {initials}
          </AvatarFallback>
        </Avatar>
      );
    }
    return fallback;
  };

  return (
    <div className='user-form-container'>
      {error && (
        <Alert variant='destructive' className='mb-4 border-red-200 bg-red-50 text-red-800'>
          <AlertDescription className='flex items-center gap-2'>
            <Shield className='h-4 w-4 shrink-0' />
            <span>{error}</span>
          </AlertDescription>
        </Alert>
      )}

      <Form
        {...form}
        form={form}
        onSubmit={hookFormSubmit(handleSubmit, onError)}
        className='space-y-5'
      >
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as TabKey)}
          className='w-full overflow-hidden rounded-xl border bg-card shadow-sm'
        >
          {/* Barra superior de botones con foto de perfil integrada */}
          <div className='border-b bg-muted/35'>
            {(hasVisibleAvatar || lookingUpAvatar) && (
              <div className='flex items-center justify-between gap-3 border-b border-border/60 bg-emerald-50/60 px-4 py-2 dark:bg-emerald-950/25'>
                <div className='flex min-w-0 items-center gap-2.5'>
                  <Avatar className='h-9 w-9 shrink-0 ring-2 ring-emerald-500/70 ring-offset-1'>
                    {hasVisibleAvatar ? (
                      <AvatarImage
                        src={effectiveAvatarUrl}
                        alt={watchedFirstName || watchedEmail}
                        onError={() => setAvatarBroken(true)}
                      />
                    ) : null}
                    <AvatarFallback className='bg-emerald-100 text-xs font-bold text-emerald-800'>
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className='min-w-0'>
                    <p className='truncate text-xs font-semibold text-foreground'>
                      {`${watchedFirstName} ${watchedLastName}`.trim() || watchedEmail || 'Nuevo usuario'}
                    </p>
                    <p className='truncate text-[11px] text-muted-foreground'>{watchedEmail}</p>
                  </div>
                </div>
                {lookingUpAvatar ? (
                  <Badge variant='outline' className='gap-1 text-[10px]'>
                    <RefreshCw className='h-3 w-3 animate-spin' />
                    Buscando foto...
                  </Badge>
                ) : (
                  <Badge
                    variant='outline'
                    className='gap-1 border-emerald-300 bg-emerald-100/80 text-[10px] font-semibold text-emerald-800'
                  >
                    <Sparkles className='h-3 w-3' />
                    Foto del correo
                  </Badge>
                )}
              </div>
            )}

            <TabsList className='grid h-auto min-h-12 w-full grid-cols-2 rounded-none bg-transparent p-1 sm:h-12 sm:grid-cols-4'>
              <TabsTrigger
                value='basic'
                type='button'
                className='gap-1.5 text-xs sm:text-sm data-[state=active]:bg-background data-[state=active]:text-emerald-800 data-[state=active]:shadow-sm'
              >
                {renderTabAvatarOrIcon(<UserIcon className='h-4 w-4 shrink-0' />)}
                <span>Básico</span>
              </TabsTrigger>
              <TabsTrigger
                value='personal'
                type='button'
                className='gap-1.5 text-xs sm:text-sm data-[state=active]:bg-background data-[state=active]:text-emerald-800 data-[state=active]:shadow-sm'
              >
                {renderTabAvatarOrIcon(<Globe className='h-4 w-4 shrink-0' />)}
                <span>Personal</span>
              </TabsTrigger>
              <TabsTrigger
                value='security'
                type='button'
                className='gap-1.5 text-xs sm:text-sm data-[state=active]:bg-background data-[state=active]:text-emerald-800 data-[state=active]:shadow-sm'
              >
                <Shield className='h-4 w-4 shrink-0' />
                <span>Seguridad</span>
              </TabsTrigger>
              <TabsTrigger
                value='permissions'
                type='button'
                className='gap-1.5 text-xs sm:text-sm data-[state=active]:bg-background data-[state=active]:text-emerald-800 data-[state=active]:shadow-sm'
              >
                <Key className='h-4 w-4 shrink-0' />
                <span>Permisos</span>
                {selectedRbacRoleIds.length > 0 && (
                  <Badge
                    variant='secondary'
                    className='ml-0.5 hidden h-4 px-1.5 text-[10px] sm:inline-flex'
                  >
                    {selectedRbacRoleIds.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
          </div>

          <div className='p-6'>
            {loadingFullUser && (
              <div className='mb-4 flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground'>
                <LoadingSpinner size='sm' />
                <span>Cargando datos completos del usuario...</span>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 1: BÁSICO                                                  */}
            {/* ============================================================== */}
            <TabsContent value='basic' className='mt-0 space-y-5'>
              <div className='flex items-center justify-between gap-3'>
                <div className='flex items-center gap-2 font-semibold text-green-700'>
                  <UserCircle className='h-5 w-5' />
                  <span>Información de Cuenta</span>
                </div>
                {watchedEmail && (
                  <div className='flex items-center gap-2'>
                    <Avatar className='h-8 w-8 shrink-0 border border-emerald-200 ring-1 ring-emerald-500/30'>
                      {hasVisibleAvatar ? (
                        <AvatarImage
                          src={effectiveAvatarUrl}
                          alt={watchedFirstName || watchedEmail}
                          onError={() => setAvatarBroken(true)}
                        />
                      ) : null}
                      <AvatarFallback className='bg-emerald-50 text-[11px] font-bold text-emerald-700'>
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    {lookingUpAvatar && (
                      <span className='inline-flex items-center gap-1 text-[11px] text-muted-foreground'>
                        <RefreshCw className='h-3 w-3 animate-spin text-emerald-600' />
                        Sincronizando...
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
                <FormField
                  control={form.control}
                  name='email'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Email Institucional *</FormLabel>
                      <FormControl>
                        <div className='relative'>
                          <Mail className='absolute left-3 top-3.5 h-4 w-4 text-muted-foreground' />
                          <Input
                            {...field}
                            type='email'
                            disabled={mode === 'edit'}
                            placeholder='ejemplo@frutossecos.co'
                            className='h-11 border-border/60 pl-10 focus:border-green-500 focus:ring-green-500'
                            data-testid='user-email-input'
                          />
                        </div>
                      </FormControl>
                      <FormDescription className='text-[11px]'>
                        La foto de perfil se toma automáticamente del correo sin necesidad de escogerla.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='username'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Nombre de Usuario</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder='ej. jperez'
                          className='h-11 border-border/60 focus:border-green-500 focus:ring-green-500'
                          data-testid='user-username-input'
                        />
                      </FormControl>
                      <FormDescription className='text-[11px]'>
                        Opcional. Mínimo 3 caracteres si se define.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
                <FormField
                  control={form.control}
                  name='first_name'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Nombres *</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder='Nombres'
                          className='h-11 border-border/60 focus:border-green-500 focus:ring-green-500'
                          data-testid='user-firstname-input'
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='last_name'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Apellidos</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder='Apellidos'
                          className='h-11 border-border/60 focus:border-green-500 focus:ring-green-500'
                          data-testid='user-lastname-input'
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {mode === 'create' && (
                <FormField
                  control={form.control}
                  name='new_password'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Contraseña Inicial (Opcional)</FormLabel>
                      <FormControl>
                        <div className='relative'>
                          <Lock className='absolute left-3 top-3.5 h-4 w-4 text-muted-foreground' />
                          <Input
                            {...field}
                            type='password'
                            placeholder='Dejar vacío para asignar clave temporal corporativa'
                            className='h-11 border-border/60 pl-10'
                          />
                        </div>
                      </FormControl>
                      <FormDescription className='text-[11px]'>
                        Mínimo 6 caracteres. Si se deja en blanco se asigna la contraseña temporal por defecto.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <Separator className='opacity-50' />

              <FormField
                control={form.control}
                name='enabled'
                render={({ field }) => (
                  <FormItem className='flex flex-row items-center justify-between rounded-lg border bg-muted/10 p-3.5 shadow-sm'>
                    <div className='space-y-0.5'>
                      <FormLabel className='text-sm font-medium'>Estado del Usuario</FormLabel>
                      <FormDescription className='text-xs'>
                        Habilitar acceso al sistema (desactivar bloquea el inicio de sesión)
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(Boolean(v))}
                        className='h-5 w-5 data-[state=checked]:border-green-600 data-[state=checked]:bg-green-600'
                        data-testid='user-enabled-checkbox'
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </TabsContent>

            {/* ============================================================== */}
            {/* TAB 2: PERSONAL                                                */}
            {/* ============================================================== */}
            <TabsContent value='personal' className='mt-0 space-y-5'>
              <div className='flex items-center gap-2 font-semibold text-green-700'>
                <Settings className='h-5 w-5' />
                <span>Configuración Personal y Foto de Perfil</span>
              </div>

              <div className='flex flex-col gap-4 rounded-xl border bg-muted/10 p-4 sm:flex-row sm:items-center'>
                <Avatar className='h-16 w-16 shrink-0 ring-2 ring-emerald-200 ring-offset-2'>
                  {hasVisibleAvatar ? (
                    <AvatarImage
                      src={effectiveAvatarUrl}
                      alt={watchedFirstName || watchedEmail}
                      onError={() => setAvatarBroken(true)}
                    />
                  ) : null}
                  <AvatarFallback className='bg-emerald-50 text-lg font-bold text-emerald-700'>
                    {initials}
                  </AvatarFallback>
                </Avatar>

                <div className='min-w-0 flex-1 space-y-1'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <p className='text-sm font-semibold text-foreground'>
                      Foto automática del correo
                    </p>
                    {lookingUpAvatar ? (
                      <Badge variant='outline' className='gap-1 text-[10px]'>
                        <RefreshCw className='h-3 w-3 animate-spin' />
                        Sincronizando...
                      </Badge>
                    ) : hasVisibleAvatar ? (
                      <Badge
                        variant='outline'
                        className='gap-1 border-emerald-300 bg-emerald-50 text-[10px] font-semibold text-emerald-800'
                      >
                        <Sparkles className='h-3 w-3' />
                        Vinculada al correo
                      </Badge>
                    ) : (
                      <Badge variant='outline' className='text-[10px] text-muted-foreground'>
                        Iniciales automáticas
                      </Badge>
                    )}
                  </div>
                  <p className='text-xs text-muted-foreground'>
                    {hasVisibleAvatar
                      ? `Se muestra automáticamente la foto asociada a ${watchedEmail || 'este correo'}.`
                      : 'Se intenta cargar automáticamente la foto pública del correo; si el proveedor (como Gmail) la mantiene privada, se muestran las iniciales del usuario.'}
                  </p>
                </div>
              </div>

              <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
                <FormField
                  control={form.control}
                  name='language'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Idioma</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || 'es'}>
                        <FormControl>
                          <SelectTrigger className='h-10 border-border/60'>
                            <SelectValue placeholder='Seleccionar idioma' />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value='es'>Español (Colombia)</SelectItem>
                          <SelectItem value='en'>English (US)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='time_zone'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Zona Horaria</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || 'America/Bogota'}>
                        <FormControl>
                          <SelectTrigger className='h-10 border-border/60'>
                            <SelectValue placeholder='Seleccionar zona horaria' />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value='America/Bogota'>Bogotá (UTC-5)</SelectItem>
                          <SelectItem value='America/Lima'>Lima (UTC-5)</SelectItem>
                          <SelectItem value='America/Mexico_City'>Ciudad de México (UTC-6)</SelectItem>
                          <SelectItem value='America/New_York'>New York (UTC-5)</SelectItem>
                          <SelectItem value='UTC'>UTC (Universal)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
                <FormField
                  control={form.control}
                  name='phone'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Teléfono Fijo</FormLabel>
                      <FormControl>
                        <div className='relative'>
                          <Phone className='absolute left-3 top-3 h-4 w-4 text-muted-foreground' />
                          <Input
                            {...field}
                            placeholder='+57 601 000 0000'
                            className='h-10 border-border/60 pl-10'
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='mobile_no'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Celular / WhatsApp</FormLabel>
                      <FormControl>
                        <div className='relative'>
                          <Smartphone className='absolute left-3 top-3 h-4 w-4 text-muted-foreground' />
                          <Input
                            {...field}
                            placeholder='+57 300 000 0000'
                            className='h-10 border-border/60 pl-10'
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className='grid grid-cols-1 gap-5 md:grid-cols-3'>
                <FormField
                  control={form.control}
                  name='gender'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Género</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || 'none'}>
                        <FormControl>
                          <SelectTrigger className='h-10 border-border/60'>
                            <SelectValue placeholder='Seleccionar' />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value='none'>Sin especificar</SelectItem>
                          <SelectItem value='Male'>Masculino</SelectItem>
                          <SelectItem value='Female'>Femenino</SelectItem>
                          <SelectItem value='Other'>Otro</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='birth_date'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='flex items-center gap-1.5 text-foreground/75'>
                        <Calendar className='h-3.5 w-3.5 text-muted-foreground' />
                        Fecha de Nacimiento
                      </FormLabel>
                      <FormControl>
                        <Input {...field} type='date' className='h-10 border-border/60' />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='location'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Ubicación / Sede</FormLabel>
                      <FormControl>
                        <div className='relative'>
                          <MapPin className='absolute left-3 top-3 h-4 w-4 text-muted-foreground' />
                          <Input
                            {...field}
                            placeholder='Ciudad, Planta o Punto'
                            className='h-10 border-border/60 pl-10'
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name='bio'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className='text-foreground/75'>Notas / Cargo</FormLabel>
                    <FormControl>
                      <textarea
                        {...field}
                        rows={2}
                        placeholder='Ej. Jefe de turno planta de tostado, extensión 104...'
                        className='flex min-h-[72px] w-full rounded-md border border-border/60 bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500'
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </TabsContent>

            {/* ============================================================== */}
            {/* TAB 3: SEGURIDAD                                               */}
            {/* ============================================================== */}
            <TabsContent value='security' className='mt-0 space-y-5'>
              <div className='flex items-center gap-2 font-semibold text-green-700'>
                <Shield className='h-5 w-5' />
                <span>Seguridad, Contraseña y Restricciones</span>
              </div>

              <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                <FormField
                  control={form.control}
                  name='two_factor_auth'
                  render={({ field }) => (
                    <FormItem className='flex flex-row items-center justify-between rounded-lg border bg-muted/5 p-4 shadow-sm'>
                      <div className='space-y-0.5'>
                        <FormLabel className='text-sm font-semibold'>Autenticación 2FA</FormLabel>
                        <FormDescription className='text-xs'>
                          Requiere verificación adicional al iniciar sesión
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(Boolean(v))}
                          className='h-5 w-5 data-[state=checked]:border-green-600 data-[state=checked]:bg-green-600'
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='bypass_restrict_ip_check_if_2fa'
                  render={({ field }) => (
                    <FormItem className='flex flex-row items-center justify-between rounded-lg border bg-muted/5 p-4 shadow-sm'>
                      <div className='space-y-0.5'>
                        <FormLabel className='text-sm font-semibold'>Bypass IP con 2FA</FormLabel>
                        <FormDescription className='text-xs'>
                          Permitir acceso desde cualquier IP si usa 2FA
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Checkbox
                          checked={Boolean(field.value)}
                          onCheckedChange={(v) => field.onChange(Boolean(v))}
                          className='h-5 w-5 data-[state=checked]:border-green-600 data-[state=checked]:bg-green-600'
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <div className='grid grid-cols-1 gap-5 md:grid-cols-3'>
                <FormField
                  control={form.control}
                  name='simultaneous_sessions'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-foreground/75'>Sesiones Simultáneas</FormLabel>
                      <FormControl>
                        <Input
                          type='number'
                          min={1}
                          max={10}
                          value={field.value ?? 1}
                          onChange={(e) => field.onChange(Number(e.target.value) || 1)}
                          className='h-10 border-border/60'
                        />
                      </FormControl>
                      <FormDescription className='text-[11px]'>Entre 1 y 10 dispositivos</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='login_after'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='flex items-center gap-1.5 text-foreground/75'>
                        <Clock className='h-3.5 w-3.5 text-green-600' />
                        Acceso desde
                      </FormLabel>
                      <FormControl>
                        <Input {...field} type='time' className='h-10 border-border/60' />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='login_before'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='flex items-center gap-1.5 text-foreground/75'>
                        <Clock className='h-3.5 w-3.5 text-green-600' />
                        Acceso hasta
                      </FormLabel>
                      <FormControl>
                        <Input {...field} type='time' className='h-10 border-border/60' />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name='restrict_ip'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className='text-foreground/75'>Restricción de IP (Whitelist)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder='Ej. 192.168.1.0/24, 10.0.0.1 (vacío = sin restricción)'
                        className='h-10 border-border/60'
                      />
                    </FormControl>
                    <FormDescription className='text-[11px]'>
                      Separa múltiples IPs o rangos CIDR por coma.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Separator className='opacity-50' />

              <div className='rounded-xl border bg-muted/15 p-4 space-y-3'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <div>
                    <p className='text-sm font-semibold text-foreground'>Gestión de Contraseña</p>
                    <p className='text-xs text-muted-foreground'>
                      {mode === 'edit'
                        ? 'Asigna una nueva contraseña directamente al guardar o envía enlace de restablecimiento.'
                        : 'Define la contraseña inicial del usuario (opcional).'}
                    </p>
                  </div>
                  {mode === 'edit' && (
                    <Button
                      type='button'
                      size='sm'
                      variant='outline'
                      disabled={resettingPassword}
                      onClick={handleResetPasswordAction}
                      className='gap-1.5 text-xs'
                    >
                      <RefreshCw className={cn('h-3.5 w-3.5', resettingPassword && 'animate-spin')} />
                      {resettingPassword ? 'Enviando...' : 'Restablecer por correo'}
                    </Button>
                  )}
                </div>

                <FormField
                  control={form.control}
                  name='new_password'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className='text-xs text-foreground/75'>
                        {mode === 'edit' ? 'Nueva Contraseña (opcional)' : 'Contraseña Inicial (opcional)'}
                      </FormLabel>
                      <FormControl>
                        <div className='relative'>
                          <Lock className='absolute left-3 top-3 h-4 w-4 text-muted-foreground' />
                          <Input
                            {...field}
                            type='password'
                            placeholder='Mínimo 6 caracteres (dejar vacío para no cambiar)'
                            className='h-10 border-border/60 pl-10'
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </TabsContent>

            {/* ============================================================== */}
            {/* TAB 4: PERMISOS (ROLES RBAC POSTGRESQL)                        */}
            {/* ============================================================== */}
            <TabsContent value='permissions' className='mt-0 space-y-5'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-2 font-semibold text-green-700'>
                  <Key className='h-5 w-5' />
                  <span>Roles y Control de Acceso (RBAC)</span>
                </div>
                <Badge variant='outline' className='border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px]'>
                  {selectedRbacRoleIds.length} rol(es) asignado(s)
                </Badge>
              </div>

              <p className='text-xs text-muted-foreground'>
                Selecciona los roles del ERP para este usuario. Los permisos de menú y módulos se aplican automáticamente desde el árbol dinámico RBAC; los permisos técnicos del sistema se gestionan internamente.
              </p>

              {loadingRbacRoles ? (
                <div className='flex flex-col items-center justify-center rounded-xl border border-dashed py-10 text-muted-foreground'>
                  <LoadingSpinner size='md' className='mb-2' />
                  <span className='text-xs'>Cargando roles del ERP...</span>
                </div>
              ) : rbacRoles.length === 0 ? (
                <div className='rounded-xl border border-dashed bg-amber-50/50 p-6 text-center text-xs text-amber-800'>
                  No se pudieron cargar los roles RBAC o no hay roles activos registrados.
                </div>
              ) : (
                <div className='grid grid-cols-1 gap-3 md:grid-cols-2'>
                  {rbacRoles.map((role) => {
                    const checked = selectedRbacRoleIds.includes(role.id);
                    const isPrimary = checked && primaryRbacRoleId === role.id;
                    const id = `rbac-role-${role.id}`;

                    return (
                      <div
                        key={role.id}
                        className={cn(
                          'flex items-start gap-3 rounded-xl border p-3.5 transition-all',
                          checked
                            ? 'border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-500/40 dark:bg-emerald-950/25'
                            : 'border-border/70 bg-card hover:border-emerald-300 hover:bg-muted/20'
                        )}
                      >
                        <Checkbox
                          id={id}
                          checked={checked}
                          onCheckedChange={(v) => toggleRbacRole(role.id, Boolean(v))}
                          className='mt-0.5 h-4 w-4 data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600'
                        />
                        <div className='min-w-0 flex-1 space-y-1'>
                          <div className='flex flex-wrap items-center justify-between gap-1.5'>
                            <Label
                              htmlFor={id}
                              className='cursor-pointer text-sm font-semibold text-foreground'
                            >
                              {role.name}
                            </Label>
                            <Badge variant='outline' className='font-mono text-[10px]'>
                              {role.code}
                            </Badge>
                          </div>
                          {role.description && (
                            <p className='text-[11px] leading-snug text-muted-foreground'>
                              {role.description}
                            </p>
                          )}
                          {checked && (
                            <div className='pt-1'>
                              {isPrimary ? (
                                <span className='inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800'>
                                  <CheckCircle2 className='h-3 w-3' />
                                  Rol principal
                                </span>
                              ) : (
                                <button
                                  type='button'
                                  onClick={() => setPrimaryRbacRoleId(role.id)}
                                  className='text-[11px] font-medium text-emerald-700 underline-offset-2 hover:underline'
                                >
                                  Marcar como rol principal
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </div>
        </Tabs>

        {/* Botones de acción del modal */}
        <div className='flex items-center justify-between border-t border-dashed pt-4'>
          <p className='flex items-center text-[11px] italic text-muted-foreground'>
            <Shield className='mr-1.5 h-3.5 w-3.5 opacity-60' />
            * Campos obligatorios sincronizados con ERPNext y RBAC
          </p>
          <div className='flex gap-3'>
            <Button
              type='button'
              variant='ghost'
              onClick={onCancel}
              disabled={isBusy}
              className='h-10 px-5 rounded-lg text-muted-foreground hover:bg-muted'
              data-testid='cancel-button'
            >
              Cancelar
            </Button>
            <Button
              type='submit'
              disabled={isBusy}
              className={cn(
                'h-10 px-7 rounded-lg font-bold shadow-md transition-all active:scale-95',
                mode === 'create'
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-green-700 hover:bg-green-800'
              )}
              data-testid='submit-button'
            >
              {isBusy && <LoadingSpinner size='sm' className='mr-2' />}
              {mode === 'create' ? 'Crear Usuario' : 'Guardar Cambios'}
            </Button>
          </div>
        </div>
      </Form>
    </div>
  );
};

export default UserForm;
