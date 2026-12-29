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
  stock_uom?: string;
  has_batch_no?: number;
}

interface StockInfo {
  actual_qty: number;
  total_qty: number;
  stock_uom: string;
  has_batch_no: boolean;
  is_stock_item: boolean;
  warehouses: Array<{ warehouse: string; actual_qty: number }>;
}

interface SaleLine {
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
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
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

export default function NuevaPOSPage() {
  const qc = useQueryClient();
  const [customer, setCustomer] = useState('');
  const [posProfile, setPosProfile] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [autoSubmit, setAutoSubmit] = useState(true);
  const [items, setItems] = useState<SaleLine[]>([{ item_code: '', item_name: '', qty: 1, rate: 0, stockInfo: null }]);
  const [payments, setPayments] = useState([{ mode_of_payment: 'Efectivo', amount: 0 }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{ name: string; stockUpdated: boolean } | null>(null);
  const [customers, setCustomers] = useState<{ name: string; customer_name: string }[]>([]);
  const [posProfiles, setPosProfiles] = useState<{ name: string; warehouse?: string }[]>([]);
  const [warehouses, setWarehouses] = useState<{ name: string; warehouse_name?: string }[]>([]);
  const [paymentModes, setPaymentModes] = useState<{ name: string }[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [customersRes, profilesRes, modesRes, whRes] = await Promise.all([
          ventasManagementService.getCustomers(),
          ventasManagementService.getPOSProfiles(),
          ventasManagementService.getPaymentModes(),
          ventasManagementService.getWarehouses(),
        ]);

        const custList = customersRes.data?.data || (Array.isArray(customersRes.data) ? customersRes.data : []);
        const profList = profilesRes.data?.data || (Array.isArray(profilesRes.data) ? profilesRes.data : []);
        const modeList = modesRes.data?.data || (Array.isArray(modesRes.data) ? modesRes.data : []);
        const whList = whRes.data?.data || (Array.isArray(whRes.data) ? whRes.data : []);

        setCustomers(custList);
        setPosProfiles(profList);
        setWarehouses(whList);
        setPaymentModes(modeList);

        if (profList.length > 0) {
          setPosProfile(profList[0].name);
          if (profList[0].warehouse) {
            setWarehouse(profList[0].warehouse);
          } else if (whList.length > 0) {
            setWarehouse(whList[0].name);
          }
        } else if (whList.length > 0) {
          setWarehouse(whList[0].name);
        }

        if (modeList.length > 0) {
          setPayments([{ mode_of_payment: modeList[0].name, amount: 0 }]);
        }
      } catch (err) {
        console.error('Error loading POS options:', err);
      } finally {
        setLoadingOptions(false);
      }
    };
    loadOptions();
  }, []);

  // Recargar disponibilidad de stock de cada línea cuando cambia la bodega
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

  // Recalcular total cuando cambian los items
  useEffect(() => {
    const total = items.reduce((sum, item) => sum + item.qty * item.rate, 0);
    setPayments((prev) =>
      prev.length > 0 ? prev.map((p, idx) => (idx === 0 ? { ...p, amount: total } : p)) : prev
    );
  }, [items]);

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

