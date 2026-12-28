'use client';

import React from 'react';
import Link from 'next/link';
import ModuleHubList from '@/components/layout/ModuleHubList';
import { Button } from '@/components/ui/button';
import {
  IconBox,
  IconChartBar,
  IconHistory,
  IconKey,
  IconMapPin,
  IconPackage,
  IconPlus,
  IconShield,
  IconShoppingCart,
  IconTruckDelivery,
} from '@tabler/icons-react';

export default function InventarioHubPage() {
  return (
    <ModuleHubList
      title='Inventario, Alistamiento y Distribución'
      subtitle='Control de stock en tiempo real, lotes FEFO, despachos y las 3 rutas de entrega.'
      headerIcon={<IconBox className='h-4 w-4' />}
      headerActions={
        <>
          <Link href='/dashboard/inventario/productos'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconPackage className='h-4 w-4' /> Productos
            </Button>
          </Link>
          <Link href='/dashboard/inventario/rutas'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconMapPin className='h-4 w-4' /> Rutas (1, 2, 3)
            </Button>
          </Link>
          <Link href='/pedidos' target='_blank' rel='noopener noreferrer'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconShoppingCart className='h-4 w-4' /> Portal Pedidos
            </Button>
          </Link>
          <Link href='/dashboard/inventario/movimientos/nuevo'>
            <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'>
              <IconPlus className='h-4 w-4' /> Nuevo Movimiento
            </Button>
          </Link>
        </>
      }
      workflowStrip={[
        { step: '1.', label: 'Alistado', tone: 'blue' },
        { step: '2.', label: 'Revisado', tone: 'indigo' },
        { step: '3.', label: 'Despachado', tone: 'amber' },
        { step: '4.', label: 'Recibido', tone: 'emerald' },
      ]}
      categories={['Stock y Catálogo', 'Despachos y Rutas', 'Lotes FEFO', 'Accesos B2B']}
      items={[
        {
          id: 'stock-actual',
          step: '01',
          category: 'Stock y Catálogo',
          title: 'Stock Actual (Bodegas)',
          description: 'Existencias en tiempo real por bodega, origen (Ya Procesado vs Proceso MP vs PT), FEFO y bajas.',
          badge: 'Tiempo Real',
          href: '/dashboard/inventario/stock',
          icon: <IconChartBar className='h-4 w-4' />,
        },
        {
          id: 'catalogo-productos',
          step: '02',
          category: 'Stock y Catálogo',
          title: 'Catálogo de Productos',
          description: 'Maestro de productos, categorías, precios, unidades de medida e ingreso inicial de stock.',
          badge: 'Catálogo Maestro',
          href: '/dashboard/inventario/productos',
          icon: <IconPackage className='h-4 w-4' />,
        },
        {
          id: 'kardex-movimientos',
          step: '03',
          category: 'Stock y Catálogo',
          title: 'Kardex / Historial de Movimientos',
          description: 'Trazabilidad detallada de cada entrada, salida, traslado y saldo posterior por lote.',
          badge: 'Trazabilidad',
          href: '/dashboard/inventario/historial',
          icon: <IconHistory className='h-4 w-4' />,
        },
        {
          id: 'despachos-traslados',
          step: '04',
          category: 'Despachos y Rutas',
          title: 'Despachos y Traslados',
          description: 'Control de alistamiento, revisión, canastillas, punto de despacho y tarjeta imprimible.',
          badge: 'Flujo 4 Estados',
          href: '/dashboard/inventario/movimientos/listado',
          secondaryHref: '/dashboard/inventario/movimientos/nuevo',
          secondaryLabel: '+ Nuevo',
          icon: <IconTruckDelivery className='h-4 w-4' />,
        },
        {
          id: 'rutas-entrega',
          step: '05',
          category: 'Despachos y Rutas',
          title: 'Rutas de Entrega (Ruta 1, 2 y 3)',
          description: 'Configuración de las 3 rutas, placas de vehículos, conductores, horarios y planilla diaria.',
          badge: 'Logística',
          href: '/dashboard/inventario/rutas',
          icon: <IconMapPin className='h-4 w-4' />,
        },
        {
          id: 'lotes-fabricados',
          step: '06',
          category: 'Lotes FEFO',
          title: 'Lotes Fabricados (Producto Terminado)',
          description: 'Lotes de producto terminado, vencimientos FEFO, códigos de barras (Code 128) y control de cuarentena.',
          badge: 'FEFO PT',
          href: '/dashboard/inventario/lotes-pt/listado',
          secondaryHref: '/dashboard/inventario/lotes-pt/nuevo',
          secondaryLabel: '+ Nuevo',
          icon: <IconKey className='h-4 w-4' />,
        },
        {
          id: 'lotes-comerciales',
          step: '07',
          category: 'Lotes FEFO',
          title: 'Lotes Comerciales (Directo a Inventario)',
          description: 'Productos comprados ya procesados que ingresan directo para venta sin empaque.',
          badge: 'Ingreso Directo',
          href: '/dashboard/compras/lotes-directos',
          icon: <IconBox className='h-4 w-4' />,
        },
        {
          id: 'portal-pedidos',
          step: '08',
          category: 'Accesos B2B',
          title: 'Portal de Pedidos B2B',
          description: 'Portal de solicitud de pedidos para puntos de venta y módulos con PIN.',
          badge: 'Alistamiento',
          href: '/pedidos',
          icon: <IconShoppingCart className='h-4 w-4' />,
        },
        {
          id: 'modulos-pins',
          step: '09',
          category: 'Accesos B2B',
          title: 'Módulos y PINs',
          description: 'Administración de puntos de venta autorizados y códigos PIN de acceso.',
          badge: 'Accesos',
          href: '/dashboard/inventario/modulos',
          icon: <IconShield className='h-4 w-4' />,
        },
      ]}
    />
  );
}
