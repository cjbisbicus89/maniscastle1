'use client';

import { RecentTransactions } from '@/features/overview/components/recent-transactions';
import { dashboardService } from '@/features/overview/services/dashboard.service';
import { useQuery } from '@tanstack/react-query';

export default function Sales() {
  const { data: transactions = [], isLoading, error } = useQuery({
    queryKey: ['recent-transactions'],
    queryFn: () => dashboardService.getRecentTransactions(),
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: 1,
  });

  if (isLoading) {
    return <RecentTransactionsSkeleton />;
  }

  if (error) {
    console.error('Error loading recent transactions:', error);
    return <RecentTransactionsSkeleton />;
  }

  return <RecentTransactions transactions={transactions} />;
}

function RecentTransactionsSkeleton() {
  return (
    <div className='h-full animate-pulse'>
      <div className='h-6 w-[140px] bg-muted rounded mb-4' />
      <div className='space-y-4'>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className='flex items-center'>
            <div className='h-9 w-9 rounded-full bg-muted' />
            <div className='ml-4 space-y-2'>
              <div className='h-4 w-[120px] bg-muted rounded' />
              <div className='h-4 w-[160px] bg-muted rounded' />
            </div>
            <div className='ml-auto h-4 w-[80px] bg-muted rounded' />
          </div>
        ))}
      </div>
    </div>
  );
}

