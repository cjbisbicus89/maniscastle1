'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  rbacMenuApi,
  type RbacRoleItem,
  type RbacMenuFlatItem,
  type RolePermissionMatrixRow,
  type ErpUserRoleRow,
} from '@/services/api/rbac-menu.api';
import {
  notifyRbacMenuUpdated,
  useDynamicMenu,
} from '@/hooks/use-dynamic-menu';
import { Icons } from '@/components/icons';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { userManagementApi } from '@/services/api/user-management.api';
import { UserForm } from '@/features/users/components/UserForm';
import type { User } from '@/types/user.types';
import {
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconEdit,
  IconFolder,
  IconFolderOpen,
  IconKey,
  IconLayoutList,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShield,
  IconTrash,
  IconUserPlus,
  IconUsers,
  IconX,
} from '@tabler/icons-react';

const AVAILABLE_ICONS = Object.keys(Icons).sort();

const ICON_LABELS_ES: Record<string, string> = {
  dashboard: 'Panel / Inicio',
  compras: 'Compras',
  produccion: 'Producción',
  inventario: 'Inventario',
  ventas: 'Ventas / POS',
  facturacion: 'Facturación',
  reportes: 'Reportes',
  admin: 'Administración',
  account: 'Cuenta',
  profile: 'Perfil',
  notification: 'Notificaciones',
  user: 'Usuario',
  users: 'Usuarios',
  settings: 'Configuración',
  page: 'Pantalla / Página',
  post: 'Documento',
  billing: 'Facturación / Caja',
  product: 'Productos',
  package: 'Paquete / Bodega',
  shield: 'Seguridad / Calidad',
  audit: 'Auditoría',
  role: 'Roles y Permisos',
  check: 'Aprobación',
  list: 'Listado',
  plus: 'Nuevo registro',
  folder: 'Carpeta / Módulo',
  chart: 'Gráficos',
  truck: 'Despacho / Logística',
  store: 'Punto de Venta',
};

