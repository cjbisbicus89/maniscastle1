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
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { QualityInspection } from '@/features/compras/types/purchase.types';
import { useQualityInspectionTranslation } from '@/lib/utils/translation-utils';

export default function ListadoCalidadPage() {
  const { t } = useTranslation(['purchases', 'common']);
  const { translateInspectionType, translateStatus } = useQualityInspectionTranslation();
  const [inspections, setInspections] = useState<QualityInspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const loadInspections = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getQualityInspections({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });
      console.log('Inspections response:', response);
      
      // Manejar diferentes formatos de respuesta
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
      console.error('Error loading inspections:', err);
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
          <h1 className="text-2xl font-bold">{t('quality_inspection.list_title')}</h1>
          <p className="text-muted-foreground">{t('quality_inspection.title')}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => loadInspections(currentPage)} variant="outline" size="sm">
            <IconRefresh className="mr-2 h-4 w-4" /> {t('common:refresh')}
          </Button>
          <Link href="/dashboard/compras/calidad/nueva">
            <Button size="sm">
              <IconPlus className="mr-2 h-4 w-4" /> {t('quality_inspection.new_title')}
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
                <TableHead className="w-[100px]">{t('common:id')}</TableHead>
                <TableHead>{t('quality_inspection.item_name')}</TableHead>
                <TableHead>{t('quality_inspection.inspection_type')}</TableHead>
                <TableHead>{t('quality_inspection.report_date')}</TableHead>
                <TableHead>{t('quality_inspection.status')}</TableHead>
                <TableHead className="text-right">{t('common:actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inspections.map((inspection) => (
                <TableRow key={inspection.name}>
                  <TableCell className="font-medium">{inspection.name}</TableCell>
                  <TableCell>{inspection.item_name}</TableCell>
                  <TableCell>{translateInspectionType(inspection.inspection_type)}</TableCell>
                  <TableCell>{inspection.report_date}</TableCell>
                  <TableCell>
                    <Badge variant={inspection.status === 'Accepted' ? 'default' : inspection.status === 'Rejected' ? 'destructive' : 'secondary'}>
                      {translateStatus(inspection.status || '')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <Link href={`/dashboard/compras/calidad/detalle/${inspection.name}`}>
                        <Button variant="ghost" size="sm">{t('common:view')}</Button>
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
                disabled={currentPage === totalPages || loading}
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

