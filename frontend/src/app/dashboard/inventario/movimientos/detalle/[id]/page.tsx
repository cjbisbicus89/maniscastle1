'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { 
  IconArrowLeft, 
  IconCheck, 
  IconChecks, 
  IconTruckDelivery, 
  IconPackage, 
  IconSignature, 
  IconClipboardCheck,
  IconCircleCheckFilled,
  IconCircle,
  IconPrinter,
  IconEdit,
  IconLayoutDashboard,
  IconBuildingStore,
  IconUser,
  IconCalendar,
  IconHash,
  IconBox
} from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FormattedTableCell } from '@/components/ui/formatted-table-cell';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PageContainer from '@/components/layout/page-container';
import { DispatchLogisticsCard } from '@/features/inventario/components/DispatchLogisticsCard';
import CorporatePrintDocument from '@/components/print/CorporatePrintDocument';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { StockEntry } from '@/features/inventario/types/inventory.types';

export default function MovimientosDetallePage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useTranslation(['inventory', 'common']);
  const [stockEntry, setStockEntry] = useState<StockEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Estados para modales
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [despachoModalOpen, setDespachoModalOpen] = useState(false);
  const [recepcionModalOpen, setRecepcionModalOpen] = useState(false);

  // Formularios de modales
  const [revisionForm, setRevisionForm] = useState({
    revisor_name: '',
    canastilla_no: '',
    canastillas_qty: '0',
    bolsas_qty: '0',
    cajas_qty: '0',
  });

  const [recepcionForm, setRecepcionForm] = useState({
    vendedor_name: '',
  });

  const loadStockEntry = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await inventoryManagementService.getStockEntry(params.id as string);
      if (response.success && response.data) setStockEntry(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStockEntry();
  }, [params.id]);

  const handleApproveRevision = async () => {
    if (!revisionForm.revisor_name || !revisionForm.canastilla_no) {
      toast.error(t('inventory:movements.modal.revision.validation_error'));
      return;
    }

    try {
      setActionLoading('revision');
      await inventoryManagementService.approveRevision(params.id as string, { 
        revisor_name: revisionForm.revisor_name, 
        canastilla_no: revisionForm.canastilla_no,
        canastillas_qty: parseInt(revisionForm.canastillas_qty || '0'),
        bolsas_qty: parseInt(revisionForm.bolsas_qty || '0'),
        cajas_qty: parseInt(revisionForm.cajas_qty || '0')
      });
      toast.success('Revisión completada exitosamente');
      setRevisionModalOpen(false);
      setRevisionForm({ revisor_name: '', canastilla_no: '', canastillas_qty: '0', bolsas_qty: '0', cajas_qty: '0' });
      loadStockEntry();
    } catch (err: any) {
      toast.error(err.message || 'Error en revisión');
    } finally {
      setActionLoading(null);
    }
  };

  const handleExecuteDespacho = async () => {
    try {
      setActionLoading('despacho');
      await inventoryManagementService.executeDespacho(params.id as string);
      toast.success('Despacho confirmado. El stock ha sido descontado.');
      setDespachoModalOpen(false);
      loadStockEntry();
    } catch (err: any) {
      toast.error(err.message || 'Error en despacho');
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmRecepcion = async () => {
    if (!recepcionForm.vendedor_name) {
      toast.error(t('inventory:movements.modal.recepcion.validation_error'));
      return;
    }

    try {
      setActionLoading('recepcion');
      await inventoryManagementService.confirmRecepcion(params.id as string, { 
        vendedor_name: recepcionForm.vendedor_name 
      });
      toast.success('Recepción confirmada en módulo');
      setRecepcionModalOpen(false);
      setRecepcionForm({ vendedor_name: '' });
      loadStockEntry();
    } catch (err: any) {
      toast.error(err.message || 'Error en recepción');
    } finally {
      setActionLoading(null);
    }
  };

  const signatureLabels = useMemo<[string, string, string]>(
    () => [
      `Alistado por${stockEntry?.alistador_name ? `: ${stockEntry.alistador_name}` : ''}`,
      `Revisado por${stockEntry?.revisor_name ? `: ${stockEntry.revisor_name}` : ''}`,
      `Recibido por${stockEntry?.vendedor_name ? `: ${stockEntry.vendedor_name}` : ''}`,
    ],
    [stockEntry?.alistador_name, stockEntry?.revisor_name, stockEntry?.vendedor_name],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    (params.id as string) || '',
    signatureLabels,
  );

  if (loading) return (
    <PageContainer>
      <div className="p-3 sm:p-4 lg:p-6 text-center">{t('common:loading')}</div>
    </PageContainer>
  );

  if (error) return (
    <PageContainer>
      <div className="p-3 sm:p-4 lg:p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>
    </PageContainer>
  );

  if (!stockEntry) return (
    <PageContainer>
      <div className="p-3 sm:p-4 lg:p-6">Movimiento no encontrado</div>
    </PageContainer>
  );

  // Pasos del Stepper
  const steps = [
    { label: 'Alistado', state: 'Alistado', icon: IconClipboardCheck, color: 'bg-blue-500' },
    { label: 'Revisado', state: 'Revisado', icon: IconChecks, color: 'bg-orange-500' },
    { label: 'Despachado', state: 'Despachado', icon: IconTruckDelivery, color: 'bg-indigo-500' },
    { label: 'Recibido', state: 'Recibido', icon: IconCircleCheckFilled, color: 'bg-green-500' },
  ];

  const getCurrentStepIndex = () => {
    const index = steps.findIndex(s => s.state === stockEntry.workflow_state);
    return index === -1 ? 0 : index;
  };

  const currentStepIndex = getCurrentStepIndex();

  return (
    <PageContainer scrollable>
      <div className="w-full space-y-5 print:max-w-full print:w-full print:m-0 print:p-0">
        
        {/* ─── CABECERA EJECUTIVA BLANCA ───────────────────────────── */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard/inventario/movimientos/listado">
              <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
                <IconArrowLeft className="h-4 w-4" />
                {t('common:back')}
              </Button>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                Movimiento: {stockEntry.name}
              </h1>
              <Badge
                variant="outline"
                className={
                  stockEntry.docstatus === 1
                    ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                    : 'border-slate-300 bg-slate-100 text-slate-700'
                }
              >
                {stockEntry.docstatus === 1 ? 'PROCESADO' : 'BORRADOR'}
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PrintWithSignaturesButton
              documentCode={stockEntry.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel={t('common:print')}
              className="h-9 gap-1.5 bg-white"
            />
            {stockEntry.docstatus === 0 && (
              <Link href={`/dashboard/inventario/movimientos/actualizar/${stockEntry.name}`}>
                <Button variant="outline" size="sm" className="h-9 gap-1.5 bg-white">
                  <IconEdit className="h-4 w-4" />
                  {t('common:edit')}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* ─── FORMATO CORPORATIVO DE IMPRESIÓN EN 1 SOLA HOJA ─────── */}
        <CorporatePrintDocument
          companyName={(stockEntry.company || "MANI'S CASTLE").toUpperCase()}
          subtitle='ERP Frutos Secos · Comprobante de Movimiento de Inventario'
          documentTitle='MOVIMIENTO DE INVENTARIO'
          documentCode={stockEntry.name}
          statusLabel={stockEntry.workflow_state || (stockEntry.docstatus === 1 ? 'Procesado' : 'Borrador')}
          leftBoxTitle='DATOS DEL MOVIMIENTO Y LOGÍSTICA'
          leftFields={[
            { label: 'Tipo', value: stockEntry.stock_entry_type, strong: true },
            { label: 'Bodega Origen', value: stockEntry.from_warehouse || '—' },
            { label: 'Bodega Destino', value: stockEntry.to_warehouse || '—' },
          ]}
          leftNotes={[
            stockEntry.alistador_name ? `Alistador: ${stockEntry.alistador_name}` : '',
            stockEntry.revisor_name ? `Revisor: ${stockEntry.revisor_name}` : '',
            stockEntry.vendedor_name ? `Recibido por: ${stockEntry.vendedor_name}` : '',
            stockEntry.canastilla_no ? `Canastilla No.: ${stockEntry.canastilla_no}` : '',
          ]}
          rightBoxTitle='CONDICIONES DEL DOCUMENTO'
          rightFields={[
            { label: 'Fecha', value: stockEntry.posting_date },
            {
              label: 'Hora',
              value: stockEntry.posting_time ? String(stockEntry.posting_time).split('.')[0] : '—',
            },
            { label: 'Estado Doc.', value: stockEntry.docstatus === 1 ? 'Procesado' : 'Borrador' },
            {
              label: 'Cant. Total',
              value: formatNumber(
                (stockEntry.items || []).reduce((acc, it) => acc + (Number(it.qty) || 0), 0),
              ),
            },
          ]}
          rightFootnote={`Empaque: ${stockEntry.canastillas_qty ?? 0} canastillas · ${stockEntry.bolsas_qty ?? 0} bolsas · ${stockEntry.cajas_qty ?? 0} cajas`}
          columns={[
            { key: 'idx', label: '#', align: 'center', widthClass: 'w-7' },
            { key: 'code', label: 'Código', widthClass: 'w-24', mono: true, bold: true },
            { key: 'name', label: 'Producto / Descripción', bold: true },
            { key: 'source', label: 'Origen' },
            { key: 'target', label: 'Destino' },
            { key: 'batch', label: 'Lote', mono: true },
            { key: 'qty', label: 'Cant.', align: 'right', widthClass: 'w-16', bold: true },
            { key: 'uom', label: 'UOM', align: 'center', widthClass: 'w-14' },
          ]}
          rows={(stockEntry.items || []).map((item, idx) => ({
            idx: idx + 1,
            code: item.item_code,
            name: item.item_name || item.item_code,
            source: item.s_warehouse || stockEntry.from_warehouse || '—',
            target: item.t_warehouse || stockEntry.to_warehouse || '—',
            batch: item.batch_no || '—',
            qty: formatNumber(item.qty),
            uom: item.uom || item.stock_uom || 'Kg',
          }))}
          signatures={signatureLabels}
          signatureSlots={signatureSlots}
        />

        {/* ─── STEPPER VISUAL MEJORADO ────────────────────────────── */}
        <Card className="border-none shadow-sm bg-gradient-to-r from-muted/50 to-background print:hidden overflow-hidden">
          <CardContent className="py-8 px-4 sm:px-10">
            <div className="relative flex justify-between items-center w-full max-w-4xl mx-auto">
              {/* Línea de fondo */}
              <div className="absolute top-1/2 left-0 w-full h-1 bg-muted -translate-y-1/2 rounded-full" />
              
              {/* Línea de progreso */}
              <div 
                className="absolute top-1/2 left-0 h-1 bg-primary -translate-y-1/2 rounded-full transition-all duration-700 ease-in-out shadow-[0_0_10px_rgba(var(--primary),0.5)]" 
                style={{ width: `${(currentStepIndex / (steps.length - 1)) * 100}%` }}
              />

              {steps.map((step, idx) => {
                const Icon = step.icon;
                const isCompleted = currentStepIndex > idx;
                const isActive = currentStepIndex === idx;
                const isPending = currentStepIndex < idx;
                
                return (
                  <div key={idx} className="flex flex-col items-center relative z-10 group">
                    <div className={`
                      flex items-center justify-center w-12 h-12 rounded-full border-4 transition-all duration-500
                      ${isCompleted ? 'bg-primary border-primary text-primary-foreground shadow-lg scale-110' : ''}
                      ${isActive ? 'bg-white border-primary text-primary shadow-[0_0_15px_rgba(var(--primary),0.3)] scale-125' : ''}
                      ${isPending ? 'bg-white border-muted text-muted-foreground' : ''}
                    `}>
                      {isCompleted ? <IconCheck size={24} stroke={3} /> : <Icon size={24} />}
                    </div>
                    
                    <div className="absolute -bottom-8 flex flex-col items-center min-w-[100px]">
                      <span className={`
                        text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-colors duration-300
                        ${isActive ? 'text-primary scale-110' : 'text-muted-foreground'}
                        ${isCompleted ? 'text-foreground' : ''}
                      `}>
                        {step.label}
                      </span>
                      {isActive && (
                        <span className="w-1 h-1 rounded-full bg-primary mt-1 animate-ping" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-12 text-center">
              <p className="text-sm font-medium text-muted-foreground">
                Estado Actual: <span className="text-primary font-bold uppercase">{stockEntry.workflow_state || 'Pendiente'}</span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* ─── LOGÍSTICA Y RUTA DE ENTREGA (3 RUTAS + VEHÍCULO + CONDUCTOR + SALIDA) ─── */}
        <DispatchLogisticsCard
          stockEntryId={stockEntry.name}
          dispatchDate={stockEntry.posting_date}
          destinationModule={stockEntry.module_name}
        />

        {/* ─── CONTENIDO PRINCIPAL ────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          
          {/* COLUMNA IZQUIERDA: INFORMACIÓN Y ÍTEMS */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* CARD 1: INFORMACIÓN GENERAL */}
            <Card className="print-no-break border-none shadow-sm overflow-hidden">
              <CardHeader className="bg-muted/30 pb-3 border-b">
                <CardTitle className="text-sm font-bold flex items-center gap-2 uppercase tracking-tight">
                  <IconLayoutDashboard className="h-4 w-4 text-primary" /> 
                  {t('inventory:movements.information')}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-4 lg:p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-black mb-1">{t('inventory:stock_entry.stock_entry_type')}</p>
                    <div className="flex items-center gap-2">
                      <IconHash size={16} className="text-muted-foreground/50" />
                      <p className="font-semibold text-sm">{stockEntry.stock_entry_type}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-black mb-1">{t('inventory:stock_entry.purpose')}</p>
                    <div className="flex items-center gap-2">
                      <IconBox size={16} className="text-muted-foreground/50" />
                      <p className="font-semibold text-sm">{stockEntry.purpose}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-black mb-1">Fecha</p>
                    <div className="flex items-center gap-2">
                      <IconCalendar size={16} className="text-muted-foreground/50" />
                      <p className="font-semibold text-sm">{stockEntry.posting_date}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-black mb-1">Empresa</p>
                    <p className="font-semibold text-sm">{stockEntry.company}</p>
                  </div>
                  {stockEntry.module_name && (
                    <div className="sm:col-span-2">
                      <p className="text-[10px] text-muted-foreground uppercase font-black mb-1">Módulo / Destino</p>
                      <div className="flex items-center gap-2">
                        <IconBuildingStore size={18} className="text-primary" />
                        <p className="font-bold text-base text-primary uppercase">{stockEntry.module_name}</p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* CARD 2: LISTADO DE PRODUCTOS (HABLADOR DIGITAL) */}
            <Card className="print-no-break border-none shadow-sm overflow-hidden">
              <CardHeader className="bg-primary/5 pb-3 border-b">
                <CardTitle className="text-sm font-bold flex items-center gap-2 uppercase tracking-tight">
                  <IconPackage className="h-4 w-4 text-primary" /> 
                  {t('inventory:movements.items_title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="text-[10px] font-black uppercase w-[100px]">Código</TableHead>
                      <TableHead className="text-[10px] font-black uppercase">Descripción del Producto</TableHead>
                      <TableHead className="text-right text-[10px] font-black uppercase">Cant.</TableHead>
                      <TableHead className="text-[10px] font-black uppercase">UOM</TableHead>
                      <TableHead className="text-right text-[10px] font-black uppercase">Subtotal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stockEntry.items.map((item, index) => (
                      <TableRow key={index} className="hover:bg-muted/30 transition-colors">
                        <TableCell className="text-xs font-mono font-bold text-muted-foreground">{item.item_code}</TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-sm font-bold">{item.item_name}</span>
                            <span className="text-[10px] text-muted-foreground">{item.item_group}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="text-base font-black text-primary">{formatNumber(item.qty, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                        </TableCell>
                        <TableCell className="text-xs font-medium">{item.uom}</TableCell>
                        <TableCell className="text-right">
                          <span className="text-sm font-bold">${formatNumber(item.qty * (item.valuation_rate || 0), { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          {/* COLUMNA DERECHA: SEGUIMIENTO Y ACCIONES */}
          <div className="space-y-6">
            
            {/* CARD 3: TRACKING DE FIRMAS */}
            <Card className="border-none shadow-md overflow-hidden print:border print:border-black print:shadow-none">
              <CardHeader className="bg-muted/30 pb-3 border-b">
                <CardTitle className="text-sm font-bold flex items-center gap-2 uppercase tracking-tight">
                  <IconSignature className="h-4 w-4 text-primary" /> 
                  {t('inventory:movements.tracking')}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-4 lg:p-6 space-y-8">
                
                {/* Paso 1: Alistador */}
                <div className="flex gap-4 relative">
                  <div className="absolute left-[9px] top-6 bottom-[-24px] w-[2px] bg-muted" />
                  <div className="z-10 bg-green-500 text-white rounded-full p-1 h-5 w-5 flex items-center justify-center shrink-0 mt-1 shadow-sm">
                    <IconCheck size={12} stroke={4} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] text-muted-foreground uppercase font-black">{t('inventory:movements.alistador')}</p>
                    <div className="flex items-center gap-2">
                      <IconUser size={16} className="text-muted-foreground" />
                      <p className="text-sm font-bold">{stockEntry.alistador_name || 'N/A'}</p>
                    </div>
                  </div>
                </div>

                {/* Paso 2: Revisor */}
                <div className="flex gap-4 relative">
                  <div className="absolute left-[9px] top-6 bottom-[-24px] w-[2px] bg-muted" />
                  <div className={`z-10 rounded-full p-1 h-5 w-5 flex items-center justify-center shrink-0 mt-1 shadow-sm ${currentStepIndex >= 1 ? 'bg-orange-500 text-white' : 'bg-muted text-muted-foreground'}`}>
                    {currentStepIndex >= 1 ? <IconCheck size={12} stroke={4} /> : <div className="w-2 h-2 rounded-full bg-current" />}
                  </div>
                  <div className="space-y-1 flex-1">
                    <p className="text-[10px] text-muted-foreground uppercase font-black">{t('inventory:movements.revisor')}</p>
                    <div className="flex items-center gap-2">
                      <IconUser size={16} className="text-muted-foreground" />
                      <p className="text-sm font-bold">{stockEntry.revisor_name || 'Pendiente'}</p>
                    </div>
                    {stockEntry.canastilla_no && (
                      <div className="mt-3 p-3 bg-muted/50 rounded-lg border border-dashed border-muted-foreground/20 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-bold text-muted-foreground"># CANASTILLA</span>
                          <span className="text-xs font-black text-primary bg-primary/10 px-2 py-0.5 rounded">{stockEntry.canastilla_no}</span>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <div className="text-center">
                            <p className="text-[9px] text-muted-foreground font-bold">CANASTILLAS</p>
                            <p className="text-sm font-black">{stockEntry.canastillas_qty || 0}</p>
                          </div>
                          <div className="text-center border-x">
                            <p className="text-[9px] text-muted-foreground font-bold">BOLSAS</p>
                            <p className="text-sm font-black">{stockEntry.bolsas_qty || 0}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-[9px] text-muted-foreground font-bold">CAJAS</p>
                            <p className="text-sm font-black">{stockEntry.cajas_qty || 0}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Paso 3: Vendedor / Recepción */}
                <div className="flex gap-4 relative">
                  <div className={`z-10 rounded-full p-1 h-5 w-5 flex items-center justify-center shrink-0 mt-1 shadow-sm ${currentStepIndex >= 3 ? 'bg-green-600 text-white' : 'bg-muted text-muted-foreground'}`}>
                    {currentStepIndex >= 3 ? <IconCheck size={12} stroke={4} /> : <div className="w-2 h-2 rounded-full bg-current" />}
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] text-muted-foreground uppercase font-black">{t('inventory:movements.vendedor')}</p>
                    <div className="flex items-center gap-2">
                      <IconBuildingStore size={16} className="text-muted-foreground" />
                      <p className="text-sm font-bold">{stockEntry.vendedor_name || 'Esperando entrega...'}</p>
                    </div>
                  </div>
                </div>

              </CardContent>
            </Card>

            {/* CARD 4: ACCIONES DINÁMICAS */}
            <Card className="border-none shadow-lg bg-primary text-primary-foreground print:hidden overflow-hidden relative">
              <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-white/10 rounded-full blur-2xl" />
              <div className="absolute bottom-0 left-0 -mb-4 -ml-4 w-24 h-24 bg-black/10 rounded-full blur-2xl" />
              
              <CardHeader className="pb-2 relative">
                <CardTitle className="text-xs font-black uppercase tracking-widest opacity-80">Acciones Disponibles</CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-4 lg:p-6 pt-2 relative">
                <div className="space-y-4">
                  {stockEntry.workflow_state === 'Alistado' && (
                    <Button 
                      onClick={() => setRevisionModalOpen(true)} 
                      className="w-full bg-white text-primary hover:bg-white/90 h-14 font-black text-base shadow-xl group transition-all"
                      disabled={!!actionLoading}
                    >
                      <IconChecks className="mr-2 group-hover:scale-110 transition-transform" /> 
                      {t('inventory:movements.approve_revision')}
                    </Button>
                  )}

                  {stockEntry.workflow_state === 'Revisado' && (
                    <Button 
                      onClick={() => setDespachoModalOpen(true)} 
                      className="w-full bg-white text-primary hover:bg-white/90 h-14 font-black text-base shadow-xl group transition-all"
                      disabled={!!actionLoading}
                    >
                      <IconTruckDelivery className="mr-2 group-hover:scale-110 transition-transform" /> 
                      {t('inventory:movements.execute_despacho')}
                    </Button>
                  )}

                  {stockEntry.workflow_state === 'Despachado' && (
                    <Button 
                      onClick={() => setRecepcionModalOpen(true)} 
                      className="w-full bg-white text-primary hover:bg-white/90 h-14 font-black text-base shadow-xl group transition-all"
                      disabled={!!actionLoading}
                    >
                      <IconSignature className="mr-2 group-hover:scale-110 transition-transform" /> 
                      {t('inventory:movements.confirm_reception')}
                    </Button>
                  )}

                  {stockEntry.workflow_state === 'Recibido' && (
                    <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 sm:p-4 lg:p-6 text-center border border-white/20">
                      <div className="flex justify-center mb-3">
                        <div className="bg-white rounded-full p-2 text-primary">
                          <IconCheck size={24} stroke={4} />
                        </div>
                      </div>
                      <p className="font-black text-lg uppercase tracking-tight">{t('inventory:movements.flow_completed')}</p>
                      <p className="text-xs opacity-80 mt-1">{t('inventory:movements.stock_updated')}</p>
                    </div>
                  )}

                  {!['Alistado', 'Revisado', 'Despachado', 'Recibido'].includes(stockEntry.workflow_state as string) && (
                    <div className="p-4 text-center opacity-60 italic text-sm">
                      No hay acciones pendientes para el estado actual.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          MODALES PROFESIONALES DEL TEMPLATE (shadcn/ui Dialog)
          ═══════════════════════════════════════════════════════════ */}

      {/* ─── MODAL: APROBAR REVISIÓN ───────────────────────────────── */}
      <Dialog open={revisionModalOpen} onOpenChange={setRevisionModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IconChecks className="h-5 w-5 text-orange-500" />
              {t('inventory:movements.modal.revision.title')}
            </DialogTitle>
            <DialogDescription>
              {t('inventory:movements.modal.revision.description')}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="revisor" className="text-xs font-bold uppercase">{t('inventory:movements.modal.revision.revisor_label')}</Label>
              <Input
                id="revisor"
                placeholder={t('inventory:movements.modal.revision.revisor_placeholder')}
                value={revisionForm.revisor_name}
                onChange={(e) => setRevisionForm({ ...revisionForm, revisor_name: e.target.value })}
                className="h-11"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="canastilla" className="text-xs font-bold uppercase">{t('inventory:movements.modal.revision.canastilla_label')}</Label>
              <Input
                id="canastilla"
                placeholder={t('inventory:movements.modal.revision.canastilla_placeholder')}
                value={revisionForm.canastilla_no}
                onChange={(e) => setRevisionForm({ ...revisionForm, canastilla_no: e.target.value })}
                className="h-11"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="grid gap-2">
                <Label htmlFor="canastillas_qty" className="text-xs font-bold uppercase">{t('inventory:movements.modal.revision.canastillas')}</Label>
                <Input
                  id="canastillas_qty"
                  type="number"
                  min="0"
                  value={revisionForm.canastillas_qty}
                  onChange={(e) => setRevisionForm({ ...revisionForm, canastillas_qty: e.target.value })}
                  className="h-11"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bolsas_qty" className="text-xs font-bold uppercase">{t('inventory:movements.modal.revision.bolsas')}</Label>
                <Input
                  id="bolsas_qty"
                  type="number"
                  min="0"
                  value={revisionForm.bolsas_qty}
                  onChange={(e) => setRevisionForm({ ...revisionForm, bolsas_qty: e.target.value })}
                  className="h-11"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cajas_qty" className="text-xs font-bold uppercase">{t('inventory:movements.modal.revision.cajas')}</Label>
                <Input
                  id="cajas_qty"
                  type="number"
                  min="0"
                  value={revisionForm.cajas_qty}
                  onChange={(e) => setRevisionForm({ ...revisionForm, cajas_qty: e.target.value })}
                  className="h-11"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRevisionModalOpen(false)}>
              {t('inventory:movements.modal.revision.cancel')}
            </Button>
            <Button 
              onClick={handleApproveRevision}
              disabled={!revisionForm.revisor_name || !revisionForm.canastilla_no || !!actionLoading}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {actionLoading === 'revision' ? t('inventory:movements.modal.revision.processing') : t('inventory:movements.modal.revision.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: EJECUTAR DESPACHO ──────────────────────────────── */}
      <Dialog open={despachoModalOpen} onOpenChange={setDespachoModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IconTruckDelivery className="h-5 w-5 text-blue-500" />
              {t('inventory:movements.modal.despacho.title')}
            </DialogTitle>
            <DialogDescription>
              {t('inventory:movements.modal.despacho.description')}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <p className="text-sm text-amber-800 font-medium">
                {t('inventory:movements.modal.despacho.warning')}
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDespachoModalOpen(false)}>
              {t('inventory:movements.modal.despacho.cancel')}
            </Button>
            <Button 
              onClick={handleExecuteDespacho}
              disabled={!!actionLoading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {actionLoading === 'despacho' ? t('inventory:movements.modal.despacho.processing') : t('inventory:movements.modal.despacho.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: CONFIRMAR RECEPCIÓN ───────────────────────────── */}
      <Dialog open={recepcionModalOpen} onOpenChange={setRecepcionModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IconSignature className="h-5 w-5 text-green-500" />
              {t('inventory:movements.modal.recepcion.title')}
            </DialogTitle>
            <DialogDescription>
              {t('inventory:movements.modal.recepcion.description')}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="vendedor" className="text-xs font-bold uppercase">{t('inventory:movements.modal.recepcion.vendedor_label')}</Label>
              <Input
                id="vendedor"
                placeholder={t('inventory:movements.modal.recepcion.vendedor_placeholder')}
                value={recepcionForm.vendedor_name}
                onChange={(e) => setRecepcionForm({ ...recepcionForm, vendedor_name: e.target.value })}
                className="h-11"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRecepcionModalOpen(false)}>
              {t('inventory:movements.modal.recepcion.cancel')}
            </Button>
            <Button 
              onClick={handleConfirmRecepcion}
              disabled={!recepcionForm.vendedor_name || !!actionLoading}
              className="bg-green-600 hover:bg-green-700"
            >
              {actionLoading === 'recepcion' ? t('inventory:movements.modal.recepcion.processing') : t('inventory:movements.modal.recepcion.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </PageContainer>
  );
}
