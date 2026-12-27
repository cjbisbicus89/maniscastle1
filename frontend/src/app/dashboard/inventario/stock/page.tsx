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
import { StockCurrentTable } from '@/features/inventario/components/StockCurrentTable';
import { QrScannerDialogButton } from '@/features/inventario/components/QrProductLabel';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { realtimeStockService } from '@/features/inventario/services/realtime-stock.service';
import { IconFileSpreadsheet, IconPlus, IconRefresh, IconSearch, IconX } from '@tabler/icons-react';
import { exportCorporateWorkbook } from '@/lib/export-excel';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';

export default function StockActualPage() {
  const [itemFilter, setItemFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [onlyPositive, setOnlyPositive] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [warehouses, setWarehouses] = useState<Array<{ name: string; warehouse_name?: string }>>([]);
  const qc = useQueryClient();
  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Responsable de Bodega', 'Supervisor de Inventario', 'Vo. Bo. Gerencia'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    'INVENTARIO-STOCK-ACTUAL',
    signatureLabels,
  );

  const handleRefresh = async (silent = false) => {
    try {
      setRefreshing(true);
      await qc.refetchQueries({ queryKey: ['inventory', 'current-stock'] });
      if (!silent) toast.success('Stock actualizado en tiempo real');
    } finally {
      setRefreshing(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const res = await realtimeStockService.getCurrentStock({
        item_code: itemFilter || undefined,
        warehouse: warehouseFilter || undefined,
        only_positive: onlyPositive,
        limit: 1000,
      });
      const rows = Array.isArray(res?.data) ? res.data : [];
      if (rows.length === 0) {
        toast.info('No hay registros de stock para exportar con los filtros actuales.');
        return;
      }
      const stamp = new Date().toISOString().slice(0, 10);
      await exportCorporateWorkbook({
        filename: `stock-actual-${stamp}.xlsx`,
        issuedBy: 'Control de Inventario',
        sheets: [
          {
            sheetName: 'Stock Actual',
            title: 'Planilla Oficial de Stock Actual (Tiempo Real)',
            subtitle: `Bodega: ${warehouseFilter || 'Todas las bodegas'} · ${rows.length} registros`,
            columns: [
              { header: 'Código Producto', key: 'item_code', format: 'text', minWidth: 22 },
              { header: 'Bodega', key: 'warehouse', format: 'text', minWidth: 26 },
              { header: 'Stock Actual', key: 'actual_qty', format: 'number', minWidth: 14, sum: true },
              { header: 'Reservado', key: 'reserved_qty', format: 'number', minWidth: 14, sum: true },
              { header: 'Proyectado', key: 'projected_qty', format: 'number', minWidth: 14, sum: true },
              { header: 'UOM', key: 'uom', format: 'center', minWidth: 10 },
              { header: 'Costo Unitario', key: 'rate', format: 'currency', minWidth: 16 },
              { header: 'Valor Total COP', key: 'value', format: 'currency', minWidth: 18, sum: true },
            ],
            rows: rows.map((r) => ({
              item_code: r.item_code || '',
              warehouse: r.warehouse || '',
              actual_qty: Number(r.actual_qty ?? 0),
              reserved_qty: Number(r.reserved_qty ?? 0),
              projected_qty: Number(r.projected_qty ?? 0),
              uom: r.stock_uom || '',
              rate: Number(r.valuation_rate ?? 0),
              value: Number(r.stock_value ?? 0),
            })),
            totalLabel: 'TOTAL VALORIZADO DE INVENTARIO',
          },
        ],
      });
      toast.success(`Excel corporativo generado con ${rows.length} registros de stock.`);
    } catch {
      toast.error('No se pudo exportar el archivo Excel.');
    } finally {
      setExporting(false);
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

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Stock Actual (Tiempo Real)'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2 print:hidden'>
          <PrintWithSignaturesButton
            documentCode='INVENTARIO-STOCK-ACTUAL'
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
            disabled={exporting}
            onClick={handleExportExcel}
            className='h-9 gap-1.5 border-emerald-700/30 bg-emerald-50/60 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
          >
            <IconFileSpreadsheet className='h-4 w-4' />
            {exporting ? 'Generando...' : 'Exportar Excel'}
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
          <QrScannerDialogButton
            onStockUpdated={() => qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] })}
          />
          <Link href='/dashboard/inventario/productos'>
            <Button size='sm' className='h-9 bg-emerald-700 text-white hover:bg-emerald-800'>
              <IconPlus className='mr-1.5 h-4 w-4' />
              Nuevo Producto / Ingresar Stock
            </Button>
          </Link>
        </div>
      }
    >
      <CorporatePrintWatermark />
      <div className='mb-4 hidden items-center justify-between border-b-2 border-black pb-3 grayscale print:flex'>
        <div className='flex items-center gap-3'>
          <img src='/logo-real.png' alt="Mani's Castle" className='h-11 w-auto object-contain grayscale contrast-125' />
          <div>
            <p className='text-base font-bold text-black'>Mani&apos;s Castle S.A.S.</p>
            <p className='text-xs font-semibold uppercase tracking-wide text-neutral-700'>
              Planilla Oficial de Stock Actual y Conteo Físico
            </p>
          </div>
        </div>
        <div className='text-right text-xs text-neutral-700'>
          <p className='font-semibold text-black'>
            Bodega: {warehouseFilter || 'Todas las bodegas'}
          </p>
          <p>Emitido en tiempo real: {new Date().toLocaleString('es-CO')}</p>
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
                placeholder='Buscar por código o nombre (ej: ALM-001)...'
                value={itemFilter}
                onChange={(e) => setItemFilter(e.target.value)}
                className='h-9 bg-white pl-9 pr-8 text-xs'
              />
              {itemFilter && (
                <button
                  type='button'
                  onClick={() => setItemFilter('')}
                  aria-label='Limpiar producto'
                  className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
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
            hasSearch={Boolean(itemFilter.trim())}
            activeCount={(warehouseFilter ? 1 : 0) + (!onlyPositive ? 1 : 0)}
            onClear={() => {
              setItemFilter('');
              setWarehouseFilter('');
              setOnlyPositive(true);
            }}
          />
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2 lg:max-w-xl'>
            <div className='flex flex-col gap-1'>
              <label className='text-[11px] font-medium text-muted-foreground'>Bodega</label>
              <select
                aria-label='Filtrar por bodega'
                value={warehouseFilter}
                onChange={(e) => setWarehouseFilter(e.target.value)}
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

            <div className='flex flex-col justify-end gap-1'>
              <label className='text-[11px] font-medium text-muted-foreground'>Disponibilidad</label>
              <Button
                type='button'
                variant={onlyPositive ? 'default' : 'outline'}
                size='sm'
                className={
                  onlyPositive
                    ? 'h-9 w-full bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800'
                    : 'h-9 w-full bg-white text-xs'
                }
                onClick={() => setOnlyPositive((v) => !v)}
              >
                {onlyPositive ? '✓ Solo con stock' : 'Mostrar todo (incluye 0)'}
              </Button>
            </div>
          </div>
        )}
      </form>

      <StockCurrentTable
        filters={{
          item_code: itemFilter || undefined,
          warehouse: warehouseFilter || undefined,
          only_positive: onlyPositive,
          limit: 200,
        }}
      />

      <div className='hidden print:block'>
        <CorporateSignaturesFooter labels={signatureLabels} slots={signatureSlots} />
      </div>
    </PageContainer>
  );
}
