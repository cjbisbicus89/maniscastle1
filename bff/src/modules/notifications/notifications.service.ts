import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationReadEntity } from './entities/notification-read.entity';
import { AuthLoginAttemptEntity } from '../auth/entities/auth-login-attempt.entity';
import { ErpNextClientService } from '../users/erpnext/erpnext-client.service';
import { GetEffectiveMenuUseCase } from '../rbac-menu/application/use-cases/get-effective-menu.use-case';
import { DynamicMenuNode } from '../rbac-menu/domain/entities/permission.domain';

export type ErpNotificationSeverity = 'critical' | 'warning' | 'info';
export type ErpNotificationCategory =
  | 'inventario'
  | 'compras'
  | 'produccion'
  | 'ventas'
  | 'seguridad';

export interface ErpNotificationAction {
  id: string;
  label: string;
  route: string;
  type: 'redirect';
  style?: 'primary' | 'danger' | 'default';
}

export interface ErpNotificationItem {
  id: string;
  title: string;
  body: string;
  severity: ErpNotificationSeverity;
  category: ErpNotificationCategory;
  categoryLabel: string;
  status: 'unread' | 'read';
  createdAt: string;
  reference?: string;
  actions: ErpNotificationAction[];
}

export interface NotificationsFeedResponse {
  notifications: ErpNotificationItem[];
  summary: {
    total: number;
    unread: number;
    read: number;
    critical: number;
    warning: number;
    info: number;
  };
  syncedAt: string;
}

const SEVERITY_ORDER: Record<ErpNotificationSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

function formatCop(amount: number): string {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);
  } catch {
    return `$${Math.round(Number(amount) || 0).toLocaleString('es-CO')}`;
  }
}

