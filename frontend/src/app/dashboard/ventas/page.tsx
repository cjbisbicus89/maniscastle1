'use client';

import React from 'react';
import Link from 'next/link';
import ModuleHubList from '@/components/layout/ModuleHubList';
import { Button } from '@/components/ui/button';
import {
  IconCash,
  IconFileInvoice,
  IconFileText,
  IconPackage,
  IconPlus,
  IconShoppingCart,
} from '@tabler/icons-react';

export default function VentasHubPage() {
  return (
    <ModuleHubList
      title='Ventas y Punto de Venta (POS)'
      subtitle='Ventas rápidas al contado, facturación comercial a crédito y control de cartera y recaudos.'
      headerIcon={<IconCash className='h-4 w-4' />}
      headerActions={
        <>
          <Link href='/dashboard/ventas/listado/nueva'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconFileInvoice className='h-4 w-4' /> Nueva Factura
            </Button>
          </Link>
          <Link href='/dashboard/ventas/pos/nueva'>
            <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'>
              <IconPlus className='h-4 w-4' /> Nueva Venta POS
            </Button>
          </Link>
        </>
      }
      categories={['Punto de Venta', 'Facturación', 'Cartera']}
      items={[
        {
          id: 'ventas-pos',
          step: 'Contado',
          category: 'Punto de Venta',
          title: 'Punto de Venta (POS)',
          description: 'Ventas rápidas en mostrador y módulos con cobro inmediato, cierre de caja y descuento de stock.',
          badge: 'POS',
          href: '/dashboard/ventas/pos',
          secondaryHref: '/dashboard/ventas/pos/nueva',
          secondaryLabel: '+ Nueva POS',
          icon: <IconCash className='h-4 w-4' />,
        },
        {
          id: 'facturas-venta',
          step: 'Crédito',
          category: 'Facturación',
          title: 'Facturas de Venta',
          description: 'Facturación comercial a clientes mayoristas o crédito con fecha de vencimiento y seguimiento.',
          badge: 'B2B / Crédito',
          href: '/dashboard/ventas/listado',
          secondaryHref: '/dashboard/ventas/listado/nueva',
          secondaryLabel: '+ Nueva Factura',
          icon: <IconFileText className='h-4 w-4' />,
        },
        {
          id: 'centro-facturacion',
          step: 'Cartera',
          category: 'Cartera',
          title: 'Centro de Facturación y Cobros',
          description: 'Consolidado financiero de ventas POS, facturas emitidas, recaudos y saldo pendiente por cobrar.',
          badge: 'Financiero',
          href: '/dashboard/facturacion',
          icon: <IconFileInvoice className='h-4 w-4' />,
        },
      ]}
      supportTitle='Soporte Comercial e Inventario'
      supportLinks={[
        { title: 'Stock Disponible para Venta', href: '/dashboard/inventario/stock', icon: <IconPackage className='h-3.5 w-3.5' /> },
        { title: 'Portal de Pedidos de Módulos', href: '/pedidos', icon: <IconShoppingCart className='h-3.5 w-3.5' /> },
      ]}
    />
  );
}
