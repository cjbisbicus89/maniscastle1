'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { fetchClient } from '@/lib/api/fetch-client';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';
import CorporatePdfReport from '@/components/print/CorporatePdfReport';
import PrintWithSignaturesButton, { usePrintSignatures } from '@/components/print/PrintWithSignaturesButton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  IconAlertTriangle,
  IconBan,
  IconBuildingStore,
  IconCheck,
  IconDownload,
  IconEdit,
  IconLock,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';

interface SupplierRecord {
  name: string;
  supplier_name?: string;
  supplier_group?: string;
  supplier_type?: string;
  country?: string;
  tax_id?: string;
  default_currency?: string;
  disabled?: number;
}

function normalizeSearchText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code === 'COMPRAS' ||
    code === 'PRODUCCION' ||
    code.includes('SUPERVISOR') ||
    code.includes('JEFE') ||
    name.includes('administrador') ||
    name.includes('jefe') ||
    name.includes('supervisor')
  );
}

export default function ProveedoresPage() {
  const { activeRole, getPermissionForPath } = useDynamicMenu();
  const routePerm = getPermissionForPath('/dashboard/compras/proveedores');
  const hasLeadershipProfile = isLeadershipRole(activeRole);

  const canCreate = Boolean(hasLeadershipProfile && routePerm?.canCreate);
  const canEdit = Boolean(hasLeadershipProfile && routePerm?.canEdit);
  const canDelete = Boolean(hasLeadershipProfile && routePerm?.canDelete);

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [supplierGroups, setSupplierGroups] = useState<string[]>([]);
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [showFilters, setShowFilters] = useState(false);
  const pdfSignatureLabels = useMemo<[string, string, string]>(
    () => ['Elaborado por (Compras)', 'Revisado por (Calidad)', 'Aprobado por (Gerencia)'],
    [],
  );
  const { slots: pdfSignatureSlots, setSlots: setPdfSignatureSlots } = usePrintSignatures(
    'COMPRAS-PROVEEDORES-LISTADO',
    pdfSignatureLabels,
  );
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal de doble confirmación para eliminar proveedor
  const [deleteTarget, setDeleteTarget] = useState<SupplierRecord | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteBlockedReason, setDeleteBlockedReason] = useState<string | null>(null);

  const [form, setForm] = useState({
    supplier_name: '',
    supplier_type: 'Company',
    supplier_group: 'Frutos Secos y Semillas',
    country: 'Colombia',
    tax_id: '',
  });

  const loadSuppliers = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const supplierFields = encodeURIComponent(
        JSON.stringify([
          'name',
          'supplier_name',
          'supplier_group',
          'supplier_type',
          'country',
          'tax_id',
          'default_currency',
          'disabled',
        ]),
      );
      const [res, groupsRes] = await Promise.all([
        fetchClient<any>(`/api/resource/supplier?limit_page_length=200&fields=${supplierFields}`),
        fetchClient<any>(
          '/api/resource/Supplier%20Group?limit_page_length=100&filters=%5B%5B%22is_group%22%2C%22%3D%22%2C0%5D%5D',
        ).catch(() => ({ data: [] })),
      ]);
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setSuppliers(rows);

      const rawGroups = Array.isArray(groupsRes?.data)
        ? groupsRes.data
        : groupsRes?.data?.data || [];
      const groupNames = rawGroups
        .map((g: any) => (typeof g === 'string' ? g : g?.name))
        .filter(Boolean);
      setSupplierGroups(groupNames.length > 0 ? groupNames : ['Frutos Secos y Semillas']);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Error al cargar proveedores desde el sistema' });
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Sincroniza desde ERPNext si aún no hay registros cargados o el usuario presiona Buscar
    await loadSuppliers(suppliers.length > 0);
  };

  const handleClearFilters = () => {
    setSearch('');
    setGroupFilter('ALL');
  };

  const filteredSuppliers = useMemo(() => {
    const q = normalizeSearchText(search);
    return suppliers.filter((s) => {
      if (groupFilter !== 'ALL' && (s.supplier_group || '') !== groupFilter) {
        return false;
      }
      if (!q) return true;
      const typeLabel =
        s.supplier_type === 'Individual'
          ? 'Persona Natural'
          : s.supplier_type === 'Partnership'
            ? 'Sociedad Cooperativa'
            : 'Empresa';
      const statusLabel = s.disabled ? 'Inactivo' : 'Activo';
      return [
        s.name,
        s.supplier_name,
        s.supplier_group,
        s.supplier_type,
        typeLabel,
        s.country,
        s.tax_id,
        statusLabel,
      ]
        .filter(Boolean)
        .some((v) => normalizeSearchText(v).includes(q));
    });
  }, [suppliers, search, groupFilter]);

  const PAGE_SIZE = 15;
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => {
    setCurrentPage(1);
  }, [search, groupFilter, suppliers.length]);
  const totalPages = Math.max(1, Math.ceil(filteredSuppliers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSuppliers = useMemo(
    () => filteredSuppliers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredSuppliers, safePage]
  );

  const resetForm = () => {
    setEditingSupplierId(null);
    setShowForm(false);
    setForm({
      supplier_name: '',
      supplier_type: 'Company',
      supplier_group: 'Frutos Secos y Semillas',
      country: 'Colombia',
      tax_id: '',
    });
  };

  const openCreateForm = () => {
    setEditingSupplierId(null);
    setForm({
      supplier_name: '',
      supplier_type: 'Company',
      supplier_group: 'Frutos Secos y Semillas',
      country: 'Colombia',
      tax_id: '',
    });
    setShowForm(true);
  };

  const openEditForm = (sup: SupplierRecord) => {
    setEditingSupplierId(sup.name);
    setForm({
      supplier_name: sup.supplier_name || sup.name,
      supplier_type: sup.supplier_type || 'Company',
      supplier_group:
        sup.supplier_group && sup.supplier_group !== 'Todos los grupos de proveedores'
          ? sup.supplier_group
          : 'Frutos Secos y Semillas',
      country: sup.country || 'Colombia',
      tax_id: sup.tax_id || '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.supplier_name.trim()) {
      setFeedback({ type: 'error', text: 'Ingresa el nombre del proveedor' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        supplier_name: form.supplier_name.trim(),
        supplier_type: form.supplier_type,
        supplier_group: form.supplier_group,
        country: form.country.trim() || 'Colombia',
        ...(form.tax_id.trim() ? { tax_id: form.tax_id.trim() } : {}),
      };

      if (editingSupplierId) {
        await fetchClient(`/api/resource/supplier/${encodeURIComponent(editingSupplierId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setFeedback({
          type: 'success',
          text: `Proveedor "${payload.supplier_name}" actualizado correctamente.`,
        });
      } else {
        await fetchClient('/api/resource/supplier', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback({
          type: 'success',
          text: `Proveedor "${payload.supplier_name}" registrado en el sistema correctamente.`,
        });
      }

      resetForm();
      await loadSuppliers();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo guardar el proveedor (verifica tus permisos de rol).',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDisabled = async (sup: SupplierRecord) => {
    if (!canEdit) return;
    const nextDisabled = sup.disabled ? 0 : 1;
    setFeedback(null);
    try {
      await fetchClient(`/api/resource/supplier/${encodeURIComponent(sup.name)}`, {
        method: 'PUT',
        body: JSON.stringify({ disabled: nextDisabled }),
      });
      setFeedback({
        type: 'success',
        text: `Proveedor "${sup.supplier_name || sup.name}" ${nextDisabled ? 'desactivado' : 'reactivado'} correctamente.`,
      });
      await loadSuppliers();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo cambiar el estado del proveedor.',
      });
    }
  };

  const openDeleteModal = (sup: SupplierRecord) => {
    setDeleteTarget(sup);
    setDeleteConfirmText('');
    setDeleteBlockedReason(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !canDelete) return;
    if (deleteConfirmText.trim() !== deleteTarget.name) return;

    setDeleting(true);
    setDeleteBlockedReason(null);
    setFeedback(null);
    try {
      await fetchClient(`/api/resource/supplier/${encodeURIComponent(deleteTarget.name)}`, {
        method: 'DELETE',
      });
      setFeedback({
        type: 'success',
        text: `Proveedor "${deleteTarget.supplier_name || deleteTarget.name}" eliminado permanentemente del sistema.`,
      });
      setDeleteTarget(null);
      setDeleteConfirmText('');
      await loadSuppliers();
    } catch (err: any) {
      const msg = String(err?.message || 'No se pudo eliminar el proveedor.');
      // Si ERPNext bloquea el borrado físico por documentos vinculados (órdenes/recepciones), ofrecer desactivar
      if (
        msg.toLowerCase().includes('linked') ||
        msg.toLowerCase().includes('vinculad') ||
        msg.toLowerCase().includes('cannot delete') ||
        msg.toLowerCase().includes('417') ||
        msg.toLowerCase().includes('500')
      ) {
        setDeleteBlockedReason(
          'Este proveedor ya tiene Órdenes de Compra o Recepciones registradas en el sistema. Por integridad contable no se puede borrar físicamente, pero puedes desactivarlo de forma segura.'
        );
      } else {
        setDeleteBlockedReason(msg);
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleDisableFromDeleteModal = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await fetchClient(`/api/resource/supplier/${encodeURIComponent(deleteTarget.name)}`, {
        method: 'PUT',
        body: JSON.stringify({ disabled: 1 }),
      });
      setFeedback({
        type: 'success',
        text: `Proveedor "${deleteTarget.supplier_name || deleteTarget.name}" desactivado de forma segura (se conserva el historial de compras).`,
      });
      setDeleteTarget(null);
      setDeleteBlockedReason(null);
      await loadSuppliers();
    } catch (err: any) {
      setDeleteBlockedReason(err?.message || 'No se pudo desactivar el proveedor.');
    } finally {
      setDeleting(false);
    }
  };

  const activeCount = suppliers.filter((s) => !s.disabled).length;

  const handleExportCsv = () => {
    downloadCsv(
      'proveedores-materia-prima',
      ['ID', 'Nombre Proveedor', 'Grupo', 'Tipo', 'País', 'Moneda', 'Estado'],
      filteredSuppliers.map((s) => [
        s.name,
        s.supplier_name || s.name,
        s.supplier_group || '',
        s.supplier_type || '',
        s.country || '',
        s.default_currency || 'COP',
        s.disabled ? 'Inactivo' : 'Activo',
      ]),
    );
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4 print:hidden'>
        {/* Encabezado ejecutivo blanco */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='min-w-0'>
            <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
              <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconBuildingStore className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Proveedores de Materia Prima
              </h1>
            </div>
          </div>

          <div className='flex w-full shrink-0 flex-wrap items-center gap-2 lg:w-auto'>
            <PrintWithSignaturesButton
              documentCode='COMPRAS-PROVEEDORES-LISTADO'
              signatureLabels={pdfSignatureLabels}
              slots={pdfSignatureSlots}
              onChangeSlots={setPdfSignatureSlots}
              buttonLabel='Exportar PDF'
              className='h-9 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50 print:hidden'
            />
            <Button
              variant='outline'
              size='sm'
              className='h-9 gap-1.5'
              onClick={handleExportCsv}
              disabled={loading || filteredSuppliers.length === 0}
            >
              <IconDownload className='h-4 w-4' />
              Exportar Excel
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-9 gap-1.5'
              onClick={() => loadSuppliers()}
              disabled={loading}
            >
              <IconRefresh className='h-4 w-4' />
              Actualizar
            </Button>
            {canCreate && (
              <Button
                size='sm'
                className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
                onClick={() => (showForm ? resetForm() : openCreateForm())}
              >
                {showForm ? (
                  <>
                    <IconX className='h-4 w-4' /> Cerrar Formulario
                  </>
                ) : (
                  <>
                    <IconPlus className='h-4 w-4' /> Nuevo Proveedor
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

      {/* Aviso de solo lectura para roles sin jefatura */}
      {!canCreate && !canEdit && !canDelete && (
        <Alert className='border-amber-300 bg-amber-50 text-amber-950'>
          <IconLock className='h-4 w-4 text-amber-600' />
          <AlertDescription className='text-sm'>
            <strong>Modo solo lectura ({activeRole?.name || 'Rol actual'}):</strong> solo los perfiles de jefatura (Administrador, Jefe de Compras o Supervisor) pueden modificar o eliminar proveedores.
          </AlertDescription>
        </Alert>
      )}

      {/* Mensajes */}
      {feedback && (
        <Alert
          variant={feedback.type === 'error' ? 'destructive' : 'default'}
          className={feedback.type === 'success' ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : ''}
        >
          <AlertDescription className='flex items-center justify-between'>
            <span>{feedback.text}</span>
            <button type='button' onClick={() => setFeedback(null)} className='opacity-70 hover:opacity-100'>
              <IconX className='h-4 w-4' />
            </button>
          </AlertDescription>
        </Alert>
      )}

      {/* Métricas */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Total Proveedores
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {suppliers.length}
          </p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
            Proveedores Activos
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
            {activeCount}
          </p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Coincidencias Filtradas
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {filteredSuppliers.length}
          </p>
        </div>
      </div>

      {/* Formulario Crear / Editar Proveedor */}
      {showForm && (canCreate || canEdit) && (
        <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='border-b border-emerald-950/10 pb-3.5'>
            <CardTitle className='text-base font-bold'>
              {editingSupplierId ? `Editar Proveedor (${editingSupplierId})` : 'Registrar Nuevo Proveedor'}
            </CardTitle>
          </CardHeader>
          <CardContent className='pt-4'>
            <form onSubmit={handleSaveSupplier} className='grid grid-cols-1 gap-4 md:grid-cols-6'>
              <div className='space-y-1.5 md:col-span-3'>
                <Label htmlFor='sup-name'>Nombre / Razón Social *</Label>
                <Input
                  id='sup-name'
                  placeholder='Ej: Frutos del Valle S.A.S.'
                  value={form.supplier_name}
                  onChange={(e) => setForm({ ...form, supplier_name: e.target.value })}
                  className='h-9 bg-white'
                  required
                />
              </div>
              <div className='space-y-1.5 md:col-span-3'>
                <Label htmlFor='sup-tax'>NIT / Identificación Fiscal</Label>
                <Input
                  id='sup-tax'
                  placeholder='Ej: 900123456-7'
                  value={form.tax_id}
                  onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
                  className='h-9 bg-white'
                />
              </div>
              <div className='space-y-1.5 md:col-span-2'>
                <Label htmlFor='sup-type'>Tipo de Proveedor</Label>
                <select
                  id='sup-type'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={form.supplier_type}
                  onChange={(e) => setForm({ ...form, supplier_type: e.target.value })}
                >
                  <option value='Company'>Empresa (Persona Jurídica)</option>
                  <option value='Individual'>Persona Natural</option>
                  <option value='Partnership'>Sociedad / Cooperativa</option>
                </select>
              </div>
              <div className='space-y-1.5 md:col-span-2'>
                <Label htmlFor='sup-group'>Grupo de Proveedor</Label>
                <select
                  id='sup-group'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={form.supplier_group}
                  onChange={(e) => setForm({ ...form, supplier_group: e.target.value })}
                >
                  {supplierGroups.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                  {form.supplier_group && !supplierGroups.includes(form.supplier_group) && (
                    <option value={form.supplier_group}>{form.supplier_group}</option>
                  )}
                </select>
              </div>
              <div className='space-y-1.5 md:col-span-2'>
                <Label htmlFor='sup-country'>País</Label>
                <select
                  id='sup-country'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={form.country || 'Colombia'}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                >
                  <option value='Colombia'>Colombia</option>
                  <option value='United States'>Estados Unidos</option>
                  <option value='Chile'>Chile</option>
                  <option value='Peru'>Perú</option>
                  <option value='Ecuador'>Ecuador</option>
                  <option value='Argentina'>Argentina</option>
                  <option value='Brazil'>Brasil</option>
                  <option value='Mexico'>México</option>
                  <option value='Panama'>Panamá</option>
                  <option value='Costa Rica'>Costa Rica</option>
                  <option value='Bolivia'>Bolivia</option>
                  <option value='Uruguay'>Uruguay</option>
                  <option value='Paraguay'>Paraguay</option>
                  <option value='Venezuela'>Venezuela</option>
                  <option value='Canada'>Canadá</option>
                  <option value='Spain'>España</option>
                  <option value='Italy'>Italia</option>
                  <option value='Germany'>Alemania</option>
                  <option value='France'>Francia</option>
                  <option value='Turkey'>Turquía</option>
                  <option value='India'>India</option>
                  <option value='China'>China</option>
                  <option value='Vietnam'>Vietnam</option>
                  <option value='Australia'>Australia</option>
                </select>
              </div>
              <div className='md:col-span-6 flex justify-end gap-2 border-t border-emerald-950/10 pt-3'>
                <Button type='button' variant='outline' size='sm' className='h-9 px-4' onClick={resetForm}>
                  Cancelar
                </Button>
                <Button
                  type='submit'
                  size='sm'
                  disabled={saving}
                  className='h-9 gap-1.5 bg-emerald-700 px-5 text-white hover:bg-emerald-800'
                >
                  <IconCheck className='h-4 w-4' />
                  {saving ? 'Guardando...' : editingSupplierId ? 'Guardar Cambios' : 'Guardar Proveedor'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Barra blanca de búsqueda y filtros desplegables */}
      <form
        onSubmit={handleSearchSubmit}
        className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
      >
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
            <div className='relative min-w-0 flex-1 sm:max-w-sm'>
              <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                type='search'
                placeholder='Buscar proveedor, grupo, NIT...'
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className='h-9 bg-white pl-9 pr-8 text-xs'
              />
              {search && (
                <button
                  type='button'
                  onClick={() => setSearch('')}
                  title='Limpiar búsqueda'
                  className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                >
                  <IconX className='h-3.5 w-3.5' />
                </button>
              )}
            </div>
            <Button
              type='submit'
              size='sm'
              className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs text-white hover:bg-emerald-800'
              disabled={loading}
            >
              <IconSearch className='h-3.5 w-3.5' />
              Buscar
            </Button>
          </div>

          <FilterToggleButton
            open={showFilters}
            onToggle={() => setShowFilters((v) => !v)}
            hasSearch={Boolean(search.trim())}
            activeCount={groupFilter !== 'ALL' ? 1 : 0}
            onClear={handleClearFilters}
          />
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:max-w-xs'>
            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Grupo de Proveedor</span>
              <select
                className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
              >
                <option value='ALL'>Todos los grupos</option>
                {supplierGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </form>

      {/* Tabla */}
      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='border-b border-emerald-950/10 pb-3.5'>
          <CardTitle className='text-base font-bold'>Directorio de Proveedores</CardTitle>
        </CardHeader>
        <CardContent className='pt-4'>
          {loading ? (
            <div className='py-10 text-center text-sm text-muted-foreground'>
              Cargando proveedores desde el sistema...
            </div>
          ) : filteredSuppliers.length === 0 ? (
            <div className='flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-muted-foreground'>
              <p>No se encontraron proveedores con ese criterio.</p>
              {(search.trim() || groupFilter !== 'ALL') && (
                <Button type='button' variant='outline' size='sm' onClick={handleClearFilters}>
                  Ver todos los proveedores
                </Button>
              )}
            </div>
          ) : (
            <div className='overflow-x-auto rounded-lg border border-emerald-950/10'>
              <Table>
                <TableHeader>
                  <TableRow className='bg-slate-50/80'>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Código / ID</TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Nombre del Proveedor</TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Tipo</TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Grupo</TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>País</TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Estado</TableHead>
                    {(canEdit || canDelete) && (
                      <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Acciones</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedSuppliers.map((sup) => {
                    const typeLabel =
                      sup.supplier_type === 'Individual'
                        ? 'Persona Natural'
                        : sup.supplier_type === 'Partnership'
                          ? 'Sociedad / Cooperativa'
                          : 'Empresa';
                    return (
                    <TableRow key={sup.name} className={sup.disabled ? 'opacity-65' : ''}>
                      <TableCell className='font-mono text-xs font-medium'>{sup.name}</TableCell>
                      <TableCell className='font-medium'>{sup.supplier_name || sup.name}</TableCell>
                      <TableCell className='text-xs'>{typeLabel}</TableCell>
                      <TableCell className='text-xs'>{sup.supplier_group || 'Frutos Secos y Semillas'}</TableCell>
                      <TableCell className='text-xs'>{sup.country || 'Colombia'}</TableCell>
                      <TableCell>
                        <Badge
                          variant='outline'
                          className={
                            sup.disabled
                              ? 'border-red-300 bg-red-50 text-red-700'
                              : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          }
                        >
                          {sup.disabled ? 'Inactivo' : 'Activo'}
                        </Badge>
                      </TableCell>
                      {(canEdit || canDelete) && (
                        <TableCell className='text-right'>
                          <div className='inline-flex items-center justify-end gap-1'>
                            {canEdit && (
                              <>
                                <Button
                                  size='sm'
                                  variant='outline'
                                  className='h-7 px-2 text-xs'
                                  onClick={() => openEditForm(sup)}
                                  title='Editar proveedor'
                                >
                                  <IconEdit className='h-3.5 w-3.5' />
                                </Button>
                                <Button
                                  size='sm'
                                  variant='outline'
                                  className='h-7 px-2 text-xs'
                                  onClick={() => handleToggleDisabled(sup)}
                                  title={sup.disabled ? 'Reactivar proveedor' : 'Desactivar proveedor'}
                                >
                                  <IconBan className='h-3.5 w-3.5' />
                                </Button>
                              </>
                            )}
                            {canDelete && (
                              <Button
                                size='sm'
                                variant='outline'
                                className='h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => openDeleteModal(sup)}
                                title='Eliminar proveedor (requiere confirmación de seguridad)'
                              >
                                <IconTrash className='mr-1 h-3.5 w-3.5' />
                                Eliminar
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {!loading && filteredSuppliers.length > 0 && (
            <TablePagination
              className='mt-3'
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredSuppliers.length}
              pageSize={PAGE_SIZE}
              currentCount={paginatedSuppliers.length}
              onPageChange={setCurrentPage}
              loading={loading}
              itemLabel='proveedores'
            />
          )}
        </CardContent>
      </Card>

      {/* Modal de Doble Confirmación de Seguridad para Eliminar Proveedor */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Confirmación de Seguridad: Eliminar Proveedor
            </DialogTitle>
            <DialogDescription className='space-y-2 pt-1'>
              <span>
                Esta acción intentará eliminar permanentemente el proveedor{' '}
                <strong className='text-foreground'>{deleteTarget?.supplier_name || deleteTarget?.name}</strong>{' '}
                y quedará registrada en la auditoría de seguridad con tu rol (<strong>{activeRole?.name}</strong>).
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-3 py-2'>
            <div className='rounded-md border border-red-200 bg-red-50/70 p-3 text-xs text-red-900'>
              Para confirmar, escribe exactamente el código/ID del proveedor:{' '}
              <span className='font-mono font-bold select-all'>{deleteTarget?.name}</span>
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='confirm-delete-input'>Escribe el código/ID exacto</Label>
              <Input
                id='confirm-delete-input'
                placeholder={deleteTarget?.name || ''}
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                autoComplete='off'
              />
            </div>

            {deleteBlockedReason && (
              <Alert variant='destructive' className='space-y-2'>
                <AlertDescription className='text-xs space-y-2'>
                  <p>{deleteBlockedReason}</p>
                  {canEdit && !deleteTarget?.disabled && (
                    <Button
                      type='button'
                      size='sm'
                      variant='outline'
                      className='mt-1 bg-white text-red-800 hover:bg-red-100'
                      onClick={handleDisableFromDeleteModal}
                      disabled={deleting}
                    >
                      <IconBan className='mr-1.5 h-3.5 w-3.5' />
                      Desactivar proveedor de forma segura
                    </Button>
                  )}
                </AlertDescription>
              </Alert>
            )}
          </div>

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              type='button'
              variant='outline'
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button
              type='button'
              variant='destructive'
              onClick={handleConfirmDelete}
              disabled={deleting || deleteConfirmText.trim() !== (deleteTarget?.name || '')}
            >
              <IconTrash className='mr-1.5 h-4 w-4' />
              {deleting ? 'Eliminando...' : 'Confirmar Eliminación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
      <CorporatePdfReport
        title='Directorio Oficial de Proveedores (Tiempo Real)'
        subtitle='Módulo de Compras y Abastecimiento'
        kpis={[
          { label: 'Total Proveedores', value: suppliers.length },
          { label: 'Proveedores Activos', value: activeCount },
          { label: 'Registros Filtrados', value: filteredSuppliers.length },
        ]}
        columns={[
          { header: 'Proveedor', key: 'name' },
          { header: 'Grupo / Categoría', key: 'group' },
          { header: 'Tipo', key: 'type', align: 'center' },
          { header: 'NIT / ID Fiscal', key: 'taxId', align: 'center' },
          { header: 'País', key: 'country', align: 'center' },
          { header: 'Estado', key: 'status', align: 'center' },
        ]}
        rows={filteredSuppliers.map((s) => ({
          name: s.supplier_name || s.name,
          group: s.supplier_group || '—',
          type: s.supplier_type || '—',
          taxId: s.tax_id || '—',
          country: s.country || 'Colombia',
          status: s.disabled ? 'Inactivo' : 'Activo',
        }))}
        signatureLabels={pdfSignatureLabels}
        signatureSlots={pdfSignatureSlots}
      />
    </PageContainer>
  );
}
