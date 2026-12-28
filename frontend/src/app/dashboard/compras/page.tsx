'use client';

import React from 'react';
import Link from 'next/link';
import ModuleHubList from '@/components/layout/ModuleHubList';
import { Button } from '@/components/ui/button';
import {
  IconBox,
  IconBuildingStore,
  IconChartBar,
  IconClipboardList,
  IconHistory,
  IconKey,
  IconPlus,
  IconShieldCheck,
  IconShoppingCart,
  IconTruckDelivery,
} from '@tabler/icons-react';

export default function ComprasHubPage() {
  return (
    <ModuleHubList
      title='Compras y Abastecimiento'
      subtitle='Gestión de proveedores, órdenes con correo automático, recepciones iniciadas y control de lotes.'
      headerIcon={<IconShoppingCart className='h-4 w-4' />}
      headerActions={
        <>
          <Link href='/dashboard/compras/proveedores'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconBuildingStore className='h-4 w-4' /> Proveedores
            </Button>
          </Link>
          <Link href='/dashboard/compras/ordenes/nueva'>
            <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'>
              <IconPlus className='h-4 w-4' /> Nueva Orden de Compra
            </Button>
          </Link>
        </>
      }
      categories={['Abastecimiento', 'Calidad y Lotes', 'Análisis']}
      items={[
        {
          id: 'proveedores',
          step: 'Paso 1',
          category: 'Abastecimiento',
          title: 'Proveedores',
          description: 'Directorio de proveedores de materia prima e insumos, NIT, contacto y correo oficial.',
          badge: 'Maestro',
          href: '/dashboard/compras/proveedores',
          icon: <IconBuildingStore className='h-4 w-4' />,
        },
        {
          id: 'ordenes-compra',
          step: 'Paso 2',
          category: 'Abastecimiento',
          title: 'Órdenes de Compra',
          description: 'Órdenes de compra (Proceso MP o Directo a Inventario) con correo automático al proveedor.',
          badge: 'Compras',
          href: '/dashboard/compras/ordenes/listado',
          secondaryHref: '/dashboard/compras/ordenes/nueva',
          secondaryLabel: '+ Nueva OC',
          icon: <IconClipboardList className='h-4 w-4' />,
        },
        {
          id: 'recepciones',
          step: 'Paso 3',
          category: 'Abastecimiento',
          title: 'Recepciones de Mercancía',
          description: 'Recepciones iniciadas automáticamente desde la OC con checklist de transformación/máquina.',
          badge: 'Ingreso Bodega',
          href: '/dashboard/compras/recepciones/listado',
          secondaryHref: '/dashboard/compras/recepciones/nueva',
          secondaryLabel: '+ Nueva',
          icon: <IconTruckDelivery className='h-4 w-4' />,
        },
        {
          id: 'calidad-mp',
          step: 'Paso 4',
          category: 'Calidad y Lotes',
          title: 'Control de Calidad MP',
          description: 'Inspecciones de calidad de materia prima recibida, aprobación y liberación de lotes.',
          badge: 'Calidad',
          href: '/dashboard/compras/calidad/listado',
          secondaryHref: '/dashboard/compras/calidad/nueva',
          secondaryLabel: '+ Nueva',
          icon: <IconShieldCheck className='h-4 w-4' />,
        },
        {
          id: 'lotes-mp',
          step: 'Paso 5A',
          category: 'Calidad y Lotes',
          title: 'Lotes para Proceso (MP)',
          description: 'Lotes de materia prima destinados a transformación, empaque y sellado con control FEFO.',
          badge: 'Lotes MP-*',
          href: '/dashboard/compras/lotes/listado',
          secondaryHref: '/dashboard/compras/lotes/nuevo',
          secondaryLabel: '+ Nuevo',
          icon: <IconKey className='h-4 w-4' />,
        },
        {
          id: 'lotes-directos',
          step: 'Paso 5B',
          category: 'Calidad y Lotes',
          title: 'Lotes Comerciales (Directo a Inventario)',
          description: 'Productos comprados ya procesados que entran directo a bodega comercial para venta.',
          badge: 'Lotes INV-*',
          href: '/dashboard/compras/lotes-directos',
          icon: <IconBox className='h-4 w-4' />,
        },
        {
          id: 'reportes-compras',
          step: 'Análisis',
          category: 'Análisis',
          title: 'Reportes de Compras',
          description: 'Indicadores de abastecimiento, compras por proveedor y exportaciones corporativas.',
          badge: 'Analítica',
          href: '/dashboard/compras/reportes',
          icon: <IconChartBar className='h-4 w-4' />,
        },
      ]}
      supportTitle='Seguimiento de Inventario de Materia Prima'
      supportLinks={[
        { title: 'Stock Actual', href: '/dashboard/inventario/stock', icon: <IconBox className='h-3.5 w-3.5' /> },
        { title: 'Kardex Movimientos', href: '/dashboard/inventario/historial', icon: <IconHistory className='h-3.5 w-3.5' /> },
        { title: 'Despachos y Traslados', href: '/dashboard/inventario/movimientos/listado', icon: <IconTruckDelivery className='h-3.5 w-3.5' /> },
      ]}
    />
  );
}
