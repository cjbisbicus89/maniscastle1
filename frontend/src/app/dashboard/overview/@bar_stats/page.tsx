'use client';

import { ComprasProduccionBar } from '@/features/overview/components/compras-produccion-bar';
import { ComprasProduccionBarSkeleton } from '@/features/overview/components/compras-produccion-bar-skeleton';
import { dashboardService } from '@/features/overview/services/dashboard.service';
import { useQuery } from '@tanstack/react-query';

export default function BarStats() {
  const { data: chartData = [], isLoading, error } = useQuery({
    queryKey: ['compras-produccion'],
    queryFn: () => dashboardService.getComprasProduccionData(),
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: 1,
  });

  if (isLoading) {
    return <ComprasProduccionBarSkeleton />;
  }

  if (error) {
    console.error('Error loading compras/produccion data:', error);
    return <ComprasProduccionBarSkeleton />;
  }

  return <ComprasProduccionBar data={chartData} />;
}