function diffDaysFromToday(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const parsed = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function safeIsoDate(value?: string | Date | null): string {
  if (!value) return new Date().toISOString();
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly feedCache = new Map<
    string,
    { data: NotificationsFeedResponse; expiresAt: number }
  >();
  private readonly FEED_CACHE_TTL_MS = 30_000; // 30s de caché en memoria para no saturar ERPNext

  constructor(
    @InjectRepository(NotificationReadEntity)
    private readonly notificationReadsRepo: Repository<NotificationReadEntity>,
    @InjectRepository(AuthLoginAttemptEntity)
    private readonly loginAttemptsRepo: Repository<AuthLoginAttemptEntity>,
    private readonly erpNextClient: ErpNextClientService,
    private readonly getEffectiveMenu: GetEffectiveMenuUseCase,
  ) {}

  private collectViewableCodes(nodes: DynamicMenuNode[], target: Set<string>) {
    for (const node of nodes || []) {
      if (node.permissions?.canView) {
        target.add(node.code);
      }
      if (Array.isArray(node.items) && node.items.length > 0) {
        this.collectViewableCodes(node.items, target);
      }
    }
  }

  private hasAny(viewable: Set<string>, isAdmin: boolean, codes: string[]): boolean {
    if (isAdmin) return true;
    return codes.some((code) => viewable.has(code));
  }

  async getNotifications(
    userEmail: string,
    activeRoleId?: string,
  ): Promise<NotificationsFeedResponse> {
    const cleanUser = (userEmail || '').trim().toLowerCase();
    const cacheKey = `${cleanUser}::${activeRoleId || ''}`;
    const cached = this.feedCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    let isAdmin = false;
    const viewable = new Set<string>();

    try {
      const effective = await this.getEffectiveMenu.execute(userEmail, activeRoleId);
      isAdmin = Boolean(
        effective?.isAdmin &&
          (!effective?.activeRole || effective.activeRole.code === 'ADMIN'),
      );
      this.collectViewableCodes(effective?.menu || [], viewable);
    } catch (err: any) {
      this.logger.warn(`No se pudo resolver menú RBAC para notificaciones de ${userEmail}: ${err?.message}`);
    }

    const canInventoryFefo = this.hasAny(viewable, isAdmin, [
      'inventario',
      'inventario.lotes_pt',
      'compras.lotes',
      'produccion.lotes_pt',
    ]);
    const canStock = this.hasAny(viewable, isAdmin, [
      'inventario',
      'inventario.stock',
      'inventario.productos',
    ]);
    const canMovements = this.hasAny(viewable, isAdmin, [
      'inventario',
      'inventario.movimientos',
    ]);
    const canPurchases = this.hasAny(viewable, isAdmin, [
      'compras',
      'compras.ordenes',
      'compras.calidad',
    ]);
    const canProduction = this.hasAny(viewable, isAdmin, [
      'produccion',
      'produccion.ordenes',
      'produccion.fabricacion',
    ]);
    const canSalesBilling = this.hasAny(viewable, isAdmin, [
      'ventas',
      'facturacion',
      'ventas.listado',
    ]);

    const tasks: Array<Promise<ErpNotificationItem[]>> = [];
    if (canInventoryFefo) tasks.push(this.fetchFefoBatchAlerts());
    if (canStock) tasks.push(this.fetchLowStockAlerts());
    if (canMovements) tasks.push(this.fetchProcess3MovementAlerts());
    if (canPurchases) tasks.push(this.fetchPurchaseAlerts());
    if (canProduction) tasks.push(this.fetchProductionAlerts());
    if (canSalesBilling) tasks.push(this.fetchSalesBillingAlerts());
    if (isAdmin) tasks.push(this.fetchSecurityAlerts());

    const [results, readRows] = await Promise.all([
      Promise.allSettled(tasks),
      this.notificationReadsRepo.find({
        where: { erpnextUserEmail: cleanUser },
        select: ['notificationKey'],
      }),
    ]);

    const readKeys = new Set(readRows.map((r) => r.notificationKey));
    const items: ErpNotificationItem[] = [];

    for (const res of results) {
      if (res.status === 'fulfilled' && Array.isArray(res.value)) {
        for (const item of res.value) {
          items.push({
            ...item,
            status: readKeys.has(item.id) ? 'read' : 'unread',
          });
        }
      }
    }

    // Ordenar: no leídas primero -> severidad (crítica > advertencia > info) -> más recientes
    items.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'unread' ? -1 : 1;
      const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (sevDiff !== 0) return sevDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const capped = items.slice(0, 60);
    const unread = capped.filter((n) => n.status === 'unread').length;
    const critical = capped.filter((n) => n.severity === 'critical').length;
    const warning = capped.filter((n) => n.severity === 'warning').length;
    const info = capped.filter((n) => n.severity === 'info').length;

    const response: NotificationsFeedResponse = {
      notifications: capped,
      summary: {
        total: capped.length,
        unread,
        read: capped.length - unread,
        critical,
        warning,
        info,
      },
      syncedAt: new Date().toISOString(),
    };

    this.feedCache.set(cacheKey, {
      data: response,
      expiresAt: Date.now() + this.FEED_CACHE_TTL_MS,
    });
    return response;
  }

  async markAsRead(userEmail: string, ids: string[]): Promise<{ marked: number }> {
    const cleanUser = (userEmail || '').trim().toLowerCase();
    const cleanIds = Array.from(
      new Set(
        (ids || [])
          .map((id) => String(id || '').trim())
          .filter((id) => id.length > 0 && id.length <= 255),
      ),
    );
    if (!cleanUser || cleanIds.length === 0) {
      return { marked: 0 };
    }

    const rows = cleanIds.map((notificationKey) => ({
      erpnextUserEmail: cleanUser,
      notificationKey,
    }));

    await this.notificationReadsRepo
      .createQueryBuilder()
      .insert()
      .into(NotificationReadEntity)
      .values(rows)
      .orIgnore()
      .execute();

    // Invalidar caché del usuario para reflejar el estado leído al instante
    const prefix = `${cleanUser}::`;
    for (const key of this.feedCache.keys()) {
      if (key.startsWith(prefix)) {
        this.feedCache.delete(key);
      }
    }

    return { marked: rows.length };
  }

  async markAllAsRead(
    userEmail: string,
    activeRoleId?: string,
    explicitIds?: string[],
  ): Promise<{ marked: number }> {
    if (Array.isArray(explicitIds) && explicitIds.length > 0) {
      return this.markAsRead(userEmail, explicitIds);
    }
    const feed = await this.getNotifications(userEmail, activeRoleId);
    const unreadIds = feed.notifications
      .filter((n) => n.status === 'unread')
      .map((n) => n.id);
    return this.markAsRead(userEmail, unreadIds);
  }

  // ---------------------------------------------------------------------------
  // Fuentes reales de alertas del ERP (ERPNext + PostgreSQL)
  // ---------------------------------------------------------------------------

  private async fetchFefoBatchAlerts(): Promise<ErpNotificationItem[]> {
    try {
      const res = await this.erpNextClient.get('Batch', {
        filters: [['disabled', '=', 0]],
        fields: ['name', 'item', 'item_name', 'expiry_date', 'batch_qty', 'modified'],
        limit_page_length: 80,
        order_by: 'expiry_date asc',
      });
      const batches = Array.isArray(res?.data) ? res.data : [];
      const alerts: ErpNotificationItem[] = [];

      for (const b of batches) {
        if (!b?.expiry_date) continue;
        const days = diffDaysFromToday(b.expiry_date);
        if (days === null || days > 30) continue;

        const qty = Number(b.batch_qty || 0);
        const itemLabel = b.item_name || b.item || 'Producto';
        const qtyText = qty > 0 ? ` · Stock: ${qty}` : '';

        if (days < 0) {
          alerts.push({
            id: `fefo:expired:${b.name}`,
            title: `Lote vencido: ${b.name}`,
            body: `${itemLabel} venció hace ${Math.abs(days)} día(s) (${b.expiry_date})${qtyText}. Revisa cuarentena FEFO.`,
            severity: 'critical',
            category: 'inventario',
            categoryLabel: 'Inventario / FEFO',
            status: 'unread',
            createdAt: safeIsoDate(b.modified),
            reference: b.name,
            actions: [
              {
                id: `open-batch-${b.name}`,
                label: 'Ver Lote PT',
                route: `/dashboard/inventario/lotes-pt/detalle/${encodeURIComponent(b.name)}`,
                type: 'redirect',
                style: 'danger',
              },
            ],
          });
        } else {
          alerts.push({
            id: `fefo:expiring:${b.name}`,
            title: `Lote próximo a vencer (${days === 0 ? 'hoy' : `${days}d`}): ${b.name}`,
            body: `${itemLabel} vence el ${b.expiry_date}${qtyText}. Prioriza despacho por criterio FEFO.`,
            severity: 'warning',
            category: 'inventario',
            categoryLabel: 'Inventario / FEFO',
            status: 'unread',
            createdAt: safeIsoDate(b.modified),
            reference: b.name,
            actions: [
              {
                id: `open-batch-${b.name}`,
                label: 'Revisar Lote',
                route: `/dashboard/inventario/lotes-pt/detalle/${encodeURIComponent(b.name)}`,
                type: 'redirect',
                style: 'primary',
              },
            ],
          });
        }
        if (alerts.length >= 12) break;
      }

      return alerts;
    } catch (err: any) {
      this.logger.warn(`Error consultando alertas FEFO: ${err?.message}`);
      return [];
    }
  }

  private async fetchLowStockAlerts(): Promise<ErpNotificationItem[]> {
    try {
      const res = await this.erpNextClient.get('Bin', {
        filters: [['actual_qty', '<=', 5]],
        fields: ['name', 'item_code', 'warehouse', 'actual_qty', 'stock_uom', 'modified'],
        limit_page_length: 25,
        order_by: 'actual_qty asc',
      });
      const bins = Array.isArray(res?.data) ? res.data : [];
      const alerts: ErpNotificationItem[] = [];

      for (const bin of bins) {
        const qty = Number(bin?.actual_qty ?? 0);
        const uom = bin?.stock_uom || 'Und';
        const warehouse = bin?.warehouse || 'Bodega';

        if (qty <= 0) {
          alerts.push({
            id: `stock:out:${bin.item_code}:${warehouse}`,
            title: `Producto sin existencias: ${bin.item_code}`,
            body: `Stock actual en ${qty} ${uom} en ${warehouse}. Requiere reposición o ingreso de inventario.`,
            severity: 'critical',
            category: 'inventario',
            categoryLabel: 'Stock Crítico',
            status: 'unread',
            createdAt: safeIsoDate(bin.modified),
            reference: bin.item_code,
            actions: [
              {
                id: `stock-item-${bin.name}`,
                label: 'Ver Catálogo / Stock',
                route: '/dashboard/inventario/productos',
                type: 'redirect',
                style: 'danger',
              },
            ],
          });
        } else {
          alerts.push({
            id: `stock:low:${bin.item_code}:${warehouse}`,
            title: `Stock bajo (${qty} ${uom}): ${bin.item_code}`,
            body: `Quedan solo ${qty} ${uom} disponibles en ${warehouse}.`,
            severity: 'warning',
            category: 'inventario',
            categoryLabel: 'Stock Bajo',
            status: 'unread',
            createdAt: safeIsoDate(bin.modified),
            reference: bin.item_code,
            actions: [
              {
                id: `stock-check-${bin.name}`,
                label: 'Ver Stock Actual',
                route: '/dashboard/inventario/stock',
                type: 'redirect',
                style: 'primary',
              },
            ],
          });
        }
        if (alerts.length >= 10) break;
      }

      return alerts;
    } catch (err: any) {
      this.logger.warn(`Error consultando alertas de stock: ${err?.message}`);
      return [];
    }
  }

  private async fetchProcess3MovementAlerts(): Promise<ErpNotificationItem[]> {
    try {
      const res = await this.erpNextClient.get('Stock Entry', {
        filters: [['docstatus', '=', 0]],
        fields: ['name', 'stock_entry_type', 'posting_date', 'modified'],
        limit_page_length: 12,
        order_by: 'modified desc',
      });
      const entries = Array.isArray(res?.data) ? res.data : [];
      const alerts: ErpNotificationItem[] = [];

      for (const entry of entries.slice(0, 6)) {
        const tipo =
          entry.stock_entry_type === 'Material Transfer'
            ? 'Transferencia de Material'
            : entry.stock_entry_type === 'Material Receipt'
              ? 'Recepción de Material'
              : entry.stock_entry_type === 'Material Issue'
                ? 'Salida de Material'
                : entry.stock_entry_type || 'Movimiento';

        alerts.push({
          id: `mov:draft:${entry.name}`,
          title: `Movimiento pendiente en borrador: ${entry.name}`,
          body: `${tipo} con fecha ${entry.posting_date || 'reciente'} pendiente de revisión o confirmación.`,
          severity: 'info',
          category: 'inventario',
          categoryLabel: 'Movimientos / Proceso 3',
          status: 'unread',
          createdAt: safeIsoDate(entry.modified),
          reference: entry.name,
          actions: [
            {
              id: `open-mov-${entry.name}`,
              label: 'Ir a Movimientos',
              route: '/dashboard/inventario/movimientos/listado',
              type: 'redirect',
              style: 'primary',
            },
          ],
        });
      }

      return alerts;
    } catch (err: any) {
      this.logger.warn(`Error consultando alertas de movimientos: ${err?.message}`);
      return [];
    }
  }

  private async fetchPurchaseAlerts(): Promise<ErpNotificationItem[]> {
    const alerts: ErpNotificationItem[] = [];

    try {
      const poRes = await this.erpNextClient.get('Purchase Order', {
        filters: [['docstatus', '=', 0]],
        fields: ['name', 'supplier_name', 'supplier', 'grand_total', 'modified'],
        limit_page_length: 8,
        order_by: 'modified desc',
      });
      const pos = Array.isArray(poRes?.data) ? poRes.data : [];
      for (const po of pos.slice(0, 5)) {
        alerts.push({
          id: `compras:po_draft:${po.name}`,
          title: `Orden de Compra por aprobar: ${po.name}`,
          body: `Proveedor: ${po.supplier_name || po.supplier || 'Sin proveedor'} · Total: ${formatCop(po.grand_total)}.`,
          severity: 'info',
          category: 'compras',
          categoryLabel: 'Compras',
          status: 'unread',
          createdAt: safeIsoDate(po.modified),
          reference: po.name,
          actions: [
            {
              id: `open-po-${po.name}`,
              label: 'Ver Órdenes de Compra',
              route: '/dashboard/compras/ordenes/listado',
              type: 'redirect',
              style: 'primary',
            },
          ],
        });
      }
    } catch (err: any) {
      this.logger.warn(`Error consultando alertas de Purchase Order: ${err?.message}`);
    }

    try {
      const qiRes = await this.erpNextClient.get('Quality Inspection', {
        filters: [['docstatus', '=', 0]],
        fields: ['name', 'item_code', 'status', 'inspection_type', 'modified'],
        limit_page_length: 8,
        order_by: 'modified desc',
      });
      const qis = Array.isArray(qiRes?.data) ? qiRes.data : [];
      for (const qi of qis.slice(0, 5)) {
        const isRejected = String(qi.status || '').toLowerCase() === 'rejected';
        alerts.push({
          id: `calidad:qi:${qi.name}`,
          title: isRejected
            ? `Inspección de Calidad rechazada: ${qi.name}`
            : `Inspección de Calidad pendiente: ${qi.name}`,
          body: `Producto ${qi.item_code || '-'} (${qi.inspection_type || 'Calidad'}) requiere validación.`,
          severity: isRejected ? 'critical' : 'warning',
          category: 'compras',
          categoryLabel: 'Control de Calidad',
          status: 'unread',
          createdAt: safeIsoDate(qi.modified),
          reference: qi.name,
          actions: [
            {
              id: `open-qi-${qi.name}`,
              label: 'Ver Control de Calidad',
              route: '/dashboard/compras/calidad/listado',
              type: 'redirect',
              style: isRejected ? 'danger' : 'primary',
            },
          ],
        });
      }
    } catch (err: any) {
      this.logger.warn(`Error consultando alertas de Quality Inspection: ${err?.message}`);
    }

    return alerts;
  }

  private async fetchProductionAlerts(): Promise<ErpNotificationItem[]> {
    try {
      const res = await this.erpNextClient.get('Work Order', {
        filters: [['docstatus', '!=', 2]],
        fields: [
          'name',
          'production_item',
          'item_name',
          'qty',
          'produced_qty',
          'process_loss_qty',
          'status',
          'modified',
        ],
        limit_page_length: 15,
        order_by: 'modified desc',
      });
      const orders = Array.isArray(res?.data) ? res.data : [];
      const alerts: ErpNotificationItem[] = [];

      for (const wo of orders) {
        const qty = Number(wo.qty || 0);
        const loss = Number(wo.process_loss_qty || 0);
        const lossPct = qty > 0 ? (loss / qty) * 100 : 0;
        const itemLabel = wo.item_name || wo.production_item || 'Producto';

        if (lossPct > 8) {
          alerts.push({
            id: `prod:merma:${wo.name}`,
            title: `Merma elevada (${lossPct.toFixed(1)}%): ${wo.name}`,
            body: `La orden de fabricación de ${itemLabel} registra ${loss} de merma sobre ${qty} programados (umbral > 8%).`,
            severity: 'critical',
            category: 'produccion',
            categoryLabel: 'Producción / Merma',
            status: 'unread',
            createdAt: safeIsoDate(wo.modified),
            reference: wo.name,
            actions: [
              {
                id: `open-wo-loss-${wo.name}`,
                label: 'Revisar Fabricación',
                route: '/dashboard/produccion/fabricacion/listado',
                type: 'redirect',
                style: 'danger',
              },
            ],
          });
        } else if (wo.status === 'In Process' || wo.status === 'Not Started') {
          const statusEs = wo.status === 'In Process' ? 'en proceso' : 'sin iniciar';
          alerts.push({
            id: `prod:wo:${wo.name}:${wo.status}`,
            title: `Orden de Fabricación ${statusEs}: ${wo.name}`,
            body: `${itemLabel} · Producido: ${Number(wo.produced_qty || 0)} / ${qty}.`,
            severity: 'info',
            category: 'produccion',
            categoryLabel: 'Producción',
            status: 'unread',
            createdAt: safeIsoDate(wo.modified),
            reference: wo.name,
            actions: [
              {
                id: `open-wo-${wo.name}`,
                label: 'Ver Órdenes',
                route: '/dashboard/produccion/ordenes/listado',
                type: 'redirect',
                style: 'primary',
              },
            ],
          });
        }
        if (alerts.length >= 8) break;
      }

      return alerts;
    } catch (err: any) {
      this.logger.warn(`Error consultando alertas de Producción: ${err?.message}`);
      return [];
    }
  }

  private async fetchSalesBillingAlerts(): Promise<ErpNotificationItem[]> {
    try {
      const res = await this.erpNextClient.get('Sales Invoice', {
        filters: [
          ['docstatus', '=', 1],
          ['outstanding_amount', '>', 0],
        ],
        fields: ['name', 'customer_name', 'customer', 'outstanding_amount', 'due_date', 'modified'],
        limit_page_length: 12,
        order_by: 'due_date asc',
      });
      const invoices = Array.isArray(res?.data) ? res.data : [];
      const alerts: ErpNotificationItem[] = [];

      for (const inv of invoices.slice(0, 8)) {
        const days = diffDaysFromToday(inv.due_date);
        const isOverdue = days !== null && days < 0;
        const customer = inv.customer_name || inv.customer || 'Cliente';

        alerts.push({
          id: `fact:unpaid:${inv.name}`,
          title: isOverdue
            ? `Factura vencida por cobrar: ${inv.name}`
            : `Saldo pendiente por cobrar: ${inv.name}`,
          body: `Cliente: ${customer} · Saldo: ${formatCop(inv.outstanding_amount)}${inv.due_date ? ` · Vence: ${inv.due_date}` : ''}.`,
          severity: isOverdue ? 'critical' : 'warning',
          category: 'ventas',
          categoryLabel: 'Facturación y Cartera',
          status: 'unread',
          createdAt: safeIsoDate(inv.modified),
          reference: inv.name,
          actions: [
            {
              id: `open-inv-${inv.name}`,
              label: 'Ir a Facturación',
              route: '/dashboard/facturacion',
              type: 'redirect',
              style: isOverdue ? 'danger' : 'primary',
            },
          ],
        });
      }

      return alerts;
    } catch (err: any) {
      this.logger.warn(`Error consultando alertas de Facturación: ${err?.message}`);
      return [];
    }
  }

  private async fetchSecurityAlerts(): Promise<ErpNotificationItem[]> {
    try {
      const attempts = await this.loginAttemptsRepo.find({
        order: { updatedAt: 'DESC' },
        take: 15,
      });
      const now = new Date();
      const alerts: ErpNotificationItem[] = [];

      for (const row of attempts) {
        const isLocked = Boolean(row.lockedUntil && new Date(row.lockedUntil) > now);
        if (!isLocked && (row.failedAttempts || 0) < 3) continue;

        alerts.push({
          id: isLocked
            ? `sec:locked:${row.erpnextUserEmail}:${new Date(row.lockedUntil!).getTime()}`
            : `sec:attempts:${row.erpnextUserEmail}:${row.failedAttempts}`,
          title: isLocked
            ? `Cuenta bloqueada temporalmente: ${row.erpnextUserEmail}`
            : `Intentos fallidos de acceso (${row.failedAttempts}): ${row.erpnextUserEmail}`,
          body: isLocked
            ? `La cuenta superó el límite de intentos fallidos (${row.failedAttempts}). Revisa la seguridad de acceso.`
            : `Se detectaron ${row.failedAttempts} intentos fallidos recientes de inicio de sesión.`,
          severity: isLocked ? 'critical' : 'warning',
          category: 'seguridad',
          categoryLabel: 'Seguridad / Auditoría',
          status: 'unread',
          createdAt: safeIsoDate(row.lastAttemptAt || row.updatedAt),
          reference: row.erpnextUserEmail,
          actions: [
            {
              id: `open-sec-${row.id}`,
              label: 'Ir a Usuarios',
              route: '/dashboard/user-admin',
              type: 'redirect',
              style: isLocked ? 'danger' : 'primary',
            },
          ],
        });
      }

      return alerts;
    } catch (err: any) {
      this.logger.warn(`Error consultando alertas de Seguridad: ${err?.message}`);
      return [];
    }
  }
}
