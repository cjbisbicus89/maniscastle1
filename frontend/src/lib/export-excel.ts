import ExcelJS from 'exceljs';
import { fetchClient } from '@/lib/api/fetch-client';

export type ExcelColumnFormat = 'text' | 'currency' | 'number' | 'date' | 'center';

export interface ExcelColumnSpec {
  header: string;
  key: string;
  format?: ExcelColumnFormat;
  minWidth?: number;
  maxWidth?: number;
  sum?: boolean;
}

export interface ExcelSheetSpec {
  sheetName: string;
  title: string;
  subtitle?: string;
  appliedFilters?: string;
  columns: ExcelColumnSpec[];
  rows: Array<Record<string, string | number | null | undefined>>;
  totalLabel?: string;
}

export function buildArchiveExcelFilename(
  moduleSlug: string,
  opts?: { dateFrom?: string; dateTo?: string; scopeLabel?: string },
): string {
  const clean = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28);

  const today = new Date().toISOString().slice(0, 10);
  const parts = ['MC', clean(moduleSlug) || 'Reporte'];
  if (opts?.dateFrom && opts?.dateTo) {
    parts.push(opts.dateFrom === opts.dateTo ? opts.dateFrom : `${opts.dateFrom}_a_${opts.dateTo}`);
  } else if (opts?.dateFrom) {
    parts.push(`desde_${opts.dateFrom}`);
  } else if (opts?.dateTo) {
    parts.push(`hasta_${opts.dateTo}`);
  } else {
    parts.push(today);
  }
  if (opts?.scopeLabel && opts.scopeLabel.toLowerCase() !== 'todos') {
    const sc = clean(opts.scopeLabel);
    if (sc) parts.push(sc);
  }
  return `${parts.join('_')}.xlsx`;
}

export interface CorporateWorkbookOptions {
  filename: string;
  companyName?: string;
  issuedBy?: string;
  sheets: ExcelSheetSpec[];
}

interface CompanyHeaderInfo {
  name: string;
  nit: string;
  country: string;
  phone: string;
  email: string;
  website: string;
}

