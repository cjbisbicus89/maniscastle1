'use client';

import { useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { StockCurrentTable } from '@/features/inventario/components/StockCurrentTable';
import { QrScannerDialogButton } from '@/features/inventario/components/QrProductLabel';
import { IconPlus, IconRefresh } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';

export default function StockActualPage() {
  const [itemFilter, setItemFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [onlyPositive, setOnlyPositive] = useState(true);
  const qc = useQueryClient();

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Stock Actual (Tiempo Real)'
      pageDescription='Inventario en tiempo real por bodega — se descuenta automáticamente con cada venta confirmada'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <QrScannerDialogButton
            onStockUpdated={() => qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] })}
          />
          <Link href='/dashboard/inventario/productos'>
            <Button size='sm' className='bg-emerald-600 hover:bg-emerald-700'>
              <IconPlus className='mr-1.5 h-4 w-4' />
              Nuevo Producto / Ingresar Stock
            </Button>
          </Link>
        </div>
      }
    >
      <div className='flex flex-wrap items-end gap-3 mb-4 p-4 border rounded-lg bg-muted/20'>
        <div className='flex-1 min-w-[200px]'>
          <label className='text-xs text-muted-foreground mb-1 block'>Producto (item_code)</label>
          <Input
            placeholder='Ej: ALM-001'
            value={itemFilter}
            onChange={(e) => setItemFilter(e.target.value)}
          />
        </div>
        <div className='flex-1 min-w-[200px]'>
          <label className='text-xs text-muted-foreground mb-1 block'>Bodega</label>
          <Input
            placeholder='Ej: Rack A1 - MC'
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
          />
        </div>
        <Button
          variant={onlyPositive ? 'default' : 'outline'}
          size='sm'
          onClick={() => setOnlyPositive((v) => !v)}
        >
          {onlyPositive ? '✓ Solo con stock' : 'Mostrar todo'}
        </Button>
        <Button
          variant='outline'
          size='sm'
          onClick={() => qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] })}
        >
          <IconRefresh className='h-4 w-4 mr-1' /> Actualizar
        </Button>
      </div>

      <StockCurrentTable
        filters={{
          item_code: itemFilter || undefined,
          warehouse: warehouseFilter || undefined,
          only_positive: onlyPositive,
          limit: 200
        }}
      />
    </PageContainer>
  );
}
