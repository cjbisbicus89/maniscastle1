'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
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
  IconQrcode,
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
    () =>
      buildManisCastleQrPayload({
        itemCode,
        batchNo,
        warehouse,
        clientLabel,
      }),
    [itemCode, batchNo, warehouse, clientLabel],
  );

  // Generar SVG vectorial de alto contraste (Negro #000000 sobre Blanco #FFFFFF, nivel H, margen 4)
  useEffect(() => {
    let active = true;
    if (!itemCode) {
      setQrSvg('');
      return;
    }
    QRCode.toString(qrPayload, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 4,
      width: 170,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });

    return () => {
      active = false;
    };
  }, [qrPayload, itemCode]);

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
      const dataUrl = await QRCode.toDataURL(qrPayload, {
        errorCorrectionLevel: 'H',
        margin: 4,
        width: 600,
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      });
      const link = document.createElement('a');
      const safeClient = sanitizeQrToken(clientLabel).replace(/\s+/g, '-') || 'general';
      link.href = dataUrl;
      link.download = `QR-${itemCode}${batchNo ? `-${batchNo}` : ''}-${safeClient}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('Código QR descargado en alta resolución (PNG)');
    } catch {
      toast.error('No se pudo generar la imagen PNG del código QR');
    }
  };

  const handlePrintThermalLabel = () => {
    if (!qrSvg) {
      toast.error('El código QR aún se está generando');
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
  <title>Etiqueta QR - ${safeCode}</title>
  <style>
    @page { size: 100mm 62mm; margin: 3mm; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
    body { margin: 0; padding: 8px; background: #fff; color: #000; }
    .label {
      width: 94mm;
      border: 1.5px solid #000;
      border-radius: 6px;
      padding: 6px 8px;
      display: flex;
      align-items: center;
      gap: 8px;
      background: #fff;
    }
    .qr-box {
      width: 34mm;
      height: 34mm;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #fff;
    }
    .qr-box svg { width: 100%; height: 100%; display: block; shape-rendering: crispEdges; }
    .info { flex: 1; min-width: 0; }
    .brand { font-size: 10px; font-weight: 900; letter-spacing: 0.8px; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 2px; margin-bottom: 4px; }
    .item { font-size: 11px; font-weight: 800; line-height: 1.2; margin-bottom: 3px; }
    .meta { font-size: 9px; line-height: 1.35; }
    .meta strong { font-weight: 700; }
    .client { margin-top: 4px; padding: 2px 4px; border: 1px solid #000; font-size: 9px; font-weight: 700; display: inline-block; }
    .raw { margin-top: 4px; font-family: monospace; font-size: 7px; color: #333; word-break: break-all; }
  </style>
</head>
<body>
  <div class="label">
    <div class="qr-box">${qrSvg}</div>
    <div class="info">
      <div class="brand">MANI'S CASTLE · CONTROL DE LOTES</div>
      <div class="item">${safeTitle}</div>
      <div class="meta">
        <div><strong>Código:</strong> ${safeCode}</div>
        <div><strong>Lote:</strong> ${safeBatch}</div>
        <div><strong>Bodega:</strong> ${safeWh}</div>
      </div>
      <div class="client">Cliente: ${safeClient}</div>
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
      toast.error('Escanea o ingresa un código QR');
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
        {/* Código QR vectorial de alto contraste (100% legible por láser e impresoras) */}
        <div className="flex shrink-0 flex-col items-center gap-1.5 rounded-lg border-2 border-black bg-white p-2.5">
          {qrSvg ? (
            <div
              className="h-[144px] w-[144px] [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          ) : (
            <div className="flex h-[144px] w-[144px] items-center justify-center bg-muted/30">
              <IconQrcode className="h-10 w-10 text-muted-foreground" />
            </div>
          )}
          <span className="font-mono text-[10px] font-bold tracking-wide text-black">
            {itemCode}
            {batchNo ? ` · ${batchNo}` : ''}
          </span>
        </div>

        {/* Información personalizada del cliente + stock en vivo + acciones */}
        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-foreground">
                  Etiqueta QR Personalizada (Láser / Térmica)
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
              Lector QR (+ / - Lote)
            </Button>
          </div>
        </div>
      </div>

      {/* Modal Profesional: Lector QR Láser + Sumar / Restar Stock en Lote */}
      <Dialog open={scannerOpen} onOpenChange={setScannerOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IconScan className="h-5 w-5 text-emerald-700" />
              Lector QR Láser · Control de Stock y Lotes
            </DialogTitle>
            <DialogDescription>
              Escanea la etiqueta con tu pistola láser (o presiona Enter) para consultar existencias
              en vivo y sumar o restar unidades al lote en el sistema.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            {/* Input preparado para lector láser HID (captura Enter automático) */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Código QR escaneado</Label>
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
 * Botón independiente "Lector QR (+ / - Lote)" reutilizable en Stock Actual, Lotes PT y cualquier módulo de bodega.
 */
export function QrScannerDialogButton({
  onStockUpdated,
  label = 'Lector QR (+ / - Lote)',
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
      toast.error('Escanea un código QR o ingresa un código de producto o lote');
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
              Lector QR Láser · Stock y Lotes
            </DialogTitle>
            <DialogDescription>
              Pasa la pistola láser sobre la etiqueta QR (o escribe el código de producto/lote y pulsa
              Enter) para consultar existencias y sumar o restar en el sistema.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Código QR / Producto / Lote</Label>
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
                  placeholder="Escanea el QR con el lector láser..."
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
