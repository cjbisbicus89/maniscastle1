'use client';

import React, { useEffect, useMemo, useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
  IconEdit,
  IconPackage,
  IconPackageImport,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconAlertTriangle,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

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
  has_batch_no: false,
  has_expiry_date: false,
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

  // Modal Crear / Editar Producto
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);

  // Modal Ingresar Stock
  const [stockModalItem, setStockModalItem] = useState<CatalogItem | null>(null);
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
          item_groups: metaRes.data.item_groups || [],
          uoms: metaRes.data.uoms || [],
          warehouses: metaRes.data.warehouses || [],
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Error al cargar el catálogo de productos desde ERPNext');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeDisabled]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (groupFilter !== 'ALL' && it.item_group !== groupFilter) return false;
      if (stockFilter === 'IN_STOCK' && Number(it.total_stock || 0) <= 0) return false;
      if (stockFilter === 'OUT_OF_STOCK' && Number(it.total_stock || 0) > 0) return false;
      if (!q) return true;
      return (
        it.item_code?.toLowerCase().includes(q) ||
        it.item_name?.toLowerCase().includes(q) ||
        it.item_group?.toLowerCase().includes(q)
      );
    });
  }, [items, search, groupFilter, stockFilter]);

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
        toast.success(`Producto "${form.item_name}" actualizado en ERPNext`);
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
            : `Producto "${form.item_name}" creado en ERPNext`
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
    <PageContainer
      scrollable={true}
      pageTitle='Catálogo de Productos'
      pageDescription='Administra los productos maestros en ERPNext (SKU, categoría, precio, lotes FEFO y stock inicial) sincronizados con Compras, Producción, Inventario y Ventas.'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Button variant='outline' size='sm' onClick={loadAll} disabled={loading}>
            <IconRefresh className='mr-1.5 h-4 w-4' />
            Actualizar
          </Button>
          {canCreate && (
            <Button
              size='sm'
              onClick={openCreateModal}
              className='bg-emerald-600 hover:bg-emerald-700'
            >
              <IconPlus className='mr-1.5 h-4 w-4' />
              Nuevo Producto
            </Button>
          )}
        </div>
      }
    >
      <div className='space-y-6'>
        {/* KPIs */}
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
          <Card>
            <CardHeader className='flex flex-row items-center justify-between pb-2'>
              <CardTitle className='text-xs font-medium text-muted-foreground'>
                Productos en Catálogo
              </CardTitle>
              <IconPackage className='h-4 w-4 text-blue-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{stats.total}</div>
              <p className='text-xs text-muted-foreground'>{stats.active} activos en ERPNext</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between pb-2'>
              <CardTitle className='text-xs font-medium text-muted-foreground'>
                Con Existencias
              </CardTitle>
              <IconCheck className='h-4 w-4 text-emerald-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold text-emerald-700'>{stats.inStock}</div>
              <p className='text-xs text-muted-foreground'>Listos para venta / despacho</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between pb-2'>
              <CardTitle className='text-xs font-medium text-muted-foreground'>
                Sin Stock (0)
              </CardTitle>
              <IconAlertTriangle className='h-4 w-4 text-amber-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold text-amber-700'>{stats.outOfStock}</div>
              <p className='text-xs text-muted-foreground'>Requieren ingreso o compra</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between pb-2'>
              <CardTitle className='text-xs font-medium text-muted-foreground'>
                Categorías ERPNext
              </CardTitle>
              <IconBox className='h-4 w-4 text-indigo-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>{meta.item_groups.length}</div>
              <p className='text-xs text-muted-foreground'>
                {meta.warehouses.length} bodega(s) operativas
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Filtros */}
        <div className='flex flex-wrap items-center gap-3 rounded-lg border bg-muted/20 p-3'>
          <div className='relative min-w-[230px] flex-1'>
            <IconSearch className='absolute left-3 top-2.5 h-4 w-4 text-muted-foreground' />
            <Input
              placeholder='Buscar por código SKU, nombre o categoría...'
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className='bg-background pl-9'
            />
          </div>

          <Select value={groupFilter} onValueChange={setGroupFilter}>
            <SelectTrigger className='w-[200px] bg-background'>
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

          <Select value={stockFilter} onValueChange={(v) => setStockFilter(v as any)}>
            <SelectTrigger className='w-[175px] bg-background'>
              <SelectValue placeholder='Disponibilidad' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='ALL'>Todo el stock</SelectItem>
              <SelectItem value='IN_STOCK'>Solo con stock</SelectItem>
              <SelectItem value='OUT_OF_STOCK'>Sin stock (0)</SelectItem>
            </SelectContent>
          </Select>

          <label className='flex cursor-pointer items-center gap-2 text-xs text-muted-foreground'>
            <Switch checked={includeDisabled} onCheckedChange={setIncludeDisabled} />
            <span>Mostrar inactivos</span>
          </label>
        </div>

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
                    Cargando catálogo de productos desde ERPNext...
                  </TableCell>
                </TableRow>
              ) : filteredItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className='h-24 text-center text-sm text-muted-foreground'>
                    No se encontraron productos con los filtros aplicados.
                  </TableCell>
                </TableRow>
              ) : (
                filteredItems.map((it) => {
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
                        <div className='flex flex-wrap gap-1'>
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
      </div>

      {/* Modal Crear / Editar Producto */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>
              {editingItem ? `Editar Producto: ${editingItem.item_code}` : 'Crear Nuevo Producto en ERPNext'}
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
                <Input
                  value={form.item_code}
                  disabled={Boolean(editingItem)}
                  onChange={(e) => setForm((f) => ({ ...f, item_code: e.target.value }))}
                  placeholder='Ej. PT-MANI-250G'
                  required
                />
              </div>

              <div className='space-y-1.5'>
                <Label>Nombre del Producto *</Label>
                <Input
                  value={form.item_name}
                  onChange={(e) => setForm((f) => ({ ...f, item_name: e.target.value }))}
                  placeholder='Ej. Maní Salado 250g'
                  required
                />
              </div>
            </div>

            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Categoría (Item Group) *</Label>
                <Select
                  value={form.item_group}
                  onValueChange={(v) => setForm((f) => ({ ...f, item_group: v }))}
                >
                  <SelectTrigger>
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
                  <SelectTrigger>
                    <SelectValue placeholder='Seleccionar UOM' />
                  </SelectTrigger>
                  <SelectContent>
                    {meta.uoms.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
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
                          className='bg-background'
                        />
                      </div>

                      <div className='space-y-1'>
                        <Label className='text-xs'>Bodega Inicial</Label>
                        <Select
                          value={form.opening_warehouse}
                          onValueChange={(v) => setForm((f) => ({ ...f, opening_warehouse: v }))}
                        >
                          <SelectTrigger className='bg-background'>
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
                            className='bg-background'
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
    </PageContainer>
  );
}
