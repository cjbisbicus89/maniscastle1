'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import {
  IconCheck,
  IconEdit,
  IconExternalLink,
  IconEye,
  IconEyeOff,
  IconKey,
  IconLoader2,
  IconPlus,
  IconPower,
  IconRefresh,
  IconSearch,
  IconShieldLock,
  IconBuildingStore,
  IconX,
} from '@tabler/icons-react';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';

interface ModuleItem {
  name: string;
  customer_name: string;
  customer_group: string;
  disabled: boolean;
  has_pin: boolean;
  warehouse?: string;
}

const normalize = (s: string) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export default function ModulosPinsPage() {
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPin, setShowPin] = useState(false);

  const [form, setForm] = useState({
    customer_name: '',
    customer_group: 'Individual',
    custom_pin: '',
  });

  const loadModules = async () => {
    try {
      setLoading(true);
      const res = await inventoryManagementService.getModulesAdmin();
      if (res.success && Array.isArray(res.data)) {
        setModules(res.data);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error al cargar módulos desde el sistema');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadModules();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ customer_name: '', customer_group: 'Individual', custom_pin: '' });
    setShowPin(false);
    setShowForm(true);
  };

  const openEdit = (m: ModuleItem) => {
    setEditingId(m.name);
    setForm({
      customer_name: m.customer_name || m.name,
      customer_group: m.customer_group || 'Individual',
      custom_pin: '',
    });
    setShowPin(false);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.customer_name.trim();
    const pin = form.custom_pin.trim();

    if (!name) {
      toast.error('Ingresa el nombre del módulo o punto de venta.');
      return;
    }
    if (!editingId && !/^\d{4,8}$/.test(pin)) {
      toast.error('El PIN debe tener entre 4 y 8 dígitos numéricos.');
      return;
    }
    if (editingId && pin && !/^\d{4,8}$/.test(pin)) {
      toast.error('El nuevo PIN debe tener entre 4 y 8 dígitos numéricos.');
      return;
    }

    try {
      setSaving(true);
      if (editingId) {
        await inventoryManagementService.updateModuleAdmin(editingId, {
          customer_name: name,
          customer_group: form.customer_group,
          ...(pin ? { custom_pin: pin } : {}),
        });
        toast.success(
          pin
            ? `Módulo "${name}" y su PIN actualizados en el sistema.`
            : `Módulo "${name}" actualizado en el sistema.`
        );
      } else {
        await inventoryManagementService.createModuleAdmin({
          customer_name: name,
          customer_group: form.customer_group,
          custom_pin: pin,
        });
        toast.success(`Módulo "${name}" creado con PIN en el sistema.`);
      }
      setShowForm(false);
      setEditingId(null);
      await loadModules();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo guardar el módulo.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDisabled = async (m: ModuleItem) => {
    try {
      setTogglingId(m.name);
      const nextDisabled = !m.disabled;
      await inventoryManagementService.updateModuleAdmin(m.name, { disabled: nextDisabled });
      toast.success(
        nextDisabled
          ? `Acceso bloqueado para "${m.customer_name}".`
          : `Acceso activado para "${m.customer_name}".`
      );
      await loadModules();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo cambiar el estado del módulo.');
    } finally {
      setTogglingId(null);
    }
  };

  const filteredModules = useMemo(() => {
    const q = normalize(searchQuery.trim());
    if (!q) return modules;
    return modules.filter(
      (m) =>
        normalize(m.customer_name).includes(q) ||
        normalize(m.name).includes(q) ||
        normalize(m.customer_group).includes(q)
    );
  }, [modules, searchQuery]);

  const PAGE_SIZE = 15;
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, modules.length]);
  const totalPages = Math.max(1, Math.ceil(filteredModules.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedModules = useMemo(
    () => filteredModules.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredModules, safePage]
  );

  const activeCount = modules.filter((m) => !m.disabled).length;
  const withPinCount = modules.filter((m) => m.has_pin).length;

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-5'>
        {/* Cabecera ejecutiva blanca */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconShieldLock className='h-4 w-4' />
            </span>
            <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
              Módulos y PINs · Portal de Pedidos
            </h1>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Link href='/pedidos'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
                <IconExternalLink className='h-4 w-4' /> Abrir Portal
              </Button>
            </Link>
            <Button
              variant='outline'
              size='sm'
              onClick={loadModules}
              disabled={loading}
              className='h-9 gap-1.5 bg-white text-xs'
            >
              <IconRefresh className='h-4 w-4' /> Actualizar
            </Button>
            <Button
              size='sm'
              onClick={openCreate}
              className='h-9 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
            >
              <IconPlus className='h-4 w-4' /> Nuevo Módulo
            </Button>
          </div>
        </div>

        {/* KPIs */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Módulos
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
              {modules.length}
            </p>
          </div>

          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Accesos Activos
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
              {activeCount}
            </p>
          </div>

          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
              Con PIN Propio
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
              {withPinCount}
            </p>
          </div>
        </div>

        {/* Formulario Crear / Editar Módulo */}
        {showForm && (
          <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <CardHeader className='border-b border-emerald-950/10 pb-3.5'>
              <CardTitle className='text-base font-bold'>
                {editingId ? `Editar Módulo: ${editingId}` : 'Registrar Nuevo Módulo / Punto de Venta'}
              </CardTitle>
            </CardHeader>
            <CardContent className='pt-5'>
              <form onSubmit={handleSave} className='grid grid-cols-1 gap-4 md:grid-cols-12'>
                <div className='space-y-1.5 md:col-span-5'>
                  <Label htmlFor='mod-name' className='text-xs font-semibold'>
                    Nombre del Módulo / Vendedor <span className='text-red-500'>*</span>
                  </Label>
                  <Input
                    id='mod-name'
                    placeholder='Ej: M02 - Punto Centro / Juan Pérez'
                    value={form.customer_name}
                    onChange={(e) => setForm((prev) => ({ ...prev, customer_name: e.target.value }))}
                    className='h-9 bg-white'
                    required
                  />
                </div>

                <div className='space-y-1.5 md:col-span-3'>
                  <Label htmlFor='mod-group' className='text-xs font-semibold'>
                    Grupo
                  </Label>
                  <select
                    id='mod-group'
                    value={form.customer_group}
                    onChange={(e) => setForm((prev) => ({ ...prev, customer_group: e.target.value }))}
                    className='h-9 w-full rounded-md border border-input bg-white px-3 text-sm'
                  >
                    <option value='Individual'>Individual / Módulo</option>
                    <option value='Commercial'>Comercial / Sucursal</option>
                  </select>
                </div>

                <div className='space-y-1.5 md:col-span-4'>
                  <Label htmlFor='mod-pin' className='text-xs font-semibold'>
                    {editingId ? 'Nuevo PIN (dejar vacío para mantener)' : 'PIN de Acceso (4-8 dígitos) *'}
                  </Label>
                  <div className='relative'>
                    <Input
                      id='mod-pin'
                      type={showPin ? 'text' : 'password'}
                      inputMode='numeric'
                      maxLength={8}
                      placeholder={editingId ? '•••• (sin cambios)' : 'Ej: 4580'}
                      value={form.custom_pin}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          custom_pin: e.target.value.replace(/\D/g, '').slice(0, 8),
                        }))
                      }
                      className='h-9 bg-white pr-9 font-mono tracking-widest'
                      required={!editingId}
                    />
                    <button
                      type='button'
                      onClick={() => setShowPin((v) => !v)}
                      aria-label='Mostrar u ocultar PIN'
                      className='absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground'
                    >
                      {showPin ? <IconEyeOff className='h-4 w-4' /> : <IconEye className='h-4 w-4' />}
                    </button>
                  </div>
                </div>

                <div className='flex justify-end gap-2 border-t border-emerald-950/10 pt-4 md:col-span-12'>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    className='h-9 bg-white px-4'
                    onClick={() => {
                      setShowForm(false);
                      setEditingId(null);
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type='submit'
                    size='sm'
                    disabled={saving}
                    className='h-9 gap-1.5 bg-emerald-700 px-5 text-white hover:bg-emerald-800'
                  >
                    {saving ? (
                      <>
                        <IconLoader2 className='h-4 w-4 animate-spin' /> Guardando...
                      </>
                    ) : (
                      <>
                        <IconCheck className='h-4 w-4' /> {editingId ? 'Actualizar Módulo' : 'Crear Módulo'}
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Tabla de Módulos */}
        <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='flex flex-col justify-between gap-3 border-b border-emerald-950/10 pb-3.5 sm:flex-row sm:items-center'>
            <CardTitle className='text-base font-bold'>Directorio de Módulos</CardTitle>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadModules();
              }}
              className='flex w-full items-center gap-2 sm:w-auto'
            >
              <div className='relative flex-1 sm:w-72'>
                <IconSearch className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  placeholder='Buscar módulo...'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className='h-9 bg-white pl-9 pr-8 text-xs'
                />
                {searchQuery && (
                  <button
                    type='button'
                    onClick={() => setSearchQuery('')}
                    aria-label='Limpiar búsqueda'
                    className='absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground'
                  >
                    <IconX className='h-3.5 w-3.5' />
                  </button>
                )}
              </div>
              <Button
                type='submit'
                size='sm'
                className='h-9 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
              >
                <IconSearch className='h-3.5 w-3.5' /> Buscar
              </Button>
            </form>
          </CardHeader>

          <CardContent className='p-0'>
            <Table>
              <TableHeader className='bg-muted/35'>
                <TableRow>
                  <TableHead className='px-4 text-[11px] font-semibold uppercase'>Módulo / Punto</TableHead>
                  <TableHead className='px-4 text-[11px] font-semibold uppercase'>Grupo</TableHead>
                  <TableHead className='px-4 text-[11px] font-semibold uppercase'>PIN</TableHead>
                  <TableHead className='px-4 text-[11px] font-semibold uppercase'>Estado</TableHead>
                  <TableHead className='px-4 text-right text-[11px] font-semibold uppercase'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className='py-10 text-center text-sm text-muted-foreground'>
                      Cargando módulos desde el sistema...
                    </TableCell>
                  </TableRow>
                ) : filteredModules.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className='py-10 text-center text-sm text-muted-foreground'>
                      No se encontraron módulos registrados.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedModules.map((m) => (
                    <TableRow key={m.name}>
                      <TableCell className='px-4 py-3'>
                        <div className='font-semibold text-foreground'>{m.customer_name}</div>
                        {m.customer_name !== m.name && (
                          <div className='font-mono text-xs text-muted-foreground'>{m.name}</div>
                        )}
                      </TableCell>
                      <TableCell className='px-4 py-3 text-sm text-muted-foreground'>
                        {m.customer_group}
                      </TableCell>
                      <TableCell className='px-4 py-3'>
                        <Badge
                          variant='outline'
                          className={
                            m.has_pin
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }
                        >
                          {m.has_pin ? '•••• Configurado' : 'Respaldo (1234)'}
                        </Badge>
                      </TableCell>
                      <TableCell className='px-4 py-3'>
                        <Badge
                          variant='outline'
                          className={
                            m.disabled
                              ? 'border-red-200 bg-red-50 text-red-700'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          }
                        >
                          {m.disabled ? 'Deshabilitado' : 'Activo'}
                        </Badge>
                      </TableCell>
                      <TableCell className='px-4 py-3 text-right'>
                        <div className='flex justify-end gap-2'>
                          <Button
                            variant='outline'
                            size='sm'
                            className='h-8 gap-1.5 bg-white text-xs'
                            onClick={() => openEdit(m)}
                          >
                            <IconEdit className='h-3.5 w-3.5' /> Editar / PIN
                          </Button>
                          <Button
                            variant='outline'
                            size='sm'
                            disabled={togglingId === m.name}
                            onClick={() => handleToggleDisabled(m)}
                            className={
                              m.disabled
                                ? 'h-8 gap-1.5 border-emerald-200 bg-white text-xs text-emerald-700 hover:bg-emerald-50'
                                : 'h-8 gap-1.5 border-amber-200 bg-white text-xs text-amber-700 hover:bg-amber-50'
                            }
                          >
                            <IconPower className='h-3.5 w-3.5' />
                            {m.disabled ? 'Activar' : 'Desactivar'}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            {filteredModules.length > 0 && (
              <TablePagination
                embedded
                page={safePage}
                totalPages={totalPages}
                totalItems={filteredModules.length}
                pageSize={PAGE_SIZE}
                currentCount={paginatedModules.length}
                onPageChange={setCurrentPage}
                loading={loading}
                itemLabel='módulos'
              />
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
