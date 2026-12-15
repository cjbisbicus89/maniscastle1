// Realtime Stock Service - ERP Frutos Secos
// Consume BFF endpoints /inventory/stock/* - nunca ERPNext directo

import type {
  BinStock,
  StockBalance,
  StockMovement,
  BatchFefo,
  StockCurrentFilters,
  MovementHistoryFilters,
} from '../types/realtime-stock.types';
import { sessionManager } from '@/lib/auth/session-manager';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

function getToken(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('auth_access_token') || '';
}

async function bffGet<T>(path: string, params: Record<string, any> = {}): Promise<T> {
  const url = new URL(`${API_BASE}${path}`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.append(k, String(v));
    }
  });

  const res = await fetch(url.toString(), {
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
  });

  if (res.status === 401) {
    await sessionManager.handleSessionExpired();
    return new Promise(() => {}) as Promise<T>;
  }

  if (!res.ok) {
    throw new Error(`BFF ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export const realtimeStockService = {
  getCurrentStock: (filters: StockCurrentFilters = {}) =>
    bffGet<{ data: BinStock[]; total: number }>('/inventory/stock/current', filters),

  getStockBalance: (item_code: string, warehouse: string, posting_date?: string) =>
    bffGet<StockBalance>('/inventory/stock/balance', { item_code, warehouse, posting_date }),

  getMovementHistory: (filters: MovementHistoryFilters = {}) =>
    bffGet<{ data: StockMovement[]; total: number }>('/inventory/stock/movements', filters),

  getBatchFefo: (item_code: string, warehouse: string) =>
    bffGet<{ data: BatchFefo[]; fefo_first: BatchFefo | null }>(
      '/inventory/batches/fefo',
      { item_code, warehouse }
    ),
};
