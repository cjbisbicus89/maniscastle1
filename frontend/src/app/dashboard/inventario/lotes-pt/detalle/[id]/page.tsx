'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBan,
  IconBox,
  IconEdit,
  IconHistory,
  IconPackageImport,
  IconPower,
  IconTrash,
} from '@tabler/icons-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { Batch } from '@/features/inventario/types/inventory.types';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

function getFefoBadge(expiryDate?: string) {
  if (!expiryDate) {
    return { label: 'Sin vencimiento', cls: 'bg-slate-100 text-slate-600 border-slate-300', expired: false, soon: false };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {
      label: diffDays === 0 ? 'Vence hoy' : `Vencido hace ${Math.abs(diffDays)} día(s)`,
      cls: 'bg-red-100 text-red-800 border-red-300',
      expired: true,
      soon: false,
    };
  }
  if (diffDays <= 30) {
    return {
      label: `Próximo a vencer (${diffDays} días)`,
      cls: 'bg-amber-100 text-amber-900 border-amber-300',
      expired: false,
      soon: true,
    };
  }
  return { label: `Vigente (${diffDays} días)`, cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', expired: false, soon: false };
}

export default function LotesPtDetallePage() {
  const params = useParams();
  const router = useRouter();
  const qc = useQueryClient();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const batchIdParam = decodeURIComponent(String(params.id || ''));
  const routePerm = getPermissionForPath('/dashboard/inventario/lotes-pt/listado');
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canDelete = Boolean(routePerm?.canDelete && ['ADMIN', 'INVENTARIO', 'PRODUCCION'].includes((activeRole?.code || '').toUpperCase()));

  const [batch, setBatch] = useState<Batch | null>(null);
  const [warehouses, setWarehouses] = useState<Array<{ name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  // Modal Ingresar Stock
  const [stockOpen, setStockOpen] = useState(false);
  const [stockWarehouse, setStockWarehouse] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  // Modal Eliminar
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadBatch = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await inventoryManagementService.getBatch(batchIdParam);
      if (response.success && response.data) {
        setBatch(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar detalle del lote');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (batchIdParam) loadBatch();
    inventoryManagementService
      .getItemsMeta()
      .then((res) => {
        const list = res.data?.warehouses || [];
        setWarehouses(list);
        setStockWarehouse(
          list.find((w: any) => String(w.name).toLowerCase().includes('sucursal'))?.name ||
            list[0]?.name ||
            ''
        );
      })
      .catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchIdParam]);

  const handleToggleQuarantine = async () => {
    if (!batch) return;
    setToggling(true);
    try {
      const nextDisabled = batch.disabled ? 0 : 1;
      await inventoryManagementService.updateBatch(batch.name, { disabled: nextDisabled });
      toast.success(
        nextDisabled === 1 ? `Lote ${batch.name} puesto en Cuarentena` : `Lote ${batch.name} reactivado`
      );
      await loadBatch();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo cambiar el estado del lote');
    } finally {
      setToggling(false);
    }
  };

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batch) return;
    const qty = Number(stockQty);
    if (!qty || qty <= 0 || !stockWarehouse) {
      toast.error('Indica bodega y cantidad mayor a 0');
      return;
    }
    setSavingStock(true);
    try {
      await inventoryManagementService.adjustItemStock(batch.item, {
        warehouse: stockWarehouse,
        qty,
        batch_no: batch.name,
        remarks: `Ingreso al lote ${batch.name}`,
      });
      toast.success(`+${qty} ${batch.stock_uom || ''} ingresados al lote ${batch.name}`);
      setStockOpen(false);
      setStockQty('');
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      await loadBatch();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo ingresar stock al lote');
    } finally {
      setSavingStock(false);
    }
  };

  const handleDelete = async () => {
    if (!batch || deleteConfirmId.trim() !== batch.name) return;
    setDeleting(true);
    try {
      await inventoryManagementService.deleteBatch(batch.name);
      toast.success(`Lote ${batch.name} eliminado correctamente`);
      router.push('/dashboard/inventario/lotes-pt/listado');
    } catch (err: any) {
      toast.error(err?.message || 'No se puede eliminar un lote con movimientos vinculados. Usa Cuarentena.');
      setDeleting(false);
    }
  };

  if (loading) return <div className='p-3 sm:p-4 lg:p-6 text-center text-sm text-muted-foreground'>Cargando detalle del lote...</div>;
  if (error || !batch) {
    return (
      <div className='mx-auto max-w-4xl space-y-4 p-3 sm:p-4 lg:p-6'>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Lote no encontrado'}</AlertDescription>
        </Alert>
        <Link href='/dashboard/inventario/lotes-pt/listado'>
          <Button variant='outline'>
            <IconArrowLeft className='mr-2 h-4 w-4' /> Volver a Lotes PT
          </Button>
        </Link>
      </div>
    );
  }

  const fefo = getFefoBadge(batch.expiry_date);
  const isDisabled = Boolean(batch.disabled);

  return (
    <div className='w-full space-y-4 p-3 sm:p-4 lg:p-6'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-wrap items-center gap-3'>
          <Link href='/dashboard/inventario/lotes-pt/listado'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-white'>
              <IconArrowLeft className='h-4 w-4' /> Volver
            </Button>
          </Link>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconBox className='h-4 w-4' />
          </span>
          <div className='flex flex-wrap items-center gap-2'>
            <h1 className='font-mono text-base font-bold tracking-tight text-foreground sm:text-lg'>
              {batch.name}
            </h1>
            <Badge variant='outline' className={fefo.cls}>
              {fefo.label}
            </Badge>
            <Badge
              variant='outline'
              className={
                isDisabled
                  ? 'border-amber-300 bg-amber-100 text-amber-900'
                  : 'border-emerald-300 bg-emerald-100 text-emerald-800'
              }
            >
              {isDisabled ? 'En Cuarentena' : 'Activo'}
            </Badge>
          </div>
        </div>
        <Link href='/dashboard/inventario/historial'>
          <Button variant='outline' size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-white'>
            <IconHistory className='h-4 w-4' /> Historial de Movimientos
          </Button>
        </Link>
      </div>

      {(fefo.expired || fefo.soon) && (
        <Alert className={fefo.expired ? 'border-red-300 bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-900'}>
          <IconAlertTriangle className='h-4 w-4' />
          <AlertDescription className='text-xs font-medium'>
            Alerta FEFO: {fefo.label}. {fefo.expired ? 'Se recomienda poner este lote en Cuarentena inmediatamente.' : 'Prioriza este lote para las próximas salidas o ventas.'}
          </AlertDescription>
        </Alert>
      )}

      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='border-b border-emerald-950/10 pb-3.5'>
          <CardTitle className='text-base font-semibold'>
            {batch.item_name || batch.item}{' '}
            <span className='font-mono text-xs font-normal text-muted-foreground'>({batch.item})</span>
          </CardTitle>
        </CardHeader>

        <CardContent className='space-y-6 pt-5'>
          <div className='grid grid-cols-1 gap-4 rounded-xl border border-emerald-950/10 bg-slate-50/50 p-4 sm:grid-cols-3'>
            <div>
              <p className='text-xs text-muted-foreground'>Stock Disponible del Lote</p>
              <p className='mt-1 font-mono text-2xl font-bold text-emerald-700'>
                {Number(batch.batch_qty || 0).toLocaleString('es-CO')} {batch.stock_uom || ''}
              </p>
            </div>
            <div>
              <p className='text-xs text-muted-foreground'>Fecha de Fabricación</p>
              <p className='mt-1 text-base font-semibold'>{batch.manufacturing_date || '-'}</p>
            </div>
            <div>
              <p className='text-xs text-muted-foreground'>Fecha de Vencimiento</p>
              <p className='mt-1 text-base font-semibold'>{batch.expiry_date || 'Sin fecha'}</p>
            </div>
          </div>

          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            <div>
              <p className='text-xs text-muted-foreground'>Proveedor / Origen</p>
              <p className='font-medium'>{batch.supplier_name || batch.supplier || 'Producción Interna'}</p>
            </div>
            <div>
              <p className='text-xs text-muted-foreground'>Referencial sistema</p>
              <p className='font-mono text-sm'>
                {batch.reference_name ? `${batch.reference_doctype}: ${batch.reference_name}` : '-'}
              </p>
            </div>
            {batch.description && (
              <div className='sm:col-span-2'>
                <p className='text-xs text-muted-foreground'>Descripción / Notas</p>
                <p className='text-sm'>{batch.description}</p>
              </div>
            )}
          </div>

          {/* Acciones operativas */}
          <div className='flex flex-wrap gap-2 border-t pt-4'>
            {canCreate && !isDisabled && (
              <Button
                size='sm'
                onClick={() => setStockOpen(true)}
                className='bg-emerald-600 hover:bg-emerald-700'
              >
                <IconPackageImport className='mr-1.5 h-4 w-4' /> Ingresar Stock al Lote
              </Button>
            )}
            {canEdit && (
              <>
                <Link href={`/dashboard/inventario/lotes-pt/actualizar/${encodeURIComponent(batch.name)}`}>
                  <Button size='sm' variant='outline'>
                    <IconEdit className='mr-1.5 h-4 w-4' /> Editar Lote
                  </Button>
                </Link>
                <Button
                  size='sm'
                  variant='outline'
                  disabled={toggling}
                  onClick={handleToggleQuarantine}
                >
                  {isDisabled ? (
                    <>
                      <IconPower className='mr-1.5 h-4 w-4 text-emerald-600' /> Reactivar Lote
                    </>
                  ) : (
                    <>
                      <IconBan className='mr-1.5 h-4 w-4 text-amber-600' /> Poner en Cuarentena
                    </>
                  )}
                </Button>
              </>
            )}
            {canDelete && (
              <Button
                size='sm'
                variant='destructive'
                className='ml-auto'
                onClick={() => {
                  setDeleteConfirmId('');
                  setDeleteOpen(true);
                }}
              >
                <IconTrash className='mr-1.5 h-4 w-4' /> Eliminar Lote
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal Ingresar Stock */}
      <Dialog open={stockOpen} onOpenChange={setStockOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>Ingresar Stock al Lote</DialogTitle>
            <DialogDescription>
              Registra existencias confirmadas en bodega para <strong>{batch.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddStock} className='space-y-4'>
            <div className='space-y-1.5'>
              <Label>Bodega Destino *</Label>
              <Select value={stockWarehouse} onValueChange={setStockWarehouse}>
                <SelectTrigger>
                  <SelectValue placeholder='Seleccionar bodega' />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.name} value={w.name}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='space-y-1.5'>
              <Label>Cantidad ({batch.stock_uom || 'UOM'}) *</Label>
              <Input
                type='number'
                min='0.01'
                step='0.01'
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => setStockOpen(false)}>
                Cancelar
              </Button>
              <Button
                type='submit'
                disabled={savingStock}
                className='bg-emerald-600 hover:bg-emerald-700'
              >
                {savingStock ? 'Confirmando...' : 'Confirmar Ingreso'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='text-red-700'>Eliminar Lote</DialogTitle>
            <DialogDescription>
              Escribe <strong className='font-mono'>{batch.name}</strong> para confirmar la eliminación permanente (solo lotes sin movimientos).
            </DialogDescription>
          </DialogHeader>
          <Input
            value={deleteConfirmId}
            onChange={(e) => setDeleteConfirmId(e.target.value)}
            placeholder={batch.name}
          />
          <DialogFooter>
            <Button variant='outline' onClick={() => setDeleteOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant='destructive'
              disabled={deleting || deleteConfirmId.trim() !== batch.name}
              onClick={handleDelete}
            >
              {deleting ? 'Eliminando...' : 'Eliminar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
