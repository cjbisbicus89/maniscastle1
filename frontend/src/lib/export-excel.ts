import ExcelJS from 'exceljs';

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
  columns: ExcelColumnSpec[];
  rows: Array<Record<string, string | number | null | undefined>>;
  totalLabel?: string;
}

export interface CorporateWorkbookOptions {
  filename: string;
  companyName?: string;
  issuedBy?: string;
  sheets: ExcelSheetSpec[];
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

/**
 * Genera y descarga un archivo Excel (.xlsx) corporativo profesional con:
 * - Tipografía Calibri limpia, encabezados verde esmeralda, filas cebreadas y bordes sutiles
 * - Formatos reales de moneda COP ("$ "#,##0) y números (#,##0.##)
 * - Fórmulas reales =SUM(...) en las filas de totales
 * - Anchos de columna generosos (sin textos cortados ni ###)
 * - Márgenes de impresión configurados en horizontal (fitToWidth = 1)
 */
export async function exportCorporateWorkbook(
  options: CorporateWorkbookOptions,
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = options.companyName || "Mani's Castle S.A.S.";
  workbook.created = new Date();
  workbook.modified = new Date();

  const companyName = options.companyName || "MANI'S CASTLE S.A.S.";
  const issuedBy = options.issuedBy || 'Administración';
  const issuedStamp = new Date().toLocaleString('es-CO');

  for (const sheetSpec of options.sheets) {
    const ws = workbook.addWorksheet(sanitizeSheetName(sheetSpec.sheetName), {
      views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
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

    const colCount = Math.max(1, sheetSpec.columns.length);
    const lastColLetter = colIndexToLetter(colCount);

    // Fila 1: Banner corporativo
    ws.mergeCells(`A1:${lastColLetter}1`);
    const titleCell = ws.getCell('A1');
    titleCell.value = `${companyName}  ·  ${sheetSpec.title.toUpperCase()}`;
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
    ws.getRow(1).height = 30;

    // Fila 2: Metadatos de emisión
    ws.mergeCells(`A2:${lastColLetter}2`);
    const subCell = ws.getCell('A2');
    const subParts = [
      `Emitido: ${issuedStamp}`,
      `Responsable: ${issuedBy}`,
      sheetSpec.subtitle || '',
      `Registros: ${sheetSpec.rows.length}`,
    ].filter(Boolean);
    subCell.value = subParts.join('   |   ');
    subCell.font = {
      name: 'Calibri',
      size: 10,
      italic: true,
      color: { argb: 'FF475569' },
    };
    subCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF8FAFC' },
    };
    subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    subCell.border = {
      bottom: { style: 'medium', color: { argb: 'FF047857' } },
    };
    ws.getRow(2).height = 20;

    // Fila 3: Separador limpio
    ws.getRow(3).height = 8;

    // Fila 4: Encabezados de tabla
    const headerRow = ws.getRow(4);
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
      from: { row: 4, column: 1 },
      to: { row: 4, column: colCount },
    };

    // Filas de datos (desde fila 5)
    const firstDataRow = 5;
    const maxLengths = sheetSpec.columns.map((c) => c.header.length + 3);

    if (sheetSpec.rows.length === 0) {
      ws.mergeCells(`A5:${lastColLetter}5`);
      const emptyCell = ws.getCell('A5');
      emptyCell.value = 'Sin registros disponibles para este reporte.';
      emptyCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
      emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
      ws.getRow(5).height = 24;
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
            const strVal = rawVal === null || rawVal === undefined || rawVal === '' ? '—' : String(rawVal);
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
            ? `$ ${Math.round(Number(rawVal ?? 0)).toLocaleString('es-CO')}`.length + 2
            : String(rawVal ?? '').length;
          if (displayLen > maxLengths[cIdx]) {
            maxLengths[cIdx] = displayLen;
          }
        });
      });

      // Fila de Totales con fórmulas reales =SUM(...)
      const hasAnySum = sheetSpec.columns.some((c) => c.sum);
      if (hasAnySum) {
        const lastDataRow = firstDataRow + sheetSpec.rows.length - 1;
        const totalRow = ws.getRow(lastDataRow + 1);
        totalRow.height = 25;

        sheetSpec.columns.forEach((col, cIdx) => {
          const cell = totalRow.getCell(cIdx + 1);
          const colLetter = colIndexToLetter(cIdx + 1);

          if (cIdx === 0) {
            cell.value = sheetSpec.totalLabel || 'TOTAL GENERAL';
            cell.alignment = { vertical: 'middle', horizontal: 'left' };
          } else if (col.sum) {
            cell.value = { formula: `SUM(${colLetter}${firstDataRow}:${colLetter}${lastDataRow})` };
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
      }
    }

    // Anchos de columna generosos con buen margen lateral
    sheetSpec.columns.forEach((col, cIdx) => {
      const minW = col.minWidth ?? 14;
      const maxW = col.maxWidth ?? 44;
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
