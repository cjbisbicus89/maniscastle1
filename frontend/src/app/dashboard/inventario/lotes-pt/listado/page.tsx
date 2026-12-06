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
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { Batch } from '@/features/inventario/types/inventory.types';

export default function LotesPTListadoPage() {
  const { t } = useTranslation(['inventory', 'common']);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const loadBatches = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await inventoryManagementService.getBatches({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });
      if (response.success && response.data) {
        setBatches(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setBatches(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setBatches(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatches(1);
  }, []);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadBatches(newPage);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">{t('inventory:batches.title')}</h1>
          <p className="text-muted-foreground">{t('inventory:batches.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => loadBatches(currentPage)} variant="outline" size="sm">
            <IconRefresh className="mr-2 h-4 w-4" /> {t('common:refresh', 'Actualizar')}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="text-center py-8">{t('common:loading', 'Cargando...')}</div>
      ) : (
        <>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">{t('inventory:batches.table.id')}</TableHead>
                  <TableHead>{t('inventory:batches.table.item')}</TableHead>
                  <TableHead>{t('inventory:batches.table.manufacturing_date')}</TableHead>
                  <TableHead>{t('inventory:batches.table.expiry_date')}</TableHead>
                  <TableHead>{t('inventory:batches.table.status')}</TableHead>
                  <TableHead className="text-right">{t('inventory:batches.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      {t('inventory:no_results')}
                    </TableCell>
                  </TableRow>
                ) : (
                  batches.map((batch) => (
                    <TableRow key={batch.name}>
                      <TableCell className="font-medium">{batch.name}</TableCell>
                      <TableCell>{batch.item}</TableCell>
                      <TableCell>{batch.manufacturing_date || '-'}</TableCell>
                      <TableCell>{batch.expiry_date || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={batch.disabled ? 'destructive' : 'default'}>
                          {batch.disabled ? t('inventory:batches.status.inactive') : t('inventory:batches.status.active')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Link href={`/dashboard/inventario/lotes-pt/detalle/${batch.name}`}>
                            <Button variant="ghost" size="sm">{t('common:view')}</Button>
                          </Link>
                          <Link href={`/dashboard/inventario/lotes-pt/actualizar/${batch.name}`}>
                            <Button variant="ghost" size="sm">{t('common:edit')}</Button>
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          
          {total > 0 && (
            <div className="flex items-center justify-between mt-4">
              <div className="text-sm text-muted-foreground">
                {t('inventory:showing_records', { 
                  start: ((currentPage - 1) * pageSize) + 1,
                  end: Math.min(currentPage * pageSize, total),
                  total 
                })}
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
                  {t('inventory:page_of', { current: currentPage, total: totalPages })}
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

