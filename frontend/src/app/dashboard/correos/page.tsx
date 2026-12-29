'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import {
  emailManagerService,
  type EmailDeliveryMode,
  type EmailLogItem,
  type EmailManagerConfig,
  type EmailModuleKey,
} from '@/features/email/services/email-manager.service';
import {
  IconCheck,
  IconClock,
  IconMail,
  IconRefresh,
  IconSend,
  IconSettings,
  IconShieldCheck,
  IconShoppingCart,
  IconBuildingFactory2,
  IconPackage,
  IconReceipt2,
  IconFlask,
  IconEye,
  IconDeviceMobile,
  IconDeviceDesktop,
} from '@tabler/icons-react';

const MODULE_META: Array<{
  key: EmailModuleKey;
  title: string;
  description: string;
  icon: any;
}> = [
  {
    key: 'compras',
    title: 'Compras',
    description: 'Órdenes de compra y recepciones de materia prima',
    icon: IconShoppingCart,
  },
  {
    key: 'produccion',
    title: 'Producción',
    description: 'Recetas BOM, órdenes de fabricación y tarjetas de planta',
    icon: IconBuildingFactory2,
  },
  {
    key: 'inventario',
    title: 'Inventario',
    description: 'Entradas, salidas y transferencias entre bodegas',
    icon: IconPackage,
  },
  {
    key: 'ventas',
    title: 'Ventas y Facturación',
    description: 'Facturas de venta, tickets POS y pagos registrados',
    icon: IconReceipt2,
  },
  {
    key: 'calidad',
    title: 'Calidad y Lotes FEFO',
    description: 'Inspecciones de calidad y novedades de lotes',
    icon: IconFlask,
  },
  {
    key: 'auditoria',
    title: 'Auditoría y Seguridad',
    description: 'Anulaciones de documentos y recuperación de contraseñas',
    icon: IconShieldCheck,
  },
];

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  SENT: { label: 'Enviado', className: 'border-emerald-300 bg-emerald-50 text-emerald-800' },
  QUEUED: { label: 'En Cola', className: 'border-amber-300 bg-amber-50 text-amber-800' },
  MOCKED: { label: 'Simulado', className: 'border-slate-300 bg-slate-50 text-slate-700' },
  FAILED: { label: 'Fallido', className: 'border-rose-300 bg-rose-50 text-rose-800' },
};

