'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  IconArrowLeft,
  IconChevronRight,
  IconChevronLeft,
  IconPlus,
  IconMinus,
  IconCheck,
  IconTruckDelivery,
  IconSearch,
  IconX,
  IconShoppingCart,
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';

interface CartItem {
  item_code: string;
  item_name: string;
  qty: number;
  uom: string;
  item_group: string;
}

const normalizeText = (s: string) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export default function PedidosModuloPortal() {
  const [step, setStep] = useState<'login' | 'catalog' | 'summary' | 'success'>('login');
  const [loading, setLoading] = useState(false);

  const [modules, setModules] = useState<any[]>([]);
  const [selectedModule, setSelectedModule] = useState('');
  const [pin, setPin] = useState('');
  const [catalog, setCatalog] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [successOrderId, setSuccessOrderId] = useState('');

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoading(true);
        localStorage.removeItem('b2b_modules');
        localStorage.removeItem('b2b_catalog');

        const [modulesRes, catalogRes] = await Promise.all([
          inventoryManagementService.getModules(),
          inventoryManagementService.getCatalog(),
        ]);

        if (modulesRes.success && modulesRes.data) {
          setModules(modulesRes.data);
        }

        if (catalogRes.success && catalogRes.data) {
          setCatalog(catalogRes.data);
          const cats = Array.from(
            new Set(catalogRes.data.map((i: any) => i.item_group))
          ).filter(Boolean) as string[];
          cats.sort((a, b) => a.localeCompare(b, 'es'));
          setCategories(cats);
        }
      } catch (err) {
        console.error('Error loading initial data:', err);
        toast.error('Error al cargar datos del sistema');
      } finally {
        setLoading(false);
      }
    };
    loadInitialData();
  }, []);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedModule || !pin.trim()) {
      toast.error('Por favor seleccione su módulo e ingrese el PIN');
      return;
    }

    try {
      setLoading(true);
      const response = await inventoryManagementService.validatePin(selectedModule, pin.trim());
      if (response.success) {
        setStep('catalog');
        toast.success(`Bienvenido, ${response.data?.customer_name || selectedModule}`);
      }
    } catch (err: any) {
      toast.error(err.message || 'PIN de acceso incorrecto');
    } finally {
      setLoading(false);
    }
  };

  const setItemQty = (item: any, nextQty: number) => {
    const cleanQty = Math.max(0, Math.floor(Number.isFinite(nextQty) ? nextQty : 0));
    if (cleanQty === 0) {
      const { [item.name]: _, ...rest } = cart;
      setCart(rest);
    } else {
      setCart({
        ...cart,
        [item.name]: {
          item_code: item.name,
          item_name: item.item_name,
          qty: cleanQty,
          uom: item.stock_uom || 'Nos',
          item_group: item.item_group || 'General',
        },
      });
    }
  };

  const updateCart = (item: any, delta: number) => {
    const currentQty = cart[item.name]?.qty || 0;
    setItemQty(item, currentQty + delta);
  };

  const handleSubmitPedido = async () => {
    const items = Object.values(cart);
    if (items.length === 0) {
      toast.error('El carrito está vacío');
      return;
    }

    try {
      setLoading(true);
      const selectedModuleObj = modules.find((m) => m.name === selectedModule);
      const payload = {
        posting_date: new Date().toISOString().split('T')[0],
        t_warehouse: selectedModuleObj?.warehouse || 'Sucursales - MC',
        workflow_state: 'Alistado',
        alistador_name: 'Portal B2B',
        module_name: selectedModuleObj?.customer_name || selectedModule,
        items: items.map((i) => ({
          item_code: i.item_code,
          qty: i.qty,
          uom: i.uom,
        })),
      };

      const response = await inventoryManagementService.createAlistamiento(payload);
      if (response.success && response.data) {
        setSuccessOrderId(response.data.name);
        setStep('success');
        setCart({});
      }
    } catch (err: any) {
      toast.error(err.message || 'Error al enviar pedido');
    } finally {
      setLoading(false);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = normalizeText(searchQuery.trim());
    return catalog.filter((item) => {
      if (activeCategory !== 'ALL' && item.item_group !== activeCategory) return false;
      if (!q) return true;
      return (
        normalizeText(item.item_name).includes(q) ||
        normalizeText(item.name).includes(q) ||
        normalizeText(item.item_group).includes(q)
      );
    });
  }, [catalog, activeCategory, searchQuery]);

  const totalItemsInCart = Object.values(cart).reduce((acc, curr) => acc + curr.qty, 0);
  const totalLinesInCart = Object.keys(cart).length;
  const activeModuleLabel =
    modules.find((m) => m.name === selectedModule)?.customer_name || selectedModule;

  if (step === 'login') {
    return (
      <div className='flex min-h-screen flex-col items-center justify-center bg-[#f4f9f4] p-4'>
        <div className='mb-4 w-full max-w-md'>
          <Link href='/dashboard/inventario'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconArrowLeft className='h-4 w-4' /> Volver al Panel
            </Button>
          </Link>
        </div>

        <Card className='w-full max-w-md rounded-2xl border border-emerald-950/10 border-t-4 border-t-emerald-700 bg-white shadow-sm'>
          <CardHeader className='pb-4 text-center'>
            <div className='mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconTruckDelivery size={28} />
            </div>
            <CardTitle className='text-xl font-bold tracking-tight text-foreground'>
              Portal de Pedidos
            </CardTitle>
            <p className='text-xs text-muted-foreground'>
              Mani&apos;s Castle · Distribución a Módulos
            </p>
          </CardHeader>

          <form onSubmit={handleLogin}>
            <CardContent className='space-y-4'>
              <div className='space-y-1.5'>
                <label htmlFor='portal-module' className='block text-xs font-semibold text-foreground'>
                  Seleccione su Módulo
                </label>
                <select
                  id='portal-module'
                  className='h-11 w-full rounded-lg border border-input bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30'
                  value={selectedModule}
                  onChange={(e) => setSelectedModule(e.target.value)}
                >
                  <option value=''>-- Elegir Módulo --</option>
                  {modules.map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.customer_name || m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <label htmlFor='portal-pin' className='block text-xs font-semibold text-foreground'>
                  PIN de Acceso
                </label>
                <Input
                  id='portal-pin'
                  type='password'
                  inputMode='numeric'
                  placeholder='••••'
                  className='h-11 bg-white text-center text-xl tracking-[0.4em]'
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
              </div>
            </CardContent>

            <CardFooter className='pt-2'>
              <Button
                type='submit'
                className='h-11 w-full bg-emerald-700 text-sm font-bold tracking-wide text-white hover:bg-emerald-800'
                disabled={loading}
              >
                {loading ? 'Validando...' : 'INGRESAR'}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    );
  }

  if (step === 'catalog') {
    return (
      <div className='min-h-screen bg-[#f4f9f4] pb-28'>
        {/* Cabecera fija ejecutiva blanca */}
        <header className='sticky top-0 z-30 border-b border-emerald-950/10 bg-white px-4 py-3 shadow-xs sm:px-6'>
          <div className='mx-auto flex max-w-6xl items-center justify-between gap-3'>
            <div className='flex min-w-0 items-center gap-3'>
              <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconTruckDelivery className='h-5 w-5' />
              </span>
              <div className='min-w-0'>
                <h1 className='text-base leading-tight font-bold text-foreground sm:text-lg'>
                  {activeModuleLabel}
                </h1>
                <p className='text-xs text-muted-foreground'>
                  {new Date().toLocaleDateString('es-CO')} · {catalog.length} productos disponibles
                </p>
              </div>
            </div>
            <Button
              variant='outline'
              size='sm'
              className='h-9 shrink-0 gap-1.5 bg-white text-xs'
              onClick={() => setStep('login')}
            >
              <IconChevronLeft size={16} /> Salir
            </Button>
          </div>
        </header>

        <main className='mx-auto max-w-6xl space-y-4 p-4 sm:p-6'>
          {/* Buscador + Categorías */}
          <div className='space-y-3 rounded-xl border border-emerald-950/10 bg-white p-3.5 shadow-xs'>
            <form
              onSubmit={(e) => e.preventDefault()}
              className='flex flex-wrap items-center gap-2'
            >
              <div className='relative min-w-[220px] flex-1'>
                <IconSearch className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  placeholder='Buscar producto por nombre, código o categoría...'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className='h-9 bg-white pl-9 pr-8 text-sm'
                />
                {searchQuery && (
                  <button
                    type='button'
                    onClick={() => setSearchQuery('')}
                    aria-label='Limpiar búsqueda'
                    className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                  >
                    <IconX className='h-3.5 w-3.5' />
                  </button>
                )}
              </div>
              <Button
                type='submit'
                size='sm'
                className='h-9 gap-1.5 bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800'
              >
                <IconSearch className='h-3.5 w-3.5' /> Buscar
              </Button>
            </form>

            {categories.length > 0 && (
              <div className='flex flex-wrap items-center gap-1.5'>
                <button
                  type='button'
                  onClick={() => setActiveCategory('ALL')}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    activeCategory === 'ALL'
                      ? 'bg-emerald-700 text-white'
                      : 'border border-emerald-950/10 bg-white text-foreground hover:bg-emerald-50'
                  }`}
                >
                  Todas ({catalog.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type='button'
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      activeCategory === cat
                        ? 'bg-emerald-700 text-white'
                        : 'border border-emerald-950/10 bg-white text-foreground hover:bg-emerald-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Grilla de productos */}
          {filteredCatalog.length === 0 ? (
            <div className='rounded-xl border border-emerald-950/10 bg-white py-14 text-center text-sm text-muted-foreground'>
              No se encontraron productos que coincidan con tu búsqueda.
            </div>
          ) : (
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
              {filteredCatalog.map((item) => {
                const qty = cart[item.name]?.qty || 0;
                return (
                  <Card
                    key={item.name}
                    className={`rounded-xl border bg-white shadow-xs transition-colors ${
                      qty > 0 ? 'border-emerald-500 ring-1 ring-emerald-200' : 'border-emerald-950/10'
                    }`}
                  >
                    <CardContent className='flex items-center justify-between gap-3 p-4'>
                      <div className='min-w-0 flex-1'>
                        <h3 className='truncate text-sm font-semibold text-foreground'>
                          {item.item_name}
                        </h3>
                        <div className='mt-1 flex flex-wrap items-center gap-1.5'>
                          <span className='font-mono text-[11px] text-muted-foreground'>
                            {item.name}
                          </span>
                          <Badge variant='outline' className='bg-slate-50 px-1.5 py-0 text-[10px]'>
                            {item.stock_uom || 'Nos'}
                          </Badge>
                        </div>
                      </div>

                      <div className='flex shrink-0 items-center gap-1.5'>
                        <Button
                          type='button'
                          variant='outline'
                          size='icon'
                          className='h-8 w-8 rounded-lg bg-white'
                          onClick={() => updateCart(item, -1)}
                          disabled={qty === 0}
                        >
                          <IconMinus size={14} />
                        </Button>
                        <input
                          type='number'
                          min={0}
                          value={qty}
                          onChange={(e) => setItemQty(item, parseInt(e.target.value, 10) || 0)}
                          aria-label={`Cantidad de ${item.item_name}`}
                          className='h-8 w-12 rounded-lg border border-input bg-white text-center text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600/30'
                        />
                        <Button
                          type='button'
                          size='icon'
                          className='h-8 w-8 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800'
                          onClick={() => updateCart(item, 1)}
                        >
                          <IconPlus size={14} />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </main>

        {/* Barra inferior fija de carrito */}
        <div className='fixed bottom-0 left-0 z-40 w-full border-t border-emerald-950/10 bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] sm:px-6'>
          <div className='mx-auto flex max-w-6xl items-center justify-between gap-4'>
            <div className='flex items-center gap-3'>
              <span className='flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700'>
                <IconShoppingCart className='h-5 w-5' />
              </span>
              <div>
                <p className='text-xs text-muted-foreground'>
                  {totalLinesInCart} {totalLinesInCart === 1 ? 'referencia' : 'referencias'}
                </p>
                <p className='text-base font-bold text-foreground'>
                  {totalItemsInCart} {totalItemsInCart === 1 ? 'unidad' : 'unidades'}
                </p>
              </div>
            </div>
            <Button
              className='h-10 gap-1.5 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800'
              onClick={() => setStep('summary')}
              disabled={totalItemsInCart === 0}
            >
              Ver Resumen <IconChevronRight size={18} />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'summary') {
    const items = Object.values(cart);

    return (
      <div className='min-h-screen bg-[#f4f9f4] p-4 sm:p-6'>
        <div className='mx-auto max-w-3xl space-y-4'>
          <div className='flex items-center justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs'>
            <div className='flex items-center gap-3'>
              <Button
                variant='outline'
                size='sm'
                className='h-9 gap-1.5 bg-white'
                onClick={() => setStep('catalog')}
              >
                <IconChevronLeft className='h-4 w-4' /> Volver
              </Button>
              <h1 className='text-base font-bold text-foreground sm:text-lg'>
                Resumen del Pedido · {activeModuleLabel}
              </h1>
            </div>
          </div>

          <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
            <CardHeader className='border-b border-emerald-950/10 pb-3'>
              <CardTitle className='text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
                Detalle para Bodega ({items.length} productos)
              </CardTitle>
            </CardHeader>
            <CardContent className='p-0'>
              <ScrollArea className='max-h-[55vh] px-5'>
                {items.map((item, idx) => (
                  <div key={item.item_code}>
                    <div className='flex items-center justify-between py-3.5'>
                      <div>
                        <p className='text-sm font-semibold text-foreground'>{item.item_name}</p>
                        <div className='mt-0.5 flex items-center gap-2'>
                          <span className='font-mono text-xs text-muted-foreground'>
                            {item.item_code}
                          </span>
                          <Badge variant='outline' className='bg-slate-50 text-[10px]'>
                            {item.item_group}
                          </Badge>
                        </div>
                      </div>
                      <div className='text-right'>
                        <p className='text-lg font-bold text-emerald-700'>{item.qty}</p>
                        <p className='text-[10px] uppercase text-muted-foreground'>{item.uom}</p>
                      </div>
                    </div>
                    {idx < items.length - 1 && <Separator />}
                  </div>
                ))}
              </ScrollArea>
            </CardContent>
            <Separator />
            <CardFooter className='flex-col gap-4 p-5'>
              <div className='flex w-full items-center justify-between'>
                <span className='text-sm font-medium text-muted-foreground'>Total Unidades:</span>
                <span className='text-2xl font-bold text-emerald-700'>{totalItemsInCart}</span>
              </div>
              <Button
                className='h-11 w-full bg-emerald-700 text-sm font-bold text-white hover:bg-emerald-800'
                onClick={handleSubmitPedido}
                disabled={loading}
              >
                {loading ? 'Enviando pedido al sistema...' : 'CONFIRMAR Y ENVIAR A BODEGA'}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className='flex min-h-screen items-center justify-center bg-[#f4f9f4] p-6'>
      <Card className='w-full max-w-md rounded-2xl border border-emerald-950/10 bg-white p-6 text-center shadow-sm'>
        <div className='mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'>
          <IconCheck size={36} />
        </div>
        <h1 className='text-2xl font-bold text-foreground'>¡Pedido Recibido!</h1>
        <p className='mt-1.5 text-sm text-muted-foreground'>
          Tu pedido fue enviado a la bodega principal y registrado en el sistema.
        </p>

        <div className='my-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4'>
          <p className='text-[11px] font-semibold uppercase tracking-wide text-emerald-800'>
            Número de Referencia
          </p>
          <p className='mt-1 font-mono text-xl font-bold text-emerald-900'>{successOrderId}</p>
        </div>

        <div className='flex flex-col gap-2.5'>
          <Button
            className='h-10 w-full bg-emerald-700 font-semibold text-white hover:bg-emerald-800'
            onClick={() => {
              setStep('catalog');
            }}
          >
            Hacer Otro Pedido
          </Button>
          <Button
            variant='outline'
            className='h-10 w-full bg-white'
            onClick={() => {
              setStep('login');
              setSelectedModule('');
              setPin('');
            }}
          >
            Cambiar de Módulo
          </Button>
        </div>
      </Card>
    </div>
  );
}
