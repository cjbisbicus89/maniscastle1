'use client';
import { useKBar } from 'kbar';
import { IconSearch } from '@tabler/icons-react';
import { Button } from './ui/button';
import { useTranslation } from 'react-i18next';

export default function SearchInput() {
  const { t } = useTranslation('common');
  const { query } = useKBar();
  return (
    <div className='w-full space-y-2'>
      <Button
        variant='outline'
        className='bg-background text-muted-foreground relative h-9 w-full justify-start rounded-[0.5rem] text-sm font-normal shadow-none sm:pr-14 md:w-44 lg:w-64'
        onClick={query.toggle}
        title='Búsqueda rápida de módulos (Ctrl + K)'
      >
        <IconSearch className='mr-2 h-4 w-4 shrink-0' />
        <span className='truncate'>{t('search', 'Buscar módulo')}...</span>
        <kbd className='bg-muted pointer-events-none absolute top-[0.3rem] right-[0.3rem] hidden h-6 items-center gap-0.5 rounded border px-1.5 font-mono text-[10px] font-medium opacity-100 select-none sm:flex'>
          Ctrl K
        </kbd>
      </Button>
    </div>
  );
}
