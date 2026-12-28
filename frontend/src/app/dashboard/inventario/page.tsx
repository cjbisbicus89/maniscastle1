import PageContainer from '@/components/layout/page-container';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  IconArrowRight,
  IconBox,
  IconChartBar,
  IconHistory,
  IconPlus,
  IconShieldLock,
  IconShoppingCart,
  IconTruckDelivery,
} from '@tabler/icons-react';
import Link from 'next/link';

export const metadata = {
  title: 'Dashboard: Inventario y Alistamiento (Proceso 3)',
};

const process3Modules = [
  {
    step: 'Tiempo Real',
    title: 'Stock Actual (Bodegas)',
    description: 'Consulta existencias en tiempo real por producto, almacén, valorizado y stock proyectado.',
    href: '/dashboard/inventario/stock',
    icon: IconChartBar,
    color: 'text-emerald-600',
  },
  {
    step: 'Catálogo Maestro',
    title: 'Catálogo de Productos',
    description: 'Crea y administra productos en el sistema (SKU, categoría, precio, lotes FEFO e ingreso de stock inicial).',
    href: '/dashboard/inventario/productos',
    icon: IconBox,
    color: 'text-teal-600',
  },
  {
    step: 'Alistamiento',
    title: 'Portal de Pedidos B2B',
    description: 'Portal móvil con PIN por módulo para solicitar despachos de producto terminado (excluye MP).',
    href: '/pedidos',
    icon: IconShoppingCart,
    color: 'text-orange-600',
  },
  {
    step: 'Accesos B2B',
    title: 'Módulos y PINs',
    description: 'Crea módulos o vendedores del Portal de Pedidos, asigna su PIN numérico y activa o bloquea accesos.',
    href: '/dashboard/inventario/modulos',
    icon: IconShieldLock,
    color: 'text-emerald-700',
  },
  {
    step: 'Flujo 4 Estados',
    title: 'Movimientos y Despachos',
    description: 'Máquina de estados Alistado → Revisado → Despachado → Recibido con Hablador Digital A4.',
    href: '/dashboard/inventario/movimientos/listado',
    icon: IconTruckDelivery,
    color: 'text-indigo-600',
  },
  {
    step: 'Trazabilidad',
    title: 'Historial de Movimientos (SLE)',
    description: 'Traza completa de entradas, salidas, consumos y transferencias por documento y lote.',
    href: '/dashboard/inventario/historial',
    icon: IconHistory,
    color: 'text-blue-600',
  },
  {
    step: 'FEFO',
    title: 'Lotes de Producto Terminado',
    description: 'Control de vencimientos FEFO, cuarentena y disponibilidad de lotes de PT para despacho.',
    href: '/dashboard/inventario/lotes-pt/listado',
    icon: IconBox,
    color: 'text-purple-600',
  },
];

const workflowStages = [
  { step: '1', name: 'Alistado', detail: 'Pedido desde módulo en borrador', cls: 'border-blue-300 bg-blue-50 text-blue-800' },
  { step: '2', name: 'Revisado', detail: 'Validación física, canastillas y firmas', cls: 'border-indigo-300 bg-indigo-50 text-indigo-800' },
  { step: '3', name: 'Despachado', detail: 'Salida hacia módulo con Hablador Digital', cls: 'border-amber-300 bg-amber-50 text-amber-900' },
  { step: '4', name: 'Recibido', detail: 'Confirmación física del vendedor', cls: 'border-emerald-300 bg-emerald-50 text-emerald-800' },
];

export default async function InventarioHubPage() {
  return (
    <PageContainer
      scrollable={true}
      pageTitle='Inventario, Alistamiento y Distribución (Proceso 3)'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Link
            href='/dashboard/inventario/productos'
            className={cn(buttonVariants({ variant: 'outline' }), 'bg-white text-xs md:text-sm')}
          >
            <IconBox className='mr-1.5 h-4 w-4' /> Productos
          </Link>
          <Link
            href='/dashboard/inventario/modulos'
            className={cn(buttonVariants({ variant: 'outline' }), 'bg-white text-xs md:text-sm')}
          >
            <IconShieldLock className='mr-1.5 h-4 w-4' /> Módulos y PINs
          </Link>
          <Link
            href='/pedidos'
            className={cn(buttonVariants({ variant: 'outline' }), 'bg-white text-xs md:text-sm')}
          >
            <IconShoppingCart className='mr-1.5 h-4 w-4' /> Portal Pedidos
          </Link>
          <Link
            href='/dashboard/inventario/movimientos/nuevo'
            className={cn(buttonVariants(), 'text-xs md:text-sm')}
          >
            <IconPlus className='mr-1.5 h-4 w-4' /> Nuevo Movimiento
          </Link>
        </div>
      }
    >
      <div className='space-y-6'>
        {/* Máquina de Estados Proceso 3 */}
        <section className='space-y-3'>
          <div className='flex items-center justify-between'>
            <h2 className='text-base font-semibold text-slate-900'>
              Máquina de Estados — Alistamiento y Distribución
            </h2>
            <Badge variant='outline' className='border-emerald-950/10 bg-white text-xs text-slate-600'>
              el sistema Stock Entry
            </Badge>
          </div>
          <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
            {workflowStages.map((stage) => (
              <div
                key={stage.step}
                className={cn('rounded-xl border px-4 py-3 shadow-xs', stage.cls)}
              >
                <span className='text-sm font-bold'>
                  {stage.step}. {stage.name}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Módulos de Inventario */}
        <section className='space-y-3'>
          <h2 className='text-base font-semibold text-slate-900'>Módulos Operativos</h2>
          <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'>
            {process3Modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Card
                  key={mod.href}
                  className='flex flex-col justify-between rounded-xl border border-emerald-950/10 bg-white shadow-xs transition hover:border-emerald-500/40 hover:shadow-md'
                >
                  <CardHeader className='space-y-2.5 pb-3'>
                    <div className='flex items-center justify-between'>
                      <Icon className={cn('h-5 w-5', mod.color)} />
                      <Badge variant='secondary' className='text-[11px]'>
                        {mod.step}
                      </Badge>
                    </div>
                    <CardTitle className='text-base font-semibold text-slate-900'>
                      {mod.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className='pt-0'>
                    <Link
                      href={mod.href}
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'w-full justify-between border-slate-200 bg-white text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                      )}
                    >
                      <span>Abrir módulo</span>
                      <IconArrowRight className='h-4 w-4' />
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
