'use client';

/**
 * Hook for filtering navigation items
 *
 * Simplified version without Clerk RBAC.
 * Auth is handled by ERPNext via BFF (CRITICAL.md).
 */

import { useMemo } from 'react';
import type { NavItem } from '@/types';

function filterNav(items: NavItem[]): NavItem[] {
  return items
    .filter((item) => !item.hidden)
    .map((item) => {
      if (item.items && item.items.length > 0) {
        const filtered = filterNav(item.items);
        if (filtered.length === 0) {
          return null;
        }
        return { ...item, items: filtered };
      }
      return item;
    })
    .filter((item): item is NavItem => item !== null);
}

/**
 * Hook to filter navigation items
 *
 * @param items - Array of navigation items to filter
 * @returns Filtered items (shows all items, page-level AuthGuard handles protection)
 */
export function useFilteredNavItems(items: NavItem[]) {
  const filteredItems = useMemo(() => {
    return filterNav(items);
  }, [items]);

  return filteredItems;
}
