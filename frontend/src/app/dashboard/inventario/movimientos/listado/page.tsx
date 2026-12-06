'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { IconRefresh, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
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
import { StockEntry } from '@/features/inventario/types/inventory.types';
import { useStockEntryTranslation } from '@/lib/utils/translation-utils';

export default function MovimientosListadoPage() {
  const { t } = useTranslation(['inventory', 'common']);
  const { translateStockEntryType, translatePurpose, translateStatus } = useStockEntryTranslation();
  const [stockEntries, setStockEntries] = useState<StockEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const loadStockEntries = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await inventoryManagementService.getStockEntries({
        purpose: 'Material Transfer',
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });
      
      if (response.success && response.data) {
        setStockEntries(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setStockEntries(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setStockEntries(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStockEntries(1);
  }, []);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadStockEntries(newPage);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">{t('inventory:movements.title')}</h1>
          <p className="text-muted-foreground">{t('inventory:movements.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => loadStockEntries(currentPage)} variant="outline" size="sm">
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
                  <TableHead className="w-[100px]">{t('inventory:movements.table.id')}</TableHead>
                  <TableHead>{t('inventory:movements.table.type_purpose')}</TableHead>
                  <TableHead>{t('inventory:movements.table.module')}</TableHead>
                  <TableHead>{t('inventory:movements.table.workflow_state')}</TableHead>
                  <TableHead>{t('inventory:movements.table.alistador')}</TableHead>
                  <TableHead>{t('inventory:movements.table.revisor')}</TableHead>
                  <TableHead>{t('inventory:movements.table.vendedor')}</TableHead>
                  <TableHead>{t('inventory:movements.table.canastilla')}</TableHead>
                  <TableHead>{t('inventory:movements.table.empaque')}</TableHead>
                  <TableHead>{t('common:date')}</TableHead>
                  <TableHead>{t('inventory:movements.table.status')}</TableHead>
                  <TableHead className="text-right">{t('common:actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stockEntries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="h-24 text-center">
                      {t('inventory:no_results')}
                    </TableCell>
                  </TableRow>
                ) : (
                  stockEntries.map((entry) => (
                    <TableRow key={entry.name}>
                      <TableCell className="font-medium">{entry.name}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{translateStockEntryType(entry.stock_entry_type)}</span>
                          <span className="text-xs text-muted-foreground">{translatePurpose(entry.purpose)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">{entry.module_name || '-'}</TableCell>
                      <TableCell>
                        {entry.workflow_state ? (
                          <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200">
                            {t(`inventory:movements.workflow_states.${entry.workflow_state}`)}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">{t('inventory:no_orchestrated')}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{entry.alistador_name || '-'}</TableCell>
                      <TableCell className="text-xs">{entry.revisor_name || '-'}</TableCell>
                      <TableCell className="text-xs">{entry.vendedor_name || '-'}</TableCell>
                      <TableCell className="text-xs">{entry.canastilla_no || '-'}</TableCell>
                      <TableCell className="text-xs">
                        {entry.canastillas_qty || entry.bolsas_qty || entry.cajas_qty ? (
                          <span className="text-xs">
                            {entry.canastillas_qty ? `C:${entry.canastillas_qty}` : ''}
                            {entry.bolsas_qty ? ` B:${entry.bolsas_qty}` : ''}
                            {entry.cajas_qty ? ` J:${entry.cajas_qty}` : ''}
                          </span>
                        ) : '-'}
                      </TableCell>
                      <TableCell className="text-xs">{entry.posting_date}</TableCell>
                      <TableCell>
                        <Badge variant={entry.docstatus === 1 ? 'default' : 'secondary'}>
                          {translateStatus(entry.docstatus === 1 ? 'Submitted' : 'Draft')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Link href={`/dashboard/inventario/movimientos/detalle/${entry.name}`}>
                            <Button variant="ghost" size="sm">{t('common:view')}</Button>
                          </Link>
                          <Link href={`/dashboard/inventario/movimientos/actualizar/${entry.name}`}>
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