function colIndexToLetter(colNumber: number): string {
  let letter = '';
  let n = colNumber;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/*?:[\]]/g, '').trim() || 'Reporte';
  return cleaned.slice(0, 31);
}

async function fetchLogoBase64(): Promise<string | null> {
  try {
    const res = await fetch('/logo-real.png');
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  } catch {
    return null;
  }
}

async function fetchCompanyInfo(fallbackName?: string): Promise<CompanyHeaderInfo> {
  const fallback: CompanyHeaderInfo = {
    name: fallbackName || "MANI'S CASTLE S.A.S.",
    nit: 'Por registrar en Empresa',
    country: 'Colombia',
    phone: '',
    email: '',
    website: '',
  };
  try {
    const fields = encodeURIComponent(
      JSON.stringify(['company_name', 'tax_id', 'country', 'phone_no', 'email', 'website']),
    );
    const res = await fetchClient<any>(`/api/resource/Company?limit_page_length=1&fields=${fields}`);
    const list = Array.isArray(res?.data?.data)
      ? res.data.data
      : Array.isArray(res?.data)
        ? res.data
        : [];
    const comp = list[0];
    if (!comp) return fallback;
    return {
      name: String(comp.company_name || fallback.name).toUpperCase(),
      nit: String(comp.tax_id || '').trim() || fallback.nit,
      country: String(comp.country || 'Colombia').trim(),
      phone: String(comp.phone_no || '').trim(),
      email: String(comp.email || '').trim(),
      website: String(comp.website || '').trim(),
    };
  } catch {
    return fallback;
  }
}

/**
 * Genera y descarga un archivo Excel (.xlsx) corporativo profesional con:
 * - Logo real incrustado de Mani's Castle en cada hoja
 * - Membrete oficial con Razón Social, NIT, País, Teléfono, Correo y fecha de emisión
 * - Tipografía Calibri limpia, cabeceras verde esmeralda, filas cebreadas y bordes sutiles
 * - Formatos reales de moneda COP ("$ "#,##0) y números (#,##0.##)
 * - Fórmulas reales =SUM(...) en las filas de totales
 * - Pie de firmas corporativo y márgenes horizontales de impresión
 */
export async function exportCorporateWorkbook(
  options: CorporateWorkbookOptions,
): Promise<void> {
  const [logoBase64, company] = await Promise.all([
    fetchLogoBase64(),
    fetchCompanyInfo(options.companyName),
  ]);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = company.name;
  workbook.created = new Date();
  workbook.modified = new Date();

  const logoImageId = logoBase64
    ? workbook.addImage({
        base64: logoBase64,
        extension: 'png',
      })
    : null;

  const issuedBy = options.issuedBy || 'Administración';
  const issuedStamp = new Date().toLocaleString('es-CO');

  for (const sheetSpec of options.sheets) {
    const ws = workbook.addWorksheet(sanitizeSheetName(sheetSpec.sheetName), {
      views: [{ state: 'frozen', ySplit: 5, showGridLines: true }],
      pageSetup: {
        orientation: 'landscape',
        paperSize: 9,
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        horizontalCentered: true,
        margins: {
          left: 0.6,
          right: 0.6,
          top: 0.7,
          bottom: 0.7,
          header: 0.3,
          footer: 0.3,
        },
      },
    });

    const colCount = Math.max(3, sheetSpec.columns.length);
    const lastColLetter = colIndexToLetter(colCount);
    const headerStartCol = logoImageId !== null ? 'B' : 'A';

    // Espacio reservado en A1:A3 para el logo real de la empresa
    if (logoImageId !== null) {
      ws.mergeCells('A1:A3');
      const logoBgCell = ws.getCell('A1');
      logoBgCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFFFFF' },
      };
      logoBgCell.border = {
        bottom: { style: 'medium', color: { argb: 'FF047857' } },
      };
      ws.addImage(logoImageId, {
        tl: { col: 0.12, row: 0.15 },
        ext: { width: 122, height: 56 },
      });
    }

    // Fila 1: Razón social
    ws.mergeCells(`${headerStartCol}1:${lastColLetter}1`);
    const titleCell = ws.getCell(`${headerStartCol}1`);
    titleCell.value = `${company.name}  ·  Crocantes a tu Paladar`;
    titleCell.font = {
      name: 'Calibri',
      size: 14,
      bold: true,
      color: { argb: 'FF065F46' },
    };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFECFDF5' },
    };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(1).height = 24;

    // Fila 2: NIT, País, Teléfono y Correo de la empresa
    ws.mergeCells(`${headerStartCol}2:${lastColLetter}2`);
    const companyMetaCell = ws.getCell(`${headerStartCol}2`);
    const companyMetaParts = [
      `NIT: ${company.nit}`,
      `País: ${company.country}`,
      company.phone ? `Tel: ${company.phone}` : '',
      company.email ? `Correo: ${company.email}` : '',
      company.website ? `Web: ${company.website}` : '',
    ].filter(Boolean);
    companyMetaCell.value = companyMetaParts.join('   |   ');
    companyMetaCell.font = {
      name: 'Calibri',
      size: 10,
      color: { argb: 'FF334155' },
    };
    companyMetaCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF8FAFC' },
    };
    companyMetaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(2).height = 19;

    // Fila 3: Título del reporte + Filtros aplicados + Fecha + Responsable
    ws.mergeCells(`${headerStartCol}3:${lastColLetter}3`);
    const reportMetaCell = ws.getCell(`${headerStartCol}3`);
    const reportMetaParts = [
      sheetSpec.title.toUpperCase(),
      sheetSpec.appliedFilters ? `Filtros: ${sheetSpec.appliedFilters}` : '',
      `Emitido: ${issuedStamp}`,
      `Responsable: ${issuedBy}`,
      `Registros: ${sheetSpec.rows.length}`,
    ].filter(Boolean);
    reportMetaCell.value = reportMetaParts.join('   |   ');
    reportMetaCell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: 'FF0F172A' },
    };
    reportMetaCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF8FAFC' },
    };
    reportMetaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    reportMetaCell.border = {
      bottom: { style: 'medium', color: { argb: 'FF047857' } },
    };
    ws.getRow(3).height = 21;

    // Fila 4: Separador limpio
    ws.getRow(4).height = 10;

    // Fila 5: Encabezados de tabla
    const headerRowIndex = 5;
    const headerRow = ws.getRow(headerRowIndex);
    headerRow.height = 25;
    sheetSpec.columns.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: true,
        color: { argb: 'FFFFFFFF' },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF047857' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal:
          col.format === 'currency' || col.format === 'number'
            ? 'right'
            : col.format === 'center' || col.format === 'date'
              ? 'center'
              : 'left',
        wrapText: true,
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF065F46' } },
        bottom: { style: 'thin', color: { argb: 'FF065F46' } },
        left: { style: 'thin', color: { argb: 'FF059669' } },
        right: { style: 'thin', color: { argb: 'FF059669' } },
      };
    });

    ws.autoFilter = {
      from: { row: headerRowIndex, column: 1 },
      to: { row: headerRowIndex, column: sheetSpec.columns.length },
    };

    // Filas de datos (desde fila 6)
    const firstDataRow = 6;
    const maxLengths = sheetSpec.columns.map((c, idx) =>
      idx === 0 && logoImageId !== null ? Math.max(c.header.length + 4, 22) : c.header.length + 4,
    );

    let lastContentRow = firstDataRow;

    if (sheetSpec.rows.length === 0) {
      ws.mergeCells(`A${firstDataRow}:${lastColLetter}${firstDataRow}`);
      const emptyCell = ws.getCell(`A${firstDataRow}`);
      emptyCell.value = 'Sin registros disponibles para este reporte.';
      emptyCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
      emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
      ws.getRow(firstDataRow).height = 24;
      lastContentRow = firstDataRow;
    } else {
      sheetSpec.rows.forEach((rowObj, rIdx) => {
        const excelRow = ws.getRow(firstDataRow + rIdx);
        excelRow.height = 21;
        const isZebra = rIdx % 2 === 1;

        sheetSpec.columns.forEach((col, cIdx) => {
          const cell = excelRow.getCell(cIdx + 1);
          const rawVal = rowObj[col.key];
          const isNumeric = col.format === 'currency' || col.format === 'number';

          if (isNumeric) {
            const num = Number(rawVal ?? 0);
            cell.value = Number.isFinite(num) ? num : 0;
            cell.numFmt = col.format === 'currency' ? '"$ "#,##0' : '#,##0.##';
            cell.alignment = { vertical: 'middle', horizontal: 'right' };
          } else {
            const strVal =
              rawVal === null || rawVal === undefined || rawVal === '' ? '—' : String(rawVal);
            cell.value = strVal;
            cell.alignment = {
              vertical: 'middle',
              horizontal: col.format === 'center' || col.format === 'date' ? 'center' : 'left',
              wrapText: false,
            };
          }

          cell.font = {
            name: 'Calibri',
            size: 10,
            color: { argb: 'FF1E293B' },
          };

          if (isZebra) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFF8FAFC' },
            };
          }

          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          };

          const displayLen = isNumeric
            ? `$ ${Math.round(Number(rawVal ?? 0)).toLocaleString('es-CO')}`.length + 3
            : String(rawVal ?? '').length;
          if (displayLen > maxLengths[cIdx]) {
            maxLengths[cIdx] = displayLen;
          }
        });
      });

      lastContentRow = firstDataRow + sheetSpec.rows.length - 1;

      // Fila de Totales con fórmulas reales =SUM(...)
      const hasAnySum = sheetSpec.columns.some((c) => c.sum);
      if (hasAnySum) {
        const totalRowIndex = lastContentRow + 1;
        const totalRow = ws.getRow(totalRowIndex);
        totalRow.height = 25;

        sheetSpec.columns.forEach((col, cIdx) => {
          const cell = totalRow.getCell(cIdx + 1);
          const colLetter = colIndexToLetter(cIdx + 1);

          if (cIdx === 0) {
            cell.value = sheetSpec.totalLabel || 'TOTAL GENERAL';
            cell.alignment = { vertical: 'middle', horizontal: 'left' };
          } else if (col.sum) {
            cell.value = { formula: `SUBTOTAL(9,${colLetter}${firstDataRow}:${colLetter}${lastContentRow})` };
            cell.numFmt = col.format === 'currency' ? '"$ "#,##0' : '#,##0.##';
            cell.alignment = { vertical: 'middle', horizontal: 'right' };
          } else {
            cell.value = '';
          }

          cell.font = {
            name: 'Calibri',
            size: 10,
            bold: true,
            color: { argb: 'FF065F46' },
          };
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFECFDF5' },
          };
          cell.border = {
            top: { style: 'medium', color: { argb: 'FF047857' } },
            bottom: { style: 'double', color: { argb: 'FF047857' } },
            left: { style: 'thin', color: { argb: 'FFD1FAE5' } },
            right: { style: 'thin', color: { argb: 'FFD1FAE5' } },
          };
        });
        lastContentRow = totalRowIndex;
      }
    }

    // Pie de documento / firmas corporativas
    const signRowIdx = lastContentRow + 3;
    const signRow = ws.getRow(signRowIdx);
    signRow.height = 22;
    const signLabels = [
      `Elaborado por: ${issuedBy}`,
      'Revisado por: Contabilidad / Operaciones',
      `Vo. Bo. Gerencia · ${company.name}`,
    ];
    signLabels.forEach((lbl, idx) => {
      const targetCol = Math.min(idx + 1, sheetSpec.columns.length);
      const cell = signRow.getCell(targetCol);
      cell.value = lbl;
      cell.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF475569' } };
      cell.border = { top: { style: 'thin', color: { argb: 'FF94A3B8' } } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    // Anchos de columna generosos con buen margen
    sheetSpec.columns.forEach((col, cIdx) => {
      const minW = cIdx === 0 && logoImageId !== null ? Math.max(col.minWidth ?? 22, 22) : (col.minWidth ?? 15);
      const maxW = col.maxWidth ?? 46;
      ws.getColumn(cIdx + 1).width = Math.min(Math.max(maxLengths[cIdx] + 5, minW), maxW);
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = options.filename.endsWith('.xlsx') ? options.filename : `${options.filename}.xlsx`;
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
