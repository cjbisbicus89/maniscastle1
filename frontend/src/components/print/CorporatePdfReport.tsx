'use client';

import React from 'react';
import CorporateSignaturesFooter from './CorporateSignaturesFooter';
import type { SignatureSlotData } from './signature-types';

export interface PdfReportColumn {
  header: string;
  key: string;
  align?: 'left' | 'center' | 'right';
}

export interface PdfReportKpi {
  label: string;
  value: string | number;
}

export interface CorporatePdfReportProps {
  title: string;
  subtitle?: string;
  kpis?: PdfReportKpi[];
  columns: PdfReportColumn[];
  rows: Array<Record<string, string | number | null | undefined>>;
  totalsRow?: Record<string, string | number | null | undefined>;
  signatureLabels: [string, string, string];
  signatureSlots: [SignatureSlotData, SignatureSlotData, SignatureSlotData];
}

/**
 * Marca de agua suave en blanco y negro reutilizable para cualquier documento PDF.
 */
export function CorporatePrintWatermark() {
  return (
    <div
      aria-hidden='true'
      className='pointer-events-none fixed inset-0 z-0 hidden items-center justify-center print:flex'
    >
      <div className='flex flex-col items-center justify-center opacity-[0.06] -rotate-12 select-none grayscale'>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src='/logo-real.png'
          alt=''
          className='h-64 w-auto object-contain grayscale'
        />
        <p className='mt-2 text-2xl font-extrabold tracking-[0.28em] uppercase text-black'>
          MANI&apos;S CASTLE S.A.S.
        </p>
      </div>
    </div>
  );
}

/**
 * Plantilla ejecutiva en BLANCO Y NEGRO exclusiva para impresión / PDF (hidden print:block).
 * - Marca de agua suave en escala de grises centrada en cada hoja
 * - Membrete corporativo en blanco y negro con fecha/hora en tiempo real
 * - Resumen de KPIs reales en una sola franja limpia
 * - Tabla formal solo con datos reales (cero botones, cero buscadores, sin columna Acciones)
 * - Bloque exacto de 3 firmas (Firma Digital y Firma Manual intactas)
 */
export default function CorporatePdfReport({
  title,
  subtitle,
  kpis,
  columns,
  rows,
  totalsRow,
  signatureLabels,
  signatureSlots,
}: CorporatePdfReportProps) {
  return (
    <div className='relative hidden w-full bg-white text-black print:block'>
      <CorporatePrintWatermark />

      {/* Contenido principal por encima de la marca de agua */}
      <div className='relative z-10 w-full bg-transparent'>
        {/* 1. Membrete corporativo oficial A COLOR en la parte superior */}
        <div className='print-keep-color mb-3 flex items-center justify-between border-b-2 border-emerald-800 pb-2.5'>
          <div className='flex items-center gap-3'>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src='/logo-real.png'
              alt="Mani's Castle"
              className='h-12 w-auto object-contain'
            />
            <div>
              <p className='text-base font-bold leading-tight text-emerald-900'>
                Mani&apos;s Castle S.A.S.
              </p>
              <p className='text-[11px] font-bold uppercase tracking-wide text-emerald-800'>
                {title}
              </p>
              {subtitle && <p className='text-[10px] text-slate-600'>{subtitle}</p>}
            </div>
          </div>
          <div className='text-right text-[10px] leading-snug text-slate-600'>
            <p className='font-semibold text-slate-900'>
              Emitido en tiempo real: {new Date().toLocaleString('es-CO')}
            </p>
            <p>Registros incluidos: {rows.length}</p>
            <p className='text-[9px] font-semibold uppercase tracking-wider text-emerald-800'>
              Documento Oficial · ERP Frutos Secos
            </p>
          </div>
        </div>

        {/* 2. Franja compacta de KPIs reales en Blanco y Negro */}
        <div className='grayscale'>
        {kpis && kpis.length > 0 && (
          <div
            className='mb-3 grid gap-2 border border-neutral-800 bg-neutral-100 px-3 py-2'
            style={{ gridTemplateColumns: `repeat(${Math.min(kpis.length, 4)}, minmax(0, 1fr))` }}
          >
            {kpis.map((kpi, idx) => (
              <div key={idx} className='min-w-0'>
                <p className='text-[9px] font-semibold uppercase tracking-wide text-neutral-700'>
                  {kpi.label}
                </p>
                <p className='text-sm font-bold text-black tabular-nums'>{kpi.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* 3. Tabla formal en Blanco y Negro solo con datos reales */}
        <table className='w-full border-collapse text-[10px]'>
          <thead style={{ display: 'table-header-group' }}>
            <tr className='border-y-2 border-black bg-neutral-200 text-black'>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`border border-neutral-500 px-2 py-1.5 font-bold uppercase tracking-wide text-black ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className='border border-neutral-400 px-3 py-4 text-center italic text-neutral-600'
                >
                  Sin registros disponibles para mostrar.
                </td>
              </tr>
            ) : (
              rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                  className={rIdx % 2 === 1 ? 'bg-neutral-50' : 'bg-white'}
                >
                  {columns.map((col) => {
                    const val = row[col.key];
                    const display =
                      val === null || val === undefined || val === '' ? '—' : String(val);
                    return (
                      <td
                        key={col.key}
                        className={`border border-neutral-400 px-2 py-1.5 text-black ${
                          col.align === 'right'
                            ? 'text-right tabular-nums'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                        }`}
                      >
                        {display}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
          {totalsRow && rows.length > 0 && (
            <tfoot>
              <tr className='border-t-2 border-black bg-neutral-200 font-bold text-black'>
                {columns.map((col) => {
                  const val = totalsRow[col.key];
                  return (
                    <td
                      key={col.key}
                      className={`border border-neutral-500 px-2 py-1.5 text-black ${
                        col.align === 'right'
                          ? 'text-right tabular-nums'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      {val === null || val === undefined ? '' : String(val)}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>

        {/* 4. Bloque exacto de 3 firmas (Firma Digital y Firma Manual intactas) */}
        <div style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
          <CorporateSignaturesFooter labels={signatureLabels} slots={signatureSlots} />
        </div>
        </div>
      </div>
    </div>
  );
}
