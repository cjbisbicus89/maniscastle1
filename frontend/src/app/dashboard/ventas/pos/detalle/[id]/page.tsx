'use client';

import { useEffect, useState, use } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { IconArrowLeft } from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import ventasManagementService from '@/features/ventas/services/ventas-management.service';
import { POSInvoice } from '@/features/ventas/types/ventas.types';

export default function POSDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = useTranslation(['sales', 'common']);
  const [invoice, setInvoice] = useState<POSInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const resolvedParams = use(params);

  useEffect(() => {
    const loadInvoice = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await ventasManagementService.getPOSInvoice(resolvedParams.id);
        console.log('POS Invoice response:', response);
        
        if (response.success && response.data) {
          setInvoice(response.data);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t('common:error'));
        console.error('Error loading POS invoice:', err);
      } finally {
        setLoading(false);
      }
    };

    loadInvoice();
  }, [resolvedParams.id]);

  if (loading) {
    return <div className="p-6">{t('common:loading')}</div>;
  }

  if (error || !invoice) {
    return (
      <div className="p-6">
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error || 'No se encontró la factura'}</AlertDescription>
        </Alert>
        <Link href="/dashboard/ventas/pos">
          <Button>
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver al listado
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <Link href="/dashboard/ventas/pos">
              <Button variant="ghost" size="sm">
                <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
              </Button>
            </Link>
            <h1 className="text-2xl font-bold mt-2">Detalle POS Invoice</h1>
            <p className="text-muted-foreground">{invoice.name}</p>
          </div>
          <Badge variant={invoice.status === 'Paid' ? 'default' : 'secondary'}>
            {invoice.status || '-'}
          </Badge>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h3 className="font-semibold">Cliente</h3>
              <p>{invoice.customer_name}</p>
            </div>
            <div>
              <h3 className="font-semibold">Fecha</h3>
              <p>{invoice.posting_date}</p>
            </div>
            <div>
              <h3 className="font-semibold">Total</h3>
              <p>{invoice.grand_total.toLocaleString()}</p>
            </div>
            <div>
              <h3 className="font-semibold">Pagado</h3>
              <p>{invoice.paid_amount.toLocaleString()}</p>
            </div>
            <div>
              <h3 className="font-semibold">Pendiente</h3>
              <p>{invoice.outstanding_amount.toLocaleString()}</p>
            </div>
            <div>
              <h3 className="font-semibold">Estado Doc</h3>
              <p>{invoice.docstatus === 1 ? 'Confirmado' : 'Borrador'}</p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Items</h3>
            <div className="border rounded">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3">Código</th>
                    <th className="text-left p-3">Nombre</th>
                    <th className="text-right p-3">Cantidad</th>
                    <th className="text-right p-3">Precio</th>
                    <th className="text-right p-3">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items?.map((item, index) => (
                    <tr key={index} className="border-b">
                      <td className="p-3">{item.item_code}</td>
                      <td className="p-3">{item.item_name}</td>
                      <td className="text-right p-3">{formatNumber(item.qty)}</td>
                      <td className="text-right p-3">{formatNumber(item.rate)}</td>
                      <td className="text-right p-3">{formatNumber(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Pagos</h3>
            <div className="border rounded">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3">Método</th>
                    <th className="text-right p-3">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.payments?.map((payment, index) => (
                    <tr key={index} className="border-b">
                      <td className="p-3">{payment.mode_of_payment}</td>
                      <td className="text-right p-3">{payment.amount.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
