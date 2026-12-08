'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { fetchClient } from '@/lib/api/fetch-client';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import {
  IconArrowRight,
  IconBuildingFactory,
  IconChartBar,
  IconClipboardList,
  IconFileInvoice,
  IconHistory,
  IconPackage,
  IconRefresh,
  IconShieldCheck,
  IconShoppingCart,
  IconTruckDelivery,
} from '@tabler/icons-react';

interface ReportCardConfig {
  title: string;
  description: string;
  href: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  badgeText?: string;
}

const REPORT_CARDS: ReportCardConfig[] = [
  {
    title: 'Reportes de Compras y Proveedores',
    description: 'Análisis de órdenes de compra, recepciones por proveedor, montos acumulados e indicadores de calidad MP.',
    href: '/dashboard/compras/reportes',
    category: 'Compras',
    icon: IconShoppingCart,
    accent: 'text-emerald-600',
    badgeText: 'Proceso 1',
  },
  {
    title: 'Stock Actual en Tiempo Real',
    description: 'Consulta existencias actualizadas de materia prima y producto terminado por almacén y lote.',
    href: '/dashboard/inventario/stock',
    category: 'Inventario',
    icon: IconPackage,
    accent: 'text-blue-600',
    badgeText: 'Tiempo real',
  },
  {
    title: 'Historial de Movimientos de Inventario',
    description: 'Trazabilidad completa de entradas, salidas, traslados y despachos (Stock Entry).',
    href: '/dashboard/inventario/historial',
    category: 'Inventario',
    icon: IconHistory,
    accent: 'text-indigo-600',
    badgeText: 'Proceso 3',
  },
  {
    title: 'Control de Calidad Materia Prima',
    description: 'Resumen de inspecciones de humedad, aflatoxinas, aprobaciones y rechazos por lote recibido.',
    href: '/dashboard/compras/calidad/listado',
    category: 'Calidad',
    icon: IconShieldCheck,
    accent: 'text-green-700',
    badgeText: 'Inocuidad',
  },
  {
    title: 'Órdenes de Fabricación y Planta',
    description: 'Seguimiento de producción, consumo de materiales, estaciones de trabajo y lotes terminados.',
    href: '/dashboard/produccion/ordenes/listado',
    category: 'Producción',
    icon: IconBuildingFactory,
    accent: 'text-amber-600',
    badgeText: 'Proceso 2',
  },
  {
    title: 'Listado de Ventas y Facturación',
    description: 'Consulta consolidada de ventas POS, facturas emitidas y desempeño comercial.',
    href: '/dashboard/ventas/listado',
    category: 'Comercial',
    icon: IconFileInvoice,
    accent: 'text-purple-600',
    badgeText: 'Comercial',
  },
];

export default function CentroReportesPage() {
  const { activeRole, canAccessPath } = useDynamicMenu();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    purchaseOrders: 0,
    purchaseReceipts: 0,
    qualityInspections: 0,
    suppliers: 0,
  });

  const loadMetrics = async () => {
    setLoading(true);
    try {
      const [poRes, prRes, qiRes, supRes] = await Promise.allSettled([
        fetchClient<any>('/api/resource/purchase-order?limit_page_length=200'),
        fetchClient<any>('/api/resource/purchase-receipt?limit_page_length=200'),
        fetchClient<any>('/api/resource/quality-inspection?limit_page_length=200'),
        fetchClient<any>('/api/resource/supplier?limit_page_length=200'),
      ]);

      const countOf = (r: PromiseSettledResult<any>) => {
        if (r.status !== 'fulfilled') return 0;
        const val = r.value;
        if (typeof val?.total === 'number') return val.total;
        const d = val?.data;
        if (Array.isArray(d)) return d.length;
        if (Array.isArray(d?.data)) return d.data.length;
        return 0;
      };

      setMetrics({
        purchaseOrders: countOf(poRes),
        purchaseReceipts: countOf(prRes),
        qualityInspections: countOf(qiRes),
        suppliers: countOf(supRes),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, []);

  const visibleReports = REPORT_CARDS.filter((card) => canAccessPath(card.href));

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Centro de Reportes y Analítica'
      pageDescription='Panel centralizado de indicadores operativos y reportes por módulo (filtrado según tu rol activo)'
      pageHeaderAction={
        <div className='flex items-center gap-2'>
          {activeRole && (
            <Badge
              variant='outline'
              className='border-emerald-500/40 bg-emerald-500/10 text-emerald-700'
            >
              Rol: {activeRole.name}
            </Badge>
          )}
          <Button variant='outline' size='sm' onClick={loadMetrics} disabled={loading}>
            <IconRefresh className='mr-2 h-4 w-4' />
            Actualizar
          </Button>
        </div>
      }
    >
      <div className='space-y-6'>
        {/* Indicadores rápidos */}
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium text-muted-foreground'>
                Proveedores Registrados
              </CardTitle>
              <IconShoppingCart className='h-4 w-4 text-emerald-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{loading ? '...' : metrics.suppliers}</div>
              <p className='text-xs text-muted-foreground'>Directorio activo en ERPNext</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium text-muted-foreground'>
                Órdenes de Compra
              </CardTitle>
              <IconClipboardList className='h-4 w-4 text-blue-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{loading ? '...' : metrics.purchaseOrders}</div>
              <p className='text-xs text-muted-foreground'>Registros sincronizados</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium text-muted-foreground'>
                Recepciones de Mercancía
              </CardTitle>
              <IconTruckDelivery className='h-4 w-4 text-amber-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{loading ? '...' : metrics.purchaseReceipts}</div>
              <p className='text-xs text-muted-foreground'>Ingresos físicos a bodega</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium text-muted-foreground'>
                Inspecciones de Calidad
              </CardTitle>
              <IconChartBar className='h-4 w-4 text-green-700' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{loading ? '...' : metrics.qualityInspections}</div>
              <p className='text-xs text-muted-foreground'>Controles registrados</p>
            </CardContent>
          </Card>
        </div>

        {/* Catálogo de Reportes habilitados por RBAC */}
        <div className='space-y-3'>
          <h2 className='text-base font-semibold'>Reportes y Consultas Disponibles</h2>
          {visibleReports.length === 0 ? (
            <Card>
              <CardContent className='py-8 text-center text-sm text-muted-foreground'>
                Tu rol actual no tiene módulos de reporte habilitados. Solicita acceso a un Administrador si necesitas consultar reportes adicionales.
              </CardContent>
            </Card>
          ) : (
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'>
              {visibleReports.map((report) => {
                const Icon = report.icon;
                return (
                  <Card key={report.href} className='flex flex-col justify-between transition hover:shadow-md'>
                    <CardHeader className='space-y-2'>
                      <div className='flex items-center justify-between'>
                        <div className='flex items-center gap-2'>
                          <Icon className={`h-5 w-5 ${report.accent}`} />
                          <span className='text-xs font-medium text-muted-foreground'>
                            {report.category}
                          </span>
                        </div>
                        {report.badgeText && (
                          <Badge variant='secondary' className='text-[11px]'>
                            {report.badgeText}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className='text-base'>{report.title}</CardTitle>
                      <CardDescription className='text-xs leading-relaxed'>
                        {report.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className='pt-0'>
                      <Link href={report.href}>
                        <Button variant='outline' size='sm' className='w-full justify-between'>
                          <span>Abrir reporte</span>
                          <IconArrowRight className='h-4 w-4' />
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