function getIconDisplayLabel(iconKey: string): string {
  if (ICON_LABELS_ES[iconKey]) return ICON_LABELS_ES[iconKey];
  return iconKey
    .replace(/([A-Z])/g, ' $1')
    .replace(/[-_]/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

interface PermissionTreeNode extends RolePermissionMatrixRow {
  children: PermissionTreeNode[];
}

interface MenuItemTreeNode extends RbacMenuFlatItem {
  children: MenuItemTreeNode[];
}

function buildPermissionTree(rows: RolePermissionMatrixRow[]): PermissionTreeNode[] {
  const map = new Map<string, PermissionTreeNode>();
  for (const r of rows) {
    map.set(r.menuItemId, { ...r, children: [] });
  }
  const roots: PermissionTreeNode[] = [];
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRecursive = (nodes: PermissionTreeNode[]) => {
    nodes.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
    for (const n of nodes) sortRecursive(n.children);
  };
  sortRecursive(roots);
  return roots;
}

function buildMenuFlatTree(rows: RbacMenuFlatItem[]): MenuItemTreeNode[] {
  const map = new Map<string, MenuItemTreeNode>();
  for (const r of rows) {
    map.set(r.id, { ...r, children: [] });
  }
  const roots: MenuItemTreeNode[] = [];
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRecursive = (nodes: MenuItemTreeNode[]) => {
    nodes.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
    for (const n of nodes) sortRecursive(n.children);
  };
  sortRecursive(roots);
  return roots;
}

function collectDescendantIds(
  rootId: string,
  childrenMap: Map<string, string[]>
): string[] {
  const result: string[] = [rootId];
  const stack = [...(childrenMap.get(rootId) || [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    result.push(id);
    const kids = childrenMap.get(id);
    if (kids?.length) stack.push(...kids);
  }
  return result;
}

function collectAncestorIds(
  startId: string,
  parentMap: Map<string, string | null>
): string[] {
  const ancestors: string[] = [];
  let curr = parentMap.get(startId) || null;
  const visited = new Set<string>([startId]);
  while (curr && !visited.has(curr)) {
    visited.add(curr);
    ancestors.push(curr);
    curr = parentMap.get(curr) || null;
  }
  return ancestors;
}

export function DynamicRbacMenuManager() {
  const { activeRole, switchActiveRole } = useDynamicMenu();

  const [roles, setRoles] = useState<RbacRoleItem[]>([]);
  const [menuItems, setMenuItems] = useState<RbacMenuFlatItem[]>([]);
  const [usersData, setUsersData] = useState<ErpUserRoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Estado formulario Rol
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleForm, setRoleForm] = useState({
    code: '',
    name: '',
    description: '',
    cloneFromRoleId: '',
    isActive: true,
  });
  const [savingRole, setSavingRole] = useState(false);

  // Estado árbol de permisos por rol
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [matrix, setMatrix] = useState<RolePermissionMatrixRow[]>([]);
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [expandedPermNodes, setExpandedPermNodes] = useState<Set<string>>(new Set());
  const [permSearch, setPermSearch] = useState<string>('');
  const permTableRef = useRef<HTMLDivElement | null>(null);

  // Estado árbol y formulario de Ítems de Menú
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [menuForm, setMenuForm] = useState({
    code: '',
    parentId: '',
    title: '',
    url: '/dashboard/',
    icon: 'page',
    sortOrder: 100,
    isActive: true,
  });
  const [savingMenu, setSavingMenu] = useState(false);
  const [expandedMenuNodes, setExpandedMenuNodes] = useState<Set<string>>(new Set());

  // Estado Usuarios <-> Roles + CRUD de Usuario desde Menú Dinámico
  const [userRoleDrafts, setUserRoleDrafts] = useState<Record<string, string[]>>({});
  const [savingUserEmail, setSavingUserEmail] = useState<string | null>(null);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRoleId, setNewUserRoleId] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [userFormMode, setUserFormMode] = useState<'create' | 'edit'>('create');
  const [editingUserRecord, setEditingUserRecord] = useState<User | null>(null);
  const [loadingUserForEdit, setLoadingUserForEdit] = useState<string | null>(null);
  const [deleteUserTarget, setDeleteUserTarget] = useState<ErpUserRoleRow | null>(null);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [deleteUserConfirmEmail, setDeleteUserConfirmEmail] = useState('');
  const [deletingUser, setDeletingUser] = useState(false);

  const isProtectedUser = (email?: string) => {
    const e = (email || '').toLowerCase();
    return e === 'administrator' || e === 'guest' || e === 'admin@example.com' || e === 'guest@example.com';
  };

  const handleOpenCreateUser = () => {
    setEditingUserRecord(null);
    setUserFormMode('create');
    setUserFormOpen(true);
  };

  const handleOpenEditUser = async (email: string) => {
    setLoadingUserForEdit(email);
    try {
      const res = await userManagementApi.getUser(email);
      setEditingUserRecord(res.data);
      setUserFormMode('edit');
      setUserFormOpen(true);
    } catch (err: any) {
      showMessage('error', err?.message || `No se pudo cargar el usuario ${email}`);
    } finally {
      setLoadingUserForEdit(null);
    }
  };

  const handleUserCrudSubmit = async () => {
    setUserFormOpen(false);
    setEditingUserRecord(null);
    showMessage(
      'success',
      userFormMode === 'create'
        ? 'Usuario creado correctamente. Ya puedes asignarle su rol RBAC.'
        : 'Usuario actualizado correctamente.'
    );
    await loadAll();
    notifyRbacMenuUpdated();
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteUserTarget) return;
    if (deleteUserConfirmEmail.trim() !== deleteUserTarget.email) return;
    setDeletingUser(true);
    try {
      await userManagementApi.deleteUser(deleteUserTarget.email);
      showMessage('success', `Usuario ${deleteUserTarget.email} eliminado correctamente.`);
      setDeleteUserTarget(null);
      setDeleteUserConfirmEmail('');
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (err: any) {
      showMessage('error', err?.message || 'No se pudo eliminar el usuario.');
    } finally {
      setDeletingUser(false);
    }
  };

  const filteredUsersData = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    if (!q) return usersData;
    return usersData.filter(
      (u) =>
        u.email?.toLowerCase().includes(q) ||
        u.fullName?.toLowerCase().includes(q) ||
        u.roles.some((r) => r.name.toLowerCase().includes(q))
    );
  }, [usersData, userSearchQuery]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rolesRes, menuRes, usersRes] = await Promise.all([
        rbacMenuApi.getRoles(),
        rbacMenuApi.getMenuItems(),
        rbacMenuApi.getUserRoles(),
      ]);
      setRoles(rolesRes);
      setMenuItems(menuRes.flat);
      setUsersData(usersRes.users);

      // Expandir por defecto los nodos raíz del árbol de menú
      setExpandedMenuNodes((prev) => {
        if (prev.size > 0) return prev;
        return new Set(menuRes.flat.filter((m) => !m.parentId).map((m) => m.id));
      });

      const drafts: Record<string, string[]> = {};
      for (const u of usersRes.users) {
        drafts[u.email] = u.roles.map((r) => r.id);
      }
      setUserRoleDrafts(drafts);

      if (!selectedRoleId && rolesRes.length > 0) {
        setSelectedRoleId(rolesRes[0].id);
      }
      if (!newUserRoleId && rolesRes.length > 0) {
        setNewUserRoleId(rolesRes[0].id);
      }
    } catch (error: any) {
      showMessage('error', error?.message || 'Error cargando configuración de roles y menú');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedRoleId) return;
    let cancelled = false;
    setLoadingMatrix(true);
    rbacMenuApi
      .getRolePermissions(selectedRoleId)
      .then((res) => {
        if (!cancelled) {
          setMatrix(res.permissions);
          setExpandedPermNodes(
            new Set(res.permissions.filter((m) => !m.parentId).map((m) => m.menuItemId))
          );
        }
      })
      .catch((err) => {
        if (!cancelled) showMessage('error', err?.message || 'Error cargando permisos del rol');
      })
      .finally(() => {
        if (!cancelled) setLoadingMatrix(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRoleId]);

  // Árboles calculados
  const permissionTree = useMemo(() => buildPermissionTree(matrix), [matrix]);
  const menuTree = useMemo(() => buildMenuFlatTree(menuItems), [menuItems]);

  // Mapas para cascada padre <-> hijos en permisos
  const permRelationMaps = useMemo(() => {
    const childrenMap = new Map<string, string[]>();
    const parentMap = new Map<string, string | null>();
    for (const row of matrix) {
      parentMap.set(row.menuItemId, row.parentId);
      if (row.parentId) {
        const list = childrenMap.get(row.parentId) || [];
        list.push(row.menuItemId);
        childrenMap.set(row.parentId, list);
      }
    }
    return { childrenMap, parentMap };
  }, [matrix]);

  // Opciones jerárquicas para el selector "Menú padre" (soporta multinivel)
  const parentOptions = useMemo(() => {
    const options: Array<{ id: string; label: string }> = [];
    const walk = (nodes: MenuItemTreeNode[], prefix: string) => {
      for (const n of nodes) {
        if (n.id === editingMenuId) continue;
        const label = prefix ? `${prefix} › ${n.title}` : n.title;
        options.push({ id: n.id, label });
        walk(n.children, label);
      }
    };
    walk(menuTree, '');
    return options;
  }, [menuTree, editingMenuId]);

  // ============================================================================
  // HANDLERS: EXPANDIR / COLAPSAR ÁRBOLES
  // ============================================================================

  const toggleExpandPerm = (id: string) => {
    setExpandedPermNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAllPerms = () => {
    setExpandedPermNodes(new Set(matrix.map((m) => m.menuItemId)));
  };

  const collapseAllPerms = () => {
    setExpandedPermNodes(new Set());
  };

  const toggleExpandMenu = (id: string) => {
    setExpandedMenuNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAllMenus = () => {
    setExpandedMenuNodes(new Set(menuItems.map((m) => m.id)));
  };

  const collapseAllMenus = () => {
    setExpandedMenuNodes(new Set());
  };

  // ============================================================================
  // HANDLERS: ROLES
  // ============================================================================

  const resetRoleForm = () => {
    setEditingRoleId(null);
    setRoleForm({
      code: '',
      name: '',
      description: '',
      cloneFromRoleId: '',
      isActive: true,
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.code.trim() || !roleForm.name.trim()) {
      showMessage('error', 'Ingresa código y nombre del rol');
      return;
    }
    setSavingRole(true);
    try {
      if (editingRoleId) {
        await rbacMenuApi.updateRole(editingRoleId, {
          code: roleForm.code,
          name: roleForm.name,
          description: roleForm.description,
          isActive: roleForm.isActive,
        });
        showMessage('success', 'Rol actualizado correctamente');
      } else {
        const created = await rbacMenuApi.createRole({
          code: roleForm.code,
          name: roleForm.name,
          description: roleForm.description,
          isActive: roleForm.isActive,
          cloneFromRoleId: roleForm.cloneFromRoleId || undefined,
        });
        setSelectedRoleId(created.id);
        showMessage('success', `Rol "${created.name}" creado correctamente`);
      }
      resetRoleForm();
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'No se pudo guardar el rol');
    } finally {
      setSavingRole(false);
    }
  };

  const handleEditRole = (role: RbacRoleItem) => {
    setEditingRoleId(role.id);
    setRoleForm({
      code: role.code,
      name: role.name,
      description: role.description || '',
      cloneFromRoleId: '',
      isActive: role.isActive,
    });
  };

  const handleDeleteRole = (role: RbacRoleItem) => {
    if (role.isSystem) return;
    setPendingConfirmAction({
      title: 'Eliminar Rol',
      description: `¿Eliminar el rol "${role.name}"? Esta acción quitará sus permisos asignados.`,
      onConfirm: async () => {
        try {
          await rbacMenuApi.deleteRole(role.id);
          if (selectedRoleId === role.id) setSelectedRoleId('');
          showMessage('success', `Rol "${role.name}" eliminado`);
          await loadAll();
          notifyRbacMenuUpdated();
        } catch (error: any) {
          showMessage('error', error?.message || 'No se pudo eliminar el rol');
        }
      },
    });
  };

  // ============================================================================
  // HANDLERS: ÁRBOL DE PERMISOS EN CASCADA
  // ============================================================================

  const toggleTreePermission = (
    menuItemId: string,
    field: 'canView' | 'canCreate' | 'canEdit' | 'canDelete',
    checked: boolean
  ) => {
    const targetIds = new Set(
      collectDescendantIds(menuItemId, permRelationMaps.childrenMap)
    );
    const ancestorIds = checked
      ? new Set(collectAncestorIds(menuItemId, permRelationMaps.parentMap))
      : new Set<string>();

    setMatrix((prev) =>
      prev.map((row) => {
        // Aplicar en cascada al nodo y todos sus descendientes
        if (targetIds.has(row.menuItemId)) {
          if (field === 'canView' && !checked) {
            return {
              ...row,
              canView: false,
              canCreate: false,
              canEdit: false,
              canDelete: false,
            };
          }
          return {
            ...row,
            [field]: checked,
            canView: field === 'canView' ? checked : checked ? true : row.canView,
          };
        }
        // Si activamos un hijo, asegurar que los padres sean visibles en el menú
        if (ancestorIds.has(row.menuItemId) && checked) {
          return { ...row, canView: true };
        }
        return row;
      })
    );
  };

  const applyPresetToMatrix = (preset: 'all' | 'readonly' | 'none') => {
    setMatrix((prev) =>
      prev.map((row) => {
        if (preset === 'all') {
          return { ...row, canView: true, canCreate: true, canEdit: true, canDelete: true };
        }
        if (preset === 'readonly') {
          return { ...row, canView: true, canCreate: false, canEdit: false, canDelete: false };
        }
        return { ...row, canView: false, canCreate: false, canEdit: false, canDelete: false };
      })
    );
  };

  const handleSavePermissions = async () => {
    if (!selectedRoleId) return;
    setSavingMatrix(true);
    try {
      await rbacMenuApi.updateRolePermissions(
        selectedRoleId,
        matrix.map((m) => ({
          menuItemId: m.menuItemId,
          canView: m.canView,
          canCreate: m.canCreate,
          canEdit: m.canEdit,
          canDelete: m.canDelete,
        }))
      );
      showMessage('success', 'Permisos guardados correctamente. El menú lateral ya se actualizó.');
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'Error guardando permisos');
    } finally {
      setSavingMatrix(false);
    }
  };

  // ============================================================================
  // HANDLERS: ÍTEMS DEL MENÚ (ÁRBOL)
  // ============================================================================

  const resetMenuForm = () => {
    setEditingMenuId(null);
    setMenuForm({
      code: '',
      parentId: '',
      title: '',
      url: '/dashboard/',
      icon: 'page',
      sortOrder: 100,
      isActive: true,
    });
  };

  const handlePrepareChildItem = (parent: MenuItemTreeNode) => {
    setEditingMenuId(null);
    setMenuForm({
      code: `${parent.code}.`,
      parentId: parent.id,
      title: '',
      url: parent.url && parent.url !== '#' ? `${parent.url}/` : '/dashboard/',
      icon: 'page',
      sortOrder: (parent.children.length + 1) * 10,
      isActive: true,
    });
    setExpandedMenuNodes((prev) => new Set(prev).add(parent.id));
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuForm.code.trim() || !menuForm.title.trim()) {
      showMessage('error', 'Ingresa código y título del ítem de menú');
      return;
    }
    setSavingMenu(true);
    try {
      const payload = {
        code: menuForm.code,
        parentId: menuForm.parentId || null,
        title: menuForm.title,
        url: menuForm.url || '#',
        icon: menuForm.icon || 'page',
        sortOrder: Number(menuForm.sortOrder) || 0,
        isActive: menuForm.isActive,
      };
      if (editingMenuId) {
        await rbacMenuApi.updateMenuItem(editingMenuId, payload);
        showMessage('success', 'Ítem de menú actualizado');
      } else {
        await rbacMenuApi.createMenuItem(payload);
        showMessage('success', 'Nuevo ítem agregado al árbol del menú');
      }
      resetMenuForm();
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'Error guardando ítem de menú');
    } finally {
      setSavingMenu(false);
    }
  };

  const handleEditMenuItem = (item: RbacMenuFlatItem) => {
    setEditingMenuId(item.id);
    setMenuForm({
      code: item.code,
      parentId: item.parentId || '',
      title: item.title,
      url: item.url,
      icon: item.icon || 'page',
      sortOrder: item.sortOrder,
      isActive: item.isActive,
    });
  };

  const handleToggleMenuActive = async (item: RbacMenuFlatItem) => {
    try {
      await rbacMenuApi.updateMenuItem(item.id, { isActive: !item.isActive });
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'No se pudo cambiar el estado del ítem');
    }
  };

  const handleDeleteMenuItem = (item: RbacMenuFlatItem) => {
    setPendingConfirmAction({
      title: 'Eliminar Opción de Menú',
      description: `¿Eliminar "${item.title}" y sus submenús del árbol de navegación?`,
      onConfirm: async () => {
        try {
          await rbacMenuApi.deleteMenuItem(item.id);
          showMessage('success', `Ítem "${item.title}" eliminado del árbol`);
          await loadAll();
          notifyRbacMenuUpdated();
        } catch (error: any) {
          showMessage('error', error?.message || 'No se pudo eliminar el ítem');
        }
      },
    });
  };

  // ============================================================================
  // HANDLERS: USUARIOS Y ROLES
  // ============================================================================

  const toggleUserRoleDraft = (email: string, roleId: string, checked: boolean) => {
    setUserRoleDrafts((prev) => {
      const current = new Set(prev[email] || []);
      if (checked) current.add(roleId);
      else current.delete(roleId);
      return { ...prev, [email]: Array.from(current) };
    });
  };

  const handleSaveUserRoles = async (email: string) => {
    const roleIds = userRoleDrafts[email] || [];
    if (roleIds.length === 0) {
      showMessage('error', 'Selecciona al menos un rol para el usuario');
      return;
    }
    setSavingUserEmail(email);
    try {
      await rbacMenuApi.assignUserRoles(email, { roleIds, primaryRoleId: roleIds[0] });
      showMessage('success', `Roles actualizados para ${email}`);
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'Error guardando roles del usuario');
    } finally {
      setSavingUserEmail(null);
    }
  };

  const handleAssignNewUserEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail.trim() || !newUserRoleId) {
      showMessage('error', 'Ingresa el correo/usuario del sistema y selecciona un rol');
      return;
    }
    setSavingUserEmail(newUserEmail.trim());
    try {
      await rbacMenuApi.assignUserRoles(newUserEmail.trim(), {
        roleIds: [newUserRoleId],
        primaryRoleId: newUserRoleId,
      });
      setNewUserEmail('');
      showMessage('success', 'Usuario vinculado al rol correctamente');
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'Error asignando rol');
    } finally {
      setSavingUserEmail(null);
    }
  };

  // ============================================================================
  // RENDER RECURSIVO: ÁRBOL DE PERMISOS
  // ============================================================================

  const getMenuBranchColor = (code?: string) => {
    const root = (code || '').toLowerCase().split('.')[0];
    if (root === 'compras') {
      return {
        border: 'border-l-4 border-l-green-500',
        icon: 'text-green-600 dark:text-green-400',
        guide: 'border-green-300/80 dark:border-green-700/70',
        tick: 'bg-green-300/90 dark:bg-green-700/80',
      };
    }
    if (root === 'produccion') {
      return {
        border: 'border-l-4 border-l-amber-500',
        icon: 'text-amber-600 dark:text-amber-400',
        guide: 'border-amber-300/80 dark:border-amber-700/70',
        tick: 'bg-amber-300/90 dark:bg-amber-700/80',
      };
    }
    if (root === 'inventario') {
      return {
        border: 'border-l-4 border-l-blue-500',
        icon: 'text-blue-600 dark:text-blue-400',
        guide: 'border-blue-300/80 dark:border-blue-700/70',
        tick: 'bg-blue-300/90 dark:bg-blue-700/80',
      };
    }
    if (root === 'ventas') {
      return {
        border: 'border-l-4 border-l-teal-500',
        icon: 'text-teal-600 dark:text-teal-400',
        guide: 'border-teal-300/80 dark:border-teal-700/70',
        tick: 'bg-teal-300/90 dark:bg-teal-700/80',
      };
    }
    if (root === 'facturacion') {
      return {
        border: 'border-l-4 border-l-indigo-500',
        icon: 'text-indigo-600 dark:text-indigo-400',
        guide: 'border-indigo-300/80 dark:border-indigo-700/70',
        tick: 'bg-indigo-300/90 dark:bg-indigo-700/80',
      };
    }
    if (root === 'reportes') {
      return {
        border: 'border-l-4 border-l-violet-500',
        icon: 'text-violet-600 dark:text-violet-400',
        guide: 'border-violet-300/80 dark:border-violet-700/70',
        tick: 'bg-violet-300/90 dark:bg-violet-700/80',
      };
    }
    if (root === 'administracion') {
      return {
        border: 'border-l-4 border-l-rose-500',
        icon: 'text-rose-600 dark:text-rose-400',
        guide: 'border-rose-300/80 dark:border-rose-700/70',
        tick: 'bg-rose-300/90 dark:bg-rose-700/80',
      };
    }
    if (root === 'cuenta') {
      return {
        border: 'border-l-4 border-l-cyan-500',
        icon: 'text-cyan-600 dark:text-cyan-400',
        guide: 'border-cyan-300/80 dark:border-cyan-700/70',
        tick: 'bg-cyan-300/90 dark:bg-cyan-700/80',
      };
    }
    return {
      border: 'border-l-4 border-l-emerald-500',
      icon: 'text-emerald-600 dark:text-emerald-400',
      guide: 'border-emerald-300/80 dark:border-emerald-700/70',
      tick: 'bg-emerald-300/90 dark:bg-emerald-700/80',
    };
  };

  const selectedRoleObj = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const normalizeSearch = (text?: string | null) =>
    (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const filteredPermissionTree = useMemo(() => {
    const q = normalizeSearch(permSearch.trim());
    if (!q) return permissionTree;

    const filterNodes = (nodes: PermissionTreeNode[]): PermissionTreeNode[] => {
      const acc: PermissionTreeNode[] = [];
      for (const n of nodes) {
        const filteredChildren = filterNodes(n.children);
        const selfMatch =
          normalizeSearch(n.title).includes(q) ||
          normalizeSearch(n.url).includes(q) ||
          normalizeSearch(n.code).includes(q);
        if (selfMatch || filteredChildren.length > 0) {
          acc.push({
            ...n,
            children: selfMatch ? n.children : filteredChildren,
          });
        }
      }
      return acc;
    };

    return filterNodes(permissionTree);
  }, [permissionTree, permSearch]);

  const filteredPermItemCount = useMemo(() => {
    const countNodes = (nodes: PermissionTreeNode[]): number =>
      nodes.reduce((sum, n) => sum + 1 + countNodes(n.children), 0);
    return countNodes(filteredPermissionTree);
  }, [filteredPermissionTree]);

  const handleFocusFilteredPermissions = () => {
    const idsToExpand = new Set<string>();
    const collect = (nodes: PermissionTreeNode[]) => {
      for (const n of nodes) {
        if (n.children.length > 0) {
          idsToExpand.add(n.menuItemId);
          collect(n.children);
        }
      }
    };
    collect(filteredPermissionTree);
    if (idsToExpand.size > 0) {
      setExpandedPermNodes((prev) => new Set([...Array.from(prev), ...Array.from(idsToExpand)]));
    }
    permTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Al escribir en el buscador, expandir automáticamente las ramas que coinciden
  useEffect(() => {
    if (!permSearch.trim()) return;
    const idsToExpand = new Set<string>();
    const collect = (nodes: PermissionTreeNode[]) => {
      for (const n of nodes) {
        if (n.children.length > 0) {
          idsToExpand.add(n.menuItemId);
          collect(n.children);
        }
      }
    };
    collect(filteredPermissionTree);
    if (idsToExpand.size > 0) {
      setExpandedPermNodes((prev) => new Set([...Array.from(prev), ...Array.from(idsToExpand)]));
    }
  }, [permSearch, filteredPermissionTree]);

  const renderPermissionNode = (
    node: PermissionTreeNode,
    depth: number,
    isLast: boolean
  ): React.ReactNode => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedPermNodes.has(node.menuItemId);
    const activeChildrenCount = node.children.filter((c) => c.canView).length;
    const NodeIcon =
      node.icon && Icons[node.icon as keyof typeof Icons]
        ? Icons[node.icon as keyof typeof Icons]
        : Icons.page;

    const isFull = node.canView && node.canCreate && node.canEdit && node.canDelete;
    const isReadOnly = node.canView && !node.canCreate && !node.canEdit && !node.canDelete;
    const isPartial = node.canView && !isFull && !isReadOnly;

    const semaphore = isFull
      ? {
          stripe: 'border-l-emerald-600',
          iconBox: 'bg-emerald-700 text-white shadow-2xs',
          badge: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300',
          dot: 'bg-emerald-500',
          label: 'Completo',
        }
      : isPartial
        ? {
            stripe: 'border-l-amber-500',
            iconBox: 'bg-amber-600 text-white shadow-2xs',
            badge: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300',
            dot: 'bg-amber-500',
            label: 'Parcial',
          }
        : isReadOnly
          ? {
              stripe: 'border-l-sky-500',
              iconBox: 'bg-sky-600 text-white shadow-2xs',
              badge: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300',
              dot: 'bg-sky-500',
              label: 'Lectura',
            }
          : {
              stripe: 'border-l-slate-300 dark:border-l-slate-600',
              iconBox: 'bg-slate-300 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
              badge: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400',
              dot: 'bg-slate-300',
              label: 'Oculto',
            };

    const isRoot = depth === 0;
    const checkboxClass =
      'h-4 w-4 rounded-[4px] border-slate-400 bg-white data-[state=checked]:border-emerald-700 data-[state=checked]:bg-emerald-700 dark:border-slate-500 dark:bg-background';

    return (
      <React.Fragment key={node.menuItemId}>
        <div
          className={`grid grid-cols-[minmax(260px,1fr)_92px_68px_64px_64px_68px] items-center border-b border-l-4 transition-colors ${
            semaphore.stripe
          } ${
            isRoot
              ? 'border-b-border/90 bg-slate-100/85 hover:bg-slate-100 dark:bg-muted/60 dark:hover:bg-muted/80'
              : 'border-b-border/55 bg-white hover:bg-emerald-50/35 dark:bg-card dark:hover:bg-muted/25'
          } ${!node.canView ? 'text-muted-foreground' : ''}`}
        >
          {/* Columna 1: Árbol jerárquico (conectores L + ícono cuadrado + título) */}
          <div
            className='relative flex min-w-0 items-center py-2 pr-3'
            style={{ paddingLeft: isRoot ? '12px' : `${depth * 26 + 16}px` }}
          >
            {/* Conector de árbol en L estilo matriz enterprise */}
            {depth > 0 && (
              <>
                <span
                  aria-hidden='true'
                  className='pointer-events-none absolute top-0 h-1/2 w-[1.5px] bg-slate-300 dark:bg-slate-600'
                  style={{ left: `${(depth - 1) * 26 + 24}px` }}
                />
                {!isLast && (
                  <span
                    aria-hidden='true'
                    className='pointer-events-none absolute bottom-0 top-1/2 w-[1.5px] bg-slate-300 dark:bg-slate-600'
                    style={{ left: `${(depth - 1) * 26 + 24}px` }}
                  />
                )}
                <span
                  aria-hidden='true'
                  className='pointer-events-none absolute top-1/2 h-[1.5px] w-3.5 -translate-y-1/2 bg-slate-300 dark:bg-slate-600'
                  style={{ left: `${(depth - 1) * 26 + 24}px` }}
                />
              </>
            )}

            {/* Botón expandir / colapsar */}
            {hasChildren ? (
              <button
                type='button'
                onClick={() => toggleExpandPerm(node.menuItemId)}
                className='mr-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10'
                aria-label={isExpanded ? 'Colapsar rama' : 'Expandir rama'}
              >
                {isExpanded ? (
                  <IconChevronDown className='h-3.5 w-3.5 text-slate-600 dark:text-slate-300' />
                ) : (
                  <IconChevronRight className='h-3.5 w-3.5 text-slate-600 dark:text-slate-300' />
                )}
              </button>
            ) : (
              <span className='mr-1.5 inline-block h-5 w-1 shrink-0' />
            )}

            {/* Ícono cuadrado sólido estilo enterprise */}
            <span
              className={`mr-2.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] transition-colors ${semaphore.iconBox}`}
            >
              {hasChildren ? (
                isExpanded ? (
                  <IconFolderOpen className='h-3.5 w-3.5' />
                ) : (
                  <IconFolder className='h-3.5 w-3.5' />
                )
              ) : (
                <NodeIcon className='h-3.5 w-3.5' />
              )}
            </span>

            {/* Título + contador compacto + ruta sutil */}
            <div className='flex min-w-0 flex-1 items-center gap-2'>
              <span
                className={`truncate ${
                  isRoot
                    ? 'text-[13.5px] font-bold text-slate-900 dark:text-foreground'
                    : 'text-[13px] font-medium text-slate-800 dark:text-foreground/90'
                }`}
                title={`${node.title} (${node.url})`}
              >
                {node.title}
              </span>
              {hasChildren && (
                <span className='shrink-0 rounded-full bg-slate-200/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200'>
                  {activeChildrenCount}/{node.children.length}
                </span>
              )}
              <span className='hidden truncate font-mono text-[10.5px] text-muted-foreground/70 xl:inline'>
                {node.url}
              </span>
            </div>
          </div>

          {/* Columna 2: Estado / Nivel semáforo */}
          <div className='flex h-full items-center justify-center border-l border-border/40 px-1.5 py-2'>
            <Badge
              variant='outline'
              className={`h-5 gap-1 px-1.5 text-[10px] font-semibold ${semaphore.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${semaphore.dot}`} />
              {semaphore.label}
            </Badge>
          </div>

          {/* Columna 3: Ver */}
          <div className='flex h-full items-center justify-center border-l border-border/40 py-2'>
            <Switch
              aria-label={`Ver ${node.title}`}
              checked={node.canView}
              onCheckedChange={(v) => toggleTreePermission(node.menuItemId, 'canView', v)}
            />
          </div>

          {/* Columna 4: Crear */}
          <div className='flex h-full items-center justify-center border-l border-border/40 py-2'>
            <Checkbox
              aria-label={`Crear en ${node.title}`}
              checked={node.canCreate}
              onCheckedChange={(v) =>
                toggleTreePermission(node.menuItemId, 'canCreate', Boolean(v))
              }
              className={checkboxClass}
            />
          </div>

          {/* Columna 5: Editar */}
          <div className='flex h-full items-center justify-center border-l border-border/40 py-2'>
            <Checkbox
              aria-label={`Editar en ${node.title}`}
              checked={node.canEdit}
              onCheckedChange={(v) =>
                toggleTreePermission(node.menuItemId, 'canEdit', Boolean(v))
              }
              className={checkboxClass}
            />
          </div>

          {/* Columna 6: Eliminar */}
          <div className='flex h-full items-center justify-center border-l border-border/40 py-2'>
            <Checkbox
              aria-label={`Eliminar en ${node.title}`}
              checked={node.canDelete}
              onCheckedChange={(v) =>
                toggleTreePermission(node.menuItemId, 'canDelete', Boolean(v))
              }
              className={checkboxClass}
            />
          </div>
        </div>

        {/* Hijos recursivos */}
        {hasChildren &&
          isExpanded &&
          node.children.map((child, idx) =>
            renderPermissionNode(child, depth + 1, idx === node.children.length - 1)
          )}
      </React.Fragment>
    );
  };

  // ============================================================================
  // RENDER RECURSIVO: ESTRUCTURA DE NAVEGACIÓN (ESTILO ENTERPRISE)
  // ============================================================================

  const renderMenuTreeNode = (
    node: MenuItemTreeNode,
    depth: number,
    isLast = true
  ) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedMenuNodes.has(node.id);
    const isRoot = depth === 0;
    const NodeIcon =
      node.icon && Icons[node.icon as keyof typeof Icons]
        ? Icons[node.icon as keyof typeof Icons]
        : Icons.page;
    const branchColor = getMenuBranchColor(node.code);

    return (
      <React.Fragment key={node.id}>
        <div
          className={`group grid grid-cols-[minmax(0,1fr)_64px_64px_156px] items-center border-b border-border/50 transition-colors ${
            isRoot
              ? 'bg-slate-50/90 hover:bg-slate-100/80 dark:bg-slate-900/50 dark:hover:bg-slate-900/80'
              : 'bg-background hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20'
          } ${!node.isActive ? 'opacity-55' : ''}`}
        >
          {/* Columna 1: Jerarquía + conectores en L + ícono + nombre */}
          <div
            className='relative flex min-w-0 items-center py-2.5 pr-3'
            style={{ paddingLeft: `${depth * 26 + 14}px` }}
          >
            {/* Conectores en L limpios para submenús */}
            {depth > 0 && (
              <>
                <span
                  aria-hidden='true'
                  className='pointer-events-none absolute top-0 h-1/2 w-[1.5px] bg-slate-300 dark:bg-slate-600'
                  style={{ left: `${(depth - 1) * 26 + 24}px` }}
                />
                {!isLast && (
                  <span
                    aria-hidden='true'
                    className='pointer-events-none absolute bottom-0 top-1/2 w-[1.5px] bg-slate-300 dark:bg-slate-600'
                    style={{ left: `${(depth - 1) * 26 + 24}px` }}
                  />
                )}
                <span
                  aria-hidden='true'
                  className='pointer-events-none absolute top-1/2 h-[1.5px] w-3.5 -translate-y-1/2 bg-slate-300 dark:bg-slate-600'
                  style={{ left: `${(depth - 1) * 26 + 24}px` }}
                />
              </>
            )}

            {/* Botón expandir / colapsar */}
            {hasChildren ? (
              <button
                type='button'
                onClick={() => toggleExpandMenu(node.id)}
                className='mr-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10'
                aria-label={isExpanded ? 'Colapsar módulo' : 'Expandir módulo'}
              >
                {isExpanded ? (
                  <IconChevronDown className='h-3.5 w-3.5 text-slate-600 dark:text-slate-300' />
                ) : (
                  <IconChevronRight className='h-3.5 w-3.5 text-slate-600 dark:text-slate-300' />
                )}
              </button>
            ) : (
              <span className='mr-1.5 inline-block h-5 w-1 shrink-0' />
            )}

            {/* Ícono cuadrado con acento del módulo */}
            <span
              className={`mr-2.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border bg-background shadow-2xs ${branchColor.border}`}
            >
              <NodeIcon className={`h-3.5 w-3.5 ${branchColor.icon}`} />
            </span>

            {/* Título + conteo de submenús + ruta */}
            <div className='min-w-0 flex-1'>
              <div className='flex flex-wrap items-center gap-1.5'>
                <span
                  className={`truncate ${
                    isRoot
                      ? 'text-[13.5px] font-bold text-slate-900 dark:text-foreground'
                      : 'text-[13px] font-medium text-slate-800 dark:text-foreground/90'
                  }`}
                >
                  {node.title}
                </span>
                {hasChildren && (
                  <span className='shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'>
                    {node.children.length}{' '}
                    {node.children.length === 1 ? 'submenú' : 'submenús'}
                  </span>
                )}
              </div>
              <p className='truncate font-mono text-[10.5px] text-muted-foreground/80'>
                {node.url}
              </p>
            </div>
          </div>

          {/* Columna 2: Orden */}
          <div className='flex h-full items-center justify-center border-l border-border/40 text-xs font-mono text-muted-foreground'>
            {node.sortOrder}
          </div>

          {/* Columna 3: Visible */}
          <div className='flex h-full items-center justify-center border-l border-border/40'>
            <Switch
              aria-label={`Visibilidad de ${node.title}`}
              checked={node.isActive}
              onCheckedChange={() => handleToggleMenuActive(node)}
            />
          </div>

          {/* Columna 4: Acciones */}
          <div className='flex h-full items-center justify-end gap-1 border-l border-border/40 px-2.5'>
            <Button
              type='button'
              size='sm'
              variant='outline'
              className='h-7 px-2 text-[11px] font-medium'
              onClick={() => handlePrepareChildItem(node)}
              title={`Agregar un submenú dentro de ${node.title}`}
            >
              <IconPlus className='mr-1 h-3 w-3' />
              Submenú
            </Button>
            <Button
              type='button'
              size='sm'
              variant='outline'
              className='h-7 w-7 p-0'
              onClick={() => handleEditMenuItem(node)}
              title={`Editar ${node.title}`}
            >
              <IconEdit className='h-3.5 w-3.5' />
            </Button>
            <Button
              type='button'
              size='sm'
              variant='destructive'
              className='h-7 w-7 p-0'
              onClick={() => handleDeleteMenuItem(node)}
              title={`Eliminar ${node.title}`}
            >
              <IconTrash className='h-3.5 w-3.5' />
            </Button>
          </div>
        </div>

        {hasChildren &&
          isExpanded &&
          node.children.map((child, idx) =>
            renderMenuTreeNode(child, depth + 1, idx === node.children.length - 1)
          )}
      </React.Fragment>
    );
  };

  return (
    <div className='space-y-6 p-4 md:p-6'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconShield className='h-4 w-4' />
          </span>
          <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
            Menú Dinámico, Roles y Permisos (Vista en Árbol)
          </h1>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <Button
            variant='outline'
            size='sm'
            onClick={loadAll}
            disabled={loading}
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3 text-xs font-medium hover:bg-emerald-50/70'
          >
            <IconRefresh className='h-4 w-4' />
            Recargar
          </Button>
        </div>
      </div>

      {/* Mensaje de estado */}
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <span className='flex items-center gap-2'>
            {feedback.type === 'success' ? (
              <IconCheck className='h-4 w-4' />
            ) : (
              <IconX className='h-4 w-4' />
            )}
            {feedback.text}
          </span>
          <button type='button' onClick={() => setFeedback(null)} className='opacity-70 hover:opacity-100'>
            <IconX className='h-4 w-4' />
          </button>
        </div>
      )}

      {/* Métricas rápidas */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Roles Configurados
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {roles.length}
          </p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
            Opciones de Menú
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
            {menuItems.length}
          </p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Usuarios Gestionados
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {usersData.length}
          </p>
        </div>
      </div>

      <Tabs defaultValue='permissions' className='space-y-4'>
        <TabsList className='grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-emerald-950/10 bg-white p-1 shadow-xs md:w-auto md:grid-cols-4'>
          <TabsTrigger value='permissions' className='gap-1.5 rounded-lg text-xs'>
            <IconKey className='h-4 w-4' /> Matriz de Permisos
          </TabsTrigger>
          <TabsTrigger value='menu' className='gap-1.5 rounded-lg text-xs'>
            <IconLayoutList className='h-4 w-4' /> Estructura del Menú
          </TabsTrigger>
          <TabsTrigger value='roles' className='gap-1.5 rounded-lg text-xs'>
            <IconShield className='h-4 w-4' /> Roles
          </TabsTrigger>
          <TabsTrigger value='users' className='gap-1.5 rounded-lg text-xs'>
            <IconUsers className='h-4 w-4' /> Usuarios y Cambio de Rol
          </TabsTrigger>
        </TabsList>

        {/* ================================================================== */}
        {/* TAB 1: ÁRBOL DE PERMISOS POR ROL                                    */}
        {/* ================================================================== */}
        <TabsContent value='permissions'>
          <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
            <CardHeader className='space-y-4'>
              <div className='flex flex-col justify-between gap-4 md:flex-row md:items-center'>
                <div>
                  <CardTitle className='text-lg'>Permisos por Rol</CardTitle>
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  <select
                    className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm font-medium sm:w-auto sm:min-w-[220px]'
                    value={selectedRoleId}
                    onChange={(e) => setSelectedRoleId(e.target.value)}
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </select>
                  <Button size='sm' onClick={handleSavePermissions} disabled={savingMatrix || loadingMatrix}>
                    <IconCheck className='mr-1.5 h-4 w-4' />
                    {savingMatrix ? 'Guardando...' : 'Guardar Permisos'}
                  </Button>
                </div>
              </div>

              {/* Barra rápida de árbol + buscador + presets */}
              <div className='flex flex-wrap items-center justify-between gap-2.5 border-t pt-3'>
                <div className='flex flex-wrap items-center gap-2'>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleFocusFilteredPermissions();
                    }}
                    className='flex items-center gap-1.5'
                  >
                    <div className='relative w-56 sm:w-64'>
                      <IconSearch className='pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground' />
                      <Input
                        type='text'
                        name='perm-tree-filter'
                        autoComplete='off'
                        value={permSearch}
                        onChange={(e) => setPermSearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setPermSearch('');
                        }}
                        placeholder='Buscar módulo o submenú...'
                        className='h-9 border-slate-200 bg-white pl-8 pr-8 text-xs'
                      />
                      {permSearch && (
                        <button
                          type='button'
                          onClick={() => setPermSearch('')}
                          aria-label='Limpiar búsqueda'
                          title='Limpiar búsqueda'
                          className='absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                        >
                          <IconX className='h-3.5 w-3.5' />
                        </button>
                      )}
                    </div>
                    <Button
                      type='submit'
                      size='sm'
                      className='h-9 gap-1.5 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800'
                    >
                      <IconSearch className='h-3.5 w-3.5' />
                      Buscar
                    </Button>
                  </form>

                  {permSearch.trim() && (
                    <Badge
                      variant='outline'
                      className={`h-6 px-2 text-[11px] font-semibold ${
                        filteredPermissionTree.length > 0
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'border-amber-300 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {filteredPermissionTree.length > 0
                        ? `${filteredPermissionTree.length} módulo(s) · ${filteredPermItemCount} ítem(s)`
                        : 'Sin resultados'}
                    </Badge>
                  )}

                  <Button size='sm' variant='outline' className='h-8 text-xs' onClick={expandAllPerms}>
                    Expandir todo
                  </Button>
                  <Button size='sm' variant='outline' className='h-8 text-xs' onClick={collapseAllPerms}>
                    Colapsar todo
                  </Button>
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  <Button size='sm' variant='outline' className='h-8 text-xs' onClick={() => applyPresetToMatrix('all')}>
                    Marcar todo
                  </Button>
                  <Button size='sm' variant='outline' className='h-8 text-xs' onClick={() => applyPresetToMatrix('readonly')}>
                    Solo lectura
                  </Button>
                  <Button size='sm' variant='outline' className='h-8 text-xs' onClick={() => applyPresetToMatrix('none')}>
                    Limpiar todo
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className='pt-0'>
              {loadingMatrix ? (
                <div className='py-10 text-center text-sm text-muted-foreground'>
                  Cargando matriz de permisos...
                </div>
              ) : (
                <div
                  ref={permTableRef}
                  className='overflow-x-auto rounded-xl border border-border bg-white shadow-xs dark:bg-card'
                >
                  {permSearch.trim() && (
                    <div className='flex items-center justify-between border-b border-emerald-200/70 bg-emerald-50/70 px-4 py-1.5 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'>
                      <span>
                        Filtrando por <strong>&ldquo;{permSearch.trim()}&rdquo;</strong> —{' '}
                        {filteredPermissionTree.length} módulo(s) ({filteredPermItemCount} permisos)
                      </span>
                      <button
                        type='button'
                        onClick={() => setPermSearch('')}
                        className='font-semibold text-emerald-700 underline-offset-2 hover:underline'
                      >
                        Ver todos
                      </button>
                    </div>
                  )}
                  <div className='border-b border-emerald-950/5 bg-slate-50/90 px-3 py-1.5 text-[11px] font-medium text-slate-600 md:hidden'>Desliza horizontalmente para ver todas las columnas de permisos →</div><div className='min-w-[620px]'>
                    {/* Encabezado de matriz estilo enterprise */}
                    <div className='grid grid-cols-[minmax(260px,1fr)_92px_68px_64px_64px_68px] items-center border-b-2 border-border bg-slate-50/95 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:bg-muted/80 dark:text-muted-foreground'>
                      <div className='flex items-center gap-2 px-4 py-2.5'>
                        <span>
                          Permisos para:{' '}
                          <span className='text-emerald-700 dark:text-emerald-400'>
                            {selectedRoleObj?.name || 'Rol seleccionado'}
                          </span>
                        </span>
                      </div>
                      <div className='border-l border-border/50 py-2.5 text-center'>Nivel</div>
                      <div className='border-l border-border/50 py-2.5 text-center'>Ver</div>
                      <div className='border-l border-border/50 py-2.5 text-center'>Crear</div>
                      <div className='border-l border-border/50 py-2.5 text-center'>Editar</div>
                      <div className='border-l border-border/50 py-2.5 text-center'>Eliminar</div>
                    </div>

                    {/* Filas del árbol de permisos */}
                    {filteredPermissionTree.length === 0 ? (
                      <div className='py-10 text-center text-xs text-muted-foreground'>
                        No se encontraron módulos ni submenús para &ldquo;{permSearch}&rdquo;.
                      </div>
                    ) : (
                      <div>
                        {filteredPermissionTree.map((rootNode, idx) =>
                          renderPermissionNode(
                            rootNode,
                            0,
                            idx === filteredPermissionTree.length - 1
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ================================================================== */}
        {/* TAB 2: ESTRUCTURA DEL MENÚ DE NAVEGACIÓN                            */}
        {/* ================================================================== */}
        <TabsContent value='menu' className='grid grid-cols-1 gap-6 lg:grid-cols-3'>
          <Card className='lg:col-span-1'>
            <CardHeader>
              <CardTitle className='text-lg'>
                {editingMenuId ? 'Editar Opción de Menú' : 'Nueva Opción de Menú'}
              </CardTitle>
              <CardDescription>
                Crea módulos principales o agrega submenús internos pulsando{' '}
                <strong>+ Submenú</strong> en cualquier módulo.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveMenuItem} className='space-y-3.5'>
                <div className='space-y-1'>
                  <Label htmlFor='menu-parent'>Ubicación / Módulo principal</Label>
                  <select
                    id='menu-parent'
                    className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm'
                    value={menuForm.parentId}
                    onChange={(e) => setMenuForm({ ...menuForm, parentId: e.target.value })}
                  >
                    <option value=''>Módulo principal (nivel raíz)</option>
                    {parentOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        Dentro de: {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className='space-y-1'>
                  <Label htmlFor='menu-title'>Nombre visible</Label>
                  <Input
                    id='menu-title'
                    placeholder='Ej: Reporte de Ventas'
                    value={menuForm.title}
                    onChange={(e) => setMenuForm({ ...menuForm, title: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-1'>
                  <Label htmlFor='menu-code'>Código identificador</Label>
                  <Input
                    id='menu-code'
                    placeholder='Ej: reportes.ventas'
                    value={menuForm.code}
                    onChange={(e) => setMenuForm({ ...menuForm, code: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-1'>
                  <Label htmlFor='menu-url'>Ruta de acceso (URL)</Label>
                  <Input
                    id='menu-url'
                    placeholder='/dashboard/...'
                    value={menuForm.url}
                    onChange={(e) => setMenuForm({ ...menuForm, url: e.target.value })}
                    required
                  />
                </div>
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
                  <div className='col-span-2 space-y-1'>
                    <Label htmlFor='menu-icon'>Ícono</Label>
                    <div className='flex items-center gap-2'>
                      {(() => {
                        const PreviewIcon =
                          menuForm.icon && Icons[menuForm.icon as keyof typeof Icons]
                            ? Icons[menuForm.icon as keyof typeof Icons]
                            : Icons.page;
                        return (
                          <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-emerald-50 text-emerald-700'>
                            <PreviewIcon className='h-4 w-4' />
                          </span>
                        );
                      })()}
                      <select
                        id='menu-icon'
                        className='flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm'
                        value={menuForm.icon}
                        onChange={(e) => setMenuForm({ ...menuForm, icon: e.target.value })}
                      >
                        {AVAILABLE_ICONS.map((iconName) => (
                          <option key={iconName} value={iconName}>
                            {getIconDisplayLabel(iconName)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className='col-span-1 space-y-1'>
                    <Label htmlFor='menu-order'>Orden</Label>
                    <Input
                      id='menu-order'
                      type='number'
                      value={menuForm.sortOrder}
                      onChange={(e) => setMenuForm({ ...menuForm, sortOrder: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className='flex items-center justify-between rounded-md border p-3'>
                  <Label htmlFor='menu-active' className='cursor-pointer'>
                    Visible en el menú
                  </Label>
                  <Switch
                    id='menu-active'
                    checked={menuForm.isActive}
                    onCheckedChange={(v) => setMenuForm({ ...menuForm, isActive: v })}
                  />
                </div>
                <div className='flex gap-2'>
                  <Button type='submit' className='flex-1' disabled={savingMenu}>
                    <IconPlus className='mr-1.5 h-4 w-4' />
                    {savingMenu ? 'Guardando...' : editingMenuId ? 'Guardar cambios' : 'Agregar al Menú'}
                  </Button>
                  {(editingMenuId || menuForm.parentId) && (
                    <Button type='button' variant='outline' onClick={resetMenuForm}>
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className='lg:col-span-2'>
            <CardHeader className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
              <div>
                <CardTitle className='text-lg'>Estructura de Navegación</CardTitle>
                <CardDescription>
                  Organiza los módulos principales, submenús y visibilidad de la barra lateral.
                </CardDescription>
              </div>
              <div className='flex gap-2'>
                <Button size='sm' variant='outline' onClick={expandAllMenus}>
                  Expandir todo
                </Button>
                <Button size='sm' variant='outline' onClick={collapseAllMenus}>
                  Colapsar todo
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className='overflow-x-auto rounded-xl border border-border/70 bg-background shadow-2xs [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]'>
                <div className='border-b border-emerald-950/5 bg-slate-50/90 px-3 py-1.5 text-[11px] font-medium text-slate-600 md:hidden'>Desliza horizontalmente para ver las acciones del menú →</div><div className='min-w-[540px]'>
                  {/* Encabezado sticky estilo enterprise */}
                  <div className='sticky top-0 z-10 grid grid-cols-[minmax(0,1fr)_64px_64px_156px] items-center border-b border-border bg-slate-100/95 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-800/95 dark:text-slate-300'>
                    <div className='px-4 py-2.5'>Módulo / Submenú</div>
                    <div className='border-l border-border/60 py-2.5 text-center'>Orden</div>
                    <div className='border-l border-border/60 py-2.5 text-center'>Visible</div>
                    <div className='border-l border-border/60 px-3 py-2.5 text-right'>Acciones</div>
                  </div>
                  <div className='max-h-[600px] overflow-y-auto'>
                    {menuTree.map((rootNode, idx) =>
                      renderMenuTreeNode(rootNode, 0, idx === menuTree.length - 1)
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ================================================================== */}
        {/* TAB 3: ROLES                                                        */}
        {/* ================================================================== */}
        <TabsContent value='roles' className='grid grid-cols-1 gap-6 lg:grid-cols-3'>
          <Card className='lg:col-span-1'>
            <CardHeader>
              <CardTitle className='text-lg'>
                {editingRoleId ? 'Editar Rol' : 'Crear Nuevo Rol'}
              </CardTitle>
              <CardDescription>
                {editingRoleId
                  ? 'Modifica el nombre, descripción o estado del rol.'
                  : 'Agrega un nuevo rol dinámico y opcionalmente clona permisos existentes.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveRole} className='space-y-4'>
                <div className='space-y-1.5'>
                  <Label htmlFor='role-code'>Código único</Label>
                  <Input
                    id='role-code'
                    placeholder='Ej: SUPERVISOR_BODEGA'
                    value={roleForm.code}
                    onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='role-name'>Nombre del Rol</Label>
                  <Input
                    id='role-name'
                    placeholder='Ej: Supervisor de Bodega'
                    value={roleForm.name}
                    onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='role-desc'>Descripción</Label>
                  <Input
                    id='role-desc'
                    placeholder='¿Qué áreas maneja este rol?'
                    value={roleForm.description}
                    onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  />
                </div>
                {!editingRoleId && (
                  <div className='space-y-1.5'>
                    <Label htmlFor='role-clone'>Clonar permisos desde (opcional)</Label>
                    <select
                      id='role-clone'
                      className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm'
                      value={roleForm.cloneFromRoleId}
                      onChange={(e) => setRoleForm({ ...roleForm, cloneFromRoleId: e.target.value })}
                    >
                      <option value=''>Solo acceso básico (Dashboard + Cuenta)</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          Copiar permisos de: {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className='flex items-center justify-between rounded-md border p-3'>
                  <Label htmlFor='role-active' className='cursor-pointer'>
                    Rol activo
                  </Label>
                  <Switch
                    id='role-active'
                    checked={roleForm.isActive}
                    onCheckedChange={(v) => setRoleForm({ ...roleForm, isActive: v })}
                  />
                </div>
                <div className='flex gap-2'>
                  <Button type='submit' className='flex-1' disabled={savingRole}>
                    <IconPlus className='mr-1.5 h-4 w-4' />
                    {savingRole ? 'Guardando...' : editingRoleId ? 'Actualizar Rol' : 'Crear Rol'}
                  </Button>
                  {editingRoleId && (
                    <Button type='button' variant='outline' onClick={resetRoleForm}>
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className='lg:col-span-2'>
            <CardHeader>
              <CardTitle className='text-lg'>Roles Configurados</CardTitle>
              <CardDescription>
                Haz clic en <strong>Probar menú</strong> en cualquier rol para ver el menú lateral cambiar al instante.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-3'>
              {roles.map((role) => {
                const isCurrentPreview = activeRole?.id === role.id;
                return (
                  <div
                    key={role.id}
                    className={`flex flex-col justify-between gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center ${
                      isCurrentPreview ? 'border-emerald-500 bg-emerald-50/40' : ''
                    }`}
                  >
                    <div className='space-y-1'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <span className='font-semibold'>{role.name}</span>
                        <Badge variant='secondary' className='font-mono text-xs'>
                          {role.code}
                        </Badge>
                        {role.isSystem && (
                          <Badge className='bg-emerald-600 text-xs text-white'>Sistema</Badge>
                        )}
                        {!role.isActive && (
                          <Badge variant='destructive' className='text-xs'>
                            Inactivo
                          </Badge>
                        )}
                      </div>
                      {role.description && (
                        <p className='text-xs text-muted-foreground'>{role.description}</p>
                      )}
                      <div className='flex gap-3 text-xs text-muted-foreground'>
                        <span>Menús visibles: <strong>{role.visibleMenusCount ?? 0}</strong></span>
                        <span>Usuarios asignados: <strong>{role.assignedUsersCount ?? 0}</strong></span>
                      </div>
                    </div>

                    <div className='flex flex-wrap items-center gap-2'>
                      <Button
                        size='sm'
                        variant={isCurrentPreview ? 'default' : 'outline'}
                        onClick={() => switchActiveRole(role.id)}
                      >
                        {isCurrentPreview ? 'Viendo este rol' : 'Probar menú'}
                      </Button>
                      <Button size='sm' variant='outline' onClick={() => handleEditRole(role)}>
                        <IconEdit className='h-4 w-4' />
                      </Button>
                      {!role.isSystem && (
                        <Button
                          size='sm'
                          variant='destructive'
                          onClick={() => handleDeleteRole(role)}
                        >
                          <IconTrash className='h-4 w-4' />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ================================================================== */}
        {/* TAB 4: USUARIOS Y CAMBIO DE ROL                                     */}
        {/* ================================================================== */}
        <TabsContent value='users' className='space-y-6'>
          <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
            <CardHeader>
              <CardTitle className='text-lg'>Vincular o Cambiar Rol de un Usuario</CardTitle>
              <CardDescription>
                Asigna uno o varios roles operativos a cada usuario del sistema.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAssignNewUserEmail} className='flex flex-col gap-3 sm:flex-row'>
                <Input
                  placeholder='Email o usuario el sistema (ej: operario@frutossecos.local)'
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className='flex-1'
                />
                <select
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm sm:w-auto sm:min-w-[200px]'
                  value={newUserRoleId}
                  onChange={(e) => setNewUserRoleId(e.target.value)}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <Button type='submit' disabled={Boolean(savingUserEmail)}>
                  Asignar Rol
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs'>
            <CardHeader className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
              <div>
                <CardTitle className='text-lg'>Usuarios Registrados y Roles Asignados</CardTitle>
                <CardDescription>
                  Crea, edita, elimina usuarios y cambia sus roles de menú dinámico al instante.
                </CardDescription>
              </div>
              <div className='flex flex-wrap items-center gap-2'>
                <div className='relative w-full sm:w-64'>
                  <IconSearch className='pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400' />
                  <Input
                    placeholder='Buscar usuario o rol...'
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    className='h-9 border-slate-200 bg-white pl-8 pr-8 text-xs'
                  />
                  {userSearchQuery && (
                    <button
                      type='button'
                      onClick={() => setUserSearchQuery('')}
                      aria-label='Limpiar búsqueda'
                      className='absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700'
                    >
                      <IconX className='h-3.5 w-3.5' />
                    </button>
                  )}
                </div>
                <Button
                  type='button'
                  size='sm'
                  onClick={() => loadAll()}
                  className='h-9 gap-1.5 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800'
                >
                  <IconSearch className='h-3.5 w-3.5' />
                  Buscar
                </Button>
                <Button
                  type='button'
                  size='sm'
                  onClick={handleOpenCreateUser}
                  className='bg-emerald-600 text-white hover:bg-emerald-700'
                >
                  <IconUserPlus className='mr-1.5 h-4 w-4' />
                  Crear Usuario
                </Button>
              </div>
            </CardHeader>
            <CardContent className='space-y-4'>
              {filteredUsersData.length === 0 ? (
                <div className='py-6 text-center text-sm text-muted-foreground'>
                  No se encontraron usuarios con ese criterio.
                </div>
              ) : (
                filteredUsersData.map((u) => {
                  const draftIds = userRoleDrafts[u.email] || [];
                  const protectedUser = isProtectedUser(u.email);
                  const displayName =
                    u.email.toLowerCase() === 'administrator' &&
                    (!u.fullName || u.fullName.toLowerCase() === 'test update')
                      ? 'Administrador'
                      : u.fullName || u.email;

                  return (
                    <div key={u.email} className='space-y-3 rounded-lg border p-4'>
                      <div className='flex flex-col justify-between gap-2 sm:flex-row sm:items-center'>
                        <div>
                          <div className='flex flex-wrap items-center gap-2'>
                            <p className='font-semibold'>{displayName}</p>
                            {protectedUser && (
                              <Badge variant='secondary' className='text-[10px]'>
                                Sistema
                              </Badge>
                            )}
                          </div>
                          <p className='font-mono text-xs text-muted-foreground'>{u.email}</p>
                        </div>
                        <div className='flex flex-wrap items-center gap-1.5'>
                          <Button
                            type='button'
                            size='sm'
                            variant='outline'
                            onClick={() => handleOpenEditUser(u.email)}
                            disabled={loadingUserForEdit === u.email}
                            title='Editar datos del usuario'
                          >
                            <IconEdit className='mr-1 h-3.5 w-3.5' />
                            {loadingUserForEdit === u.email ? 'Cargando...' : 'Editar'}
                          </Button>
                          {!protectedUser && (
                            <Button
                              type='button'
                              size='sm'
                              variant='destructive'
                              onClick={() => {
                                setDeleteUserTarget(u);
                                setDeleteUserConfirmEmail('');
                              }}
                              title='Eliminar usuario'
                            >
                              <IconTrash className='mr-1 h-3.5 w-3.5' />
                              Eliminar
                            </Button>
                          )}
                          <Button
                            size='sm'
                            onClick={() => handleSaveUserRoles(u.email)}
                            disabled={savingUserEmail === u.email}
                          >
                            <IconCheck className='mr-1.5 h-4 w-4' />
                            {savingUserEmail === u.email ? 'Guardando...' : 'Guardar Roles'}
                          </Button>
                        </div>
                      </div>
                      <div className='flex flex-wrap gap-3'>
                        {roles
                          .filter((r) => r.isActive)
                          .map((role) => {
                            const checked = draftIds.includes(role.id);
                            return (
                              <label
                                key={role.id}
                                className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition ${
                                  checked ? 'border-emerald-500 bg-emerald-50 font-medium' : 'hover:bg-muted/40'
                                }`}
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={(v) =>
                                    toggleUserRoleDraft(u.email, role.id, Boolean(v))
                                  }
                                />
                                <span>{role.name}</span>
                              </label>
                            );
                          })}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal Crear / Editar Usuario desde Menú Dinámico */}
      <Dialog open={userFormOpen} onOpenChange={setUserFormOpen}>
        <DialogContent className='max-h-[90vh] max-w-4xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>
              {userFormMode === 'create' ? 'Crear Nuevo Usuario' : 'Editar Usuario'}
            </DialogTitle>
            <DialogDescription>
              {userFormMode === 'create'
                ? 'Crea un nuevo usuario en el sistema y luego asígnale sus roles RBAC.'
                : `Modifica la información de ${editingUserRecord?.email || ''}.`}
            </DialogDescription>
          </DialogHeader>
          <UserForm
            key={editingUserRecord ? `${userFormMode}-${editingUserRecord.name || editingUserRecord.email}` : `create-${userFormOpen}`}
            user={editingUserRecord}
            onSubmit={handleUserCrudSubmit}
            onCancel={() => {
              setUserFormOpen(false);
              setEditingUserRecord(null);
            }}
            mode={userFormMode}
          />
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar Usuario con confirmación por correo */}
      <Dialog
        open={Boolean(deleteUserTarget)}
        onOpenChange={(open) => !open && setDeleteUserTarget(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='text-red-700'>Eliminar Usuario</DialogTitle>
            <DialogDescription>
              Esta acción eliminará el usuario <strong>{deleteUserTarget?.email}</strong> en
              el sistema. Escribe el correo exacto para confirmar:
            </DialogDescription>
          </DialogHeader>
          {deleteUserTarget && (
            <div className='space-y-2 py-1'>
              <div className='rounded-md border border-red-200 bg-red-50/70 p-2 text-xs text-red-900'>
                Confirmar correo:{' '}
                <span className='select-all font-mono font-bold'>{deleteUserTarget.email}</span>
              </div>
              <Input
                placeholder={deleteUserTarget.email}
                value={deleteUserConfirmEmail}
                onChange={(e) => setDeleteUserConfirmEmail(e.target.value)}
                autoComplete='off'
              />
            </div>
          )}
          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              variant='outline'
              onClick={() => setDeleteUserTarget(null)}
              disabled={deletingUser}
            >
              Cancelar
            </Button>
            <Button
              variant='destructive'
              onClick={handleConfirmDeleteUser}
              disabled={
                deletingUser ||
                !deleteUserTarget ||
                deleteUserConfirmEmail.trim() !== deleteUserTarget.email
              }
            >
              <IconTrash className='mr-1.5 h-4 w-4' />
              {deletingUser ? 'Eliminando...' : 'Confirmar Eliminación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal corporativo de confirmación para eliminar roles o ítems del menú */}
      <Dialog
        open={Boolean(pendingConfirmAction)}
        onOpenChange={(open) => !open && !confirmingAction && setPendingConfirmAction(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='text-red-700'>
              {pendingConfirmAction?.title || 'Confirmar acción'}
            </DialogTitle>
            <DialogDescription>{pendingConfirmAction?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              variant='outline'
              onClick={() => setPendingConfirmAction(null)}
              disabled={confirmingAction}
            >
              Cancelar
            </Button>
            <Button
              variant='destructive'
              disabled={confirmingAction}
              onClick={async () => {
                if (!pendingConfirmAction) return;
                setConfirmingAction(true);
                try {
                  await pendingConfirmAction.onConfirm();
                  setPendingConfirmAction(null);
                } finally {
                  setConfirmingAction(false);
                }
              }}
            >
              <IconTrash className='mr-1.5 h-4 w-4' />
              {confirmingAction ? 'Eliminando...' : 'Confirmar Eliminación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
