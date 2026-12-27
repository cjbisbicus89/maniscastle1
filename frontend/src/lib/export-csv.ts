import {
  exportCorporateWorkbook,
  type ExcelColumnFormat,
  type ExcelColumnSpec,
} from '@/lib/export-excel';

function buildTitleFromFilename(filename: string): string {
  const base = filename
    .replace(/\.(csv|xlsx)$/i, '')
    .replace(/-\d{4}-\d{2}-\d{2}$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  if (!base) return 'Reporte Oficial de Datos';
  return (
    'Listado Oficial — ' +
    base
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  );
}

function inferColumnSpec(header: string, index: number): ExcelColumnSpec {
  const h = header.toLowerCase();
  const key = `c${index}`;
  let format: ExcelColumnFormat = 'text';
  let sum = false;
  let minWidth = 18;

  if (
    /total|monto|precio|valor|costo|saldo|pagado|pendiente|cop|tarifa|recaud|importe|subtotal/.test(
      h,
    )
  ) {
    format = 'currency';
    sum = !/unitario|tarifa|precio/.test(h);
    minWidth = 18;
  } else if (
    /cant|qty|stock|unidad|peso|merma|producid|recibid|ordenad|horas|tiempo|lotes|registros/.test(
      h,
    ) &&
    !/uom|unidad \(/.test(h)
  ) {
    format = 'number';
    sum = true;
    minWidth = 14;
  } else if (/fecha|vencimiento|fabricaci|creado|emisi|entrega|date|hora/.test(h)) {
    format = 'date';
    minWidth = 15;
  } else if (
    /estado|status|moneda|uom|rol|activo|tipo|resultado|calidad|habilitado|nivel|canal/.test(h)
  ) {
    format = 'center';
    minWidth = 16;
  } else if (/descrip|observ|detalle|motivo|nombre|proveedor|cliente|producto/.test(h)) {
    format = 'text';
    minWidth = 26;
  }

  return { header, key, format, minWidth, sum };
}

function coerceCellValue(
  raw: string | number | boolean | null | undefined,
  format?: ExcelColumnFormat,
): string | number {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'boolean') return raw ? 'Sí' : 'No';
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;

  const str = String(raw).replace(/\r?\n/g, ' ').trim();
  if (format === 'currency' || format === 'number') {
    const cleaned = str.replace(/[$€£\s]/g, '').replace(/,/g, '');
    if (cleaned !== '' && !Number.isNaN(Number(cleaned))) {
      return Number(cleaned);
    }
  }
  return str;
}

/**
 * Genera y descarga un archivo Excel corporativo (.xlsx) con logo de Mani's Castle,
 * NIT, encabezados esmeralda, formato numérico/moneda, totales =SUM(...) y pie de firmas.
 * Mantiene la firma `downloadCsv(filename, headers, rows)` para compatibilidad total.
 */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const xlsxName = filename.replace(/\.csv$/i, '.xlsx');
  const finalName = xlsxName.endsWith('.xlsx') ? xlsxName : `${xlsxName}.xlsx`;
  const title = buildTitleFromFilename(filename);
  const sheetBase = title.replace(/^Listado Oficial —\s*/i, '').trim() || 'Datos';

  const columns = headers.map((h, idx) => inferColumnSpec(h, idx));
  const mappedRows = rows.map((row) => {
    const obj: Record<string, string | number> = {};
    columns.forEach((col, idx) => {
      obj[col.key] = coerceCellValue(row[idx], col.format);
    });
    return obj;
  });

  void exportCorporateWorkbook({
    filename: finalName,
    sheets: [
      {
        sheetName: sheetBase.slice(0, 31),
        title,
        subtitle: `Exportación oficial del módulo · ${rows.length} registros`,
        columns,
        rows: mappedRows,
        totalLabel: 'TOTAL GENERAL',
      },
    ],
  });
}
