'use client';

import React, { useEffect, useMemo, useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  IconBox,
  IconCheck,
  IconChevronDown,
  IconEdit,
  IconFileSpreadsheet,
  IconPackage,
  IconPackageImport,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconAlertTriangle,
  IconBarcode,
  IconX,
} from '@tabler/icons-react';
import { QrProductLabel, QrScannerDialogButton } from '@/features/inventario/components/QrProductLabel';
import { useQueryClient } from '@tanstack/react-query';
import { exportCorporateWorkbook } from '@/lib/export-excel';
import { toast } from 'sonner';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

const UOM_LABELS_ES: Record<string, string> = {
  Kg: 'Kg — Kilogramo',
  'Nos.': 'Nos. — Unidad',
  Nos: 'Nos — Unidad',
  Unit: 'Unit — Unidad',
  Gram: 'Gram — Gramo',
  Pound: 'Pound — Libra',
  Ounce: 'Ounce — Onza',
  Box: 'Box — Caja',
  Litre: 'Litre — Litro',
  Millilitre: 'Millilitre — Mililitro',
  Milligram: 'Milligram — Miligramo',
  Quintal: 'Quintal — Quintal',
  Set: 'Set — Paquete / Set',
  Pair: 'Pair — Par',
};

const UOM_PRIORITY = [
  'Kg',
  'Nos.',
  'Nos',
  'Gram',
  'Pound',
  'Box',
  'Ounce',
  'Litre',
  'Millilitre',
  'Quintal',
  'Milligram',
  'Set',
  'Pair',
];

const COMMON_PRODUCT_NAMES = [
  'Maní Salado x 250g',
  'Maní Dulce x 500g',
  'Almendra Dulce x 1 Kg',
  'Arándanos Deshidratados x 1 Kg',
  'Uvas Pasas x 1 Kg',
  'Mixtura Frutos Secos x 500g',
  'Plátano Dulce x 500g',
  'Cereal Achocolatado x 500g',
];

interface CatalogItem {
  name: string;
  item_code: string;
  item_name: string;
  item_group: string;
  stock_uom: string;
  standard_rate: number;
  valuation_rate: number;
  is_stock_item: boolean;
  has_batch_no: boolean;
  has_expiry_date: boolean;
  disabled: boolean;
  description?: string;
  total_stock: number;
  total_stock_value: number;
  warehouses: Array<{ warehouse: string; qty: number }>;
}

interface ItemMeta {
  item_groups: Array<{ name: string; is_group: boolean }>;
  uoms: string[];
  warehouses: Array<{ name: string; warehouse_name: string; company?: string }>;
}

const EMPTY_FORM = {
  item_code: '',
  item_name: '',
  item_group: '',
  stock_uom: 'Nos',
  standard_rate: '',
  valuation_rate: '',
  is_stock_item: true,
  has_batch_no: true,
  has_expiry_date: true,
  description: '',
  opening_stock: '',
  opening_warehouse: '',
  opening_batch_expiry: '',
};

