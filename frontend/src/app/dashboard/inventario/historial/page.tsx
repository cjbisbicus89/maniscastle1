'use client';

import { useEffect, useMemo, useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import CorporateSignaturesFooter from '@/components/print/CorporateSignaturesFooter';
import { CorporatePrintWatermark } from '@/components/print/CorporatePdfReport';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { MovementHistoryTable } from '@/features/inventario/components/MovementHistoryTable';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { realtimeStockService } from '@/features/inventario/services/realtime-stock.service';
import { IconFileSpreadsheet, IconRefresh, IconSearch, IconX } from '@tabler/icons-react';
import {
  buildArchiveExcelFilename,
  exportCorporateWorkbook,
  type ExcelSheetSpec,
} from '@/lib/export-excel';
import {
  ExcelExportDialog,
  formatAppliedFiltersSummary,
  type ExcelExportFilterValues,
} from '@/components/ui/excel-export-dialog';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';

export default function HistorialMovimientosPage() {
  const [filters, setFilters] = useState({
    item_code: '',
    warehouse: '',
    batch_no: '',
    voucher_no: '',
    date_from: '',
    date_to: '',
    only_entries: false,
    only_exits: false,
  });
  const [warehouses, setWarehouses] = useState<Array<{ name: string; warehouse_name?: string }>>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const qc = useQueryClient();
  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Responsable de Bodega', 'Calidad / Auditoría Interna', 'Vo. Bo. Gerencia'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    'INVENTARIO-KARDEX-HISTORIAL',
    signatureLabels,
  );

  const handleRefresh = async (silent = false) => {
    try {
      setRefreshing(true);
      await qc.refetchQueries({ queryKey: ['inventory', 'movements'] });
      if (!silent) toast.success('Historial de movimientos actualizado');
    } finally {
      setRefreshing(false);
    }
  };

  const handleExportExcel = async (vals: ExcelExportFilterValues) => {
    try {
      const res = await realtimeStockService.getMovementHistory({
        item_code: vals.product || filters.item_code || undefined,
        warehouse: vals.pointOfSale !== 'ALL' ? vals.pointOfSale : undefined,
        batch_no: filters.batch_no || undefined,
        voucher_no: filters.voucher_no || undefined,
        date_from: vals.dateFrom || undefined,
        date_to: vals.dateTo || undefined,
        only_entries: filters.only_entries || undefined,
        only_exits: filters.only_exits || undefined,
        limit: 5000,
      });
      const rows = Array.isArray(res?.data) ? res.data : [];
      if (rows.length === 0) {
        toast.info('No hay movimientos para exportar con los filtros seleccionados.');
        return;
      }
      const appliedFilters = formatAppliedFiltersSummary(vals, { pointOfSaleLabel: 'Bodega' });
      const sheets: ExcelSheetSpec[] = [];

      if (vals.includeSummary) {
        const grouped = new Map<string, { item: string; warehouse: string; entries: number; exits: number; net: number; count: number }>();
        for (const r of rows as any[]) {
          const item = String(r.item_code || 'Sin código');
          const wh = String(r.warehouse || 'Sin bodega');
          const key = `${item}__${wh}`;
          const qty = Number(r.actual_qty ?? 0);
          const cur = grouped.get(key) || { item, warehouse: wh, entries: 0, exits: 0, net: 0, count: 0 };
          if (qty >= 0) cur.entries += qty;
          else cur.exits += Math.abs(qty);
          cur.net += qty;
          cur.count += 1;
          grouped.set(key, cur);
        }
        sheets.push({
          sheetName: 'Resumen por Producto',
          title: 'Resumen Ejecutivo de Movimientos por Producto y Bodega',
          appliedFilters,
          columns: [
            { header: 'Producto', key: 'item', format: 'text', minWidth: 24 },
            { header: 'Bodega', key: 'warehouse', format: 'text', minWidth: 26 },
            { header: 'Movimientos', key: 'count', format: 'number', minWidth: 14, sum: true },
            { header: 'Total Entradas', key: 'entries', format: 'number', minWidth: 16, sum: true },
            { header: 'Total Salidas', key: 'exits', format: 'number', minWidth: 16, sum: true },
            { header: 'Variación Neta', key: 'net', format: 'number', minWidth: 16, sum: true },
          ],
          rows: Array.from(grouped.values()),
          totalLabel: 'TOTAL CONSOLIDADO',
        });
      }

      sheets.push({
        sheetName: 'Detalle Kardex',
        title: 'Acta Oficial de Movimientos de Inventario (Kardex)',
        appliedFilters,
        columns: [
          { header: 'Fecha', key: 'date', format: 'date', minWidth: 14 },
          { header: 'Hora', key: 'time', format: 'center', minWidth: 12 },
          { header: 'Tipo Operación', key: 'type', format: 'center', minWidth: 20 },
          { header: 'Documento', key: 'voucher', format: 'text', minWidth: 22 },
          { header: 'Producto', key: 'item', format: 'text', minWidth: 22 },
          { header: 'Bodega', key: 'warehouse', format: 'text', minWidth: 24 },
          { header: 'Lote', key: 'batch', format: 'text', minWidth: 20 },
          { header: 'Cantidad', key: 'qty', format: 'number', minWidth: 14, sum: true },
          { header: 'Saldo Posterior', key: 'balance', format: 'number', minWidth: 15 },
          { header: 'UOM', key: 'uom', format: 'center', minWidth: 10 },
        ],
        rows: rows.map((r: any) => ({
          date: r.posting_date || '',
          time: r.posting_time ? String(r.posting_time).split('.')[0] : '',
          type: r.voucher_type || '',
          voucher: r.voucher_no || '',
          item: r.item_code || '',
          warehouse: r.warehouse || '',
          batch: r.batch_no || '—',
          qty: Number(r.actual_qty ?? 0),
          balance: Number(r.qty_after_transaction ?? 0),
          uom: r.stock_uom || '',
        })),
        totalLabel: 'VARIACIÓN NETA DE UNIDADES',
      });

      await exportCorporateWorkbook({
        filename: buildArchiveExcelFilename('Kardex_Movimientos', {
          dateFrom: vals.dateFrom,
          dateTo: vals.dateTo,
          scopeLabel: vals.pointOfSale !== 'ALL' ? vals.pointOfSale : vals.product || undefined,
        }),
        issuedBy: 'Auditoría de Inventario',
        signatureSlots: vals.signatureSlots,
        sheets,
      });
      toast.success(`Excel corporativo generado con ${rows.length} movimientos.`);
    } catch {
      toast.error('No se pudo exportar el archivo Excel.');
    }
  };

  useEffect(() => {
    inventoryManagementService
      .getWarehouses()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setWarehouses(res.data);
        }
      })
      .catch(() => null);
  }, []);

  const setField = (k: keyof typeof filters) => (v: any) =>
    setFilters((f) => ({ ...f, [k]: v }));

  const clearAll = () =>
    setFilters({
      item_code: '',
      warehouse: '',
      batch_no: '',
      voucher_no: '',
      date_from: '',
      date_to: '',
      only_entries: false,
      only_exits: false,
    });

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Historial de Movimientos'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2 print:hidden'>
          <PrintWithSignaturesButton
            documentCode='INVENTARIO-KARDEX-HISTORIAL'
            signatureLabels={signatureLabels}
            slots={signatureSlots}
            onChangeSlots={setSignatureSlots}
            buttonLabel='Exportar PDF'
            className='h-9 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50'
          />
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => setExportOpen(true)}
            className='h-9 gap-1.5 border-emerald-700/30 bg-emerald-50/60 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
          >
            <IconFileSpreadsheet className='h-4 w-4' />
            Exportar Excel
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={refreshing}
            onClick={() => handleRefresh(false)}
            className='h-9 gap-1.5 bg-white text-xs'
          >
            <IconRefresh className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Actualizando...' : 'Actualizar'}
          </Button>
        </div>
      }
    >
      <CorporatePrintWatermark />
      <div className='print-keep-color mb-4 hidden items-center justify-between border-b-2 border-emerald-800 pb-3 print:flex'>
        <div className='flex items-center gap-3'>
          <img src='/logo-real.png' alt="Mani's Castle" className='h-11 w-auto object-contain' />
          <div>
            <p className='text-base font-bold text-emerald-900'>Mani&apos;s Castle S.A.S.</p>
            <p className='text-xs font-semibold uppercase tracking-wide text-emerald-800'>
              Acta Oficial de Trazabilidad y Auditoría de Movimientos (Kardex)
            </p>
          </div>
        </div>
        <div className='text-right text-xs text-slate-600'>
          <p className='font-semibold text-slate-900'>
            Periodo: {filters.date_from || 'Inicio'} — {filters.date_to || 'Actual'}
          </p>
          <p>Emitido: {new Date().toLocaleString('es-CO')}</p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleRefresh(true);
        }}
        className='mb-4 flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card print:hidden'
      >
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
            <div className='relative min-w-0 flex-1 sm:max-w-sm'>
              <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                type='search'
                placeholder='Buscar producto (ej: ALM-001)...'
                value={filters.item_code}
                onChange={(e) => setField('item_code')(e.target.value)}
                className='h-9 bg-white pl-9 pr-8 text-xs'
              />
              {filters.item_code && (
                <button
                  type='button'
                  onClick={() => setField('item_code')('')}
                  aria-label='Limpiar producto'
                  className='absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground'
                >
                  <IconX className='h-3.5 w-3.5' />
                </button>
              )}
            </div>
            <Button
              type='submit'
              size='sm'
              disabled={refreshing}
              className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
            >
              <IconSearch className='h-3.5 w-3.5' /> Buscar
            </Button>
          </div>

          <FilterToggleButton
            open={showFilters}
            onToggle={() => setShowFilters((v) => !v)}
            hasSearch={Boolean(filters.item_code.trim())}
            activeCount={
              (filters.warehouse ? 1 : 0) +
              (filters.voucher_no.trim() ? 1 : 0) +
              (filters.batch_no.trim() ? 1 : 0) +
              (filters.date_from ? 1 : 0) +
              (filters.date_to ? 1 : 0) +
              (filters.only_entries ? 1 : 0) +
              (filters.only_exits ? 1 : 0)
            }
            onClear={clearAll}
          />
        </div>

        {showFilters && (
          <div className='space-y-3 border-t border-emerald-950/10 pt-2.5'>
            <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5'>
              <div className='flex flex-col gap-1'>
                <label className='text-[11px] font-medium text-muted-foreground'>Bodega</label>
                <select
                  aria-label='Filtrar por bodega'
                  value={filters.warehouse}
                  onChange={(e) => setField('warehouse')(e.target.value)}
                  className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600/20'
                >
                  <option value=''>Todas las bodegas</option>
                  {warehouses.map((w) => (
                    <option key={w.name} value={w.name}>
                      {w.warehouse_name || w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className='flex flex-col gap-1'>
                <label className='text-[11px] font-medium text-muted-foreground'>Documento</label>
                <Input
                  placeholder='MAT-STE-2026-00001'
                  value={filters.voucher_no}
                  onChange={(e) => setField('voucher_no')(e.target.value)}
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='flex flex-col gap-1'>
                <label className='text-[11px] font-medium text-muted-foreground'>Lote</label>
                <Input
                  placeholder='Código de lote...'
                  value={filters.batch_no}
                  onChange={(e) => setField('batch_no')(e.target.value)}
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='flex flex-col gap-1'>
                <label className='text-[11px] font-medium text-muted-foreground'>Desde</label>
                <Input
                  type='date'
                  value={filters.date_from}
                  onChange={(e) => setField('date_from')(e.target.value)}
                  className='h-9 bg-white text-xs'
                />
              </div>

              <div className='flex flex-col gap-1'>
                <label className='text-[11px] font-medium text-muted-foreground'>Hasta</label>
                <Input
                  type='date'
                  value={filters.date_to}
                  onChange={(e) => setField('date_to')(e.target.value)}
                  className='h-9 bg-white text-xs'
                />
              </div>
            </div>

            <div className='flex flex-wrap items-center gap-2'>
              <Button
                type='button'
                variant={filters.only_entries ? 'default' : 'outline'}
                size='sm'
                className={
                  filters.only_entries
                    ? 'h-8 bg-emerald-700 text-xs text-white hover:bg-emerald-800'
                    : 'h-8 bg-white text-xs'
                }
                onClick={() =>
                  setFilters((f) => ({ ...f, only_entries: !f.only_entries, only_exits: false }))
                }
              >
                ↑ Solo Entradas
              </Button>
              <Button
                type='button'
                variant={filters.only_exits ? 'destructive' : 'outline'}
                size='sm'
                className={filters.only_exits ? 'h-8 text-xs' : 'h-8 bg-white text-xs'}
                onClick={() =>
                  setFilters((f) => ({ ...f, only_exits: !f.only_exits, only_entries: false }))
                }
              >
                ↓ Solo Salidas
              </Button>
            </div>
          </div>
        )}
      </form>

      <MovementHistoryTable
        filters={{
          item_code: filters.item_code || undefined,
          warehouse: filters.warehouse || undefined,
          batch_no: filters.batch_no || undefined,
          voucher_no: filters.voucher_no || undefined,
          date_from: filters.date_from || undefined,
          date_to: filters.date_to || undefined,
          only_entries: filters.only_entries || undefined,
          only_exits: filters.only_exits || undefined,
          limit: 200,
        }}
      />

      <div className='hidden print:block'>
        <CorporateSignaturesFooter labels={signatureLabels} slots={signatureSlots} />
      </div>
      <ExcelExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        title='Exportar Kardex de Movimientos (Excel)'
        showProductFilter
        pointOfSaleLabel='Bodega'
        pointOfSaleOptions={warehouses.map((w) => ({
          value: w.name,
          label: w.warehouse_name || w.name,
        }))}
        initialValues={{
          dateFrom: filters.date_from,
          dateTo: filters.date_to,
          product: filters.item_code,
          pointOfSale: filters.warehouse || 'ALL',
        }}
        onExport={handleExportExcel}
      />
    </PageContainer>
  );
}
