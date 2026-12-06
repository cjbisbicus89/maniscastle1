import { NavItem } from '@/types';

/**
 * Navigation configuration with RBAC support
 *
 * This configuration is used for both the sidebar navigation and Cmd+K bar.
 *
 * RBAC Access Control:
 * Each navigation item can have an `access` property that controls visibility
 * based on permissions, plans, features, roles, and organization context.
 *
 * Examples:
 *
 * 1. Require organization:
 *    access: { requireOrg: true }
 *
 * 2. Require specific permission:
 *    access: { requireOrg: true, permission: 'org:teams:manage' }
 *
 * 3. Require specific plan:
 *    access: { plan: 'pro' }
 *
 * 4. Require specific feature:
 *    access: { feature: 'premium_access' }
 *
 * 5. Require specific role:
 *    access: { role: 'admin' }
 *
 * 6. Multiple conditions (all must be true):
 *    access: { requireOrg: true, permission: 'org:teams:manage', plan: 'pro' }
 *
 * Note: The `visible` function is deprecated but still supported for backward compatibility.
 * Use the `access` property for new items.
 */
export const navItems: NavItem[] = [
  {
    title: 'Dashboard',
    url: '/dashboard/overview',
    icon: 'dashboard',
    isActive: false,
    shortcut: ['d', 'd'],
    items: []
  },
  {
    title: 'Compras',
    url: '/dashboard/compras',
    icon: 'product',
    shortcut: ['c', 'o'],
    isActive: true,
    items: [
      {
        title: 'Órdenes de Compra',
        url: '/dashboard/compras/ordenes',
        icon: 'page',
        shortcut: ['o', 'c'],
        isActive: true,
        items: [
          {
            title: 'Listado de Órdenes',
            url: '/dashboard/compras/ordenes/listado',
            icon: 'post',
            shortcut: ['l', 'o']
          },
          {
            title: 'Nueva Orden',
            url: '/dashboard/compras/ordenes/nueva',
            icon: 'add',
            shortcut: ['n', 'o']
          },
          {
            title: 'Ver Detalle',
            url: '/dashboard/compras/ordenes/detalle',
            icon: 'media',
            shortcut: ['v', 'd']
          },
          {
            title: 'Actualizar Orden',
            url: '/dashboard/compras/ordenes/actualizar',
            icon: 'userPen',
            shortcut: ['a', 'o']
          },
          {
            title: 'Enviar Orden',
            url: '/dashboard/compras/ordenes/enviar',
            icon: 'chat',
            shortcut: ['e', 'o']
          },
          {
            title: 'Cancelar Orden',
            url: '/dashboard/compras/ordenes/cancelar',
            icon: 'close',
            shortcut: ['c', 'o']
          },
          {
            title: 'Eliminar Orden',
            url: '/dashboard/compras/ordenes/eliminar',
            icon: 'trash',
            shortcut: ['d', 'o']
          }
        ]
      },
      {
        title: 'Recepciones',
        url: '/dashboard/compras/recepciones',
        icon: 'post',
        shortcut: ['r', 'c'],
        isActive: true,
        items: [
          {
            title: 'Listado de Recepciones',
            url: '/dashboard/compras/recepciones/listado',
            icon: 'post',
            shortcut: ['l', 'r']
          },
          {
            title: 'Nueva Recepción',
            url: '/dashboard/compras/recepciones/nueva',
            icon: 'add',
            shortcut: ['n', 'r']
          },
          {
            title: 'Ver Detalle',
            url: '/dashboard/compras/recepciones/detalle',
            icon: 'media',
            shortcut: ['v', 'd']
          },
          {
            title: 'Actualizar Recepción',
            url: '/dashboard/compras/recepciones/actualizar',
            icon: 'userPen',
            shortcut: ['a', 'r']
          },
          {
            title: 'Enviar Recepción',
            url: '/dashboard/compras/recepciones/enviar',
            icon: 'chat',
            shortcut: ['e', 'r']
          },
          {
            title: 'Cancelar Recepción',
            url: '/dashboard/compras/recepciones/cancelar',
            icon: 'close',
            shortcut: ['c', 'r']
          },
          {
            title: 'Eliminar Recepción',
            url: '/dashboard/compras/recepciones/eliminar',
            icon: 'trash',
            shortcut: ['d', 'r']
          }
        ]
      },
      {
        title: 'Control de Calidad',
        url: '/dashboard/compras/calidad',
        icon: 'shield',
        shortcut: ['c', 'q'],
        isActive: true,
        items: [
          {
            title: 'Listado de Inspecciones',
            url: '/dashboard/compras/calidad/listado',
            icon: 'post',
            shortcut: ['l', 'i']
          },
          {
            title: 'Nueva Inspección',
            url: '/dashboard/compras/calidad/nueva',
            icon: 'add',
            shortcut: ['n', 'i']
          },
          {
            title: 'Ver Detalle',
            url: '/dashboard/compras/calidad/detalle',
            icon: 'media',
            shortcut: ['v', 'd']
          },
          {
            title: 'Actualizar Inspección',
            url: '/dashboard/compras/calidad/actualizar',
            icon: 'userPen',
            shortcut: ['a', 'i']
          },
          {
            title: 'Aprobar Inspección',
            url: '/dashboard/compras/calidad/aprobar',
            icon: 'shield',
            shortcut: ['a', 'p']
          },
          {
            title: 'Cancelar Inspección',
            url: '/dashboard/compras/calidad/cancelar',
            icon: 'close',
            shortcut: ['c', 'i']
          },
          {
            title: 'Eliminar Inspección',
            url: '/dashboard/compras/calidad/eliminar',
            icon: 'trash',
            shortcut: ['d', 'i']
          }
        ]
      },
      {
        title: 'Lotes',
        url: '/dashboard/compras/lotes',
        icon: 'key',
        shortcut: ['l', 't'],
        isActive: true,
        items: [
          {
            title: 'Listado de Lotes',
            url: '/dashboard/compras/lotes/listado',
            icon: 'post',
            shortcut: ['l', 'l']
          },
          {
            title: 'Nuevo Lote',
            url: '/dashboard/compras/lotes/nuevo',
            icon: 'add',
            shortcut: ['n', 'l']
          },
          {
            title: 'Ver Detalle',
            url: '/dashboard/compras/lotes/detalle',
            icon: 'media',
            shortcut: ['v', 'd']
          },
          {
            title: 'Actualizar Lote',
            url: '/dashboard/compras/lotes/actualizar',
            icon: 'userPen',
            shortcut: ['a', 'l']
          },
          {
            title: 'Activar Lote',
            url: '/dashboard/compras/lotes/activar',
            icon: 'spinner',
            shortcut: ['a', 'c']
          },
          {
            title: 'Cancelar Lote',
            url: '/dashboard/compras/lotes/cancelar',
            icon: 'close',
            shortcut: ['c', 'l']
          },
          {
            title: 'Eliminar Lote',
            url: '/dashboard/compras/lotes/eliminar',
            icon: 'trash',
            shortcut: ['d', 'l']
          }
        ]
      }
    ]
  },
  {
    title: 'Producción',
    url: '/dashboard/produccion',
    icon: 'kanban',
    shortcut: ['p', 'r'],
    isActive: false,
    items: [
      {
        title: 'Recetas (BOM)',
        url: '/dashboard/produccion/recetas',
        icon: 'page',
        shortcut: ['r', 'b'],
        isActive: true,
        items: [
          {
            title: 'Listado de Recetas',
            url: '/dashboard/produccion/recetas/listado',
            icon: 'post',
            shortcut: ['l', 'r']
          },
          {
            title: 'Nueva Receta',
            url: '/dashboard/produccion/recetas/nueva',
            icon: 'add',
            shortcut: ['n', 'r']
          }
        ]
      },
      {
        title: 'Órdenes de Fabricación',
        url: '/dashboard/produccion/ordenes',
        icon: 'product',
        shortcut: ['o', 'f'],
        isActive: true,
        items: [
          {
            title: 'Listado de Órdenes',
            url: '/dashboard/produccion/ordenes/listado',
            icon: 'post',
            shortcut: ['l', 'o']
          },
          {
            title: 'Nueva Orden',
            url: '/dashboard/produccion/ordenes/nueva',
            icon: 'add',
            shortcut: ['n', 'o']
          }
        ]
      },
      {
        title: 'Salidas de Material',
        url: '/dashboard/produccion/salidas',
        icon: 'chat',
        shortcut: ['s', 'm'],
        isActive: true,
        items: [
          {
            title: 'Listado de Salidas',
            url: '/dashboard/produccion/salidas/listado',
            icon: 'post',
            shortcut: ['l', 's']
          },
          {
            title: 'Nueva Salida',
            url: '/dashboard/produccion/salidas/nueva',
            icon: 'add',
            shortcut: ['n', 's']
          }
        ]
      },
      {
        title: 'Control de Calidad',
        url: '/dashboard/produccion/calidad',
        icon: 'shield',
        shortcut: ['c', 'p'],
        isActive: true,
        items: [
          {
            title: 'Listado de Controles',
            url: '/dashboard/produccion/calidad/listado',
            icon: 'post',
            shortcut: ['l', 'c']
          },
          {
            title: 'Nuevo Control',
            url: '/dashboard/produccion/calidad/nuevo',
            icon: 'add',
            shortcut: ['n', 'c']
          }
        ]
      },
      {
        title: 'Estaciones de Trabajo',
        url: '/dashboard/produccion/estaciones',
        icon: 'workspace',
        shortcut: ['e', 't'],
        isActive: true,
        items: [
          {
            title: 'Listado de Estaciones',
            url: '/dashboard/produccion/estaciones/listado',
            icon: 'post',
            shortcut: ['l', 'e']
          },
          {
            title: 'Nueva Estación',
            url: '/dashboard/produccion/estaciones/nueva',
            icon: 'add',
            shortcut: ['n', 'e']
          }
        ]
      },
      {
        title: 'Tarjetas de Trabajo',
        url: '/dashboard/produccion/tarjetas',
        icon: 'kanban',
        shortcut: ['t', 't'],
        isActive: true,
        items: [
          {
            title: 'Listado de Tarjetas',
            url: '/dashboard/produccion/tarjetas/listado',
            icon: 'post',
            shortcut: ['l', 't']
          },
          {
            title: 'Nueva Tarjeta',
            url: '/dashboard/produccion/tarjetas/nueva',
            icon: 'add',
            shortcut: ['n', 't']
          }
        ]
      },
      {
        title: 'Fabricación',
        url: '/dashboard/produccion/fabricacion',
        icon: 'spinner',
        shortcut: ['f', 'b'],
        isActive: true,
        items: [
          {
            title: 'Listado de Fabricaciones',
            url: '/dashboard/produccion/fabricacion/listado',
            icon: 'post',
            shortcut: ['l', 'f']
          },
          {
            title: 'Nueva Fabricación',
            url: '/dashboard/produccion/fabricacion/nueva',
            icon: 'add',
            shortcut: ['n', 'f']
          }
        ]
      },
      {
        title: 'Lotes de Producto Terminado',
        url: '/dashboard/produccion/lotes-pt',
        icon: 'key',
        shortcut: ['l', 'p'],
        isActive: true,
        items: [
          {
            title: 'Listado de Lotes PT',
            url: '/dashboard/produccion/lotes-pt/listado',
            icon: 'post',
            shortcut: ['l', 'l']
          },
          {
            title: 'Nuevo Lote PT',
            url: '/dashboard/produccion/lotes-pt/nuevo',
            icon: 'add',
            shortcut: ['n', 'l']
          }
        ]
      }
    ]
  },
  {
    title: 'Inventario',
    url: '/dashboard/inventario',
    icon: 'post',
    shortcut: ['i', 'n'],
    isActive: false,
    items: [
      {
        title: 'Stock Actual (Tiempo Real)',
        url: '/dashboard/inventario/stock',
        icon: 'dashboard',
        shortcut: ['s', 'a']
      },
      {
        title: 'Historial de Movimientos',
        url: '/dashboard/inventario/historial',
        icon: 'media',
        shortcut: ['h', 'm']
      },
      {
        title: 'Movimientos (Stock Entry)',
        url: '/dashboard/inventario/movimientos',
        icon: 'spinner',
        shortcut: ['m', 'o'],
        isActive: true,
        items: [
          {
            title: 'Listado de Movimientos',
            url: '/dashboard/inventario/movimientos/listado',
            icon: 'post',
            shortcut: ['l', 'm']
          },
          {
            title: 'Nuevo Movimiento',
            url: '/dashboard/inventario/movimientos/nuevo',
            icon: 'add',
            shortcut: ['n', 'm']
          },
          {
            title: 'Ver Detalle',
            url: '/dashboard/inventario/movimientos/detalle',
            icon: 'media',
            shortcut: ['v', 'd']
          },
          {
            title: 'Actualizar Movimiento',
            url: '/dashboard/inventario/movimientos/actualizar',
            icon: 'userPen',
            shortcut: ['a', 'm']
          }
        ]
      },
      {
        title: 'Lotes PT',
        url: '/dashboard/inventario/lotes-pt',
        icon: 'billing',
        shortcut: ['l', 'p'],
        isActive: true,
        items: [
          {
            title: 'Listado de Lotes',
            url: '/dashboard/inventario/lotes-pt/listado',
            icon: 'post',
            shortcut: ['l', 'l']
          },
          {
            title: 'Nuevo Lote',
            url: '/dashboard/inventario/lotes-pt/nuevo',
            icon: 'add',
            shortcut: ['n', 'l']
          },
          {
            title: 'Ver Detalle',
            url: '/dashboard/inventario/lotes-pt/detalle',
            icon: 'media',
            shortcut: ['v', 'd']
          },
          {
            title: 'Actualizar Lote',
            url: '/dashboard/inventario/lotes-pt/actualizar',
            icon: 'userPen',
            shortcut: ['a', 'l']
          }
        ]
      }
    ]
  },
  // {
  //   title: 'Calidad',
  //   url: '/dashboard/calidad',
  //   icon: 'media',
  //   shortcut: ['c', 'a'],
  //   isActive: false,
  //   items: []
  // },
  {
    title: 'Ventas',
    url: '/dashboard/ventas',
    icon: 'chat',
    shortcut: ['v', 'e'],
    isActive: true,
    items: [
      {
        title: 'Punto de Venta (POS)',
        url: '/dashboard/ventas/pos',
        icon: 'add',
        shortcut: ['p', 'o'],
        isActive: true,
        items: []
      },
      {
        title: 'Listado de Ventas',
        url: '/dashboard/ventas/listado',
        icon: 'post',
        shortcut: ['l', 'v'],
        isActive: true,
        items: []
      }
    ]
  },
  {
    title: 'Facturación',
    url: '/dashboard/facturacion',
    icon: 'billing',
    shortcut: ['f', 'a'],
    isActive: false,
    items: []
  },
  // {
  //   title: 'Activos',
  //   url: '/dashboard/activos',
  //   icon: 'workspace',
  //   shortcut: ['a', 'c'],
  //   isActive: false,
  //   items: []
  // },
  // {
  //   title: 'Espacios de Trabajo',
  //   url: '/dashboard/workspaces',
  //   icon: 'workspace',
  //   isActive: false,
  //   items: []
  // },
  {
     title: 'Reportes',
     url: '/dashboard/workspaces/team',
     icon: 'teams',
     isActive: false,
    items: [],
     // Require organization to be active
     access: { requireOrg: true }
    // Alternative: require specific permission
     // access: { requireOrg: true, permission: 'org:teams:view' }
   },
  {
    title: 'Administración',
    url: '#',
    icon: 'settings',
    isActive: true,
    items: [
      {
        title: 'Usuarios',
        url: '/dashboard/user-admin',
        icon: 'users',
        shortcut: ['u', 'u'],
        access: { role: 'admin' }
      },
      {
        title: 'Permisos y Roles',
        url: '/dashboard/user-admin?tab=permissions',
        icon: 'key',
        shortcut: ['p', 'p'],
        access: { role: 'admin' }
      },
      {
        title: 'Auditoría',
        url: '/dashboard/user-admin?tab=audit',
        icon: 'shield',
        shortcut: ['a', 'a'],
        access: { role: 'admin' }
      },
      {
        title: 'Gestión de Menú',
        url: '/dashboard/menu-management',
        icon: 'settings',
        shortcut: ['m', 'm'],
        access: { role: 'admin' }
      }
    ]
  },
  {
    title: 'Profesional',
    url: '#',
    icon: 'pro',
    isActive: true,
    items: [
      {
        title: 'Exclusivo',
        url: '/dashboard/exclusive',
        icon: 'exclusive',
        shortcut: ['e', 'e'],
        hidden: true
      }
    ]
  },
  {
    title: 'Cuenta',
    url: '#', // Placeholder as there is no direct link for the parent
    icon: 'account',
    isActive: true,
    items: [
      {
        title: 'Perfil',
        url: '/dashboard/profile',
        icon: 'profile',
        shortcut: ['m', 'm']
      },
      {
        title: 'Notificaciones',
        url: '/dashboard/notifications',
        icon: 'notification',
        shortcut: ['n', 'n']
      },
      {
        title: 'Pagos',
        url: '/dashboard/billing',
        icon: 'billing',
        shortcut: ['b', 'b'],
        hidden: true,
        // Only show billing if in organization context
        access: { requireOrg: true }
        // Alternative: require billing management permission
        // access: { requireOrg: true, permission: 'org:manage:billing' }
      },
      {
        title: 'Cerrar sesion',
        shortcut: ['l', 'l'],
        url: '/',
        icon: 'login'
      }
    ]
  }
];
