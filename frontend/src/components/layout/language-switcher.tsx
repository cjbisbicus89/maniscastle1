'use client';

import React from 'react';
import { IconWorld } from '@tabler/icons-react';
import { useAppLanguage } from '@/components/ui/i18n-provider';

export function LanguageSwitcher() {
  const { language, setLanguage } = useAppLanguage();

  return (
    <div
      data-no-translate='true'
      className='inline-flex h-8 items-center rounded-lg border border-emerald-950/15 bg-white p-0.5 shadow-2xs sm:h-9 dark:border-border dark:bg-card'
      role='group'
      aria-label='Selector de idioma'
      title={language === 'es' ? 'Cambiar idioma (Español / English)' : 'Switch language (Español / English)'}
    >
      <span className='hidden h-full items-center border-r border-emerald-950/10 px-2 text-emerald-700 dark:border-border dark:text-emerald-400 sm:flex'>
        <IconWorld className='h-4 w-4' />
      </span>

      <div className='flex items-center gap-0.5 px-0.5 sm:pl-1'>
        <button
          type='button'
          onClick={() => setLanguage('es')}
          title='Español'
          aria-pressed={language === 'es'}
          className={`inline-flex h-6 min-w-[26px] cursor-pointer items-center justify-center rounded-md px-1.5 text-[10px] sm:h-7 sm:min-w-[34px] sm:px-2.5 sm:text-[11px] font-semibold tracking-wide transition-all duration-150 sm:min-w-[34px] sm:px-2.5 ${
            language === 'es'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-900 dark:text-muted-foreground dark:hover:bg-muted dark:hover:text-foreground'
          }`}
        >
          ES
        </button>
        <button
          type='button'
          onClick={() => setLanguage('en')}
          title='English'
          aria-pressed={language === 'en'}
          className={`inline-flex h-6 min-w-[26px] cursor-pointer items-center justify-center rounded-md px-1.5 text-[10px] sm:h-7 sm:min-w-[34px] sm:px-2.5 sm:text-[11px] font-semibold tracking-wide transition-all duration-150 sm:min-w-[34px] sm:px-2.5 ${
            language === 'en'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-900 dark:text-muted-foreground dark:hover:bg-muted dark:hover:text-foreground'
          }`}
        >
          EN
        </button>
      </div>
    </div>
  );
}
