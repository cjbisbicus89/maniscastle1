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
import { QualityInspectionPT } from '@/features/produccion/types/production.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';

export default function CalidadListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const [inspections, setInspections] = useState<QualityInspectionPT[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const loadInspections = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getQualityInspectionsPT({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });
      
      if (response.success && response.data) {
        setInspections(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setInspections(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setInspections(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInspections(1);
  }, []);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadInspections(newPage);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Controles de Calidad PT</h1>
          <p className="text-muted-foreground">Inspecciones de calidad para producto terminado</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => loadInspections(currentPage)} variant="outline" size="sm">
            <IconRefresh className="mr-2 h-4 w-4" /> {t('common:refresh')}
          </Button>
          <Link href="/dashboard/produccion/calidad/nuevo">
            <Button size="sm">
              <IconPlus className="mr-2 h-4 w-4" /> Nuevo Control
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
                  <TableHead className="w-[150px]">ID</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Lote</TableHead>
                  <TableHead>Fecha Reporte</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inspections.map((inspection) => (
                  <TableRow key={inspection.name}>
                    <TableCell className="font-medium">{inspection.name}</TableCell>
                    <TableCell>{inspection.item_code || '-'}</TableCell>
                    <TableCell>{inspection.batch_no || '-'}</TableCell>
                    <TableCell>{inspection.report_date || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={inspection.status === 'Accepted' ? 'default' : 'secondary'}>
                        {translateStatus(inspection.status || '')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/dashboard/produccion/calidad/detalle/${inspection.name}`}>
                        <Button variant="ghost" size="sm">Ver</Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {total > 0 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Página {currentPage} de {totalPages} ({total} registros)
              </p>
              <div className="flex gap-2">
                <Button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  variant="outline"
                  size="sm"
                >
                  <IconChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  variant="outline"
                  size="sm"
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

