import PageContainer from '@/components/layout/page-container';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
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
    description: 'Directorio de proveedores de materia prima, registro y consulta conectada a ERPNext.',
    href: '/dashboard/compras/proveedores',
    icon: IconBuildingStore,
    color: 'text-emerald-600',
  },
  {
    step: 'Paso 2',
    title: 'Órdenes de Compra',
    description: 'Creación, aprobación, envío y seguimiento de órdenes de compra a proveedores.',
    href: '/dashboard/compras/ordenes/listado',
    icon: IconClipboardList,
    color: 'text-blue-600',
  },
  {
    step: 'Paso 3',
    title: 'Recepciones de Mercancía',
    description: 'Registro físico de materia prima recibida en bodega contra orden de compra.',
    href: '/dashboard/compras/recepciones/listado',
    icon: IconTruckDelivery,
    color: 'text-amber-600',
  },
  {
    step: 'Paso 4',
    title: 'Control de Calidad MP',
    description: 'Inspección de humedad, aflatoxinas, olor y color para aprobar o rechazar lotes.',
    href: '/dashboard/compras/calidad/listado',
    icon: IconShieldCheck,
    color: 'text-green-700',
  },
  {
    step: 'Paso 5',
    title: 'Lotes de Materia Prima',
    description: 'Trazabilidad por lote MP, fecha de fabricación, vencimiento y estado FEFO.',
    href: '/dashboard/compras/lotes/listado',
    icon: IconKey,
    color: 'text-purple-600',
  },
  {
    step: 'Análisis',
    title: 'Reportes de Compras',
    description: 'Compras por proveedor, por período e indicadores de calidad de materia prima.',
    href: '/dashboard/compras/reportes',
    icon: IconChartBar,
    color: 'text-indigo-600',
  },
];

const inventorySupportLinks = [
  {
    title: 'Stock Actual (Tiempo Real)',
    description: 'Consulta existencias actuales por producto y bodega de materia prima.',
    href: '/dashboard/inventario/stock',
    icon: IconPackage,
  },
  {
    title: 'Historial de Movimientos',
    description: 'Traza completa de entradas, salidas y traslados en bodegas.',
    href: '/dashboard/inventario/historial',
    icon: IconHistory,
  },
  {
    title: 'Movimientos de Inventario',
    description: 'Consulta de entradas de mercancía (Stock Entry) registradas.',
    href: '/dashboard/inventario/movimientos/listado',
    icon: IconTruckDelivery,
  },
];

export default function ComprasHubPage() {
  return (
    <PageContainer
      scrollable={true}
      pageTitle='Compras y Abastecimiento (Proceso 1)'
      pageDescription='Flujo completo de gestión de proveedores, órdenes de compra, recepciones, calidad y lotes MP'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Link
            href='/dashboard/compras/proveedores'
            className={cn(buttonVariants({ variant: 'outline' }), 'text-xs md:text-sm')}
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
      <div className='space-y-8'>
        {/* Flujo Principal del Proceso 1 */}
        <section className='space-y-3'>
          <div>
            <h2 className='text-lg font-semibold'>Flujo Operativo de Compras</h2>
            <p className='text-sm text-muted-foreground'>
              Selecciona cualquiera de las etapas del abastecimiento para gestionar registros en tiempo real.
            </p>
          </div>
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
            {purchaseFlowSteps.map((item) => (
              <Link key={item.href} href={item.href}>
                <Card className='h-full cursor-pointer transition-all hover:border-emerald-500/50 hover:bg-accent/50 hover:shadow-sm'>
                  <CardHeader className='space-y-2 pb-2'>
                    <div className='flex items-center justify-between'>
                      <Badge variant='secondary' className='text-[11px] font-medium'>
                        {item.step}
                      </Badge>
                      <item.icon className={`h-5 w-5 ${item.color}`} />
                    </div>
                    <CardTitle className='text-base'>{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className='text-xs leading-relaxed'>
                      {item.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        {/* Seguimiento de Inventario MP */}
        <section className='space-y-3'>
          <div>
            <h2 className='text-lg font-semibold'>Seguimiento de Inventario de Materia Prima</h2>
            <p className='text-sm text-muted-foreground'>
              Accesos directos al inventario para verificar existencias antes de emitir nuevas órdenes.
            </p>
          </div>
          <div className='grid gap-4 sm:grid-cols-3'>
            {inventorySupportLinks.map((item) => (
              <Link key={item.href} href={item.href}>
                <Card className='h-full cursor-pointer transition-colors hover:bg-accent/50'>
                  <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                    <CardTitle className='text-sm font-medium'>{item.title}</CardTitle>
                    <item.icon className='h-4 w-4 text-emerald-600' />
                  </CardHeader>
                  <CardContent>
                    <CardDescription className='text-xs'>{item.description}</CardDescription>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
