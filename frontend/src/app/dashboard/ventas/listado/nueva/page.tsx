'use client';

import { useState, useEffect, useRef } from 'react';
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

  useEffect(() => { setQuery(value); }, [value]);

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
    if (!val.trim()) { setOptions([]); return; }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await ventasManagementService.getItems(val);
        setOptions(res.success && res.data?.data ? res.data.data : []);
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
    } catch { onSelect({ ...item, rate: 0 }); }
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

export default function NuevaFacturaPage() {
  const [customer, setCustomer] = useState('');
  const [postingDate, setPostingDate] = useState(new Date().toISOString().split('T')[0]);
  const [items, setItems] = useState([{ item_code: '', item_name: '', qty: 1, rate: 0 }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [customers, setCustomers] = useState<{ name: string; customer_name: string }[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  useEffect(() => {
    ventasManagementService.getCustomers()
      .then(res => { if (res.success && res.data?.data) setCustomers(res.data.data); })
      .catch(console.error)
      .finally(() => setLoadingOptions(false));
  }, []);

  const total = items.reduce((sum, item) => sum + item.qty * item.rate, 0);

  const addItem = () => setItems([...items, { item_code: '', item_name: '', qty: 1, rate: 0 }]);
  const removeItem = (index: number) => setItems(items.filter((_, i) => i !== index));

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!customer) { setError('Debe seleccionar un cliente'); return; }
    const validItems = items.filter(i => i.item_code);
    if (validItems.length === 0) { setError('Debe agregar al menos un item válido'); return; }
    if (validItems.some(i => i.rate <= 0)) { setError('Todos los items deben tener precio mayor a 0'); return; }

    try {
      setLoading(true);
      const response = await ventasManagementService.createSalesInvoice({
        customer,
        posting_date: postingDate,
        items: validItems,
      });
      setSuccess(response?.data?.name || 'Factura creada');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la factura');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="p-6">
        <div className="max-w-2xl mx-auto">
          <Alert className="mb-4">
            <AlertDescription>✅ Factura <strong>{success}</strong> creada exitosamente</AlertDescription>
          </Alert>
          <Link href="/dashboard/ventas/listado">
            <Button><IconArrowLeft className="mr-2 h-4 w-4" /> Volver al listado</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <Link href="/dashboard/ventas/listado">
            <Button variant="ghost" size="sm">
              <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
            </Button>
          </Link>
          <h1 className="text-2xl font-bold mt-2">Nueva Factura de Ventas</h1>
          <p className="text-muted-foreground">Facturación normal (crédito o pago diferido)</p>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Cliente */}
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

            {/* Fecha */}
            <div>
              <Label htmlFor="posting_date">Fecha de Factura</Label>
              <Input
                id="posting_date"
                type="date"
                value={postingDate}
                onChange={(e) => setPostingDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Items */}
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
                  <div className="md:col-span-4">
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
                      onChange={(value) => updateItem(index, 'qty', value || 1)}
                      decimals={0}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor={`rate_${index}`}>Precio Unit.</Label>
                    <NumberInput
                      id={`rate_${index}`}
                      value={item.rate}
                      onChange={(value) => updateItem(index, 'rate', value || 0)}
                      decimals={2}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <Label>Subtotal</Label>
                    <div className="border rounded-md px-3 py-2 text-sm bg-muted font-medium">
                      ${(item.qty * item.rate).toLocaleString('es-CO')}
                    </div>
                  </div>
                  <div className="md:col-span-1 flex items-end">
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

            {/* Total */}
            <div className="flex justify-end mt-2">
              <div className="bg-muted rounded-md px-6 py-3 text-right">
                <p className="text-sm text-muted-foreground">Total Factura</p>
                <p className="text-2xl font-bold">${total.toLocaleString('es-CO')}</p>
              </div>
            </div>
          </div>

          <div className="flex gap-4">
            <Button type="submit" disabled={loading}>
              {loading ? 'Creando...' : 'Crear Factura'}
            </Button>
            <Link href="/dashboard/ventas/listado">
              <Button type="button" variant="outline">Cancelar</Button>
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

