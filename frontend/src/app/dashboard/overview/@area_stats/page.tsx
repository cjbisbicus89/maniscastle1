'use client';

import { InventoryMovementsArea } from '@/features/overview/components/inventory-movements-area';
import { InventoryMovementsAreaSkeleton } from '@/features/overview/components/inventory-movements-area-skeleton';
import { dashboardService } from '@/features/overview/services/dashboard.service';
import { useQuery } from '@tanstack/react-query';

export default function AreaStats() {
  const { data: chartData = [], isLoading, error } = useQuery({
    queryKey: ['inventory-movements'],
    queryFn: () => dashboardService.getInventoryMovements(),
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: 1,
  });

  if (isLoading) {
    return <InventoryMovementsAreaSkeleton />;
  }

  if (error) {
    console.error('Error loading inventory movements:', error);
    return <InventoryMovementsAreaSkeleton />;
  }

  return <InventoryMovementsArea data={chartData} />;
}

