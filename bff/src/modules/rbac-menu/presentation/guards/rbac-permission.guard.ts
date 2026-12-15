import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { AuthService } from '../../../auth/auth.service';
import { GetEffectiveMenuUseCase } from '../../application/use-cases/get-effective-menu.use-case';
import {
  DynamicMenuNode,
  EffectivePermission,
} from '../../domain/entities/permission.domain';

type ActionKey = keyof EffectivePermission;

const ACTION_LABELS: Record<ActionKey, string> = {
  canView: 'ver',
  canCreate: 'crear registros',
  canEdit: 'editar registros',
  canDelete: 'eliminar registros',
};

/**
 * Catálogos compartidos en solo lectura (GET) necesarios para selects y formularios
 * entre distintos módulos (ej. consultar productos o almacenes al crear una venta).
 */
const SHARED_READONLY_DOCTYPES = new Set([
  'item',
  'warehouse',
  'company',
  'supplier',
  'customer',
  'uom',
  'item-group',
  'quality-inspection-template',
]);

/**
 * Mapeo de doctypes de /api/resource/:doctype hacia códigos del árbol RBAC en PostgreSQL.
 */
const RESOURCE_DOCTYPE_TO_CODES: Record<string, string[]> = {
  'supplier': ['compras.proveedores'],
  'purchase-order': ['compras.ordenes', 'compras'],
  'purchase-receipt': ['compras.recepciones', 'compras'],
  'quality-inspection': ['compras.calidad', 'produccion.calidad', 'compras', 'produccion'],
  'batch': ['compras.lotes', 'produccion.lotes_pt', 'inventario.lotes_pt', 'compras', 'produccion', 'inventario'],
  'bom': ['produccion.recetas', 'produccion'],
  'work-order': ['produccion.ordenes', 'produccion'],
  'job-card': ['produccion.tarjetas', 'produccion'],
  'workstation': ['produccion.estaciones', 'produccion'],
  'operation': ['produccion.fabricacion', 'produccion'],
  'stock-entry': ['inventario.movimientos', 'produccion.salidas', 'inventario', 'produccion'],
  'pos-invoice': ['ventas.pos', 'ventas'],
  'sales-invoice': ['facturacion', 'ventas.listado', 'ventas'],
  'sales-order': ['ventas.listado', 'ventas'],
  'user': ['administracion.usuarios', 'administracion'],
};

/**
 * Roles con nivel de jefatura autorizados a modificar o eliminar registros maestros
 * sensibles como Proveedores (Administrador, Jefe de Compras, Supervisores).
 */
function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code === 'COMPRAS' ||
    code === 'PRODUCCION' ||
    code.includes('SUPERVISOR') ||
    code.includes('JEFE') ||
    name.includes('administrador') ||
    name.includes('jefe') ||
    name.includes('supervisor')
  );
}

@Injectable()
export class RbacPermissionGuard implements CanActivate {
  private readonly logger = new Logger(RbacPermissionGuard.name);

