'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { IconArrowRight, IconSearch, IconX } from '@tabler/icons-react';

export interface ModuleHubItem {
  id: string;
  step: string;
  category: string;
  title: string;
  description: string;
  badge: string;
  href: string;
  icon: React.ReactNode;
  secondaryHref?: string;
  secondaryLabel?: string;
}

export interface ModuleHubSupportLink {
  title: string;
  href: string;
  icon: React.ReactNode;
}

interface ModuleHubListProps {
  title: string;
  subtitle?: string;
  headerIcon: React.ReactNode;
  headerActions?: React.ReactNode;
  workflowStrip?: Array<{ step: string; label: string; tone: 'blue' | 'indigo' | 'amber' | 'emerald' }>;
  categories: string[];
  items: ModuleHubItem[];
  supportLinks?: ModuleHubSupportLink[];
  supportTitle?: string;
}

const TONE_MAP = {
  blue: 'border-sky-200 bg-sky-50/70 text-sky-900',
  indigo: 'border-indigo-200 bg-indigo-50/70 text-indigo-900',
  amber: 'border-amber-200 bg-amber-50/70 text-amber-900',
  emerald: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
};

export default function ModuleHubList({
  title,
  subtitle,
  headerIcon,
  headerActions,
  workflowStrip,
  categories,
  items,
  supportLinks,
  supportTitle = 'Accesos de Consulta Rápida',
}: ModuleHubListProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  const filtered = useMemo(() => {
    const q = search
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    return items.filter((item) => {
      if (selectedCategory !== 'Todos' && item.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${item.step} ${item.title} ${item.description} ${item.category} ${item.badge}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, search, selectedCategory]);

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        {/* Cabecera ejecutiva blanca */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              {headerIcon}
            </span>
            <div className='min-w-0'>
              <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
                {title}
              </h1>
              {subtitle && <p className='text-xs text-muted-foreground'>{subtitle}</p>}
            </div>
          </div>

          {headerActions && (
            <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
              {headerActions}
            </div>
          )}
        </div>

        {/* Franja opcional de flujo de estados */}
        {workflowStrip && workflowStrip.length > 0 && (
          <div className='grid grid-cols-2 gap-2.5 lg:grid-cols-4'>
            {workflowStrip.map((w) => (
              <div
                key={w.step}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold shadow-2xs ${TONE_MAP[w.tone]}`}
              >
                <span className='font-bold'>{w.step}</span>
                <span className='truncate'>{w.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Barra de búsqueda + filtros por etapa */}
        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card lg:flex-row lg:items-center lg:justify-between'>
          <div className='relative w-full lg:max-w-sm'>
            <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder='Buscar submódulo o proceso...'
              className='h-9 bg-white pl-9 pr-8 text-xs'
            />
            {search && (
              <button
                type='button'
                onClick={() => setSearch('')}
                className='absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground'
              >
                <IconX className='h-3.5 w-3.5' />
              </button>
            )}
          </div>

          <div className='flex flex-wrap items-center gap-1.5'>
            {['Todos', ...categories].map((cat) => (
              <Button
                key={cat}
                type='button'
                size='sm'
                variant={selectedCategory === cat ? 'default' : 'outline'}
                onClick={() => setSelectedCategory(cat)}
                className={
                  selectedCategory === cat
                    ? 'h-8 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800'
                    : 'h-8 border-emerald-950/15 bg-white px-3 text-xs text-slate-700 hover:bg-emerald-50'
                }
              >
                {cat}
              </Button>
            ))}
          </div>
        </div>

        {/* Lista ejecutiva ordenada (estilo Reportes) */}
        <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <Table>
            <TableHeader className='bg-slate-50/80 dark:bg-muted/40'>
              <TableRow>
                <TableHead className='w-[95px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                  Orden
                </TableHead>
                <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                  Módulo / Proceso
                </TableHead>
                <TableHead className='hidden text-[11px] font-semibold uppercase tracking-wider text-slate-500 md:table-cell'>
                  Etapa
                </TableHead>
                <TableHead className='hidden text-[11px] font-semibold uppercase tracking-wider text-slate-500 sm:table-cell'>
                  Enfoque
                </TableHead>
                <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                  Acceso
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-8 text-center text-xs text-muted-foreground'>
                    No hay módulos que coincidan con tu búsqueda.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((item) => (
                  <TableRow key={item.id} className='hover:bg-emerald-50/35'>
                    <TableCell className='align-middle'>
                      <Badge
                        variant='outline'
                        className='border-emerald-700/25 bg-emerald-50/70 font-mono text-[10.5px] font-semibold text-emerald-900'
                      >
                        {item.step}
                      </Badge>
                    </TableCell>
                    <TableCell className='align-middle'>
                      <div className='flex items-start gap-2.5'>
                        <span className='mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-emerald-800'>
                          {item.icon}
                        </span>
                        <div className='min-w-0'>
                          <p className='text-xs font-bold text-foreground sm:text-sm'>
                            {item.title}
                          </p>
                          <p className='text-[11px] text-muted-foreground'>{item.description}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className='hidden align-middle text-xs font-medium text-slate-700 md:table-cell'>
                      {item.category}
                    </TableCell>
                    <TableCell className='hidden align-middle sm:table-cell'>
                      <Badge variant='outline' className='border-slate-200 bg-white text-[10.5px] text-slate-700'>
                        {item.badge}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-right align-middle'>
                      <div className='flex items-center justify-end gap-1.5'>
                        {item.secondaryHref && item.secondaryLabel && (
                          <Link href={item.secondaryHref}>
                            <Button
                              variant='outline'
                              size='sm'
                              className='hidden h-8 border-emerald-700/25 bg-white px-2.5 text-xs text-emerald-800 hover:bg-emerald-50 sm:inline-flex'
                            >
                              {item.secondaryLabel}
                            </Button>
                          </Link>
                        )}
                        <Link
                          href={item.href}
                          target={item.href === '/pedidos' ? '_blank' : undefined}
                          rel={item.href === '/pedidos' ? 'noopener noreferrer' : undefined}
                        >
                          <Button
                            size='sm'
                            variant='outline'
                            className='h-8 gap-1 border-emerald-950/15 bg-white px-3 text-xs font-semibold text-foreground hover:border-emerald-700 hover:bg-emerald-50 hover:text-emerald-900'
                          >
                            Abrir
                            <IconArrowRight className='h-3.5 w-3.5' />
                          </Button>
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Accesos de soporte rápidos en una fila compacta */}
        {supportLinks && supportLinks.length > 0 && (
          <div className='flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <span className='text-xs font-semibold text-slate-700'>{supportTitle}</span>
            <div className='flex flex-wrap items-center gap-2'>
              {supportLinks.map((sup) => (
                <Link key={sup.href} href={sup.href}>
                  <Button
                    variant='outline'
                    size='sm'
                    className='h-8 gap-1.5 border-emerald-950/15 bg-white text-xs hover:bg-emerald-50'
                  >
                    {sup.icon}
                    {sup.title}
                  </Button>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
