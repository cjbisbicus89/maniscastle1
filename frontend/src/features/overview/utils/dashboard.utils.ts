import { formatNumber } from '@/lib/utils';

export function getLast6Months(): string[] {
  const months: string[] = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  }

  return months;
}

export function getLast12Months(): string[] {
  const months: string[] = [];
  const now = new Date();

  for (let i = 11; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  }

  return months;
}

export function formatMonthName(yearMonth: string): string {
  const [year, month] = yearMonth.split('-');
  const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return monthNames[parseInt(month) - 1];
}

export function groupByMonth(
  data: any[],
  dateField: string,
  valueField: string
): Record<string, number> {
  return data.reduce((acc, item) => {
    const month = item[dateField]?.substring(0, 7);
    if (month) {
      acc[month] = (acc[month] || 0) + (item[valueField] || 0);
    }
    return acc;
  }, {} as Record<string, number>);
}

export function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getPreviousMonth(): string {
  const now = new Date(new Date().setMonth(new Date().getMonth() - 1));
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function calculateTrend(currentValue: number, previousValue: number): number {
  if (previousValue === 0) return 0;
  return ((currentValue - previousValue) / previousValue) * 100;
}

export function formatCurrency(value: number): string {
  return formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function formatQuantity(value: number): string {
  return formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