export default function CatalogoProductosPage() {
  const qc = useQueryClient();
  const { getPermissionForPath } = useDynamicMenu();
  const perm = getPermissionForPath('/dashboard/inventario/productos');
  const canCreate = Boolean(perm?.canCreate);
  const canEdit = Boolean(perm?.canEdit);

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [meta, setMeta] = useState<ItemMeta>({ item_groups: [], uoms: [], warehouses: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtros
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'IN_STOCK' | 'OUT_OF_STOCK'>('ALL');
  const [includeDisabled, setIncludeDisabled] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Modal Crear / Editar Producto
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);
  const [skuMenuOpen, setSkuMenuOpen] = useState(false);
  const [skuSearch, setSkuSearch] = useState('');
  const [nameMenuOpen, setNameMenuOpen] = useState(false);
  const [nameSearch, setNameSearch] = useState('');

  const orderedUoms = useMemo(() => {
    const visible = meta.uoms.filter((u) => u !== 'Nanohertz' || u === form.stock_uom);
    return [...visible].sort((a, b) => {
      const ia = UOM_PRIORITY.indexOf(a);
      const ib = UOM_PRIORITY.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [meta.uoms, form.stock_uom]);

  const suggestedSkus = useMemo(() => {
    const existingSet = new Set(items.map((it) => (it.item_code || '').toUpperCase()));
    const nextForPrefix = (prefix: string) => {
      let n = 1;
      while (existingSet.has(`${prefix}-${String(n).padStart(3, '0')}`)) {
        n += 1;
      }
      return `${prefix}-${String(n).padStart(3, '0')}`;
    };
    return [
      { code: nextForPrefix('PT-MANI'), label: 'Producto Terminado (Maní)' },
      { code: nextForPrefix('MP'), label: 'Materia Prima' },
      { code: nextForPrefix('ALM'), label: 'Almendras' },
      { code: nextForPrefix('ARA'), label: 'Arándanos' },
      { code: nextForPrefix('CRL'), label: 'Cereales' },
      { code: nextForPrefix('EMP'), label: 'Empaque' },
    ];
  }, [items]);

  const filteredSkuItems = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    if (!q) return items.slice(0, 25);
    return items
      .filter(
        (it) =>
          (it.item_code || '').toLowerCase().includes(q) ||
          (it.item_name || '').toLowerCase().includes(q),
      )
      .slice(0, 25);
  }, [items, skuSearch]);

  const filteredNameItems = useMemo(() => {
    const q = nameSearch.trim().toLowerCase();
    if (!q) return items.slice(0, 25);
    return items
      .filter(
        (it) =>
          (it.item_name || '').toLowerCase().includes(q) ||
          (it.item_code || '').toLowerCase().includes(q),
      )
      .slice(0, 25);
  }, [items, nameSearch]);

  // Modal Ingresar Stock
  const [stockModalItem, setStockModalItem] = useState<CatalogItem | null>(null);
  const [barcodeModalItem, setBarcodeModalItem] = useState<CatalogItem | null>(null);
  const [stockQty, setStockQty] = useState('');
  const [stockWarehouse, setStockWarehouse] = useState('');
  const [stockRate, setStockRate] = useState('');
  const [stockExpiry, setStockExpiry] = useState('');
  const [stockRemarks, setStockRemarks] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [itemsRes, metaRes] = await Promise.all([
        inventoryManagementService.getItemsCatalog({ include_disabled: includeDisabled, limit: 500 }),
        inventoryManagementService.getItemsMeta(),
      ]);

      const rawList = Array.isArray(itemsRes.data)
        ? itemsRes.data
        : Array.isArray(itemsRes.data?.data)
          ? itemsRes.data.data
          : [];
      setItems(rawList);

      if (metaRes.data) {
        setMeta({
          item_groups: (metaRes.data.item_groups || []).filter((g: any) => !g.is_group),
          uoms: metaRes.data.uoms || [],
          warehouses: metaRes.data.warehouses || [],
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Error al cargar el catálogo de productos desde el sistema');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeDisabled]);

  const normalizeText = (value: unknown) =>
    String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      await loadAll();
    }
  };

  const handleClearFilters = () => {
    setSearch('');
    setGroupFilter('ALL');
    setStockFilter('ALL');
  };

  const filteredItems = useMemo(() => {
    const q = normalizeText(search);
    return items.filter((it) => {
      if (groupFilter !== 'ALL' && it.item_group !== groupFilter) return false;
      if (stockFilter === 'IN_STOCK' && Number(it.total_stock || 0) <= 0) return false;
      if (stockFilter === 'OUT_OF_STOCK' && Number(it.total_stock || 0) > 0) return false;
      if (!q) return true;
      return [it.item_code, it.item_name, it.item_group, it.stock_uom, it.description]
        .filter(Boolean)
        .some((v) => normalizeText(v).includes(q));
    });
  }, [items, search, groupFilter, stockFilter]);

  const PAGE_SIZE = 20;
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => {
    setCurrentPage(1);
  }, [search, groupFilter, stockFilter, includeDisabled]);
  const [exportingExcel, setExportingExcel] = useState(false);

  const handleExportExcel = async () => {
    if (filteredItems.length === 0 || exportingExcel) return;
    setExportingExcel(true);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      await exportCorporateWorkbook({
        filename: `catalogo-productos-${stamp}.xlsx`,
        issuedBy: activeRole?.name || 'Inventario',
        sheets: [
          {
            sheetName: 'Catálogo Productos',
            title: 'Catálogo Oficial de Productos y Existencias',
            subtitle: `${filteredItems.length} productos visibles en catálogo`,
            columns: [
              { header: 'Código SKU', key: 'code', format: 'text', minWidth: 20 },
              { header: 'Nombre Producto', key: 'name', format: 'text', minWidth: 32 },
              { header: 'Categoría', key: 'group', format: 'center', minWidth: 20 },
              { header: 'UOM', key: 'uom', format: 'center', minWidth: 10 },
              { header: 'Stock Total', key: 'stock', format: 'number', minWidth: 14, sum: true },
              { header: 'Precio Venta COP', key: 'price', format: 'currency', minWidth: 18 },
              { header: 'Estado', key: 'status', format: 'center', minWidth: 14 },
            ],
            rows: filteredItems.map((it) => ({
              code: it.item_code || '',
              name: it.item_name || it.item_code || '',
              group: it.item_group || '',
              uom: it.stock_uom || 'Und',
              stock: Number(it.total_stock ?? 0),
              price: Number(it.standard_rate ?? 0),
              status: it.disabled ? 'Inactivo' : 'Activo',
            })),
            totalLabel: 'TOTAL EXISTENCIAS EN CATÁLOGO',
          },
        ],
      });
    } finally {
      setExportingExcel(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(
    () => filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredItems, safePage]
  );

  const stats = useMemo(() => {
    const active = items.filter((i) => !i.disabled);
    const inStock = active.filter((i) => Number(i.total_stock || 0) > 0);
    const outOfStock = active.filter((i) => i.is_stock_item && Number(i.total_stock || 0) <= 0);
    return {
      total: items.length,
      active: active.length,
      inStock: inStock.length,
      outOfStock: outOfStock.length,
    };
  }, [items]);

  const openCreateModal = () => {
    setEditingItem(null);
    const defaultGroup =
      meta.item_groups.find((g) => !g.is_group && g.name !== 'All Item Groups')?.name ||
      meta.item_groups[0]?.name ||
      '';
    const defaultUom =
      meta.uoms.find((u) => ['Unidad', 'Nos', 'Unit', 'Kg'].includes(u)) ||
      meta.uoms[0] ||
      'Nos';
    const defaultWarehouse =
      meta.warehouses.find((w) => w.name.toLowerCase().includes('sucursal'))?.name ||
      meta.warehouses[0]?.name ||
      '';
    setForm({
      ...EMPTY_FORM,
      item_group: defaultGroup,
      stock_uom: defaultUom,
      opening_warehouse: defaultWarehouse,
    });
    setFormOpen(true);
  };

  const openEditModal = (it: CatalogItem) => {
    setEditingItem(it);
    setForm({
      item_code: it.item_code,
      item_name: it.item_name,
      item_group: it.item_group,
      stock_uom: it.stock_uom,
      standard_rate: String(it.standard_rate || 0),
      valuation_rate: String(it.valuation_rate || 0),
      is_stock_item: it.is_stock_item,
      has_batch_no: it.has_batch_no,
      has_expiry_date: it.has_expiry_date,
      description: it.description || '',
      opening_stock: '',
      opening_warehouse: meta.warehouses[0]?.name || '',
      opening_batch_expiry: '',
    });
    setFormOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.item_code.trim() || !form.item_name.trim()) {
      toast.error('Código SKU y Nombre del producto son obligatorios');
      return;
    }
    if (!form.item_group) {
      toast.error('Selecciona una categoría de producto');
      return;
    }

    setSavingForm(true);
    try {
      if (editingItem) {
        await inventoryManagementService.updateCatalogItem(editingItem.item_code, {
          item_name: form.item_name.trim(),
          item_group: form.item_group,
          standard_rate: Number(form.standard_rate || 0),
          valuation_rate: Number(form.valuation_rate || 0),
          description: form.description.trim(),
        });
        toast.success(`Producto "${form.item_name}" actualizado en el sistema`);
      } else {
        const openingQty = Number(form.opening_stock || 0);
        if (openingQty > 0 && !form.opening_warehouse) {
          toast.error('Selecciona la bodega para el stock inicial');
          setSavingForm(false);
          return;
        }
        await inventoryManagementService.createCatalogItem({
          item_code: form.item_code.trim(),
          item_name: form.item_name.trim(),
          item_group: form.item_group,
          stock_uom: form.stock_uom || 'Nos',
          standard_rate: Number(form.standard_rate || 0),
          valuation_rate: Number(form.valuation_rate || 0),
          is_stock_item: form.is_stock_item,
          has_batch_no: form.is_stock_item && form.has_batch_no,
          has_expiry_date: form.is_stock_item && form.has_batch_no && form.has_expiry_date,
          description: form.description.trim() || form.item_name.trim(),
          opening_stock: openingQty > 0 ? openingQty : undefined,
          opening_warehouse: openingQty > 0 ? form.opening_warehouse : undefined,
          opening_batch_expiry: form.opening_batch_expiry || undefined,
        });
        toast.success(
          openingQty > 0
            ? `Producto "${form.item_name}" creado con ${openingQty} ${form.stock_uom} en ${form.opening_warehouse}`
            : `Producto "${form.item_name}" creado en el sistema`
        );
      }

      setFormOpen(false);
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo guardar el producto');
    } finally {
      setSavingForm(false);
    }
  };

  const openStockModal = (it: CatalogItem) => {
    setStockModalItem(it);
    setStockQty('');
    setStockWarehouse(
      it.warehouses?.[0]?.warehouse ||
        meta.warehouses.find((w) => w.name.toLowerCase().includes('sucursal'))?.name ||
        meta.warehouses[0]?.name ||
        ''
    );
    setStockRate(String(it.valuation_rate || it.standard_rate || 1));
    setStockExpiry('');
    setStockRemarks('');
  };

  const handleSaveStockEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalItem) return;
    const qty = Number(stockQty);
    if (!qty || qty <= 0) {
      toast.error('Ingresa una cantidad mayor a 0');
      return;
    }
    if (!stockWarehouse) {
      toast.error('Selecciona una bodega destino');
      return;
    }

    setSavingStock(true);
    try {
      await inventoryManagementService.adjustItemStock(stockModalItem.item_code, {
        warehouse: stockWarehouse,
        qty,
        rate: Number(stockRate || 1),
        expiry_date: stockExpiry || undefined,
        remarks: stockRemarks.trim() || undefined,
      });
      toast.success(
        `Ingreso confirmado: +${qty} ${stockModalItem.stock_uom} de ${stockModalItem.item_name} en ${stockWarehouse}`
      );
      setStockModalItem(null);
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Error al registrar el ingreso de stock');
    } finally {
      setSavingStock(false);
    }
  };

  const handleToggleDisabled = async (it: CatalogItem) => {
    try {
      const nextDisabled = it.disabled ? 0 : 1;
      await inventoryManagementService.updateCatalogItem(it.item_code, {
        disabled: nextDisabled,
      });
      toast.success(
        nextDisabled === 1
          ? `Producto ${it.item_code} desactivado`
          : `Producto ${it.item_code} reactivado`
      );
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo cambiar el estado del producto');
    }
  };

  return (
    <PageContainer scrollable={true}>
      <div className='w-full min-w-0 space-y-5'>
        {/* Cabecera ejecutiva blanca */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconPackage className='h-4 w-4' />
            </span>
            <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
              Catálogo de Productos
            </h1>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <QrScannerDialogButton onStockUpdated={loadAll} />
            <Button
              variant='outline'
              size='sm'
              onClick={handleExportExcel}
              disabled={loading || exportingExcel || filteredItems.length === 0}
              className='h-9 shrink-0 gap-1.5 whitespace-nowrap border-emerald-700/30 bg-emerald-50/60 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
            >
              <IconFileSpreadsheet className='h-4 w-4' />
              {exportingExcel ? 'Generando...' : 'Exportar Excel'}
            </Button>
            <Button
              variant='outline'
              size='sm'
              onClick={loadAll}
              disabled={loading}
              className='h-9 shrink-0 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3.5 text-xs font-medium hover:bg-emerald-50/70'
            >
              <IconRefresh className='h-4 w-4' />
              Actualizar
            </Button>
            {canCreate && (
              <Button
                size='sm'
                onClick={openCreateModal}
                className='h-9 shrink-0 gap-1.5 whitespace-nowrap bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800'
              >
                <IconPlus className='h-4 w-4' />
                Nuevo Producto
              </Button>
            )}
          </div>
        </div>

                {/* KPIs compactos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Productos en Catálogo</p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{stats.total}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>Con Existencias</p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>{stats.inStock}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>Sin Stock (0)</p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>{stats.outOfStock}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Categorías</p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{meta.item_groups.length}</p>
          </div>
        </div>

        {/* Filtros desplegables */}
        <form
          onSubmit={handleSearchSubmit}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por código SKU, nombre o categoría...'
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className='h-9 bg-white pl-9 pr-8 text-xs'
                />
                {search && (
                  <button
                    type='button'
                    onClick={() => setSearch('')}
                    title='Limpiar búsqueda'
                    className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                  >
                    <IconX className='h-3.5 w-3.5' />
                  </button>
                )}
              </div>

              <Button
                type='submit'
                size='sm'
                className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs text-white hover:bg-emerald-800'
                disabled={loading}
              >
                <IconSearch className='h-3.5 w-3.5' />
                Buscar
              </Button>
            </div>

            <FilterToggleButton
              open={showFilters}
              onToggle={() => setShowFilters((v) => !v)}
              hasSearch={Boolean(search.trim())}
              activeCount={
                (groupFilter !== 'ALL' ? 1 : 0) +
                (stockFilter !== 'ALL' ? 1 : 0) +
                (includeDisabled ? 1 : 0)
              }
              onClear={() => {
                handleClearFilters();
                setIncludeDisabled(false);
              }}
            />
          </div>

          {showFilters && (
            <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2 lg:grid-cols-3'>
              <div className='flex flex-col gap-1'>
                <span className='text-[11px] font-medium text-muted-foreground'>Categoría</span>
                <Select value={groupFilter} onValueChange={setGroupFilter}>
                  <SelectTrigger className='h-9 w-full bg-white text-xs'>
                    <SelectValue placeholder='Categoría' />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='ALL'>Todas las categorías</SelectItem>
                    {meta.item_groups.map((g) => (
                      <SelectItem key={g.name} value={g.name}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className='flex flex-col gap-1'>
                <span className='text-[11px] font-medium text-muted-foreground'>Disponibilidad</span>
                <Select value={stockFilter} onValueChange={(v) => setStockFilter(v as any)}>
                  <SelectTrigger className='h-9 w-full bg-white text-xs'>
                    <SelectValue placeholder='Disponibilidad' />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='ALL'>Todo el stock</SelectItem>
                    <SelectItem value='IN_STOCK'>Solo con stock</SelectItem>
                    <SelectItem value='OUT_OF_STOCK'>Sin stock (0)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className='flex items-end pb-1.5'>
                <label className='flex cursor-pointer items-center gap-2 text-xs text-muted-foreground'>
                  <Switch checked={includeDisabled} onCheckedChange={setIncludeDisabled} />
                  <span>Mostrar inactivos</span>
                </label>
              </div>
            </div>
          )}
        </form>

        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Tabla de Productos */}
        <div className='overflow-x-auto rounded-lg border bg-card shadow-xs'>
          <Table>
            <TableHeader className='bg-muted/40'>
              <TableRow>
                <TableHead className='text-xs uppercase'>SKU / Producto</TableHead>
                <TableHead className='text-xs uppercase'>Categoría</TableHead>
                <TableHead className='text-xs uppercase'>Unidad</TableHead>
                <TableHead className='text-right text-xs uppercase'>Precio Venta</TableHead>
                <TableHead className='text-right text-xs uppercase'>Stock Total</TableHead>
                <TableHead className='text-xs uppercase'>Trazabilidad</TableHead>
                <TableHead className='text-xs uppercase'>Estado</TableHead>
                <TableHead className='text-right text-xs uppercase'>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className='h-24 text-center text-sm text-muted-foreground'>
                    Cargando catálogo de productos desde el sistema...
                  </TableCell>
                </TableRow>
              ) : filteredItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className='h-24 text-center text-sm text-muted-foreground'>
                    <div className='flex flex-col items-center justify-center gap-2'>
                      <span>No se encontraron productos con los filtros aplicados.</span>
                      {(search.trim() || groupFilter !== 'ALL' || stockFilter !== 'ALL') && (
                        <Button type='button' variant='outline' size='sm' onClick={handleClearFilters}>
                          Ver todos los productos
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedItems.map((it) => {
                  const stockQtyNum = Number(it.total_stock || 0);
                  return (
                    <TableRow key={it.item_code} className={it.disabled ? 'opacity-60' : ''}>
                      <TableCell>
                        <div className='flex flex-col'>
                          <span className='font-semibold text-foreground'>{it.item_name}</span>
                          <span className='font-mono text-[11px] text-muted-foreground'>
                            {it.item_code}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant='secondary' className='text-[11px]'>
                          {it.item_group}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-xs'>{it.stock_uom}</TableCell>
                      <TableCell className='text-right font-mono text-sm font-medium'>
                        ${Number(it.standard_rate || 0).toLocaleString('es-CO')}
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex flex-col items-end'>
                          <span
                            className={`font-mono text-sm font-bold ${
                              stockQtyNum > 0 ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {stockQtyNum.toLocaleString('es-CO')} {it.stock_uom}
                          </span>
                          {it.warehouses && it.warehouses.length > 0 && (
                            <span className='max-w-[180px] truncate text-[10px] text-muted-foreground'>
                              {it.warehouses
                                .map((w) => `${w.warehouse.replace(' - MC', '')}: ${w.qty}`)
                                .join(' · ')}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className='inline-flex flex-nowrap items-center gap-1 whitespace-nowrap'>
                          {it.is_stock_item ? (
                            <Badge variant='outline' className='border-blue-300 bg-blue-50 text-[10px] text-blue-800'>
                              Stock
                            </Badge>
                          ) : (
                            <Badge variant='outline' className='text-[10px]'>
                              Servicio
                            </Badge>
                          )}
                          {it.has_batch_no && (
                            <Badge variant='outline' className='border-purple-300 bg-purple-50 text-[10px] text-purple-800'>
                              {it.has_expiry_date ? 'Lotes FEFO' : 'Lotes'}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {it.disabled ? (
                          <Badge variant='outline' className='border-slate-300 text-slate-600 text-[11px]'>
                            Inactivo
                          </Badge>
                        ) : (
                          <Badge variant='outline' className='border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px]'>
                            Activo
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='flex items-center justify-end gap-1.5'>
                          <Button
                            size='sm'
                            variant='outline'
                            className='h-7 gap-1 border-slate-300 bg-white px-2 text-xs text-slate-800 hover:bg-slate-50'
                            onClick={() => setBarcodeModalItem(it)}
                            title='Ver e imprimir Código de Barras (Code 128)'
                          >
                            <IconBarcode className='h-3.5 w-3.5 text-emerald-700' />
                            Barras
                          </Button>
                          {canCreate && it.is_stock_item && !it.disabled && (
                            <Button
                              size='sm'
                              variant='outline'
                              className='h-7 gap-1 px-2 text-xs text-emerald-700 hover:bg-emerald-50'
                              onClick={() => openStockModal(it)}
                              title='Registrar ingreso de stock en bodega'
                            >
                              <IconPackageImport className='h-3.5 w-3.5' />
                              + Stock
                            </Button>
                          )}
                          {canEdit && (
                            <>
                              <Button
                                size='sm'
                                variant='ghost'
                                className='h-7 px-2 text-xs'
                                onClick={() => openEditModal(it)}
                              >
                                <IconEdit className='h-3.5 w-3.5' />
                              </Button>
                              <Button
                                size='sm'
                                variant='ghost'
                                className='h-7 px-2 text-[11px] text-muted-foreground'
                                onClick={() => handleToggleDisabled(it)}
                              >
                                {it.disabled ? 'Activar' : 'Desactivar'}
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {filteredItems.length > 0 && (
          <TablePagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filteredItems.length}
            pageSize={PAGE_SIZE}
            currentCount={paginatedItems.length}
            onPageChange={setCurrentPage}
            loading={loading}
            itemLabel='productos'
          />
        )}
      </div>

      {/* Modal Crear / Editar Producto */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>
              {editingItem ? `Editar Producto: ${editingItem.item_code}` : 'Crear Nuevo Producto en el sistema'}
            </DialogTitle>
            <DialogDescription>
              {editingItem
                ? 'Actualiza nombre, categoría, precio de venta o descripción.'
                : 'El producto quedará disponible inmediatamente en Inventario, Compras, Producción, Portal de Pedidos y Ventas/POS.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveProduct} className='space-y-4'>
            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Código SKU *</Label>
                <div className='flex items-center gap-1.5'>
                  <Input
                    value={form.item_code}
                    disabled={Boolean(editingItem)}
                    onChange={(e) => setForm((f) => ({ ...f, item_code: e.target.value }))}
                    placeholder='Ej. PT-MANI-250G'
                    className='flex-1 bg-white font-mono text-sm'
                    required
                  />
                  {!editingItem && (
                    <Popover open={skuMenuOpen} onOpenChange={setSkuMenuOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          className='h-9 shrink-0 gap-1 bg-white px-2.5 text-xs'
                          title='Abrir lista desplegable de códigos SKU'
                        >
                          <IconChevronDown className='h-3.5 w-3.5 text-muted-foreground' />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align='end' className='w-72 p-2'>
                        <div className='space-y-2'>
                          <Input
                            placeholder='Buscar SKU o producto...'
                            value={skuSearch}
                            onChange={(e) => setSkuSearch(e.target.value)}
                            className='h-8 text-xs'
                          />
                          <div>
                            <div className='px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700'>
                              Códigos SKU sugeridos (libres)
                            </div>
                            <div className='space-y-0.5'>
                              {suggestedSkus.map((s) => (
                                <button
                                  key={s.code}
                                  type='button'
                                  onClick={() => {
                                    setForm((f) => ({ ...f, item_code: s.code }));
                                    setSkuMenuOpen(false);
                                  }}
                                  className='flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-emerald-50 hover:text-emerald-900'
                                >
                                  <span className='font-mono font-semibold'>{s.code}</span>
                                  <span className='text-[10px] text-muted-foreground'>{s.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className='border-t pt-1.5'>
                            <div className='px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                              SKUs registrados en el sistema ({items.length})
                            </div>
                            <div className='max-h-40 space-y-0.5 overflow-y-auto'>
                              {filteredSkuItems.map((it) => (
                                <button
                                  key={it.item_code}
                                  type='button'
                                  onClick={() => {
                                    setForm((f) => ({
                                      ...f,
                                      item_code: `${it.item_code}-NUEVO`,
                                      item_group: it.item_group || f.item_group,
                                      stock_uom:
                                        it.stock_uom && it.stock_uom !== 'Nanohertz'
                                          ? it.stock_uom
                                          : f.stock_uom,
                                    }));
                                    setSkuMenuOpen(false);
                                  }}
                                  className='flex w-full flex-col rounded-md px-2 py-1 text-left hover:bg-muted'
                                >
                                  <span className='font-mono text-xs font-medium'>{it.item_code}</span>
                                  <span className='truncate text-[10px] text-muted-foreground'>
                                    {it.item_name}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
              </div>

              <div className='space-y-1.5'>
                <Label>Nombre del Producto *</Label>
                <div className='flex items-center gap-1.5'>
                  <Input
                    value={form.item_name}
                    onChange={(e) => setForm((f) => ({ ...f, item_name: e.target.value }))}
                    placeholder='Ej. Maní Salado 250g'
                    className='flex-1 bg-white text-sm'
                    required
                  />
                  <Popover open={nameMenuOpen} onOpenChange={setNameMenuOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        className='h-9 shrink-0 gap-1 bg-white px-2.5 text-xs'
                        title='Abrir lista desplegable de nombres de productos'
                      >
                        <IconChevronDown className='h-3.5 w-3.5 text-muted-foreground' />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align='end' className='w-72 p-2'>
                      <div className='space-y-2'>
                        <Input
                          placeholder='Buscar nombre de producto...'
                          value={nameSearch}
                          onChange={(e) => setNameSearch(e.target.value)}
                          className='h-8 text-xs'
                        />
                        <div>
                          <div className='px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700'>
                            Presentaciones sugeridas
                          </div>
                          <div className='max-h-32 space-y-0.5 overflow-y-auto'>
                            {COMMON_PRODUCT_NAMES.filter(
                              (n) => !nameSearch.trim() || n.toLowerCase().includes(nameSearch.trim().toLowerCase()),
                            ).map((name) => (
                              <button
                                key={name}
                                type='button'
                                onClick={() => {
                                  setForm((f) => ({ ...f, item_name: name }));
                                  setNameMenuOpen(false);
                                }}
                                className='flex w-full items-center rounded-md px-2 py-1.5 text-left text-xs hover:bg-emerald-50 hover:text-emerald-900'
                              >
                                {name}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className='border-t pt-1.5'>
                          <div className='px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                            Catálogo actual el sistema ({items.length})
                          </div>
                          <div className='max-h-36 space-y-0.5 overflow-y-auto'>
                            {filteredNameItems.map((it) => (
                              <button
                                key={it.item_code}
                                type='button'
                                onClick={() => {
                                  setForm((f) => ({
                                    ...f,
                                    item_name: it.item_name,
                                    item_group: it.item_group || f.item_group,
                                    stock_uom:
                                      it.stock_uom && it.stock_uom !== 'Nanohertz'
                                        ? it.stock_uom
                                        : f.stock_uom,
                                  }));
                                  setNameMenuOpen(false);
                                }}
                                className='flex w-full flex-col rounded-md px-2 py-1 text-left hover:bg-muted'
                              >
                                <span className='truncate text-xs font-medium'>{it.item_name}</span>
                                <span className='font-mono text-[10px] text-muted-foreground'>
                                  {it.item_code} · {it.item_group}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>

            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Categoría (Item Group) *</Label>
                <Select
                  value={form.item_group}
                  onValueChange={(v) => setForm((f) => ({ ...f, item_group: v }))}
                >
                  <SelectTrigger className='h-9 w-full bg-white'>
                    <SelectValue placeholder='Seleccionar categoría' />
                  </SelectTrigger>
                  <SelectContent>
                    {meta.item_groups.map((g) => (
                      <SelectItem key={g.name} value={g.name}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-1.5'>
                <Label>Unidad de Medida (UOM) *</Label>
                <Select
                  value={form.stock_uom}
                  disabled={Boolean(editingItem)}
                  onValueChange={(v) => setForm((f) => ({ ...f, stock_uom: v }))}
                >
                  <SelectTrigger className='h-9 w-full bg-white'>
                    <SelectValue placeholder='Seleccionar UOM' />
                  </SelectTrigger>
                  <SelectContent className='max-h-[260px] overflow-y-auto'>
                    {orderedUoms.map((u) => (
                      <SelectItem key={u} value={u}>
                        {UOM_LABELS_ES[u] || u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Precio de Venta Estándar (COP)</Label>
                <Input
                  type='number'
                  min='0'
                  step='0.01'
                  value={form.standard_rate}
                  onChange={(e) => setForm((f) => ({ ...f, standard_rate: e.target.value }))}
                  placeholder='Ej. 8500'
                />
              </div>

              <div className='space-y-1.5'>
                <Label>Costo Unitario / Valoración (COP)</Label>
                <Input
                  type='number'
                  min='0'
                  step='0.01'
                  value={form.valuation_rate}
                  onChange={(e) => setForm((f) => ({ ...f, valuation_rate: e.target.value }))}
                  placeholder='Ej. 4200'
                />
              </div>
            </div>

            <div className='space-y-1.5'>
              <Label>Descripción</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder='Presentación, gramaje, notas...'
              />
            </div>

            {!editingItem && (
              <>
                <div className='grid grid-cols-1 gap-3 rounded-lg border bg-muted/15 p-3.5 sm:grid-cols-3'>
                  <label className='flex cursor-pointer items-center justify-between gap-2 text-xs font-medium'>
                    <span>Controlar Stock</span>
                    <Switch
                      checked={form.is_stock_item}
                      onCheckedChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          is_stock_item: v,
                          has_batch_no: v ? f.has_batch_no : false,
                          has_expiry_date: v ? f.has_expiry_date : false,
                        }))
                      }
                    />
                  </label>

                  <label className='flex cursor-pointer items-center justify-between gap-2 text-xs font-medium'>
                    <span>Manejar Lotes</span>
                    <Switch
                      disabled={!form.is_stock_item}
                      checked={form.has_batch_no}
                      onCheckedChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          has_batch_no: v,
                          has_expiry_date: v ? f.has_expiry_date : false,
                        }))
                      }
                    />
                  </label>

                  <label className='flex cursor-pointer items-center justify-between gap-2 text-xs font-medium'>
                    <span>Vencimiento FEFO</span>
                    <Switch
                      disabled={!form.is_stock_item || !form.has_batch_no}
                      checked={form.has_expiry_date}
                      onCheckedChange={(v) => setForm((f) => ({ ...f, has_expiry_date: v }))}
                    />
                  </label>
                </div>

                {form.is_stock_item && (
                  <div className='space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 dark:bg-emerald-950/20'>
                    <div>
                      <p className='text-sm font-semibold text-emerald-900 dark:text-emerald-200'>
                        Stock Inicial (Opcional)
                      </p>
                      <p className='text-xs text-muted-foreground'>
                        Si ingresas una cantidad mayor a 0, se creará automáticamente una entrada confirmada en esa bodega.
                      </p>
                    </div>
                    <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
                      <div className='space-y-1'>
                        <Label className='text-xs'>Cantidad Inicial</Label>
                        <Input
                          type='number'
                          min='0'
                          step='0.01'
                          value={form.opening_stock}
                          onChange={(e) => setForm((f) => ({ ...f, opening_stock: e.target.value }))}
                          placeholder='0'
                          className='bg-white'
                        />
                      </div>

                      <div className='space-y-1'>
                        <Label className='text-xs'>Bodega Inicial</Label>
                        <Select
                          value={form.opening_warehouse}
                          onValueChange={(v) => setForm((f) => ({ ...f, opening_warehouse: v }))}
                        >
                          <SelectTrigger className='bg-white'>
                            <SelectValue placeholder='Seleccionar bodega' />
                          </SelectTrigger>
                          <SelectContent>
                            {meta.warehouses.map((w) => (
                              <SelectItem key={w.name} value={w.name}>
                                {w.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {form.has_batch_no && (
                        <div className='space-y-1'>
                          <Label className='text-xs'>Vencimiento Lote Inicial</Label>
                          <Input
                            type='date'
                            value={form.opening_batch_expiry}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, opening_batch_expiry: e.target.value }))
                            }
                            className='bg-white'
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>
              <Button
                type='submit'
                disabled={savingForm}
                className='bg-emerald-600 hover:bg-emerald-700'
              >
                {savingForm
                  ? 'Guardando...'
                  : editingItem
                    ? 'Guardar Cambios'
                    : 'Crear Producto'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Ingresar Stock Rápido */}
      <Dialog open={Boolean(stockModalItem)} onOpenChange={(o) => !o && setStockModalItem(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>Ingresar Stock a Bodega</DialogTitle>
            <DialogDescription>
              Producto: <strong>{stockModalItem?.item_name}</strong> ({stockModalItem?.item_code})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveStockEntry} className='space-y-4'>
            <div className='space-y-1.5'>
              <Label>Bodega Destino *</Label>
              <Select value={stockWarehouse} onValueChange={setStockWarehouse}>
                <SelectTrigger>
                  <SelectValue placeholder='Seleccionar bodega' />
                </SelectTrigger>
                <SelectContent>
                  {meta.warehouses.map((w) => (
                    <SelectItem key={w.name} value={w.name}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className='grid grid-cols-2 gap-3'>
              <div className='space-y-1.5'>
                <Label>Cantidad ({stockModalItem?.stock_uom}) *</Label>
                <Input
                  type='number'
                  min='0.01'
                  step='0.01'
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  placeholder='Ej. 50'
                  required
                />
              </div>

              <div className='space-y-1.5'>
                <Label>Costo Unitario (COP)</Label>
                <Input
                  type='number'
                  min='0'
                  step='0.01'
                  value={stockRate}
                  onChange={(e) => setStockRate(e.target.value)}
                />
              </div>
            </div>

            {stockModalItem?.has_batch_no && (
              <div className='space-y-1.5'>
                <Label>Fecha de Vencimiento del Lote</Label>
                <Input
                  type='date'
                  value={stockExpiry}
                  onChange={(e) => setStockExpiry(e.target.value)}
                />
                <p className='text-[11px] text-muted-foreground'>
                  Se creará un lote automáticamente con trazabilidad FEFO.
                </p>
              </div>
            )}

            <div className='space-y-1.5'>
              <Label>Observación (Opcional)</Label>
              <Input
                value={stockRemarks}
                onChange={(e) => setStockRemarks(e.target.value)}
                placeholder='Ej. Reposición de inventario inicial'
              />
            </div>

            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => setStockModalItem(null)}>
                Cancelar
              </Button>
              <Button
                type='submit'
                disabled={savingStock}
                className='bg-emerald-600 hover:bg-emerald-700'
              >
                {savingStock ? 'Confirmando...' : 'Confirmar Ingreso'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Código de Barras (Code 128) por Producto */}
      <Dialog
        open={Boolean(barcodeModalItem)}
        onOpenChange={(open) => {
          if (!open) setBarcodeModalItem(null);
        }}
      >
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-[680px]'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2'>
              <IconBarcode className='h-5 w-5 text-emerald-700' />
              Código de Barras — {barcodeModalItem?.item_name}
            </DialogTitle>
            <DialogDescription>
              Etiqueta Code 128 lista para imprimir y escanear con pistola lectora láser/óptica.
            </DialogDescription>
          </DialogHeader>
          {barcodeModalItem && (
            <div className='pt-1'>
              <QrProductLabel
                itemCode={barcodeModalItem.item_code}
                itemName={barcodeModalItem.item_name}
                warehouse={barcodeModalItem.warehouses?.[0]?.warehouse}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
