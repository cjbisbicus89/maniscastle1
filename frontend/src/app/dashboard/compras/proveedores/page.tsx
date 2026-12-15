'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { fetchClient } from '@/lib/api/fetch-client';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
  disabled?: number;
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
    supplier_group: 'Todos los grupos de proveedores',
    country: 'Colombia',
    tax_id: '',
  });

  const loadSuppliers = async () => {
    setLoading(true);
    try {
      const res = await fetchClient<any>('/api/resource/supplier?limit_page_length=200');
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setSuppliers(rows);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Error al cargar proveedores desde ERPNext' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      [s.name, s.supplier_name, s.supplier_group, s.country, s.tax_id]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [suppliers, search]);

  const resetForm = () => {
    setEditingSupplierId(null);
    setShowForm(false);
    setForm({
      supplier_name: '',
      supplier_type: 'Company',
      supplier_group: 'Todos los grupos de proveedores',
      country: 'Colombia',
      tax_id: '',
    });
  };

  const openCreateForm = () => {
    setEditingSupplierId(null);
    setForm({
      supplier_name: '',
      supplier_type: 'Company',
      supplier_group: 'Todos los grupos de proveedores',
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
      supplier_group: sup.supplier_group || 'Todos los grupos de proveedores',
      country: sup.country || 'Colombia',
      tax_id: sup.tax_id || '',
    });
    setShowForm(true);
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
          text: `Proveedor "${payload.supplier_name}" registrado en ERPNext correctamente.`,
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
        text: `Proveedor "${deleteTarget.supplier_name || deleteTarget.name}" eliminado permanentemente de ERPNext.`,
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
          'Este proveedor ya tiene Órdenes de Compra o Recepciones registradas en ERPNext. Por integridad contable no se puede borrar físicamente, pero puedes desactivarlo de forma segura.'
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
      <div className='w-full min-w-0 space-y-4'>
        {/* Encabezado ejecutivo blanco */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='min-w-0'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconBuildingStore className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Proveedores de Materia Prima
              </h1>
            </div>
            <p className='mt-0.5 text-xs text-muted-foreground'>
              Directorio maestro de proveedores, condiciones comerciales y estado operativo.
            </p>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button
              variant='outline'
              size='sm'
              className='h-9 gap-1.5'
              onClick={handleExportCsv}
              disabled={loading || filteredSuppliers.length === 0}
            >
              <IconDownload className='h-4 w-4' />
              Exportar CSV
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-9 gap-1.5'
              onClick={loadSuppliers}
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
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>Total Proveedores</CardDescription>
            <CardTitle className='text-2xl'>{suppliers.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>Proveedores Activos</CardDescription>
            <CardTitle className='text-2xl text-emerald-700'>{activeCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>Coincidencias Filtradas</CardDescription>
            <CardTitle className='text-2xl'>{filteredSuppliers.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Formulario Crear / Editar Proveedor */}
      {showForm && (canCreate || canEdit) && (
        <Card className='border-emerald-300/70'>
          <CardHeader>
            <CardTitle className='text-lg'>
              {editingSupplierId ? `Editar Proveedor (${editingSupplierId})` : 'Registrar Nuevo Proveedor'}
            </CardTitle>
            <CardDescription>
              Los cambios se sincronizan en tiempo real con ERPNext pasando por el Guard de seguridad del BFF.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSupplier} className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label htmlFor='sup-name'>Nombre / Razón Social *</Label>
                <Input
                  id='sup-name'
                  placeholder='Ej: Frutos del Valle S.A.S.'
                  value={form.supplier_name}
                  onChange={(e) => setForm({ ...form, supplier_name: e.target.value })}
                  required
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='sup-tax'>NIT / Identificación Fiscal</Label>
                <Input
                  id='sup-tax'
                  placeholder='Ej: 900123456-7'
                  value={form.tax_id}
                  onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='sup-type'>Tipo de Proveedor</Label>
                <select
                  id='sup-type'
                  className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm'
                  value={form.supplier_type}
                  onChange={(e) => setForm({ ...form, supplier_type: e.target.value })}
                >
                  <option value='Company'>Empresa (Company)</option>
                  <option value='Individual'>Persona Natural (Individual)</option>
                </select>
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='sup-country'>País</Label>
                <Input
                  id='sup-country'
                  placeholder='Colombia'
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                />
              </div>
              <div className='md:col-span-2 flex justify-end gap-2'>
                <Button type='button' variant='outline' onClick={resetForm}>
                  Cancelar
                </Button>
                <Button type='submit' disabled={saving}>
                  <IconCheck className='mr-1.5 h-4 w-4' />
                  {saving ? 'Guardando...' : editingSupplierId ? 'Guardar Cambios' : 'Guardar Proveedor'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Buscador y Tabla */}
      <Card>
        <CardHeader className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
          <div>
            <CardTitle className='text-lg'>Directorio de Proveedores</CardTitle>
            <CardDescription>Filtra por nombre, grupo, NIT o país.</CardDescription>
          </div>
          <div className='relative w-full sm:w-72'>
            <IconSearch className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              placeholder='Buscar proveedor...'
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className='pl-9'
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className='py-10 text-center text-sm text-muted-foreground'>
              Cargando proveedores desde ERPNext...
            </div>
          ) : filteredSuppliers.length === 0 ? (
            <div className='py-10 text-center text-sm text-muted-foreground'>
              No se encontraron proveedores con ese criterio.
            </div>
          ) : (
            <div className='rounded-md border overflow-x-auto'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código / ID</TableHead>
                    <TableHead>Nombre del Proveedor</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Grupo</TableHead>
                    <TableHead>País</TableHead>
                    <TableHead>Estado</TableHead>
                    {(canEdit || canDelete) && <TableHead className='text-right'>Acciones</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSuppliers.map((sup) => (
                    <TableRow key={sup.name} className={sup.disabled ? 'opacity-65' : ''}>
                      <TableCell className='font-mono text-xs font-medium'>{sup.name}</TableCell>
                      <TableCell className='font-medium'>{sup.supplier_name || sup.name}</TableCell>
                      <TableCell>{sup.supplier_type || 'Company'}</TableCell>
                      <TableCell>{sup.supplier_group || 'General'}</TableCell>
                      <TableCell>{sup.country || 'Colombia'}</TableCell>
                      <TableCell>
                        <Badge variant={sup.disabled ? 'destructive' : 'default'}>
                          {sup.disabled ? 'Inactivo' : 'Activo'}
                        </Badge>
                      </TableCell>
                      {(canEdit || canDelete) && (
                        <TableCell className='text-right'>
                          <div className='flex items-center justify-end gap-1.5'>
                            {canEdit && (
                              <>
                                <Button
                                  size='sm'
                                  variant='outline'
                                  className='h-8 px-2'
                                  onClick={() => openEditForm(sup)}
                                  title='Editar proveedor'
                                >
                                  <IconEdit className='h-4 w-4' />
                                </Button>
                                <Button
                                  size='sm'
                                  variant='outline'
                                  className='h-8 px-2'
                                  onClick={() => handleToggleDisabled(sup)}
                                  title={sup.disabled ? 'Reactivar proveedor' : 'Desactivar proveedor'}
                                >
                                  <IconBan className='h-4 w-4' />
                                </Button>
                              </>
                            )}
                            {canDelete && (
                              <Button
                                size='sm'
                                variant='destructive'
                                className='h-8 px-2.5'
                                onClick={() => openDeleteModal(sup)}
                                title='Eliminar proveedor (requiere confirmación de seguridad)'
                              >
                                <IconTrash className='mr-1 h-4 w-4' />
                                Eliminar
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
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
    </PageContainer>
  );
}
