'use client';

import { StockWarehousePie } from '@/features/overview/components/stock-warehouse-pie';
import { StockWarehousePieSkeleton } from '@/features/overview/components/stock-warehouse-pie-skeleton';
import { dashboardService } from '@/features/overview/services/dashboard.service';
import { useQuery } from '@tanstack/react-query';

export default function Stats() {
  const { data: chartData = [], isLoading, error } = useQuery({
    queryKey: ['stock-warehouse'],
    queryFn: () => dashboardService.getStockByWarehouse(),
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: 1,
  });

  if (isLoading) {
    return <StockWarehousePieSkeleton />;
  }

  if (error) {
    console.error('Error loading stock by warehouse:', error);
    return <StockWarehousePieSkeleton />;
  }

  return <StockWarehousePie data={chartData} />;
}

