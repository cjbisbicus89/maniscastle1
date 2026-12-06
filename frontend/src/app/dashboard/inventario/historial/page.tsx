'use client';

import { useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { MovementHistoryTable } from '@/features/inventario/components/MovementHistoryTable';
import { IconRefresh } from '@tabler/icons-react';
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
  const qc = useQueryClient();

  const setField = (k: keyof typeof filters) => (v: any) =>
    setFilters((f) => ({ ...f, [k]: v }));

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Historial de Movimientos'
      pageDescription='Traza completa de entradas, salidas y transferencias — Stock Ledger Entry enriquecido'
    >
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-4 p-4 border rounded-lg bg-muted/20'>
        <div>
          <label className='text-xs text-muted-foreground mb-1 block'>Producto</label>
          <Input
            placeholder='ALM-001'
            value={filters.item_code}
            onChange={(e) => setField('item_code')(e.target.value)}
          />
        </div>
        <div>
          <label className='text-xs text-muted-foreground mb-1 block'>Bodega</label>
          <Input
            placeholder='Rack A1 - MC'
            value={filters.warehouse}
            onChange={(e) => setField('warehouse')(e.target.value)}
          />
        </div>
        <div>
          <label className='text-xs text-muted-foreground mb-1 block'>Documento (voucher)</label>
          <Input
            placeholder='MAT-STE-2026-00001'
            value={filters.voucher_no}
            onChange={(e) => setField('voucher_no')(e.target.value)}
          />
        </div>
        <div>
          <label className='text-xs text-muted-foreground mb-1 block'>Lote</label>
          <Input
            placeholder='3BB7676'
            value={filters.batch_no}
            onChange={(e) => setField('batch_no')(e.target.value)}
          />
        </div>
        <div>
          <label className='text-xs text-muted-foreground mb-1 block'>Desde</label>
          <Input
            type='date'
            value={filters.date_from}
            onChange={(e) => setField('date_from')(e.target.value)}
          />
        </div>
        <div>
          <label className='text-xs text-muted-foreground mb-1 block'>Hasta</label>
          <Input
            type='date'
            value={filters.date_to}
            onChange={(e) => setField('date_to')(e.target.value)}
          />
        </div>
      </div>

      <div className='flex flex-wrap gap-2 mb-4'>
        <Button
          variant={filters.only_entries ? 'default' : 'outline'}
          size='sm'
          onClick={() =>
            setFilters((f) => ({ ...f, only_entries: !f.only_entries, only_exits: false }))
          }
        >
          ↑ Solo Entradas
        </Button>
        <Button
          variant={filters.only_exits ? 'destructive' : 'outline'}
          size='sm'
          onClick={() =>
            setFilters((f) => ({ ...f, only_exits: !f.only_exits, only_entries: false }))
          }
        >
          ↓ Solo Salidas
        </Button>
        <Button
          variant='ghost'
          size='sm'
          onClick={() =>
            setFilters({
              item_code: '',
              warehouse: '',
              batch_no: '',
              voucher_no: '',
              date_from: '',
              date_to: '',
              only_entries: false,
              only_exits: false,
            })
          }
        >
          Limpiar filtros
        </Button>
        <Button
          variant='outline'
          size='sm'
          onClick={() => qc.invalidateQueries({ queryKey: ['inventory', 'movements'] })}
          className='ml-auto'
        >
          <IconRefresh className='h-4 w-4 mr-1' /> Actualizar
        </Button>
      </div>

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
    </PageContainer>
  );
}