  constructor(
    private readonly authService: AuthService,
    private readonly getEffectiveMenu: GetEffectiveMenuUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const method = String(req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') return true;

    const rawPath: string = String(req.path || req.url || '').split('?')[0];

    // 1. Rutas públicas o de sistema que nunca se bloquean por RBAC de módulos
    if (
      (rawPath.startsWith('/auth') && !rawPath.startsWith('/auth/admin')) ||
      rawPath.startsWith('/health') ||
      rawPath.startsWith('/api/docs') ||
      rawPath.startsWith('/api/v1/rbac/my-menu') ||
      rawPath.startsWith('/inventory/modules') ||
      rawPath.startsWith('/inventory/catalog') ||
      rawPath.startsWith('/inventory/validate-pin') ||
      rawPath.startsWith('/inventory/alistamiento') ||
      rawPath === '/'
    ) {
      return true;
    }

    // 2. Resolver qué códigos de menú RBAC protegen esta ruta
    const targetCodes = this.resolveTargetMenuCodes(rawPath, method);
    if (!targetCodes || targetCodes.length === 0) {
      return true;
    }

    // 3. Extraer usuario autenticado (JWT verificado) y rol activo opcional (header X-Active-Role-Id)
    const authHeader: string | undefined = req.headers?.authorization;
    const activeRoleHeader: string | undefined =
      req.headers?.['x-active-role-id'] || req.query?.roleId;

    let userEmail: string | null = null;
    if (authHeader?.startsWith('Bearer ')) {
      const payload = this.authService.decodeToken(authHeader.slice(7));
      if (payload?.user) userEmail = payload.user;
    }

    // Seguridad estricta: nunca permitir acceso anónimo ni fallback a Administrator en rutas protegidas
    if (!userEmail) {
      this.logger.warn(
        `[AUDIT-UNAUTH] Petición sin JWT válido bloqueada en ${method} ${rawPath}`,
      );
      throw new UnauthorizedException({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Debes iniciar sesión con una credencial válida para realizar esta operación.',
      });
    }

    const action = this.mapMethodToAction(method);
    const effective = await this.getEffectiveMenu.execute(
      userEmail,
      activeRoleHeader,
    );

    // Detectar intento de escalación de privilegios vía header X-Active-Role-Id por usuario no autorizado
    if (
      activeRoleHeader &&
      !effective.switchableRoles.some((r) => r.id === activeRoleHeader)
    ) {
      this.logger.warn(
        `[AUDIT-ESCALATION] Usuario=${effective.userEmail} intentó usar roleId=${activeRoleHeader} no asignado en ${method} ${rawPath}`,
      );
      throw new ForbiddenException({
        statusCode: 403,
        error: 'RoleEscalationBlocked',
        message: 'Seguridad: no tienes autorización para operar con el rol solicitado.',
      });
    }

    const permMap = new Map<string, EffectivePermission>();
    this.flattenPermissions(effective.menu, permMap);

    const allowed = targetCodes.some((code) => {
      const perm = permMap.get(code);
      return Boolean(perm && perm[action]);
    });

    const isRbacAdminEndpoint =
      (rawPath.startsWith('/api/v1/rbac/') && !rawPath.startsWith('/api/v1/rbac/my-menu')) ||
      rawPath.startsWith('/inventory/debug/') ||
      rawPath.startsWith('/inventory/validate-pin-no-sid');

    if (isRbacAdminEndpoint && !effective.isAdmin) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      this.logger.warn(
        `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} intentó acceder a administración RBAC ${method} ${rawPath}`,
      );
      throw new ForbiddenException({
        statusCode: 403,
        error: 'AdminRoleRequired',
        activeRole: roleName,
        message: `Seguridad: solo un Administrador autorizado puede gestionar roles, permisos o el árbol de menú (rol actual: ${roleName}).`,
      });
    }

    const isSupplierMutation =
      /^\/api\/resource\/supplier(\/|$)/i.test(rawPath) &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

    const isPurchaseOrderCancel =
      /^\/api\/resource\/purchase-order\/[^/]+\/cancel$/i.test(rawPath) &&
      method === 'PUT';

    const isPurchaseReceiptCancel =
      /^\/api\/resource\/purchase-receipt\/[^/]+\/cancel$/i.test(rawPath) &&
      method === 'PUT';

    const isQualityInspectionCancel =
      /^\/api\/resource\/quality-inspection\/[^/]+\/cancel$/i.test(rawPath) &&
      method === 'PUT';

    const isBatchDeleteOrCancel =
      (/^\/api\/resource\/batch\/[^/]+$/i.test(rawPath) && method === 'DELETE') ||
      (/^\/api\/resource\/batch\/[^/]+\/cancel$/i.test(rawPath) && method === 'PUT');

    const isProductionCancelOrMasterDelete =
      (/^\/api\/resource\/(bom|work-order|job-card|stock-entry)\/[^/]+\/cancel$/i.test(rawPath) &&
        method === 'PUT') ||
      (/^\/api\/resource\/(bom|work-order|job-card|workstation)\/[^/]+$/i.test(rawPath) &&
        method === 'DELETE') ||
      (/^\/inventory\/stock-entries\/[^/]+$/i.test(rawPath) && method === 'DELETE');

    const isSalesCancelOrDelete =
      (/^\/api\/resource\/(pos-invoice|sales-invoice|payment-entry)\/[^/]+\/cancel$/i.test(rawPath) &&
        method === 'PUT') ||
      (/^\/api\/resource\/(pos-invoice|sales-invoice|payment-entry)\/[^/]+$/i.test(rawPath) &&
        method === 'DELETE') ||
      (/^\/ventas\/pos-invoices\/[^/]+\/cancel$/i.test(rawPath) && method === 'PUT') ||
      (/^\/ventas\/pos-invoices\/[^/]+$/i.test(rawPath) && method === 'DELETE');

    if (isSupplierMutation && !isLeadershipRole(effective.activeRole)) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      this.logger.warn(
        `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} intentó ${method} ${rawPath} sin perfil de jefatura`,
      );
      throw new ForbiddenException({
        statusCode: 403,
        error: 'LeadershipRoleRequired',
        activeRole: roleName,
        message: `Seguridad: solo Administrador, Jefe de Compras o Supervisor pueden modificar o eliminar proveedores (rol actual: ${roleName}).`,
      });
    }

