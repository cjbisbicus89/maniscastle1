'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { IconPlus, IconRefresh, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { Workstation } from '@/features/produccion/types/production.types';

export default function EstacionesPage() {
  const { t } = useTranslation(['common']);
  const [workstations, setWorkstations] = useState<Workstation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const loadWorkstations = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkstations({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });
      
      if (response.success && response.data) {
        setWorkstations(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setWorkstations(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setWorkstations(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading Workstations');
      console.error('Error loading Workstations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkstations(1);
  }, []);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadWorkstations(newPage);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Estaciones de Trabajo</h1>
          <p className="text-muted-foreground">Gestión de Workstations</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => loadWorkstations(currentPage)} variant="outline" size="sm">
            <IconRefresh className="mr-2 h-4 w-4" /> Actualizar
          </Button>
          <Link href="/dashboard/produccion/estaciones/nueva">
            <Button size="sm">
              <IconPlus className="mr-2 h-4 w-4" /> Nueva Estación
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="text-center py-8">{t('common:loading')}</div>
      ) : (
        <>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[100px]">ID</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Capacidad</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workstations.map((ws) => (
                <TableRow key={ws.name}>
                  <TableCell className="font-medium">{ws.name}</TableCell>
                  <TableCell>{ws.workstation_name}</TableCell>
                  <TableCell>{ws.workstation_type || '-'}</TableCell>
                  <TableCell>{ws.production_capacity}</TableCell>
                  <TableCell>
                    <Badge variant={ws.status === 'Production' ? 'default' : 'secondary'}>
                      {ws.status || '-'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <Link href={`/dashboard/produccion/estaciones/detalle/${ws.name}`}>
                        <Button variant="ghost" size="sm">Ver</Button>
                      </Link>
                      <Link href={`/dashboard/produccion/estaciones/actualizar/${ws.name}`}>
                        <Button variant="ghost" size="sm">Editar</Button>
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

          {total > 0 && (
            <div className="flex items-center justify-between mt-4">
              <div className="text-sm text-muted-foreground">
                Mostrando {((currentPage - 1) * pageSize) + 1} a {Math.min(currentPage * pageSize, total)} de {total} registros
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1 || loading}
                >
                  <IconChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm">
                  Página {currentPage} de {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages || loading}
                >
                  <IconChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

