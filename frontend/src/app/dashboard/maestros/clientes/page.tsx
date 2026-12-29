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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { fetchClient } from '@/lib/api/fetch-client';
import { buildArchiveExcelFilename, exportCorporateWorkbook } from '@/lib/export-excel';
import { toast } from 'sonner';
import {
  IconCheck,
  IconEdit,
  IconFileSpreadsheet,
  IconPlus,
  IconPower,
  IconRefresh,
  IconSearch,
  IconUsers,
  IconX,
} from '@tabler/icons-react';

interface CustomerRecord {
  name: string;
  customer_name: string;
  customer_type?: string;
  customer_group?: string;
  territory?: string;
  tax_id?: string;
  mobile_no?: string;
  email_id?: string;
  disabled?: number;
}

export default function ClientesCrudPage() {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 15;

  // Modal Crear / Editar
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [customerGroups, setCustomerGroups] = useState<string[]>(['Comercial', 'Individual']);
  const [territories, setTerritories] = useState<string[]>(['Colombia']);
  const [form, setForm] = useState({
    customer_name: '',
    customer_type: 'Company',
    customer_group: 'Comercial',
    territory: 'Colombia',
    tax_id: '',
    mobile_no: '',
    email_id: '',
  });

  const loadCustomers = async () => {
    try {
      setLoading(true);
      setError(null);
      const fields = encodeURIComponent(
        JSON.stringify([
          'name',
          'customer_name',
          'customer_type',
          'customer_group',
          'territory',
          'tax_id',
          'mobile_no',
          'email_id',
          'disabled',
        ]),
      );
      const [res, groupsRes, terrRes] = await Promise.all([
        fetchClient<any>(
          `/api/resource/Customer?limit_page_length=500&order_by=creation%20desc&fields=${fields}`,
        ),
        fetchClient<any>(
          `/api/resource/Customer%20Group?limit_page_length=100&fields=${encodeURIComponent(JSON.stringify(['name', 'is_group']))}`,
        ).catch(() => null),
        fetchClient<any>(
          `/api/resource/Territory?limit_page_length=100&fields=${encodeURIComponent(JSON.stringify(['name', 'is_group']))}`,
        ).catch(() => null),
      ]);
      const list = Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res?.data)
          ? res.data
          : [];
      setCustomers(list);

      const rawGroups = Array.isArray(groupsRes?.data?.data)
        ? groupsRes.data.data
        : Array.isArray(groupsRes?.data)
          ? groupsRes.data
          : [];
      const leafGroups = rawGroups
        .filter((g: any) => Number(g?.is_group || 0) === 0 && g?.name)
        .map((g: any) => String(g.name));
      if (leafGroups.length > 0) setCustomerGroups(leafGroups);

      const rawTerrs = Array.isArray(terrRes?.data?.data)
        ? terrRes.data.data
        : Array.isArray(terrRes?.data)
          ? terrRes.data
          : [];
      const leafTerrs = rawTerrs
        .filter((t: any) => Number(t?.is_group || 0) === 0 && t?.name)
        .map((t: any) => String(t.name));
      if (leafTerrs.length > 0) setTerritories(leafTerrs);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar el directorio de clientes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const isDisabled = Number(c.disabled || 0) === 1;
      if (statusFilter === 'ACTIVE' && isDisabled) return false;
      if (statusFilter === 'INACTIVE' && !isDisabled) return false;
      if (!q) return true;
      return `${c.name} ${c.customer_name || ''} ${c.tax_id || ''} ${c.email_id || ''} ${c.mobile_no || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [customers, search, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const activeCount = customers.filter((c) => Number(c.disabled || 0) === 0).length;

  const openCreate = () => {
    setEditing(null);
    setForm({
      customer_name: '',
      customer_type: 'Company',
      customer_group: customerGroups.includes('Comercial') ? 'Comercial' : (customerGroups[0] || 'Individual'),
      territory: territories.includes('Colombia') ? 'Colombia' : (territories[0] || 'Colombia'),
      tax_id: '',
      mobile_no: '',
      email_id: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: CustomerRecord) => {
    setEditing(c);
    setForm({
      customer_name: c.customer_name || c.name,
      customer_type: c.customer_type || 'Company',
      customer_group: c.customer_group || customerGroups[0] || 'Comercial',
      territory: c.territory || territories[0] || 'Colombia',
      tax_id: c.tax_id || '',
      mobile_no: c.mobile_no || '',
      email_id: c.email_id || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customer_name.trim()) {
      toast.error('Ingresa el nombre o razón social del cliente.');
      return;
    }
    try {
      setSaving(true);
      const payload: Record<string, any> = {
        customer_name: form.customer_name.trim(),
        customer_type: form.customer_type,
        customer_group: form.customer_group || customerGroups[0] || 'Comercial',
        territory: form.territory || territories[0] || 'Colombia',
      };
      if (form.tax_id.trim()) payload.tax_id = form.tax_id.trim();
      if (form.mobile_no.trim()) payload.mobile_no = form.mobile_no.trim();
      if (form.email_id.trim()) payload.email_id = form.email_id.trim();
      if (editing) {
        await fetchClient(`/api/resource/Customer/${encodeURIComponent(editing.name)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(`Cliente "${payload.customer_name}" actualizado correctamente.`);
      } else {
        await fetchClient('/api/resource/Customer', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(`Cliente "${payload.customer_name}" creado correctamente.`);
      }
      setModalOpen(false);
      await loadCustomers();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo guardar el cliente.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (c: CustomerRecord) => {
    const nextDisabled = Number(c.disabled || 0) === 1 ? 0 : 1;
    setTogglingId(c.name);
    try {
      await fetchClient(`/api/resource/Customer/${encodeURIComponent(c.name)}`, {
        method: 'PUT',
        body: JSON.stringify({ disabled: nextDisabled }),
      });
      toast.success(
        nextDisabled === 1
          ? `Cliente "${c.customer_name || c.name}" desactivado.`
          : `Cliente "${c.customer_name || c.name}" activado.`,
      );
      await loadCustomers();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo actualizar el estado del cliente.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleExportExcel = async () => {
    await exportCorporateWorkbook({
      filename: buildArchiveExcelFilename('Maestro_Clientes'),
      issuedBy: 'Maestros y Catálogos',
      sheets: [
        {
          sheetName: 'Directorio Clientes',
          title: 'Directorio Oficial de Clientes',
          appliedFilters: `Total: ${filtered.length} clientes`,
          columns: [
            { header: 'Cliente / Razón Social', key: 'name', format: 'text', minWidth: 30 },
            { header: 'Tipo', key: 'type', format: 'center', minWidth: 14 },
            { header: 'NIT / Cédula', key: 'taxId', format: 'center', minWidth: 18 },
            { header: 'Teléfono', key: 'phone', format: 'center', minWidth: 16 },
            { header: 'Correo', key: 'email', format: 'text', minWidth: 26 },
            { header: 'Estado', key: 'status', format: 'center', minWidth: 14 },
          ],
          rows: filtered.map((c) => ({
            name: c.customer_name || c.name,
            type: c.customer_type === 'Individual' ? 'Persona Natural' : 'Empresa',
            taxId: c.tax_id || '—',
            phone: c.mobile_no || '—',
            email: c.email_id || '—',
            status: Number(c.disabled || 0) === 1 ? 'Inactivo' : 'Activo',
          })),
        },
      ],
    });
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        {/* Cabecera */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconUsers className='h-4 w-4' />
            </span>
            <div>
              <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
                Directorio de Clientes (CRUD)
              </h1>
              <p className='text-xs text-muted-foreground'>
                Maestro de clientes para ventas POS, facturación comercial y cartera.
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
            <Button variant='outline' size='sm' onClick={loadCustomers} disabled={loading} className='h-9 gap-1.5 bg-white text-xs'>
              <IconRefresh className='h-4 w-4' /> Actualizar
            </Button>
            <Button size='sm' onClick={openCreate} className='h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'>
              <IconPlus className='h-4 w-4' /> Nuevo Cliente
            </Button>
          </div>
        </div>

        {/* KPIs */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Total Clientes</p>
            <p className='mt-1 text-2xl font-bold tabular-nums'>{customers.length}</p>
          </div>
          <div className='rounded-xl border border-emerald-200 bg-white px-4 py-3 shadow-xs'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>Activos</p>
            <p className='mt-1 text-2xl font-bold tabular-nums text-emerald-700'>{activeCount}</p>
          </div>
          <div className='rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-slate-500'>Inactivos</p>
            <p className='mt-1 text-2xl font-bold tabular-nums text-slate-700'>{customers.length - activeCount}</p>
          </div>
          <div className='rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs'>
            <p className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Filtrados</p>
            <p className='mt-1 text-2xl font-bold tabular-nums'>{filtered.length}</p>
          </div>
        </div>

        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Buscador + Filtros */}
        <div className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between'>
          <div className='relative w-full sm:max-w-sm'>
            <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder='Buscar por nombre, NIT, teléfono o correo...'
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
              { id: 'ALL', label: 'Todos' },
              { id: 'ACTIVE', label: 'Activos' },
              { id: 'INACTIVE', label: 'Inactivos' },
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

        {/* Tabla */}
        <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
          <Table>
            <TableHeader className='bg-slate-50/80'>
              <TableRow>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Cliente</TableHead>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Tipo</TableHead>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>NIT / CC</TableHead>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Contacto</TableHead>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Estado</TableHead>
                <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className='py-8 text-center text-xs text-muted-foreground'>
                    Cargando clientes...
                  </TableCell>
                </TableRow>
              ) : paginated.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='py-8 text-center text-xs text-muted-foreground'>
                    No se encontraron clientes.
                  </TableCell>
                </TableRow>
              ) : (
                paginated.map((c) => {
                  const isDisabled = Number(c.disabled || 0) === 1;
                  return (
                    <TableRow key={c.name} className='hover:bg-emerald-50/30'>
                      <TableCell className='font-semibold text-xs text-foreground'>
                        {c.customer_name || c.name}
                      </TableCell>
                      <TableCell className='text-xs text-muted-foreground'>
                        {c.customer_type === 'Individual' ? 'Persona Natural' : 'Empresa'}
                      </TableCell>
                      <TableCell className='font-mono text-xs'>{c.tax_id || '—'}</TableCell>
                      <TableCell className='text-xs text-muted-foreground'>
                        {[c.mobile_no, c.email_id].filter(Boolean).join(' · ') || '—'}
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
                          {isDisabled ? 'Inactivo' : 'Activo'}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex items-center justify-end gap-1.5'>
                          <Button variant='outline' size='sm' onClick={() => openEdit(c)} className='h-8 gap-1 px-2.5 text-xs'>
                            <IconEdit className='h-3.5 w-3.5' /> Editar
                          </Button>
                          <Button
                            variant='outline'
                            size='sm'
                            disabled={togglingId === c.name}
                            onClick={() => handleToggleActive(c)}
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

        {/* Modal Crear / Editar Cliente */}
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className='max-w-lg bg-white'>
            <DialogHeader>
              <DialogTitle>{editing ? 'Editar Cliente' : 'Nuevo Cliente'}</DialogTitle>
              <DialogDescription className='text-xs'>
                Registra o actualiza los datos comerciales y tributarios del cliente.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSave} className='space-y-3'>
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <div className='space-y-1 sm:col-span-2'>
                  <Label className='text-xs font-semibold'>Nombre / Razón Social *</Label>
                  <Input
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm((p) => ({ ...p, customer_name: e.target.value }))}
                    placeholder='Ej: Supermercado El Roble S.A.S.'
                    className='h-9 bg-white text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Tipo de Cliente</Label>
                  <Select
                    value={form.customer_type}
                    onValueChange={(v) => setForm((p) => ({ ...p, customer_type: v }))}
                  >
                    <SelectTrigger className='h-9 bg-white text-xs'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='Company'>Empresa</SelectItem>
                      <SelectItem value='Individual'>Persona Natural</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Grupo de Cliente</Label>
                  <Select
                    value={form.customer_group}
                    onValueChange={(v) => setForm((p) => ({ ...p, customer_group: v }))}
                  >
                    <SelectTrigger className='h-9 bg-white text-xs'>
                      <SelectValue placeholder='Seleccionar grupo...' />
                    </SelectTrigger>
                    <SelectContent>
                      {customerGroups.map((g) => (
                        <SelectItem key={g} value={g}>
                          {g}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Territorio / País</Label>
                  <Select
                    value={form.territory}
                    onValueChange={(v) => setForm((p) => ({ ...p, territory: v }))}
                  >
                    <SelectTrigger className='h-9 bg-white text-xs'>
                      <SelectValue placeholder='Seleccionar territorio...' />
                    </SelectTrigger>
                    <SelectContent>
                      {territories.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>NIT / Cédula</Label>
                  <Input
                    value={form.tax_id}
                    onChange={(e) => setForm((p) => ({ ...p, tax_id: e.target.value }))}
                    placeholder='Ej: 900.123.456-7'
                    className='h-9 bg-white text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Teléfono / Celular</Label>
                  <Input
                    value={form.mobile_no}
                    onChange={(e) => setForm((p) => ({ ...p, mobile_no: e.target.value }))}
                    placeholder='310 555 1234'
                    className='h-9 bg-white text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Correo Electrónico</Label>
                  <Input
                    type='email'
                    value={form.email_id}
                    onChange={(e) => setForm((p) => ({ ...p, email_id: e.target.value }))}
                    placeholder='compras@cliente.com'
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
                  {saving ? 'Guardando...' : editing ? 'Guardar Cambios' : 'Crear Cliente'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </PageContainer>
  );
}
