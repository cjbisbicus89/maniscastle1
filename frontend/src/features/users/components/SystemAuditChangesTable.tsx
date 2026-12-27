'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchClient } from '@/lib/api/fetch-client';
import { downloadCsv } from '@/lib/export-csv';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { toast } from 'sonner';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Eye,
  History,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

export interface AuditFieldChange {
  field: string;
  label: string;
  before: string | number | boolean | null;
  after: string | number | boolean | null;
}

export interface SystemAuditEventRow {
  id: string;
  createdAt: string;
  actorEmail: string;
  actorRole?: string | null;
  module: string;
  action: 'CREAR' | 'MODIFICAR' | 'ELIMINAR' | 'ANULAR' | 'APROBAR' | 'RECHAZAR' | 'CAMBIO_ROL';
  entityType: string;
  entityId: string;
  summary: string;
  httpMethod: string;
  routePath?: string | null;
  ipAddress?: string | null;
  changesJson: AuditFieldChange[];
}

const MODULES_LIST = [
  'Compras',
  'Producción',
  'Inventario',
  'Ventas / POS',
  'Facturación',
  'Calidad',
  'Usuarios',
  'Roles y RBAC',
  'Auditoría',
];

const ACTIONS_LIST: Array<{ value: string; label: string }> = [
  { value: 'CREAR', label: 'Crear' },
  { value: 'MODIFICAR', label: 'Modificar' },
  { value: 'ELIMINAR', label: 'Eliminar' },
  { value: 'ANULAR', label: 'Anular' },
  { value: 'APROBAR', label: 'Aprobar' },
  { value: 'RECHAZAR', label: 'Rechazar' },
  { value: 'CAMBIO_ROL', label: 'Cambio de Rol' },
];

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDisplayVal(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined || val === '') return 'Vacío';
  if (typeof val === 'boolean') return val ? 'Sí' : 'No';
  return String(val);
}

function renderActionBadge(action: SystemAuditEventRow['action']) {
  switch (action) {
    case 'CREAR':
      return (
        <Badge variant='outline' className='border-emerald-300 bg-emerald-50 text-[10px] font-semibold text-emerald-800'>
          Crear
        </Badge>
      );
    case 'MODIFICAR':
      return (
        <Badge variant='outline' className='border-sky-300 bg-sky-50 text-[10px] font-semibold text-sky-800'>
          Modificar
        </Badge>
      );
    case 'ELIMINAR':
    case 'ANULAR':
    case 'RECHAZAR':
      return (
        <Badge variant='outline' className='border-red-300 bg-red-50 text-[10px] font-semibold text-red-700'>
          {action === 'ANULAR' ? 'Anular' : action === 'RECHAZAR' ? 'Rechazar' : 'Eliminar'}
        </Badge>
      );
    case 'APROBAR':
      return (
        <Badge variant='outline' className='border-teal-300 bg-teal-50 text-[10px] font-semibold text-teal-800'>
          Aprobar
        </Badge>
      );
    case 'CAMBIO_ROL':
      return (
        <Badge variant='outline' className='border-amber-300 bg-amber-50 text-[10px] font-semibold text-amber-800'>
          Cambio Rol
        </Badge>
      );
    default:
      return <Badge variant='outline'>{action}</Badge>;
  }
}

