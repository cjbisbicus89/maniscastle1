'use client';

import React from 'react';
import Link from 'next/link';
import ModuleHubList from '@/components/layout/ModuleHubList';
import { Button } from '@/components/ui/button';
import {
  IconBox,
  IconBuildingFactory2,
  IconClipboardList,
  IconFileText,
  IconKey,
  IconLayoutKanban,
  IconPlus,
  IconSettings,
  IconShieldCheck,
  IconTruckDelivery,
} from '@tabler/icons-react';

export default function ProduccionHubPage() {
  return (
    <ModuleHubList
      title='Producción y Transformación'
      subtitle='Órdenes de fabricación, plantillas de recetas con hijos de procesos, estaciones de trabajo y control de calidad.'
      headerIcon={<IconBuildingFactory2 className='h-4 w-4' />}
      headerActions={
        <>
          <Link href='/dashboard/produccion/recetas/nueva'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
              <IconFileText className='h-4 w-4' /> Nueva Receta (BOM)
            </Button>
          </Link>
          <Link href='/dashboard/produccion/ordenes/nueva'>
            <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'>
              <IconPlus className='h-4 w-4' /> Nueva Orden de Fabricación
            </Button>
          </Link>
        </>
      }
      categories={['Órdenes y Recetas', 'Planta y Estaciones', 'Calidad y Lotes']}
      items={[
        {
          id: 'ordenes-produccion',
          step: 'Paso 1',
          category: 'Órdenes y Recetas',
          title: 'Órdenes de Producción',
          description: 'Planeación y liberación de lotes de producción con flujo guiado de salida MP, estación y fabricación.',
          badge: 'Planeación',
          href: '/dashboard/produccion/ordenes/listado',
          secondaryHref: '/dashboard/produccion/ordenes/nueva',
          secondaryLabel: '+ Nueva Orden',
          icon: <IconClipboardList className='h-4 w-4' />,
        },
        {
          id: 'recetas-bom',
          step: 'Paso 2',
          category: 'Órdenes y Recetas',
          title: 'Fórmulas y Recetas (BOM)',
          description: 'Plantillas de recetas, ingredientes, cantidades base, merma e hijos de procesos por estación.',
          badge: 'Recetas',
          href: '/dashboard/produccion/recetas/listado',
          secondaryHref: '/dashboard/produccion/recetas/nueva',
          secondaryLabel: '+ Nueva Receta',
          icon: <IconFileText className='h-4 w-4' />,
        },
        {
          id: 'salidas-mp',
          step: 'Paso 3',
          category: 'Planta y Estaciones',
          title: 'Consumo de Insumos (Salidas MP)',
          description: 'Despacho de materia prima desde bodega hacia planta descontando lotes en vivo.',
          badge: 'Consumo MP',
          href: '/dashboard/produccion/salidas/listado',
          secondaryHref: '/dashboard/produccion/salidas/nueva',
          secondaryLabel: '+ Nueva Salida',
          icon: <IconTruckDelivery className='h-4 w-4' />,
        },
        {
          id: 'estaciones',
          step: 'Paso 4',
          category: 'Planta y Estaciones',
          title: 'Máquinas y Estaciones de Trabajo',
          description: 'Configuración de hornos, tostadoras, mezcladoras y máquinas empacadoras.',
          badge: 'Estaciones',
          href: '/dashboard/produccion/estaciones/listado',
          icon: <IconSettings className='h-4 w-4' />,
        },
        {
          id: 'tarjetas-trabajo',
          step: 'Paso 5',
          category: 'Planta y Estaciones',
          title: 'Control de Operación (Estación de Trabajo)',
          description: 'Tarjetas de trabajo con control de cantidad producida, merma y validación al terminar.',
          badge: 'Validación',
          href: '/dashboard/produccion/tarjetas/listado',
          secondaryHref: '/dashboard/produccion/tarjetas/nueva',
          secondaryLabel: '+ Nueva',
          icon: <IconLayoutKanban className='h-4 w-4' />,
        },
        {
          id: 'fabricacion-merma',
          step: 'Paso 6',
          category: 'Planta y Estaciones',
          title: 'Registro de Producción y Merma',
          description: 'Cierre de fabricación e ingreso automático del producto terminado a bodega PT.',
          badge: 'Cierre Planta',
          href: '/dashboard/produccion/fabricacion/listado',
          secondaryHref: '/dashboard/produccion/fabricacion/nueva',
          secondaryLabel: '+ Registrar',
          icon: <IconBuildingFactory2 className='h-4 w-4' />,
        },
        {
          id: 'calidad-pt',
          step: 'Paso 7',
          category: 'Calidad y Lotes',
          title: 'Control de Calidad (Producto Terminado)',
          description: 'Inspección final de producto terminado, sellos, peso y aprobación de lote en el módulo unificado.',
          badge: 'Calidad PT',
          href: '/dashboard/calidad?tab=pt',
          secondaryHref: '/dashboard/calidad/nueva?tipo=pt',
          secondaryLabel: '+ Nueva',
          icon: <IconShieldCheck className='h-4 w-4' />,
        },
        {
          id: 'lotes-pt',
          step: 'Paso 8',
          category: 'Calidad y Lotes',
          title: 'Lotes Fabricados (Producto Terminado)',
          description: 'Trazabilidad de lotes terminados, vencimientos FEFO y disponibilidad para despacho.',
          badge: 'FEFO PT',
          href: '/dashboard/produccion/lotes-pt/listado',
          icon: <IconKey className='h-4 w-4' />,
        },
      ]}
      supportTitle='Soporte de Materia Prima e Inventario'
      supportLinks={[
        { title: 'Stock Actual (Tiempo Real)', href: '/dashboard/inventario/stock', icon: <IconBox className='h-3.5 w-3.5' /> },
        { title: 'Lotes de Materia Prima (FEFO)', href: '/dashboard/compras/lotes/listado', icon: <IconKey className='h-3.5 w-3.5' /> },
      ]}
    />
  );
}
