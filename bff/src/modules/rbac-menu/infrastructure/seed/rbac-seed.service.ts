import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RbacRoleEntity } from '../persistence/entities/rbac-role.entity';
import { RbacMenuItemEntity } from '../persistence/entities/rbac-menu-item.entity';
import { RbacRoleMenuPermissionEntity } from '../persistence/entities/rbac-role-menu-permission.entity';
import { RbacUserRoleEntity } from '../persistence/entities/rbac-user-role.entity';

interface SeedMenuNode {
  code: string;
  title: string;
  url: string;
  icon: string;
  shortcut?: string;
  children?: SeedMenuNode[];
}

const INITIAL_ROLES = [
  { code: 'ADMIN', name: 'Administrador', description: 'Acceso total a todos los módulos, menú dinámico, usuarios y configuración del ERP.', isSystem: true },
  { code: 'COMPRAS', name: 'Jefe de Compras', description: 'Gestión de órdenes de compra, recepciones, calidad MP y lotes de materia prima.', isSystem: false },
  { code: 'PRODUCCION', name: 'Supervisor de Producción', description: 'Gestión de recetas (BOM), órdenes de fabricación, salidas, estaciones y lotes PT.', isSystem: false },
  { code: 'INVENTARIO', name: 'Alistamiento e Inventario', description: 'Control de stock en tiempo real, historial, movimientos (Proceso 3) y lotes PT.', isSystem: false },
  { code: 'VENTAS', name: 'Vendedor / POS', description: 'Operación de punto de venta (POS), listado de ventas y facturación.', isSystem: false },
  { code: 'CALIDAD', name: 'Control de Calidad', description: 'Inspecciones de calidad de materia prima, producto terminado y trazabilidad de lotes.', isSystem: false },
  { code: 'AUDITOR', name: 'Auditor / Control Dual', description: 'Registro, revisión y validación de Control Dual (4 Ojos) en Auditoría y consulta de reportes.', isSystem: false },
  { code: 'CONSULTA', name: 'Solo Lectura / Auditor', description: 'Visualización de dashboard, stock y reportes sin permisos de modificación.', isSystem: false },
];

