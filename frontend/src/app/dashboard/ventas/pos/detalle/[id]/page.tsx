'use client';

import { useEffect, useMemo, useState, use } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconPrinter } from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import CorporatePrintDocument from '@/components/print/CorporatePrintDocument';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';
import ventasManagementService from '@/features/ventas/services/ventas-management.service';
import { POSInvoice } from '@/features/ventas/types/ventas.types';

export default function POSDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = useTranslation(['sales', 'common']);
  const [invoice, setInvoice] = useState<POSInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const resolvedParams = use(params);
  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Cajero / Vendedor', 'Revisado por', 'Recibido / Cliente'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    resolvedParams.id || '',
    signatureLabels,
  );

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

  const totalQty = (invoice.items || []).reduce((acc, it) => acc + (Number(it.qty) || 0), 0);

  return (
    <div className="p-6 print:p-0">
      <CorporatePrintDocument
        companyName="MANI'S CASTLE"
        subtitle="ERP Frutos Secos · Punto de Venta (POS)"
        documentTitle="FACTURA POS"
        documentCode={invoice.name}
        statusLabel={invoice.status || (invoice.docstatus === 1 ? 'Confirmada' : 'Borrador')}
        leftBoxTitle="DATOS DEL CLIENTE"
        leftFields={[
          { label: 'Cliente', value: invoice.customer_name || invoice.customer, strong: true },
          { label: 'Estado Doc.', value: invoice.docstatus === 1 ? 'Confirmado' : 'Borrador' },
        ]}
        rightBoxTitle="CONDICIONES DEL DOCUMENTO"
        rightFields={[
          { label: 'Fecha', value: invoice.posting_date },
          { label: 'Moneda', value: 'COP' },
          { label: 'Cant. Total', value: formatNumber(totalQty) },
        ]}
        rightFootnote={`Pagado: COP ${formatNumber(invoice.paid_amount ?? 0)} · Pendiente: COP ${formatNumber(invoice.outstanding_amount ?? 0)}`}
        columns={[
          { key: 'idx', label: '#', align: 'center', widthClass: 'w-7' },
          { key: 'code', label: 'Código', widthClass: 'w-24', mono: true, bold: true },
          { key: 'name', label: 'Producto / Descripción', bold: true },
          { key: 'qty', label: 'Cant.', align: 'right', widthClass: 'w-16', bold: true },
          { key: 'rate', label: 'Vlr. Unit.', align: 'right', widthClass: 'w-24' },
          { key: 'amount', label: 'Subtotal', align: 'right', widthClass: 'w-24', bold: true },
        ]}
        rows={(invoice.items || []).map((item, idx) => ({
          idx: idx + 1,
          code: item.item_code,
          name: item.item_name,
          qty: formatNumber(item.qty),
          rate: formatNumber(item.rate ?? 0),
          amount: formatNumber(item.amount ?? 0),
        }))}
        totals={[
          { label: 'Pagado', value: `COP ${formatNumber(invoice.paid_amount ?? 0)}` },
          { label: 'Saldo Pendiente', value: `COP ${formatNumber(invoice.outstanding_amount ?? 0)}` },
          {
            label: 'TOTAL GENERAL',
            value: `COP ${formatNumber(invoice.grand_total ?? 0)}`,
            highlight: true,
          },
        ]}
        signatures={signatureLabels}
        signatureSlots={signatureSlots}
      />

      <div className="max-w-4xl mx-auto print:hidden">
        <div className="flex justify-between items-center mb-6">
          <div>
            <Link href="/dashboard/ventas/pos">
              <Button variant="ghost" size="sm">
                <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
              </Button>
            </Link>
            <h1 className="text-2xl font-bold mt-2">Detalle Factura POS</h1>
            <p className="text-muted-foreground">{invoice.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <PrintWithSignaturesButton
              documentCode={invoice.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
            />
            <Badge variant={invoice.status === 'Paid' ? 'default' : 'secondary'}>
              {invoice.status || '-'}
            </Badge>
          </div>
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
