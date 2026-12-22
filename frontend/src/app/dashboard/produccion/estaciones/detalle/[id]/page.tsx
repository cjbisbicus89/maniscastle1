'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { IconArrowLeft, IconEdit, IconSettings, IconTrash } from '@tabler/icons-react';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { Workstation } from '@/features/produccion/types/production.types';

export default function DetalleEstacionPage() {
  const params = useParams();
  const router = useRouter();
  const stationId = decodeURIComponent(String(params.id || ''));

  const [workstation, setWorkstation] = useState<Workstation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadWorkstation = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkstation(stationId);
      if (response.success && response.data) {
        setWorkstation(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar estación');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkstation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stationId]);

  const handleDelete = async () => {
    try {
      setDeleting(true);
      setError(null);
      await productionManagementService.deleteWorkstation(stationId);
      router.push('/dashboard/produccion/estaciones/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar estación');
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className='h-48 animate-pulse rounded-xl bg-muted' />
      </PageContainer>
    );
  }

  if (!workstation) {
    return (
      <PageContainer>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Estación de trabajo no encontrada.'}</AlertDescription>
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer scrollable>
      <div className='w-full space-y-4'>
        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex flex-wrap items-center gap-3'>
            <Link href='/dashboard/produccion/estaciones/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Atrás
              </Button>
            </Link>
            <div>
              <div className='flex flex-wrap items-center gap-2'>
                <h1 className='text-lg font-bold tracking-tight text-foreground'>
                  {workstation.workstation_name || workstation.name}
                </h1>
                <Badge variant='outline' className='border-emerald-300 bg-emerald-50 text-emerald-800'>
                  {workstation.status || 'Activa'}
                </Badge>
              </div>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <Link href={`/dashboard/produccion/estaciones/actualizar/${encodeURIComponent(workstation.name)}`}>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconEdit className='h-4 w-4' /> Editar
              </Button>
            </Link>
            {workstation.docstatus === 0 && (
              <Button
                variant='outline'
                size='sm'
                onClick={() => setDeleteOpen(true)}
                className='h-9 gap-1.5 border-red-300 text-red-700 hover:bg-red-50'
              >
                <IconTrash className='h-4 w-4' /> Eliminar
              </Button>
            )}
          </div>
        </div>

        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Card className='rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='px-4 py-3'>
            <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
              <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconSettings className='h-3.5 w-3.5' />
              </span>
              Especificaciones de la Estación
            </CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className='p-4'>
            <div className='grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4'>
              <div>
                <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Nombre</p>
                <p className='text-sm font-semibold text-foreground'>{workstation.workstation_name || '—'}</p>
              </div>
              <div>
                <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Tipo</p>
                <p className='text-sm font-medium text-foreground'>{workstation.workstation_type || '—'}</p>
              </div>
              <div>
                <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Capacidad Productiva</p>
                <p className='text-sm font-semibold text-emerald-800'>{workstation.production_capacity ?? '—'}</p>
              </div>
              <div>
                <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Estado Operativo</p>
                <p className='text-sm font-medium text-foreground'>{workstation.status || '—'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className='sm:max-w-md'>
            <DialogHeader>
              <DialogTitle className='text-red-700'>Eliminar Estación de Trabajo</DialogTitle>
              <DialogDescription>
                ¿Deseas eliminar la estación <strong>{workstation.name}</strong>? Esta acción no se puede deshacer.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className='gap-2 sm:gap-0'>
              <Button variant='outline' onClick={() => setDeleteOpen(false)} disabled={deleting}>
                Cancelar
              </Button>
              <Button variant='destructive' onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Eliminando...' : 'Confirmar Eliminación'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PageContainer>
  );
}
