'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { IconCheck, IconShieldCheck } from '@tabler/icons-react';

export interface SummaryRow {
  label: string;
  value: string | number | null | undefined;
  mono?: boolean;
  highlight?: boolean;
}

interface ExecutiveFormSummaryCardProps {
  title?: string;
  badgeText?: string;
  badgeTone?: 'emerald' | 'amber' | 'sky' | 'rose';
  rows: SummaryRow[];
  checklistTitle?: string;
  checklistItems?: string[];
  footer?: React.ReactNode;
}

const BADGE_CLASSES = {
  emerald: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  amber: 'border-amber-300 bg-amber-50 text-amber-800',
  sky: 'border-sky-300 bg-sky-50 text-sky-800',
  rose: 'border-rose-300 bg-rose-50 text-rose-800',
};

export default function ExecutiveFormSummaryCard({
  title = 'Resumen en Vivo',
  badgeText,
  badgeTone = 'emerald',
  rows,
  checklistTitle,
  checklistItems,
  footer,
}: ExecutiveFormSummaryCardProps) {
  return (
    <div className='space-y-4 lg:col-span-4'>
      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 pb-3'>
          <div className='flex items-center gap-2'>
            <IconShieldCheck className='h-4 w-4 text-emerald-700' />
            <CardTitle className='text-sm font-bold text-foreground'>{title}</CardTitle>
          </div>
          {badgeText && (
            <Badge
              variant='outline'
              className={`text-[11px] font-semibold ${BADGE_CLASSES[badgeTone]}`}
            >
              {badgeText}
            </Badge>
          )}
        </CardHeader>
        <CardContent className='space-y-3 pt-4 text-xs'>
          {rows.map((row) => (
            <div
              key={row.label}
              className='flex items-center justify-between gap-2 border-b border-slate-100 pb-2'
            >
              <span className='shrink-0 text-muted-foreground'>{row.label}</span>
              <span
                className={`max-w-[62%] truncate text-right ${
                  row.mono ? 'font-mono text-[11px]' : ''
                } ${
                  row.highlight
                    ? 'font-bold text-emerald-800'
                    : 'font-medium text-foreground'
                }`}
              >
                {row.value !== undefined && row.value !== null && String(row.value).trim() !== ''
                  ? String(row.value)
                  : 'Pendiente'}
              </span>
            </div>
          ))}

          {checklistItems && checklistItems.length > 0 && (
            <div className='rounded-lg border border-emerald-200/70 bg-emerald-50/40 p-3'>
              {checklistTitle && (
                <p className='mb-2 text-[11px] font-bold uppercase tracking-wide text-emerald-900'>
                  {checklistTitle}
                </p>
              )}
              <ul className='space-y-1.5 text-[11px] text-slate-700'>
                {checklistItems.map((item) => (
                  <li key={item} className='flex items-start gap-1.5'>
                    <IconCheck className='mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700' />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {footer && <div className='pt-1'>{footer}</div>}
        </CardContent>
      </Card>
    </div>
  );
}
