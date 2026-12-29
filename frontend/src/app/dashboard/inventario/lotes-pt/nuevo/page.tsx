'use client';

import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBox,
  IconCheck,
  IconSparkles,
  IconWand,
} from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';

interface CatalogItemOption {
  name: string;
  item_code: string;
  item_name: string;
  item_group?: string;
  stock_uom?: string;
  has_batch_no?: boolean;
  valuation_rate?: number;
  standard_rate?: number;
}

function addMonthsToDate(baseIso: string, months: number): string {
  const base = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return '';
  base.setMonth(base.getMonth() + months);
  return base.toISOString().split('T')[0];
}

export default function LotesPtNuevoPage() {
  const router = useRouter();
  const qc = useQueryClient();

  const [loading, setLoading] = useState(false);
  const [enablingBatch, setEnablingBatch] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [items, setItems] = useState<CatalogItemOption[]>([]);
  const [suppliers, setSuppliers] = useState<Array<{ name: string; supplier_name?: string }>>([]);
  const [warehouses, setWarehouses] = useState<Array<{ name: string }>>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const today = new Date().toISOString().split('T')[0];
  const [itemCode, setItemCode] = useState('');
  const [batchId, setBatchId] = useState('');
  const [manufacturingDate, setManufacturingDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState(addMonthsToDate(today, 6));
  const [supplier, setSupplier] = useState('NONE');
  const [description, setDescription] = useState('');

  // Stock inicial opcional del lote
  const [openingQty, setOpeningQty] = useState('');
  const [openingWarehouse, setOpeningWarehouse] = useState('');

  const loadOptions = async () => {
    setLoadingOptions(true);
    try {
      const [itemsRes, suppliersRes, metaRes] = await Promise.all([
        inventoryManagementService.getItems(),
        inventoryManagementService.getSuppliers().catch(() => ({ success: true, data: [] })),
        inventoryManagementService.getItemsMeta().catch(() => ({ success: true, data: { warehouses: [] } as any })),
      ]);

      const rawItems: CatalogItemOption[] = (itemsRes.data || []).map((i: any) => ({
        name: i.name || i.item_code,
        item_code: i.item_code || i.name,
        item_name: i.item_name || i.item_code || i.name,
        item_group: i.item_group,
        stock_uom: i.stock_uom,
        has_batch_no: Boolean(i.has_batch_no),
        valuation_rate: Number(i.valuation_rate || 0),
        standard_rate: Number(i.standard_rate || 0),
      }));
      // Mostrar primero los productos que ya tienen manejo de lotes activo
      rawItems.sort((a, b) => Number(b.has_batch_no) - Number(a.has_batch_no));
      setItems(rawItems);
      setSuppliers(suppliersRes.data || []);

      const whList = metaRes.data?.warehouses || [];
      setWarehouses(whList);
      const preferredWh =
        whList.find((w: any) => String(w.name).toLowerCase().includes('sucursal'))?.name ||
        whList[0]?.name ||
        '';
      setOpeningWarehouse(preferredWh);
    } catch (err) {
      console.error('Error loading options:', err);
      setError('No se pudieron cargar los productos desde el sistema.');
    } finally {
      setLoadingOptions(false);
    }
  };

  useEffect(() => {
    loadOptions();
  }, []);

  const selectedItem = useMemo(
    () => items.find((i) => i.item_code === itemCode) || null,
    [items, itemCode]
  );

  const handleGenerateBatchId = (code?: string) => {
    const sku = (code || itemCode || 'PT').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 14).toUpperCase();
    const stamp = (manufacturingDate || today).replace(/-/g, '');
    const rnd = String(Math.floor(100 + Math.random() * 900));
    setBatchId(`LOTE-${sku}-${stamp}-${rnd}`);
  };

  const handleItemChange = (code: string) => {
    setItemCode(code);
    setError(null);
    if (!batchId.trim()) {
      handleGenerateBatchId(code);
    }
  };

  const handleEnableBatchForItem = async () => {
    if (!selectedItem) return;
    setEnablingBatch(true);
    setError(null);
    try {
      await inventoryManagementService.enableBatchTracking(selectedItem.item_code);
      setItems((prev) =>
        prev.map((i) => (i.item_code === selectedItem.item_code ? { ...i, has_batch_no: true } : i))
      );
      toast.success(`Control de lotes activado para ${selectedItem.item_name}`);
    } catch (err: any) {
      const msg =
        err?.message ||
        'el sistema no permite activar lotes en productos que ya tienen transacciones confirmadas. Crea un producto nuevo con "Manejar Lotes" activado desde Catálogo de Productos.';
      setError(msg);
      toast.error(msg);
    } finally {
      setEnablingBatch(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!itemCode) {
      setError('Debes seleccionar un producto.');
      return;
    }
    if (selectedItem && !selectedItem.has_batch_no) {
      setError(
        `El producto "${selectedItem.item_name}" no tiene activado el manejo de lotes. Actívalo primero con el botón de arriba o elige un producto con lotes habilitados.`
      );
      return;
    }
    if (!batchId.trim()) {
      setError('Debes ingresar o generar un ID de lote.');
      return;
    }

    const qtyNum = Number(openingQty || 0);
    if (qtyNum > 0 && !openingWarehouse) {
      setError('Selecciona la bodega destino para el stock inicial del lote.');
      return;
    }

    try {
      setLoading(true);
      const payload: any = {
        item: itemCode,
        batch_id: batchId.trim(),
        manufacturing_date: manufacturingDate || undefined,
        expiry_date: expiryDate || undefined,
        description: description.trim() || undefined,
      };
      if (supplier && supplier !== 'NONE') {
        payload.supplier = supplier;
      }

      const created = await inventoryManagementService.createBatch(payload);
      const createdName = (created?.data as any)?.name || batchId.trim();

      if (qtyNum > 0 && openingWarehouse) {
        await inventoryManagementService.adjustItemStock(itemCode, {
          warehouse: openingWarehouse,
          qty: qtyNum,
          rate: selectedItem?.valuation_rate || selectedItem?.standard_rate || 1,
          batch_no: createdName,
          remarks: `Stock inicial al crear lote ${createdName}`,
        });
        qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      }

      toast.success(
        qtyNum > 0
          ? `Lote ${createdName} creado con ${qtyNum} ${selectedItem?.stock_uom || ''} en ${openingWarehouse}`
          : `Lote ${createdName} creado correctamente`
      );
      router.push('/dashboard/inventario/lotes-pt/listado');
    } catch (err: any) {
      setError(err?.message || 'Error al crear el lote en el sistema');
    } finally {
      setLoading(false);
    }
  };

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
            Nuevo Lote de Producto Terminado
          </h1>
        </div>
        <Link href='/dashboard/inventario/productos'>
          <Button variant='outline' size='sm' className='h-9 whitespace-nowrap bg-white'>
            Ir a Catálogo de Productos
          </Button>
        </Link>
      </div>

      <div className='grid grid-cols-1 items-start gap-4 lg:grid-cols-12'>
        <Card className='lg:col-span-8 rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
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
              {/* Producto */}
              <div className='space-y-1.5'>
                <Label>Producto *</Label>
                <Select
                  value={itemCode}
                  onValueChange={handleItemChange}
                  disabled={loadingOptions}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        loadingOptions ? 'Cargando productos...' : '-- Seleccionar producto --'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((it) => (
                      <SelectItem key={it.item_code} value={it.item_code}>
                        {it.item_name} ({it.item_code}){' '}
                        {it.has_batch_no ? '✓ Lotes' : '· Sin lotes'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedItem && (
                  <div className='flex flex-wrap items-center gap-1.5 pt-1'>
                    <Badge
                      variant='outline'
                      className={
                        selectedItem.has_batch_no
                          ? 'border-emerald-300 bg-emerald-50 text-[11px] text-emerald-800'
                          : 'border-amber-300 bg-amber-50 text-[11px] text-amber-900'
                      }
                    >
                      {selectedItem.has_batch_no ? (
                        <>
                          <IconCheck className='mr-1 h-3 w-3' /> Lotes habilitados
                        </>
                      ) : (
                        <>
                          <IconAlertTriangle className='mr-1 h-3 w-3' /> Sin control de lotes
                        </>
                      )}
                    </Badge>
                    {selectedItem.stock_uom && (
                      <Badge variant='secondary' className='text-[10px]'>
                        UOM: {selectedItem.stock_uom}
                      </Badge>
                    )}
                  </div>
                )}
              </div>

              {/* ID del Lote */}
              <div className='space-y-1.5'>
                <div className='flex items-center justify-between'>
                  <Label>ID del Lote *</Label>
                  <Button
                    type='button'
                    variant='ghost'
                    size='sm'
                    className='h-6 gap-1 px-2 text-xs text-emerald-700'
                    onClick={() => handleGenerateBatchId()}
                  >
                    <IconWand className='h-3.5 w-3.5' />
                    Generar ID
                  </Button>
                </div>
                <Input
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  placeholder='Ej. LOTE-MANI-20261209-001'
                  required
                />
              </div>
            </div>

            {/* Alerta + botón 1 clic si el producto no tiene has_batch_no */}
            {selectedItem && !selectedItem.has_batch_no && (
              <div className='flex flex-col justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50/70 p-4 sm:flex-row sm:items-center'>
                <div className='text-xs text-amber-950'>
                  <p className='font-semibold'>
                    Este producto aún no tiene activado el manejo de lotes en el sistema.
                  </p>
                  <p className='mt-0.5 opacity-90'>
                    Puedes habilitarlo con un clic (si no tiene transacciones previas) o crear un nuevo producto con lotes activos.
                  </p>
                </div>
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  disabled={enablingBatch}
                  onClick={handleEnableBatchForItem}
                  className='shrink-0 border-amber-400 bg-white text-amber-900 hover:bg-amber-100'
                >
                  <IconSparkles className='mr-1.5 h-3.5 w-3.5' />
                  {enablingBatch ? 'Activando...' : 'Habilitar Lotes Ahora'}
                </Button>
              </div>
            )}

            {/* Fechas */}
            <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Fecha de Fabricación *</Label>
                <Input
                  type='date'
                  value={manufacturingDate}
                  onChange={(e) => setManufacturingDate(e.target.value)}
                  required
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

            {/* Proveedor y Notas */}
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

              <div className='space-y-1.5'>
                <Label>Descripción / Observaciones</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder='Ej. Turno mañana, empacado al vacío...'
                />
              </div>
            </div>

            {/* Stock inicial opcional del lote */}
            <div className='space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4'>
              <div>
                <p className='text-sm font-semibold text-emerald-900'>
                  Stock Inicial del Lote (Opcional)
                </p>
                <p className='text-xs text-muted-foreground'>
                  Si ingresas una cantidad mayor a 0, se registrará automáticamente un ingreso confirmado (Material Receipt) vinculado a este lote.
                </p>
              </div>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <div className='space-y-1'>
                  <Label className='text-xs'>
                    Cantidad Inicial ({selectedItem?.stock_uom || 'UOM'})
                  </Label>
                  <Input
                    type='number'
                    min='0'
                    step='0.01'
                    value={openingQty}
                    onChange={(e) => setOpeningQty(e.target.value)}
                    placeholder='0'
                    className='bg-white'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs'>Bodega Destino</Label>
                  <Select value={openingWarehouse} onValueChange={setOpeningWarehouse}>
                    <SelectTrigger className='bg-white'>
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
              </div>
            </div>

            <div className='flex justify-end gap-3 border-t pt-4'>
              <Link href='/dashboard/inventario/lotes-pt/listado'>
                <Button type='button' variant='outline'>
                  Cancelar
                </Button>
              </Link>
              <Button
                type='submit'
                disabled={loading}
                className='bg-emerald-600 hover:bg-emerald-700'
              >
                {loading ? 'Guardando...' : 'Crear Lote PT'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ExecutiveFormSummaryCard
        title='Resumen Lote PT (FEFO)'
        badgeText='Producto Terminado'
        badgeTone='emerald'
        rows={[
          { label: 'Producto', value: itemCode || 'Sin seleccionar' },
          { label: 'Código de Lote', value: batchId || 'Automático', mono: true, highlight: true },
          { label: 'Fecha Registro', value: today },
        ]}
        checklistTitle='Control de Lote Terminado'
        checklistItems={[
          'Se habilita automáticamente para alertas FEFO',
          'Genera código de barras Code 128 imprimible',
          'Listo para despacho en Rutas 1, 2 y 3 o POS',
        ]}
      />
      </div>
    </div>
  );
}
