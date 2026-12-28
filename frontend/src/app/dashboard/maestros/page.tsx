'use client';

import React from 'react';
import Link from 'next/link';
import ModuleHubList from '@/components/layout/ModuleHubList';
import { Button } from '@/components/ui/button';
import {
  IconBuildingStore,
  IconBuildingWarehouse,
  IconDatabase,
  IconMapPin,
  IconPackage,
  IconPlus,
  IconSettings,
  IconShield,
  IconUsers,
} from '@tabler/icons-react';

export default function MaestrosHubPage() {
  return (
    <ModuleHubList
      title='Maestros y Catálogos (CRUD)'
      subtitle='Administración centralizada de productos, clientes, proveedores, bodegas, estaciones, rutas y puntos de venta.'
      headerIcon={<IconDatabase className='h-4 w-4' />}
      headerActions={
        <>
          <Link href='/dashboard/maestros/clientes'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconUsers className='h-4 w-4' /> Clientes
            </Button>
          </Link>
          <Link href='/dashboard/maestros/bodegas'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconBuildingWarehouse className='h-4 w-4' /> Bodegas
            </Button>
          </Link>
          <Link href='/dashboard/inventario/productos'>
            <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'>
              <IconPlus className='h-4 w-4' /> Catálogo de Productos
            </Button>
          </Link>
        </>
      }
      categories={['Productos y Bodegas', 'Terceros', 'Operación y Logística']}
      items={[
        {
          id: 'catalogo-productos',
          step: 'M-01',
          category: 'Productos y Bodegas',
          title: 'Catálogo de Productos',
          description: 'CRUD maestro de productos, códigos SKU, categorías, precios, unidades de medida e ingreso inicial.',
          badge: 'CRUD Productos',
          href: '/dashboard/inventario/productos',
          icon: <IconPackage className='h-4 w-4' />,
        },
        {
          id: 'bodegas-almacenes',
          step: 'M-02',
          category: 'Productos y Bodegas',
          title: 'Bodegas y Almacenes',
          description: 'CRUD maestro de bodegas de materia prima, producto terminado, sucursales y almacenes activos.',
          badge: 'CRUD Bodegas',
          href: '/dashboard/maestros/bodegas',
          icon: <IconBuildingWarehouse className='h-4 w-4' />,
        },
        {
          id: 'clientes',
          step: 'M-03',
          category: 'Terceros',
          title: 'Directorio de Clientes',
          description: 'CRUD maestro de clientes mayoristas y mostrador: NIT/CC, teléfono, correo y estado comercial.',
          badge: 'CRUD Clientes',
          href: '/dashboard/maestros/clientes',
          icon: <IconUsers className='h-4 w-4' />,
        },
        {
          id: 'proveedores',
          step: 'M-04',
          category: 'Terceros',
          title: 'Directorio de Proveedores',
          description: 'CRUD maestro de proveedores de materia prima e insumos, NIT y correo para órdenes automáticas.',
          badge: 'CRUD Proveedores',
          href: '/dashboard/compras/proveedores',
          icon: <IconBuildingStore className='h-4 w-4' />,
        },
        {
          id: 'estaciones-trabajo',
          step: 'M-05',
          category: 'Operación y Logística',
          title: 'Máquinas y Estaciones de Trabajo',
          description: 'CRUD de estaciones de planta (hornos, tostadoras, mezcladoras y empacadoras).',
          badge: 'Planta',
          href: '/dashboard/produccion/estaciones/listado',
          icon: <IconSettings className='h-4 w-4' />,
        },
        {
          id: 'rutas-entrega',
          step: 'M-06',
          category: 'Operación y Logística',
          title: 'Rutas de Entrega (Ruta 1, 2 y 3)',
          description: 'Configuración maestra de las 3 rutas, placas de vehículos, conductores y horarios base.',
          badge: 'Logística',
          href: '/dashboard/inventario/rutas',
          icon: <IconMapPin className='h-4 w-4' />,
        },
        {
          id: 'modulos-pins',
          step: 'M-07',
          category: 'Operación y Logística',
          title: 'Módulos y PINs de Puntos de Venta',
          description: 'Maestro de módulos B2B autorizados y sus códigos PIN para el portal de pedidos.',
          badge: 'Puntos B2B',
          href: '/dashboard/inventario/modulos',
          icon: <IconShield className='h-4 w-4' />,
        },
      ]}
    />
  );
}
