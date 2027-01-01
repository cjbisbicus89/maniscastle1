'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  IconArrowLeft,
  IconBuildingFactory2,
  IconCheck,
  IconLoader2,
  IconShieldCheck,
  IconTruckDelivery,
} from '@tabler/icons-react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import productionManagementService from '@/features/produccion/services/production-management.service';
import relatedDataService from '@/features/produccion/services/related-data.service';
import ComprasRelatedSelect from '@/features/compras/components/RelatedSelect';

type QualityMode = 'MP' | 'PT';

export default function NuevaInspeccionUnificadaPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { i18n } = useTranslation(['common', 'purchases', 'production']);
  const isEnglish = (i18n.language || 'es').toLowerCase().startsWith('en');

  const fromPR = searchParams.get('from_pr');
  const fromWO = searchParams.get('from_wo');
  const tipoParam = (searchParams.get('tipo') || '').toLowerCase();

  const initialMode: QualityMode = fromWO
    ? 'PT'
    : fromPR
      ? 'MP'
      : tipoParam === 'pt'
        ? 'PT'
        : 'MP';

  const [mode, setMode] = useState<QualityMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estado para Entrada (Compras MP)
  const [mpData, setMpData] = useState({
    item_code: '',
    item_name: '',
    reference_name: fromPR || '',
    report_date: new Date().toISOString().split('T')[0],
    sample_size: 1,
    inspected_by: 'Administrator',
  });

  // Estado para Producto Terminado (Producción PT)
  const [ptData, setPtData] = useState({
    item_code: '',
    inspection_type: 'In Process' as 'In Process' | 'Outgoing',
    reference_type: fromWO ? 'Job Card' : 'Stock Entry',
    reference_name: fromWO || '',
    batch_no: '',
    sample_size: 1,
    status: 'Accepted' as 'Accepted' | 'Rejected',
    inspected_by: 'Administrator',
    report_date: new Date().toISOString().split('T')[0],
  });

  const [refOptions, setRefOptions] = useState<Array<{ name: string; label: string }>>([]);
  const [loadingRefs, setLoadingRefs] = useState(false);

  // Pre-llenado desde Recepción de Compra
  useEffect(() => {
    if (!fromPR) return;
    purchaseManagementService
      .prepareQualityInspectionFromReceipt(fromPR)
      .then((res) => {
        if (res.success && res.data) {
          const firstItem = res.data.items?.[0];
          setMpData((prev) => ({
            ...prev,
            reference_name: fromPR,
            item_code: firstItem?.item_code || prev.item_code,
            item_name: firstItem?.item_name || prev.item_name,
          }));
        }
      })
      .catch(() => {
        // Permite ingreso manual
      });
  }, [fromPR]);

  // Pre-llenado desde Orden de Fabricación
  useEffect(() => {
    if (!fromWO) return;
    productionManagementService
      .getWorkOrder(fromWO)
      .then((res) => {
        if (res.success && res.data) {
          setPtData((prev) => ({
            ...prev,
            item_code: res.data.production_item || prev.item_code,
            reference_type: 'Job Card',
            reference_name: fromWO,
          }));
        }
      })
      .catch(() => {
        // Permite ingreso manual
      });
  }, [fromWO]);

  // Cargar documentos de referencia para PT
  useEffect(() => {
    if (mode !== 'PT') return;
    let active = true;
    (async () => {
      try {
        setLoadingRefs(true);
        const res = await relatedDataService.getReferenceDocuments(ptData.reference_type);
        const rows: any[] = Array.isArray((res as any)?.data?.data)
          ? (res as any).data.data
          : Array.isArray(res?.data)
            ? (res.data as any)
            : [];
        if (!active) return;
        setRefOptions(
          rows.map((r) => {
            const detail =
              r.stock_entry_type || r.operation || r.customer_name || r.work_order || r.posting_date || '';
            return {
              name: r.name,
              label: detail ? `${r.name} — ${detail}` : r.name,
            };
          }),
        );
      } catch {
        if (active) setRefOptions([]);
      } finally {
        if (active) setLoadingRefs(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [mode, ptData.reference_type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'MP') {
      if (!mpData.item_code.trim()) {
        setError('Selecciona el producto / materia prima a inspeccionar.');
        return;
      }
      try {
        setLoading(true);
        const res = await purchaseManagementService.createQualityInspection({
          inspection_type: 'Incoming',
          reference_type: 'Purchase Receipt',
          reference_name: mpData.reference_name || '',
          item_code: mpData.item_code,
          item_name: mpData.item_name || mpData.item_code,
          report_date: mpData.report_date,
          sample_size: Number(mpData.sample_size || 1),
          inspected_by: mpData.inspected_by || 'Administrator',
          readings: [],
        });
        if (res.success) {
          toast.success('Inspección de entrada (MP) creada correctamente.');
          router.push('/dashboard/calidad?tab=mp');
        } else {
          setError(res.message || 'No se pudo crear la inspección.');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al crear inspección MP.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Modo PT
    if (!ptData.item_code.trim()) {
      setError('Selecciona el producto terminado a inspeccionar.');
      return;
    }
    try {
      setLoading(true);
      const res = await productionManagementService.createQualityInspectionPT({
        item_code: ptData.item_code,
        inspection_type: ptData.inspection_type,
        reference_type: ptData.reference_type,
        reference_name: ptData.reference_name || undefined,
        batch_no: ptData.batch_no || undefined,
        sample_size: Number(ptData.sample_size || 1),
        status: ptData.status,
        inspected_by: ptData.inspected_by || 'Administrator',
        report_date: ptData.report_date,
      } as any);
      if (res.success) {
        toast.success('Control de calidad de Producto Terminado creado correctamente.');
        router.push('/dashboard/calidad?tab=pt');
      } else {
        setError(res.message || 'No se pudo crear el control de calidad PT.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear inspección PT.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className="w-full min-w-0 space-y-4">
        {/* Encabezado */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard/calidad">
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <IconArrowLeft className="h-4 w-4" />
                {isEnglish ? 'Back' : 'Volver'}
              </Button>
            </Link>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
              <IconShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                {isEnglish ? 'New Quality Inspection' : 'Nueva Inspección de Calidad'}
              </h1>
            </div>
          </div>
        </div>

        {/* Selector de etapa (Entrada Compras MP vs Producto Terminado PT) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setMode('MP');
              setError(null);
            }}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
              mode === 'MP'
                ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/30 shadow-xs'
                : 'border-emerald-950/10 bg-white hover:border-emerald-300'
            }`}
          >
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                mode === 'MP' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <IconTruckDelivery className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-foreground">
                  {isEnglish ? 'Incoming Inspection (Purchases / MP)' : 'Entrada de Mercancía (Compras / MP)'}
                </span>
                {mode === 'MP' && (
                  <Badge className="bg-emerald-700 text-[10px] text-white">
                    {isEnglish ? '✓ Selected' : '✓ Seleccionado'}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {isEnglish
                  ? 'Inspect raw materials or supplier goods received via Purchase Receipt.'
                  : 'Revisión de materia prima o mercancía que llega del proveedor (Recepción de Compra).'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('PT');
              setError(null);
            }}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
              mode === 'PT'
                ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/30 shadow-xs'
                : 'border-emerald-950/10 bg-white hover:border-emerald-300'
            }`}
          >
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                mode === 'PT' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <IconBuildingFactory2 className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-foreground">
                  {isEnglish ? 'Finished Goods Inspection (Production / PT)' : 'Producto Terminado (Producción / PT)'}
                </span>
                {mode === 'PT' && (
                  <Badge className="bg-emerald-700 text-[10px] text-white">
                    {isEnglish ? '✓ Selected' : '✓ Seleccionado'}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {isEnglish
                  ? 'In-process or final quality check for toasted/packed batches before sales.'
                  : 'Control en planta o inspección final de sellado, peso y lote PT antes de despacho.'}
              </p>
            </div>
          </button>
        </div>

        {/* Layout 2 paneles (8 + 4) */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-8">
            <CardHeader className="border-b border-emerald-950/10 pb-4">
              <CardTitle className="text-base font-semibold">
                {mode === 'MP'
                  ? 'Datos de Inspección de Entrada (MP)'
                  : 'Datos de Inspección de Producto Terminado (PT)'}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              <form id="unified-quality-form" onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                {mode === 'MP' ? (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <ComprasRelatedSelect
                        entityType="item"
                        label="Producto / Materia Prima *"
                        value={mpData.item_code}
                        onChange={(val) =>
                          setMpData((prev) => ({ ...prev, item_code: val, item_name: val }))
                        }
                        placeholder="Buscar y seleccionar producto..."
                        required
                      />
                    </div>

                    <div className="md:col-span-2">
                      <ComprasRelatedSelect
                        entityType="purchase-receipt"
                        label="Recepción de Compra (Referencia)"
                        value={mpData.reference_name}
                        onChange={(val) =>
                          setMpData((prev) => ({ ...prev, reference_name: val }))
                        }
                        placeholder="Seleccionar Recepción de Compra..."
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mp-date">Fecha del Reporte *</Label>
                      <Input
                        id="mp-date"
                        type="date"
                        value={mpData.report_date}
                        onChange={(e) =>
                          setMpData((prev) => ({ ...prev, report_date: e.target.value }))
                        }
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="mp-sample">Tamaño de Muestra *</Label>
                      <NumberInput
                        id="mp-sample"
                        min={1}
                        value={mpData.sample_size}
                        onChange={(val) =>
                          setMpData((prev) => ({ ...prev, sample_size: Number(val || 1) }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="mp-inspector">Inspeccionado Por</Label>
                      <Input
                        id="mp-inspector"
                        value={mpData.inspected_by}
                        onChange={(e) =>
                          setMpData((prev) => ({ ...prev, inspected_by: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                      <ComprasRelatedSelect
                        entityType="item"
                        label="Producto Terminado (Ítem) *"
                        value={ptData.item_code}
                        onChange={(val) =>
                          setPtData((prev) => ({ ...prev, item_code: val }))
                        }
                        placeholder="Buscar y seleccionar producto terminado..."
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pt-type">Tipo de Inspección *</Label>
                      <select
                        id="pt-type"
                        value={ptData.inspection_type}
                        onChange={(e) =>
                          setPtData((prev) => ({
                            ...prev,
                            inspection_type: e.target.value as 'In Process' | 'Outgoing',
                          }))
                        }
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="In Process">En Proceso de Planta</option>
                        <option value="Outgoing">Salida / Despacho PT</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pt-ref-type">Tipo de Referencia</Label>
                      <select
                        id="pt-ref-type"
                        value={ptData.reference_type}
                        onChange={(e) =>
                          setPtData((prev) => ({
                            ...prev,
                            reference_type: e.target.value,
                            reference_name: '',
                          }))
                        }
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="Stock Entry">Movimiento de Inventario</option>
                        <option value="Job Card">Tarjeta de Trabajo</option>
                        <option value="Delivery Note">Nota de Entrega</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pt-ref-name">Documento de Referencia</Label>
                      <select
                        id="pt-ref-name"
                        value={ptData.reference_name}
                        onChange={(e) =>
                          setPtData((prev) => ({ ...prev, reference_name: e.target.value }))
                        }
                        disabled={loadingRefs}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="">
                          {loadingRefs ? 'Cargando referencias...' : 'Seleccionar documento (opcional)...'}
                        </option>
                        {refOptions.map((opt) => (
                          <option key={opt.name} value={opt.name}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pt-batch">Lote PT (Opcional)</Label>
                      <Input
                        id="pt-batch"
                        value={ptData.batch_no}
                        onChange={(e) =>
                          setPtData((prev) => ({ ...prev, batch_no: e.target.value }))
                        }
                        placeholder="Ej: LOTE-PT-001"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pt-sample">Tamaño de Muestra</Label>
                      <NumberInput
                        id="pt-sample"
                        min={1}
                        value={ptData.sample_size}
                        onChange={(val) =>
                          setPtData((prev) => ({ ...prev, sample_size: Number(val || 1) }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pt-status">Resultado de Inspección</Label>
                      <select
                        id="pt-status"
                        value={ptData.status}
                        onChange={(e) =>
                          setPtData((prev) => ({
                            ...prev,
                            status: e.target.value as 'Accepted' | 'Rejected',
                          }))
                        }
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="Accepted">{isEnglish ? 'Approved' : 'Aprobada'}</option>
                        <option value="Rejected">{isEnglish ? 'Rejected' : 'Rechazada'}</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pt-date">Fecha de Reporte *</Label>
                      <Input
                        id="pt-date"
                        type="date"
                        value={ptData.report_date}
                        onChange={(e) =>
                          setPtData((prev) => ({ ...prev, report_date: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-emerald-950/10 pt-4">
                  <Link href="/dashboard/calidad">
                    <Button type="button" variant="outline" disabled={loading}>
                      Cancelar
                    </Button>
                  </Link>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800"
                  >
                    {loading ? (
                      <>
                        <IconLoader2 className="h-4 w-4 animate-spin" />
                        Guardando...
                      </>
                    ) : (
                      <>
                        <IconCheck className="h-4 w-4" />
                        {mode === 'MP' ? 'Crear Inspección MP' : 'Crear Inspección PT'}
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Panel lateral de resumen en vivo */}
          <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-4 lg:sticky lg:top-4">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 pb-3.5">
              <CardTitle className="text-sm font-semibold">Resumen en Vivo</CardTitle>
              <Badge
                variant="outline"
                className={
                  mode === 'MP'
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }
              >
                {mode === 'MP' ? 'Entrada (MP)' : 'Producto Terminado (PT)'}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 pt-4 text-xs">
              <div className="flex justify-between gap-2 border-b border-emerald-950/5 pb-2">
                <span className="text-muted-foreground">Producto:</span>
                <span className="font-semibold text-right text-foreground">
                  {(mode === 'MP' ? mpData.item_code : ptData.item_code) || 'Sin seleccionar'}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-emerald-950/5 pb-2">
                <span className="text-muted-foreground">Referencia:</span>
                <span className="font-medium text-right text-foreground">
                  {(mode === 'MP' ? mpData.reference_name : ptData.reference_name) || 'Opcional'}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-emerald-950/5 pb-2">
                <span className="text-muted-foreground">Muestra:</span>
                <span className="font-semibold tabular-nums text-foreground">
                  {mode === 'MP' ? mpData.sample_size : ptData.sample_size} und.
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Fecha:</span>
                <span className="font-medium tabular-nums text-foreground">
                  {mode === 'MP' ? mpData.report_date : ptData.report_date}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}