const INITIAL_MENU_TREE: SeedMenuNode[] = [
  { code: 'dashboard', title: 'Dashboard', url: '/dashboard/overview', icon: 'dashboard', shortcut: 'd,d' },
  {
    code: 'compras',
    title: 'Compras',
    url: '/dashboard/compras',
    icon: 'shoppingCart',
    shortcut: 'c,o',
    children: [
      { code: 'compras.proveedores', title: 'Proveedores', url: '/dashboard/compras/proveedores', icon: 'users', shortcut: 'p,v' },
      { code: 'compras.ordenes', title: 'Órdenes de Compra', url: '/dashboard/compras/ordenes/listado', icon: 'page', shortcut: 'o,c' },
      { code: 'compras.ordenes.nueva', title: 'Nueva Orden de Compra', url: '/dashboard/compras/ordenes/nueva', icon: 'add', shortcut: 'n,o' },
      { code: 'compras.recepciones', title: 'Recepciones', url: '/dashboard/compras/recepciones/listado', icon: 'post', shortcut: 'r,c' },
      { code: 'compras.calidad', title: 'Control de Calidad MP', url: '/dashboard/compras/calidad/listado', icon: 'shield', shortcut: 'c,q' },
      { code: 'compras.lotes', title: 'Lotes MP', url: '/dashboard/compras/lotes/listado', icon: 'key', shortcut: 'l,t' },
      { code: 'compras.reportes', title: 'Reportes de Compras', url: '/dashboard/compras/reportes', icon: 'chartBar', shortcut: 'r,p' },
    ],
  },
  {
    code: 'produccion',
    title: 'Producción',
    url: '/dashboard/produccion',
    icon: 'factory',
    shortcut: 'p,r',
    children: [
      { code: 'produccion.recetas', title: 'Recetas (BOM)', url: '/dashboard/produccion/recetas/listado', icon: 'page', shortcut: 'r,b' },
      { code: 'produccion.ordenes', title: 'Órdenes de Fabricación', url: '/dashboard/produccion/ordenes/listado', icon: 'product', shortcut: 'o,f' },
      { code: 'produccion.salidas', title: 'Salidas de Material', url: '/dashboard/produccion/salidas/listado', icon: 'package', shortcut: 's,m' },
      { code: 'produccion.calidad', title: 'Control de Calidad PT', url: '/dashboard/produccion/calidad/listado', icon: 'shield', shortcut: 'c,p' },
      { code: 'produccion.estaciones', title: 'Estaciones de Trabajo', url: '/dashboard/produccion/estaciones/listado', icon: 'workspace', shortcut: 'e,t' },
      { code: 'produccion.tarjetas', title: 'Tarjetas de Trabajo', url: '/dashboard/produccion/tarjetas/listado', icon: 'kanban', shortcut: 't,t' },
      { code: 'produccion.fabricacion', title: 'Fabricación', url: '/dashboard/produccion/fabricacion/listado', icon: 'factory', shortcut: 'f,b' },
      { code: 'produccion.lotes_pt', title: 'Lotes Producto Terminado', url: '/dashboard/produccion/lotes-pt/listado', icon: 'key', shortcut: 'l,p' },
    ],
  },
  {
    code: 'inventario',
    title: 'Inventario',
    url: '/dashboard/inventario',
    icon: 'package',
    shortcut: 'i,n',
    children: [
      { code: 'inventario.stock', title: 'Stock Actual (Tiempo Real)', url: '/dashboard/inventario/stock', icon: 'dashboard', shortcut: 's,a' },
      { code: 'inventario.productos', title: 'Catálogo de Productos', url: '/dashboard/inventario/productos', icon: 'product', shortcut: 'i,p' },
      { code: 'inventario.historial', title: 'Historial de Movimientos', url: '/dashboard/inventario/historial', icon: 'chartBar', shortcut: 'h,m' },
      { code: 'inventario.movimientos', title: 'Movimientos (Stock Entry)', url: '/dashboard/inventario/movimientos/listado', icon: 'package', shortcut: 'm,o' },
      { code: 'inventario.lotes_pt', title: 'Lotes PT', url: '/dashboard/inventario/lotes-pt/listado', icon: 'key', shortcut: 'i,l' },
      { code: 'inventario.pedidos', title: 'Portal de Pedidos', url: '/pedidos', icon: 'shoppingCart', shortcut: 'p,e' },
    ],
  },
  {
    code: 'ventas',
    title: 'Ventas',
    url: '/dashboard/ventas',
    icon: 'cashRegister',
    shortcut: 'v,e',
    children: [
      { code: 'ventas.pos', title: 'Punto de Venta (POS)', url: '/dashboard/ventas/pos', icon: 'cashRegister', shortcut: 'p,o' },
      { code: 'ventas.listado', title: 'Listado de Ventas', url: '/dashboard/ventas/listado', icon: 'post', shortcut: 'l,v' },
    ],
  },
  { code: 'facturacion', title: 'Facturación', url: '/dashboard/facturacion', icon: 'invoice', shortcut: 'f,a' },
  { code: 'reportes', title: 'Reportes', url: '/dashboard/reportes', icon: 'chartBar', shortcut: 'r,e' },
  {
    code: 'administracion',
    title: 'Administración',
    url: '#',
    icon: 'settings',
    children: [
      { code: 'administracion.usuarios', title: 'Usuarios', url: '/dashboard/user-admin', icon: 'users', shortcut: 'u,u' },
      { code: 'administracion.auditoria', title: 'Auditoría', url: '/dashboard/user-admin?tab=audit', icon: 'shield', shortcut: 'a,a' },
      { code: 'administracion.menu', title: 'Roles y Menú (RBAC)', url: '/dashboard/menu-management', icon: 'settings', shortcut: 'm,m' },
    ],
  },
  {
    code: 'cuenta',
    title: 'Cuenta',
    url: '#',
    icon: 'account',
    children: [
      { code: 'cuenta.perfil', title: 'Perfil', url: '/dashboard/profile', icon: 'profile', shortcut: 'p,f' },
      { code: 'cuenta.notificaciones', title: 'Notificaciones', url: '/dashboard/notifications', icon: 'notification', shortcut: 'n,n' },
    ],
  },
];

