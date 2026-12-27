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
    return <div className="p-3 sm:p-4 lg:p-6">{t('common:loading')}</div>;
  }

  if (error || !invoice) {
    return (
      <div className="p-3 sm:p-4 lg:p-6">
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
    <div className="p-3 sm:p-4 lg:p-6 print:p-0">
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

      <div className="w-full space-y-4 print:hidden">
        {/* Cabecera ejecutiva blanca */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard/ventas/pos">
              <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
                <IconArrowLeft className="h-4 w-4" /> Volver
              </Button>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                Factura POS: {invoice.name}
              </h1>
              <Badge
                variant="outline"
                className={
                  invoice.status === 'Paid'
                    ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                    : 'border-slate-300 bg-slate-100 text-slate-700'
                }
              >
                {invoice.status || '-'}
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <PrintWithSignaturesButton
              documentCode={invoice.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              className="h-9 bg-white"
            />
          </div>
        </div>

        <div className="space-y-6 rounded-xl border border-emerald-950/10 bg-white p-5 shadow-xs dark:bg-card sm:p-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Cliente</h3>
              <p className="mt-1 font-semibold">{invoice.customer_name}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Fecha</h3>
              <p className="mt-1 font-medium">{invoice.posting_date}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Estado Doc</h3>
              <p className="mt-1 font-medium">{invoice.docstatus === 1 ? 'Confirmado' : 'Borrador'}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Total</h3>
              <p className="mt-1 font-bold text-emerald-700">${invoice.grand_total.toLocaleString('es-CO')}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Pagado</h3>
              <p className="mt-1 font-medium">${invoice.paid_amount.toLocaleString('es-CO')}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Pendiente</h3>
              <p className="mt-1 font-medium">${invoice.outstanding_amount.toLocaleString('es-CO')}</p>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold">Ítems</h3>
            <div className="overflow-x-auto [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch] rounded-lg border border-emerald-950/10">
              <div className='mb-1 text-[11px] font-medium text-slate-500 sm:hidden print:hidden'>Desliza horizontalmente para ver el detalle completo →</div><table className="w-full text-sm">
                <thead className="bg-muted/35 text-[11px] font-semibold uppercase text-muted-foreground">
                  <tr className="border-b">
                    <th className="p-3 text-left">Código</th>
                    <th className="p-3 text-left">Nombre</th>
                    <th className="p-3 text-right">Cantidad</th>
                    <th className="p-3 text-right">Precio</th>
                    <th className="p-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items?.map((item, index) => (
                    <tr key={index} className="border-b last:border-b-0">
                      <td className="p-3 font-mono text-xs">{item.item_code}</td>
                      <td className="p-3 font-medium">{item.item_name}</td>
                      <td className="p-3 text-right">{formatNumber(item.qty)}</td>
                      <td className="p-3 text-right">${formatNumber(item.rate)}</td>
                      <td className="p-3 text-right font-semibold">${formatNumber(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold">Pagos</h3>
            <div className="overflow-x-auto [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch] rounded-lg border border-emerald-950/10">
              <div className='mb-1 text-[11px] font-medium text-slate-500 sm:hidden print:hidden'>Desliza horizontalmente para ver el detalle completo →</div><table className="w-full text-sm">
                <thead className="bg-muted/35 text-[11px] font-semibold uppercase text-muted-foreground">
                  <tr className="border-b">
                    <th className="p-3 text-left">Método</th>
                    <th className="p-3 text-right">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.payments?.map((payment, index) => (
                    <tr key={index} className="border-b last:border-b-0">
                      <td className="p-3 font-medium">{payment.mode_of_payment}</td>
                      <td className="p-3 text-right font-semibold">${payment.amount.toLocaleString('es-CO')}</td>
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
