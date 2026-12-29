'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchClient } from '@/lib/api/fetch-client';
import { downloadCsv } from '@/lib/export-csv';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { SystemAuditChangesTable } from '@/features/users/components/SystemAuditChangesTable';
import { toast } from 'sonner';
import {
  ClipboardList,
  Eye,
  Pencil,
  Trash2,
  RefreshCw,
  Plus,
  Search,
  X,
  ShieldCheck,
  Activity,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  UserCheck,
  XCircle,
  RotateCcw,
  GitCompare,
  History,
  Download,
} from 'lucide-react';

type AuditSeverity = 'alta' | 'media' | 'baja';
type AuditStatus = 'pendiente' | 'en_revision' | 'resuelto' | 'cerrado';
type DualControlStatus =
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'approved'
  | 'rejected';

/**
 * Estructura interna del documento persistido de forma privada en el BFF (JSONB).
 * Nunca se expone como código crudo en la interfaz de usuario.
 */
interface InternalAuditPayload {
  title: string;
  module: string;
  actionType: string;
  severity: AuditSeverity;
  status: AuditStatus;
  referenceDocument?: string | null;
  responsible?: string | null;
  description: string;
  observations?: string | null;
  eventDate: string;
}

interface DualControlHistoryEntry {
  action:
    | 'request_create'
    | 'request_update'
    | 'request_delete'
    | 'approve'
    | 'reject'
    | 'cancel_request';
  actor: string;
  timestamp: string;
  note?: string;
}

interface DualControlMetadata {
  requestType: 'create' | 'update' | 'delete' | null;
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  previousStatus?: 'approved' | 'rejected' | null;
  history: DualControlHistoryEntry[];
}

interface AuditRecordRow {
  id: string;
  code: string;
  dualControlStatus: DualControlStatus;
  payload: InternalAuditPayload;
  pendingPayload: InternalAuditPayload | null;
  dualControl: DualControlMetadata;
  changedFields: string[];
  canApprove: boolean;
  canCancel: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ActivityLogRow {
  name: string;
  user: string;
  operation: string;
  subject: string;
  status: string;
  reference_doctype?: string | null;
  reference_name?: string | null;
  creation: string;
}

interface AccessLogRow {
  name: string;
  user: string;
  operation?: string;
  export_type?: string;
  reference_doctype?: string;
  report_name?: string;
  page?: string;
  method?: string;
  creation: string;
}

interface AuditFormState {
  title: string;
  module: string;
  actionType: string;
  severity: AuditSeverity;
  status: AuditStatus;
  referenceDocument: string;
  responsible: string;
  description: string;
  observations: string;
  eventDate: string;
}

const AUDIT_MODULES = [
  'Compras',
  'Producción',
  'Inventario',
  'Ventas',
  'Facturación',
  'Usuarios / RBAC',
  'Seguridad',
  'General',
];

const AUDIT_ACTION_TYPES = [
  'Revisión',
  'Incidencia',
  'Control Interno',
  'Inventario / FEFO',
  'Calidad',
  'Anulación',
  'Acceso / Seguridad',
];

const PENDING_DUAL_STATES: DualControlStatus[] = [
  'pending_create',
  'pending_update',
  'pending_delete',
];

const FIELD_LABELS_ES: Record<string, string> = {
  title: 'Título / Asunto',
  module: 'Módulo',
  actionType: 'Tipo de Registro',
  severity: 'Severidad',
  status: 'Estado Operativo',
  referenceDocument: 'Documento de Referencia',
  responsible: 'Responsable',
  description: 'Descripción / Hallazgo',
  observations: 'Observaciones / Plan de Acción',
  eventDate: 'Fecha del Evento',
};

const SEVERITY_LABELS_ES: Record<string, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};

const STATUS_LABELS_ES: Record<string, string> = {
  pendiente: 'Pendiente',
  en_revision: 'En Revisión',
  resuelto: 'Resuelto',
  cerrado: 'Cerrado',
};

const HISTORY_ACTION_LABELS: Record<DualControlHistoryEntry['action'], string> = {
  request_create: 'Solicitud de nuevo registro',
  request_update: 'Solicitud de modificación',
  request_delete: 'Solicitud de eliminación',
  approve: 'Aprobación de Control Dual (4 Ojos)',
  reject: 'Rechazo de Control Dual',
  cancel_request: 'Retiro de solicitud por el solicitante',
};

const EMPTY_FORM: AuditFormState = {
  title: '',
  module: 'General',
  actionType: 'Revisión',
  severity: 'media',
  status: 'pendiente',
  referenceDocument: '',
  responsible: '',
  description: '',
  observations: '',
  eventDate: new Date().toISOString().slice(0, 10),
};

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
  });
}

