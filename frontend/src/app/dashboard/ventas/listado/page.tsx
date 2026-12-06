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
import ventasManagementService from '@/features/ventas/services/ventas-management.service';
import { SalesInvoice } from '@/features/ventas/types/ventas.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';

export default function ListadoVentasPage() {
  const { t } = useTranslation(['sales', 'common']);
  const { translateStatus } = useStatusTranslation();
  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const loadInvoices = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await ventasManagementService.getSalesInvoices({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });
      console.log('Sales Invoices response:', response);
      
      if (response.success && response.data) {
        setInvoices(response.data.data || []);
        setTotal(response.data.total || response.data.total_count || 0);
      } else if (Array.isArray(response)) {
        setInvoices(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setInvoices(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
      console.error('Error loading sales invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadInvoices(newPage);
  };

  const totalPages = Math.ceil(total / pageSize);

  const handleConfirm = async (name: string) => {
    try {
      await ventasManagementService.updateSalesInvoice(name, { docstatus: 1 });
      loadInvoices(currentPage); // Recargar la lista después de confirmar
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al confirmar factura');
    }
  };

  useEffect(() => {
    loadInvoices(1);
  }, []);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Facturas de Ventas</h1>
          <p className="text-muted-foreground">Facturación normal (puede ser crédito o pago diferido)</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => loadInvoices(currentPage)} variant="outline" size="sm">
            <IconRefresh className="mr-2 h-4 w-4" /> {t('common:refresh')}
          </Button>
          <Link href="/dashboard/ventas/listado/nueva">
            <Button size="sm">
              <IconPlus className="mr-2 h-4 w-4" /> Nueva Factura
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
                <TableHead>Cliente</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Vencimiento</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Pagado</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((invoice) => (
                <TableRow key={invoice.name}>
                  <TableCell className="font-medium">{invoice.name}</TableCell>
                  <TableCell>{invoice.customer_name}</TableCell>
                  <TableCell>{invoice.posting_date}</TableCell>
                  <TableCell>{invoice.due_date}</TableCell>
                  <TableCell>{invoice.grand_total.toLocaleString()}</TableCell>
                  <TableCell>{invoice.paid_amount.toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge variant={invoice.status === 'Paid' ? 'default' : invoice.status === 'Unpaid' ? 'secondary' : 'outline'}>
                      {translateStatus(invoice.status || '')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <Link href={`/dashboard/ventas/listado/detalle/${invoice.name}`}>
                        <Button variant="ghost" size="sm">Ver</Button>
                      </Link>
                      {invoice.docstatus === 0 && (
                        <Button variant="ghost" size="sm" onClick={() => handleConfirm(invoice.name)}>Confirmar</Button>
                      )}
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

