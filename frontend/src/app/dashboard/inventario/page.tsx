import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { IconPackage, IconTruckDelivery, IconBox, IconChartBar, IconHistory } from '@tabler/icons-react';
import Link from 'next/link';

export const metadata = {
  title: 'Dashboard: Inventario'
};

const inventoryModules = [
  {
    title: 'Stock Actual (Tiempo Real)',
    description: 'Ver inventario en tiempo real por bodega, valor y proyectado',
    href: '/dashboard/inventario/stock',
    icon: IconChartBar,
    color: 'text-green-600'
  },
  {
    title: 'Historial de Movimientos',
    description: 'Traza completa de entradas, salidas y transferencias con documento y descripción',
    href: '/dashboard/inventario/historial',
    icon: IconHistory,
    color: 'text-blue-600'
  },
  {
    title: 'Movimientos de Inventario',
    description: 'Control centralizado de traslados, alistamientos, despachos y recepciones (Stock Entry)',
    href: '/dashboard/inventario/movimientos',
    icon: IconTruckDelivery,
    color: 'text-indigo-500'
  },
  {
    title: 'Lotes de Producto Terminado',
    description: 'Gestión y trazabilidad de lotes de PT',
    href: '/dashboard/inventario/lotes-pt',
    icon: IconBox,
    color: 'text-purple-500'
  }
];

export default async function Page() {
  return (
    <PageContainer
      scrollable={true}
      pageTitle='Inventario'
      pageDescription='Gestión centralizada de stock, alistamiento y distribución'
    >
      <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
        {inventoryModules.map((module) => (
          <Link key={module.href} href={module.href}>
            <Card className="hover:bg-accent transition-colors cursor-pointer h-full">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {module.title}
                </CardTitle>
                <module.icon className={`h-4 w-4 ${module.color}`} />
              </CardHeader>
              <CardContent>
                <CardDescription>{module.description}</CardDescription>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </PageContainer>
  );
}

