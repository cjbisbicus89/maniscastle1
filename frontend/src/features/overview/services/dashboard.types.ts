export interface KPICard {
  title: string;
  value: string | number;
  trend: number;
  description: string;
  context: string;
  icon: 'up' | 'down';
}

export interface Transaction {
  id: string;
  module: 'Compras' | 'Producción' | 'Inventario' | 'Ventas';
  doctype: string;
  date: string;
  amount: number;
  status: string;
  icon: string;
  color: string;
}

export interface MonthlyData {
  month: string;
  compras: number;
  produccion: number;
}

export interface WarehouseStock {
  warehouse: string;
  stock_qty: number;
  fill: string;
}

export interface MonthlyMovements {
  month: string;
  entradas: number;
  salidas: number;
}
