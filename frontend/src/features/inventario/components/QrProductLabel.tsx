'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { generateCode128Svg, sanitizeBarcodeValue } from '@/lib/code128';
import { fetchClient } from '@/lib/api/fetch-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  IconDownload,
  IconMinus,
  IconPackage,
  IconPlus,
  IconPrinter,
  IconBarcode,
  IconRefresh,
  IconScan,
  IconUser,
} from '@tabler/icons-react';

export interface QrStockLookupData {
  itemCode: string;
  itemName: string;
  stockUom: string;
  hasBatchNo: boolean;
  batchNo: string | null;
  batchQty: number | null;
  batchExpiryDate: string | null;
  batchDisabled: boolean;
  warehouse: string | null;
  warehouseStock: number;
  totalStock: number;
  warehouses: Array<{ warehouse: string; actualQty: number }>;
  batches: Array<{ batchNo: string; qty: number; expiryDate: string | null }>;
  clientLabel: string | null;
}

interface QrProductLabelProps {
  itemCode: string;
  itemName?: string;
  batchNo?: string;
  warehouse?: string;
  defaultClient?: string;
  quantity?: number;
}

function sanitizeQrToken(value?: string | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[|:\r\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

/**
 * Construye una cadena QR compacta ASCII 100% compatible con lectores láser 2D USB/Bluetooth
 * en teclados ES-LATAM (sin llaves ni comillas) y cámaras móviles.
 */
export function buildManisCastleQrPayload(params: {
  itemCode: string;
  batchNo?: string;
  warehouse?: string;
  clientLabel?: string;
}): string {
  const parts = [`MC`, `ITEM:${sanitizeQrToken(params.itemCode)}`];
  if (params.batchNo?.trim()) parts.push(`LOT:${sanitizeQrToken(params.batchNo)}`);
  if (params.warehouse?.trim()) parts.push(`WH:${sanitizeQrToken(params.warehouse)}`);
  if (params.clientLabel?.trim()) parts.push(`CLI:${sanitizeQrToken(params.clientLabel)}`);
  return parts.join('|');
}

export function QrProductLabel({
  itemCode,
  itemName,
  batchNo,
  warehouse,
  defaultClient = '',
}: QrProductLabelProps) {
  const [clientLabel, setClientLabel] = useState<string>(defaultClient);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [stockInfo, setStockInfo] = useState<QrStockLookupData | null>(null);
  const [loadingStock, setLoadingStock] = useState<boolean>(false);

  // Estado del Modal Lector Láser (+ / - Stock en Lote)
  const [scannerOpen, setScannerOpen] = useState<boolean>(false);
  const [scanInput, setScanInput] = useState<string>('');
  const [scanData, setScanData] = useState<QrStockLookupData | null>(null);
  const [scanLoading, setScanLoading] = useState<boolean>(false);
  const [operation, setOperation] = useState<'add' | 'subtract'>('add');
  const [moveQty, setMoveQty] = useState<string>('1');
  const [moveWarehouse, setMoveWarehouse] = useState<string>(warehouse || '');
  const [moveBatchNo, setMoveBatchNo] = useState<string>(batchNo || '');
  const [moveReason, setMoveReason] = useState<string>('');
  const [submittingMove, setSubmittingMove] = useState<boolean>(false);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const qrPayload = useMemo(
    () => sanitizeBarcodeValue(batchNo?.trim() || itemCode),
    [itemCode, batchNo],
  );

  // Generar Código de Barras vectorial Code 128 (ISO/IEC 15417) legible por pistolas láser 1D/2D
  useEffect(() => {
    if (!itemCode && !batchNo) {
      setQrSvg('');
      return;
    }
    setQrSvg(
      generateCode128Svg(qrPayload, {
        barWidth: 2.5,
        barHeight: 88,
        showText: true,
        fontSize: 17,
      }),
    );
  }, [qrPayload, itemCode, batchNo]);

  const fetchLiveStock = useCallback(async () => {
    if (!itemCode) return;
    setLoadingStock(true);
    try {
      const qs = new URLSearchParams();
      qs.set('item_code', itemCode);
      if (batchNo) qs.set('batch_no', batchNo);
      if (warehouse) qs.set('warehouse', warehouse);
      const res = await fetchClient<any>(`/inventory/qr/lookup?${qs.toString()}`);
      if (res?.data) {
        setStockInfo(res.data);
      }
    } catch {
      // No interrumpir el formulario si falla la consulta de stock
    } finally {
      setLoadingStock(false);
    }
  }, [itemCode, batchNo, warehouse]);

  useEffect(() => {
    fetchLiveStock();
  }, [fetchLiveStock]);

  const handleDownloadPng = async () => {
    try {
      const svgStr = generateCode128Svg(qrPayload, {
        barWidth: 3,
        barHeight: 110,
        showText: true,
        fontSize: 18,
      });
      const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('svg load error'));
        img.src = svgUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(img.width || 640, 640);
      canvas.height = Math.max(img.height || 180, 180);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      URL.revokeObjectURL(svgUrl);
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const safeClient = sanitizeQrToken(clientLabel).replace(/\s+/g, '-') || 'general';
      link.href = dataUrl;
      link.download = `BARRAS-${qrPayload}-${safeClient}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('Código de barras (Code 128) descargado en alta resolución (PNG)');
    } catch {
      toast.error('No se pudo generar la imagen PNG del código de barras');
    }
  };

  const handlePrintThermalLabel = () => {
    if (!qrSvg) {
      toast.error('El código de barras aún se está generando');
      return;
    }
    const win = window.open('', '_blank', 'width=520,height=420');
    if (!win) {
      toast.error('Permite las ventanas emergentes para imprimir la etiqueta QR');
      return;
    }

    const escapeHtml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const safeTitle = escapeHtml(itemName || itemCode);
    const safeCode = escapeHtml(itemCode);
    const safeBatch = escapeHtml(batchNo || 'Sin lote asignado');
    const safeWh = escapeHtml(warehouse || 'General');
    const safeClient = escapeHtml(clientLabel.trim() || 'Etiqueta Estándar');
    const safePayload = escapeHtml(qrPayload);

    win.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Etiqueta Código de Barras - ${safeCode}</title>
  <style>
    @page { size: 105mm 70mm; margin: 3mm; }
    * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, Arial, Helvetica, sans-serif; }
    body { margin: 0; padding: 6px; background: #fff; color: #0f172a; }
    .label {
      position: relative;
      overflow: hidden;
      width: 98mm;
      border: 1.5px solid #0f172a;
      border-radius: 8px;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: #fff;
    }
    .wm {
      position: absolute;
      right: 8px;
      bottom: 6px;
      width: 44mm;
      opacity: 0.11;
      filter: grayscale(100%);
      pointer-events: none;
      z-index: 0;
    }
    .header-row {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1.5px solid #0f172a;
      padding-bottom: 4px;
    }
    .brand { font-size: 10.5px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; color: #0f172a; }
    .std { font-size: 9px; font-weight: 700; letter-spacing: 0.8px; color: #334155; }
    .qr-box {
      position: relative;
      z-index: 1;
      width: 100%;
      min-height: 28mm;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 4px 6px;
    }
    .qr-box svg { width: 100%; height: auto; max-height: 30mm; display: block; shape-rendering: crispEdges; }
    .info { position: relative; z-index: 1; flex: 1; min-width: 0; }
    .item { font-size: 12px; font-weight: 800; line-height: 1.25; margin-bottom: 4px; color: #000; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 8px; font-size: 9.5px; line-height: 1.35; }
    .meta strong { font-weight: 700; }
    .client { margin-top: 5px; padding: 2px 6px; border: 1px solid #0f172a; border-radius: 4px; font-size: 9px; font-weight: 700; display: inline-block; background: rgba(255,255,255,0.9); }
    .raw { margin-top: 4px; font-size: 10px; font-weight: 800; letter-spacing: 1.8px; color: #0f172a; }
  </style>
</head>
<body>
  <div class="label">
    <img src="${window.location.origin}/manis-castle-logo.png" alt="" class="wm" />
    <div class="header-row">
      <div class="brand">MANI'S CASTLE S.A.S. · CONTROL DE LOTES</div>
      <div class="std">CODE 128</div>
    </div>
    <div class="qr-box">${qrSvg}</div>
    <div class="info">
      <div class="item">${safeTitle}</div>
      <div class="meta">
        <div><strong>SKU:</strong> ${safeCode}</div>
        <div><strong>Lote:</strong> ${safeBatch}</div>
        <div><strong>Bodega:</strong> ${safeWh}</div>
        <div><strong>Destino:</strong> ${safeClient}</div>
      </div>
      <div class="raw">${safePayload}</div>
    </div>
  </div>
  <script>
    window.onload = function() {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`);
    win.document.close();
  };

  const openScannerModal = () => {
    setScannerOpen(true);
    setScanInput(qrPayload);
    setScanData(stockInfo);
    setMoveWarehouse(stockInfo?.warehouse || warehouse || '');
    setMoveBatchNo(stockInfo?.batchNo || batchNo || '');
    setMoveQty('1');
    setMoveReason('');
    setTimeout(() => scanInputRef.current?.focus(), 120);
  };

  const handleLookupScan = async (codeOverride?: string) => {
    const targetCode = (codeOverride ?? scanInput).trim();
    if (!targetCode) {
      toast.error('Escanea o ingresa un código de barras');
      return;
    }
    setScanLoading(true);
    try {
      const res = await fetchClient<any>(
        `/inventory/qr/lookup?code=${encodeURIComponent(targetCode)}`,
      );
      if (res?.data) {
        const d: QrStockLookupData = res.data;
        setScanData(d);
        setMoveWarehouse(d.warehouse || d.warehouses[0]?.warehouse || warehouse || '');
        setMoveBatchNo(d.batchNo || d.batches[0]?.batchNo || '');
        toast.success(`Producto identificado: ${d.itemName} (Stock total: ${d.totalStock})`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'No se encontró información para el código escaneado');
    } finally {
      setScanLoading(false);
    }
  };

  const handleApplyStockMovement = async () => {
    if (!scanData) return;
    const qtyNum = Number(moveQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      toast.error('Ingresa una cantidad válida mayor a 0');
      return;
    }
    if (!moveWarehouse.trim()) {
      toast.error('Selecciona una bodega');
      return;
    }
    setSubmittingMove(true);
    try {
      const res = await fetchClient<any>('/inventory/qr/movement', {
        method: 'POST',
        body: JSON.stringify({
          itemCode: scanData.itemCode,
          warehouse: moveWarehouse.trim(),
          batchNo: moveBatchNo.trim() || undefined,
          quantity: qtyNum,
          operation,
          clientLabel: scanData.clientLabel || clientLabel || undefined,
          reason: moveReason.trim() || undefined,
        }),
      });
      toast.success(res?.message || 'Stock actualizado en el sistema correctamente');
      if (res?.data?.stock) {
        setScanData(res.data.stock);
        if (res.data.stock.itemCode === itemCode) {
          setStockInfo(res.data.stock);
        }
      }
      setMoveReason('');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo aplicar el movimiento de stock');
    } finally {
      setSubmittingMove(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-emerald-200/80 bg-white p-4 shadow-xs dark:bg-card">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        {/* Etiqueta Código de Barras (Code 128) de formato amplio con marca de agua corporativa y tipografía de alta legibilidad */}
        <div className="relative flex w-full shrink-0 flex-col items-center overflow-hidden rounded-xl border-2 border-slate-900 bg-white px-4 py-3 shadow-xs lg:w-[360px] xl:w-[400px]">
          <img
            src="/manis-castle-logo.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-3 -bottom-3 w-36 select-none opacity-[0.10] grayscale"
          />
          <div className="relative z-10 mb-2 flex w-full items-center justify-between border-b border-slate-200 pb-1.5">
            <div className="flex items-center gap-1.5">
              <img src="/manis-castle-logo.png" alt="Mani's Castle" className="h-5 w-auto object-contain" />
              <span className="text-[10px] font-extrabold tracking-widest text-slate-800 uppercase">
                Mani&apos;s Castle
              </span>
            </div>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-700">
              CODE 128
            </span>
          </div>
          {qrSvg ? (
            <div
              className="relative z-10 flex min-h-[112px] w-full items-center justify-center rounded-md border border-slate-100 bg-white px-2 py-1 [&>svg]:h-auto [&>svg]:max-h-[120px] [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          ) : (
            <div className="relative z-10 flex h-[112px] w-full items-center justify-center bg-muted/30">
              <IconBarcode className="h-10 w-10 text-muted-foreground" />
            </div>
          )}
          <div className="relative z-10 mt-2 flex w-full flex-col items-center border-t border-slate-100 pt-1.5 text-center">
            <span className="text-sm font-extrabold tracking-[0.18em] text-slate-950">
              {itemCode}
            </span>
            {batchNo && (
              <span className="mt-0.5 text-[11px] font-semibold tracking-[0.12em] text-emerald-800">
                LOTE: {batchNo}
              </span>
            )}
          </div>
        </div>

        {/* Información personalizada del cliente + stock en vivo + acciones */}
        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-foreground">
                  Etiqueta Código de Barras Personalizada (Láser / Térmica)
                </p>
                <Badge
                  variant="outline"
                  className="border-emerald-300 bg-emerald-50 text-[10px] font-semibold text-emerald-800"
                >
                  Nivel H · Alto Contraste
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Legible por pistolas láser 2D, impresoras térmicas y cámaras. Permite consultar stock
                y sumar o restar unidades al lote.
              </p>
            </div>

            {/* Indicador de Stock en Tiempo Real */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={`gap-1 text-xs font-semibold ${
                  (stockInfo?.totalStock ?? 0) > 0
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                <IconPackage className="h-3.5 w-3.5" />
                {loadingStock
                  ? 'Consultando stock...'
                  : `Stock actual: ${stockInfo?.totalStock ?? 0} ${stockInfo?.stockUom || ''}`}
              </Badge>
              {batchNo && stockInfo?.batchQty !== null && stockInfo?.batchQty !== undefined && (
                <Badge
                  variant="outline"
                  className="border-blue-300 bg-blue-50 text-xs font-semibold text-blue-900"
                >
                  Lote {batchNo}: {stockInfo.batchQty}
                </Badge>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={fetchLiveStock}
                disabled={loadingStock}
                title="Actualizar stock en tiempo real"
              >
                <IconRefresh className={`h-3.5 w-3.5 ${loadingStock ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>

          {/* Personalización por Cliente individual */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-[11px] font-medium text-muted-foreground">
                Cliente individual (se codifica dentro del QR)
              </Label>
              <div className="relative">
                <IconUser className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  value={clientLabel}
                  onChange={(e) => setClientLabel(e.target.value)}
                  placeholder="Ej: Supermercado El Roble / Cliente Juan..."
                  className="h-9 bg-white pl-8 text-xs dark:bg-background"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-medium text-muted-foreground">
                Trama codificada para lector láser
              </Label>
              <div className="flex h-9 items-center truncate rounded-md border bg-muted/40 px-2.5 font-mono text-[11px] text-foreground">
                <span className="truncate select-all" title={qrPayload}>
                  {qrPayload}
                </span>
              </div>
            </div>
          </div>

          {/* Botones de acción */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs"
              onClick={handlePrintThermalLabel}
            >
              <IconPrinter className="h-3.5 w-3.5" />
              Imprimir Etiqueta
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs"
              onClick={handleDownloadPng}
            >
              <IconDownload className="h-3.5 w-3.5" />
              Descargar PNG
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800"
              onClick={openScannerModal}
            >
              <IconScan className="h-3.5 w-3.5" />
              Lector de Barras (+ / - Lote)
            </Button>
          </div>
        </div>
      </div>

      {/* Modal Profesional: Lector de Código de Barras + Sumar / Restar Stock en Lote */}
      <Dialog open={scannerOpen} onOpenChange={setScannerOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IconScan className="h-5 w-5 text-emerald-700" />
              Lector de Código de Barras · Control de Stock y Lotes
            </DialogTitle>
            <DialogDescription>
              Escanea la etiqueta con tu pistola láser (o presiona Enter) para consultar existencias
              en vivo y sumar o restar unidades al lote en el sistema.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            {/* Input preparado para lector láser HID (captura Enter automático) */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Código de Barras (Code 128) escaneado</Label>
              <div className="flex gap-2">
                <Input
                  ref={scanInputRef}
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLookupScan();
                    }
                  }}
                  placeholder="Pasa el lector láser sobre el QR..."
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={scanLoading}
                  onClick={() => handleLookupScan()}
                >
                  {scanLoading ? 'Buscando...' : 'Consultar'}
                </Button>
              </div>
            </div>

            {/* Panel de existencias en vivo */}
            {scanData && (
              <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">{scanData.itemName}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {scanData.itemCode}
                      {scanData.clientLabel ? ` · Cliente: ${scanData.clientLabel}` : ''}
                    </p>
                  </div>
                  <Badge className="bg-emerald-700 text-white">
                    Total: {scanData.totalStock} {scanData.stockUom}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border bg-white p-2">
                    <span className="text-[10px] uppercase text-muted-foreground">
                      Stock en Bodega
                    </span>
                    <p className="text-base font-bold text-emerald-950">
                      {scanData.warehouseStock} {scanData.stockUom}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {scanData.warehouse || 'Sin bodega'}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-white p-2">
                    <span className="text-[10px] uppercase text-muted-foreground">
                      Stock del Lote
                    </span>
                    <p className="text-base font-bold text-blue-900">
                      {scanData.batchQty !== null ? `${scanData.batchQty} ${scanData.stockUom}` : 'N/A'}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {scanData.batchNo
                        ? `${scanData.batchNo}${scanData.batchExpiryDate ? ` · Vence ${scanData.batchExpiryDate}` : ''}`
                        : 'Sin lote seleccionado'}
                    </p>
                  </div>
                </div>

                {/* Selector Sumar (+) / Restar (-) */}
                <div className="grid grid-cols-2 gap-2 rounded-lg border bg-white p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={operation === 'add' ? 'default' : 'ghost'}
                    className={
                      operation === 'add'
                        ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                        : 'text-muted-foreground'
                    }
                    onClick={() => setOperation('add')}
                  >
                    <IconPlus className="mr-1.5 h-4 w-4" />
                    Sumar al Lote (+)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={operation === 'subtract' ? 'default' : 'ghost'}
                    className={
                      operation === 'subtract'
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'text-muted-foreground'
                    }
                    onClick={() => setOperation('subtract')}
                  >
                    <IconMinus className="mr-1.5 h-4 w-4" />
                    Restar del Lote (-)
                  </Button>
                </div>

                {/* Campos del movimiento */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Cantidad ({scanData.stockUom})</Label>
                    <Input
                      type="number"
                      min="0.01"
                      step="any"
                      value={moveQty}
                      onChange={(e) => setMoveQty(e.target.value)}
                      className="h-9 bg-white text-sm font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Bodega</Label>
                    <Input
                      value={moveWarehouse}
                      onChange={(e) => setMoveWarehouse(e.target.value)}
                      placeholder="Nombre bodega"
                      className="h-9 bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">
                      Lote {scanData.hasBatchNo ? '*' : '(opcional)'}
                    </Label>
                    <Input
                      value={moveBatchNo}
                      onChange={(e) => setMoveBatchNo(e.target.value)}
                      placeholder="Ej: LOTE-2026-01"
                      className="h-9 bg-white font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">Motivo / Nota (opcional)</Label>
                  <Input
                    value={moveReason}
                    onChange={(e) => setMoveReason(e.target.value)}
                    placeholder={
                      operation === 'add'
                        ? 'Ej: Ingreso por recepción / ajuste positivo'
                        : 'Ej: Despacho a cliente / consumo planta'
                    }
                    className="h-9 bg-white text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setScannerOpen(false)}>
              Cerrar
            </Button>
            {scanData && (
              <Button
                type="button"
                disabled={submittingMove}
                className={
                  operation === 'add'
                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                    : 'bg-red-600 text-white hover:bg-red-700'
                }
                onClick={handleApplyStockMovement}
              >
                {submittingMove
                  ? 'Aplicando...'
                  : operation === 'add'
                    ? `Confirmar Ingreso (+${moveQty || 0})`
                    : `Confirmar Salida (-${moveQty || 0})`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * Botón independiente "Lector de Barras (+ / - Lote)" reutilizable en Stock Actual, Lotes PT y cualquier módulo de bodega.
 */
export function QrScannerDialogButton({
  onStockUpdated,
  label = 'Lector de Barras (+ / - Lote)',
}: {
  onStockUpdated?: () => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanData, setScanData] = useState<QrStockLookupData | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [operation, setOperation] = useState<'add' | 'subtract'>('add');
  const [moveQty, setMoveQty] = useState('1');
  const [moveWarehouse, setMoveWarehouse] = useState('');
  const [moveBatchNo, setMoveBatchNo] = useState('');
  const [moveReason, setMoveReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openModal = () => {
    setOpen(true);
    setScanInput('');
    setScanData(null);
    setMoveQty('1');
    setMoveReason('');
    setTimeout(() => inputRef.current?.focus(), 120);
  };

  const handleLookup = async (override?: string) => {
    const code = (override ?? scanInput).trim();
    if (!code) {
      toast.error('Escanea un código de barras o ingresa un código de producto o lote');
      return;
    }
    setScanLoading(true);
    try {
      const res = await fetchClient<any>(`/inventory/qr/lookup?code=${encodeURIComponent(code)}`);
      if (res?.data) {
        const d: QrStockLookupData = res.data;
        setScanData(d);
        setMoveWarehouse(d.warehouse || d.warehouses[0]?.warehouse || '');
        setMoveBatchNo(d.batchNo || d.batches[0]?.batchNo || '');
        toast.success(`Identificado: ${d.itemName} (Stock total: ${d.totalStock})`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'No se encontró producto o lote para ese código');
    } finally {
      setScanLoading(false);
    }
  };

  const handleApply = async () => {
    if (!scanData) return;
    const qtyNum = Number(moveQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      toast.error('Ingresa una cantidad mayor a 0');
      return;
    }
    if (!moveWarehouse.trim()) {
      toast.error('Indica la bodega para aplicar el movimiento');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetchClient<any>('/inventory/qr/movement', {
        method: 'POST',
        body: JSON.stringify({
          itemCode: scanData.itemCode,
          warehouse: moveWarehouse.trim(),
          batchNo: moveBatchNo.trim() || undefined,
          quantity: qtyNum,
          operation,
          clientLabel: scanData.clientLabel || undefined,
          reason: moveReason.trim() || undefined,
        }),
      });
      toast.success(res?.message || 'Movimiento aplicado en el sistema');
      if (res?.data?.stock) {
        setScanData(res.data.stock);
      }
      setMoveReason('');
      onStockUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo aplicar el movimiento');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="gap-1.5 border-emerald-300 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100"
        onClick={openModal}
      >
        <IconScan className="h-4 w-4" />
        {label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IconScan className="h-5 w-5 text-emerald-700" />
              Lector de Código de Barras · Stock y Lotes
            </DialogTitle>
            <DialogDescription>
              Pasa la pistola láser sobre el código de barras (o escribe el código de producto/lote y pulsa
              Enter) para consultar existencias y sumar o restar en el sistema.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Código de Barras / Producto / Lote</Label>
              <div className="flex gap-2">
                <Input
                  ref={inputRef}
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLookup();
                    }
                  }}
                  placeholder="Pasa el lector de barras o escribe el código..."
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={scanLoading}
                  onClick={() => handleLookup()}
                >
                  {scanLoading ? 'Buscando...' : 'Consultar'}
                </Button>
              </div>
            </div>

            {scanData && (
              <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">{scanData.itemName}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {scanData.itemCode}
                      {scanData.clientLabel ? ` · Cliente: ${scanData.clientLabel}` : ''}
                    </p>
                  </div>
                  <Badge className="bg-emerald-700 text-white">
                    Total: {scanData.totalStock} {scanData.stockUom}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border bg-white p-2">
                    <span className="text-[10px] uppercase text-muted-foreground">Stock en Bodega</span>
                    <p className="text-base font-bold text-emerald-950">
                      {scanData.warehouseStock} {scanData.stockUom}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {scanData.warehouse || 'Sin bodega'}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-white p-2">
                    <span className="text-[10px] uppercase text-muted-foreground">Stock del Lote</span>
                    <p className="text-base font-bold text-blue-900">
                      {scanData.batchQty !== null ? `${scanData.batchQty} ${scanData.stockUom}` : 'N/A'}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {scanData.batchNo
                        ? `${scanData.batchNo}${scanData.batchExpiryDate ? ` · Vence ${scanData.batchExpiryDate}` : ''}`
                        : 'Sin lote seleccionado'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg border bg-white p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={operation === 'add' ? 'default' : 'ghost'}
                    className={
                      operation === 'add'
                        ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                        : 'text-muted-foreground'
                    }
                    onClick={() => setOperation('add')}
                  >
                    <IconPlus className="mr-1.5 h-4 w-4" />
                    Sumar al Lote (+)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={operation === 'subtract' ? 'default' : 'ghost'}
                    className={
                      operation === 'subtract'
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'text-muted-foreground'
                    }
                    onClick={() => setOperation('subtract')}
                  >
                    <IconMinus className="mr-1.5 h-4 w-4" />
                    Restar del Lote (-)
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Cantidad ({scanData.stockUom})</Label>
                    <Input
                      type="number"
                      min="0.01"
                      step="any"
                      value={moveQty}
                      onChange={(e) => setMoveQty(e.target.value)}
                      className="h-9 bg-white text-sm font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Bodega</Label>
                    <Input
                      value={moveWarehouse}
                      onChange={(e) => setMoveWarehouse(e.target.value)}
                      placeholder="Nombre bodega"
                      className="h-9 bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">
                      Lote {scanData.hasBatchNo ? '*' : '(opcional)'}
                    </Label>
                    <Input
                      value={moveBatchNo}
                      onChange={(e) => setMoveBatchNo(e.target.value)}
                      placeholder="Ej: LOTE-2026-01"
                      className="h-9 bg-white font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">Motivo / Nota (opcional)</Label>
                  <Input
                    value={moveReason}
                    onChange={(e) => setMoveReason(e.target.value)}
                    placeholder={
                      operation === 'add'
                        ? 'Ej: Ingreso a bodega por QR'
                        : 'Ej: Despacho / salida de lote por QR'
                    }
                    className="h-9 bg-white text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cerrar
            </Button>
            {scanData && (
              <Button
                type="button"
                disabled={submitting}
                className={
                  operation === 'add'
                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                    : 'bg-red-600 text-white hover:bg-red-700'
                }
                onClick={handleApply}
              >
                {submitting
                  ? 'Aplicando...'
                  : operation === 'add'
                    ? `Confirmar Ingreso (+${moveQty || 0})`
                    : `Confirmar Salida (-${moveQty || 0})`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
