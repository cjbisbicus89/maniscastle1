'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { IconArrowLeft, IconBox } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'sonner';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { Batch } from '@/features/inventario/types/inventory.types';

function addMonthsToDate(baseIso: string, months: number): string {
  const base = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return '';
  base.setMonth(base.getMonth() + months);
  return base.toISOString().split('T')[0];
}

export default function LotesPtActualizarPage() {
  const router = useRouter();
  const params = useParams();
  const batchIdParam = decodeURIComponent(String(params.id || ''));

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suppliers, setSuppliers] = useState<Array<{ name: string; supplier_name?: string }>>([]);

  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [manufacturingDate, setManufacturingDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [supplier, setSupplier] = useState('NONE');
  const [description, setDescription] = useState('');
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [batchRes, supRes] = await Promise.all([
          inventoryManagementService.getBatch(batchIdParam),
          inventoryManagementService.getSuppliers().catch(() => ({ success: true, data: [] })),
        ]);
        setSuppliers(supRes.data || []);

        if (batchRes.success && batchRes.data) {
          const b = batchRes.data as Batch;
          setItemCode(b.item || '');
          setItemName(b.item_name || b.item || '');
          setManufacturingDate(b.manufacturing_date || '');
          setExpiryDate(b.expiry_date || '');
          setSupplier(b.supplier || 'NONE');
          setDescription(b.description || '');
          setDisabled(Boolean(b.disabled));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar el lote');
      } finally {
        setLoading(false);
      }
    };
    if (batchIdParam) loadData();
  }, [batchIdParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, any> = {
        manufacturing_date: manufacturingDate || null,
        expiry_date: expiryDate || null,
        description: description.trim(),
        disabled: disabled ? 1 : 0,
        supplier: supplier && supplier !== 'NONE' ? supplier : null,
      };
      await inventoryManagementService.updateBatch(batchIdParam, payload);
      toast.success(`Lote ${batchIdParam} actualizado correctamente`);
      router.push('/dashboard/inventario/lotes-pt/listado');
    } catch (err: any) {
      setError(err?.message || 'Error al actualizar el lote en el sistema');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className='p-3 sm:p-4 lg:p-6 text-center text-sm text-muted-foreground'>Cargando lote...</div>;
  }

  return (
    <div className='w-full space-y-4 p-3 sm:p-4 lg:p-6'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex items-center gap-3'>
          <Link href='/dashboard/inventario/lotes-pt/listado'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-white'>
              <IconArrowLeft className='h-4 w-4' /> Volver
            </Button>
          </Link>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconBox className='h-4 w-4' />
          </span>
          <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>
            Editar Lote PT: {batchIdParam}
          </h1>
        </div>
      </div>

      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='border-b border-emerald-950/10 pb-3.5'>
          <CardTitle className='text-base font-semibold'>Datos del Lote</CardTitle>
        </CardHeader>

        <CardContent className='pt-5'>
          <form onSubmit={handleSubmit} className='space-y-6'>
            {error && (
              <Alert variant='destructive'>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Producto (Inmutable en el sistema)</Label>
                <Input value={`${itemName} (${itemCode})`} disabled />
              </div>
              <div className='space-y-1.5'>
                <Label>ID del Lote (Inmutable en el sistema)</Label>
                <Input value={batchIdParam} disabled className='font-mono' />
              </div>
            </div>

            <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Fecha de Fabricación</Label>
                <Input
                  type='date'
                  value={manufacturingDate}
                  onChange={(e) => setManufacturingDate(e.target.value)}
                />
              </div>
              <div className='space-y-1.5'>
                <div className='flex items-center justify-between'>
                  <Label>Fecha de Vencimiento (FEFO)</Label>
                  <div className='flex gap-1'>
                    {[
                      { label: '+3m', m: 3 },
                      { label: '+6m', m: 6 },
                      { label: '+1a', m: 12 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type='button'
                        onClick={() => setExpiryDate(addMonthsToDate(manufacturingDate, opt.m))}
                        className='rounded border bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium hover:bg-muted'
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <Input
                  type='date'
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
            </div>

            <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Proveedor (Opcional)</Label>
                <Select value={supplier} onValueChange={setSupplier}>
                  <SelectTrigger>
                    <SelectValue placeholder='Ninguno (Producción Interna)' />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='NONE'>Ninguno (Producción Interna)</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.name} value={s.name}>
                        {s.supplier_name || s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className='flex items-center justify-between rounded-lg border border-emerald-950/10 bg-slate-50/50 p-3.5'>
                <div>
                  <p className='text-sm font-medium'>Estado de Cuarentena</p>
                  <p className='text-xs text-muted-foreground'>
                    {disabled ? 'Lote bloqueado (Cuarentena)' : 'Lote activo para ventas y despacho'}
                  </p>
                </div>
                <Switch checked={disabled} onCheckedChange={setDisabled} />
              </div>
            </div>

            <div className='space-y-1.5'>
              <Label>Descripción / Observaciones</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder='Notas de calidad o trazabilidad...'
              />
            </div>

            <div className='flex justify-end gap-3 border-t pt-4'>
              <Link href='/dashboard/inventario/lotes-pt/listado'>
                <Button type='button' variant='outline'>
                  Cancelar
                </Button>
              </Link>
              <Button
                type='submit'
                disabled={saving}
                className='bg-emerald-600 hover:bg-emerald-700'
              >
                {saving ? 'Guardando...' : 'Guardar Cambios'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