export const SystemAuditChangesTable: React.FC = () => {
  const [events, setEvents] = useState<SystemAuditEventRow[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({
    filteredTotal: 0,
    todayCount: 0,
    totalStored: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filtros optimizados para alto volumen (por defecto últimos 7 días)
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [daysRange, setDaysRange] = useState<string>('7');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [selectedEvent, setSelectedEvent] = useState<SystemAuditEventRow | null>(null);
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purging, setPurging] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setCurrentPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (moduleFilter !== 'all') params.set('module', moduleFilter);
      if (actionFilter !== 'all') params.set('action', actionFilter);
      if (daysRange === 'custom') {
        if (dateFrom) params.set('dateFrom', dateFrom);
        if (dateTo) params.set('dateTo', dateTo);
      } else if (daysRange !== 'all') {
        params.set('days', daysRange);
      }
      params.set('limit', String(pageSize));
      params.set('offset', String((currentPage - 1) * pageSize));

      const res = await fetchClient<any>(`/api/v1/audit/changes?${params.toString()}`);
      const payload = res?.data;
      const list: SystemAuditEventRow[] = Array.isArray(payload?.events) ? payload.events : [];
      const totalCount =
        typeof payload?.total === 'number'
          ? payload.total
          : typeof res?.total === 'number'
            ? res.total
            : list.length;

      setEvents(list);
      setTotal(totalCount);
      if (payload?.summary) {
        setSummary(payload.summary);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error al cargar historial de cambios');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, moduleFilter, actionFilter, daysRange, dateFrom, dateTo, currentPage, pageSize]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleExportCsv = () => {
    if (events.length === 0) {
      toast.info('No hay eventos visibles para exportar');
      return;
    }
    const headers = [
      'Fecha y Hora',
      'Usuario',
      'Rol',
      'Módulo',
      'Acción',
      'Entidad',
      'Registro',
      'Resumen',
      'Dato Anterior',
      'Dato Nuevo',
    ];
    const rows = events.map((ev) => {
      const changes = Array.isArray(ev.changesJson) ? ev.changesJson : [];
      const beforeSummary = changes
        .map((c) => `${c.label}: ${formatDisplayVal(c.before)}`)
        .join(' | ');
      const afterSummary = changes
        .map((c) => `${c.label}: ${formatDisplayVal(c.after)}`)
        .join(' | ');
      return [
        formatDateTime(ev.createdAt),
        ev.actorEmail,
        ev.actorRole || '',
        ev.module,
        ev.action,
        ev.entityType,
        ev.entityId,
        ev.summary,
        beforeSummary || '—',
        afterSummary || '—',
      ];
    });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`historial-cambios-auditoria-${stamp}.csv`, headers, rows);
    toast.success(`Exportados ${events.length} eventos de auditoría a Excel (CSV)`);
  };

  const handlePurgeOldEvents = async () => {
    setPurging(true);
    try {
      const res = await fetchClient<any>('/api/v1/audit/changes/purge?days=180', {
        method: 'DELETE',
      });
      const deleted = res?.data?.deleted ?? 0;
      toast.success(`Política de retención aplicada: ${deleted} evento(s) antiguos depurados.`);
      setPurgeOpen(false);
      await loadEvents();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo ejecutar la depuración');
    } finally {
      setPurging(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, currentPage - Math.floor(maxButtons / 2));
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    const nums: number[] = [];
    for (let i = start; i <= end; i += 1) nums.push(i);
    return nums;
  }, [currentPage, totalPages]);

  const hasFilters =
    Boolean(searchInput.trim()) ||
    moduleFilter !== 'all' ||
    actionFilter !== 'all' ||
    daysRange !== '7';

  return (
    <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
      <CardHeader className='space-y-3 border-b border-slate-100 pb-4'>
        <div className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
          <div className='flex items-center gap-2.5'>
            <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
              <History className='h-4 w-4' />
            </div>
            <CardTitle className='text-base font-bold text-slate-900'>
              Historial Automático de Cambios
            </CardTitle>
          </div>
          <div className='flex flex-wrap items-center gap-2'>
            <Badge variant='outline' className='border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-800'>
              Hoy: {summary.todayCount.toLocaleString('es-CO')}
            </Badge>
            <Badge variant='outline' className='border-slate-200 bg-slate-50 text-xs text-slate-600'>
              Histórico: {summary.totalStored.toLocaleString('es-CO')}
            </Badge>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-9 gap-1.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              onClick={loadEvents}
              disabled={loading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </Button>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-9 gap-1.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              onClick={handleExportCsv}
              disabled={loading || events.length === 0}
              title='Descargar eventos visibles en formato Excel (CSV)'
            >
              <Download className='h-3.5 w-3.5' />
              Exportar Excel
            </Button>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              className='h-9 gap-1.5 text-xs text-slate-500 hover:bg-red-50 hover:text-red-700'
              onClick={() => setPurgeOpen(true)}
              title='Depurar eventos con más de 180 días para mantener la tabla ágil'
            >
              <Trash2 className='h-3.5 w-3.5' />
              Retención (&gt;180d)
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className='space-y-4 pt-4'>
        {/* Filtros de fecha, módulo, acción y buscador */}
        <div className='flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3'>
          <div className='flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between'>
            <div className='flex w-full items-center gap-2 xl:w-auto'>
              <div className='relative w-full xl:w-72'>
                <Search className='pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400' />
                <Input
                  type='text'
                  autoComplete='off'
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setDebouncedSearch(searchInput.trim());
                      setCurrentPage(1);
                    }
                  }}
                  placeholder='Buscar usuario, código, producto...'
                  className='h-9 border-slate-200 bg-white pl-9 pr-8 text-xs'
                />
                {searchInput && (
                  <button
                    type='button'
                    onClick={() => {
                      setSearchInput('');
                      setDebouncedSearch('');
                      setCurrentPage(1);
                    }}
                    className='absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700'
                  >
                    <X className='h-3.5 w-3.5' />
                  </button>
                )}
              </div>
              <Button
                type='button'
                size='sm'
                onClick={() => {
                  setDebouncedSearch(searchInput.trim());
                  setCurrentPage(1);
                }}
                className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
              >
                <Search className='h-3.5 w-3.5' />
                Buscar
              </Button>
            </div>

            <div className='flex flex-wrap items-center gap-2'>
              <Select
                value={daysRange}
                onValueChange={(v) => {
                  setDaysRange(v);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className='h-9 w-[160px] border-slate-200 bg-white text-xs'>
                  <Calendar className='mr-1.5 h-3.5 w-3.5 text-slate-400' />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='1'>Últimas 24 horas</SelectItem>
                  <SelectItem value='7'>Últimos 7 días</SelectItem>
                  <SelectItem value='30'>Últimos 30 días</SelectItem>
                  <SelectItem value='90'>Últimos 90 días</SelectItem>
                  <SelectItem value='all'>Todo el historial</SelectItem>
                  <SelectItem value='custom'>Rango personalizado</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={moduleFilter}
                onValueChange={(v) => {
                  setModuleFilter(v);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className='h-9 w-[150px] border-slate-200 bg-white text-xs'>
                  <SelectValue placeholder='Módulo' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>Todos los módulos</SelectItem>
                  {MODULES_LIST.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={actionFilter}
                onValueChange={(v) => {
                  setActionFilter(v);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className='h-9 w-[140px] border-slate-200 bg-white text-xs'>
                  <SelectValue placeholder='Acción' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>Toda acción</SelectItem>
                  {ACTIONS_LIST.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {hasFilters && (
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  className='h-9 text-xs'
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedSearch('');
                    setDaysRange('7');
                    setDateFrom('');
                    setDateTo('');
                    setModuleFilter('all');
                    setActionFilter('all');
                    setCurrentPage(1);
                  }}
                >
                  <X className='mr-1 h-3.5 w-3.5' />
                  Limpiar
                </Button>
              )}
            </div>
          </div>

          {daysRange === 'custom' && (
            <div className='flex flex-wrap items-center gap-3 border-t pt-2.5 text-xs'>
              <div className='flex items-center gap-1.5'>
                <span className='text-muted-foreground'>Desde:</span>
                <Input
                  type='date'
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setCurrentPage(1);
                  }}
                  className='h-8 w-40 bg-background text-xs'
                />
              </div>
              <div className='flex items-center gap-1.5'>
                <span className='text-muted-foreground'>Hasta:</span>
                <Input
                  type='date'
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setCurrentPage(1);
                  }}
                  className='h-8 w-40 bg-background text-xs'
                />
              </div>
            </div>
          )}
        </div>

        {/* Tabla limpia: Fecha | Usuario | Módulo / Acción | Registro | Dato Anterior -> Dato Nuevo | Ver */}
        <div className='overflow-x-auto rounded-xl border border-slate-200/80 bg-white'>
          {loading ? (
            <div className='flex justify-center py-16'>
              <LoadingSpinner size='lg' />
            </div>
          ) : (
            <Table>
              <TableHeader className='bg-slate-50/80'>
                <TableRow>
                  <TableHead className='w-[155px] text-[10.5px] font-semibold uppercase tracking-wider'>
                    Fecha y Hora
                  </TableHead>
                  <TableHead className='w-[155px] text-[10.5px] font-semibold uppercase tracking-wider'>
                    Usuario
                  </TableHead>
                  <TableHead className='w-[155px] text-[10.5px] font-semibold uppercase tracking-wider'>
                    Módulo y Acción
                  </TableHead>
                  <TableHead className='w-[175px] text-[10.5px] font-semibold uppercase tracking-wider'>
                    Registro
                  </TableHead>
                  <TableHead className='text-[10.5px] font-semibold uppercase tracking-wider'>
                    Dato Anterior → Dato Nuevo
                  </TableHead>
                  <TableHead className='w-[80px] text-right text-[10.5px] font-semibold uppercase tracking-wider'>
                    Detalle
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className='h-32 text-center text-muted-foreground'>
                      <div className='flex flex-col items-center justify-center gap-1.5'>
                        <History className='h-7 w-7 opacity-35' />
                        <p className='text-sm font-medium text-foreground'>
                          Sin cambios registrados en el período seleccionado
                        </p>
                        <p className='text-xs'>
                          Cada vez que un usuario cree, modifique, anule o elimine un registro en el ERP aparecerá aquí automáticamente.
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  events.map((ev) => {
                    const changes = Array.isArray(ev.changesJson) ? ev.changesJson : [];
                    const firstChange = changes[0];
                    const extraCount = Math.max(0, changes.length - 1);

                    return (
                      <TableRow key={ev.id} className='hover:bg-muted/30'>
                        <TableCell className='whitespace-nowrap font-mono text-[11px] text-muted-foreground'>
                          {formatDateTime(ev.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className='flex flex-col'>
                            <span className='max-w-[150px] truncate text-xs font-semibold text-foreground'>
                              {ev.actorEmail}
                            </span>
                            {ev.actorRole && (
                              <span className='text-[10.5px] text-muted-foreground'>
                                {ev.actorRole}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className='flex flex-wrap items-center gap-1'>
                            <Badge variant='outline' className='text-[10px]'>
                              {ev.module}
                            </Badge>
                            {renderActionBadge(ev.action)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className='flex flex-col'>
                            <span className='text-xs font-medium text-foreground'>
                              {ev.entityType}
                            </span>
                            <span className='max-w-[165px] truncate font-mono text-[10.5px] text-muted-foreground'>
                              {ev.entityId}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {firstChange ? (
                            <div className='flex flex-wrap items-center gap-1.5 text-xs'>
                              <span className='font-semibold text-foreground'>
                                {firstChange.label}:
                              </span>
                              {firstChange.before !== null && (
                                <span className='max-w-[140px] truncate rounded bg-red-50 px-1.5 py-0.5 text-[11px] text-red-700 line-through'>
                                  {formatDisplayVal(firstChange.before)}
                                </span>
                              )}
                              {firstChange.before !== null && (
                                <ArrowRight className='h-3 w-3 shrink-0 text-muted-foreground' />
                              )}
                              <span className='max-w-[160px] truncate rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800'>
                                {formatDisplayVal(firstChange.after)}
                              </span>
                              {extraCount > 0 && (
                                <Badge variant='outline' className='h-5 px-1.5 text-[10px] text-muted-foreground'>
                                  +{extraCount} más
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className='text-xs text-muted-foreground'>{ev.summary}</span>
                          )}
                        </TableCell>
                        <TableCell className='text-right'>
                          <Button
                            type='button'
                            variant='outline'
                            size='sm'
                            className='h-7 gap-1 px-2 text-[11px]'
                            onClick={() => setSelectedEvent(ev)}
                          >
                            <Eye className='h-3.5 w-3.5' />
                            Ver
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Paginación real en servidor */}
        <div className='flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-2.5 text-xs sm:flex-row'>
          <div className='flex items-center gap-3 text-muted-foreground'>
            <span>
              Mostrando{' '}
              <strong className='text-foreground'>
                {total === 0 ? 0 : (currentPage - 1) * pageSize + 1}
              </strong>
              {' - '}
              <strong className='text-foreground'>{Math.min(currentPage * pageSize, total)}</strong>{' '}
              de <strong className='text-foreground'>{total}</strong> eventos
            </span>
            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                setPageSize(Number(v) || 25);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className='h-7 w-[74px] bg-background text-xs'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='10'>10</SelectItem>
                <SelectItem value='25'>25</SelectItem>
                <SelectItem value='50'>50</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className='flex items-center gap-1'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-7 w-7 p-0'
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(1)}
            >
              <ChevronsLeft className='h-3.5 w-3.5' />
            </Button>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-7 w-7 p-0'
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className='h-3.5 w-3.5' />
            </Button>
            {pageNumbers.map((num) => (
              <Button
                key={num}
                type='button'
                size='sm'
                variant={num === currentPage ? 'default' : 'outline'}
                className={`h-7 min-w-7 px-2 text-xs ${
                  num === currentPage ? 'bg-emerald-700 text-white hover:bg-emerald-800' : ''
                }`}
                onClick={() => setCurrentPage(num)}
              >
                {num}
              </Button>
            ))}
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-7 w-7 p-0'
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className='h-3.5 w-3.5' />
            </Button>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-7 w-7 p-0'
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(totalPages)}
            >
              <ChevronsRight className='h-3.5 w-3.5' />
            </Button>
          </div>
        </div>
      </CardContent>

      {/* Modal Ver Detalle Completo (Dato Anterior vs Dato Nuevo en español) */}
      <Dialog open={Boolean(selectedEvent)} onOpenChange={(open) => !open && setSelectedEvent(null)}>
        <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle className='flex flex-wrap items-center gap-2'>
              <span>{selectedEvent?.summary}</span>
            </DialogTitle>
            <DialogDescription>
              Detalle exacto de cambios registrados automáticamente en el sistema.
            </DialogDescription>
          </DialogHeader>

          {selectedEvent && (
            <div className='space-y-4 text-xs'>
              <div className='grid grid-cols-1 gap-3 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2'>
                <div>
                  <span className='text-muted-foreground'>Fecha y Hora:</span>
                  <p className='font-mono font-semibold'>{formatDateTime(selectedEvent.createdAt)}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Usuario responsable:</span>
                  <p className='font-semibold'>{selectedEvent.actorEmail}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Módulo y Acción:</span>
                  <div className='mt-0.5 flex items-center gap-1.5'>
                    <Badge variant='outline'>{selectedEvent.module}</Badge>
                    {renderActionBadge(selectedEvent.action)}
                  </div>
                </div>
                <div>
                  <span className='text-muted-foreground'>Documento / Registro:</span>
                  <p className='font-mono font-semibold'>
                    {selectedEvent.entityType} · {selectedEvent.entityId}
                  </p>
                </div>
              </div>

              {selectedEvent.changesJson && selectedEvent.changesJson.length > 0 ? (
                <div className='space-y-1.5'>
                  <p className='font-semibold text-foreground'>
                    Campos modificados ({selectedEvent.changesJson.length})
                  </p>
                  <div className='overflow-x-auto rounded-lg border'>
                    <Table>
                      <TableHeader className='bg-muted/40'>
                        <TableRow>
                          <TableHead className='text-[10px] uppercase'>Campo</TableHead>
                          <TableHead className='text-[10px] uppercase'>Dato Anterior</TableHead>
                          <TableHead className='text-[10px] uppercase'>Dato Nuevo</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedEvent.changesJson.map((ch, idx) => (
                          <TableRow key={`${ch.field}-${idx}`}>
                            <TableCell className='text-xs font-semibold'>{ch.label}</TableCell>
                            <TableCell className='text-xs text-red-700'>
                              {ch.before !== null ? (
                                <span className='line-through'>{formatDisplayVal(ch.before)}</span>
                              ) : (
                                <span className='italic text-muted-foreground'>—</span>
                              )}
                            </TableCell>
                            <TableCell className='text-xs font-semibold text-emerald-800'>
                              {formatDisplayVal(ch.after)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <p className='rounded-lg border bg-muted/15 p-3 text-muted-foreground'>
                  Operación registrada sin cambios de campos adicionales.
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setSelectedEvent(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Confirmación Política de Retención */}
      <Dialog open={purgeOpen} onOpenChange={setPurgeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aplicar Política de Retención (&gt;180 días)</DialogTitle>
            <DialogDescription>
              Esta acción depurará los eventos automáticos con más de 180 días de antigüedad para mantener el rendimiento óptimo de la base de datos. Los registros de Control Dual no se eliminan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setPurgeOpen(false)} disabled={purging}>
              Cancelar
            </Button>
            <Button type='button' variant='destructive' onClick={handlePurgeOldEvents} disabled={purging}>
              {purging ? 'Depurando...' : 'Depurar antiguos (>180 días)'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default SystemAuditChangesTable;
