'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

type BreadcrumbItem = {
  title: string;
  link: string;
};

// Etiquetas en español con tildes correctas para segmentos de ruta del ERP
const segmentLabels: Record<string, string> = {
  dashboard: 'Dashboard',
  overview: 'Resumen',
  compras: 'Compras',
  proveedores: 'Proveedores',
  ordenes: 'Órdenes',
  recepciones: 'Recepciones',
  calidad: 'Calidad',
  lotes: 'Lotes MP',
  'lotes-pt': 'Lotes PT',
  produccion: 'Producción',
  recetas: 'Recetas (BOM)',
  estaciones: 'Estaciones',
  salidas: 'Salidas MP',
  tarjetas: 'Tarjetas de Trabajo',
  fabricacion: 'Fabricación',
  inventario: 'Inventario',
  stock: 'Stock',
  movimientos: 'Movimientos',
  historial: 'Historial (SLE)',
  productos: 'Productos',
  ventas: 'Ventas',
  pos: 'Punto de Venta (POS)',
  facturacion: 'Facturación',
  reportes: 'Reportes',
  'user-admin': 'Usuarios',
  'menu-management': 'Roles y Menú',
  auditoria: 'Auditoría',
  profile: 'Perfil',
  notifications: 'Notificaciones',
  listado: 'Listado',
  nuevo: 'Nuevo',
  nueva: 'Nueva',
  detalle: 'Detalle',
  actualizar: 'Actualizar'
};

const routeMapping: Record<string, BreadcrumbItem[]> = {
  '/dashboard': [{ title: 'Dashboard', link: '/dashboard' }],
  '/dashboard/overview': [
    { title: 'Dashboard', link: '/dashboard/overview' },
    { title: 'Resumen', link: '/dashboard/overview' }
  ]
};

function formatSegment(segment: string): string {
  const key = segment.toLowerCase();
  if (segmentLabels[key]) return segmentLabels[key];
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    decoded = segment;
  }
  return decoded.charAt(0).toUpperCase() + decoded.slice(1);
}

export function useBreadcrumbs() {
  const pathname = usePathname();

  const breadcrumbs = useMemo(() => {
    if (routeMapping[pathname]) {
      return routeMapping[pathname];
    }

    const segments = pathname.split('/').filter(Boolean);
    return segments.map((segment, index) => {
      const path = `/${segments.slice(0, index + 1).join('/')}`;
      return {
        title: formatSegment(segment),
        link: path
      };
    });
  }, [pathname]);

  return breadcrumbs;
}
