'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import deliveryRoutesService, {
  DeliveryRoute,
  DispatchAssignment,
} from '@/features/inventario/services/delivery-routes.service';
import {
  IconCar,
  IconClock,
  IconEdit,
  IconEye,
  IconMapPin,
  IconPhone,
  IconPrinter,
  IconRefresh,
  IconTruckDelivery,
  IconUser,
} from '@tabler/icons-react';

export default function RutasEntregaPage() {
  const [routes, setRoutes] = useState<DeliveryRoute[]>([]);
  const [assignments, setAssignments] = useState<DispatchAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [routeFilter, setRouteFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');

  // Modal editar configuración base de una ruta
  const [editingRoute, setEditingRoute] = useState<DeliveryRoute | null>(null);
  const [savingRoute, setSavingRoute] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rList, aList] = await Promise.all([
        deliveryRoutesService.listRoutes(),
        deliveryRoutesService.listAssignments({
          route_code: routeFilter !== 'ALL' ? routeFilter : undefined,
          date: dateFilter || undefined,
        }),
      ]);
      setRoutes(rList);
      setAssignments(aList);
    } catch (err: any) {
      toast.error(err?.message || 'Error cargando rutas de entrega');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeFilter, dateFilter]);

  const handleSaveRoute = async () => {
    if (!editingRoute) return;
    setSavingRoute(true);
    try {
      await deliveryRoutesService.updateRoute(editingRoute.id, editingRoute);
      toast.success(`${editingRoute.name} actualizada correctamente.`);
      setEditingRoute(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo actualizar la ruta.');
    } finally {
      setSavingRoute(false);
    }
  };

  const countByRoute = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of assignments) {
      map[a.route_code] = (map[a.route_code] || 0) + 1;
    }
    return map;
  }, [assignments]);

  return (
    <PageContainer
      scrollable
      pageTitle='Rutas de Entrega y Reparto'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2 print:hidden'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => window.print()}
            className='h-9 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50'
          >
            <IconPrinter className='h-4 w-4' />
            Planilla PDF
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={loadAll}
            disabled={loading}
            className='h-9 gap-1.5 bg-white text-xs'
          >
            <IconRefresh className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
          <Link href='/dashboard/inventario/movimientos/listado'>
            <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'>
              <IconTruckDelivery className='h-4 w-4' />
              Ir a Despachos
            </Button>
          </Link>
        </div>
      }
    >
      <div className='space-y-5'>
        {/* Membrete corporativo solo para impresión PDF */}
        <div className='hidden items-center justify-between border-b-2 border-emerald-800 pb-3 print:flex'>
          <div className='flex items-center gap-3'>
            <img src='/images/logo-real.png' alt="Mani's Castle" className='h-11 w-auto object-contain' />
            <div>
              <p className='text-base font-bold text-emerald-900'>Mani&apos;s Castle S.A.S.</p>
              <p className='text-xs font-semibold uppercase tracking-wide text-slate-600'>
                Planilla Oficial de Rutas de Entrega y Reparto
              </p>
            </div>
          </div>
          <div className='text-right text-xs text-slate-600'>
            <p className='font-semibold text-slate-900'>
              Filtro Ruta: {routeFilter === 'ALL' ? 'Todas las rutas' : routeFilter}
            </p>
            <p>Emitido: {new Date().toLocaleString('es-CO')}</p>
          </div>
        </div>

        {/* Las 3 Rutas de Entrega de la empresa */}
        <div className='grid grid-cols-1 gap-4 lg:grid-cols-3'>
          {routes.map((route, idx) => {
            const accent =
              idx === 0
                ? 'border-emerald-200 bg-emerald-50/40 text-emerald-800'
                : idx === 1
                  ? 'border-blue-200 bg-blue-50/40 text-blue-800'
                  : 'border-amber-200 bg-amber-50/40 text-amber-800';
            return (
              <Card
                key={route.id}
                className='flex flex-col justify-between rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'
              >
                <CardHeader className='pb-3'>
                  <div className='flex items-start justify-between gap-2'>
                    <div className='min-w-0'>
                      <Badge variant='outline' className={`mb-1.5 text-[10px] font-bold ${accent}`}>
                        {route.code}
                      </Badge>
                      <CardTitle className='text-base font-bold text-foreground'>
                        {route.name}
                      </CardTitle>
                    </div>
                    <Button
                      type='button'
                      size='sm'
                      variant='outline'
                      onClick={() => setEditingRoute({ ...route })}
                      className='h-8 shrink-0 gap-1 bg-white px-2.5 text-xs print:hidden'
                    >
                      <IconEdit className='h-3.5 w-3.5' />
                      Configurar
                    </Button>
                  </div>
                  <p className='mt-1 text-xs text-muted-foreground'>
                    {route.zone_description || 'Sin descripción de zona'}
                  </p>
                </CardHeader>

                <CardContent className='space-y-2 border-t border-emerald-950/10 pt-3 text-xs'>
                  <div className='flex items-center justify-between'>
                    <span className='inline-flex items-center gap-1.5 text-muted-foreground'>
                      <IconCar className='h-3.5 w-3.5 text-emerald-700' /> Vehículo / Placa
                    </span>
                    <span className='font-semibold text-foreground'>
                      {route.default_vehicle_plate
                        ? `${route.default_vehicle_plate}${route.default_vehicle_type ? ` · ${route.default_vehicle_type}` : ''}`
                        : 'Sin asignar'}
                    </span>
                  </div>
                  <div className='flex items-center justify-between'>
                    <span className='inline-flex items-center gap-1.5 text-muted-foreground'>
                      <IconUser className='h-3.5 w-3.5 text-emerald-700' /> Conductor base
                    </span>
                    <span className='font-semibold text-foreground'>
                      {route.default_driver_name || 'Sin asignar'}
                    </span>
                  </div>
                  <div className='flex items-center justify-between'>
                    <span className='inline-flex items-center gap-1.5 text-muted-foreground'>
                      <IconPhone className='h-3.5 w-3.5 text-emerald-700' /> Teléfono / Cédula
                    </span>
                    <span className='font-medium text-slate-700'>
                      {route.default_driver_phone || route.default_driver_id
                        ? [route.default_driver_phone, route.default_driver_id].filter(Boolean).join(' · ')
                        : '—'}
                    </span>
                  </div>
                  <div className='flex items-center justify-between'>
                    <span className='inline-flex items-center gap-1.5 text-muted-foreground'>
                      <IconClock className='h-3.5 w-3.5 text-emerald-700' /> Salida habitual
                    </span>
                    <Badge variant='outline' className='font-mono text-[11px]'>
                      {route.default_departure_time || '07:30'}
                    </Badge>
                  </div>
                  <div className='flex items-center justify-between pt-1 border-t border-slate-100'>
                    <span className='text-[11px] text-muted-foreground'>Despachos asignados</span>
                    <span className='text-sm font-bold text-emerald-700'>
                      {countByRoute[route.code] || 0}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Tablero de Despachos Asignados a Rutas */}
        <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='flex flex-col gap-3 border-b border-emerald-950/10 pb-3 sm:flex-row sm:items-center sm:justify-between'>
            <div>
              <CardTitle className='text-base font-bold'>
                Control de Salidas a Reparto ({assignments.length})
              </CardTitle>
              <p className='text-xs text-muted-foreground'>
                Despachos con ruta, vehículo, conductor y hora de salida asignados desde Despachos y Traslados
              </p>
            </div>
            <div className='flex flex-wrap items-center gap-2 print:hidden'>
              <select
                value={routeFilter}
                onChange={(e) => setRouteFilter(e.target.value)}
                className='h-9 rounded-md border border-input bg-white px-2.5 text-xs font-medium'
              >
                <option value='ALL'>Todas las rutas</option>
                {routes.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
              <Input
                type='date'
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className='h-9 w-auto bg-white text-xs'
              />
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => setDateFilter(new Date().toISOString().slice(0, 10))}
                className='h-9 border-emerald-300 bg-emerald-50/70 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
              >
                Hoy
              </Button>
              {(routeFilter !== 'ALL' || dateFilter) && (
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  onClick={() => {
                    setRouteFilter('ALL');
                    setDateFilter('');
                  }}
                  className='h-9 text-xs'
                >
                  Limpiar
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className='p-0'>
            <div className='overflow-x-auto'>
              <Table>
                <TableHeader className='bg-slate-50/80'>
                  <TableRow>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Despacho / Fecha
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Ruta / Destino
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Vehículo / Placa
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Conductor
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Hora Salida
                    </TableHead>
                    <TableHead className='text-right text-[11px] font-semibold uppercase text-slate-500 print:hidden'>
                      Acción
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className='py-10 text-center text-xs text-muted-foreground'>
                        Aún no hay despachos asignados con estos filtros. Abre cualquier despacho en{' '}
                        <Link
                          href='/dashboard/inventario/movimientos/listado'
                          className='font-semibold text-emerald-700 underline'
                        >
                          Despachos y Traslados
                        </Link>{' '}
                        para asignarle su ruta, vehículo, conductor y hora de salida.
                      </TableCell>
                    </TableRow>
                  ) : (
                    assignments.map((a) => (
                      <TableRow key={a.id} className='hover:bg-emerald-50/25'>
                        <TableCell className='whitespace-nowrap'>
                          <div className='font-mono text-xs font-semibold text-foreground'>
                            {a.stock_entry_id}
                          </div>
                          <div className='text-[11px] text-muted-foreground'>{a.dispatch_date}</div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className='border-emerald-300 bg-emerald-50 text-[10px] font-semibold text-emerald-800'
                          >
                            <IconMapPin className='mr-1 h-3 w-3' />
                            {a.route_name || a.route_code}
                          </Badge>
                          {a.destination_module && (
                            <div className='mt-0.5 text-xs font-medium text-slate-700'>
                              {a.destination_module}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className='text-xs'>
                          <div className='font-mono font-semibold text-foreground'>
                            {a.vehicle_plate || '—'}
                          </div>
                          {a.vehicle_type && (
                            <div className='text-[11px] text-muted-foreground'>{a.vehicle_type}</div>
                          )}
                        </TableCell>
                        <TableCell className='text-xs'>
                          <div className='font-semibold text-foreground'>
                            {a.driver_name || '—'}
                          </div>
                          <div className='text-[11px] text-muted-foreground'>
                            {[a.driver_phone, a.driver_id_number ? `CC ${a.driver_id_number}` : '']
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </div>
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          <Badge variant='outline' className='font-mono text-xs font-semibold'>
                            {a.departure_time || '—'}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right print:hidden'>
                          <Link
                            href={`/dashboard/inventario/movimientos/detalle/${encodeURIComponent(a.stock_entry_id)}`}
                          >
                            <Button variant='outline' size='sm' className='h-7 bg-white px-2.5 text-xs'>
                              <IconEye className='mr-1 h-3.5 w-3.5' />
                              Ver Despacho
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Pie de firmas solo para PDF */}
        <div className='mt-8 hidden grid-cols-3 gap-8 pt-6 text-center text-xs text-slate-700 print:grid'>
          <div className='border-t border-slate-400 pt-2'>
            <p className='font-semibold'>Coordinador de Despachos</p>
            <p className='text-[11px] text-slate-500'>Autorización de salida</p>
          </div>
          <div className='border-t border-slate-400 pt-2'>
            <p className='font-semibold'>Conductor Responsable</p>
            <p className='text-[11px] text-slate-500'>Recibido conforme para reparto</p>
          </div>
          <div className='border-t border-slate-400 pt-2'>
            <p className='font-semibold'>Vo. Bo. Administración</p>
            <p className='text-[11px] text-slate-500'>Mani&apos;s Castle S.A.S.</p>
          </div>
        </div>
      </div>

      {/* Modal Configurar Ruta de Entrega */}
      <Dialog open={Boolean(editingRoute)} onOpenChange={(open) => !open && setEditingRoute(null)}>
        <DialogContent className='max-h-[85dvh] overflow-y-auto sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='text-base font-bold'>
              Configurar {editingRoute?.code}
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Estos datos se prellenarán automáticamente cuando asignes esta ruta a un despacho.
            </DialogDescription>
          </DialogHeader>

          {editingRoute && (
            <div className='space-y-3 py-1'>
              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Nombre de la Ruta</Label>
                <Input
                  value={editingRoute.name}
                  onChange={(e) => setEditingRoute({ ...editingRoute, name: e.target.value })}
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Zona / Cobertura</Label>
                <Input
                  value={editingRoute.zone_description}
                  onChange={(e) =>
                    setEditingRoute({ ...editingRoute, zone_description: e.target.value })
                  }
                  placeholder='Ej: Norte, Pasto centro, municipios...'
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Placa del Vehículo</Label>
                  <Input
                    value={editingRoute.default_vehicle_plate}
                    onChange={(e) =>
                      setEditingRoute({
                        ...editingRoute,
                        default_vehicle_plate: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder='Ej: ABC-123'
                    className='h-9 bg-white font-mono text-xs uppercase'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Tipo / Modelo de Vehículo</Label>
                  <Input
                    value={editingRoute.default_vehicle_type}
                    onChange={(e) =>
                      setEditingRoute({ ...editingRoute, default_vehicle_type: e.target.value })
                    }
                    placeholder='Ej: Furgón NHR / Camioneta'
                    className='h-9 bg-white text-xs'
                  />
                </div>
              </div>

              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Nombre del Conductor</Label>
                  <Input
                    value={editingRoute.default_driver_name}
                    onChange={(e) =>
                      setEditingRoute({ ...editingRoute, default_driver_name: e.target.value })
                    }
                    placeholder='Ej: Carlos Gómez'
                    className='h-9 bg-white text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Teléfono del Conductor</Label>
                  <Input
                    value={editingRoute.default_driver_phone}
                    onChange={(e) =>
                      setEditingRoute({ ...editingRoute, default_driver_phone: e.target.value })
                    }
                    placeholder='Ej: 310 555 1234'
                    className='h-9 bg-white text-xs'
                  />
                </div>
              </div>

              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Cédula / Licencia Conductor</Label>
                  <Input
                    value={editingRoute.default_driver_id}
                    onChange={(e) =>
                      setEditingRoute({ ...editingRoute, default_driver_id: e.target.value })
                    }
                    placeholder='Ej: 1085123456'
                    className='h-9 bg-white text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Hora habitual de salida</Label>
                  <Input
                    type='time'
                    value={editingRoute.default_departure_time}
                    onChange={(e) =>
                      setEditingRoute({ ...editingRoute, default_departure_time: e.target.value })
                    }
                    className='h-9 bg-white text-xs'
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className='gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => setEditingRoute(null)}
              disabled={savingRoute}
            >
              Cancelar
            </Button>
            <Button
              type='button'
              size='sm'
              onClick={handleSaveRoute}
              disabled={savingRoute}
              className='bg-emerald-700 text-white hover:bg-emerald-800'
            >
              {savingRoute ? 'Guardando...' : 'Guardar Ruta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
