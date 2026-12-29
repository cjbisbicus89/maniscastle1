'use client';

import React, { useEffect, useMemo, useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { TablePagination } from '@/components/ui/table-pagination';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fetchClient } from '@/lib/api/fetch-client';
import { buildArchiveExcelFilename, exportCorporateWorkbook } from '@/lib/export-excel';
import { toast } from 'sonner';
import {
  IconBuildingWarehouse,
  IconCheck,
  IconEdit,
  IconFileSpreadsheet,
  IconPlus,
  IconPower,
  IconRefresh,
  IconSearch,
  IconX,
} from '@tabler/icons-react';

interface WarehouseRecord {
  name: string;
  warehouse_name: string;
  company?: string;
  is_group?: number;
  disabled?: number;
  city?: string;
  phone_no?: string;
}

export default function BodegasCrudPage() {
  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 15;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WarehouseRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    warehouse_name: '',
    company: 'manis castle',
    city: '',
    phone_no: '',
  });

  const loadWarehouses = async () => {
    try {
      setLoading(true);
      setError(null);
      const fields = encodeURIComponent(
        JSON.stringify([
          'name',
          'warehouse_name',
          'company',
          'is_group',
          'disabled',
          'city',
          'phone_no',
        ]),
      );
      const res = await fetchClient<any>(
        `/api/resource/Warehouse?limit_page_length=200&order_by=warehouse_name%20asc&fields=${fields}`,
      );
      const list: WarehouseRecord[] = Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res?.data)
          ? res.data
          : [];
      setWarehouses(list.filter((w) => Number(w.is_group || 0) === 0));
    } catch (err: any) {
      setError(err?.message || 'Error al cargar bodegas y almacenes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWarehouses();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return warehouses.filter((w) => {
      const isDisabled = Number(w.disabled || 0) === 1;
      if (statusFilter === 'ACTIVE' && isDisabled) return false;
      if (statusFilter === 'INACTIVE' && !isDisabled) return false;
      if (!q) return true;
      return `${w.name} ${w.warehouse_name || ''} ${w.city || ''}`.toLowerCase().includes(q);
    });
  }, [warehouses, search, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const activeCount = warehouses.filter((w) => Number(w.disabled || 0) === 0).length;

  const openCreate = () => {
    setEditing(null);
    setForm({ warehouse_name: '', company: 'manis castle', city: '', phone_no: '' });
    setModalOpen(true);
  };

  const openEdit = (w: WarehouseRecord) => {
    setEditing(w);
    setForm({
      warehouse_name: w.warehouse_name || w.name,
      company: w.company || 'manis castle',
      city: w.city || '',
      phone_no: w.phone_no || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.warehouse_name.trim()) {
      toast.error('Ingresa el nombre de la bodega o sucursal.');
      return;
    }
    try {
      setSaving(true);
      if (editing) {
        await fetchClient(`/api/resource/Warehouse/${encodeURIComponent(editing.name)}`, {
          method: 'PUT',
          body: JSON.stringify({
            city: form.city.trim(),
            phone_no: form.phone_no.trim(),
          }),
        });
        toast.success(`Bodega "${editing.warehouse_name || editing.name}" actualizada.`);
      } else {
        await fetchClient('/api/resource/Warehouse', {
          method: 'POST',
          body: JSON.stringify({
            warehouse_name: form.warehouse_name.trim(),
            company: form.company || 'manis castle',
            is_group: 0,
            city: form.city.trim(),
            phone_no: form.phone_no.trim(),
          }),
        });
        toast.success(`Bodega "${form.warehouse_name.trim()}" creada correctamente.`);
      }
      setModalOpen(false);
      await loadWarehouses();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo guardar la bodega.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (w: WarehouseRecord) => {
    const nextDisabled = Number(w.disabled || 0) === 1 ? 0 : 1;
    setTogglingId(w.name);
    try {
      await fetchClient(`/api/resource/Warehouse/${encodeURIComponent(w.name)}`, {
        method: 'PUT',
        body: JSON.stringify({ disabled: nextDisabled }),
      });
      toast.success(
        nextDisabled === 1
          ? `Bodega "${w.warehouse_name || w.name}" desactivada.`
          : `Bodega "${w.warehouse_name || w.name}" activada.`,
      );
      await loadWarehouses();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo actualizar el estado de la bodega.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleExportExcel = async () => {
    await exportCorporateWorkbook({
      filename: buildArchiveExcelFilename('Maestro_Bodegas'),
      issuedBy: 'Maestros y Catálogos',
      sheets: [
        {
          sheetName: 'Bodegas y Almacenes',
          title: 'Directorio Oficial de Bodegas y Almacenes',
          appliedFilters: `Total: ${filtered.length} bodegas`,
          columns: [
            { header: 'Código Bodega', key: 'code', format: 'text', minWidth: 28 },
            { header: 'Nombre', key: 'name', format: 'text', minWidth: 26 },
            { header: 'Ciudad / Ubicación', key: 'city', format: 'center', minWidth: 18 },
            { header: 'Teléfono', key: 'phone', format: 'center', minWidth: 16 },
            { header: 'Estado', key: 'status', format: 'center', minWidth: 14 },
          ],
          rows: filtered.map((w) => ({
            code: w.name,
            name: w.warehouse_name || w.name,
            city: w.city || '—',
            phone: w.phone_no || '—',
            status: Number(w.disabled || 0) === 1 ? 'Inactiva' : 'Activa',
          })),
        },
      ],
    });
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconBuildingWarehouse className='h-4 w-4' />
            </span>
            <div>
              <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
                Bodegas y Almacenes (CRUD)
              </h1>
              <p className='text-xs text-muted-foreground'>
                Maestro de bodegas de materia prima, producto terminado y sucursales.
              </p>
            </div>
          </div>

          <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
            <Button
              variant='outline'
              size='sm'
              onClick={handleExportExcel}
              disabled={loading || filtered.length === 0}
              className='h-9 gap-1.5 border-emerald-700/30 bg-emerald-50/60 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
            >
              <IconFileSpreadsheet className='h-4 w-4' /> Exportar Excel
            </Button>
            <Button variant='outline' size='sm' onClick={loadWarehouses} disabled={loading} className='h-9 gap-1.5 bg-white text-xs'>
              <IconRefresh className='h-4 w-4' /> Actualizar
            </Button>
            <Button size='sm' onClick={openCreate} className='h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'>
              <IconPlus className='h-4 w-4' /> Nueva Bodega
            </Button>
          </div>
        </div>

        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Total Bodegas</p>
            <p className='mt-1 text-2xl font-bold tabular-nums'>{warehouses.length}</p>
          </div>
          <div className='rounded-xl border border-emerald-200 bg-white px-4 py-3 shadow-xs'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>Activas</p>
            <p className='mt-1 text-2xl font-bold tabular-nums text-emerald-700'>{activeCount}</p>
          </div>
          <div className='rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-slate-500'>Inactivas</p>
            <p className='mt-1 text-2xl font-bold tabular-nums text-slate-700'>{warehouses.length - activeCount}</p>
          </div>
          <div className='rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Filtradas</p>
            <p className='mt-1 text-2xl font-bold tabular-nums'>{filtered.length}</p>
          </div>
        </div>

        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between'>
          <div className='relative w-full sm:max-w-sm'>
            <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder='Buscar bodega o ciudad...'
              className='h-9 bg-white pl-9 pr-8 text-xs'
            />
            {search && (
              <button
                type='button'
                onClick={() => setSearch('')}
                className='absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground'
              >
                <IconX className='h-3.5 w-3.5' />
              </button>
            )}
          </div>
          <div className='flex flex-wrap gap-1.5'>
            {([
              { id: 'ALL', label: 'Todas' },
              { id: 'ACTIVE', label: 'Activas' },
              { id: 'INACTIVE', label: 'Inactivas' },
            ] as const).map((st) => (
              <Button
                key={st.id}
                size='sm'
                variant={statusFilter === st.id ? 'default' : 'outline'}
                onClick={() => setStatusFilter(st.id)}
                className={
                  statusFilter === st.id
                    ? 'h-8 bg-emerald-700 text-xs text-white hover:bg-emerald-800'
                    : 'h-8 bg-white text-xs'
                }
              >
                {st.label}
              </Button>
            ))}
          </div>
        </div>

        <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
          <Table>
            <TableHeader className='bg-slate-50/80'>
              <TableRow>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Bodega</TableHead>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Código</TableHead>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Ciudad / Teléfono</TableHead>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Estado</TableHead>
                <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-8 text-center text-xs text-muted-foreground'>
                    Cargando bodegas...
                  </TableCell>
                </TableRow>
              ) : paginated.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-8 text-center text-xs text-muted-foreground'>
                    No se encontraron bodegas.
                  </TableCell>
                </TableRow>
              ) : (
                paginated.map((w) => {
                  const isDisabled = Number(w.disabled || 0) === 1;
                  return (
                    <TableRow key={w.name} className='hover:bg-emerald-50/30'>
                      <TableCell className='text-xs font-semibold text-foreground'>
                        {w.warehouse_name || w.name}
                      </TableCell>
                      <TableCell className='font-mono text-xs text-muted-foreground'>{w.name}</TableCell>
                      <TableCell className='text-xs text-muted-foreground'>
                        {[w.city, w.phone_no].filter(Boolean).join(' · ') || '—'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant='outline'
                          className={
                            isDisabled
                              ? 'border-slate-300 bg-slate-100 text-[10px] text-slate-600'
                              : 'border-emerald-300 bg-emerald-50 text-[10px] text-emerald-800'
                          }
                        >
                          {isDisabled ? 'Inactiva' : 'Activa'}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex items-center justify-end gap-1.5'>
                          <Button variant='outline' size='sm' onClick={() => openEdit(w)} className='h-8 gap-1 px-2.5 text-xs'>
                            <IconEdit className='h-3.5 w-3.5' /> Editar
                          </Button>
                          <Button
                            variant='outline'
                            size='sm'
                            disabled={togglingId === w.name}
                            onClick={() => handleToggleActive(w)}
                            className='h-8 gap-1 px-2.5 text-xs'
                          >
                            <IconPower className='h-3.5 w-3.5' />
                            {isDisabled ? 'Activar' : 'Desactivar'}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
          />
        </div>

        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className='max-w-lg bg-white'>
            <DialogHeader>
              <DialogTitle>{editing ? 'Editar Bodega' : 'Nueva Bodega / Almacén'}</DialogTitle>
              <DialogDescription className='text-xs'>
                Crea o actualiza una bodega de almacenamiento o sucursal de distribución.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSave} className='space-y-3'>
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <div className='space-y-1 sm:col-span-2'>
                  <Label className='text-xs font-semibold'>Nombre de la Bodega *</Label>
                  <Input
                    required
                    disabled={Boolean(editing)}
                    value={form.warehouse_name}
                    onChange={(e) => setForm((p) => ({ ...p, warehouse_name: e.target.value }))}
                    placeholder='Ej: Bodega Norte / Sucursal Centro'
                    className='h-9 bg-white text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Ciudad / Ubicación</Label>
                  <Input
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    placeholder='Ej: Pasto / Cali'
                    className='h-9 bg-white text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Teléfono</Label>
                  <Input
                    value={form.phone_no}
                    onChange={(e) => setForm((p) => ({ ...p, phone_no: e.target.value }))}
                    placeholder='310 555 1234'
                    className='h-9 bg-white text-xs'
                  />
                </div>
              </div>
              <DialogFooter className='gap-2 pt-2'>
                <Button type='button' variant='outline' size='sm' onClick={() => setModalOpen(false)} disabled={saving}>
                  Cancelar
                </Button>
                <Button type='submit' size='sm' disabled={saving} className='gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconCheck className='h-4 w-4' />
                  {saving ? 'Guardando...' : editing ? 'Guardar Cambios' : 'Crear Bodega'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </PageContainer>
  );
}
