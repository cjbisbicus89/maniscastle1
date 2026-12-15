import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable, from } from 'rxjs';
import { switchMap, tap } from 'rxjs/operators';
import { SystemAuditService } from '../services/system-audit.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { SystemAuditAction } from '../entities/system-audit-event.entity';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const IGNORED_PATH_PREFIXES = [
  '/auth/',
  '/health',
  '/api/docs',
  '/api/v1/notifications/read',
  '/inventory/validate-pin',
  '/api/v1/audit/changes',
];

const RESOURCE_SLUG_MAP: Record<
  string,
  { module: string; entityType: string; erpDoctype: string }
> = {
  supplier: { module: 'Compras', entityType: 'Proveedor', erpDoctype: 'Supplier' },
  'purchase-order': { module: 'Compras', entityType: 'Orden de Compra', erpDoctype: 'Purchase Order' },
  'purchase-receipt': { module: 'Compras', entityType: 'Recepción MP', erpDoctype: 'Purchase Receipt' },
  'quality-inspection': { module: 'Calidad', entityType: 'Inspección de Calidad', erpDoctype: 'Quality Inspection' },
  batch: { module: 'Inventario', entityType: 'Lote', erpDoctype: 'Batch' },
  bom: { module: 'Producción', entityType: 'Receta (BOM)', erpDoctype: 'BOM' },
  'work-order': { module: 'Producción', entityType: 'Orden de Fabricación', erpDoctype: 'Work Order' },
  'job-card': { module: 'Producción', entityType: 'Tarjeta de Trabajo', erpDoctype: 'Job Card' },
  workstation: { module: 'Producción', entityType: 'Estación de Trabajo', erpDoctype: 'Workstation' },
  operation: { module: 'Producción', entityType: 'Operación', erpDoctype: 'Operation' },
  'stock-entry': { module: 'Inventario', entityType: 'Movimiento de Stock', erpDoctype: 'Stock Entry' },
  'pos-invoice': { module: 'Ventas / POS', entityType: 'Venta POS', erpDoctype: 'POS Invoice' },
  'sales-invoice': { module: 'Facturación', entityType: 'Factura de Venta', erpDoctype: 'Sales Invoice' },
  'sales-order': { module: 'Ventas', entityType: 'Pedido de Venta', erpDoctype: 'Sales Order' },
  item: { module: 'Inventario', entityType: 'Producto', erpDoctype: 'Item' },
  user: { module: 'Usuarios', entityType: 'Usuario', erpDoctype: 'User' },
};

interface RouteClassification {
  module: string;
  entityType: string;
  entityId: string;
  action: SystemAuditAction;
  erpDoctype?: string;
  erpLookupId?: string;
}

function decodeActorFromJwtHeader(authHeader?: string): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const token = authHeader.slice(7).trim();
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    return payload?.user ? String(payload.user) : null;
  } catch {
    return null;
  }
}

