'use client';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { useBreadcrumbs } from '@/hooks/use-breadcrumbs';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { IconCheck, IconChevronDown, IconRefresh, IconSlash } from '@tabler/icons-react';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useMemo } from 'react';

interface SiblingView {
  label: string;
  href: string;
}

const SECTION_SIBLINGS: Record<string, SiblingView[]> = {
  '/dashboard/compras/proveedores': [
    { label: 'Resumen de Compras', href: '/dashboard/compras' },
    { label: 'Proveedores', href: '/dashboard/compras/proveedores' },
    { label: 'Órdenes de Compra', href: '/dashboard/compras/ordenes/listado' },
    { label: 'Reportes de Compras', href: '/dashboard/compras/reportes' }
  ],
  '/dashboard/compras/reportes': [
    { label: 'Resumen de Compras', href: '/dashboard/compras' },
    { label: 'Proveedores', href: '/dashboard/compras/proveedores' },
    { label: 'Órdenes de Compra', href: '/dashboard/compras/ordenes/listado' },
    { label: 'Reportes de Compras', href: '/dashboard/compras/reportes' }
  ],
  '/dashboard/compras/ordenes': [
    { label: 'Listado de Órdenes', href: '/dashboard/compras/ordenes/listado' },
    { label: 'Nueva Orden', href: '/dashboard/compras/ordenes/nueva' }
  ],
  '/dashboard/compras/recepciones': [
    { label: 'Listado de Recepciones', href: '/dashboard/compras/recepciones/listado' },
    { label: 'Nueva Recepción', href: '/dashboard/compras/recepciones/nueva' }
  ],
  '/dashboard/compras/calidad': [
    { label: 'Listado de Inspecciones', href: '/dashboard/compras/calidad/listado' },
    { label: 'Nueva Inspección', href: '/dashboard/compras/calidad/nueva' }
  ],
  '/dashboard/compras/lotes': [
    { label: 'Listado de Lotes', href: '/dashboard/compras/lotes/listado' },
    { label: 'Nuevo Lote', href: '/dashboard/compras/lotes/nuevo' }
  ],
  '/dashboard/produccion/recetas': [
    { label: 'Listado de Recetas', href: '/dashboard/produccion/recetas/listado' },
    { label: 'Nueva Receta', href: '/dashboard/produccion/recetas/nueva' }
  ],
  '/dashboard/produccion/ordenes': [
    { label: 'Listado de Órdenes', href: '/dashboard/produccion/ordenes/listado' },
    { label: 'Nueva Orden', href: '/dashboard/produccion/ordenes/nueva' }
  ],
  '/dashboard/produccion/salidas': [
    { label: 'Listado de Salidas', href: '/dashboard/produccion/salidas/listado' },
    { label: 'Nueva Salida', href: '/dashboard/produccion/salidas/nueva' }
  ],
  '/dashboard/produccion/calidad': [
    { label: 'Listado de Controles', href: '/dashboard/produccion/calidad/listado' },
    { label: 'Nuevo Control', href: '/dashboard/produccion/calidad/nuevo' }
  ],
  '/dashboard/produccion/estaciones': [
    { label: 'Listado de Estaciones', href: '/dashboard/produccion/estaciones/listado' },
    { label: 'Nueva Estación', href: '/dashboard/produccion/estaciones/nueva' }
  ],
  '/dashboard/produccion/tarjetas': [
    { label: 'Listado de Tarjetas', href: '/dashboard/produccion/tarjetas/listado' },
    { label: 'Nueva Tarjeta', href: '/dashboard/produccion/tarjetas/nueva' }
  ],
  '/dashboard/produccion/fabricacion': [
    { label: 'Listado de Fabricaciones', href: '/dashboard/produccion/fabricacion/listado' },
    { label: 'Nueva Fabricación', href: '/dashboard/produccion/fabricacion/nueva' }
  ],
  '/dashboard/produccion/lotes-pt': [
    { label: 'Listado de Lotes PT', href: '/dashboard/produccion/lotes-pt/listado' },
    { label: 'Nuevo Lote PT', href: '/dashboard/produccion/lotes-pt/nuevo' }
  ],
  '/dashboard/inventario/movimientos': [
    { label: 'Listado de Movimientos', href: '/dashboard/inventario/movimientos/listado' },
    { label: 'Nuevo Movimiento', href: '/dashboard/inventario/movimientos/nuevo' }
  ],
  '/dashboard/inventario/lotes-pt': [
    { label: 'Listado de Lotes PT', href: '/dashboard/inventario/lotes-pt/listado' },
    { label: 'Nuevo Lote PT', href: '/dashboard/inventario/lotes-pt/nuevo' }
  ],
  '/dashboard/ventas': [
    { label: 'Punto de Venta (POS)', href: '/dashboard/ventas/pos' },
    { label: 'Listado de Ventas', href: '/dashboard/ventas/listado' }
  ]
};

export function Breadcrumbs() {
  const items = useBreadcrumbs();
  const pathname = usePathname();
  const router = useRouter();
  const { canAccessPath } = useDynamicMenu();

  const siblingOptions = useMemo(() => {
    if (!pathname) return [];
    const cleanPath = pathname.split('?')[0].replace(/\/+$/, '');
    // Buscar la sección más específica cuyo prefijo coincida con la ruta actual
    const matchedSection = Object.keys(SECTION_SIBLINGS)
      .sort((a, b) => b.length - a.length)
      .find((section) => cleanPath === section || cleanPath.startsWith(`${section}/`));

    if (!matchedSection) return [];
    return SECTION_SIBLINGS[matchedSection].filter((opt) => canAccessPath(opt.href));
  }, [pathname, canAccessPath]);

  if (items.length === 0) return null;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <Fragment key={`${item.link}-${item.title}`}>
              {!isLast && (
                <BreadcrumbItem className='hidden md:block'>
                  <BreadcrumbLink href={item.link}>{item.title}</BreadcrumbLink>
                </BreadcrumbItem>
              )}
              {!isLast && (
                <BreadcrumbSeparator className='hidden md:block'>
                  <IconSlash />
                </BreadcrumbSeparator>
              )}
              {isLast && (
                <BreadcrumbItem>
                  {siblingOptions.length > 0 ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type='button'
                          className='inline-flex max-w-[170px] cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-sm font-medium text-foreground transition hover:bg-muted sm:max-w-[280px] md:max-w-none'
                          title='Cambiar vista dentro de esta sección'
                        >
                          <span className='truncate'>{item.title}</span>
                          <IconChevronDown className='h-3.5 w-3.5 shrink-0 text-muted-foreground' />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='start' className='w-56'>
                        <DropdownMenuLabel className='text-xs text-muted-foreground'>
                          Ir a vista de esta sección
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {siblingOptions.map((opt) => {
                          const isCurrent = pathname?.startsWith(opt.href);
                          return (
                            <DropdownMenuItem
                              key={opt.href}
                              onClick={() => router.push(opt.href)}
                              className='flex cursor-pointer items-center justify-between'
                            >
                              <span>{opt.label}</span>
                              {isCurrent && <IconCheck className='h-4 w-4 text-emerald-600' />}
                            </DropdownMenuItem>
                          );
                        })}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => router.refresh()}
                          className='cursor-pointer text-xs text-muted-foreground'
                        >
                          <IconRefresh className='mr-2 h-3.5 w-3.5' />
                          Recargar vista actual
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <BreadcrumbPage>{item.title}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              )}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