@Injectable()
export class RbacSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(RbacSeedService.name);

  constructor(
    @InjectRepository(RbacRoleEntity)
    private readonly roleRepo: Repository<RbacRoleEntity>,
    @InjectRepository(RbacMenuItemEntity)
    private readonly menuRepo: Repository<RbacMenuItemEntity>,
    @InjectRepository(RbacRoleMenuPermissionEntity)
    private readonly permRepo: Repository<RbacRoleMenuPermissionEntity>,
    @InjectRepository(RbacUserRoleEntity)
    private readonly userRoleRepo: Repository<RbacUserRoleEntity>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.seedIfEmpty();
    } catch (error) {
      this.logger.error(`Error ejecutando seed RBAC: ${(error as Error).message}`);
    }
  }

  private async seedIfEmpty(): Promise<void> {
    const [roleCount, menuCount] = await Promise.all([
      this.roleRepo.count(),
      this.menuRepo.count(),
    ]);
    if (roleCount > 0 && menuCount > 0) {
      await this.ensureComprasModulesSynced();
      await this.ensureProfessionalMenuSynced();
      await this.ensureFinalBlocksAndPermissionsSynced();
      this.logger.log(`RBAC PostgreSQL listo (${roleCount} roles, ${await this.menuRepo.count()} ítems de menú).`);
      return;
    }

    const roleMap = await this.seedRoles();
    const menuMap = await this.seedMenuTree(INITIAL_MENU_TREE, null);
    await this.seedDefaultPermissions(roleMap, Array.from(menuMap.values()));
    await this.ensureFinalBlocksAndPermissionsSynced();
    await this.seedAdminUser(roleMap.get('ADMIN'));
    this.logger.log(`Seed RBAC Clean Architecture completado (${roleMap.size} roles, ${await this.menuRepo.count()} ítems).`);
  }

  /**
   * Sincroniza de forma idempotente los módulos profesionales de Compras
   * (Resumen, Proveedores, Reportes y seguimiento MP en Inventario) en BD existentes.
   */
  private async ensureComprasModulesSynced(): Promise<void> {
    const comprasRoot = await this.menuRepo.findOne({ where: { code: 'compras' } });
    if (!comprasRoot) return;

    const newNodes = [
      { code: 'compras.proveedores', title: 'Proveedores', url: '/dashboard/compras/proveedores', icon: 'users', sortOrder: 8, shortcut: 'p,v' },
      { code: 'compras.reportes', title: 'Reportes de Compras', url: '/dashboard/compras/reportes', icon: 'media', sortOrder: 60, shortcut: 'r,p' },
    ];

    const ensuredItems: RbacMenuItemEntity[] = [];
    for (const node of newNodes) {
      let item = await this.menuRepo.findOne({ where: { code: node.code } });
      if (!item) {
        item = await this.menuRepo.save(
          this.menuRepo.create({
            ...node,
            parentId: comprasRoot.id,
            isActive: true,
          }),
        );
      }
      ensuredItems.push(item);
    }

    const [adminRole, comprasRole, produccionRole, invHistorial, invMovimientos] = await Promise.all([
      this.roleRepo.findOne({ where: { code: 'ADMIN' } }),
      this.roleRepo.findOne({ where: { code: 'COMPRAS' } }),
      this.roleRepo.findOne({ where: { code: 'PRODUCCION' } }),
      this.menuRepo.findOne({ where: { code: 'inventario.historial' } }),
      this.menuRepo.findOne({ where: { code: 'inventario.movimientos' } }),
    ]);

    const upsertGrant = async (
      role: RbacRoleEntity | null,
      item: RbacMenuItemEntity | null,
      flags: [boolean, boolean, boolean, boolean],
      forceUpdate = false,
    ) => {
      if (!role || !item) return;
      const exists = await this.permRepo.findOne({ where: { roleId: role.id, menuItemId: item.id } });
      if (!exists) {
        await this.permRepo.save(
          this.permRepo.create({
            roleId: role.id,
            menuItemId: item.id,
            canView: flags[0],
            canCreate: flags[1],
            canEdit: flags[2],
            canDelete: flags[3],
          }),
        );
      } else if (forceUpdate) {
        exists.canView = flags[0];
        exists.canCreate = flags[1];
        exists.canEdit = flags[2];
        exists.canDelete = flags[3];
        await this.permRepo.save(exists);
      }
    };

    for (const item of ensuredItems) {
      await upsertGrant(adminRole, item, [true, true, true, true]);
      if (item.code === 'compras.proveedores') {
        // Solo jefaturas (Administrador, Jefe de Compras y Supervisor de Producción) pueden crear/editar/eliminar proveedores
        await upsertGrant(comprasRole, item, [true, true, true, true], true);
        await upsertGrant(produccionRole, comprasRoot, [true, false, false, false]);
        await upsertGrant(produccionRole, item, [true, true, true, true]);
      } else {
        await upsertGrant(comprasRole, item, [true, false, false, false]);
      }
    }

    // Conectar seguimiento de inventario MP (solo lectura) para Jefe de Compras
    await upsertGrant(comprasRole, invHistorial, [true, false, false, false]);
    await upsertGrant(comprasRole, invMovimientos, [true, false, false, false]);
  }

  /**
   * Corrige de forma idempotente íconos heredados, rutas rotas (Reportes → /dashboard/reportes),
   * títulos ambiguos en Administración y atajos duplicados en BD existentes.
   */
  private async ensureProfessionalMenuSynced(): Promise<void> {
    const corrections: Array<{
      code: string;
      fromIcon?: string;
      toIcon?: string;
      fromUrl?: string;
      toUrl?: string;
      fromTitle?: string;
      toTitle?: string;
      toShortcut?: string;
    }> = [
      { code: 'compras', fromIcon: 'product', toIcon: 'shoppingCart' },
      { code: 'compras.reportes', fromIcon: 'media', toIcon: 'chartBar' },
      { code: 'produccion', fromIcon: 'kanban', toIcon: 'factory' },
      { code: 'produccion.salidas', fromIcon: 'chat', toIcon: 'package' },
      { code: 'produccion.fabricacion', fromIcon: 'spinner', toIcon: 'factory' },
      { code: 'inventario', fromIcon: 'post', toIcon: 'package' },
      { code: 'inventario.historial', fromIcon: 'media', toIcon: 'chartBar' },
      { code: 'inventario.movimientos', fromIcon: 'spinner', toIcon: 'package' },
      { code: 'inventario.lotes_pt', fromIcon: 'billing', toIcon: 'key', toShortcut: 'i,l' },
      { code: 'inventario.pedidos', fromIcon: 'add', toIcon: 'shoppingCart' },
      { code: 'ventas', fromIcon: 'chat', toIcon: 'cashRegister' },
      { code: 'ventas.pos', fromIcon: 'add', toIcon: 'cashRegister' },
      { code: 'facturacion', fromIcon: 'billing', toIcon: 'invoice' },
      {
        code: 'reportes',
        fromIcon: 'teams',
        toIcon: 'chartBar',
        fromUrl: '/dashboard/workspaces/team',
        toUrl: '/dashboard/reportes',
        toShortcut: 'r,e',
      },
      {
        code: 'administracion.menu',
        fromTitle: 'Gestión de Menú y Roles',
        toTitle: 'Roles y Menú (RBAC)',
      },
      { code: 'cuenta.perfil', toShortcut: 'p,f' },
    ];

    // Ocultar/retirar "Permisos ERPNext" del menú visible (los permisos de ERPNext se mantienen internos)
    const erpPermMenuItem = await this.menuRepo.findOne({
      where: { code: 'administracion.permisos' },
    });
    if (erpPermMenuItem) {
      erpPermMenuItem.isActive = false;
      await this.menuRepo.save(erpPermMenuItem);
      await this.menuRepo.softDelete(erpPermMenuItem.id);
    }

    // Sincronizar de forma idempotente "Catálogo de Productos" bajo Inventario en BD existentes
    const inventarioRoot = await this.menuRepo.findOne({ where: { code: 'inventario' } });
    if (inventarioRoot) {
      let productosNode = await this.menuRepo.findOne({ where: { code: 'inventario.productos' } });
      if (!productosNode) {
        productosNode = await this.menuRepo.save(
          this.menuRepo.create({
            code: 'inventario.productos',
            parentId: inventarioRoot.id,
            title: 'Catálogo de Productos',
            url: '/dashboard/inventario/productos',
            icon: 'product',
            sortOrder: 15,
            isActive: true,
            shortcut: 'i,p',
          }),
        );
      }

      const roleGrants: Array<{ code: string; flags: [boolean, boolean, boolean, boolean] }> = [
        { code: 'ADMIN', flags: [true, true, true, true] },
        { code: 'INVENTARIO', flags: [true, true, true, false] },
        { code: 'COMPRAS', flags: [true, true, true, false] },
        { code: 'PRODUCCION', flags: [true, true, true, false] },
        { code: 'VENTAS', flags: [true, false, false, false] },
        { code: 'CALIDAD', flags: [true, false, false, false] },
        { code: 'CONSULTA', flags: [true, false, false, false] },
      ];

      for (const rg of roleGrants) {
        const role = await this.roleRepo.findOne({ where: { code: rg.code } });
        if (!role) continue;
        const exists = await this.permRepo.findOne({
          where: { roleId: role.id, menuItemId: productosNode.id },
        });
        if (!exists) {
          await this.permRepo.save(
            this.permRepo.create({
              roleId: role.id,
              menuItemId: productosNode.id,
              canView: rg.flags[0],
              canCreate: rg.flags[1],
              canEdit: rg.flags[2],
              canDelete: rg.flags[3],
            }),
          );
        }
      }
    }

    // Retirar "Control Dual" del menú lateral (permanece integrado dentro de Auditoría)
    const dualControlMenuItem = await this.menuRepo.findOne({
      where: { code: 'administracion.control_dual' },
    });
    if (dualControlMenuItem) {
      dualControlMenuItem.isActive = false;
      await this.menuRepo.save(dualControlMenuItem);
      await this.menuRepo.softDelete(dualControlMenuItem.id);
    }

    // Retirar "Resumen de Compras" del menú lateral
    const comprasResumenMenuItem = await this.menuRepo.findOne({
      where: { code: 'compras.resumen' },
    });
    if (comprasResumenMenuItem) {
      comprasResumenMenuItem.isActive = false;
      await this.menuRepo.save(comprasResumenMenuItem);
      await this.menuRepo.softDelete(comprasResumenMenuItem.id);
    }

    // Sincronizar de forma idempotente el rol "Auditor / Control Dual" para facilitar validación de 4 Ojos
    let auditorRole = await this.roleRepo.findOne({ where: { code: 'AUDITOR' } });
    if (!auditorRole) {
      auditorRole = await this.roleRepo.save(
        this.roleRepo.create({
          code: 'AUDITOR',
          name: 'Auditor / Control Dual',
          description:
            'Registro, revisión y validación de Control Dual (4 Ojos) en Auditoría y consulta de reportes.',
          isActive: true,
          isSystem: false,
        }),
      );
    }
    if (auditorRole) {
      const auditorGrants: Array<{ code: string; flags: [boolean, boolean, boolean, boolean] }> = [
        { code: 'dashboard', flags: [true, false, false, false] },
        { code: 'reportes', flags: [true, false, false, false] },
        { code: 'administracion', flags: [true, false, false, false] },
        { code: 'administracion.auditoria', flags: [true, true, true, true] },
        { code: 'cuenta', flags: [true, false, false, false] },
        { code: 'cuenta.perfil', flags: [true, false, false, false] },
        { code: 'cuenta.notificaciones', flags: [true, false, false, false] },
      ];
      for (const ag of auditorGrants) {
        const menuNode = await this.menuRepo.findOne({ where: { code: ag.code } });
        if (!menuNode) continue;
        const exists = await this.permRepo.findOne({
          where: { roleId: auditorRole.id, menuItemId: menuNode.id },
        });
        if (!exists) {
          await this.permRepo.save(
            this.permRepo.create({
              roleId: auditorRole.id,
              menuItemId: menuNode.id,
              canView: ag.flags[0],
              canCreate: ag.flags[1],
              canEdit: ag.flags[2],
              canDelete: ag.flags[3],
            }),
          );
        }
      }
    }

    for (const c of corrections) {
      const item = await this.menuRepo.findOne({ where: { code: c.code } });
      if (!item) continue;
      let changed = false;
      if (c.toIcon && (!c.fromIcon || item.icon === c.fromIcon)) {
        if (item.icon !== c.toIcon) {
          item.icon = c.toIcon;
          changed = true;
        }
      }
      if (c.toUrl && (!c.fromUrl || item.url === c.fromUrl)) {
        if (item.url !== c.toUrl) {
          item.url = c.toUrl;
          changed = true;
        }
      }
      if (c.toTitle && (!c.fromTitle || item.title === c.fromTitle)) {
        if (item.title !== c.toTitle) {
          item.title = c.toTitle;
          changed = true;
        }
      }
      if (c.toShortcut && item.shortcut !== c.toShortcut) {
        item.shortcut = c.toShortcut;
        changed = true;
      }
      if (changed) {
        await this.menuRepo.save(item);
      }
    }
  }

  /**
   * Garantiza de forma idempotente que los bloques finales (Maestros y Catálogos,
   * Datos de la Empresa, Gestor de Correos, Lotes Comerciales), sus permisos RBAC
   * para los 8 roles y la desactivación temporal de Facturación / duplicados en Compras
   * se mantengan siempre en cualquier instalación o reinicio.
   */
  private async ensureFinalBlocksAndPermissionsSynced(): Promise<void> {
    const upsertMenu = async (spec: {
      code: string;
      title: string;
      url: string;
      icon: string;
      parentId: string | null;
      sortOrder: number;
      shortcut?: string;
    }): Promise<RbacMenuItemEntity> => {
      let item = await this.menuRepo.findOne({ where: { code: spec.code } });
      if (!item) {
        item = await this.menuRepo.save(
          this.menuRepo.create({
            code: spec.code,
            title: spec.title,
            url: spec.url,
            icon: spec.icon,
            parentId: spec.parentId,
            sortOrder: spec.sortOrder,
            shortcut: spec.shortcut || null,
            isActive: true,
          }),
        );
      } else if (item.parentId !== spec.parentId) {
        item.parentId = spec.parentId;
        item.sortOrder = spec.sortOrder;
        await this.menuRepo.save(item);
      }
      return item;
    };

    const grantIfMissing = async (
      roleCode: string,
      menuCode: string,
      flags: [boolean, boolean, boolean, boolean],
    ) => {
      const [role, menu] = await Promise.all([
        this.roleRepo.findOne({ where: { code: roleCode } }),
        this.menuRepo.findOne({ where: { code: menuCode } }),
      ]);
      if (!role || !menu) return;
      const exists = await this.permRepo.findOne({
        where: { roleId: role.id, menuItemId: menu.id },
      });
      if (!exists) {
        await this.permRepo.save(
          this.permRepo.create({
            roleId: role.id,
            menuItemId: menu.id,
            canView: flags[0],
            canCreate: flags[1],
            canEdit: flags[2],
            canDelete: flags[3],
          }),
        );
      }
    };

    // 1. Módulo padre Maestros y Catálogos + sus 7 CRUDs
    const maestrosRoot = await upsertMenu({
      code: 'maestros',
      title: 'Maestros y Catálogos',
      url: '/dashboard/maestros',
      icon: 'command',
      parentId: null,
      sortOrder: 65,
      shortcut: 'm,c',
    });

    await upsertMenu({
      code: 'inventario.productos',
      title: 'Catálogo de Productos',
      url: '/dashboard/inventario/productos',
      icon: 'product',
      parentId: maestrosRoot.id,
      sortOrder: 10,
      shortcut: 'i,p',
    });

    const maestrosChildren = [
      { code: 'maestros.clientes', title: 'Clientes', url: '/dashboard/maestros/clientes', icon: 'users', sortOrder: 20, shortcut: 'm,l' },
      { code: 'maestros.proveedores', title: 'Proveedores', url: '/dashboard/compras/proveedores', icon: 'users', sortOrder: 30, shortcut: 'm,p' },
      { code: 'maestros.bodegas', title: 'Bodegas y Almacenes', url: '/dashboard/maestros/bodegas', icon: 'package', sortOrder: 40, shortcut: 'm,b' },
      { code: 'maestros.estaciones', title: 'Máquinas y Estaciones', url: '/dashboard/produccion/estaciones/listado', icon: 'workspace', sortOrder: 50, shortcut: 'm,e' },
      { code: 'maestros.rutas', title: 'Rutas de Entrega', url: '/dashboard/inventario/rutas', icon: 'post', sortOrder: 60, shortcut: 'm,r' },
      { code: 'maestros.modulos', title: 'Módulos y PINs', url: '/dashboard/inventario/modulos', icon: 'shield', sortOrder: 70, shortcut: 'm,n' },
    ];
    for (const child of maestrosChildren) {
      await upsertMenu({ ...child, parentId: maestrosRoot.id });
    }

    // 2. Bloques administrativos (Datos de la Empresa y Gestor de Correos) y Lotes Comerciales
    const adminRoot = await this.menuRepo.findOne({ where: { code: 'administracion' } });
    if (adminRoot) {
      await upsertMenu({
        code: 'admin_empresa',
        title: 'Datos de la Empresa',
        url: '/dashboard/empresa',
        icon: 'settings',
        parentId: adminRoot.id,
        sortOrder: 5,
      });
      await upsertMenu({
        code: 'admin_correos',
        title: 'Gestor de Correos',
        url: '/dashboard/correos',
        icon: 'mail',
        parentId: adminRoot.id,
        sortOrder: 45,
      });
    }

    const invRoot = await this.menuRepo.findOne({ where: { code: 'inventario' } });
    if (invRoot) {
      await upsertMenu({
        code: 'compras.lotes_directos',
        title: 'Lotes Comerciales',
        url: '/dashboard/compras/lotes-directos',
        icon: 'package',
        parentId: invRoot.id,
        sortOrder: 45,
      });
    }

    // 3. Módulo unificado de Control de Calidad (reemplaza duplicados en Compras y Producción)
    await upsertMenu({
      code: 'calidad',
      title: 'Control de Calidad',
      url: '/dashboard/calidad',
      icon: 'shield',
      parentId: null,
      sortOrder: 35,
      shortcut: 'c,q',
    });

    // 4. Desactivar duplicados en Compras (Proveedores, Reportes de Compras, Calidad MP), Producción (Calidad PT) y Facturación
    for (const inactiveCode of [
      'compras.proveedores',
      'compras.reportes',
      'compras.calidad',
      'produccion.calidad',
      'facturacion',
    ]) {
      const node = await this.menuRepo.findOne({ where: { code: inactiveCode } });
      if (node && node.isActive) {
        node.isActive = false;
        await this.menuRepo.save(node);
      }
    }

    // 4. Matriz de permisos RBAC garantizada para los 8 roles en todos los bloques finales
    const finalGrants: Array<[string, string, [boolean, boolean, boolean, boolean]]> = [
      // ADMIN — acceso total a todos los bloques nuevos
      ['ADMIN', 'maestros', [true, true, true, true]],
      ['ADMIN', 'inventario.productos', [true, true, true, true]],
      ['ADMIN', 'maestros.clientes', [true, true, true, true]],
      ['ADMIN', 'maestros.proveedores', [true, true, true, true]],
      ['ADMIN', 'maestros.bodegas', [true, true, true, true]],
      ['ADMIN', 'maestros.estaciones', [true, true, true, true]],
      ['ADMIN', 'maestros.rutas', [true, true, true, true]],
      ['ADMIN', 'maestros.modulos', [true, true, true, true]],
      ['ADMIN', 'admin_empresa', [true, true, true, true]],
      ['ADMIN', 'admin_correos', [true, true, true, true]],
      ['ADMIN', 'compras.lotes_directos', [true, true, true, true]],
      ['ADMIN', 'calidad', [true, true, true, true]],

      // Control de Calidad Unificado (MP + PT)
      ['CALIDAD', 'calidad', [true, true, true, false]],
      ['COMPRAS', 'calidad', [true, true, true, false]],
      ['PRODUCCION', 'calidad', [true, true, true, false]],
      ['AUDITOR', 'calidad', [true, false, false, false]],
      ['CONSULTA', 'calidad', [true, false, false, false]],

      // Hub Maestros visible para todos los roles (evita Error 403)
      ['AUDITOR', 'maestros', [true, false, false, false]],
      ['CALIDAD', 'maestros', [true, false, false, false]],
      ['COMPRAS', 'maestros', [true, false, false, false]],
      ['CONSULTA', 'maestros', [true, false, false, false]],
      ['INVENTARIO', 'maestros', [true, false, false, false]],
      ['PRODUCCION', 'maestros', [true, false, false, false]],
      ['VENTAS', 'maestros', [true, false, false, false]],

      // Clientes
      ['VENTAS', 'maestros.clientes', [true, true, true, false]],
      ['AUDITOR', 'maestros.clientes', [true, false, false, false]],
      ['CONSULTA', 'maestros.clientes', [true, false, false, false]],

      // Proveedores
      ['COMPRAS', 'maestros.proveedores', [true, true, true, false]],
      ['CALIDAD', 'maestros.proveedores', [true, false, false, false]],
      ['INVENTARIO', 'maestros.proveedores', [true, false, false, false]],
      ['AUDITOR', 'maestros.proveedores', [true, false, false, false]],
      ['CONSULTA', 'maestros.proveedores', [true, false, false, false]],

      // Bodegas y Almacenes
      ['INVENTARIO', 'maestros.bodegas', [true, true, true, false]],
      ['COMPRAS', 'maestros.bodegas', [true, false, false, false]],
      ['PRODUCCION', 'maestros.bodegas', [true, false, false, false]],
      ['VENTAS', 'maestros.bodegas', [true, false, false, false]],
      ['CALIDAD', 'maestros.bodegas', [true, false, false, false]],
      ['AUDITOR', 'maestros.bodegas', [true, false, false, false]],
      ['CONSULTA', 'maestros.bodegas', [true, false, false, false]],

      // Máquinas y Estaciones
      ['PRODUCCION', 'maestros.estaciones', [true, true, true, false]],
      ['CALIDAD', 'maestros.estaciones', [true, false, false, false]],
      ['AUDITOR', 'maestros.estaciones', [true, false, false, false]],
      ['CONSULTA', 'maestros.estaciones', [true, false, false, false]],

      // Rutas de Entrega
      ['INVENTARIO', 'maestros.rutas', [true, true, true, false]],
      ['VENTAS', 'maestros.rutas', [true, true, true, false]],
      ['AUDITOR', 'maestros.rutas', [true, false, false, false]],
      ['CONSULTA', 'maestros.rutas', [true, false, false, false]],

      // Módulos y PINs
      ['INVENTARIO', 'maestros.modulos', [true, true, true, false]],
      ['AUDITOR', 'maestros.modulos', [true, false, false, false]],
      ['CONSULTA', 'maestros.modulos', [true, false, false, false]],

      // Catálogo de Productos para Auditor + Lotes Comerciales para Inventario/Compras/Ventas
      ['AUDITOR', 'inventario.productos', [true, false, false, false]],
      ['INVENTARIO', 'compras.lotes_directos', [true, true, true, false]],
      ['COMPRAS', 'compras.lotes_directos', [true, true, false, false]],
      ['VENTAS', 'compras.lotes_directos', [true, false, false, false]],
      ['AUDITOR', 'compras.lotes_directos', [true, false, false, false]],
      ['CONSULTA', 'compras.lotes_directos', [true, false, false, false]],
    ];

    for (const [roleCode, menuCode, flags] of finalGrants) {
      await grantIfMissing(roleCode, menuCode, flags);
    }
  }
  private async seedRoles(): Promise<Map<string, RbacRoleEntity>> {
    const map = new Map<string, RbacRoleEntity>();
    for (const r of INITIAL_ROLES) {
      let existing = await this.roleRepo.findOne({ where: { code: r.code } });
      if (!existing) {
        existing = await this.roleRepo.save(this.roleRepo.create({ ...r, isActive: true }));
      }
      map.set(r.code, existing);
    }
    return map;
  }

  private async seedMenuTree(
    nodes: SeedMenuNode[],
    parentId: string | null,
    acc = new Map<string, RbacMenuItemEntity>(),
  ): Promise<Map<string, RbacMenuItemEntity>> {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      let item = await this.menuRepo.findOne({ where: { code: node.code } });
      if (!item) {
        item = await this.menuRepo.save(
          this.menuRepo.create({
            code: node.code,
            parentId,
            title: node.title,
            url: node.url,
            icon: node.icon,
            sortOrder: (i + 1) * 10,
            isActive: true,
            shortcut: node.shortcut || null,
          }),
        );
      }
      acc.set(node.code, item);
      if (node.children?.length) {
        await this.seedMenuTree(node.children, item.id, acc);
      }
    }
    return acc;
  }

  private async seedDefaultPermissions(
    roleMap: Map<string, RbacRoleEntity>,
    items: RbacMenuItemEntity[],
  ): Promise<void> {
    const rules: Record<string, (c: string) => [boolean, boolean, boolean, boolean] | null> = {
      ADMIN: () => [true, true, true, true],
      COMPRAS: (c) =>
        c === 'dashboard' || c.startsWith('cuenta') ? [true, false, true, false]
        : c === 'compras.resumen' || c === 'compras.reportes' ? [true, false, false, false]
        : c === 'compras' || c.startsWith('compras.') ? [true, true, true, true]
        : c === 'inventario.productos' ? [true, true, true, false]
        : ['inventario', 'inventario.stock', 'inventario.historial', 'inventario.movimientos'].includes(c) ? [true, false, false, false] : null,
      PRODUCCION: (c) =>
        c === 'dashboard' || c.startsWith('cuenta') ? [true, false, true, false]
        : c === 'produccion' || c.startsWith('produccion.') ? [true, true, true, false]
        : c === 'inventario.productos' ? [true, true, true, false]
        : ['inventario', 'inventario.stock', 'inventario.lotes_pt'].includes(c) ? [true, false, false, false] : null,
      INVENTARIO: (c) =>
        c === 'dashboard' || c.startsWith('cuenta') ? [true, false, true, false]
        : c === 'inventario' || c.startsWith('inventario.') ? [true, true, true, false] : null,
      VENTAS: (c) =>
        c === 'dashboard' || c.startsWith('cuenta') ? [true, false, true, false]
        : c === 'ventas' || c.startsWith('ventas.') || c === 'facturacion' ? [true, true, true, false] : null,
      CALIDAD: (c) =>
        c === 'dashboard' || c.startsWith('cuenta') ? [true, false, true, false]
        : ['compras', 'compras.calidad', 'compras.lotes', 'produccion', 'produccion.calidad', 'produccion.lotes_pt'].includes(c) ? [true, true, true, false] : null,
      AUDITOR: (c) =>
        c === 'administracion.auditoria' || c === 'administracion.control_dual' ? [true, true, true, true]
        : ['dashboard', 'reportes', 'administracion', 'cuenta', 'cuenta.perfil', 'cuenta.notificaciones'].includes(c) ? [true, false, false, false] : null,
      CONSULTA: (c) =>
        ['dashboard', 'reportes', 'inventario', 'inventario.stock', 'cuenta', 'cuenta.perfil', 'cuenta.notificaciones'].includes(c) ? [true, false, false, false] : null,
    };

    for (const [roleCode, matcher] of Object.entries(rules)) {
      const role = roleMap.get(roleCode);
      if (!role) continue;
      for (const item of items) {
        const res = matcher(item.code);
        if (!res) continue;
        const exists = await this.permRepo.findOne({ where: { roleId: role.id, menuItemId: item.id } });
        if (!exists) {
          await this.permRepo.save(
            this.permRepo.create({
              roleId: role.id,
              menuItemId: item.id,
              canView: res[0],
              canCreate: res[1],
              canEdit: res[2],
              canDelete: res[3],
            }),
          );
        }
      }
    }
  }

  private async seedAdminUser(adminRole?: RbacRoleEntity): Promise<void> {
    if (!adminRole) return;
    for (const email of ['Administrator', 'administrator@frutossecos.local']) {
      const exists = await this.userRoleRepo.findOne({ where: { erpnextUserEmail: email, roleId: adminRole.id } });
      if (!exists) {
        await this.userRoleRepo.save(
          this.userRoleRepo.create({ erpnextUserEmail: email, roleId: adminRole.id, isPrimary: true }),
        );
      }
    }
  }
}
