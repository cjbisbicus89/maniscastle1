'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  rbacMenuApi,
  type DynamicMenuNode,
  type EffectivePermission,
  type MyMenuResponse,
} from '@/services/api/rbac-menu.api';
import { useAuth } from '@/features/auth/hooks/useAuth';

export const ACTIVE_ROLE_STORAGE_KEY = 'erp_active_role_id';
export const RBAC_MENU_EVENT = 'rbac-menu-updated';
export const RBAC_MENU_QUERY_KEY = 'rbac-my-menu';

export function notifyRbacMenuUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(RBAC_MENU_EVENT));
  }
}

interface FlatMenuPermission {
  url: string;
  code: string;
  title: string;
  permissions: EffectivePermission;
}

function flattenMenuNodes(nodes: DynamicMenuNode[], acc: FlatMenuPermission[] = []): FlatMenuPermission[] {
  for (const node of nodes) {
    if (node.url && node.url !== '#') {
      const cleanUrl = node.url.split('?')[0];
      acc.push({
        url: cleanUrl,
        code: node.code,
        title: node.title,
        permissions: node.permissions,
      });
    }
    if (node.items?.length) {
      flattenMenuNodes(node.items, acc);
    }
  }
  return acc;
}

/**
 * Rutas base siempre accesibles para cualquier usuario autenticado.
 */
const ALWAYS_ALLOWED_PATHS = [
  '/dashboard',
  '/dashboard/overview',
  '/dashboard/profile',
  '/dashboard/notifications',
];

export function useDynamicMenu() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeRoleId, setActiveRoleId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(ACTIVE_ROLE_STORAGE_KEY);
  });

  const query = useQuery<MyMenuResponse>({
    queryKey: [RBAC_MENU_QUERY_KEY, user?.email || 'default', activeRoleId],
    queryFn: () =>
      rbacMenuApi.getMyMenu({
        roleId: activeRoleId,
      }),
    enabled: Boolean(user),
    staleTime: 30 * 1000,
    retry: 1,
  });

  const switchActiveRole = useCallback(
    (roleId: string | null) => {
      if (typeof window !== 'undefined') {
        if (roleId) {
          localStorage.setItem(ACTIVE_ROLE_STORAGE_KEY, roleId);
        } else {
          localStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY);
        }
      }
      setActiveRoleId(roleId);
      queryClient.invalidateQueries({ queryKey: [RBAC_MENU_QUERY_KEY] });
      notifyRbacMenuUpdated();
    },
    [queryClient]
  );

  useEffect(() => {
    const handler = () => {
      const stored =
        typeof window !== 'undefined' ? localStorage.getItem(ACTIVE_ROLE_STORAGE_KEY) : null;
      setActiveRoleId(stored);
      queryClient.invalidateQueries({ queryKey: [RBAC_MENU_QUERY_KEY] });
    };
    window.addEventListener(RBAC_MENU_EVENT, handler);
    return () => window.removeEventListener(RBAC_MENU_EVENT, handler);
  }, [queryClient]);

  const flatPermissions = useMemo(
    () => flattenMenuNodes(query.data?.menu ?? []),
    [query.data?.menu]
  );

  const getPermissionForPath = useCallback(
    (pathname: string | null): EffectivePermission | null => {
      if (!pathname) return null;
      const clean = pathname.split('?')[0].replace(/\/+$/, '') || '/';

      // Buscar la coincidencia más específica (URL más larga primero)
      const sorted = [...flatPermissions].sort((a, b) => b.url.length - a.url.length);

      for (const item of sorted) {
        const base = item.url.replace(/\/+$/, '');
        if (clean === base || clean.startsWith(`${base}/`)) {
          return item.permissions;
        }
        // También permitir subrutas hermanas bajo el mismo submódulo (ej. /compras/ordenes/nueva si tiene /compras/ordenes/listado)
        if (base.endsWith('/listado')) {
          const sectionBase = base.slice(0, -'/listado'.length);
          if (clean === sectionBase || clean.startsWith(`${sectionBase}/`)) {
            return item.permissions;
          }
        }
      }
      return null;
    },
    [flatPermissions]
  );

  const canAccessPath = useCallback(
    (pathname: string | null): boolean => {
      if (!pathname) return true;
      const clean = pathname.split('?')[0].replace(/\/+$/, '') || '/';
      if (ALWAYS_ALLOWED_PATHS.includes(clean) || clean.startsWith('/dashboard/profile/')) {
        return true;
      }
      const perm = getPermissionForPath(clean);
      if (!perm) return false;
      // Si intenta abrir pantallas de creación/edición/eliminación directas por URL, validar la acción correspondiente
      if (/\/(nueva|nuevo)(\/|$)/.test(clean)) return perm.canView && perm.canCreate;
      if (/\/actualizar(\/|$)/.test(clean)) return perm.canView && perm.canEdit;
      if (/\/eliminar(\/|$)/.test(clean)) return perm.canView && perm.canDelete;
      return perm.canView;
    },
    [getPermissionForPath]
  );

  return {
    menu: query.data?.menu ?? [],
    activeRole: query.data?.activeRole ?? null,
    assignedRoles: query.data?.assignedRoles ?? [],
    switchableRoles: query.data?.switchableRoles ?? [],
    isAdmin: query.data?.isAdmin ?? false,
    isLoading: query.isLoading,
    isError: query.isError,
    activeRoleId,
    switchActiveRole,
    getPermissionForPath,
    canAccessPath,
    refetch: query.refetch,
  };
}
