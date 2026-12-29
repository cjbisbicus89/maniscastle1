'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconPlus, IconTrash, IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import Link from 'next/link';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useQueryClient } from '@tanstack/react-query';
import ventasManagementService from '@/features/ventas/services/ventas-management.service';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';

interface ItemOption {
  name: string;
  item_name: string;
  item_group: string;
  standard_rate?: number;
}

interface StockInfo {
  actual_qty: number;
  total_qty: number;
  stock_uom: string;
  has_batch_no: boolean;
  is_stock_item: boolean;
  warehouses: Array<{ warehouse: string; actual_qty: number }>;
}

interface InvoiceLine {
  item_code: string;
  item_name: string;
  qty: number;
  rate: number;
  stockInfo?: StockInfo | null;
}

function ItemAutocomplete({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (item: ItemOption & { rate?: number }) => void;
}) {
  const [query, setQuery] = useState(value);
  const [options, setOptions] = useState<ItemOption[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    setOpen(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!val.trim()) {
      setOptions([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await ventasManagementService.getItems(val);
        const list = res.data?.data || (Array.isArray(res.data) ? res.data : []);
        setOptions(list);
      } catch {
        setOptions([]);
      } finally {
        setLoading(false);
      }
    }, 280);
  };

  const handleSelect = async (item: ItemOption) => {
    setQuery(item.name);
    setOpen(false);
    try {
      const res = await ventasManagementService.getItem(item.name);
      const doc = res.data?.data || res.data;
      onSelect({ ...item, rate: Number(doc?.standard_rate || item.standard_rate || 0) });
    } catch {
      onSelect({ ...item, rate: Number(item.standard_rate || 0) });
    }
  };

  return (
    <div ref={containerRef} className='relative'>
      <Input
        value={query}
        onChange={handleChange}
        onFocus={() => query && setOpen(true)}
        placeholder='Buscar producto por código SKU o nombre...'
        autoComplete='off'
      />
      {open && (
        <div className='absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-md border bg-white shadow-lg'>
          {loading && <div className='px-3 py-2 text-sm text-muted-foreground'>Buscando...</div>}
          {!loading && options.length === 0 && query && (
            <div className='px-3 py-2 text-sm text-muted-foreground'>
              Sin resultados para &ldquo;{query}&rdquo;
            </div>
          )}
          {options.map((opt) => (
            <button
              key={opt.name}
              type='button'
              className='flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-sm hover:bg-accent'
              onMouseDown={() => handleSelect(opt)}
            >
              <div>
                <span className='font-medium'>{opt.name}</span>
                <span className='ml-2 text-muted-foreground'>{opt.item_name}</span>
              </div>
              {opt.standard_rate ? (
                <span className='font-mono text-xs text-emerald-700'>
                  ${Number(opt.standard_rate).toLocaleString('es-CO')}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NuevaFacturaPage() {
  const qc = useQueryClient();
  const [customer, setCustomer] = useState('');
  const [postingDate, setPostingDate] = useState(new Date().toISOString().split('T')[0]);
  const [warehouse, setWarehouse] = useState('');
  const [updateStock, setUpdateStock] = useState(true);
  const [autoSubmit, setAutoSubmit] = useState(true);
  const [items, setItems] = useState<InvoiceLine[]>([
    { item_code: '', item_name: '', qty: 1, rate: 0, stockInfo: null },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{ name: string; stockUpdated: boolean } | null>(null);
  const [customers, setCustomers] = useState<{ name: string; customer_name: string }[]>([]);
  const [warehouses, setWarehouses] = useState<{ name: string }[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  useEffect(() => {
    Promise.all([
      ventasManagementService.getCustomers(),
      ventasManagementService.getWarehouses(),
    ])
      .then(([custRes, whRes]) => {
        const custList = custRes.data?.data || (Array.isArray(custRes.data) ? custRes.data : []);
        const whList = whRes.data?.data || (Array.isArray(whRes.data) ? whRes.data : []);
        setCustomers(custList);
        setWarehouses(whList);
        const preferred =
          whList.find((w: any) => String(w.name).toLowerCase().includes('sucursal'))?.name ||
          whList[0]?.name ||
          '';
        setWarehouse(preferred);
      })
      .catch(console.error)
      .finally(() => setLoadingOptions(false));
  }, []);

  useEffect(() => {
    if (!warehouse) return;
    items.forEach(async (line, idx) => {
      if (!line.item_code) return;
      try {
        const res = await ventasManagementService.getItemStock(line.item_code, warehouse);
        setItems((prev) =>
          prev.map((row, i) => (i === idx ? { ...row, stockInfo: res.data } : row))
        );
      } catch {
        // ignore
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warehouse]);

  const fetchLineStock = async (index: number, itemCode: string, wh: string) => {
    if (!itemCode) return;
    try {
      const res = await ventasManagementService.getItemStock(itemCode, wh || undefined);
      setItems((prev) =>
        prev.map((row, i) => (i === index ? { ...row, stockInfo: res.data } : row))
      );
    } catch {
      // ignore
    }
  };

  const total = items.reduce((sum, item) => sum + item.qty * item.rate, 0);

  const addItem = () =>
    setItems([...items, { item_code: '', item_name: '', qty: 1, rate: 0, stockInfo: null }]);
  const removeItem = (index: number) => setItems(items.filter((_, i) => i !== index));

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const hasInsufficientStock =
    updateStock &&
    items.some(
      (line) =>
        line.item_code &&
        line.stockInfo?.is_stock_item &&
        line.qty > Number(line.stockInfo.actual_qty || 0)
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!customer) {
      setError('Debe seleccionar un cliente');
      return;
    }
    if (updateStock && !warehouse) {
      setError('Debe seleccionar la bodega de salida del inventario');
      return;
    }
    const validItems = items.filter((i) => i.item_code);
    if (validItems.length === 0) {
      setError('Debe agregar al menos un producto válido');
      return;
    }
    if (validItems.some((i) => i.qty <= 0 || i.rate <= 0)) {
      setError('Todos los productos deben tener cantidad y precio mayores a 0');
      return;
    }

    try {
      setLoading(true);
      const response = await ventasManagementService.createSalesInvoice({
        customer,
        posting_date: postingDate,
        warehouse: warehouse || undefined,
        update_stock: updateStock,
        auto_submit: autoSubmit,
        items: validItems.map((i) => ({
          item_code: i.item_code,
          qty: i.qty,
          rate: i.rate,
          warehouse: warehouse || undefined,
        })),
      });
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      setCreatedResult({
        name: response?.data?.name || 'Factura creada',
        stockUpdated: Boolean(response?.data?.stock_updated ?? (autoSubmit && updateStock)),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la factura');
    } finally {
      setLoading(false);
    }
  };

  if (createdResult) {
    return (
      <div className='p-3 sm:p-4 lg:p-6'>
        <div className='mx-auto max-w-2xl space-y-4'>
          <Alert className='border-emerald-300 bg-emerald-50 text-emerald-900'>
            <AlertDescription className='flex items-center gap-2'>
              <IconCheck className='h-5 w-5 text-emerald-600' />
              <span>
                Factura <strong>{createdResult.name}</strong> creada exitosamente.{' '}
                {createdResult.stockUpdated
                  ? 'El stock fue descontado automáticamente del inventario.'
                  : 'Guardada en Borrador (el stock se descontará al confirmarla).'}
              </span>
            </AlertDescription>
          </Alert>
          <div className='flex flex-wrap gap-3'>
            <Link href='/dashboard/ventas/listado'>
              <Button>
                <IconArrowLeft className='mr-2 h-4 w-4' /> Volver al listado
              </Button>
            </Link>
            <Link href='/dashboard/inventario/stock'>
              <Button variant='outline'>Ver Stock Actualizado</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className='w-full space-y-4 p-3 sm:p-4 lg:p-6'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex items-center gap-3'>
          <Link href='/dashboard/ventas/listado'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-white'>
              <IconArrowLeft className='h-4 w-4' /> Volver
            </Button>
          </Link>
          <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>
            Nueva Factura de Ventas
          </h1>
        </div>
      </div>

      <div className='grid grid-cols-1 items-start gap-4 lg:grid-cols-12'>
      <div className='rounded-xl border border-emerald-950/10 bg-white p-5 shadow-xs dark:bg-card sm:p-6 lg:col-span-8'>
        {error && (
          <Alert variant='destructive' className='mb-4'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className='space-y-6'>
          <div className='grid grid-cols-1 gap-4 md:grid-cols-3'>
            <div className='space-y-1.5'>
              <Label htmlFor='customer'>Cliente *</Label>
              <Select value={customer} onValueChange={setCustomer} required>
                <SelectTrigger id='customer'>
                  <SelectValue placeholder={loadingOptions ? 'Cargando...' : '-- Seleccionar cliente --'} />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.name} value={c.name}>
                      {c.customer_name || c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='posting_date'>Fecha de Factura</Label>
              <Input
                id='posting_date'
                type='date'
                value={postingDate}
                onChange={(e) => setPostingDate(e.target.value)}
                required
              />
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='warehouse'>Bodega de Salida *</Label>
              <Select value={warehouse} onValueChange={setWarehouse} disabled={!updateStock}>
                <SelectTrigger id='warehouse'>
                  <SelectValue placeholder='-- Seleccionar bodega --' />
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

          {/* Items */}
          <div>
            <div className='mb-4 flex items-center justify-between'>
              <h3 className='text-lg font-semibold'>Productos</h3>
              <Button type='button' onClick={addItem} size='sm'>
                <IconPlus className='mr-2 h-4 w-4' /> Agregar Producto
              </Button>
            </div>

            <div className='space-y-3'>
              {items.map((item, index) => {
                const avail = item.stockInfo ? Number(item.stockInfo.actual_qty || 0) : null;
                const insufficient =
                  updateStock && item.stockInfo?.is_stock_item && avail !== null && item.qty > avail;
                const otherWhWithStock = (item.stockInfo?.warehouses || []).filter(
                  (w) => w.warehouse !== warehouse && w.actual_qty > 0
                );

                return (
                  <div
                    key={index}
                    className={`grid grid-cols-1 items-start gap-4 rounded-lg border p-4 md:grid-cols-12 ${
                      insufficient ? 'border-amber-400 bg-amber-50/40' : ''
                    }`}
                  >
                    <div className='md:col-span-5'>
                      <Label>Producto</Label>
                      <ItemAutocomplete
                        value={item.item_code}
                        onSelect={(selected) => {
                          const newItems = [...items];
                          newItems[index] = {
                            ...newItems[index],
                            item_code: selected.name,
                            item_name: selected.item_name,
                            rate: selected.rate ?? newItems[index].rate,
                          };
                          setItems(newItems);
                          fetchLineStock(index, selected.name, warehouse);
                        }}
                      />
                      {item.item_name && (
                        <p className='mt-1 text-xs text-muted-foreground'>{item.item_name}</p>
                      )}
                      {item.stockInfo && updateStock && (
                        <div className='mt-1.5 flex flex-wrap items-center gap-1.5'>
                          <Badge
                            variant='outline'
                            className={`text-[11px] ${
                              insufficient
                                ? 'border-red-300 bg-red-50 text-red-700'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            Disponible: {avail} {item.stockInfo.stock_uom}
                          </Badge>
                          {item.stockInfo.has_batch_no && (
                            <Badge variant='secondary' className='text-[10px]'>
                              Lote FEFO automático
                            </Badge>
                          )}
                          {insufficient && otherWhWithStock.length > 0 && (
                            <span className='text-[11px] text-amber-800'>
                              Stock en:{' '}
                              {otherWhWithStock
                                .map((w) => `${w.warehouse} (${w.actual_qty})`)
                                .join(', ')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className='md:col-span-2'>
                      <Label htmlFor={`qty_${index}`}>Cantidad</Label>
                      <NumberInput
                        id={`qty_${index}`}
                        value={item.qty}
                        onChange={(value) => updateItem(index, 'qty', value || 1)}
                        decimals={0}
                      />
                    </div>

                    <div className='md:col-span-2'>
                      <Label htmlFor={`rate_${index}`}>Precio Unit.</Label>
                      <NumberInput
                        id={`rate_${index}`}
                        value={item.rate}
                        onChange={(value) => updateItem(index, 'rate', value || 0)}
                        decimals={2}
                      />
                    </div>

                    <div className='md:col-span-2'>
                      <Label>Subtotal</Label>
                      <div className='rounded-md border bg-muted px-3 py-2 text-sm font-medium'>
                        ${(item.qty * item.rate).toLocaleString('es-CO')}
                      </div>
                    </div>

                    <div className='flex items-end md:col-span-1'>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        onClick={() => removeItem(index)}
                        disabled={items.length === 1}
                      >
                        <IconTrash className='h-4 w-4' />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className='mt-3 flex justify-end'>
              <div className='rounded-md bg-muted px-6 py-3 text-right'>
                <p className='text-xs text-muted-foreground'>Total Factura</p>
                <p className='text-2xl font-bold'>${total.toLocaleString('es-CO')}</p>
              </div>
            </div>
          </div>

          {hasInsufficientStock && (
            <Alert className='border-amber-300 bg-amber-50 text-amber-900'>
              <AlertDescription className='flex items-center gap-2 text-xs'>
                <IconAlertTriangle className='h-4 w-4 shrink-0 text-amber-600' />
                <span>
                  Algún producto supera el stock disponible en <strong>{warehouse}</strong>. Cambia a una bodega con stock o ingresa existencias en{' '}
                  <Link href='/dashboard/inventario/productos' className='font-semibold underline'>
                    Catálogo de Productos
                  </Link>
                  .
                </span>
              </AlertDescription>
            </Alert>
          )}

          {/* Opciones de Stock y Confirmación */}
          <div className='grid grid-cols-1 gap-3 md:grid-cols-2'>
            <div className='flex items-center justify-between rounded-lg border bg-muted/20 p-3.5'>
              <div>
                <p className='text-sm font-semibold'>Descontar inventario al facturar</p>
                <p className='text-xs text-muted-foreground'>
                  Activa `update_stock` en el sistema para rebajar existencias.
                </p>
              </div>
              <Switch checked={updateStock} onCheckedChange={setUpdateStock} />
            </div>

            <div className='flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5'>
              <div>
                <p className='text-sm font-semibold text-emerald-900'>
                  Confirmar factura inmediatamente
                </p>
                <p className='text-xs text-muted-foreground'>
                  Emite la factura ahora y baja el stock de inmediato (si se apaga, queda en Borrador).
                </p>
              </div>
              <Switch checked={autoSubmit} onCheckedChange={setAutoSubmit} />
            </div>
          </div>

          <div className='flex gap-4'>
            <Button
              type='submit'
              disabled={loading}
              className='bg-emerald-600 hover:bg-emerald-700'
            >
              {loading
                ? 'Procesando...'
                : autoSubmit
                  ? 'Emitir Factura y Descontar Stock'
                  : 'Guardar Borrador'}
            </Button>
            <Link href='/dashboard/ventas/listado'>
              <Button type='button' variant='outline'>
                Cancelar
              </Button>
            </Link>
          </div>
        </form>
      </div>
      <ExecutiveFormSummaryCard
        title='Resumen de Venta'
        badgeText={autoSubmit ? 'Confirmar ahora' : 'Borrador'}
        badgeTone={autoSubmit ? 'emerald' : 'amber'}
        rows={[
          { label: 'Cliente', value: customer || 'Sin seleccionar' },
          { label: 'Fecha', value: postingDate },
          { label: 'Bodega Salida', value: warehouse ? warehouse.replace(' - MC', '') : 'Sin asignar' },
          { label: 'Descuenta Stock', value: updateStock ? 'Sí (Tiempo Real)' : 'No' },
          { label: 'Total Estimado', value: `$${Math.round(items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0)).toLocaleString('es-CO')}`, highlight: true },
        ]}
        checklistTitle='Control Comercial'
        checklistItems={[
          'Verifica disponibilidad de stock en la bodega seleccionada',
          'Registra correctamente cliente y cantidades vendidas',
          'Queda trazable en Kardex y Panel Ejecutivo',
        ]}
      />
      </div>
    </div>
  );
}
