'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { 
  IconShoppingCart, 
  IconChevronRight, 
  IconChevronLeft, 
  IconPlus, 
  IconMinus, 
  IconCheck,
  IconTruckDelivery,
  IconHistory
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { useRouter } from 'next/navigation';

interface CartItem {
  item_code: string;
  item_name: string;
  qty: number;
  uom: string;
  item_group: string;
}

export default function PedidosModuloPortal() {
  const router = useRouter();
  const { t } = useTranslation(['inventory', 'common']);
  
  // Estados del Flujo
  const [step, setStep] = useState<'login' | 'catalog' | 'summary' | 'success'>('login');
  const [loading, setLoading] = useState(false);
  
  // Datos del Pedido
  const [modules, setModules] = useState<any[]>([]);
  const [selectedModule, setSelectedModule] = useState('');
  const [pin, setPin] = useState('');
  const [catalog, setCatalog] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [successOrderId, setSuccessOrderId] = useState('');

  // Cargar módulos y catálogo al inicio
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoading(true);
        // Limpiar cache obsoleto
        localStorage.removeItem('b2b_modules');
        localStorage.removeItem('b2b_catalog');

        const [modulesRes, catalogRes] = await Promise.all([
          inventoryManagementService.getModules(),
          inventoryManagementService.getCatalog()
        ]);

        if (modulesRes.success && modulesRes.data) {
          setModules(modulesRes.data);
        }

        if (catalogRes.success && catalogRes.data) {
          setCatalog(catalogRes.data);
          // Extraer categorías únicas del catálogo
          const cats = Array.from(new Set(catalogRes.data.map((i: any) => i.item_group))).filter(Boolean) as string[];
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

  // Handlers
  const handleLogin = async () => {
    if (!selectedModule || !pin) {
      toast.error('Por favor seleccione su módulo e ingrese el PIN');
      return;
    }
    
    try {
      setLoading(true);
      const response = await inventoryManagementService.validatePin(selectedModule, pin);
      if (response.success) {
        setStep('catalog');
        toast.success(`Bienvenido, ${response.data?.customer_name || selectedModule}`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Error de validación');
    } finally {
      setLoading(false);
    }
  };

  const updateCart = (item: any, delta: number) => {
    const currentQty = cart[item.name]?.qty || 0;
    const newQty = Math.max(0, currentQty + delta);
    
    if (newQty === 0) {
      const { [item.name]: _, ...rest } = cart;
      setCart(rest);
    } else {
      setCart({
        ...cart,
        [item.name]: {
          item_code: item.name,
          item_name: item.item_name,
          qty: newQty,
          uom: item.stock_uom,
          item_group: item.item_group
        }
      });
    }
  };

  const handleSubmitPedido = async () => {
    const items = Object.values(cart);
    if (items.length === 0) {
      toast.error('El carrito está vacío');
      return;
    }

    try {
      setLoading(true);
      const selectedModuleObj = modules.find(m => m.name === selectedModule);
      const payload = {
        posting_date: new Date().toISOString().split('T')[0],
        // No hardcodear s_warehouse, el BFF lo resuelve por convención (%PT%)
        t_warehouse: selectedModuleObj?.warehouse || 'Sucursales - MC',
        workflow_state: 'Alistado',
        alistador_name: 'Portal B2B',
        module_name: selectedModuleObj?.customer_name || selectedModule,
        items: items.map(i => ({
          item_code: i.item_code,
          qty: i.qty,
          uom: i.uom
        }))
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

  // UI Components
  const totalItemsInCart = Object.values(cart).reduce((acc, curr) => acc + curr.qty, 0);

  if (step === 'login') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-t-4 border-t-primary">
          <CardHeader className="text-center">
            <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-4">
              <IconTruckDelivery className="text-primary" size={32} />
            </div>
            <CardTitle className="text-2xl font-bold">Portal de Pedidos</CardTitle>
            <CardDescription>Manis Castle - Distribución a Módulos</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Seleccione su Módulo</label>
              <select 
                className="w-full h-12 px-3 border rounded-md bg-background focus:ring-2 focus:ring-primary"
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value)}
              >
                <option value="">-- Elegir Módulo --</option>
                {modules.map(m => (
                  <option key={m.name} value={m.name}>{m.warehouse_name || m.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">PIN de Acceso</label>
              <Input 
                type="password" 
                placeholder="****" 
                className="h-12 text-center text-2xl tracking-widest"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button 
              className="w-full h-12 text-lg font-bold" 
              onClick={handleLogin}
              disabled={loading}
            >
              {loading ? 'Validando...' : 'INGRESAR'}
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (step === 'catalog') {
    return (
      <div className="min-h-screen bg-slate-50 pb-24">
        {/* Header Fijo */}
        <header className="bg-white border-b sticky top-0 z-30 p-4 flex justify-between items-center shadow-sm">
          <div>
            <h1 className="font-bold text-lg">{modules.find(m => m.name === selectedModule)?.customer_name || selectedModule}</h1>
            <p className="text-xs text-muted-foreground">{new Date().toLocaleDateString()}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setStep('login')}>
            <IconChevronLeft size={16} /> Salir
          </Button>
        </header>

        <main className="p-4 max-w-lg mx-auto">
          {categories.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              No se encontraron categorías de productos disponibles.
            </div>
          ) : (
            <Tabs defaultValue={categories[0]} className="w-full">
              <ScrollArea className="w-full pb-2">
                <TabsList className="w-full justify-start bg-transparent">
                  {categories.map(cat => (
                    <TabsTrigger 
                      key={cat} 
                      value={cat}
                      className="data-[state=active]:bg-primary data-[state=active]:text-white rounded-full px-4"
                    >
                      {cat}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </ScrollArea>

              {categories.map(cat => (
                <TabsContent key={cat} value={cat} className="space-y-3 mt-4">
                  {catalog.filter(i => i.item_group === cat).map(item => (
                    <Card key={item.name} className="overflow-hidden shadow-sm">
                      <CardContent className="p-4 flex justify-between items-center">
                        <div className="flex-1">
                          <h3 className="font-semibold text-sm leading-tight">{item.item_name}</h3>
                          <p className="text-xs text-muted-foreground">{item.stock_uom}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Button 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 rounded-full"
                            onClick={() => updateCart(item, -1)}
                          >
                            <IconMinus size={14} />
                          </Button>
                          <span className="font-bold w-6 text-center">
                            {cart[item.name]?.qty || 0}
                          </span>
                          <Button 
                            variant="default" 
                            size="icon" 
                            className="h-8 w-8 rounded-full bg-primary text-white"
                            onClick={() => updateCart(item, 1)}
                          >
                            <IconPlus size={14} />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>
              ))}
            </Tabs>
          )}
        </main>

        {/* Footer / Carrito Flotante */}
        <div className="fixed bottom-0 left-0 w-full bg-white border-t p-4 px-6 flex justify-between items-center shadow-[0_-4px_10px_rgba(0,0,0,0.05)] z-40">
          <div>
            <p className="text-xs text-muted-foreground">Productos seleccionados</p>
            <p className="font-bold text-lg">{totalItemsInCart} paquetes</p>
          </div>
          <Button 
            className="rounded-full px-6 h-12 flex items-center gap-2 font-bold shadow-lg"
            onClick={() => setStep('summary')}
            disabled={totalItemsInCart === 0}
          >
            VER RESUMEN <IconChevronRight size={18} />
          </Button>
        </div>
      </div>
    );
  }

  if (step === 'summary') {
    const items = Object.values(cart);
    
    return (
      <div className="min-h-screen bg-slate-50 p-4 pb-24">
        <header className="flex items-center gap-2 mb-6">
          <Button variant="ghost" size="icon" onClick={() => setStep('catalog')}>
            <IconChevronLeft />
          </Button>
          <h1 className="text-xl font-bold">Resumen del Pedido</h1>
        </header>

        <Card className="shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm uppercase text-muted-foreground">Detalle para Bodega</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[60vh] px-4">
              {items.map((item, idx) => (
                <div key={item.item_code}>
                  <div className="py-4 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-sm">{item.item_name}</p>
                      <Badge variant="secondary" className="text-[10px] uppercase">{item.item_group}</Badge>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-lg text-primary">{item.qty}</p>
                      <p className="text-[10px] text-muted-foreground uppercase">{item.uom}</p>
                    </div>
                  </div>
                  {idx < items.length - 1 && <Separator />}
                </div>
              ))}
            </ScrollArea>
          </CardContent>
          <Separator />
          <CardFooter className="p-6 flex-col gap-4">
            <div className="w-full flex justify-between items-center">
              <span className="font-medium">Total Unidades:</span>
              <span className="font-black text-2xl text-primary">{totalItemsInCart}</span>
            </div>
            <Button 
              className="w-full h-14 text-lg font-black shadow-xl" 
              onClick={handleSubmitPedido}
              disabled={loading}
            >
              {loading ? 'ENVIANDO...' : 'CONFIRMAR Y ENVIAR'}
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (step === 'success') {
    return (
      <div className="min-h-screen bg-primary flex items-center justify-center p-6 text-white">
        <div className="text-center space-y-6 max-w-sm">
          <div className="bg-white w-24 h-24 rounded-full flex items-center justify-center mx-auto shadow-2xl">
            <IconCheck size={60} className="text-primary" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-black italic">¡PEDIDO RECIBIDO!</h1>
            <p className="text-primary-foreground/80 font-medium">
              Tu pedido ha sido enviado con éxito a la bodega principal.
            </p>
          </div>
          
          <Card className="bg-white/10 border-white/20 text-white backdrop-blur-sm">
            <CardContent className="p-4 space-y-1">
              <p className="text-xs uppercase font-bold text-white/60">Número de Referencia</p>
              <p className="text-2xl font-mono font-bold">{successOrderId}</p>
            </CardContent>
          </Card>

          <div className="pt-8">
            <Button 
              variant="outline" 
              className="w-full bg-white text-primary h-12 font-bold hover:bg-slate-100"
              onClick={() => {
                setStep('login');
                setSelectedModule('');
                setPin('');
              }}
            >
              HACER OTRO PEDIDO
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
