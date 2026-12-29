import PageContainer from '@/components/layout/page-container';
import React from 'react';
import { ExecutivePeriodDashboard } from '@/features/overview/components/executive-period-dashboard';

export default function OverViewLayout({
  sales,
  pie_stats,
  bar_stats,
  area_stats
}: {
  sales: React.ReactNode;
  pie_stats: React.ReactNode;
  bar_stats: React.ReactNode;
  area_stats: React.ReactNode;
}) {
  return (
    <PageContainer pageTitle="Mani's Castle · Panel Ejecutivo">
      <div className='flex w-full min-w-0 max-w-full flex-1 flex-col space-y-5 overflow-x-hidden'>
        <ExecutivePeriodDashboard />
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-7 print:hidden'>
          <div className='col-span-1 min-w-0 md:col-span-2 lg:col-span-4'>{bar_stats}</div>
          <div className='col-span-1 min-w-0 md:col-span-2 lg:col-span-3'>
            {/* sales parallel routes */}
            {sales}
          </div>
          <div className='col-span-1 min-w-0 md:col-span-2 lg:col-span-4'>{area_stats}</div>
          <div className='col-span-1 min-h-0 min-w-0 md:col-span-2 lg:col-span-3'>{pie_stats}</div>
        </div>
      </div>
    </PageContainer>
  );
}

