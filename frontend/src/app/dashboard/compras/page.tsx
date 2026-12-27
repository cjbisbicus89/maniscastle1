import PageContainer from '@/components/layout/page-container';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  IconArrowRight,
  IconBuildingStore,
  IconChartBar,
  IconClipboardList,
  IconHistory,
  IconKey,
  IconPackage,
  IconPlus,
  IconShieldCheck,
  IconTruckDelivery,
} from '@tabler/icons-react';
import Link from 'next/link';

export const metadata = {
  title: 'Dashboard: Compras y Abastecimiento',
};

const purchaseFlowSteps = [
  {
    step: 'Paso 1',
    title: 'Proveedores',
    href: '/dashboard/compras/proveedores',
    icon: IconBuildingStore,
    color: 'text-emerald-600',
  },
  {
    step: 'Paso 2',
    title: 'Órdenes de Compra',
    href: '/dashboard/compras/ordenes/listado',
    icon: IconClipboardList,
    color: 'text-blue-600',
  },
  {
    step: 'Paso 3',
    title: 'Recepciones de Mercancía',
    href: '/dashboard/compras/recepciones/listado',
    icon: IconTruckDelivery,
    color: 'text-amber-600',
  },
  {
    step: 'Paso 4',
    title: 'Control de Calidad MP',
    href: '/dashboard/compras/calidad/listado',
    icon: IconShieldCheck,
    color: 'text-green-700',
  },
  {
    step: 'Paso 5A',
    title: 'Lotes para Proceso (MP)',
    href: '/dashboard/compras/lotes/listado',
    icon: IconKey,
    color: 'text-emerald-700',
  },
  {
    step: 'Paso 5B',
    title: 'Lotes Directos (Inventario)',
    href: '/dashboard/compras/lotes-directos',
    icon: IconPackage,
    color: 'text-blue-700',
  },
  {
    step: 'Análisis',
    title: 'Reportes de Compras',
    href: '/dashboard/compras/reportes',
    icon: IconChartBar,
    color: 'text-indigo-600',
  },
];

const inventorySupportLinks = [
  {
    title: 'Stock Actual (Tiempo Real)',
    href: '/dashboard/inventario/stock',
    icon: IconPackage,
  },
  {
    title: 'Historial de Movimientos',
    href: '/dashboard/inventario/historial',
    icon: IconHistory,
  },
  {
    title: 'Movimientos de Inventario',
    href: '/dashboard/inventario/movimientos/listado',
    icon: IconTruckDelivery,
  },
];

export default function ComprasHubPage() {
  return (
    <PageContainer
      scrollable={true}
      pageTitle='Compras y Abastecimiento'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Link
            href='/dashboard/compras/proveedores'
            className={cn(buttonVariants({ variant: 'outline' }), 'bg-white text-xs md:text-sm')}
          >
            <IconBuildingStore className='mr-1.5 h-4 w-4' /> Proveedores
          </Link>
          <Link
            href='/dashboard/compras/ordenes/nueva'
            className={cn(buttonVariants(), 'text-xs md:text-sm')}
          >
            <IconPlus className='mr-1.5 h-4 w-4' /> Nueva Orden de Compra
          </Link>
        </div>
      }
    >
      <div className='space-y-6'>
        {/* Flujo Principal del Proceso 1 */}
        <section className='space-y-3'>
          <div className='flex items-center justify-between'>
            <h2 className='text-base font-semibold text-slate-900'>Flujo Operativo de Compras</h2>
            <Badge variant='outline' className='border-emerald-950/10 bg-white text-xs text-slate-600'>
              7 Módulos
            </Badge>
          </div>
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
            {purchaseFlowSteps.map((item) => (
              <Card
                key={item.href}
                className='flex flex-col justify-between rounded-xl border border-emerald-950/10 bg-white shadow-xs transition hover:border-emerald-500/40 hover:shadow-md'
              >
                <CardHeader className='space-y-2.5 pb-3'>
                  <div className='flex items-center justify-between'>
                    <Badge variant='secondary' className='text-[11px] font-medium'>
                      {item.step}
                    </Badge>
                    <item.icon className={`h-5 w-5 ${item.color}`} />
                  </div>
                  <CardTitle className='text-base font-semibold text-slate-900'>
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className='pt-0'>
                  <Link
                    href={item.href}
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
            ))}
          </div>
        </section>

        {/* Seguimiento de Inventario MP */}
        <section className='space-y-3'>
          <h2 className='text-base font-semibold text-slate-900'>
            Seguimiento de Inventario de Materia Prima
          </h2>
          <div className='grid gap-4 sm:grid-cols-3'>
            {inventorySupportLinks.map((item) => (
              <Card
                key={item.href}
                className='rounded-xl border border-emerald-950/10 bg-white shadow-xs transition hover:border-emerald-500/40 hover:shadow-sm'
              >
                <CardHeader className='flex flex-row items-center justify-between gap-3 py-4'>
                  <CardTitle className='flex items-center gap-2 text-sm font-semibold text-slate-900'>
                    <item.icon className='h-4 w-4 shrink-0 text-emerald-600' />
                    <span>{item.title}</span>
                  </CardTitle>
                  <Link
                    href={item.href}
                    className={cn(
                      buttonVariants({ variant: 'outline', size: 'sm' }),
                      'shrink-0 border-slate-200 bg-white text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                    )}
                  >
                    Consultar
                  </Link>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
