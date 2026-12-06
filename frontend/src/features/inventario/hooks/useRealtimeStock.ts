'use client';

import { useQuery } from '@tanstack/react-query';
import { realtimeStockService } from '../services/realtime-stock.service';
import type {
  StockCurrentFilters,
  MovementHistoryFilters,
} from '../types/realtime-stock.types';

export const useCurrentStock = (filters: StockCurrentFilters = {}) =>
  useQuery({
    queryKey: ['inventory', 'current-stock', filters],
    queryFn: () => realtimeStockService.getCurrentStock(filters),
    staleTime: 2 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    retry: 1,
  });

export const useMovementHistory = (filters: MovementHistoryFilters = {}) =>
  useQuery({
    queryKey: ['inventory', 'movements', filters],
    queryFn: () => realtimeStockService.getMovementHistory(filters),
    staleTime: 60 * 1000,
    retry: 1,
  });

export const useStockBalance = (item_code: string, warehouse: string) =>
  useQuery({
    queryKey: ['inventory', 'balance', item_code, warehouse],
    queryFn: () => realtimeStockService.getStockBalance(item_code, warehouse),
    enabled: !!item_code && !!warehouse,
    staleTime: 60 * 1000,
  });

export const useBatchFefo = (item_code: string, warehouse: string) =>
  useQuery({
    queryKey: ['inventory', 'fefo', item_code, warehouse],
    queryFn: () => realtimeStockService.getBatchFefo(item_code, warehouse),
    enabled: !!item_code && !!warehouse,
    staleTime: 2 * 60 * 1000,
  });
