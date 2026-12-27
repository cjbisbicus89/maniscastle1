'use client';

import React from 'react';

interface CorporatePrintHeaderProps {
  title: string;
  subtitle?: string;
}

export default function CorporatePrintHeader({
  title,
  subtitle,
}: CorporatePrintHeaderProps) {
  return (
    <div className='mb-4 hidden items-center justify-between border-b-2 border-emerald-800 pb-3 print:flex'>
      <div className='flex items-center gap-3'>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src='/logo-real.png' alt="Mani's Castle" className='h-11 w-auto object-contain' />
        <div>
          <p className='text-base font-bold text-emerald-900'>Mani&apos;s Castle S.A.S.</p>
          <p className='text-xs font-semibold uppercase tracking-wide text-slate-600'>{title}</p>
        </div>
      </div>
      <div className='text-right text-xs text-slate-600'>
        {subtitle && <p className='font-semibold text-slate-900'>{subtitle}</p>}
        <p>Emitido en tiempo real: {new Date().toLocaleString('es-CO')}</p>
      </div>
    </div>
  );
}
