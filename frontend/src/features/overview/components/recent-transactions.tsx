'use client';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  IconShoppingCart,
  IconTool,
  IconPackage,
  IconCash
} from '@tabler/icons-react';
import { Transaction } from '../services/dashboard.types';
import { formatNumber } from '@/lib/utils';

interface RecentTransactionsProps {
  transactions: Transaction[];
}

const iconMap = {
  IconShoppingCart: <IconShoppingCart className='size-5' />,
  IconTool: <IconTool className='size-5' />,
  IconPackage: <IconPackage className='size-5' />,
  IconCash: <IconCash className='size-5' />
};

export function RecentTransactions({ transactions }: RecentTransactionsProps) {
  return (
    <Card className='h-full rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader>
        <CardTitle>Transacciones Recientes</CardTitle>
        <CardDescription>Últimas operaciones del sistema</CardDescription>
      </CardHeader>
      <CardContent>
        <div className='space-y-8'>
          {transactions.map((tx) => (
            <div key={tx.id} className='flex items-center'>
              <Avatar className='h-9 w-9'>
                <AvatarFallback style={{ backgroundColor: tx.color }}>
                  {iconMap[tx.icon as keyof typeof iconMap] || <IconPackage className='size-5' />}
                </AvatarFallback>
              </Avatar>
              <div className='ml-4 space-y-1'>
                <p className='text-sm leading-none font-medium'>
                  {tx.doctype === 'Orden de Trabajo' ? 'Orden de Producción' : tx.doctype}
                </p>
                <p className='text-muted-foreground font-mono text-xs'>{tx.id}</p>
              </div>
              <div className='ml-auto font-mono text-sm font-semibold tabular-nums'>
                {tx.module === 'Producción'
                  ? `${formatNumber(tx.amount, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} u.`
                  : `$${formatNumber(tx.amount, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