    if (isPurchaseOrderCancel) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      const canCancelOrder = ['compras.ordenes', 'compras'].some((code) => {
        const perm = permMap.get(code);
        return Boolean(perm && (perm.canDelete || perm.canEdit));
      });
      if (!isLeadershipRole(effective.activeRole) || !canCancelOrder) {
        this.logger.warn(
          `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} intentó ANULAR compra ${rawPath} sin autorización`,
        );
        throw new ForbiddenException({
          statusCode: 403,
          error: 'CancelPurchaseForbidden',
          activeRole: roleName,
          message: `Seguridad: solo Administrador, Jefe de Compras o Supervisor con permiso pueden anular órdenes de compra (rol actual: ${roleName}).`,
        });
      }
      this.logger.log(
        `[AUDIT-ALLOW] Usuario=${effective.userEmail} Rol=${roleName} autorizado para ANULAR ${rawPath}`,
      );
      return true;
    }

    if (isPurchaseReceiptCancel) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      const canCancelReceipt = ['compras.recepciones', 'compras'].some((code) => {
        const perm = permMap.get(code);
        return Boolean(perm && (perm.canDelete || perm.canEdit));
      });
      if (!isLeadershipRole(effective.activeRole) || !canCancelReceipt) {
        this.logger.warn(
          `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} intentó ANULAR recepción ${rawPath} sin autorización`,
        );
        throw new ForbiddenException({
          statusCode: 403,
          error: 'CancelReceiptForbidden',
          activeRole: roleName,
          message: `Seguridad: solo Administrador, Jefe de Compras o Supervisor con permiso pueden anular recepciones de mercancía (rol actual: ${roleName}).`,
        });
      }
      this.logger.log(
        `[AUDIT-ALLOW] Usuario=${effective.userEmail} Rol=${roleName} autorizado para ANULAR recepción ${rawPath}`,
      );
      return true;
    }

    if (isQualityInspectionCancel) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      const canCancelQi = ['compras.calidad', 'produccion.calidad', 'compras', 'produccion'].some((code) => {
        const perm = permMap.get(code);
        return Boolean(perm && (perm.canDelete || perm.canEdit));
      });
      if (!isLeadershipRole(effective.activeRole) || !canCancelQi) {
        this.logger.warn(
          `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} intentó ANULAR inspección de calidad ${rawPath} sin autorización de jefatura`,
        );
        throw new ForbiddenException({
          statusCode: 403,
          error: 'CancelQualityInspectionForbidden',
          activeRole: roleName,
          message: `Seguridad: solo Administrador, Jefe de Compras o Supervisor con permiso pueden anular inspecciones de calidad (rol actual: ${roleName}).`,
        });
      }
      this.logger.log(
        `[AUDIT-ALLOW] Usuario=${effective.userEmail} Rol=${roleName} autorizado para ANULAR inspección de calidad ${rawPath}`,
      );
      return true;
    }

    if (isBatchDeleteOrCancel) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      const canDeleteBatch = ['compras.lotes', 'produccion.lotes_pt', 'inventario.lotes_pt', 'compras', 'produccion', 'inventario'].some((code) => {
        const perm = permMap.get(code);
        return Boolean(perm && perm.canDelete);
      });
      if (!isLeadershipRole(effective.activeRole) || !canDeleteBatch) {
        this.logger.warn(
          `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} intentó ELIMINAR/ANULAR lote ${rawPath} sin autorización de jefatura`,
        );
        throw new ForbiddenException({
          statusCode: 403,
          error: 'DeleteBatchForbidden',
          activeRole: roleName,
          message: `Seguridad: solo Administrador, Jefe de Compras o Supervisor con permiso pueden eliminar lotes de trazabilidad (rol actual: ${roleName}).`,
        });
      }
      this.logger.log(
        `[AUDIT-ALLOW] Usuario=${effective.userEmail} Rol=${roleName} autorizado para ${method} lote ${rawPath}`,
      );
      return true;
    }

    if (isProductionCancelOrMasterDelete) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      const canMutateProd = [
        'produccion',
        'produccion.recetas',
        'produccion.ordenes',
        'produccion.estaciones',
        'produccion.tarjetas',
        'produccion.salidas',
        'produccion.fabricacion',
        'inventario.movimientos',
        'inventario',
      ].some((code) => {
        const perm = permMap.get(code);
        return Boolean(perm && (method === 'DELETE' ? perm.canDelete : perm.canDelete || perm.canEdit));
      });
      if (!isLeadershipRole(effective.activeRole) || !canMutateProd) {
        this.logger.warn(
          `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} intentó ${method} ${rawPath} sin autorización de jefatura de producción`,
        );
        throw new ForbiddenException({
          statusCode: 403,
          error: 'ProductionLeadershipRequired',
          activeRole: roleName,
          message: `Seguridad: solo Administrador o Supervisor de Producción con permiso pueden anular o eliminar registros de producción (rol actual: ${roleName}).`,
        });
      }
      this.logger.log(
        `[AUDIT-ALLOW] Usuario=${effective.userEmail} Rol=${roleName} autorizado para ${method} producción ${rawPath}`,
      );
      return true;
    }

    if (isSalesCancelOrDelete) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      const canMutateSales = ['ventas', 'ventas.pos', 'ventas.listado', 'facturacion'].some((code) => {
        const perm = permMap.get(code);
        return Boolean(perm && (method === 'DELETE' ? perm.canDelete : perm.canDelete || perm.canEdit));
      });
      if (!isLeadershipRole(effective.activeRole) || !canMutateSales) {
        this.logger.warn(
          `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} intentó ${method} ${rawPath} sin autorización de jefatura comercial`,
        );
        throw new ForbiddenException({
          statusCode: 403,
          error: 'SalesLeadershipRequired',
          activeRole: roleName,
          message: `Seguridad: solo Administrador o Supervisor autorizado pueden anular o eliminar facturas de venta / POS (rol actual: ${roleName}).`,
        });
      }
      this.logger.log(
        `[AUDIT-ALLOW] Usuario=${effective.userEmail} Rol=${roleName} autorizado para ${method} ventas ${rawPath}`,
      );
      return true;
    }

    if (!allowed) {
      const roleName = effective.activeRole?.name || 'Sin rol';
      this.logger.warn(
        `[AUDIT-BLOCK] Usuario=${effective.userEmail} Rol=${roleName} denegado ${method} ${rawPath} (${action})`,
      );
      throw new ForbiddenException({
        statusCode: 403,
        error: 'ForbiddenByRbac',
        requiredAction: action,
        requiredModules: targetCodes,
        activeRole: roleName,
        message: `Acceso denegado: tu rol actual (${roleName}) no tiene permiso para ${ACTION_LABELS[action]} en este módulo.`,
      });
    }

    if (isSupplierMutation) {
      this.logger.log(
        `[AUDIT-ALLOW] Usuario=${effective.userEmail} Rol=${effective.activeRole?.name} ejecutó ${method} ${rawPath}`,
      );
    }

    return true;
  }

  private mapMethodToAction(method: string): ActionKey {
    switch (method) {
      case 'POST':
        return 'canCreate';
      case 'PUT':
      case 'PATCH':
        return 'canEdit';
      case 'DELETE':
        return 'canDelete';
      default:
        return 'canView';
    }
  }

  private resolveTargetMenuCodes(path: string, method: string): string[] | null {
    // Administración RBAC (solo escritura/gestión requiere permiso de administración)
    if (path.startsWith('/api/v1/rbac/')) {
      return ['administracion.menu', 'administracion'];
    }

    // Auditoría y Control Dual (separado de usuarios para cumplir mínimo privilegio)
    if (path.startsWith('/api/v1/audit')) {
      return ['administracion.auditoria', 'administracion.control_dual', 'administracion'];
    }

    // Recuperación asistida de claves por Administrador
    if (path.startsWith('/auth/admin')) {
      return ['administracion.usuarios', 'administracion'];
    }

    // Administración de usuarios, roles y permisos
    if (
      path.startsWith('/api/v1/users') ||
      path.startsWith('/api/v1/roles') ||
      path.startsWith('/api/v1/permissions')
    ) {
      return [
        'administracion.usuarios',
        'administracion.permisos',
        'administracion',
      ];
    }

    // Módulos dedicados del ERP
    if (path.startsWith('/purchases')) return ['compras', 'compras.ordenes', 'compras.recepciones'];
    if (path.startsWith('/production')) return ['produccion', 'produccion.ordenes', 'produccion.recetas'];
    if (path.startsWith('/inventory/qr')) {
      return [
        'inventario',
        'inventario.stock',
        'inventario.movimientos',
        'inventario.lotes_pt',
        'compras.recepciones',
        'compras.lotes',
        'compras',
        'produccion',
      ];
    }
    if (path.startsWith('/inventory/items')) {
      return ['inventario.productos', 'inventario', 'inventario.stock', 'compras', 'produccion'];
    }
    if (path.startsWith('/inventory')) return ['inventario', 'inventario.stock', 'inventario.movimientos', 'inventario.productos'];
    if (path.startsWith('/ventas')) return ['ventas', 'ventas.pos', 'ventas.listado', 'facturacion'];

    // Controller genérico /api/resource/:doctype
    const resourceMatch = path.match(/^\/api\/resource\/([^/]+)/i);
    if (resourceMatch) {
      const doctype = resourceMatch[1].toLowerCase();
      if (method === 'GET' && SHARED_READONLY_DOCTYPES.has(doctype)) {
        return null;
      }
      return RESOURCE_DOCTYPE_TO_CODES[doctype] || null;
    }

    return null;
  }

  private flattenPermissions(
    nodes: DynamicMenuNode[],
    acc: Map<string, EffectivePermission>,
  ): void {
    for (const node of nodes) {
      acc.set(node.code, node.permissions);
      if (node.items?.length) {
        this.flattenPermissions(node.items, acc);
      }
    }
  }
}
