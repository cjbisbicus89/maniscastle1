import type { Batch } from '@/features/compras/types/purchase.types';

export type BatchDestination = 'PROCESO' | 'DIRECTO';

export const DESTINO_TAG_PROCESO = '[DESTINO:PROCESO]';
export const DESTINO_TAG_DIRECTO = '[DESTINO:DIRECTO_INVENTARIO]';

export const DEFAULT_WAREHOUSE_PROCESO = 'Bodega MP Principal - MC';
export const DEFAULT_WAREHOUSE_DIRECTO = 'Bodega PT Principal - MC';

export function getBatchDestination(
  batch?: Pick<Batch, 'name' | 'batch_id' | 'description'> | null,
): BatchDestination {
  if (!batch) return 'PROCESO';
  const desc = String(batch.description || '').toUpperCase();
  const id = String(batch.batch_id || batch.name || '').toUpperCase();

  if (
    desc.includes(DESTINO_TAG_DIRECTO) ||
    desc.includes('DIRECTO A INVENTARIO') ||
    desc.includes('REVENTA') ||
    id.startsWith('INV-') ||
    id.startsWith('REV-') ||
    id.startsWith('DIR-')
  ) {
    return 'DIRECTO';
  }
  return 'PROCESO';
}

export function buildBatchDescription(
  destino: BatchDestination,
  extraNote?: string,
): string {
  const base =
    destino === 'DIRECTO'
      ? `${DESTINO_TAG_DIRECTO} Producto ya procesado — ingreso directo a inventario para venta`
      : `${DESTINO_TAG_PROCESO} Materia prima para proceso de empaque y sellado`;
  const clean = (extraNote || '').trim();
  return clean ? `${base} | ${clean}` : base;
}

export function buildAutoBatchId(
  itemCode: string,
  destino: BatchDestination,
  seqOffset = 0,
): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const tag = destino === 'DIRECTO' ? 'INV' : 'MP';
  const prefix = itemCode
    ? itemCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8)
    : tag;
  const suffix = seqOffset > 0 ? `-${String(seqOffset).padStart(2, '0')}` : '';
  return `${tag}-${prefix}-${y}${m}${d}-${hh}${mm}${ss}${suffix}`;
}
