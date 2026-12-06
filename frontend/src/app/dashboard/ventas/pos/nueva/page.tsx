'use client';

import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import ventasManagementService from '@/features/ventas/services/ventas-management.service';

interface ItemOption {
  name: string;
  item_name: string;
  item_group: string;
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
    if (!val.trim()) { setOptions([]); return; }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await ventasManagementService.getItems(val);
        if (res.success && res.data?.data) setOptions(res.data.data);
        else setOptions([]);
      } catch { setOptions([]); }
      finally { setLoading(false); }
    }, 300);
  };

  const handleSelect = async (item: ItemOption) => {
    setQuery(item.name);
    setOpen(false);
    try {
      const res = await ventasManagementService.getItem(item.name);
      onSelect({ ...item, rate: res.data?.data?.standard_rate || res.data?.standard_rate || 0 });
    } catch {
      onSelect({ ...item, rate: 0 });
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <Input
        value={query}
        onChange={handleChange}
        onFocus={() => query && setOpen(true)}
        placeholder="Buscar item por código o nombre..."
        autoComplete="off"
      />
      {open && (
        <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-52 overflow-y-auto">
          {loading && <div className="px-3 py-2 text-sm text-muted-foreground">Buscando...</div>}
          {!loading && options.length === 0 && query && (
            <div className="px-3 py-2 text-sm text-muted-foreground">Sin resultados para "{query}"</div>
          )}
          {options.map((opt) => (
            <button
              key={opt.name}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent cursor-pointer"
              onMouseDown={() => handleSelect(opt)}
            >
              <span className="font-medium">{opt.name}</span>
              <span className="text-muted-foreground ml-2">{opt.item_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NuevaPOSPage() {
  const { t } = useTranslation(['sales', 'common']);
  const [customer, setCustomer] = useState('');
  const [posProfile, setPosProfile] = useState('');
  const [items, setItems] = useState([{ item_code: '', item_name: '', qty: 1, rate: 0 }]);
  const [payments, setPayments] = useState([{ mode_of_payment: 'Efectivo', amount: 0 }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [customers, setCustomers] = useState<{ name: string; customer_name: string }[]>([]);
  const [posProfiles, setPosProfiles] = useState<{ name: string }[]>([]);
  const [paymentModes, setPaymentModes] = useState<{ name: string }[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [customersRes, profilesRes, modesRes] = await Promise.all([
          ventasManagementService.getCustomers(),
          ventasManagementService.getPOSProfiles(),
          ventasManagementService.getPaymentModes(),
        ]);
        if (customersRes.success && customersRes.data?.data) {
          setCustomers(customersRes.data.data);
        }
        if (profilesRes.success && profilesRes.data?.data) {
          setPosProfiles(profilesRes.data.data);
          if (profilesRes.data.data.length > 0) {
            setPosProfile(profilesRes.data.data[0].name);
          }
        }
        if (modesRes.success && modesRes.data?.data) {
          setPaymentModes(modesRes.data.data);
          if (modesRes.data.data.length > 0) {
            setPayments([{ mode_of_payment: modesRes.data.data[0].name, amount: 0 }]);
          }
        }
      } catch (err) {
        console.error('Error loading form options:', err);
      } finally {
        setLoadingOptions(false);
      }
    };
    loadOptions();
  }, []);

  // Recalcular total cuando cambian los items
  useEffect(() => {
    const total = items.reduce((sum, item) => sum + (item.qty * item.rate), 0);
    setPayments(prev => prev.map(p => ({ ...p, amount: total })));
  }, [items]);

  const addItem = () => {
    setItems([...items, { item_code: '', item_name: '', qty: 1, rate: 0 }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
    
    // Recalcular total y actualizar primer pago
    const total = newItems.reduce((sum, item) => sum + (item.qty * item.rate), 0);
    setPayments([{ ...payments[0], amount: total }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      
      // Validaciones
      if (!customer) {
        setError('Debe seleccionar un cliente');
        return;
      }
      if (!posProfile) {
        setError('Debe seleccionar un perfil POS');
        return;
      }
      
      const validItems = items.filter(item => item.item_code);
      if (validItems.length === 0) {
        setError('Debe agregar al menos un item');
        return;
      }
      
      const validPayments = payments.filter(p => p.amount > 0);
      if (validPayments.length === 0) {
        setError('Debe agregar al menos un método de pago con monto mayor a 0');
        return;
      }
      
      const data = {
        customer,
        pos_profile: posProfile,
        items: validItems,
        payments: validPayments,
      };
      
      const response = await ventasManagementService.createPOSInvoice(data);
      console.log('POS Invoice creada:', response);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear POS Invoice');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="p-6">
        <div className="max-w-2xl mx-auto">
          <Alert className="mb-4">
            <AlertDescription>POS Invoice creada exitosamente</AlertDescription>
          </Alert>
          <Link href="/dashboard/ventas/pos">
            <Button>
              <IconArrowLeft className="mr-2 h-4 w-4" /> Volver al listado
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <Link href="/dashboard/ventas/pos">
              <Button variant="ghost" size="sm">
                <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
              </Button>
            </Link>
            <h1 className="text-2xl font-bold mt-2">Nueva Venta al Contado (POS)</h1>
            <p className="text-muted-foreground">Venta inmediata con pago al momento (efectivo, datáfono, transferencia)</p>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {loadingOptions && (
          <div className="text-sm text-muted-foreground mb-4">Cargando opciones...</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label htmlFor="customer">Cliente</Label>
              {loadingOptions ? (
                <div className="text-sm text-muted-foreground py-2">Cargando clientes...</div>
              ) : (
                <Select value={customer} onValueChange={setCustomer} required>
                  <SelectTrigger id="customer">
                    <SelectValue placeholder="-- Seleccionar cliente --" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.name} value={c.name}>
                        {c.customer_name || c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div>
              <Label htmlFor="pos_profile">Perfil POS</Label>
              <Select value={posProfile} onValueChange={setPosProfile} required>
                <SelectTrigger id="pos_profile">
                  <SelectValue placeholder="-- Seleccionar perfil POS --" />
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
          </div>

          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Items</h3>
              <Button type="button" onClick={addItem} size="sm">
                <IconPlus className="mr-2 h-4 w-4" /> Agregar Item
              </Button>
            </div>

            <div className="space-y-4">
              {items.map((item, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 border rounded items-start">
                  <div className="md:col-span-6">
                    <Label>Código Item</Label>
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
                        
                        // Recalcular total y actualizar primer pago
                        const total = newItems.reduce((sum, item) => sum + (item.qty * item.rate), 0);
                        setPayments([{ ...payments[0], amount: total }]);
                      }}
                    />
                    {item.item_name && (
                      <p className="text-xs text-muted-foreground mt-1">{item.item_name}</p>
                    )}
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor={`qty_${index}`}>Cantidad</Label>
                    <NumberInput
                      id={`qty_${index}`}
                      value={item.qty}
                      onChange={(value) => updateItem(index, 'qty', value)}
                      decimals={0}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor={`rate_${index}`}>Precio</Label>
                    <NumberInput
                      id={`rate_${index}`}
                      value={item.rate}
                      onChange={(value) => updateItem(index, 'rate', value)}
                      decimals={2}
                    />
                  </div>
                  <div className="md:col-span-2 flex items-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem(index)}
                    >
                      <IconTrash className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Pagos</h3>
            </div>

            <div className="space-y-4">
              {payments.map((payment, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 border rounded items-start">
                  <div className="md:col-span-8">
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
                        <SelectValue placeholder="Seleccionar método de pago" />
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
                  <div className="md:col-span-4">
                    <Label htmlFor={`payment_amount_${index}`}>Monto</Label>
                    <NumberInput
                      id={`payment_amount_${index}`}
                      value={payment.amount}
                      onChange={(value) => {
                        const newPayments = [...payments];
                        newPayments[index] = { ...newPayments[index], amount: value };
                        setPayments(newPayments);
                      }}
                      min="0"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-4">
            <Button type="submit" disabled={loading}>
              {loading ? 'Creando...' : 'Crear Venta'}
            </Button>
            <Link href="/dashboard/ventas/pos">
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