  const addItem = () => {
    setItems([...items, { item_code: '', item_name: '', qty: 1, rate: 0, stockInfo: null }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const handlePosProfileChange = (profName: string) => {
    setPosProfile(profName);
    const prof = posProfiles.find((p) => p.name === profName);
    if (prof?.warehouse) {
      setWarehouse(prof.warehouse);
    }
  };

  const totalAmount = items.reduce((sum, item) => sum + item.qty * item.rate, 0);

  const hasInsufficientStock = items.some(
    (line) =>
      line.item_code &&
      line.stockInfo?.is_stock_item &&
      line.qty > Number(line.stockInfo.actual_qty || 0)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);

      if (!customer) {
        setError('Debe seleccionar un cliente');
        return;
      }
      if (!warehouse) {
        setError('Debe seleccionar la bodega de salida del inventario');
        return;
      }

      const validItems = items.filter((item) => item.item_code);
      if (validItems.length === 0) {
        setError('Debe agregar al menos un producto');
        return;
      }
      if (validItems.some((item) => item.qty <= 0 || item.rate <= 0)) {
        setError('Todos los productos deben tener cantidad y precio mayores a 0');
        return;
      }

      const validPayments = payments.filter((p) => p.amount > 0);
      if (validPayments.length === 0) {
        setError('Debe agregar al menos un método de pago con monto mayor a 0');
        return;
      }

      const payload = {
        customer,
        pos_profile: posProfile || undefined,
        warehouse,
        update_stock: true,
        auto_submit: autoSubmit,
        items: validItems.map((i) => ({
          item_code: i.item_code,
          qty: i.qty,
          rate: i.rate,
          warehouse,
        })),
        payments: validPayments,
      };

      const response = await ventasManagementService.createPOSInvoice(payload);
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      setCreatedResult({
        name: response?.data?.name || 'Venta POS',
        stockUpdated: Boolean(response?.data?.stock_updated ?? autoSubmit),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar la venta POS');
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
                Venta POS <strong>{createdResult.name}</strong> registrada correctamente.{' '}
                {createdResult.stockUpdated
                  ? 'El stock fue descontado automáticamente del inventario en tiempo real.'
                  : 'Guardada en Borrador (el stock se descontará al confirmarla).'}
              </span>
            </AlertDescription>
          </Alert>
          <div className='flex flex-wrap gap-3'>
            <Link href='/dashboard/ventas/pos'>
              <Button>
                <IconArrowLeft className='mr-2 h-4 w-4' /> Volver al POS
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
          <Link href='/dashboard/ventas/pos'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-white'>
              <IconArrowLeft className='h-4 w-4' /> Volver
            </Button>
          </Link>
          <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>
            Nueva Venta al Contado (POS)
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
              <Label htmlFor='pos_profile'>Perfil POS</Label>
              <Select value={posProfile} onValueChange={handlePosProfileChange}>
                <SelectTrigger id='pos_profile'>
                  <SelectValue placeholder='-- Perfil POS --' />
                </SelectTrigger>
                <SelectContent>
                  {posProfiles.map((p) => (
                    <SelectItem key={p.name} value={p.name}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='warehouse'>Bodega de Salida *</Label>
              <Select value={warehouse} onValueChange={setWarehouse} required>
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

          {/* Productos */}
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
                  item.stockInfo?.is_stock_item && avail !== null && item.qty > avail;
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
                    <div className='md:col-span-6'>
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
                      {item.stockInfo && (
                        <div className='mt-1.5 flex flex-wrap items-center gap-1.5'>
                          <Badge
                            variant='outline'
                            className={`text-[11px] ${
                              insufficient
                                ? 'border-red-300 bg-red-50 text-red-700'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            Disponible en bodega: {avail} {item.stockInfo.stock_uom}
                          </Badge>
                          {item.stockInfo.has_batch_no && (
                            <Badge variant='secondary' className='text-[10px]'>
                              Lote FEFO automático
                            </Badge>
                          )}
                          {insufficient && otherWhWithStock.length > 0 && (
                            <span className='text-[11px] text-amber-800'>
                              Hay stock en:{' '}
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

                    <div className='md:col-span-3'>
                      <Label htmlFor={`rate_${index}`}>Precio Unit.</Label>
                      <NumberInput
                        id={`rate_${index}`}
                        value={item.rate}
                        onChange={(value) => updateItem(index, 'rate', value || 0)}
                        decimals={2}
                      />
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
          </div>

          {hasInsufficientStock && (
            <Alert className='border-amber-300 bg-amber-50 text-amber-900'>
              <AlertDescription className='flex items-center gap-2 text-xs'>
                <IconAlertTriangle className='h-4 w-4 shrink-0 text-amber-600' />
                <span>
                  Algún producto supera el stock disponible en <strong>{warehouse}</strong>. Cambia a una bodega con stock o registra primero un ingreso en{' '}
                  <Link href='/dashboard/inventario/productos' className='font-semibold underline'>
                    Catálogo de Productos
                  </Link>
                  .
                </span>
              </AlertDescription>
            </Alert>
          )}

          {/* Pagos */}
          <div>
            <div className='mb-3 flex items-center justify-between'>
              <h3 className='text-lg font-semibold'>Pago</h3>
              <div className='rounded-md bg-muted px-4 py-1.5 text-right'>
                <span className='text-xs text-muted-foreground'>Total Venta: </span>
                <span className='text-lg font-bold'>${totalAmount.toLocaleString('es-CO')}</span>
              </div>
            </div>

            <div className='space-y-3'>
              {payments.map((payment, index) => (
                <div
                  key={index}
                  className='grid grid-cols-1 items-start gap-4 rounded-lg border p-4 md:grid-cols-12'
                >
                  <div className='md:col-span-8'>
                    <Label htmlFor={`payment_mode_${index}`}>Método de Pago</Label>
                    <Select
                      value={payment.mode_of_payment}
                      onValueChange={(value) => {
                        const newPayments = [...payments];
                        newPayments[index] = { ...newPayments[index], mode_of_payment: value };
                        setPayments(newPayments);
                      }}
                    >
                      <SelectTrigger id={`payment_mode_${index}`}>
                        <SelectValue placeholder='Seleccionar método de pago' />
                      </SelectTrigger>
                      <SelectContent>
                        {paymentModes.map((mode) => (
                          <SelectItem key={mode.name} value={mode.name}>
                            {mode.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className='md:col-span-4'>
                    <Label htmlFor={`payment_amount_${index}`}>Monto</Label>
                    <NumberInput
                      id={`payment_amount_${index}`}
                      value={payment.amount}
                      onChange={(value) => {
                        const newPayments = [...payments];
                        newPayments[index] = { ...newPayments[index], amount: value };
                        setPayments(newPayments);
                      }}
                      min='0'
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Control de descuento inmediato */}
          <div className='flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/50 p-4'>
            <div>
              <p className='text-sm font-semibold text-emerald-900'>
                Confirmar venta y descontar inventario inmediatamente
              </p>
              <p className='text-xs text-muted-foreground'>
                Al activar esta opción, la venta se emite en el sistema y rebaja el stock de la bodega en tiempo real.
              </p>
            </div>
            <Switch checked={autoSubmit} onCheckedChange={setAutoSubmit} />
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
                  ? 'Confirmar Venta y Descontar Stock'
                  : 'Guardar como Borrador'}
            </Button>
            <Link href='/dashboard/ventas/pos'>
              <Button type='button' variant='outline'>
                Cancelar
              </Button>
            </Link>
          </div>
        </form>
      </div>
      <ExecutiveFormSummaryCard
        title='Resumen Venta POS'
        badgeText={autoSubmit ? 'Confirmación inmediata' : 'Borrador'}
        badgeTone={autoSubmit ? 'emerald' : 'amber'}
        rows={[
          { label: 'Cliente', value: customer || 'Sin seleccionar' },
          { label: 'Perfil POS', value: posProfile || 'Estándar' },
          { label: 'Bodega Salida', value: warehouse ? warehouse.replace(' - MC', '') : 'Sin asignar' },
          { label: 'Ítems', value: `${items.filter((i) => i.item_code).length} producto(s)` },
          { label: 'Total Estimado', value: `$${Math.round(items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0)).toLocaleString('es-CO')}`, highlight: true },
        ]}
        checklistTitle='Control de Caja y Stock'
        checklistItems={[
          'El inventario se descuenta en vivo al confirmar',
          'Registra medio de pago (Efectivo / Transferencia / Tarjeta)',
          'Se suma automáticamente al Cierre de Caja Diario',
        ]}
      />
      </div>
    </div>
  );
}
