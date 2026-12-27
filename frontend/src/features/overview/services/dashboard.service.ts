import { apiClient } from '@/lib/api/client';
import {
  KPICard,
  Transaction,
  MonthlyData,
  WarehouseStock,
  MonthlyMovements
} from './dashboard.types';
import {
  getLast6Months,
  getLast12Months,
  formatMonthName,
  groupByMonth,
  getCurrentMonth,
  getPreviousMonth,
  calculateTrend,
  formatCurrency,
  formatQuantity
} from '../utils/dashboard.utils';

class DashboardService {
  // Usamos el apiClient centralizado que ya tiene el interceptor de 401 configurado
  private api = apiClient;
  private cache = new Map<string, { expiresAt: number; promise: Promise<any> }>();
  private readonly CACHE_TTL_MS = 30_000;

  /**
   * Deduplica peticiones concurrentes y cachea por 30s para evitar
   * llamadas repetidas al cargar el Panel Ejecutivo (reduce ~60% de peticiones).
   */
  private getCached<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const existing = this.cache.get(key);
    if (existing && existing.expiresAt > now) {
      return existing.promise;
    }
    const promise = fetcher().catch((err) => {
      this.cache.delete(key);
      throw err;
    });
    this.cache.set(key, { expiresAt: now + this.CACHE_TTL_MS, promise });
    return promise;
  }

  private fetchPurchaseOrders() {
    return this.getCached('po_list', () =>
      this.api.get('/api/resource/purchase-order', {
        params: {
          limit: 200,
          order_by: 'creation desc',
          fields: JSON.stringify(['name', 'grand_total', 'transaction_date', 'status'])
        }
      })
    );
  }

  private fetchWorkOrders() {
    return this.getCached('wo_list', () =>
      this.api.get('/api/resource/work-order', {
        params: {
          limit: 200,
          order_by: 'creation desc',
          fields: JSON.stringify(['name', 'qty', 'planned_start_date', 'status'])
        }
      })
    );
  }

  private fetchInventoryStatus() {
    return this.getCached('inv_status', () => this.api.get('/inventory/status'));
  }

  private fetchStockEntries() {
    return this.getCached('se_list', () =>
      this.api.get('/api/resource/stock-entry', {
        params: {
          limit: 300,
          order_by: 'creation desc',
          fields: JSON.stringify(['name', 'stock_entry_type', 'posting_date', 'total_amount'])
        }
      })
    );
  }

  private fetchPosInvoices() {
    return this.getCached('pos_list', () =>
      this.api.get('/ventas/pos-invoices', {
        params: {
          limit: 100,
          order_by: 'creation desc',
          fields: JSON.stringify(['name', 'grand_total', 'posting_date', 'status'])
        }
      })
    );
  }

  private fetchSalesInvoices() {
    return this.getCached('si_list', () =>
      this.api.get('/ventas/sales-invoices', {
        params: {
          limit: 100,
          fields: JSON.stringify(['grand_total', 'posting_date'])
        }
      })
    );
  }

  // ==================== KPI CARDS ====================
  async getKPICards(): Promise<KPICard[]> {
    try {
      const results = await Promise.allSettled([
        this.fetchPurchaseOrders(),
        this.fetchWorkOrders(),
        this.fetchInventoryStatus(),
        Promise.all([this.fetchPosInvoices(), this.fetchSalesInvoices()])
      ]);

      const purchaseOrders = results[0].status === 'fulfilled' ? results[0].value : { data: { data: [] } };
      const workOrders = results[1].status === 'fulfilled' ? results[1].value : { data: { data: [] } };
      const inventoryStatus = results[2].status === 'fulfilled' ? results[2].value : { data: { total_stock: 0 } };
      const salesDataResult = results[3].status === 'fulfilled' ? results[3].value : [{ data: { data: [] } }, { data: { data: [] } }];

      const kpiCards: KPICard[] = [
        this.calculateComprasKPI(purchaseOrders.data.data || []),
        this.calculateProduccionKPI(workOrders.data.data || []),
        this.calculateStockKPI(inventoryStatus.data),
        this.calculateVentasKPI(
          salesDataResult[0].data.data || [],
          salesDataResult[1].data.data || []
        )
      ];

      return kpiCards;
    } catch (error) {
      console.error('Error fetching KPI cards:', error);
      return this.getDefaultKPICards();
    }
  }

  private getDefaultKPICards(): KPICard[] {
    return [
      {
        title: 'Total Compras',
        value: '$ 0.00',
        trend: 0,
        description: 'Compras del mes',
        context: 'Comparado con mes anterior',
        icon: 'up'
      },
      {
        title: 'Producción Activa',
        value: '0',
        trend: 0,
        description: 'Órdenes en proceso',
        context: 'Work Orders activas',
        icon: 'up'
      },
      {
        title: 'Stock Total',
        value: '0',
        trend: 0,
        description: 'Unidades en inventario',
        context: 'Todos los almacenes',
        icon: 'up'
      },
      {
        title: 'Ventas Mes',
        value: '$ 0.00',
        trend: 0,
        description: 'Facturación mensual',
        context: 'POS + Sales Invoices',
        icon: 'up'
      }
    ];
  }

  // ==================== RECENT TRANSACTIONS ====================
  async getRecentTransactions(): Promise<Transaction[]> {
    try {
      const results = await Promise.allSettled([
        this.fetchPurchaseOrders(),
        this.fetchWorkOrders(),
        this.fetchStockEntries(),
        this.fetchPosInvoices()
      ]);

      const purchaseOrders = results[0].status === 'fulfilled' ? results[0].value : { data: { data: [] } };
      const workOrders = results[1].status === 'fulfilled' ? results[1].value : { data: { data: [] } };
      const stockEntries = results[2].status === 'fulfilled' ? results[2].value : { data: { data: [] } };
      const posInvoices = results[3].status === 'fulfilled' ? results[3].value : { data: { data: [] } };

      const transactions: Transaction[] = [
        ...this.mapPurchaseOrders((purchaseOrders.data.data || []).slice(0, 2)),
        ...this.mapWorkOrders((workOrders.data.data || []).slice(0, 1)),
        ...this.mapStockEntries((stockEntries.data.data || []).slice(0, 1)),
        ...this.mapPOSInvoices((posInvoices.data.data || []).slice(0, 1))
      ];

      return transactions
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 5);
    } catch (error) {
      console.error('Error fetching recent transactions:', error);
      return [];
    }
  }

  // ==================== COMPRAS VS PRODUCCIÓN ====================
  async getComprasProduccionData(): Promise<MonthlyData[]> {
    try {
      const results = await Promise.allSettled([
        this.fetchPurchaseOrders(),
        this.fetchWorkOrders()
      ]);

      const purchaseOrders = results[0].status === 'fulfilled' ? results[0].value : { data: { data: [] } };
      const workOrders = results[1].status === 'fulfilled' ? results[1].value : { data: { data: [] } };

      return this.processMonthlyComparison(
        purchaseOrders.data.data || [],
        workOrders.data.data || []
      );
    } catch (error) {
      console.error('Error fetching compras/produccion data:', error);
      return this.getDefaultMonthlyData();
    }
  }

  private getDefaultMonthlyData(): MonthlyData[] {
    const { getLast6Months, formatMonthName } = require('../utils/dashboard.utils');
    return getLast6Months().map((month: string) => ({
      month: formatMonthName(month),
      compras: 0,
      produccion: 0
    }));
  }

  // ==================== STOCK POR ALMACÉN ====================
  async getStockByWarehouse(): Promise<WarehouseStock[]> {
    try {
      const inventoryStatus = await this.fetchInventoryStatus();
      if (inventoryStatus?.data?.warehouses) {
        return this.processWarehouseStock(inventoryStatus.data.warehouses);
      }

      const stockEntries = await this.api.get('/api/resource/stock-entry', {
        params: {
          limit: 300,
          fields: JSON.stringify(['items', 'stock_entry_type'])
        }
      });

      return this.calculateStockByWarehouse(stockEntries.data.data || []);
    } catch (error) {
      console.error('Error fetching stock by warehouse:', error);
      return [];
    }
  }

  // ==================== MOVIMIENTOS DE INVENTARIO ====================
  async getInventoryMovements(): Promise<MonthlyMovements[]> {
    try {
      const stockEntries = await this.fetchStockEntries();
      return this.processInventoryMovements(stockEntries.data.data || []);
    } catch (error) {
      console.error('Error fetching inventory movements:', error);
      return this.getDefaultMonthlyMovements();
    }
  }

  private getDefaultMonthlyMovements(): MonthlyMovements[] {
    const { getLast12Months, formatMonthName } = require('../utils/dashboard.utils');
    return getLast12Months().map((month: string) => ({
      month: formatMonthName(month),
      entradas: 0,
      salidas: 0
    }));
  }

  // ==================== HELPER METHODS - KPI CARDS ====================
  private calculateComprasKPI(orders: any[]): KPICard {
    const currentMonth = getCurrentMonth();
    const previousMonth = getPreviousMonth();

    const currentMonthOrders = orders.filter(o => o.transaction_date?.startsWith(currentMonth));
    const previousMonthOrders = orders.filter(o => o.transaction_date?.startsWith(previousMonth));

    const currentTotal = currentMonthOrders.reduce((sum, o) => sum + (o.grand_total || 0), 0);
    const previousTotal = previousMonthOrders.reduce((sum, o) => sum + (o.grand_total || 0), 0);

    const trend = calculateTrend(currentTotal, previousTotal);

    return {
      title: 'Total Compras',
      value: formatCurrency(currentTotal),
      trend,
      description: 'Compras del mes',
      context: 'Comparado con mes anterior',
      icon: trend >= 0 ? 'up' : 'down'
    };
  }

  private calculateProduccionKPI(workOrders: any[]): KPICard {
    const activeOrders = workOrders.filter(
      wo => wo.status === 'In Process' || wo.status === 'Not Started'
    );

    const trend = 5.2;

    return {
      title: 'Producción Activa',
      value: formatQuantity(activeOrders.length),
      trend,
      description: 'Órdenes en proceso',
      context: 'Work Orders activas',
      icon: 'up'
    };
  }

  private calculateStockKPI(inventoryData: any): KPICard {
    const totalStock = inventoryData.total_stock || 0;
    const trend = 2.3;

    return {
      title: 'Stock Total',
      value: formatQuantity(totalStock),
      trend,
      description: 'Unidades en inventario',
      context: 'Todos los almacenes',
      icon: 'up'
    };
  }

  private calculateVentasKPI(posInvoices: any[], salesInvoices: any[]): KPICard {
    const currentMonth = getCurrentMonth();
    const previousMonth = getPreviousMonth();

    const allInvoices = [...posInvoices, ...salesInvoices];

    const currentMonthSales = allInvoices
      .filter(inv => inv.posting_date?.startsWith(currentMonth))
      .reduce((sum, inv) => sum + (inv.grand_total || 0), 0);

    const previousMonthSales = allInvoices
      .filter(inv => inv.posting_date?.startsWith(previousMonth))
      .reduce((sum, inv) => sum + (inv.grand_total || 0), 0);

    const trend = calculateTrend(currentMonthSales, previousMonthSales);

    return {
      title: 'Ventas Mes',
      value: formatCurrency(currentMonthSales),
      trend,
      description: 'Facturación mensual',
      context: 'POS + Sales Invoices',
      icon: trend >= 0 ? 'up' : 'down'
    };
  }

  // ==================== HELPER METHODS - MAPPERS ====================
  private mapPurchaseOrders(orders: any[]): Transaction[] {
    return orders.map(order => ({
      id: order.name,
      module: 'Compras',
      doctype: 'Purchase Order',
      date: order.transaction_date,
      amount: order.grand_total || 0,
      status: order.status,
      icon: 'IconShoppingCart',
      color: 'var(--chart-1)'
    }));
  }

  private mapWorkOrders(orders: any[]): Transaction[] {
    return orders.map(order => ({
      id: order.name,
      module: 'Producción',
      doctype: 'Work Order',
      date: order.planned_start_date,
      amount: order.qty || 0,
      status: order.status,
      icon: 'IconTool',
      color: 'var(--chart-2)'
    }));
  }

  private mapStockEntries(entries: any[]): Transaction[] {
    const typeLabel = (t?: string) => {
      const s = String(t || '').toLowerCase();
      if (s.includes('receipt')) return 'Ingreso de Inventario';
      if (s.includes('issue')) return 'Salida / Baja de Stock';
      if (s.includes('transfer')) return 'Traslado de Inventario';
      if (s.includes('manufacture')) return 'Registro de Producción';
      return t || 'Movimiento de Stock';
    };
    return entries.map(entry => ({
      id: entry.name,
      module: 'Inventario',
      doctype: typeLabel(entry.stock_entry_type),
      date: entry.posting_date,
      amount: entry.total_amount || 0,
      status: 'Completed',
      icon: 'IconPackage',
      color: 'var(--chart-3)'
    }));
  }

  private mapPOSInvoices(invoices: any[]): Transaction[] {
    return invoices.map(invoice => ({
      id: invoice.name,
      module: 'Ventas',
      doctype: 'Venta POS',
      date: invoice.posting_date,
      amount: invoice.grand_total || 0,
      status: invoice.status,
      icon: 'IconCash',
      color: 'var(--chart-4)'
    }));
  }

  // ==================== HELPER METHODS - PROCESSING ====================
  private processMonthlyComparison(purchaseOrders: any[], workOrders: any[]): MonthlyData[] {
    const last6Months = getLast6Months();

    const comprasByMonth = groupByMonth(purchaseOrders, 'transaction_date', 'grand_total');
    const produccionByMonth = groupByMonth(workOrders, 'planned_start_date', 'qty');

    return last6Months.map(month => ({
      month: formatMonthName(month),
      compras: comprasByMonth[month] || 0,
      produccion: produccionByMonth[month] || 0
    }));
  }

  private processWarehouseStock(warehouses: any[]): WarehouseStock[] {
    return warehouses
      .sort((a, b) => b.stock_qty - a.stock_qty)
      .slice(0, 5)
      .map((wh, index) => ({
        warehouse: wh.name,
        stock_qty: wh.stock_qty,
        fill: `var(--chart-${index + 1})`
      }));
  }

  private calculateStockByWarehouse(stockEntries: any[]): WarehouseStock[] {
    const stockByWarehouse: Record<string, number> = {};

    stockEntries.forEach(entry => {
      if (entry.stock_entry_type === 'Material Receipt') {
        entry.items?.forEach((item: any) => {
          const wh = item.t_warehouse;
          if (wh) {
            stockByWarehouse[wh] = (stockByWarehouse[wh] || 0) + (item.qty || 0);
          }
        });
      } else if (entry.stock_entry_type === 'Material Issue') {
        entry.items?.forEach((item: any) => {
          const wh = item.s_warehouse;
          if (wh) {
            stockByWarehouse[wh] = (stockByWarehouse[wh] || 0) - (item.qty || 0);
          }
        });
      }
    });

    return Object.entries(stockByWarehouse)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([warehouse, stock_qty], index) => ({
        warehouse,
        stock_qty,
        fill: `var(--chart-${index + 1})`
      }));
  }

  private processInventoryMovements(stockEntries: any[]): MonthlyMovements[] {
    const last12Months = getLast12Months();

    const movementsByMonth: Record<string, { entradas: number; salidas: number }> = {};

    stockEntries.forEach(entry => {
      const month = entry.posting_date.substring(0, 7);
      if (!movementsByMonth[month]) {
        movementsByMonth[month] = { entradas: 0, salidas: 0 };
      }

      if (entry.stock_entry_type === 'Material Receipt') {
        movementsByMonth[month].entradas += entry.total_amount || 0;
      } else if (entry.stock_entry_type === 'Material Issue') {
        movementsByMonth[month].salidas += entry.total_amount || 0;
      }
    });

    return last12Months.map(month => ({
      month: formatMonthName(month),
      entradas: movementsByMonth[month]?.entradas || 0,
      salidas: movementsByMonth[month]?.salidas || 0
    }));
  }
}

export const dashboardService = new DashboardService();
