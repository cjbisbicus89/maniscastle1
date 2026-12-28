import PageContainer from '@/components/layout/page-container';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  IconArrowRight,
  IconCash,
  IconFileInvoice,
  IconFileText,
  IconPackage,
  IconPlus,
  IconShoppingCart,
} from '@tabler/icons-react';
import Link from 'next/link';

export const metadata = {
  title: 'Dashboard: Ventas y Punto de Venta (POS)',
};

const salesModules = [
  {
    step: 'Contado',
    title: 'Punto de Venta (POS)',
    description: 'Ventas rápidas al mostrador / módulos con cobro inmediato, perfil POS y control de stock en tiempo real.',
    href: '/dashboard/ventas/pos',
    icon: IconCash,
    color: 'text-emerald-600',
  },
  {
    step: 'Crédito / B2B',
    title: 'Facturas de Venta',
    description: 'Facturación comercial a clientes mayoristas o crédito con fecha de vencimiento y seguimiento de pagos.',
    href: '/dashboard/ventas/listado',
    icon: IconFileText,
    color: 'text-blue-600',
  },
  {
    step: 'Cartera',
    title: 'Centro de Facturación y Cobros',
    description: 'Consolidado financiero de ventas POS, facturas emitidas, recaudos (Payment Entry) y saldo pendiente.',
    href: '/dashboard/facturacion',
    icon: IconFileInvoice,
    color: 'text-indigo-600',
  },
];

const commercialSupportLinks = [
  {
    title: 'Stock Disponible para Venta',
    description: 'Verifica existencias actuales por módulo y bodega antes de facturar.',
    href: '/dashboard/inventario/stock',
    icon: IconPackage,
  },
  {
    title: 'Portal de Pedidos de Módulos',
    description: 'Solicita abastecimiento de producto terminado desde bodega principal.',
    href: '/pedidos',
    icon: IconShoppingCart,
  },
];

export default async function VentasHubPage() {
  return (
    <PageContainer
      scrollable={true}
      pageTitle='Ventas y Punto de Venta (Proceso 4)'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Link
            href='/dashboard/ventas/listado/nueva'
            className={cn(buttonVariants({ variant: 'outline' }), 'bg-white text-xs md:text-sm')}
          >
            <IconFileInvoice className='mr-1.5 h-4 w-4' /> Nueva Factura
          </Link>
          <Link
            href='/dashboard/ventas/pos/nueva'
            className={cn(buttonVariants(), 'text-xs md:text-sm')}
          >
            <IconPlus className='mr-1.5 h-4 w-4' /> Nueva Venta POS
          </Link>
        </div>
      }
    >
      <div className='space-y-6'>
        <section className='space-y-3'>
          <div className='flex items-center justify-between'>
            <h2 className='text-base font-semibold text-slate-900'>
              Canales de Venta y Facturación
            </h2>
            <Badge variant='outline' className='border-emerald-950/10 bg-white text-xs text-slate-600'>
              el sistema Selling
            </Badge>
          </div>
          <div className='grid grid-cols-1 gap-4 md:grid-cols-3'>
            {salesModules.map((mod) => {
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

        <section className='space-y-3'>
          <h2 className='text-base font-semibold text-slate-900'>
            Soporte Comercial y Abastecimiento
          </h2>
          <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
            {commercialSupportLinks.map((item) => {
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
                      Abrir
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
