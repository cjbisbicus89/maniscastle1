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
import { FormattedTableCell } from '@/components/ui/formatted-table-cell';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatNumber } from '@/lib/utils';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseReceipt } from '@/features/compras/types/purchase.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';

export default function ListadoRecepcionesPage() {
  const { t } = useTranslation(['purchases', 'common']);
  const { translateStatus } = useStatusTranslation();
  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const loadReceipts = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseReceipts({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });
      console.log('Receipts response:', response);
      
      // Manejar diferentes formatos de respuesta
      if (response.success && response.data) {
        setReceipts(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setReceipts(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setReceipts(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
      console.error('Error loading receipts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceipts(1);
  }, []);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadReceipts(newPage);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">{t('purchase_receipt.list_title')}</h1>
          <p className="text-muted-foreground">{t('purchase_receipt.title')}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => loadReceipts(currentPage)} variant="outline" size="sm">
            <IconRefresh className="mr-2 h-4 w-4" /> {t('common:refresh')}
          </Button>
          <Link href="/dashboard/compras/recepciones/nueva">
            <Button size="sm">
              <IconPlus className="mr-2 h-4 w-4" /> {t('purchase_receipt.new_title')}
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
                <TableHead>{t('purchase_receipt.supplier')}</TableHead>
                <TableHead>{t('purchase_receipt.date')}</TableHead>
                <TableHead>{t('purchase_receipt.status')}</TableHead>
                <TableHead>{t('purchase_receipt.grand_total')}</TableHead>
                <TableHead className="text-right">{t('common:actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {receipts.map((receipt) => (
                <TableRow key={receipt.name}>
                  <TableCell className="font-medium">{receipt.name}</TableCell>
                  <TableCell>{receipt.supplier_name}</TableCell>
                  <TableCell>{receipt.posting_date || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={receipt.status === 'Submitted' ? 'default' : 'secondary'}>
                      {translateStatus(receipt.status || '')}
                    </Badge>
                  </TableCell>
                  <FormattedTableCell value={receipt.grand_total} decimals={2} />
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <Link href={`/dashboard/compras/recepciones/detalle/${receipt.name}`}>
                        <Button variant="ghost" size="sm">{t('common:view')}</Button>
                      </Link>
                      <Link href={`/dashboard/compras/recepciones/actualizar/${receipt.name}`}>
                        <Button variant="ghost" size="sm">{t('common:edit')}</Button>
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