export default function EmailManagerPage() {
  const [config, setConfig] = useState<EmailManagerConfig | null>(null);
  const [smtpPassInput, setSmtpPassInput] = useState('');
  const [recipientsDraft, setRecipientsDraft] = useState<Record<EmailModuleKey, string>>({
    compras: '',
    produccion: '',
    inventario: '',
    ventas: '',
    calidad: '',
    auditoria: '',
  });
  const [saving, setSaving] = useState(false);

  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [runningFefoAlert, setRunningFefoAlert] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsPage, setLogsPage] = useState(1);
  const [logsModule, setLogsModule] = useState('ALL');
  const [logsStatus, setLogsStatus] = useState('ALL');
  const [stats, setStats] = useState({ sent: 0, queued: 0, failed: 0, mocked: 0 });
  const [loading, setLoading] = useState(true);
  const [previewTemplate, setPreviewTemplate] = useState<'immediate' | 'digest' | 'reset'>('digest');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const PAGE_SIZE = 15;

  const loadConfig = useCallback(async () => {
    const cfg = await emailManagerService.getConfig();
    setConfig(cfg);
    setTestEmail((prev) => prev || cfg.smtpUser || '');
    setRecipientsDraft({
      compras: (cfg.modules.compras?.recipients || []).join(', '),
      produccion: (cfg.modules.produccion?.recipients || []).join(', '),
      inventario: (cfg.modules.inventario?.recipients || []).join(', '),
      ventas: (cfg.modules.ventas?.recipients || []).join(', '),
      calidad: (cfg.modules.calidad?.recipients || []).join(', '),
      auditoria: (cfg.modules.auditoria?.recipients || []).join(', '),
    });
  }, []);

  const loadLogs = useCallback(async () => {
    const res = await emailManagerService.getLogs({
      module: logsModule,
      status: logsStatus,
      page: logsPage,
      limit: PAGE_SIZE,
    });
    setLogs(res.data || []);
    setLogsTotal(res.total || 0);
    if (res.stats) setStats(res.stats);
  }, [logsModule, logsStatus, logsPage]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadConfig(), loadLogs()]);
    } catch (err: any) {
      toast.error(err?.message || 'Error cargando el Gestor de Correos');
    } finally {
      setLoading(false);
    }
  }, [loadConfig, loadLogs]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadLogs().catch(() => {});
  }, [loadLogs]);

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const updatedModules = { ...config.modules };
      for (const m of MODULE_META) {
        const raw = recipientsDraft[m.key] || '';
        const list = raw
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        updatedModules[m.key] = {
          ...updatedModules[m.key],
          recipients: list,
        };
      }

      const saved = await emailManagerService.updateConfig({
        enabled: config.enabled,
        provider: config.provider,
        smtpHost: config.smtpHost,
        smtpPort: config.smtpPort,
        smtpSecure: config.smtpSecure,
        smtpUser: config.smtpUser,
        smtpPass: smtpPassInput.trim() || undefined,
        fromName: config.fromName,
        fromEmail: config.fromEmail,
        digestIntervalMinutes: config.digestIntervalMinutes,
        modules: updatedModules,
      });

      setConfig(saved);
      setSmtpPassInput('');
      toast.success('Configuración del Gestor de Correos guardada correctamente.');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo guardar la configuración');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) {
      toast.error('Ingresa un correo destinatario para la prueba.');
      return;
    }
    setTesting(true);
    try {
      const res = await emailManagerService.sendTest(testEmail.trim());
      if (res.delivered) {
        toast.success(res.message);
      } else if (res.success) {
        toast.info(res.message);
      } else {
        toast.error(res.message);
      }
      await loadLogs();
    } catch (err: any) {
      toast.error(err?.message || 'Error al enviar correo de prueba');
    } finally {
      setTesting(false);
    }
  };

  const handleRunFefoAlert = async () => {
    setRunningFefoAlert(true);
    try {
      const res = await emailManagerService.runFefoStockAlert({
        expiryDays: 30,
        lowStockThreshold: 10,
      });
      toast.success(res.message);
      await loadLogs();
    } catch (err: any) {
      toast.error(err?.message || 'Error al ejecutar la alerta FEFO y Stock');
    } finally {
      setRunningFefoAlert(false);
    }
  };

  const handleDispatchQueue = async () => {
    setDispatching(true);
    try {
      const res = await emailManagerService.dispatchQueue();
      if (res.processedItems === 0) {
        toast.info('No hay correos pendientes en la cola agrupada.');
      } else {
        toast.success(
          `Cola procesada: ${res.processedItems} eventos consolidados en ${res.emailsDispatched} correo(s).`,
        );
      }
      await loadLogs();
    } catch (err: any) {
      toast.error(err?.message || 'Error al procesar la cola agrupada');
    } finally {
      setDispatching(false);
    }
  };

  const handleRetry = async (id: string) => {
    setRetryingId(id);
    try {
      const res = await emailManagerService.retryLog(id);
      if (res.success) {
        toast.success('Correo reenviado correctamente.');
      } else {
        toast.error(res.errorMessage || 'No se pudo reenviar el correo.');
      }
      await loadLogs();
    } catch (err: any) {
      toast.error(err?.message || 'Error al reintentar el envío');
    } finally {
      setRetryingId(null);
    }
  };

  const activeModulesCount = config
    ? MODULE_META.filter((m) => config.modules[m.key]?.enabled).length
    : 0;
  const totalLogPages = Math.max(1, Math.ceil(logsTotal / PAGE_SIZE));

  return (
    <PageContainer
      scrollable
      pageTitle='Gestor de Correos'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={loadAll}
            disabled={loading}
            className='h-9 gap-1.5 bg-white text-xs'
          >
            <IconRefresh className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={handleRunFefoAlert}
            disabled={runningFefoAlert}
            className='h-9 gap-1.5 border-emerald-300 bg-white text-xs text-emerald-800 hover:bg-emerald-50'
          >
            <IconFlask className='h-4 w-4' />
            {runningFefoAlert ? 'Revisando...' : 'Alerta FEFO / Stock'}
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={handleDispatchQueue}
            disabled={dispatching || stats.queued === 0}
            className='h-9 gap-1.5 border-amber-300 bg-white text-xs text-amber-800 hover:bg-amber-50'
          >
            <IconClock className='h-4 w-4' />
            {dispatching ? 'Enviando...' : `Enviar Cola (${stats.queued})`}
          </Button>
          <Button
            type='button'
            size='sm'
            onClick={handleSave}
            disabled={saving || !config}
            className='h-9 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
          >
            <IconCheck className='h-4 w-4' />
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </Button>
        </div>
      }
    >
      <div className='space-y-4'>
        {/* KPIs Ejecutivos uniformes (min-h-[76px]) */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Módulos Activos
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
              {activeModulesCount} / {MODULE_META.length}
            </p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Correos Enviados
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
              {stats.sent}
            </p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
              En Cola Agrupada
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
              {stats.queued}
            </p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-700'>
              Fallidos
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>
              {stats.failed}
            </p>
          </div>
        </div>

        <Tabs defaultValue='modules' className='space-y-4'>
          <TabsList className='flex h-auto flex-wrap gap-1 rounded-xl border border-emerald-950/10 bg-white p-1 shadow-xs'>
            <TabsTrigger value='modules' className='gap-1.5 rounded-lg text-xs'>
              <IconMail className='h-3.5 w-3.5' />
              Módulos e Interruptores
            </TabsTrigger>
            <TabsTrigger value='gmail' className='gap-1.5 rounded-lg text-xs'>
              <IconSettings className='h-3.5 w-3.5' />
              Conexión Gmail / SMTP
            </TabsTrigger>
            <TabsTrigger value='logs' className='gap-1.5 rounded-lg text-xs'>
              <IconSend className='h-3.5 w-3.5' />
              Bandeja de Salida ({logsTotal})
            </TabsTrigger>
            <TabsTrigger value='preview' className='gap-1.5 rounded-lg text-xs'>
              <IconEye className='h-3.5 w-3.5' />
              Vista Previa de Plantillas
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: INTERRUPTORES INDIVIDUALES POR MÓDULO */}
          <TabsContent value='modules' className='space-y-4'>
            {config && (
              <>
                <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white p-4 shadow-xs sm:flex-row sm:items-center dark:bg-card'>
                  <div>
                    <h2 className='text-sm font-bold text-foreground'>
                      Interruptor General de Correos
                    </h2>
                    <p className='text-xs text-muted-foreground'>
                      Activa o pausa el envío de correos de todo el sistema sin perder tu configuración.
                    </p>
                  </div>
                  <div className='flex items-center gap-2.5'>
                    <Badge
                      variant='outline'
                      className={
                        config.enabled
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-slate-300 bg-slate-100 text-slate-600'
                      }
                    >
                      {config.enabled ? 'Activo' : 'Pausado'}
                    </Badge>
                    <Switch
                      checked={config.enabled}
                      onCheckedChange={(val) => setConfig({ ...config, enabled: val })}
                    />
                  </div>
                </div>

                <div className='grid grid-cols-1 gap-3 md:grid-cols-2'>
                  {MODULE_META.map((mod) => {
                    const Icon = mod.icon;
                    const rule = config.modules[mod.key] || {
                      enabled: false,
                      mode: 'digest' as EmailDeliveryMode,
                      recipients: [],
                    };
                    return (
                      <div
                        key={mod.key}
                        className={`space-y-3 rounded-xl border bg-white p-4 shadow-xs transition-opacity dark:bg-card ${
                          rule.enabled
                            ? 'border-emerald-950/15'
                            : 'border-slate-200/80 opacity-75'
                        }`}
                      >
                        <div className='flex items-start justify-between gap-3'>
                          <div className='flex items-start gap-2.5'>
                            <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                              <Icon className='h-4 w-4' />
                            </span>
                            <div>
                              <h3 className='text-sm font-bold text-foreground'>{mod.title}</h3>
                              <p className='text-xs text-muted-foreground'>{mod.description}</p>
                            </div>
                          </div>
                          <Switch
                            checked={rule.enabled}
                            onCheckedChange={(val) =>
                              setConfig({
                                ...config,
                                modules: {
                                  ...config.modules,
                                  [mod.key]: { ...rule, enabled: val },
                                },
                              })
                            }
                          />
                        </div>

                        <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/5 pt-3'>
                          <div className='space-y-1'>
                            <Label className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                              Modo de envío
                            </Label>
                            <select
                              value={rule.mode}
                              onChange={(e) =>
                                setConfig({
                                  ...config,
                                  modules: {
                                    ...config.modules,
                                    [mod.key]: {
                                      ...rule,
                                      mode: e.target.value as EmailDeliveryMode,
                                    },
                                  },
                                })
                              }
                              className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                            >
                              <option value='digest'>
                                Resumen agrupado (Anti-spam · cada {config.digestIntervalMinutes} min)
                              </option>
                              <option value='immediate'>Envío inmediato (1 correo por evento)</option>
                            </select>
                          </div>

                          <div className='space-y-1'>
                            <Label className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                              Destinatarios (separados por coma)
                            </Label>
                            <Input
                              placeholder='compras@gmail.com, gerencia@gmail.com'
                              value={recipientsDraft[mod.key] || ''}
                              onChange={(e) =>
                                setRecipientsDraft((prev) => ({
                                  ...prev,
                                  [mod.key]: e.target.value,
                                }))
                              }
                              className='h-9 bg-white text-xs'
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </TabsContent>

          {/* TAB 2: CONEXIÓN GMAIL / SMTP */}
          <TabsContent value='gmail' className='space-y-4'>
            {config && (
              <div className='grid grid-cols-1 gap-4 lg:grid-cols-3'>
                <div className='space-y-4 rounded-xl border border-emerald-950/10 bg-white p-4 shadow-xs lg:col-span-2 dark:bg-card'>
                  <div className='flex flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 pb-3'>
                    <div>
                      <h2 className='text-sm font-bold text-foreground'>
                        Configuración de Cuenta Gmail / SMTP
                      </h2>
                      <p className='text-xs text-muted-foreground'>
                        Usa tu cuenta Gmail con una Contraseña de Aplicación de 16 caracteres.
                      </p>
                    </div>
                    <Badge
                      variant='outline'
                      className={
                        config.hasPassword && config.smtpUser
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-amber-300 bg-amber-50 text-amber-800'
                      }
                    >
                      {config.hasPassword && config.smtpUser
                        ? 'Credenciales configuradas'
                        : 'Modo simulación (sin clave)'}
                    </Badge>
                  </div>

                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                    <div className='space-y-1'>
                      <Label className='text-xs font-medium'>Proveedor</Label>
                      <select
                        value={config.provider}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            provider: e.target.value as any,
                            smtpHost: e.target.value === 'gmail' ? 'smtp.gmail.com' : config.smtpHost,
                            smtpPort: e.target.value === 'gmail' ? 465 : config.smtpPort,
                          })
                        }
                        className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                      >
                        <option value='gmail'>Gmail (SMTP Recomendado)</option>
                        <option value='smtp'>Otro servidor SMTP (Outlook / Corporativo)</option>
                        <option value='resend'>Resend API</option>
                      </select>
                    </div>

                    <div className='space-y-1'>
                      <Label className='text-xs font-medium'>
                        Intervalo de resumen agrupado (anti-spam)
                      </Label>
                      <select
                        value={String(config.digestIntervalMinutes)}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            digestIntervalMinutes: Number(e.target.value) || 30,
                          })
                        }
                        className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                      >
                        <option value='15'>Cada 15 minutos</option>
                        <option value='30'>Cada 30 minutos (Recomendado)</option>
                        <option value='60'>Cada 1 hora</option>
                        <option value='180'>Cada 3 horas</option>
                        <option value='720'>Cada 12 horas</option>
                      </select>
                    </div>

                    <div className='space-y-1'>
                      <Label className='text-xs font-medium'>Correo Gmail remitente</Label>
                      <Input
                        type='email'
                        placeholder='tucorreo@gmail.com'
                        value={config.smtpUser}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            smtpUser: e.target.value,
                            fromEmail: e.target.value,
                          })
                        }
                        className='h-9 bg-white text-xs'
                      />
                    </div>

                    <div className='space-y-1'>
                      <Label className='text-xs font-medium'>
                        Contraseña de Aplicación Gmail (16 letras)
                      </Label>
                      <Input
                        type='password'
                        placeholder={
                          config.hasPassword
                            ? '•••••••••••• (guardada · deja vacío para conservar)'
                            : 'Ej: abcd efgh ijkl mnop'
                        }
                        value={smtpPassInput}
                        onChange={(e) => setSmtpPassInput(e.target.value)}
                        className='h-9 bg-white text-xs'
                      />
                    </div>

                    <div className='space-y-1'>
                      <Label className='text-xs font-medium'>Nombre visible del remitente</Label>
                      <Input
                        placeholder="Mani's Castle ERP"
                        value={config.fromName}
                        onChange={(e) => setConfig({ ...config, fromName: e.target.value })}
                        className='h-9 bg-white text-xs'
                      />
                    </div>

                    {config.provider === 'smtp' && (
                      <>
                        <div className='space-y-1'>
                          <Label className='text-xs font-medium'>Servidor SMTP</Label>
                          <Input
                            placeholder='smtp.office365.com'
                            value={config.smtpHost}
                            onChange={(e) => setConfig({ ...config, smtpHost: e.target.value })}
                            className='h-9 bg-white text-xs'
                          />
                        </div>
                        <div className='space-y-1'>
                          <Label className='text-xs font-medium'>Puerto SMTP</Label>
                          <Input
                            type='number'
                            value={config.smtpPort}
                            onChange={(e) =>
                              setConfig({ ...config, smtpPort: Number(e.target.value) || 587 })
                            }
                            className='h-9 bg-white text-xs'
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div className='rounded-lg border border-emerald-200/80 bg-emerald-50/60 p-3 text-xs text-emerald-950'>
                    <p className='font-semibold'>¿Cómo obtener la Contraseña de Aplicación de Gmail?</p>
                    <ol className='mt-1 list-decimal space-y-0.5 pl-4 text-[11px] text-emerald-900'>
                      <li>Entra a tu cuenta de Google → <strong>Seguridad</strong> y activa <strong>Verificación en 2 pasos</strong>.</li>
                      <li>Busca <strong>Contraseñas de aplicaciones</strong>, crea una llamada <em>Manis Castle ERP</em>.</li>
                      <li>Copia el código de 16 letras aquí arriba y pulsa <strong>Guardar Cambios</strong>.</li>
                    </ol>
                  </div>
                </div>

                {/* Caja de Prueba de Envío */}
                <form
                  onSubmit={handleSendTest}
                  className='flex flex-col justify-between gap-4 rounded-xl border border-emerald-950/10 bg-white p-4 shadow-xs dark:bg-card'
                >
                  <div className='space-y-3'>
                    <h2 className='text-sm font-bold text-foreground'>Probar Envío Ahora</h2>
                    <p className='text-xs text-muted-foreground'>
                      Envía un correo de prueba con el logo de Mani&apos;s Castle para confirmar que tu cuenta Gmail responde sin errores.
                    </p>
                    <div className='space-y-1'>
                      <Label className='text-xs font-medium'>Correo destinatario de prueba</Label>
                      <Input
                        type='email'
                        placeholder='destino@gmail.com'
                        value={testEmail}
                        onChange={(e) => setTestEmail(e.target.value)}
                        className='h-9 bg-white text-xs'
                      />
                    </div>
                  </div>
                  <Button
                    type='submit'
                    disabled={testing}
                    className='h-9 w-full gap-1.5 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800'
                  >
                    <IconSend className='h-4 w-4' />
                    {testing ? 'Enviando prueba...' : 'Enviar Correo de Prueba'}
                  </Button>
                </form>
              </div>
            )}
          </TabsContent>

          {/* TAB 3: BANDEJA DE SALIDA / HISTORIAL */}
          <TabsContent value='logs' className='space-y-3'>
            <div className='flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'>
              <div className='flex flex-wrap items-center gap-2'>
                <select
                  value={logsModule}
                  onChange={(e) => {
                    setLogsModule(e.target.value);
                    setLogsPage(1);
                  }}
                  className='flex h-9 rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                >
                  <option value='ALL'>Todos los módulos</option>
                  {MODULE_META.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.title}
                    </option>
                  ))}
                  <option value='sistema'>Sistema / Pruebas</option>
                </select>

                <select
                  value={logsStatus}
                  onChange={(e) => {
                    setLogsStatus(e.target.value);
                    setLogsPage(1);
                  }}
                  className='flex h-9 rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                >
                  <option value='ALL'>Todos los estados</option>
                  <option value='SENT'>Enviados</option>
                  <option value='QUEUED'>En Cola Agrupada</option>
                  <option value='MOCKED'>Simulados</option>
                  <option value='FAILED'>Fallidos</option>
                </select>
              </div>

              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={handleDispatchQueue}
                disabled={dispatching || stats.queued === 0}
                className='h-9 gap-1.5 bg-white text-xs'
              >
                <IconClock className='h-4 w-4 text-amber-700' />
                Procesar cola ahora ({stats.queued})
              </Button>
            </div>

            <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
              <Table>
                <TableHeader className='bg-slate-50/80 dark:bg-muted/40'>
                  <TableRow>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                      Fecha
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                      Módulo
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                      Destinatario
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                      Asunto / Detalle
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                      Modo
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                      Estado
                    </TableHead>
                    <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                      Acción
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className='h-24 text-center text-sm text-muted-foreground'
                      >
                        No hay correos registrados con los filtros actuales.
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((item) => {
                      const badge = STATUS_BADGES[item.status] || STATUS_BADGES.MOCKED;
                      return (
                        <TableRow key={item.id}>
                          <TableCell className='whitespace-nowrap text-xs text-muted-foreground'>
                            {new Date(item.createdAt).toLocaleString('es-CO')}
                          </TableCell>
                          <TableCell className='text-xs font-semibold uppercase text-foreground'>
                            {item.module}
                          </TableCell>
                          <TableCell className='font-mono text-xs'>{item.recipient}</TableCell>
                          <TableCell className='max-w-[280px]'>
                            <div className='truncate text-xs font-medium text-foreground' title={item.subject}>
                              {item.subject}
                            </div>
                            {item.errorMessage && (
                              <div className='truncate text-[11px] text-rose-600' title={item.errorMessage}>
                                {item.errorMessage}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className='text-xs text-muted-foreground'>
                            {item.mode === 'digest' ? 'Agrupado' : 'Inmediato'}
                          </TableCell>
                          <TableCell>
                            <Badge variant='outline' className={`text-[11px] ${badge.className}`}>
                              {badge.label}
                            </Badge>
                          </TableCell>
                          <TableCell className='text-right whitespace-nowrap'>
                            {item.status === 'FAILED' && (
                              <Button
                                type='button'
                                size='sm'
                                variant='outline'
                                disabled={retryingId === item.id}
                                onClick={() => handleRetry(item.id)}
                                className='h-7 px-2.5 text-xs'
                              >
                                {retryingId === item.id ? 'Reenviando...' : 'Reintentar'}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {logsTotal > 0 && (
              <TablePagination
                page={logsPage}
                totalPages={totalLogPages}
                totalItems={logsTotal}
                pageSize={PAGE_SIZE}
                currentCount={logs.length}
                onPageChange={setLogsPage}
                itemLabel='correos'
              />
            )}
          </TabsContent>

          {/* TAB 4: VISTA PREVIA DE PLANTILLAS (CELULAR / PC) */}
          <TabsContent value='preview' className='space-y-4'>
            <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center dark:bg-card'>
              <div className='flex flex-wrap items-center gap-1.5'>
                <Button
                  type='button'
                  size='sm'
                  variant={previewTemplate === 'digest' ? 'default' : 'outline'}
                  onClick={() => setPreviewTemplate('digest')}
                  className={
                    previewTemplate === 'digest'
                      ? 'h-8 bg-emerald-700 text-xs text-white hover:bg-emerald-800'
                      : 'h-8 bg-white text-xs'
                  }
                >
                  Resumen Agrupado (Anti-spam)
                </Button>
                <Button
                  type='button'
                  size='sm'
                  variant={previewTemplate === 'immediate' ? 'default' : 'outline'}
                  onClick={() => setPreviewTemplate('immediate')}
                  className={
                    previewTemplate === 'immediate'
                      ? 'h-8 bg-emerald-700 text-xs text-white hover:bg-emerald-800'
                      : 'h-8 bg-white text-xs'
                  }
                >
                  Evento Inmediato
                </Button>
                <Button
                  type='button'
                  size='sm'
                  variant={previewTemplate === 'reset' ? 'default' : 'outline'}
                  onClick={() => setPreviewTemplate('reset')}
                  className={
                    previewTemplate === 'reset'
                      ? 'h-8 bg-emerald-700 text-xs text-white hover:bg-emerald-800'
                      : 'h-8 bg-white text-xs'
                  }
                >
                  Recuperación de Contraseña
                </Button>
              </div>

              <div className='flex items-center gap-1.5'>
                <Button
                  type='button'
                  size='sm'
                  variant={previewViewport === 'desktop' ? 'default' : 'outline'}
                  onClick={() => setPreviewViewport('desktop')}
                  className={
                    previewViewport === 'desktop'
                      ? 'h-8 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'
                      : 'h-8 gap-1.5 bg-white text-xs'
                  }
                >
                  <IconDeviceDesktop className='h-3.5 w-3.5' />
                  PC / Tablet
                </Button>
                <Button
                  type='button'
                  size='sm'
                  variant={previewViewport === 'mobile' ? 'default' : 'outline'}
                  onClick={() => setPreviewViewport('mobile')}
                  className={
                    previewViewport === 'mobile'
                      ? 'h-8 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800'
                      : 'h-8 gap-1.5 bg-white text-xs'
                  }
                >
                  <IconDeviceMobile className='h-3.5 w-3.5' />
                  Celular
                </Button>
              </div>
            </div>

            <div className='flex justify-center rounded-xl border border-emerald-950/10 bg-slate-100/80 p-3 sm:p-6'>
              <div
                className={`w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm transition-all ${
                  previewViewport === 'mobile' ? 'max-w-[375px]' : 'max-w-[640px]'
                }`}
              >
                {/* Encabezado simulado de Gmail */}
                <div className='border-b border-slate-200 bg-white px-4 py-3 text-xs'>
                  <div className='font-bold text-slate-900'>
                    {previewTemplate === 'digest'
                      ? "[Mani's Castle · Compras] Resumen de actividad (3 eventos)"
                      : previewTemplate === 'immediate'
                        ? "[Mani's Castle · Calidad y Lotes FEFO] Nuevo registro: Inspección de Calidad"
                        : "Recuperación de contraseña - Mani's Castle ERP"}
                  </div>
                  <div className='mt-0.5 text-[11px] text-slate-500'>
                    De: {config?.fromName || "Mani's Castle ERP"} &lt;
                    {config?.fromEmail || config?.smtpUser || 'notificaciones@gmail.com'}&gt;
                  </div>
                </div>

                {/* Cuerpo de la plantilla HTML */}
                <div className='p-4 sm:p-6'>
                  <div className='rounded-xl border border-slate-200 bg-white p-5'>
                    <div className='mb-3'>
                      <img
                        src='/logo-real.png'
                        alt="Mani's Castle"
                        className='h-10 w-auto object-contain'
                      />
                    </div>

                    {previewTemplate === 'digest' && (
                      <>
                        <span className='inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700'>
                          Resumen Agrupado · Compras
                        </span>
                        <h3 className='mt-3 text-base font-bold text-slate-900'>
                          3 novedades registradas en Compras
                        </h3>
                        <p className='mt-1 text-xs text-slate-500'>
                          Este resumen consolida automáticamente las solicitudes recientes para evitar múltiples correos sueltos.
                        </p>
                        <div className='mt-4 overflow-hidden rounded-lg border border-slate-200'>
                          <table className='w-full border-collapse text-left text-xs'>
                            <thead>
                              <tr className='bg-slate-50 text-[10px] uppercase text-slate-500'>
                                <th className='px-3 py-2 font-semibold'>Hora</th>
                                <th className='px-3 py-2 font-semibold'>Detalle</th>
                              </tr>
                            </thead>
                            <tbody className='divide-y divide-slate-100 text-slate-800'>
                              <tr>
                                <td className='whitespace-nowrap px-3 py-2 text-slate-500'>09:10</td>
                                <td className='px-3 py-2'>Nueva Orden de Compra (PUR-ORD-2026-00059) · Proveedor Frutos Secos</td>
                              </tr>
                              <tr>
                                <td className='whitespace-nowrap px-3 py-2 text-slate-500'>09:18</td>
                                <td className='px-3 py-2'>Orden de Compra confirmada (PUR-ORD-2026-00059)</td>
                              </tr>
                              <tr>
                                <td className='whitespace-nowrap px-3 py-2 text-slate-500'>09:26</td>
                                <td className='px-3 py-2'>Nueva Recepción de Compra (MAT-PRE-2026-00032) · Almendra Dulce</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}

                    {previewTemplate === 'immediate' && (
                      <>
                        <span className='inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700'>
                          Calidad y Lotes FEFO
                        </span>
                        <h3 className='mt-3 text-base font-bold text-slate-900'>
                          Nuevo registro: Inspección de Calidad
                        </h3>
                        <p className='mt-1.5 text-sm leading-relaxed text-slate-600'>
                          Se creó Inspección de Calidad MAT-QA-2026-00040 para Almendra Dulce x 3 kilos (humedad validada dentro del rango seguro).
                        </p>
                        <div className='mt-4 space-y-1 border-t border-slate-200 pt-3 text-xs text-slate-500'>
                          <div><strong className='text-slate-700'>Documento:</strong> MAT-QA-2026-00040</div>
                          <div><strong className='text-slate-700'>Registrado por:</strong> calidad@maniscastle.com</div>
                          <div><strong className='text-slate-700'>Fecha:</strong> {new Date().toLocaleString('es-CO')}</div>
                        </div>
                      </>
                    )}

                    {previewTemplate === 'reset' && (
                      <>
                        <h3 className='text-base font-bold text-emerald-800'>
                          Mani&apos;s Castle · ERP Frutos Secos
                        </h3>
                        <p className='mt-2 text-xs leading-relaxed text-slate-600'>
                          Recibimos una solicitud para restablecer la contraseña de tu cuenta. Ingresa el siguiente código de verificación en la pantalla de recuperación:
                        </p>
                        <div className='my-4 rounded-xl border border-dashed border-emerald-500 bg-emerald-50/70 py-4 text-center'>
                          <span className='font-mono text-2xl font-extrabold tracking-[0.35em] text-emerald-900'>
                            482915
                          </span>
                        </div>
                        <p className='text-[11px] text-slate-500'>
                          Este código vence en <strong>15 minutos</strong>. Si no solicitaste este cambio, puedes ignorar este correo.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </PageContainer>
  );
}
