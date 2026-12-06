import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(
  bytes: number,
  opts: {
    decimals?: number;
    sizeType?: 'accurate' | 'normal';
  } = {}
) {
  const { decimals = 0, sizeType = 'normal' } = opts;

  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const accurateSizes = ['Bytes', 'KiB', 'MiB', 'GiB', 'TiB'];
  if (bytes === 0) return '0 Byte';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(decimals)} ${
    sizeType === 'accurate'
      ? (accurateSizes[i] ?? 'Bytest')
      : (sizes[i] ?? 'Bytes')
  }`;
}

/**
 * Formatea un número con separador de miles estilo colombiano
 * @param value - El valor a formatear (número o string)
 * @param options - Opciones de configuración
 * @returns El número formateado con separador de miles
 */
export function formatNumber(
  value: number | string | null | undefined,
  options: {
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
    fallback?: string;
  } = {}
): string {
  const {
    locale = 'es-CO',
    minimumFractionDigits = 0,
    maximumFractionDigits = 2,
    fallback = '-'
  } = options;

  if (value === null || value === undefined || value === '') {
    return fallback;
  }

  const numValue = typeof value === 'string' ? parseFloat(value) : value;

  if (isNaN(numValue)) {
    return fallback;
  }

  return numValue.toLocaleString(locale, {
    minimumFractionDigits,
    maximumFractionDigits
  });
}

/**
 * Sanitiza un string formateado y lo convierte a number puro
 * @param input - El string formateado (ej: "1.000,50" o "1000.50")
 * @returns El número puro (number)
 */
export function parseFormattedNumber(input: string): number {
  // 1. Remover todos los caracteres no numéricos excepto punto y signo menos
  const cleaned = input.replace(/[^\d.-]/g, '');

  // 2. Si está vacío, retornar 0
  if (cleaned === '' || cleaned === '.' || cleaned === '-') {
    return 0;
  }

  // 3. Convertir a number con validación
  const parsed = parseFloat(cleaned);

  // 4. Protección contra NaN
  if (isNaN(parsed)) {
    return 0;
  }

  return parsed;
}