function formatDateOnly(value?: string | null): string {
  if (!value) return '—';
  const str = String(value).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-');
    return `${d}/${m}/${y}`;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatFieldValueEs(fieldKey: string, val: unknown): string {
  if (val === null || val === undefined || val === '') return 'Sin especificar';
  const str = String(val);
  if (fieldKey === 'severity') return SEVERITY_LABELS_ES[str] || str;
  if (fieldKey === 'status') return STATUS_LABELS_ES[str] || str;
  if (fieldKey === 'eventDate') return formatDateOnly(str);
  return str;
}

function renderSeverityBadge(severity?: AuditSeverity) {
  switch (severity) {
    case 'alta':
      return (
        <Badge variant='outline' className='border-red-300 bg-red-50 font-semibold text-red-700'>
          Alta
        </Badge>
      );
    case 'media':
      return (
        <Badge variant='outline' className='border-amber-300 bg-amber-50 font-semibold text-amber-800'>
          Media
        </Badge>
      );
    default:
      return (
        <Badge variant='outline' className='border-slate-300 bg-slate-50 font-medium text-slate-700'>
          Baja
        </Badge>
      );
  }
}

function renderStatusBadge(status?: AuditStatus) {
  switch (status) {
    case 'pendiente':
      return (
        <Badge variant='outline' className='border-amber-300 bg-amber-50 text-amber-800'>
          Pendiente
        </Badge>
      );
    case 'en_revision':
      return (
        <Badge variant='outline' className='border-sky-300 bg-sky-50 text-sky-800'>
          En Revisión
        </Badge>
      );
    case 'resuelto':
      return (
        <Badge variant='outline' className='border-emerald-300 bg-emerald-50 text-emerald-700'>
          Resuelto
        </Badge>
      );
    case 'cerrado':
      return (
        <Badge variant='outline' className='border-slate-300 bg-slate-100 text-slate-700'>
          Cerrado
        </Badge>
      );
    default:
      return <Badge variant='outline'>{status || 'Pendiente'}</Badge>;
  }
}

function renderDualStatusBadge(status: DualControlStatus) {
  switch (status) {
    case 'approved':
      return (
        <Badge
          variant='outline'
          className='gap-1 border-emerald-300 bg-emerald-50 font-semibold text-emerald-800'
          title='Validado por un segundo usuario autorizado'
        >
          <CheckCircle2 className='h-3 w-3' />
          Aprobado
        </Badge>
      );
    case 'pending_create':
      return (
        <Badge
          variant='outline'
          className='gap-1 border-amber-300 bg-amber-50 font-semibold text-amber-800'
          title='Requiere aprobación de un segundo usuario autorizado'
        >
          <Clock className='h-3 w-3' />
          Por Aprobar (Alta)
        </Badge>
      );
    case 'pending_update':
      return (
        <Badge
          variant='outline'
          className='gap-1 border-sky-300 bg-sky-50 font-semibold text-sky-800'
          title='Cambios propuestos en espera de aprobación por un segundo usuario'
        >
          <GitCompare className='h-3 w-3' />
          Por Aprobar (Edición)
        </Badge>
      );
    case 'pending_delete':
      return (
        <Badge
          variant='outline'
          className='gap-1 border-red-300 bg-red-50 font-semibold text-red-700'
          title='Solicitud de eliminación en espera de aprobación por un segundo usuario'
        >
          <AlertTriangle className='h-3 w-3' />
          Por Aprobar (Baja)
        </Badge>
      );
    case 'rejected':
      return (
        <Badge
          variant='outline'
          className='gap-1 border-rose-300 bg-rose-50 font-semibold text-rose-800'
        >
          <XCircle className='h-3 w-3' />
          Rechazado
        </Badge>
      );
    default:
      return <Badge variant='outline'>{status}</Badge>;
  }
}

interface AuditManagementPanelProps {
  initialSubTab?: 'changes' | 'records';
}

export const AuditManagementPanel: React.FC<AuditManagementPanelProps> = ({
  initialSubTab = 'changes',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<string>(initialSubTab);

  useEffect(() => {
    setActiveSubTab(initialSubTab);
  }, [initialSubTab]);
  const [records, setRecords] = useState<AuditRecordRow[]>([]);
  const [recordsTotal, setRecordsTotal] = useState(0);
  const [currentActor, setCurrentActor] = useState<string>('');
  const [summary, setSummary] = useState({
    total: 0,
    approved: 0,
    pendingApproval: 0,
    awaitingMyApproval: 0,
    rejected: 0,
    alta: 0,
    abiertos: 0,
  });
  const [loadingRecords, setLoadingRecords] = useState(true);

  // Filtros y paginación
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dualStatusFilter, setDualStatusFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modales limpios de negocio (cero exposición de JSON crudo)
  const [viewRecord, setViewRecord] = useState<AuditRecordRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AuditRecordRow | null>(null);
  const [formState, setFormState] = useState<AuditFormState>(EMPTY_FORM);
  const [makerNote, setMakerNote] = useState<string>('');
  const [savingForm, setSavingForm] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AuditRecordRow | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<AuditRecordRow | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Bitácoras automáticas del sistema
  const [activityLogs, setActivityLogs] = useState<ActivityLogRow[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activitySearch, setActivitySearch] = useState('');
  const [viewActivity, setViewActivity] = useState<ActivityLogRow | null>(null);

  const [accessLogs, setAccessLogs] = useState<AccessLogRow[]>([]);
  const [loadingAccess, setLoadingAccess] = useState(false);
  const [accessSearch, setAccessSearch] = useState('');
  const [viewAccess, setViewAccess] = useState<AccessLogRow | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setCurrentPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadAuditRecords = useCallback(async () => {
    setLoadingRecords(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (dualStatusFilter !== 'all') params.set('dualStatus', dualStatusFilter);
      if (moduleFilter !== 'all') params.set('module', moduleFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (severityFilter !== 'all') params.set('severity', severityFilter);
      params.set('limit', String(pageSize));
      params.set('offset', String((currentPage - 1) * pageSize));

      const res = await fetchClient<any>(`/api/v1/audit/records?${params.toString()}`);
      const payload = res?.data;
      const list: AuditRecordRow[] = Array.isArray(payload?.records)
        ? payload.records
        : Array.isArray(payload)
          ? payload
          : [];
      const totalCount =
        typeof payload?.total === 'number'
          ? payload.total
          : typeof res?.total === 'number'
            ? res.total
            : list.length;

      setRecords(list);
      setRecordsTotal(totalCount);
      if (payload?.currentActor) {
        setCurrentActor(String(payload.currentActor));
      }
      if (payload?.summary) {
        setSummary(payload.summary);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error al cargar registros de auditoría');
      setRecords([]);
    } finally {
      setLoadingRecords(false);
    }
  }, [
    debouncedSearch,
    dualStatusFilter,
    moduleFilter,
    statusFilter,
    severityFilter,
    currentPage,
    pageSize,
  ]);

  const loadActivityLogs = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const res = await fetchClient<ActivityLogRow[]>('/api/v1/audit/activity?limit=100');
      setActivityLogs(Array.isArray(res?.data) ? res.data : []);
    } catch {
      toast.error('Error al cargar bitácora de actividad del sistema');
      setActivityLogs([]);
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  const loadAccessLogs = useCallback(async () => {
    setLoadingAccess(true);
    try {
      const res = await fetchClient<AccessLogRow[]>('/api/v1/audit/access?limit=100');
      setAccessLogs(Array.isArray(res?.data) ? res.data : []);
    } catch {
      toast.error('Error al cargar bitácora de accesos y exportaciones');
      setAccessLogs([]);
    } finally {
      setLoadingAccess(false);
    }
  }, []);

  useEffect(() => {
    loadAuditRecords();
  }, [loadAuditRecords]);

  useEffect(() => {
    loadActivityLogs();
    loadAccessLogs();
  }, [loadActivityLogs, loadAccessLogs]);

  const handleExportRecordsCsv = () => {
    if (records.length === 0) {
      toast.info('No hay registros de auditoría para exportar');
      return;
    }
    const headers = [
      'Código',
      'Título',
      'Módulo',
      'Tipo',
      'Referencia',
      'Responsable',
      'Severidad',
      'Estado Operativo',
      'Estado Validación',
      'Solicitante',
      'Validador',
      'Fecha Evento',
    ];
    const rows = records.map((rec) => {
      const p = rec.payload;
      const dc = rec.dualControl;
      return [
        rec.code,
        p.title,
        p.module,
        p.actionType,
        p.referenceDocument || '',
        p.responsible || '',
        p.severity,
        p.status,
        rec.dualControlStatus,
        dc.requestedBy || '',
        dc.reviewedBy || '',
        p.eventDate || rec.createdAt?.slice(0, 10) || '',
      ];
    });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`registros-auditoria-control-dual-${stamp}.csv`, headers, rows);
    toast.success(`Exportados ${records.length} registro(s) a Excel (CSV)`);
  };

  const openCreateModal = () => {
    setEditingRecord(null);
    setFormState({
      ...EMPTY_FORM,
      eventDate: new Date().toISOString().slice(0, 10),
    });
    setMakerNote('');
    setFormOpen(true);
  };

  const openEditModal = (rec: AuditRecordRow) => {
    const src = rec.pendingPayload || rec.payload;
    setEditingRecord(rec);
    setFormState({
      title: src?.title || '',
      module: src?.module || 'General',
      actionType: src?.actionType || 'Revisión',
      severity: src?.severity || 'media',
      status: src?.status || 'pendiente',
      referenceDocument: src?.referenceDocument || '',
      responsible: src?.responsible || '',
      description: src?.description || '',
      observations: src?.observations || '',
      eventDate: src?.eventDate
        ? String(src.eventDate).slice(0, 10)
        : new Date().toISOString().slice(0, 10),
    });
    setMakerNote('');
    setFormOpen(true);
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formState.title.trim().length < 3) {
      toast.error('El título o asunto debe tener al menos 3 caracteres.');
      return;
    }
    if (formState.description.trim().length < 5) {
      toast.error('La descripción del hallazgo debe tener al menos 5 caracteres.');
      return;
    }

    const cleanPayload: InternalAuditPayload = {
      title: formState.title.trim(),
      module: formState.module || 'General',
      actionType: formState.actionType || 'Revisión',
      severity: formState.severity || 'media',
      status: formState.status || 'pendiente',
      referenceDocument: formState.referenceDocument.trim() || null,
      responsible: formState.responsible.trim() || null,
      description: formState.description.trim(),
      observations: formState.observations.trim() || null,
      eventDate: formState.eventDate || new Date().toISOString().slice(0, 10),
    };

    setSavingForm(true);
    try {
      if (editingRecord) {
        await fetchClient(`/api/v1/audit/records/${encodeURIComponent(editingRecord.id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            payload: cleanPayload,
            note: makerNote.trim() || undefined,
          }),
        });
        toast.success(
          `Modificación enviada a Control Dual para ${editingRecord.code}. Un segundo usuario autorizado debe validarla.`,
        );
      } else {
        await fetchClient('/api/v1/audit/records', {
          method: 'POST',
          body: JSON.stringify({
            payload: cleanPayload,
            note: makerNote.trim() || undefined,
          }),
        });
        toast.success(
          'Registro creado en Control Dual. Queda pendiente de validación por un segundo usuario.',
        );
      }

      setFormOpen(false);
      setEditingRecord(null);
      await loadAuditRecords();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo guardar la solicitud de auditoría');
    } finally {
      setSavingForm(false);
    }
  };

  const handleRequestDelete = async () => {
    if (!deleteTarget) return;
    if (deleteReason.trim().length < 5) {
      toast.error('Indica el motivo de eliminación (mínimo 5 caracteres).');
      return;
    }
    setDeleting(true);
    try {
      await fetchClient(
        `/api/v1/audit/records/${encodeURIComponent(deleteTarget.id)}?note=${encodeURIComponent(
          deleteReason.trim(),
        )}`,
        {
          method: 'DELETE',
          body: JSON.stringify({ note: deleteReason.trim() }),
        },
      );
      toast.success(
        `Solicitud de eliminación enviada para ${deleteTarget.code}. Requiere validación de un segundo usuario.`,
      );
      setDeleteTarget(null);
      setDeleteReason('');
      await loadAuditRecords();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo solicitar la eliminación');
    } finally {
      setDeleting(false);
    }
  };

  const handleCancelOwnRequest = async (rec: AuditRecordRow) => {
    try {
      await fetchClient(`/api/v1/audit/records/${encodeURIComponent(rec.id)}/cancel-request`, {
        method: 'POST',
      });
      toast.success(`Solicitud pendiente de ${rec.code} retirada correctamente`);
      await loadAuditRecords();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo retirar la solicitud');
    }
  };

  const handleApproveDualControl = async () => {
    if (!reviewTarget) return;
    setReviewSubmitting(true);
    try {
      await fetchClient(`/api/v1/audit/records/${encodeURIComponent(reviewTarget.id)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ note: reviewNote.trim() || undefined }),
      });
      toast.success(`Control Dual aprobado para ${reviewTarget.code}`);
      setReviewTarget(null);
      setReviewNote('');
      await loadAuditRecords();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo aprobar la solicitud');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleRejectDualControl = async () => {
    if (!reviewTarget) return;
    if (reviewNote.trim().length < 5) {
      toast.error('Para rechazar la solicitud debes indicar el motivo (mínimo 5 caracteres).');
      return;
    }
    setReviewSubmitting(true);
    try {
      await fetchClient(`/api/v1/audit/records/${encodeURIComponent(reviewTarget.id)}/reject`, {
        method: 'POST',
        body: JSON.stringify({ note: reviewNote.trim() }),
      });
      toast.success(`Solicitud de ${reviewTarget.code} rechazada`);
      setReviewTarget(null);
      setReviewNote('');
      await loadAuditRecords();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo rechazar la solicitud');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(recordsTotal / pageSize));
  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, currentPage - Math.floor(maxButtons / 2));
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    const nums: number[] = [];
    for (let i = start; i <= end; i += 1) nums.push(i);
    return nums;
  }, [currentPage, totalPages]);

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    dualStatusFilter !== 'all' ||
    moduleFilter !== 'all' ||
    statusFilter !== 'all' ||
    severityFilter !== 'all';

  const clearAllFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setDualStatusFilter('all');
    setModuleFilter('all');
    setStatusFilter('all');
    setSeverityFilter('all');
    setCurrentPage(1);
  };

  const filteredActivity = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    if (!q) return activityLogs;
    return activityLogs.filter((row) =>
      [row.user, row.operation, row.subject, row.status, row.reference_doctype, row.reference_name]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [activityLogs, activitySearch]);

  const filteredAccess = useMemo(() => {
    const q = accessSearch.trim().toLowerCase();
    if (!q) return accessLogs;
    return accessLogs.filter((row) =>
      [row.user, row.operation, row.export_type, row.reference_doctype, row.report_name, row.page, row.method]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [accessLogs, accessSearch]);

  return (
    <div className='space-y-5'>
      {/* KPIs Ejecutivos de Auditoría */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Total Registros
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {summary.total}
          </p>
        </div>

        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
            Por Aprobar
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
            {summary.pendingApproval}
          </p>
        </div>

        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
            Aprobados
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
            {summary.approved}
          </p>
        </div>

        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-700'>
            Severidad Alta
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>
            {summary.alta}
          </p>
        </div>
      </div>

      {/* Sub-pestañas del Módulo de Auditoría */}
      <Tabs value={activeSubTab} onValueChange={setActiveSubTab} className='space-y-4'>
        <TabsList className='flex h-auto flex-wrap gap-1 rounded-xl border border-emerald-950/10 bg-white p-1 shadow-xs'>
          <TabsTrigger value='changes' className='gap-1.5 rounded-lg text-xs'>
            <History className='h-3.5 w-3.5' />
            Historial de Cambios
          </TabsTrigger>
          <TabsTrigger value='records' className='gap-1.5 rounded-lg text-xs'>
            <ShieldCheck className='h-3.5 w-3.5' />
            Control Dual ({summary.total})
          </TabsTrigger>
          <TabsTrigger value='activity' className='gap-1.5 rounded-lg text-xs'>
            <Activity className='h-3.5 w-3.5' />
            Actividad del Sistema ({activityLogs.length})
          </TabsTrigger>
          <TabsTrigger value='access' className='gap-1.5 rounded-lg text-xs'>
            <FileSpreadsheet className='h-3.5 w-3.5' />
            Accesos y Exportaciones ({accessLogs.length})
          </TabsTrigger>
        </TabsList>

        {/* =================================================================== */}
        {/* SUB-TAB 0: HISTORIAL AUTOMÁTICO DE CAMBIOS (ANTERIOR -> NUEVO)      */}
        {/* =================================================================== */}
        <TabsContent value='changes' className='space-y-4'>
          <SystemAuditChangesTable />
        </TabsContent>

        {/* =================================================================== */}
        {/* SUB-TAB 1: TABLA DE REGISTROS CON CONTROL DUAL (4 OJOS)             */}
        {/* =================================================================== */}
        <TabsContent value='records' className='space-y-4'>
          <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
            <CardHeader className='flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center'>
              <div className='flex items-center gap-2.5'>
                <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
                  <ShieldCheck className='h-4 w-4' />
                </div>
                <CardTitle className='text-base font-bold text-slate-900'>
                  Registros de Auditoría
                </CardTitle>
              </div>

              <div className='flex flex-wrap items-center gap-2'>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='h-9 gap-1.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  onClick={loadAuditRecords}
                  disabled={loadingRecords}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingRecords ? 'animate-spin' : ''}`} />
                  Actualizar
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='h-9 gap-1.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  onClick={handleExportRecordsCsv}
                  disabled={loadingRecords || records.length === 0}
                  title='Descargar registros en formato Excel (CSV)'
                >
                  <Download className='h-3.5 w-3.5' />
                  Exportar Excel
                </Button>
                <Button
                  type='button'
                  size='sm'
                  className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
                  onClick={openCreateModal}
                >
                  <Plus className='h-4 w-4' />
                  Nuevo Registro
                </Button>
              </div>
            </CardHeader>

            <CardContent className='space-y-4 pt-4'>
              {/* Barra de búsqueda y filtros */}
              <div className='flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 xl:flex-row xl:items-center xl:justify-between'>
                <div className='flex w-full items-center gap-2 xl:w-auto'>
                  <div className='relative w-full xl:w-64'>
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
                      placeholder='Buscar código, hallazgo, responsable...'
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
                        aria-label='Limpiar búsqueda'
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
                    value={dualStatusFilter}
                    onValueChange={(v) => {
                      setDualStatusFilter(v);
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className='h-9 w-[175px] border-slate-200 bg-white text-xs'>
                      <SelectValue placeholder='Validación' />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='all'>Toda validación</SelectItem>
                      <SelectItem value='pending'>Pendientes de firma</SelectItem>
                      <SelectItem value='approved'>Validados (4 Ojos)</SelectItem>
                      <SelectItem value='pending_create'>Pendientes de Alta</SelectItem>
                      <SelectItem value='pending_update'>Modificación pendiente</SelectItem>
                      <SelectItem value='pending_delete'>Eliminación pendiente</SelectItem>
                      <SelectItem value='rejected'>Rechazados</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={moduleFilter}
                    onValueChange={(v) => {
                      setModuleFilter(v);
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className='h-9 w-[145px] border-slate-200 bg-white text-xs'>
                      <SelectValue placeholder='Módulo' />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='all'>Todos los módulos</SelectItem>
                      {AUDIT_MODULES.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={statusFilter}
                    onValueChange={(v) => {
                      setStatusFilter(v);
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className='h-9 w-[135px] border-slate-200 bg-white text-xs'>
                      <SelectValue placeholder='Estado' />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='all'>Todo estado</SelectItem>
                      <SelectItem value='pendiente'>Pendiente</SelectItem>
                      <SelectItem value='en_revision'>En Revisión</SelectItem>
                      <SelectItem value='resuelto'>Resuelto</SelectItem>
                      <SelectItem value='cerrado'>Cerrado</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={severityFilter}
                    onValueChange={(v) => {
                      setSeverityFilter(v);
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className='h-9 w-[130px] border-slate-200 bg-white text-xs'>
                      <SelectValue placeholder='Severidad' />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='all'>Toda severidad</SelectItem>
                      <SelectItem value='alta'>Alta</SelectItem>
                      <SelectItem value='media'>Media</SelectItem>
                      <SelectItem value='baja'>Baja</SelectItem>
                    </SelectContent>
                  </Select>

                  {hasActiveFilters && (
                    <Button
                      type='button'
                      variant='ghost'
                      size='sm'
                      className='h-9 text-xs text-slate-600'
                      onClick={clearAllFilters}
                    >
                      <X className='mr-1 h-3.5 w-3.5' />
                      Limpiar
                    </Button>
                  )}
                </div>
              </div>

              {/* Tabla principal de registros */}
              <div className='overflow-x-auto rounded-xl border border-slate-200/80 bg-white'>
                {loadingRecords ? (
                  <div className='flex justify-center py-16'>
                    <LoadingSpinner size='lg' />
                  </div>
                ) : (
                  <Table>
                    <TableHeader className='bg-slate-50/80'>
                      <TableRow>
                        <TableHead className='w-[130px] text-[10.5px] font-semibold uppercase tracking-wider'>
                          Código / Fecha
                        </TableHead>
                        <TableHead className='w-[150px] text-[10.5px] font-semibold uppercase tracking-wider'>
                          Módulo / Ref.
                        </TableHead>
                        <TableHead className='text-[10.5px] font-semibold uppercase tracking-wider'>
                          Registro / Hallazgo
                        </TableHead>
                        <TableHead className='w-[195px] text-[10.5px] font-semibold uppercase tracking-wider'>
                          Validación
                        </TableHead>
                        <TableHead className='w-[135px] text-[10.5px] font-semibold uppercase tracking-wider'>
                          Severidad / Estado
                        </TableHead>
                        <TableHead className='w-[290px] text-right text-[10.5px] font-semibold uppercase tracking-wider'>
                          Acciones
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {records.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className='h-36 text-center text-muted-foreground'>
                            <div className='flex flex-col items-center justify-center gap-2'>
                              <ClipboardList className='h-8 w-8 opacity-35' />
                              <span className='text-sm font-medium text-foreground'>
                                {hasActiveFilters
                                  ? 'No se encontraron registros con los filtros aplicados.'
                                  : 'Aún no hay registros de auditoría creados.'}
                              </span>
                              <div className='mt-1 flex gap-2'>
                                {hasActiveFilters ? (
                                  <Button
                                    type='button'
                                    variant='outline'
                                    size='sm'
                                    onClick={clearAllFilters}
                                  >
                                    Limpiar filtros
                                  </Button>
                                ) : (
                                  <Button
                                    type='button'
                                    size='sm'
                                    className='gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
                                    onClick={openCreateModal}
                                  >
                                    <Plus className='h-3.5 w-3.5' />
                                    Crear primer registro
                                  </Button>
                                )}
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        records.map((rec) => {
                          const p = rec.payload || ({} as InternalAuditPayload);
                          const isPending = PENDING_DUAL_STATES.includes(rec.dualControlStatus);
                          const isRejectedCreate =
                            rec.dualControlStatus === 'rejected' &&
                            rec.dualControl?.requestType === 'create';

                          return (
                            <TableRow key={rec.id} className='hover:bg-muted/30'>
                              <TableCell>
                                <div className='flex flex-col gap-0.5'>
                                  <span className='font-mono text-xs font-semibold text-foreground'>
                                    {rec.code}
                                  </span>
                                  <span className='text-[11px] text-muted-foreground'>
                                    {formatDateOnly(p.eventDate)}
                                  </span>
                                </div>
                              </TableCell>

                              <TableCell>
                                <div className='flex flex-col gap-0.5'>
                                  <Badge variant='outline' className='w-fit text-[10.5px]'>
                                    {p.module || 'General'}
                                  </Badge>
                                  {p.referenceDocument && (
                                    <span className='truncate font-mono text-[10.5px] text-muted-foreground'>
                                      {p.referenceDocument}
                                    </span>
                                  )}
                                </div>
                              </TableCell>

                              <TableCell>
                                <div className='max-w-[260px] space-y-0.5'>
                                  <p className='truncate text-xs font-semibold text-foreground'>
                                    {p.title}
                                  </p>
                                  <p className='line-clamp-1 text-[11px] text-muted-foreground'>
                                    {p.actionType} · {p.description}
                                  </p>
                                  {rec.changedFields.length > 0 && (
                                    <p className='text-[10.5px] font-medium text-sky-700'>
                                      Cambios propuestos:{' '}
                                      {rec.changedFields
                                        .map((f) => FIELD_LABELS_ES[f] || f)
                                        .join(', ')}
                                    </p>
                                  )}
                                </div>
                              </TableCell>

                              <TableCell>
                                <div className='flex flex-col gap-1'>
                                  {renderDualStatusBadge(rec.dualControlStatus)}
                                  <span className='truncate text-[10.5px] text-muted-foreground'>
                                    Solicitó:{' '}
                                    <strong className='text-foreground'>
                                      {rec.dualControl?.requestedBy || '—'}
                                    </strong>
                                  </span>
                                  {rec.dualControl?.reviewedBy && (
                                    <span className='truncate text-[10.5px] text-muted-foreground'>
                                      Validó:{' '}
                                      <strong className='text-foreground'>
                                        {rec.dualControl.reviewedBy}
                                      </strong>
                                    </span>
                                  )}
                                </div>
                              </TableCell>

                              <TableCell>
                                <div className='flex flex-wrap items-center gap-1'>
                                  {renderSeverityBadge(p.severity)}
                                  {renderStatusBadge(p.status)}
                                </div>
                              </TableCell>

                              <TableCell className='text-right whitespace-nowrap'>
                                <div className='inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap'>
                                  <Button
                                    type='button'
                                    variant='outline'
                                    size='sm'
                                    className='h-7 gap-1 px-2 text-[11px]'
                                    onClick={() => setViewRecord(rec)}
                                    title='Ver detalle completo e historial'
                                  >
                                    <Eye className='h-3.5 w-3.5' />
                                    Ver
                                  </Button>

                                  {rec.canApprove && (
                                    <Button
                                      type='button'
                                      size='sm'
                                      className='h-7 gap-1 bg-emerald-700 px-2.5 text-[11px] text-white hover:bg-emerald-800'
                                      onClick={() => {
                                        setReviewTarget(rec);
                                        setReviewNote('');
                                      }}
                                      title='Revisar y aprobar o rechazar solicitud (4 Ojos)'
                                    >
                                      <UserCheck className='h-3.5 w-3.5' />
                                      Validar
                                    </Button>
                                  )}

                                  {rec.canCancel && (
                                    <Button
                                      type='button'
                                      variant='outline'
                                      size='sm'
                                      className='h-7 gap-1 border-amber-300 bg-amber-50 px-2 text-[11px] text-amber-900 hover:bg-amber-100'
                                      onClick={() => handleCancelOwnRequest(rec)}
                                      title='Retirar mi solicitud pendiente antes de revisión'
                                    >
                                      <RotateCcw className='h-3.5 w-3.5' />
                                      Retirar
                                    </Button>
                                  )}

                                  <Button
                                    type='button'
                                    variant='outline'
                                    size='sm'
                                    disabled={isPending || isRejectedCreate}
                                    className='h-7 gap-1 border-emerald-300 bg-emerald-50/70 px-2 text-[11px] text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900 disabled:opacity-45'
                                    onClick={() => openEditModal(rec)}
                                    title={
                                      isPending
                                        ? 'Tiene una solicitud pendiente de validación'
                                        : 'Modificar registro (sujeto a Control Dual)'
                                    }
                                  >
                                    <Pencil className='h-3.5 w-3.5' />
                                    Modificar
                                  </Button>

                                  <Button
                                    type='button'
                                    variant='destructive'
                                    size='sm'
                                    disabled={isPending}
                                    className='h-7 gap-1 px-2 text-[11px] disabled:opacity-45'
                                    onClick={() => {
                                      setDeleteTarget(rec);
                                      setDeleteReason('');
                                    }}
                                    title={
                                      isPending
                                        ? 'Tiene una solicitud pendiente de validación'
                                        : 'Solicitar eliminación (sujeto a Control Dual)'
                                    }
                                  >
                                    <Trash2 className='h-3.5 w-3.5' />
                                    Eliminar
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                )}
              </div>

              {/* Paginación */}
              <div className='flex flex-col items-center justify-between gap-3 rounded-lg border bg-muted/20 px-4 py-2.5 text-xs sm:flex-row'>
                <div className='flex items-center gap-3 text-muted-foreground'>
                  <span>
                    Mostrando{' '}
                    <strong className='text-foreground'>
                      {recordsTotal === 0 ? 0 : (currentPage - 1) * pageSize + 1}
                    </strong>
                    {' - '}
                    <strong className='text-foreground'>
                      {Math.min(currentPage * pageSize, recordsTotal)}
                    </strong>{' '}
                    de <strong className='text-foreground'>{recordsTotal}</strong> registros
                  </span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(v) => {
                      setPageSize(Number(v) || 10);
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className='h-7 w-[74px] bg-background text-xs'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='5'>5</SelectItem>
                      <SelectItem value='10'>10</SelectItem>
                      <SelectItem value='20'>20</SelectItem>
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
          </Card>
        </TabsContent>

        {/* =================================================================== */}
        {/* SUB-TAB 2: ACTIVIDAD DEL SISTEMA                                    */}
        {/* =================================================================== */}
        <TabsContent value='activity'>
          <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
            <CardHeader className='flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center'>
              <div className='flex items-center gap-2.5'>
                <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
                  <Activity className='h-4 w-4' />
                </div>
                <CardTitle className='text-base font-bold text-slate-900'>
                  Actividad Automática del Sistema
                </CardTitle>
              </div>
              <div className='flex flex-wrap items-center gap-2'>
                <div className='relative w-64'>
                  <Search className='pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400' />
                  <Input
                    type='text'
                    autoComplete='off'
                    value={activitySearch}
                    onChange={(e) => setActivitySearch(e.target.value)}
                    placeholder='Filtrar usuario u operación...'
                    className='h-9 border-slate-200 bg-white pl-8 pr-8 text-xs'
                  />
                  {activitySearch && (
                    <button
                      type='button'
                      onClick={() => setActivitySearch('')}
                      className='absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700'
                    >
                      <X className='h-3.5 w-3.5' />
                    </button>
                  )}
                </div>
                <Button
                  type='button'
                  size='sm'
                  className='h-9 gap-1.5 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800'
                  onClick={loadActivityLogs}
                  disabled={loadingActivity}
                >
                  <Search className='h-3.5 w-3.5' />
                  Buscar
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='h-9 gap-1.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  onClick={loadActivityLogs}
                  disabled={loadingActivity}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingActivity ? 'animate-spin' : ''}`} />
                  Actualizar
                </Button>
              </div>
            </CardHeader>
            <CardContent className='pt-4'>
              <div className='overflow-x-auto rounded-xl border border-slate-200/80 bg-white'>
                {loadingActivity ? (
                  <div className='flex justify-center py-12'>
                    <LoadingSpinner size='md' />
                  </div>
                ) : (
                  <Table>
                    <TableHeader className='bg-slate-50/80'>
                      <TableRow>
                        <TableHead className='text-[10.5px] uppercase'>Fecha</TableHead>
                        <TableHead className='text-[10.5px] uppercase'>Usuario</TableHead>
                        <TableHead className='text-[10.5px] uppercase'>Operación</TableHead>
                        <TableHead className='text-[10.5px] uppercase'>Detalle</TableHead>
                        <TableHead className='text-[10.5px] uppercase'>Estado</TableHead>
                        <TableHead className='text-right text-[10.5px] uppercase'>Acción</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredActivity.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>
                            No hay registros de actividad disponibles.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredActivity.slice(0, 50).map((row) => (
                          <TableRow key={row.name} className='hover:bg-muted/30'>
                            <TableCell className='whitespace-nowrap text-xs text-muted-foreground'>
                              {formatDateTime(row.creation)}
                            </TableCell>
                            <TableCell className='text-xs font-medium'>{row.user || '—'}</TableCell>
                            <TableCell className='text-xs'>{row.operation || '—'}</TableCell>
                            <TableCell className='max-w-[300px] truncate text-xs text-muted-foreground'>
                              {row.subject ||
                                `${row.reference_doctype || ''} ${row.reference_name || ''}`.trim() ||
                                '—'}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant='outline'
                                className={
                                  String(row.status || '').toLowerCase() === 'success'
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                    : String(row.status || '').toLowerCase() === 'failed'
                                      ? 'border-red-300 bg-red-50 text-red-700'
                                      : 'border-slate-300 bg-slate-50 text-slate-700'
                                }
                              >
                                {row.status || 'Registrado'}
                              </Badge>
                            </TableCell>
                            <TableCell className='text-right'>
                              <Button
                                type='button'
                                variant='outline'
                                size='sm'
                                className='h-7 gap-1 px-2 text-[11px]'
                                onClick={() => setViewActivity(row)}
                              >
                                <Eye className='h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* =================================================================== */}
        {/* SUB-TAB 3: ACCESOS Y EXPORTACIONES                                  */}
        {/* =================================================================== */}
        <TabsContent value='access'>
          <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
            <CardHeader className='flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center'>
              <div className='flex items-center gap-2.5'>
                <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'>
                  <FileSpreadsheet className='h-4 w-4' />
                </div>
                <CardTitle className='text-base font-bold text-slate-900'>
                  Accesos, Consultas y Exportaciones
                </CardTitle>
              </div>
              <div className='flex flex-wrap items-center gap-2'>
                <div className='relative w-64'>
                  <Search className='pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400' />
                  <Input
                    type='text'
                    autoComplete='off'
                    value={accessSearch}
                    onChange={(e) => setAccessSearch(e.target.value)}
                    placeholder='Filtrar usuario, reporte o documento...'
                    className='h-9 border-slate-200 bg-white pl-8 pr-8 text-xs'
                  />
                  {accessSearch && (
                    <button
                      type='button'
                      onClick={() => setAccessSearch('')}
                      className='absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700'
                    >
                      <X className='h-3.5 w-3.5' />
                    </button>
                  )}
                </div>
                <Button
                  type='button'
                  size='sm'
                  className='h-9 gap-1.5 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800'
                  onClick={loadAccessLogs}
                  disabled={loadingAccess}
                >
                  <Search className='h-3.5 w-3.5' />
                  Buscar
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='h-9 gap-1.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  onClick={loadAccessLogs}
                  disabled={loadingAccess}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingAccess ? 'animate-spin' : ''}`} />
                  Actualizar
                </Button>
              </div>
            </CardHeader>
            <CardContent className='pt-4'>
              <div className='overflow-x-auto rounded-xl border border-slate-200/80 bg-white'>
                {loadingAccess ? (
                  <div className='flex justify-center py-12'>
                    <LoadingSpinner size='md' />
                  </div>
                ) : (
                  <Table>
                    <TableHeader className='bg-slate-50/80'>
                      <TableRow>
                        <TableHead className='text-[10.5px] uppercase'>Fecha</TableHead>
                        <TableHead className='text-[10.5px] uppercase'>Usuario</TableHead>
                        <TableHead className='text-[10.5px] uppercase'>Tipo / Acción</TableHead>
                        <TableHead className='text-[10.5px] uppercase'>Documento / Reporte</TableHead>
                        <TableHead className='text-right text-[10.5px] uppercase'>Acción</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAccess.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className='h-24 text-center text-muted-foreground'>
                            No hay registros de acceso o exportaciones todavía.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredAccess.slice(0, 50).map((row) => (
                          <TableRow key={row.name} className='hover:bg-muted/30'>
                            <TableCell className='whitespace-nowrap text-xs text-muted-foreground'>
                              {formatDateTime(row.creation)}
                            </TableCell>
                            <TableCell className='text-xs font-medium'>{row.user || '—'}</TableCell>
                            <TableCell className='text-xs'>
                              <Badge variant='outline'>
                                {row.export_type || row.operation || 'Consulta'}
                              </Badge>
                            </TableCell>
                            <TableCell className='max-w-[300px] truncate text-xs text-muted-foreground'>
                              {row.report_name || row.reference_doctype || row.page || row.method || '—'}
                            </TableCell>
                            <TableCell className='text-right'>
                              <Button
                                type='button'
                                variant='outline'
                                size='sm'
                                className='h-7 gap-1 px-2 text-[11px]'
                                onClick={() => setViewAccess(row)}
                              >
                                <Eye className='h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ===================================================================== */}
      {/* MODAL VER DETALLE DEL REGISTRO E HISTORIAL DE CONTROL DUAL            */}
      {/* ===================================================================== */}
      <Dialog open={Boolean(viewRecord)} onOpenChange={(open) => !open && setViewRecord(null)}>
        <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle className='flex flex-wrap items-center gap-2'>
              <span className='font-mono text-emerald-700'>{viewRecord?.code}</span>
              <span>— {viewRecord?.payload?.title}</span>
            </DialogTitle>
            <DialogDescription>
              Ficha oficial del registro de auditoría e historial de validación (Control Dual).
            </DialogDescription>
          </DialogHeader>

          {viewRecord && (
            <Tabs defaultValue='summary' className='space-y-3'>
              <TabsList className='grid w-full grid-cols-2'>
                <TabsTrigger value='summary'>Ficha del Registro</TabsTrigger>
                <TabsTrigger value='history' className='gap-1.5'>
                  <History className='h-3.5 w-3.5' />
                  Historial de Validación ({viewRecord.dualControl?.history?.length || 0})
                </TabsTrigger>
              </TabsList>

              <TabsContent value='summary' className='space-y-4 text-sm'>
                <div className='flex flex-wrap items-center gap-2'>
                  {renderDualStatusBadge(viewRecord.dualControlStatus)}
                  <Badge variant='outline'>{viewRecord.payload?.module}</Badge>
                  <Badge variant='outline'>{viewRecord.payload?.actionType}</Badge>
                  {renderSeverityBadge(viewRecord.payload?.severity)}
                  {renderStatusBadge(viewRecord.payload?.status)}
                </div>

                {viewRecord.canCancel && (
                  <div className='rounded-lg border border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-900'>
                    <strong>En espera de segundo validador:</strong> registraste esta solicitud con tu usuario (
                    <strong>{viewRecord.dualControl?.requestedBy}</strong>). Otro usuario autorizado debe aprobarla para aplicarla en firme.
                  </div>
                )}

                <div className='grid grid-cols-1 gap-3 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2'>
                  <div>
                    <p className='text-[11px] font-medium text-muted-foreground'>Documento de Referencia</p>
                    <p className='font-mono text-xs font-semibold'>
                      {viewRecord.payload?.referenceDocument || 'No especificado'}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium text-muted-foreground'>Responsable</p>
                    <p className='text-xs font-semibold'>
                      {viewRecord.payload?.responsible || 'Sin asignar'}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium text-muted-foreground'>Fecha del Evento</p>
                    <p className='text-xs font-semibold'>
                      {formatDateOnly(viewRecord.payload?.eventDate)}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium text-muted-foreground'>Solicitante</p>
                    <p className='text-xs font-semibold'>
                      {viewRecord.dualControl?.requestedBy} · {formatDateTime(viewRecord.dualControl?.requestedAt)}
                    </p>
                  </div>
                  <div className='sm:col-span-2'>
                    <p className='text-[11px] font-medium text-muted-foreground'>Validador (4 Ojos)</p>
                    <p className='text-xs font-semibold'>
                      {viewRecord.dualControl?.reviewedBy
                        ? `${viewRecord.dualControl.reviewedBy} · ${formatDateTime(viewRecord.dualControl.reviewedAt)}`
                        : 'Pendiente de validación por segundo usuario'}
                    </p>
                  </div>
                </div>

                <div className='space-y-1'>
                  <p className='text-xs font-semibold text-foreground'>Descripción / Hallazgo</p>
                  <div className='rounded-lg border bg-background p-3 text-xs leading-relaxed whitespace-pre-wrap'>
                    {viewRecord.payload?.description}
                  </div>
                </div>

                {viewRecord.payload?.observations && (
                  <div className='space-y-1'>
                    <p className='text-xs font-semibold text-foreground'>Observaciones / Plan de Acción</p>
                    <div className='rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 text-xs leading-relaxed whitespace-pre-wrap'>
                      {viewRecord.payload.observations}
                    </div>
                  </div>
                )}

                {viewRecord.pendingPayload && viewRecord.changedFields.length > 0 && (
                  <div className='space-y-2 rounded-lg border border-sky-300 bg-sky-50/40 p-3'>
                    <p className='text-xs font-semibold text-sky-900'>
                      Cambios propuestos pendientes de validación
                    </p>
                    <div className='overflow-x-auto rounded-lg border bg-background'>
                      <Table>
                        <TableHeader className='bg-muted/40'>
                          <TableRow>
                            <TableHead className='text-[10px] uppercase'>Campo</TableHead>
                            <TableHead className='text-[10px] uppercase'>Valor Vigente</TableHead>
                            <TableHead className='text-[10px] uppercase'>Valor Propuesto</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {viewRecord.changedFields.map((key) => (
                            <TableRow key={key}>
                              <TableCell className='text-xs font-semibold'>
                                {FIELD_LABELS_ES[key] || key}
                              </TableCell>
                              <TableCell className='text-xs text-red-700 line-through'>
                                {formatFieldValueEs(key, (viewRecord.payload as any)?.[key])}
                              </TableCell>
                              <TableCell className='text-xs font-semibold text-emerald-700'>
                                {formatFieldValueEs(key, (viewRecord.pendingPayload as any)?.[key])}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value='history' className='space-y-2.5'>
                {(viewRecord.dualControl?.history || []).map((entry, idx) => (
                  <div key={idx} className='rounded-lg border bg-muted/15 p-3 text-xs'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <span className='font-semibold text-foreground'>
                        {HISTORY_ACTION_LABELS[entry.action] || entry.action}
                      </span>
                      <span className='text-[11px] text-muted-foreground'>
                        {formatDateTime(entry.timestamp)}
                      </span>
                    </div>
                    <p className='mt-0.5 text-muted-foreground'>
                      Usuario: <strong className='text-foreground'>{entry.actor}</strong>
                    </p>
                    {entry.note && (
                      <p className='mt-1 rounded border bg-background px-2.5 py-1.5 text-foreground'>
                        Observación: {entry.note}
                      </p>
                    )}
                  </div>
                ))}
              </TabsContent>
            </Tabs>
          )}

          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setViewRecord(null)}>
              Cerrar
            </Button>
            {viewRecord?.canApprove && (
              <Button
                type='button'
                className='gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
                onClick={() => {
                  const target = viewRecord;
                  setViewRecord(null);
                  setReviewTarget(target);
                  setReviewNote('');
                }}
              >
                <UserCheck className='h-3.5 w-3.5' />
                Pasar a Validar (4 Ojos)
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===================================================================== */}
      {/* MODAL CREAR / MODIFICAR REGISTRO (SOLICITANTE)                        */}
      {/* ===================================================================== */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className='max-h-[92vh] max-w-2xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>
              {editingRecord
                ? `Proponer Modificación · ${editingRecord.code}`
                : 'Nuevo Registro de Auditoría'}
            </DialogTitle>
            <DialogDescription>
              {editingRecord
                ? 'El registro vigente se conserva intacto hasta que un segundo usuario autorizado valide los cambios propuestos.'
                : 'Completa los datos del hallazgo o control interno. Quedará sujeto a validación de Control Dual.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveRecord} className='space-y-3.5'>
            <div className='space-y-1.5'>
              <Label htmlFor='audit-title'>Título / Asunto *</Label>
              <Input
                id='audit-title'
                value={formState.title}
                onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                placeholder='Ej: Diferencia de inventario en Lote PT-2026-004'
                required
              />
            </div>

            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Módulo</Label>
                <Select
                  value={formState.module}
                  onValueChange={(v) => setFormState({ ...formState, module: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AUDIT_MODULES.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-1.5'>
                <Label>Tipo de Registro</Label>
                <Select
                  value={formState.actionType}
                  onValueChange={(v) => setFormState({ ...formState, actionType: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AUDIT_ACTION_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
              <div className='space-y-1.5'>
                <Label>Severidad</Label>
                <Select
                  value={formState.severity}
                  onValueChange={(v) =>
                    setFormState({ ...formState, severity: v as AuditSeverity })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='alta'>Alta</SelectItem>
                    <SelectItem value='media'>Media</SelectItem>
                    <SelectItem value='baja'>Baja</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-1.5'>
                <Label>Estado Operativo</Label>
                <Select
                  value={formState.status}
                  onValueChange={(v) =>
                    setFormState({ ...formState, status: v as AuditStatus })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='pendiente'>Pendiente</SelectItem>
                    <SelectItem value='en_revision'>En Revisión</SelectItem>
                    <SelectItem value='resuelto'>Resuelto</SelectItem>
                    <SelectItem value='cerrado'>Cerrado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='audit-date'>Fecha del Evento</Label>
                <Input
                  id='audit-date'
                  type='date'
                  value={formState.eventDate}
                  onChange={(e) => setFormState({ ...formState, eventDate: e.target.value })}
                />
              </div>
            </div>

            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label htmlFor='audit-ref'>Documento de Referencia (Opcional)</Label>
                <Input
                  id='audit-ref'
                  value={formState.referenceDocument}
                  onChange={(e) =>
                    setFormState({ ...formState, referenceDocument: e.target.value })
                  }
                  placeholder='Ej: MAT-STE-2026-00033'
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='audit-resp'>Responsable (Opcional)</Label>
                <Input
                  id='audit-resp'
                  value={formState.responsible}
                  onChange={(e) => setFormState({ ...formState, responsible: e.target.value })}
                  placeholder='Ej: Jefe de Bodega'
                />
              </div>
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='audit-desc'>Descripción / Hallazgo *</Label>
              <textarea
                id='audit-desc'
                rows={3}
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                placeholder='Describe detalladamente el hallazgo o control realizado...'
                className='flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600'
                required
              />
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='audit-obs'>Observaciones / Plan de Acción (Opcional)</Label>
              <textarea
                id='audit-obs'
                rows={2}
                value={formState.observations}
                onChange={(e) => setFormState({ ...formState, observations: e.target.value })}
                placeholder='Acciones correctivas o notas de seguimiento...'
                className='flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600'
              />
            </div>

            <div className='space-y-1.5 border-t pt-3'>
              <Label htmlFor='maker-note'>Nota para el Segundo Validador (Opcional)</Label>
              <Input
                id='maker-note'
                value={makerNote}
                onChange={(e) => setMakerNote(e.target.value)}
                placeholder='Ej: Solicito validación tras conteo físico de turno'
              />
            </div>

            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setFormOpen(false)}
                disabled={savingForm}
              >
                Cancelar
              </Button>
              <Button
                type='submit'
                disabled={savingForm}
                className='bg-emerald-700 text-white hover:bg-emerald-800'
              >
                {savingForm
                  ? 'Enviando a validación...'
                  : editingRecord
                    ? 'Enviar Cambios a Control Dual'
                    : 'Registrar y Enviar a Control Dual'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ===================================================================== */}
      {/* MODAL SOLICITAR ELIMINACIÓN CON CONTROL DUAL                          */}
      {/* ===================================================================== */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className='text-red-700'>
              Solicitar Eliminación con Control Dual
            </DialogTitle>
            <DialogDescription>
              El registro <strong className='font-mono text-foreground'>{deleteTarget?.code}</strong> (
              {deleteTarget?.payload?.title}) quedará pendiente de eliminación y solo se dará de baja cuando un segundo usuario autorizado lo valide.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-1.5'>
            <Label htmlFor='delete-reason'>Motivo de eliminación (obligatorio, mín. 5 caracteres) *</Label>
            <textarea
              id='delete-reason'
              rows={3}
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder='Explica el motivo por el cual debe eliminarse este registro...'
              className='flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600'
            />
          </div>

          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button
              type='button'
              variant='destructive'
              onClick={handleRequestDelete}
              disabled={deleting}
            >
              {deleting ? 'Enviando solicitud...' : 'Solicitar Eliminación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===================================================================== */}
      {/* MODAL VALIDAR CONTROL DUAL — APROBAR O RECHAZAR (4 OJOS, SIN JSON)    */}
      {/* ===================================================================== */}
      <Dialog open={Boolean(reviewTarget)} onOpenChange={(open) => !open && setReviewTarget(null)}>
        <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2'>
              <UserCheck className='h-5 w-5 text-emerald-700' />
              <span>Aprobación de Registro · {reviewTarget?.code}</span>
            </DialogTitle>
            <DialogDescription>
              Solicitado por{' '}
              <strong className='text-foreground'>
                {reviewTarget?.dualControl?.requestedBy}
              </strong>{' '}
              el {formatDateTime(reviewTarget?.dualControl?.requestedAt)}. Revisa la información antes de firmar.
            </DialogDescription>
          </DialogHeader>

          {reviewTarget && (
            <div className='space-y-4 text-xs'>
              <div className='flex flex-wrap items-center gap-2'>
                {renderDualStatusBadge(reviewTarget.dualControlStatus)}
                <Badge variant='outline'>
                  Validando como: {currentActor}
                </Badge>
              </div>

              {reviewTarget.dualControlStatus === 'pending_update' &&
              reviewTarget.pendingPayload ? (
                <div className='space-y-2'>
                  <p className='font-semibold text-foreground'>
                    Comparación de cambios solicitados:
                  </p>
                  <div className='overflow-x-auto rounded-lg border bg-background'>
                    <Table>
                      <TableHeader className='bg-muted/40'>
                        <TableRow>
                          <TableHead className='text-[10px] uppercase'>Campo</TableHead>
                          <TableHead className='text-[10px] uppercase'>Valor Vigente</TableHead>
                          <TableHead className='text-[10px] uppercase'>Valor Propuesto</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reviewTarget.changedFields.map((key) => (
                          <TableRow key={key}>
                            <TableCell className='text-xs font-semibold'>
                              {FIELD_LABELS_ES[key] || key}
                            </TableCell>
                            <TableCell className='text-xs text-red-700 line-through'>
                              {formatFieldValueEs(key, (reviewTarget.payload as any)?.[key])}
                            </TableCell>
                            <TableCell className='text-xs font-semibold text-emerald-700'>
                              {formatFieldValueEs(key, (reviewTarget.pendingPayload as any)?.[key])}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <div className='space-y-3 rounded-lg border bg-muted/20 p-3.5'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <p className='text-sm font-semibold text-foreground'>
                      {reviewTarget.payload?.title}
                    </p>
                    <div className='flex gap-1.5'>
                      {renderSeverityBadge(reviewTarget.payload?.severity)}
                      {renderStatusBadge(reviewTarget.payload?.status)}
                    </div>
                  </div>
                  <div className='grid grid-cols-2 gap-2 text-xs'>
                    <div>
                      <span className='text-muted-foreground'>Módulo: </span>
                      <strong>{reviewTarget.payload?.module}</strong>
                    </div>
                    <div>
                      <span className='text-muted-foreground'>Tipo: </span>
                      <strong>{reviewTarget.payload?.actionType}</strong>
                    </div>
                    <div>
                      <span className='text-muted-foreground'>Referencia: </span>
                      <strong>{reviewTarget.payload?.referenceDocument || '—'}</strong>
                    </div>
                    <div>
                      <span className='text-muted-foreground'>Responsable: </span>
                      <strong>{reviewTarget.payload?.responsible || '—'}</strong>
                    </div>
                  </div>
                  <div className='rounded border bg-background p-2.5 whitespace-pre-wrap'>
                    {reviewTarget.payload?.description}
                  </div>
                </div>
              )}

              <div className='space-y-1.5'>
                <Label htmlFor='checker-note'>
                  Observación del Validador (obligatoria si rechazas, mín. 5 caracteres)
                </Label>
                <textarea
                  id='checker-note'
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder='Ej: Verificado y conforme / Motivo de rechazo...'
                  className='flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600'
                />
              </div>
            </div>
          )}

          <DialogFooter className='flex-wrap gap-2'>
            <Button
              type='button'
              variant='outline'
              onClick={() => setReviewTarget(null)}
              disabled={reviewSubmitting}
            >
              Cerrar
            </Button>
            <Button
              type='button'
              variant='destructive'
              onClick={handleRejectDualControl}
              disabled={reviewSubmitting}
              className='gap-1.5'
            >
              <XCircle className='h-4 w-4' />
              Rechazar Solicitud
            </Button>
            <Button
              type='button'
              onClick={handleApproveDualControl}
              disabled={reviewSubmitting}
              className='gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
            >
              <CheckCircle2 className='h-4 w-4' />
              {reviewSubmitting ? 'Procesando...' : 'Aprobar Control Dual'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal limpio de Actividad del Sistema */}
      <Dialog open={Boolean(viewActivity)} onOpenChange={(open) => !open && setViewActivity(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detalle de Actividad del Sistema</DialogTitle>
            <DialogDescription>{viewActivity?.name}</DialogDescription>
          </DialogHeader>
          {viewActivity && (
            <div className='space-y-2.5 text-xs'>
              <div className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/20 p-3'>
                <div>
                  <span className='text-muted-foreground'>Usuario:</span>
                  <p className='font-semibold'>{viewActivity.user || '—'}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Fecha:</span>
                  <p className='font-semibold'>{formatDateTime(viewActivity.creation)}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Operación:</span>
                  <p className='font-semibold'>{viewActivity.operation || '—'}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Estado:</span>
                  <p className='font-semibold'>{viewActivity.status || '—'}</p>
                </div>
              </div>
              {viewActivity.reference_doctype && (
                <p>
                  <span className='text-muted-foreground'>Referencia: </span>
                  <span className='font-mono'>
                    {viewActivity.reference_doctype} / {viewActivity.reference_name || '—'}
                  </span>
                </p>
              )}
              <div className='rounded-lg border p-3'>
                <p className='mb-1 font-semibold'>Detalle</p>
                <p className='text-muted-foreground'>{viewActivity.subject || 'Sin detalle adicional'}</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setViewActivity(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal limpio de Acceso / Exportación */}
      <Dialog open={Boolean(viewAccess)} onOpenChange={(open) => !open && setViewAccess(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detalle de Acceso / Exportación</DialogTitle>
            <DialogDescription>{viewAccess?.name}</DialogDescription>
          </DialogHeader>
          {viewAccess && (
            <div className='grid grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-3.5 text-xs'>
              <div>
                <span className='text-muted-foreground'>Usuario:</span>
                <p className='font-semibold'>{viewAccess.user || '—'}</p>
              </div>
              <div>
                <span className='text-muted-foreground'>Fecha:</span>
                <p className='font-semibold'>{formatDateTime(viewAccess.creation)}</p>
              </div>
              <div>
                <span className='text-muted-foreground'>Tipo:</span>
                <p className='font-semibold'>{viewAccess.export_type || viewAccess.operation || '—'}</p>
              </div>
              <div>
                <span className='text-muted-foreground'>Documento / Reporte:</span>
                <p className='font-semibold'>
                  {viewAccess.report_name || viewAccess.reference_doctype || '—'}
                </p>
              </div>
              <div className='col-span-2'>
                <span className='text-muted-foreground'>Origen:</span>
                <p className='font-mono text-[11px]'>
                  {viewAccess.method || viewAccess.page || '—'}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setViewAccess(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AuditManagementPanel;