function safeDecode(val?: string): string {
  if (!val) return '';
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

function classifyRequest(method: string, rawPath: string): RouteClassification | null {
  const path = rawPath.split('?')[0];
  if (IGNORED_PATH_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return null;
  }

  let action: SystemAuditAction =
    method === 'DELETE'
      ? 'ELIMINAR'
      : method === 'PUT' || method === 'PATCH'
        ? 'MODIFICAR'
        : 'CREAR';

  if (/\/cancel(\/|$)/i.test(path)) action = 'ANULAR';
  else if (/\/(submit|approve)(\/|$)/i.test(path)) action = 'APROBAR';
  else if (/\/reject(\/|$)/i.test(path)) action = 'RECHAZAR';

  // 1. /api/resource/:doctype/:id?
  const resMatch = path.match(/^\/api\/resource\/([^/]+)(?:\/([^/]+))?/i);
  if (resMatch) {
    const slug = resMatch[1].toLowerCase();
    const id = safeDecode(resMatch[2]);
    const meta = RESOURCE_SLUG_MAP[slug] || {
      module: 'Operaciones',
      entityType: slug,
      erpDoctype: '',
    };
    return {
      module: meta.module,
      entityType: meta.entityType,
      entityId: id || 'Nuevo',
      action,
      erpDoctype: meta.erpDoctype || undefined,
      erpLookupId: id || undefined,
    };
  }

  // 2. /api/v1/users/:id?
  const userMatch = path.match(/^\/api\/v1\/users(?:\/([^/]+))?/i);
  if (userMatch) {
    const id = safeDecode(userMatch[1]);
    return {
      module: 'Usuarios',
      entityType: 'Usuario',
      entityId: id || 'Nuevo',
      action,
      erpDoctype: id ? 'User' : undefined,
      erpLookupId: id || undefined,
    };
  }

  // 3. /api/v1/rbac/*
  if (path.startsWith('/api/v1/rbac/')) {
    const userRoleMatch = path.match(/^\/api\/v1\/rbac\/users\/([^/]+)\/roles/i);
    if (userRoleMatch) {
      return {
        module: 'Roles y RBAC',
        entityType: 'Asignación de Rol',
        entityId: safeDecode(userRoleMatch[1]),
        action: 'CAMBIO_ROL',
      };
    }
    const permMatch = path.match(/^\/api\/v1\/rbac\/roles\/([^/]+)\/permissions/i);
    if (permMatch) {
      return {
        module: 'Roles y RBAC',
        entityType: 'Matriz de Permisos',
        entityId: safeDecode(permMatch[1]),
        action: 'MODIFICAR',
      };
    }
    const roleMatch = path.match(/^\/api\/v1\/rbac\/roles(?:\/([^/]+))?/i);
    if (roleMatch) {
      return {
        module: 'Roles y RBAC',
        entityType: 'Rol',
        entityId: safeDecode(roleMatch[1]) || 'Nuevo',
        action,
      };
    }
    const menuMatch = path.match(/^\/api\/v1\/rbac\/menu-items(?:\/([^/]+))?/i);
    if (menuMatch) {
      return {
        module: 'Roles y RBAC',
        entityType: 'Opción de Menú',
        entityId: safeDecode(menuMatch[1]) || 'Nuevo',
        action,
      };
    }
  }

  // 4. /api/v1/audit/records/:id?
  const auditMatch = path.match(/^\/api\/v1\/audit\/records(?:\/([^/]+))?/i);
  if (auditMatch) {
    return {
      module: 'Auditoría',
      entityType: 'Registro Control Dual',
      entityId: safeDecode(auditMatch[1]) || 'Nuevo',
      action,
    };
  }

  // 5. /inventory/items/:code?
  const itemMatch = path.match(/^\/inventory\/items(?:\/([^/]+))?/i);
  if (itemMatch) {
    const code = safeDecode(itemMatch[1]);
    return {
      module: 'Inventario',
      entityType: path.includes('adjust-stock')
        ? 'Ajuste de Stock'
        : path.includes('enable-batch')
          ? 'Configuración de Lotes'
          : 'Producto',
      entityId: code || 'Nuevo',
      action,
      erpDoctype: code ? 'Item' : undefined,
      erpLookupId: code || undefined,
    };
  }

  // 6. /inventory/*
  if (path.startsWith('/inventory/')) {
    const seg = path.split('/').filter(Boolean);
    return {
      module: 'Inventario',
      entityType: path.includes('alistamiento') ? 'Pedido Portal B2B' : 'Movimiento de Inventario',
      entityId: safeDecode(seg[seg.length - 1]) || 'Registro',
      action,
    };
  }

  // 7. /ventas/*
  if (path.startsWith('/ventas/')) {
    const posMatch = path.match(/^\/ventas\/pos-invoices(?:\/([^/]+))?/i);
    if (posMatch) {
      return {
        module: 'Ventas / POS',
        entityType: 'Venta POS',
        entityId: safeDecode(posMatch[1]) || 'Nueva Venta',
        action,
      };
    }
    const invMatch = path.match(/^\/ventas\/sales-invoices(?:\/([^/]+))?/i);
    if (invMatch) {
      return {
        module: 'Facturación',
        entityType: 'Factura de Venta',
        entityId: safeDecode(invMatch[1]) || 'Nueva Factura',
        action,
      };
    }
  }

  return null;
}

@Injectable()
export class AuditTrailInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditTrailInterceptor.name);

  constructor(
    private readonly systemAuditService: SystemAuditService,
    private readonly erpNextClient: ErpNextClientService,
  ) {}

  private async fetchBeforeSnapshot(
    classification: RouteClassification,
  ): Promise<Record<string, any> | null> {
    if (
      !classification.erpDoctype ||
      !classification.erpLookupId ||
      classification.action === 'CREAR'
    ) {
      return null;
    }

    try {
      const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200));
      const fetchDoc = this.erpNextClient
        .get(classification.erpDoctype, classification.erpLookupId)
        .then((res) => {
          const doc = res?.data || res;
          return doc && typeof doc === 'object' ? doc : null;
        })
        .catch(() => null);

      return await Promise.race([fetchDoc, timeout]);
    } catch {
      return null;
    }
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest();
    const method = String(req?.method || 'GET').toUpperCase();
    if (!MUTATING_METHODS.has(method)) {
      return next.handle();
    }

    const rawPath = String(req?.originalUrl || req?.url || '');
    const classification = classifyRequest(method, rawPath);
    if (!classification) {
      return next.handle();
    }

    const bodySnapshot =
      req?.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? { ...req.body }
        : {};
    const actorEmail =
      req?.user?.user ||
      decodeActorFromJwtHeader(req?.headers?.authorization) ||
      'Portal / Sistema';
    const ipAddress =
      (Array.isArray(req?.headers?.['x-forwarded-for'])
        ? req.headers['x-forwarded-for'][0]
        : String(req?.headers?.['x-forwarded-for'] || '')) ||
      req?.ip ||
      null;

    return from(this.fetchBeforeSnapshot(classification)).pipe(
      switchMap((beforeSnapshot) =>
        next.handle().pipe(
          tap((responseData) => {
            setImmediate(() => {
              try {
                const respObj =
                  responseData?.data && typeof responseData.data === 'object'
                    ? responseData.data
                    : responseData && typeof responseData === 'object'
                      ? responseData
                      : {};

                const resolvedId =
                  classification.entityId &&
                  classification.entityId !== 'Nuevo' &&
                  classification.entityId !== 'Nueva Venta' &&
                  classification.entityId !== 'Nueva Factura'
                    ? classification.entityId
                    : String(
                        respObj?.code ||
                          respObj?.name ||
                          respObj?.item_code ||
                          respObj?.email ||
                          respObj?.id ||
                          bodySnapshot?.email ||
                          bodySnapshot?.item_code ||
                          bodySnapshot?.code ||
                          classification.entityId,
                      );

                // Para cambios en Audit Dual Control, desempaquetar `payload` si viene envuelto
                const afterCandidate =
                  bodySnapshot?.payload && typeof bodySnapshot.payload === 'object'
                    ? { ...bodySnapshot.payload, ...(bodySnapshot.note ? { note: bodySnapshot.note } : {}) }
                    : Object.keys(bodySnapshot).length > 0
                      ? bodySnapshot
                      : respObj;

                const changes = this.systemAuditService.computeFieldDiff(
                  beforeSnapshot,
                  afterCandidate,
                  classification.action,
                );

                const actionVerbs: Record<SystemAuditAction, string> = {
                  CREAR: 'Creó',
                  MODIFICAR: 'Modificó',
                  ELIMINAR: 'Eliminó',
                  ANULAR: 'Anuló',
                  APROBAR: 'Aprobó',
                  RECHAZAR: 'Rechazó',
                  CAMBIO_ROL: 'Actualizó roles de',
                };

                const summary = `${actionVerbs[classification.action]} ${classification.entityType} (${resolvedId})`;

                void this.systemAuditService.recordEvent({
                  actorEmail,
                  actorRole: null,
                  module: classification.module,
                  action: classification.action,
                  entityType: classification.entityType,
                  entityId: resolvedId,
                  summary,
                  httpMethod: method,
                  routePath: rawPath.split('?')[0],
                  ipAddress: ipAddress ? String(ipAddress).split(',')[0].trim() : null,
                  changes,
                });
              } catch (err: any) {
                this.logger.warn(`Error post-proceso en AuditTrailInterceptor: ${err?.message}`);
              }
            });
          }),
        ),
      ),
    );
  }
}
