'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { User, UserFilters } from '@/types/user.types';
import { userManagementApi } from '@/services/api/user-management.api';
import {
  rbacMenuApi,
  type RbacRoleItem,
  type ErpUserRoleRow,
} from '@/services/api/rbac-menu.api';
import { notifyRbacMenuUpdated } from '@/hooks/use-dynamic-menu';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  Button,
  Input,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  LoadingSpinner,
  Alert,
  AlertDescription,
  Checkbox,
} from '@/components/ui';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Search,
  Filter,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Shield,
  X,
  Download,
  KeyRound,
  Copy,
  Check,
  Mail,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react';
import { fetchClient } from '@/lib/api/fetch-client';
import { downloadCsv } from '@/lib/export-csv';
import { toast } from 'sonner';

interface UserListProps {
  onUserSelect?: (user: User) => void;
  onUserEdit?: (user: User) => void;
  onUserDelete?: (user: User) => void;
  showActions?: boolean;
  className?: string;
}

function isProtectedSystemUser(email?: string): boolean {
  const e = (email || '').toLowerCase();
  return e === 'administrator' || e === 'guest' || e === 'admin@example.com' || e === 'guest@example.com';
}

export const UserList: React.FC<UserListProps> = ({
  onUserEdit,
  onUserDelete,
  showActions = true,
  className = '',
}) => {
  const { t } = useTranslation('userList');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState<number>(0);

  // Roles dinámicos desde PostgreSQL RBAC
  const [rbacRoles, setRbacRoles] = useState<RbacRoleItem[]>([]);
  const [rbacUsersMap, setRbacUsersMap] = useState<Record<string, ErpUserRoleRow>>({});

  // Modal Cambiar Rol RBAC
  const [roleModalUser, setRoleModalUser] = useState<User | null>(null);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);

  // Modal Eliminar Usuario
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');

  // Filtros y paginación
  const [searchInput, setSearchInput] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [roleFilterCode, setRoleFilterCode] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const requestSeqRef = useRef<number>(0);

  // Estado modal de recuperación de clave asistida por Administrador
  const [recoveryTarget, setRecoveryTarget] = useState<User | null>(null);
  const [recoveryMode, setRecoveryMode] = useState<'code' | 'temp'>('code');
  const [recoveryLoading, setRecoveryLoading] = useState<boolean>(false);
  const [generatedCodeInfo, setGeneratedCodeInfo] = useState<{
    recoveryCode: string;
    expiresInMinutes: number;
    deliveredByEmail: boolean;
    message: string;
  } | null>(null);
  const [tempPassword, setTempPassword] = useState<string>('');
  const [showTempPassword, setShowTempPassword] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const generateStrongTempPassword = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const symbols = '#@!$';
    const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
    const pwd = `Mc${pick(symbols)}${pick(digits)}${pick(digits)}${pick(digits)}${pick(upper)}${pick(lower)}${pick(lower)}`;
    setTempPassword(pwd);
    setShowTempPassword(true);
  };

  const openRecoveryModal = (user: User) => {
    setRecoveryTarget(user);
    setRecoveryMode('code');
    setGeneratedCodeInfo(null);
    setTempPassword('');
    setCopiedKey(null);
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success('Copiado al portapapeles');
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error('No se pudo copiar automáticamente; selecciona y copia manualmente.');
    }
  };

  const handleGenerateRecoveryCode = async () => {
    if (!recoveryTarget) return;
    setRecoveryLoading(true);
    try {
      const res = await fetchClient<any>('/auth/admin/recovery-code', {
        method: 'POST',
        body: JSON.stringify({ email: recoveryTarget.email }),
      });
      const info = res?.data;
      if (info?.recoveryCode) {
        setGeneratedCodeInfo({
          recoveryCode: info.recoveryCode,
          expiresInMinutes: info.expiresInMinutes || 15,
          deliveredByEmail: Boolean(info.deliveredByEmail),
          message: info.message || 'Código generado correctamente.',
        });
        toast.success(
          info.deliveredByEmail
            ? 'Código de recuperación enviado por correo'
            : 'Código de recuperación generado para entrega directa',
        );
      }
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo generar el código de recuperación');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleSaveTemporaryPassword = async () => {
    if (!recoveryTarget) return;
    const pwd = tempPassword.trim();
    if (pwd.length < 6) {
      toast.error('La contraseña temporal debe tener al menos 6 caracteres');
      return;
    }
    setRecoveryLoading(true);
    try {
      const res = await fetchClient<any>('/auth/admin/temporary-password', {
        method: 'POST',
        body: JSON.stringify({
          email: recoveryTarget.email,
          newPassword: pwd,
        }),
      });
      toast.success(
        res?.data?.message || `Contraseña temporal asignada para ${recoveryTarget.email}`,
      );
      setRecoveryTarget(null);
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo asignar la contraseña temporal');
    } finally {
      setRecoveryLoading(false);
    }
  };

  // Debounce de búsqueda para evitar race conditions al escribir
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    loadRbacRolesData();
  }, []);

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, statusFilter, roleFilterCode, currentPage, pageSize]);

  const loadRbacRolesData = async () => {
    try {
      const [rolesList, userRolesRes] = await Promise.all([
        rbacMenuApi.getRoles(),
        rbacMenuApi.getUserRoles(),
      ]);
      setRbacRoles(rolesList.filter((r) => r.isActive));
      const map: Record<string, ErpUserRoleRow> = {};
      for (const row of userRolesRes?.users || []) {
        map[row.email.toLowerCase()] = row;
      }
      setRbacUsersMap(map);
    } catch {
      // Si el usuario actual no tiene permiso RBAC admin, no bloquear la tabla
    }
  };

  const loadUsers = async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);

    try {
      const isRoleFiltered = roleFilterCode !== 'all';
      const queryFilters: UserFilters = {
        search: debouncedSearch || undefined,
        enabled: statusFilter === 'all' ? undefined : statusFilter === 'enabled',
        limit: isRoleFiltered ? 500 : pageSize,
        offset: isRoleFiltered ? 0 : (currentPage - 1) * pageSize,
      };

      const response = await userManagementApi.getUsers(queryFilters);
      if (seq !== requestSeqRef.current) return; // Ignorar respuesta vieja

      const list: User[] = Array.isArray(response?.data)
        ? response.data
        : Array.isArray((response as any)?.data?.data)
          ? (response as any).data.data
          : [];
      const totalCount =
        typeof response?.total === 'number'
          ? response.total
          : typeof (response as any)?.data?.total === 'number'
            ? (response as any).data.total
            : list.length;

      setUsers(list);
      setTotal(totalCount);
    } catch {
      if (seq !== requestSeqRef.current) return;
      setError(t('errors.network', 'Error de red al cargar usuarios'));
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  };

  const handleStatusFilter = (value: string) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  const handleRoleFilter = (value: string) => {
    setRoleFilterCode(value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (value: string) => {
    const nextSize = Number(value) || 10;
    setPageSize(nextSize);
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setRoleFilterCode('all');
    setCurrentPage(1);
  };

  const getRbacRolesForUser = (user: User) => {
    const byEmail = rbacUsersMap[(user.email || '').toLowerCase()];
    if (byEmail?.roles?.length) return byEmail.roles;
    if (user.username) {
      const byUsername = rbacUsersMap[user.username.toLowerCase()];
      if (byUsername?.roles?.length) return byUsername.roles;
    }
    return [];
  };

  const openRoleModal = (user: User) => {
    const current = getRbacRolesForUser(user);
    setRoleModalUser(user);
    setSelectedRoleIds(current.map((r) => r.id));
  };

  const toggleRoleSelection = (roleId: string, checked: boolean) => {
    setSelectedRoleIds((prev) =>
      checked ? Array.from(new Set([...prev, roleId])) : prev.filter((id) => id !== roleId)
    );
  };

  const handleSaveUserRoles = async () => {
    if (!roleModalUser) return;
    setSavingRoles(true);
    try {
      const targetKey =
        roleModalUser.username?.toLowerCase() === 'administrator'
          ? 'Administrator'
          : roleModalUser.email;
      await rbacMenuApi.assignUserRoles(targetKey, {
        roleIds: selectedRoleIds,
        primaryRoleId: selectedRoleIds[0],
      });
      toast.success(`Roles RBAC actualizados para ${roleModalUser.email}`);
      setRoleModalUser(null);
      await loadRbacRolesData();
      notifyRbacMenuUpdated();
    } catch (err: any) {
      toast.error(err?.message || 'Error al guardar roles RBAC');
    } finally {
      setSavingRoles(false);
    }
  };

  const roleFilteredUsers = useMemo(() => {
    if (roleFilterCode === 'all') return users;
    return users.filter((u) =>
      getRbacRolesForUser(u).some((r) => r.code === roleFilterCode)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, roleFilterCode, rbacUsersMap]);

  const effectiveTotal = roleFilterCode === 'all' ? total : roleFilteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(effectiveTotal / pageSize));

  const visibleUsers = useMemo(() => {
    if (roleFilterCode === 'all') return roleFilteredUsers;
    const start = (currentPage - 1) * pageSize;
    return roleFilteredUsers.slice(start, start + pageSize);
  }, [roleFilteredUsers, roleFilterCode, currentPage, pageSize]);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, currentPage - Math.floor(maxButtons / 2));
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    const nums: number[] = [];
    for (let i = start; i <= end; i += 1) nums.push(i);
    return nums;
  }, [currentPage, totalPages]);

  const handlePageChange = (page: number) => {
    const clamped = Math.max(1, Math.min(totalPages, page));
    if (clamped !== currentPage) {
      setCurrentPage(clamped);
    }
  };

  const hasActiveFilters = Boolean(
    searchInput.trim() || statusFilter !== 'all' || roleFilterCode !== 'all'
  );

  const getStatusBadge = (enabled: boolean) =>
    enabled ? (
      <Badge variant='outline' className='border-emerald-300 bg-emerald-50 text-emerald-700'>
        Activo
      </Badge>
    ) : (
      <Badge variant='outline' className='border-slate-300 bg-slate-100 text-slate-600'>
        Inactivo
      </Badge>
    );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = searchInput.trim();
    if (next === debouncedSearch && currentPage === 1) {
      loadUsers();
    } else {
      setDebouncedSearch(next);
      setCurrentPage(1);
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      <div className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <form onSubmit={handleSearchSubmit} className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
            <div className='relative min-w-0 flex-1 sm:max-w-sm'>
              <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400' />
              <Input
                type='text'
                name='user-list-search'
                autoComplete='off'
                value={searchInput}
                placeholder='Buscar por email, nombre o usuario...'
                onChange={(e) => setSearchInput(e.target.value)}
                className='h-9 border-slate-200 bg-white pl-9 pr-8 text-xs'
                data-testid='email-search-input'
              />
              {searchInput && (
                <button
                  type='button'
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                    setCurrentPage(1);
                  }}
                  aria-label='Limpiar búsqueda'
                  className='absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700'
                >
                  <X className='h-4 w-4' />
                </button>
              )}
            </div>
            <Button
              type='submit'
              size='sm'
              disabled={loading}
              className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
            >
              <Search className='h-3.5 w-3.5' />
              Buscar
            </Button>
          </form>

          <div className='flex flex-wrap items-center gap-1.5'>
            <FilterToggleButton
              open={showFilters}
              onToggle={() => setShowFilters((v) => !v)}
              hasSearch={Boolean(searchInput.trim())}
              activeCount={(statusFilter !== 'all' ? 1 : 0) + (roleFilterCode !== 'all' ? 1 : 0)}
              onClear={handleClearFilters}
            />
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-9 gap-1.5 border-slate-200 bg-white text-xs text-slate-700 hover:bg-slate-50'
              disabled={loading || visibleUsers.length === 0}
              onClick={() => {
                const headers = ['Nombre', 'Correo', 'Usuario', 'Estado', 'Roles Asignados'];
                const rows = visibleUsers.map((u) => {
                  const roles = getRbacRolesForUser(u)
                    .map((r) => r.name)
                    .join(', ');
                  return [
                    `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.full_name || u.email,
                    u.email,
                    u.username || '',
                    u.enabled ? 'Activo' : 'Inactivo',
                    roles || 'Sin rol',
                  ];
                });
                const stamp = new Date().toISOString().slice(0, 10);
                downloadCsv(`usuarios-manis-castle-${stamp}.csv`, headers, rows);
                toast.success(`Exportados ${visibleUsers.length} usuario(s) a Excel (CSV)`);
              }}
              title='Descargar listado actual de usuarios en Excel (CSV)'
            >
              <Download className='h-3.5 w-3.5' />
              Exportar Excel
            </Button>
          </div>
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2 lg:max-w-xl'>
            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Estado</span>
              <Select value={statusFilter} onValueChange={handleStatusFilter}>
                <SelectTrigger className='h-9 w-full border-slate-200 bg-white text-xs'>
                  <SelectValue placeholder='Estado' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>Todos</SelectItem>
                  <SelectItem value='enabled'>Activos</SelectItem>
                  <SelectItem value='disabled'>Inactivos</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Rol RBAC</span>
              <Select value={roleFilterCode} onValueChange={handleRoleFilter}>
                <SelectTrigger className='h-9 w-full border-slate-200 bg-white text-xs'>
                  <SelectValue placeholder='Rol RBAC' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>Todos los Roles</SelectItem>
                  {rbacRoles.map((role) => (
                    <SelectItem key={role.id} value={role.code}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      {error && (
        <Alert variant='destructive'>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className='overflow-x-auto rounded-xl border border-emerald-950/10 bg-white text-card-foreground shadow-xs'>
        {loading ? (
          <div className='flex justify-center py-20' data-testid='loading-spinner'>
            <LoadingSpinner size='lg' />
          </div>
        ) : (
          <Table>
            <TableHeader className='bg-muted/50'>
              <TableRow>
                <TableHead className='w-[220px] text-[10px] font-semibold uppercase tracking-wider text-foreground'>
                  Usuario / Email
                </TableHead>
                <TableHead className='text-[10px] font-semibold uppercase tracking-wider text-foreground'>
                  Username
                </TableHead>
                <TableHead className='text-[10px] font-semibold uppercase tracking-wider text-foreground'>
                  Estado
                </TableHead>
                <TableHead className='text-[10px] font-semibold uppercase tracking-wider text-foreground'>
                  Roles Asignados (RBAC)
                </TableHead>
                <TableHead className='text-right text-[10px] font-semibold uppercase tracking-wider text-foreground'>
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className='h-28 text-center text-muted-foreground'>
                    <div className='flex flex-col items-center justify-center gap-2'>
                      <span>No se encontraron usuarios con los filtros aplicados.</span>
                      {hasActiveFilters && (
                        <Button variant='outline' size='sm' onClick={handleClearFilters}>
                          Limpiar filtros y ver todos
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                visibleUsers.map((user) => {
                  const assignedRbacRoles = getRbacRolesForUser(user);
                  const isProtected = isProtectedSystemUser(user.email) || isProtectedSystemUser(user.username);
                  const displayName =
                    user.username?.toLowerCase() === 'administrator' &&
                    `${user.first_name || ''} ${user.last_name || ''}`.trim().toLowerCase() === 'test update'
                      ? 'Administrador'
                      : `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;

                  return (
                    <TableRow
                      key={user.email}
                      className='group transition-colors hover:bg-muted/30'
                    >
                      <TableCell>
                        <div className='flex items-center gap-2.5'>
                          <Avatar className='h-8 w-8 shrink-0 border border-emerald-200/70'>
                            {user.user_image ? (
                              <AvatarImage src={user.user_image} alt={displayName} />
                            ) : null}
                            <AvatarFallback className='bg-emerald-50 text-[11px] font-semibold text-emerald-700'>
                              {displayName
                                .split(/\s+/)
                                .slice(0, 2)
                                .map((p) => p.charAt(0).toUpperCase())
                                .join('') || 'U'}
                            </AvatarFallback>
                          </Avatar>
                          <div className='flex min-w-0 flex-col'>
                            <span className='truncate font-medium text-foreground'>{displayName}</span>
                            <span className='truncate text-xs text-muted-foreground'>{user.email}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {user.username ? (
                          <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground'>
                            @{user.username}
                          </code>
                        ) : (
                          <span className='text-[10px] italic text-muted-foreground'>No definido</span>
                        )}
                      </TableCell>
                      <TableCell>{getStatusBadge(Boolean(user.enabled))}</TableCell>
                      <TableCell>
                        <div className='flex max-w-[240px] flex-wrap gap-1'>
                          {assignedRbacRoles.length > 0 ? (
                            assignedRbacRoles.map((role) => (
                              <Badge
                                key={role.id}
                                variant='outline'
                                className='h-5 border-emerald-300 bg-emerald-50 px-1.5 text-[10px] text-emerald-800'
                              >
                                {role.name}
                              </Badge>
                            ))
                          ) : (
                            <span className='text-xs italic text-muted-foreground'>
                              Solo Lectura (default)
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className='text-right'>
                        {showActions && (
                          <div className='inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap'>
                            <Button
                              type='button'
                              variant='outline'
                              size='sm'
                              className='h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium'
                              onClick={() => onUserEdit?.(user)}
                              title='Actualizar datos del usuario'
                            >
                              <Edit className='h-3.5 w-3.5' />
                              Actualizar
                            </Button>
                            <Button
                              type='button'
                              variant='outline'
                              size='sm'
                              className='h-8 gap-1.5 rounded-lg border-emerald-300 bg-emerald-50/70 px-2.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900'
                              onClick={() => openRoleModal(user)}
                              title='Asignar o cambiar rol RBAC'
                            >
                              <Shield className='h-3.5 w-3.5' />
                              Rol
                            </Button>
                            <Button
                              type='button'
                              variant='outline'
                              size='sm'
                              className='h-8 gap-1.5 rounded-lg border-amber-300 bg-amber-50/70 px-2.5 text-xs font-medium text-amber-900 hover:bg-amber-100'
                              onClick={() => openRecoveryModal(user)}
                              title='Generar código de recuperación o asignar contraseña temporal'
                            >
                              <KeyRound className='h-3.5 w-3.5' />
                              Clave
                            </Button>
                            {!isProtected && (
                              <Button
                                type='button'
                                variant='destructive'
                                size='sm'
                                className='h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium'
                                onClick={() => {
                                  setDeleteTarget(user);
                                  setDeleteConfirmEmail('');
                                }}
                                title='Eliminar usuario'
                              >
                                <Trash2 className='h-3.5 w-3.5' />
                                Eliminar
                              </Button>
                            )}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {effectiveTotal > 0 && (
        <div className='flex flex-col items-center justify-between gap-2.5 rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 shadow-xs sm:flex-row sm:px-4 dark:bg-card'>
          <div className='flex flex-wrap items-center gap-3 text-xs text-muted-foreground'>
            <span>
              Mostrando{' '}
              <strong className='text-foreground'>
                {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, effectiveTotal)}
              </strong>{' '}
              de <strong className='text-foreground'>{effectiveTotal}</strong> usuarios
            </span>
            <div className='flex items-center gap-1.5'>
              <span>Filas:</span>
              <Select value={String(pageSize)} onValueChange={handlePageSizeChange}>
                <SelectTrigger className='h-8 w-[72px] bg-background text-xs'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='5'>5</SelectItem>
                  <SelectItem value='10'>10</SelectItem>
                  <SelectItem value='20'>20</SelectItem>
                  <SelectItem value='50'>50</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className='flex items-center gap-1'>
            <Button
              variant='outline'
              size='sm'
              className='h-8 w-8 p-0'
              onClick={() => handlePageChange(1)}
              disabled={currentPage === 1 || loading}
              title='Primera página'
            >
              <ChevronsLeft className='h-4 w-4' />
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-8 w-8 p-0'
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1 || loading}
              title='Página anterior'
            >
              <ChevronLeft className='h-4 w-4' />
            </Button>

            {pageNumbers.map((num) => (
              <Button
                key={num}
                variant={num === currentPage ? 'default' : 'outline'}
                size='sm'
                className={`h-8 min-w-8 px-2 text-xs ${
                  num === currentPage ? 'bg-emerald-600 hover:bg-emerald-700' : ''
                }`}
                onClick={() => handlePageChange(num)}
                disabled={loading}
              >
                {num}
              </Button>
            ))}

            <Button
              variant='outline'
              size='sm'
              className='h-8 w-8 p-0'
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= totalPages || loading}
              title='Página siguiente'
            >
              <ChevronRight className='h-4 w-4' />
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-8 w-8 p-0'
              onClick={() => handlePageChange(totalPages)}
              disabled={currentPage >= totalPages || loading}
              title='Última página'
            >
              <ChevronsRight className='h-4 w-4' />
            </Button>
          </div>
        </div>
      )}

      {/* Modal Cambiar Roles RBAC */}
      <Dialog open={Boolean(roleModalUser)} onOpenChange={(open) => !open && setRoleModalUser(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2'>
              <Shield className='h-5 w-5 text-emerald-600' />
              Asignar / Cambiar Roles RBAC
            </DialogTitle>
            <DialogDescription>
              Selecciona los roles de menú dinámico para{' '}
              <strong>{roleModalUser?.email}</strong>. Los cambios se aplican al instante.
            </DialogDescription>
          </DialogHeader>

          <div className='grid grid-cols-1 gap-2 py-2 sm:grid-cols-2'>
            {rbacRoles.map((role) => {
              const checked = selectedRoleIds.includes(role.id);
              return (
                <label
                  key={role.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-md border p-2.5 text-sm transition ${
                    checked ? 'border-emerald-500 bg-emerald-50 font-medium' : 'hover:bg-muted/40'
                  }`}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(v) => toggleRoleSelection(role.id, Boolean(v))}
                  />
                  <div className='min-w-0'>
                    <div className='truncate'>{role.name}</div>
                    <div className='font-mono text-[10px] text-muted-foreground'>{role.code}</div>
                  </div>
                </label>
              );
            })}
          </div>

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button variant='outline' onClick={() => setRoleModalUser(null)} disabled={savingRoles}>
              Cancelar
            </Button>
            <Button onClick={handleSaveUserRoles} disabled={savingRoles}>
              {savingRoles ? 'Guardando...' : 'Guardar Roles'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar Usuario con Confirmación */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='text-red-700'>Eliminar Usuario</DialogTitle>
            <DialogDescription>
              Esta acción eliminará al usuario <strong>{deleteTarget?.email}</strong> en el sistema.
              Escribe su correo exacto para confirmar:
            </DialogDescription>
          </DialogHeader>

          {deleteTarget && (
            <div className='space-y-2 py-1'>
              <div className='rounded-md border border-red-200 bg-red-50/70 p-2 text-xs text-red-900'>
                Confirmar correo:{' '}
                <span className='select-all font-mono font-bold'>{deleteTarget.email}</span>
              </div>
              <Input
                placeholder={deleteTarget.email}
                value={deleteConfirmEmail}
                onChange={(e) => setDeleteConfirmEmail(e.target.value)}
                autoComplete='off'
              />
            </div>
          )}

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button variant='outline' onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant='destructive'
              disabled={!deleteTarget || deleteConfirmEmail.trim() !== deleteTarget.email}
              onClick={() => {
                if (deleteTarget) {
                  onUserDelete?.(deleteTarget);
                  setDeleteTarget(null);
                }
              }}
            >
              <Trash2 className='mr-1.5 h-4 w-4' />
              Confirmar Eliminación
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Recuperación de Clave asistida por Administrador */}
      <Dialog
        open={Boolean(recoveryTarget)}
        onOpenChange={(open) => {
          if (!open) setRecoveryTarget(null);
        }}
      >
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2'>
              <KeyRound className='h-5 w-5 text-amber-700' />
              Recuperar Clave de Usuario
            </DialogTitle>
            <DialogDescription>
              Usuario:{' '}
              <span className='font-medium text-foreground'>
                {recoveryTarget?.email}
              </span>
              . Genera un código de 6 dígitos o asigna una contraseña temporal y desbloquea la cuenta.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-4 py-1'>
            <div className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-1'>
              <Button
                type='button'
                size='sm'
                variant={recoveryMode === 'code' ? 'default' : 'ghost'}
                className={
                  recoveryMode === 'code'
                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                    : 'text-muted-foreground'
                }
                onClick={() => setRecoveryMode('code')}
              >
                <Mail className='mr-1.5 h-3.5 w-3.5' />
                Código de 6 dígitos
              </Button>
              <Button
                type='button'
                size='sm'
                variant={recoveryMode === 'temp' ? 'default' : 'ghost'}
                className={
                  recoveryMode === 'temp'
                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                    : 'text-muted-foreground'
                }
                onClick={() => {
                  setRecoveryMode('temp');
                  if (!tempPassword) generateStrongTempPassword();
                }}
              >
                <KeyRound className='mr-1.5 h-3.5 w-3.5' />
                Clave temporal directa
              </Button>
            </div>

            {recoveryMode === 'code' ? (
              <div className='space-y-3'>
                <p className='text-xs text-muted-foreground'>
                  Se genera un código único válido por 15 minutos. Si el servicio de correo está
                  activo en el servidor, se envía automáticamente al usuario; también puedes copiarlo
                  aquí para entregárselo directamente.
                </p>

                {generatedCodeInfo ? (
                  <div className='space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-4'>
                    <div className='flex items-center justify-between gap-2'>
                      <span className='text-xs font-medium text-emerald-900'>
                        Código de recuperación
                      </span>
                      <Badge
                        variant='outline'
                        className={
                          generatedCodeInfo.deliveredByEmail
                            ? 'border-emerald-400 bg-emerald-100 text-[10px] text-emerald-900'
                            : 'border-amber-400 bg-amber-100 text-[10px] text-amber-900'
                        }
                      >
                        {generatedCodeInfo.deliveredByEmail
                          ? 'Enviado al correo'
                          : 'Entrega directa (correo no configurado)'}
                      </Badge>
                    </div>

                    <div className='flex items-center justify-between rounded-md border border-dashed border-emerald-400 bg-white px-4 py-3'>
                      <span className='select-all font-mono text-2xl font-bold tracking-[0.3em] text-emerald-900'>
                        {generatedCodeInfo.recoveryCode}
                      </span>
                      <Button
                        type='button'
                        size='sm'
                        variant='outline'
                        className='gap-1.5'
                        onClick={() =>
                          handleCopyText(generatedCodeInfo.recoveryCode, 'code')
                        }
                      >
                        {copiedKey === 'code' ? (
                          <Check className='h-3.5 w-3.5 text-emerald-600' />
                        ) : (
                          <Copy className='h-3.5 w-3.5' />
                        )}
                        {copiedKey === 'code' ? 'Copiado' : 'Copiar'}
                      </Button>
                    </div>

                    <p className='text-[11px] text-emerald-900/80'>
                      Válido por <strong>{generatedCodeInfo.expiresInMinutes} minutos</strong>. El
                      usuario debe pulsar <strong>¿Olvidaste tu contraseña?</strong> en el login,
                      ingresar su correo, este código y su nueva clave.
                    </p>
                  </div>
                ) : null}

                <Button
                  type='button'
                  className='w-full bg-emerald-700 text-white hover:bg-emerald-800'
                  disabled={recoveryLoading}
                  onClick={handleGenerateRecoveryCode}
                >
                  <RefreshCw
                    className={`mr-2 h-4 w-4 ${recoveryLoading ? 'animate-spin' : ''}`}
                  />
                  {generatedCodeInfo
                    ? 'Generar Nuevo Código'
                    : 'Generar y Enviar Código de Recuperación'}
                </Button>
              </div>
            ) : (
              <div className='space-y-3'>
                <p className='text-xs text-muted-foreground'>
                  Establece una contraseña temporal inmediata y desbloquea la cuenta si estaba
                  bloqueada por intentos fallidos.
                </p>

                <div className='space-y-2'>
                  <div className='flex items-center gap-2'>
                    <div className='relative flex-1'>
                      <Input
                        type={showTempPassword ? 'text' : 'password'}
                        value={tempPassword}
                        onChange={(e) => setTempPassword(e.target.value)}
                        placeholder='Ej: Mc#7482Ktx'
                        className='pr-9 font-mono'
                        autoComplete='new-password'
                      />
                      <button
                        type='button'
                        onClick={() => setShowTempPassword((v) => !v)}
                        className='absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground'
                      >
                        {showTempPassword ? (
                          <EyeOff className='h-4 w-4' />
                        ) : (
                          <Eye className='h-4 w-4' />
                        )}
                      </button>
                    </div>
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={generateStrongTempPassword}
                      title='Generar clave segura automática'
                    >
                      <RefreshCw className='mr-1.5 h-3.5 w-3.5' />
                      Generar
                    </Button>
                    <Button
                      type='button'
                      variant='outline'
                      size='icon'
                      disabled={!tempPassword}
                      onClick={() => handleCopyText(tempPassword, 'temp')}
                      title='Copiar contraseña'
                    >
                      {copiedKey === 'temp' ? (
                        <Check className='h-4 w-4 text-emerald-600' />
                      ) : (
                        <Copy className='h-4 w-4' />
                      )}
                    </Button>
                  </div>
                </div>

                <Button
                  type='button'
                  className='w-full bg-emerald-700 text-white hover:bg-emerald-800'
                  disabled={recoveryLoading || tempPassword.trim().length < 6}
                  onClick={handleSaveTemporaryPassword}
                >
                  <KeyRound className='mr-2 h-4 w-4' />
                  {recoveryLoading
                    ? 'Guardando...'
                    : 'Aplicar Contraseña Temporal y Desbloquear'}
                </Button>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant='outline' onClick={() => setRecoveryTarget(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserList;
