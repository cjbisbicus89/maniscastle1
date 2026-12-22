import PageContainer from '@/components/layout/page-container';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  IconArrowRight,
  IconBuildingFactory,
  IconClipboardList,
  IconFileText,
  IconKey,
  IconLayoutKanban,
  IconPackage,
  IconPlus,
  IconSettings,
  IconShieldCheck,
  IconTruckDelivery,
} from '@tabler/icons-react';
import Link from 'next/link';

export const metadata = {
  title: 'Dashboard: Producción y Transformación',
};

const productionFlowSteps = [
  {
    step: 'Paso 1',
    title: 'Recetas (BOM)',
    description: 'Listas de materiales, proporciones de materia prima y porcentaje de merma esperada por producto terminado.',
    href: '/dashboard/produccion/recetas/listado',
    icon: IconFileText,
    color: 'text-emerald-600',
  },
  {
    step: 'Paso 2',
    title: 'Estaciones de Trabajo',
    description: 'Hornos, tostadoras, empacadoras y centros de planta con estado operativo y capacidad.',
    href: '/dashboard/produccion/estaciones/listado',
    icon: IconSettings,
    color: 'text-slate-600',
  },
  {
    step: 'Paso 3',
    title: 'Órdenes de Fabricación',
    description: 'Planificación, liberación y seguimiento de avance de producción (Work Order) vinculadas a BOM.',
    href: '/dashboard/produccion/ordenes/listado',
    icon: IconClipboardList,
    color: 'text-blue-600',
  },
  {
    step: 'Paso 4',
    title: 'Salidas de Material MP',
    description: 'Transferencia de materia prima hacia planta aplicando trazabilidad de lotes FEFO.',
    href: '/dashboard/produccion/salidas/listado',
    icon: IconTruckDelivery,
    color: 'text-amber-600',
  },
  {
    step: 'Paso 5',
    title: 'Tarjetas de Trabajo',
    description: 'Control de operaciones por estación, tiempos de ejecución y unidades completadas (Job Card).',
    href: '/dashboard/produccion/tarjetas/listado',
    icon: IconLayoutKanban,
    color: 'text-indigo-600',
  },
  {
    step: 'Paso 6',
    title: 'Fabricación y Merma',
    description: 'Cierre productivo (Manufacture), registro de merma real y entrada de producto terminado.',
    href: '/dashboard/produccion/fabricacion/listado',
    icon: IconBuildingFactory,
    color: 'text-orange-600',
  },
  {
    step: 'Paso 7',
    title: 'Control de Calidad PT',
    description: 'Inspección final de crocancia, humedad, peso y empaque antes de liberar el producto terminado.',
    href: '/dashboard/produccion/calidad/listado',
    icon: IconShieldCheck,
    color: 'text-green-700',
  },
  {
    step: 'Paso 8',
    title: 'Lotes Producto Terminado',
    description: 'Trazabilidad de lotes PT, fechas de vencimiento FEFO y disponibilidad para despacho (Proceso 3).',
    href: '/dashboard/produccion/lotes-pt/listado',
    icon: IconKey,
    color: 'text-purple-600',
  },
];

const inventorySupportLinks = [
  {
    title: 'Stock Actual (Tiempo Real)',
    description: 'Verifica existencias disponibles de materia prima y producto terminado antes de liberar órdenes.',
    href: '/dashboard/inventario/stock',
    icon: IconPackage,
  },
  {
    title: 'Lotes de Materia Prima (FEFO)',
    description: 'Consulta vencimientos de MP para priorizar el consumo más próximo a vencer.',
    href: '/dashboard/compras/lotes/listado',
    icon: IconKey,
  },
];

export default function ProduccionHubPage() {
  return (
    <PageContainer
      scrollable={true}
      pageTitle='Producción y Transformación (Proceso 2)'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Link
            href='/dashboard/produccion/recetas/nueva'
            className={cn(buttonVariants({ variant: 'outline' }), 'bg-white text-xs md:text-sm')}
          >
            <IconFileText className='mr-1.5 h-4 w-4' /> Nueva Receta (BOM)
          </Link>
          <Link
            href='/dashboard/produccion/ordenes/nueva'
            className={cn(buttonVariants(), 'text-xs md:text-sm')}
          >
            <IconPlus className='mr-1.5 h-4 w-4' /> Nueva Orden de Fabricación
          </Link>
        </div>
      }
    >
      <div className='space-y-6'>
        {/* Flujo Principal del Proceso 2 */}
        <section className='space-y-3'>
          <div className='flex items-center justify-between'>
            <h2 className='text-base font-semibold text-slate-900'>Flujo Operativo de Planta</h2>
            <Badge variant='outline' className='border-emerald-950/10 bg-white text-xs text-slate-600'>
              8 Pasos Trazables
            </Badge>
          </div>
          <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4'>
            {productionFlowSteps.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.href}
                  className='flex flex-col justify-between rounded-xl border border-emerald-950/10 bg-white shadow-xs transition hover:border-emerald-500/40 hover:shadow-md'
                >
                  <CardHeader className='space-y-2.5 pb-3'>
                    <div className='flex items-center justify-between'>
                      <Icon className={cn('h-5 w-5', item.color)} />
                      <Badge variant='secondary' className='text-[11px]'>
                        {item.step}
                      </Badge>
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
              );
            })}
          </div>
        </section>

        {/* Enlaces de soporte de inventario y FEFO */}
        <section className='space-y-3'>
          <h2 className='text-base font-semibold text-slate-900'>
            Soporte de Materia Prima e Inventario
          </h2>
          <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
            {inventorySupportLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.href}
                  className='rounded-xl border border-emerald-950/10 bg-white shadow-xs transition hover:border-emerald-500/40 hover:shadow-sm'
                >
                  <CardHeader className='flex flex-row items-center justify-between gap-4 py-4'>
                    <CardTitle className='flex items-center gap-2 text-sm font-semibold text-slate-900'>
                      <Icon className='h-4 w-4 text-emerald-600' />
                      {item.title}
                    </CardTitle>
                    <Link
                      href={item.href}
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'border-slate-200 bg-white text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                      )}
                    >
                      Consultar
                    </Link>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
