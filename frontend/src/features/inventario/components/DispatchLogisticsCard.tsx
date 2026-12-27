'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import deliveryRoutesService, {
  DeliveryRoute,
  DispatchAssignment,
} from '@/features/inventario/services/delivery-routes.service';
import {
  IconCar,
  IconCheck,
  IconClock,
  IconEdit,
  IconMapPin,
  IconTruckDelivery,
  IconUser,
} from '@tabler/icons-react';

interface DispatchLogisticsCardProps {
  stockEntryId: string;
  dispatchDate?: string;
  destinationModule?: string;
}

export function DispatchLogisticsCard({
  stockEntryId,
  dispatchDate,
  destinationModule,
}: DispatchLogisticsCardProps) {
  const [routes, setRoutes] = useState<DeliveryRoute[]>([]);
  const [assignment, setAssignment] = useState<DispatchAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const todayIso = () => new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    route_code: 'RUTA-1',
    vehicle_plate: '',
    vehicle_type: '',
    driver_name: '',
    driver_phone: '',
    driver_id_number: '',
    dispatch_date: dispatchDate || todayIso(),
    departure_time: '',
    notes: '',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const [rList, existing] = await Promise.all([
          deliveryRoutesService.listRoutes(),
          deliveryRoutesService.getAssignment(stockEntryId),
        ]);
        if (!active) return;
        setRoutes(rList);
        setAssignment(existing);

        if (existing) {
          setForm({
            route_code: existing.route_code || 'RUTA-1',
            vehicle_plate: existing.vehicle_plate || '',
            vehicle_type: existing.vehicle_type || '',
            driver_name: existing.driver_name || '',
            driver_phone: existing.driver_phone || '',
            driver_id_number: existing.driver_id_number || '',
            dispatch_date: existing.dispatch_date || dispatchDate || todayIso(),
            departure_time: existing.departure_time || '',
            notes: existing.notes || '',
          });
        } else if (rList.length > 0) {
          const first = rList[0];
          setForm({
            route_code: first.code,
            vehicle_plate: first.default_vehicle_plate || '',
            vehicle_type: first.default_vehicle_type || '',
            driver_name: first.default_driver_name || '',
            driver_phone: first.default_driver_phone || '',
            driver_id_number: first.default_driver_id || '',
            dispatch_date: dispatchDate || todayIso(),
            departure_time: first.default_departure_time || '',
            notes: '',
          });
        }
      } catch {
        // Silencioso para no bloquear la vista principal del movimiento
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [stockEntryId]);

  const handleSelectRoute = (code: string) => {
    const matched = routes.find((r) => r.code === code);
    setForm((prev) => ({
      ...prev,
      route_code: code,
      vehicle_plate: matched?.default_vehicle_plate || prev.vehicle_plate,
      vehicle_type: matched?.default_vehicle_type || prev.vehicle_type,
      driver_name: matched?.default_driver_name || prev.driver_name,
      driver_phone: matched?.default_driver_phone || prev.driver_phone,
      driver_id_number: matched?.default_driver_id || prev.driver_id_number,
      departure_time: matched?.default_departure_time || prev.departure_time,
    }));
  };

  const handleSetCurrentTime = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setForm((prev) => ({ ...prev, departure_time: `${hh}:${mm}` }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const matched = routes.find((r) => r.code === form.route_code);
      const saved = await deliveryRoutesService.upsertAssignment(stockEntryId, {
        ...form,
        route_name: matched?.name || form.route_code,
        dispatch_date: form.dispatch_date || dispatchDate || todayIso(),
        destination_module: destinationModule || '',
      });
      setAssignment(saved);
      setEditing(false);
      toast.success(`Ruta de entrega (${saved.route_name}) guardada para ${stockEntryId}.`);
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo guardar la ruta de entrega.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 pb-3'>
        <div className='flex items-center gap-2'>
          <span className='flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconTruckDelivery className='h-4 w-4' />
          </span>
          <div>
            <CardTitle className='text-xs font-bold uppercase tracking-wide text-foreground'>
              Ruta de Entrega, Vehículo y Conductor
            </CardTitle>
          </div>
        </div>
        <div className='flex items-center gap-2 print:hidden'>
          <Link
            href='/dashboard/inventario/rutas'
            className='text-xs font-semibold text-emerald-700 hover:underline'
          >
            Ver Rutas
          </Link>
          {!editing && (
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => setEditing(true)}
              className='h-8 gap-1 bg-white px-2.5 text-xs font-semibold text-emerald-800'
            >
              <IconEdit className='h-3.5 w-3.5' />
              {assignment ? 'Editar Reparto' : 'Asignar Ruta y Vehículo'}
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className='pt-4'>
        {loading ? (
          <div className='py-4 text-center text-xs text-muted-foreground'>
            Cargando logística de entrega...
          </div>
        ) : !editing ? (
          assignment ? (
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
              <div className='rounded-lg border border-emerald-200/70 bg-emerald-50/40 p-3'>
                <p className='flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-800'>
                  <IconMapPin className='h-3 w-3' /> Ruta Asignada
                </p>
                <p className='mt-1 text-sm font-bold text-emerald-950'>
                  {assignment.route_name || assignment.route_code}
                </p>
                <Badge variant='outline' className='mt-1 border-emerald-300 bg-white text-[10px]'>
                  {assignment.route_code}
                </Badge>
              </div>

              <div className='rounded-lg border border-slate-200 bg-slate-50/50 p-3'>
                <p className='flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500'>
                  <IconCar className='h-3 w-3' /> Vehículo / Placa
                </p>
                <p className='mt-1 font-mono text-sm font-bold text-foreground'>
                  {assignment.vehicle_plate || 'Sin placa'}
                </p>
                <p className='text-xs text-muted-foreground'>
                  {assignment.vehicle_type || 'Tipo no especificado'}
                </p>
              </div>

              <div className='rounded-lg border border-slate-200 bg-slate-50/50 p-3'>
                <p className='flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500'>
                  <IconUser className='h-3 w-3' /> Conductor
                </p>
                <p className='mt-1 text-sm font-bold text-foreground'>
                  {assignment.driver_name || 'Sin asignar'}
                </p>
                <p className='text-xs text-muted-foreground'>
                  {[
                    assignment.driver_phone,
                    assignment.driver_id_number ? `CC ${assignment.driver_id_number}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Sin datos de contacto'}
                </p>
              </div>

              <div className='rounded-lg border border-slate-200 bg-slate-50/50 p-3'>
                <p className='flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500'>
                  <IconClock className='h-3 w-3' /> Fecha y Hora de Salida
                </p>
                <p className='mt-1 font-mono text-sm font-bold text-emerald-800'>
                  {assignment.dispatch_date || todayIso()} · {assignment.departure_time || 'Por definir'}
                </p>
                {assignment.notes && (
                  <p className='mt-0.5 truncate text-[11px] text-muted-foreground' title={assignment.notes}>
                    {assignment.notes}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className='flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-emerald-300 bg-emerald-50/30 p-3.5 sm:flex-row sm:items-center'>
              <div className='text-xs text-slate-700'>
                <p className='font-semibold text-foreground'>
                  Este despacho aún no tiene ruta de entrega asignada.
                </p>
                <p className='text-muted-foreground'>
                  Asigna una de las 3 rutas de la empresa, placa del vehículo, conductor y hora de salida.
                </p>
              </div>
              <Button
                type='button'
                size='sm'
                onClick={() => setEditing(true)}
                className='h-8 shrink-0 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800 print:hidden'
              >
                <IconTruckDelivery className='h-3.5 w-3.5' />
                Asignar Ruta
              </Button>
            </div>
          )
        ) : (
          <div className='space-y-3'>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
              <div className='space-y-1 sm:col-span-2'>
                <Label className='text-xs font-semibold'>Ruta de Entrega (3 rutas)</Label>
                <select
                  value={form.route_code}
                  onChange={(e) => handleSelectRoute(e.target.value)}
                  className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs font-medium'
                >
                  {routes.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Placa del Vehículo</Label>
                <Input
                  value={form.vehicle_plate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, vehicle_plate: e.target.value.toUpperCase() }))
                  }
                  placeholder='Ej: ABC-123'
                  className='h-9 bg-white font-mono text-xs uppercase'
                />
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Tipo de Vehículo</Label>
                <Input
                  value={form.vehicle_type}
                  onChange={(e) => setForm((p) => ({ ...p, vehicle_type: e.target.value }))}
                  placeholder='Furgón / Camioneta'
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Nombre del Conductor</Label>
                <Input
                  value={form.driver_name}
                  onChange={(e) => setForm((p) => ({ ...p, driver_name: e.target.value }))}
                  placeholder='Nombre completo'
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Teléfono Conductor</Label>
                <Input
                  value={form.driver_phone}
                  onChange={(e) => setForm((p) => ({ ...p, driver_phone: e.target.value }))}
                  placeholder='310 555 1234'
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Cédula / Licencia</Label>
                <Input
                  value={form.driver_id_number}
                  onChange={(e) => setForm((p) => ({ ...p, driver_id_number: e.target.value }))}
                  placeholder='Documento'
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='space-y-1'>
                <div className='flex items-center justify-between'>
                  <Label className='text-xs font-semibold'>Fecha de Salida</Label>
                  <button
                    type='button'
                    onClick={() => setForm((p) => ({ ...p, dispatch_date: todayIso() }))}
                    className='text-[11px] font-semibold text-emerald-700 hover:underline'
                  >
                    Hoy
                  </button>
                </div>
                <Input
                  type='date'
                  value={form.dispatch_date}
                  onChange={(e) => setForm((p) => ({ ...p, dispatch_date: e.target.value }))}
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='space-y-1'>
                <div className='flex items-center justify-between'>
                  <Label className='text-xs font-semibold'>Hora Salida a Reparto</Label>
                  <button
                    type='button'
                    onClick={handleSetCurrentTime}
                    className='text-[11px] font-semibold text-emerald-700 hover:underline'
                  >
                    Hora actual
                  </button>
                </div>
                <Input
                  type='time'
                  value={form.departure_time}
                  onChange={(e) => setForm((p) => ({ ...p, departure_time: e.target.value }))}
                  className='h-9 bg-white text-xs'
                />
              </div>
            </div>

            <div className='space-y-1'>
              <Label className='text-xs font-semibold'>Observaciones de Reparto (opcional)</Label>
              <Input
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder='Ej: Entregar antes de las 11:00 AM, llevar sello de seguridad...'
                className='h-9 bg-white text-xs'
              />
            </div>

            <div className='flex justify-end gap-2 pt-1'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button
                type='button'
                size='sm'
                onClick={handleSave}
                disabled={saving}
                className='gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
              >
                <IconCheck className='h-3.5 w-3.5' />
                {saving ? 'Guardando...' : 'Guardar Logística de Reparto'}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
