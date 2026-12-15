'use client';

import React from 'react';
import CorporateSignaturesFooter from './CorporateSignaturesFooter';
import type { SignatureSlotData } from './signature-types';

export interface PrintInfoField {
  label: string;
  value?: string | number | null;
  strong?: boolean;
  fullWidth?: boolean;
}

export interface PrintTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  widthClass?: string;
  mono?: boolean;
  bold?: boolean;
}

export interface PrintTotalRow {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface CorporatePrintDocumentProps {
  companyName?: string;
  subtitle?: string;
  documentTitle: string;
  documentCode: string;
  statusLabel: string;
  leftBoxTitle: string;
  leftFields: PrintInfoField[];
  leftNotes?: string[];
  rightBoxTitle: string;
  rightFields: PrintInfoField[];
  rightFootnote?: string;
  columns: PrintTableColumn[];
  rows: Array<Record<string, React.ReactNode>>;
  bottomLeftLabel?: string;
  bottomLeftText?: string;
  totals?: PrintTotalRow[];
  signatures?: [string, string, string];
  signatureSlots?: [SignatureSlotData, SignatureSlotData, SignatureSlotData];
}

export default function CorporatePrintDocument({
  companyName = "MANI'S CASTLE",
  subtitle = 'ERP Frutos Secos · Gestión Operativa',
  documentTitle,
  documentCode,
  statusLabel,
  leftBoxTitle,
  leftFields,
  leftNotes,
  rightBoxTitle,
  rightFields,
  rightFootnote,
  columns,
  rows,
  bottomLeftLabel,
  bottomLeftText,
  totals,
  signatures = ['Elaborado por', 'Revisado por', 'Aprobado por'],
  signatureSlots,
}: CorporatePrintDocumentProps) {
  const printedDate = new Date().toLocaleDateString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const visibleLeftFields = leftFields.filter(
    (f) => f.value !== undefined && f.value !== null && String(f.value).trim() !== '',
  );
  const visibleRightFields = rightFields.filter(
    (f) => f.value !== undefined && f.value !== null && String(f.value).trim() !== '',
  );
  const visibleLeftNotes = (leftNotes || []).filter((n) => n && n.trim() !== '');

  return (
    <>
      <style>{`@media print { @page { size: auto; margin: 10mm 12mm; } }`}</style>
      <div className='hidden text-[11px] leading-snug text-black print:block'>
        {/* Encabezado corporativo con logo y línea esmeralda */}
        <div className='flex items-start justify-between border-b-2 border-emerald-900 pb-2.5'>
          <div className='flex items-center gap-3'>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src='/logo-real.png'
              alt="Mani's Castle"
              className='h-12 w-auto object-contain'
            />
            <div>
              <p className='text-sm font-bold uppercase tracking-wide text-emerald-950'>
                {companyName}
              </p>
              <p className='text-[10px] text-gray-600'>{subtitle}</p>
            </div>
          </div>

          <div className='text-right'>
            <h1 className='text-base font-extrabold uppercase tracking-wide text-emerald-950'>
              {documentTitle}
            </h1>
            <p className='font-mono text-xs font-bold text-black'>{documentCode}</p>
            <p className='text-[10px] text-gray-600'>
              Estado: <strong className='text-black'>{statusLabel}</strong> · Impreso:{' '}
              {printedDate}
            </p>
          </div>
        </div>

        {/* Dos cajas de metadatos lado a lado (7 / 5) */}
        <div className='mt-2.5 grid grid-cols-12 gap-2.5'>
          <div className='col-span-7 rounded border border-gray-300 p-2.5'>
            <p className='mb-1.5 border-b border-gray-200 pb-1 text-[10px] font-bold uppercase tracking-wide text-emerald-950'>
              {leftBoxTitle}
            </p>
            <div className='space-y-1'>
              {visibleLeftFields.map((field, idx) => (
                <div key={idx}>
                  <span className='text-gray-600'>{field.label}: </span>
                  {field.strong ? (
                    <strong className='text-black'>{field.value}</strong>
                  ) : (
                    <span className='text-black'>{field.value}</span>
                  )}
                </div>
              ))}
            </div>
            {visibleLeftNotes.length > 0 && (
              <div className='mt-2 space-y-0.5 border-t border-gray-200 pt-1.5 text-[10px] text-gray-700'>
                {visibleLeftNotes.map((line, idx) => (
                  <p key={idx}>{line}</p>
                ))}
              </div>
            )}
          </div>

          <div className='col-span-5 rounded border border-gray-300 p-2.5'>
            <p className='mb-1.5 border-b border-gray-200 pb-1 text-[10px] font-bold uppercase tracking-wide text-emerald-950'>
              {rightBoxTitle}
            </p>
            <div className='grid grid-cols-2 gap-x-3 gap-y-1.5'>
              {visibleRightFields.map((field, idx) => (
                <div key={idx} className={field.fullWidth ? 'col-span-2' : ''}>
                  <span className='text-gray-600'>{field.label}: </span>
                  <strong className={field.fullWidth ? 'text-black' : 'block text-black'}>
                    {field.value}
                  </strong>
                </div>
              ))}
            </div>
            {rightFootnote && (
              <div className='mt-2 border-t border-gray-200 pt-1.5 text-[10px] text-gray-700'>
                {rightFootnote}
              </div>
            )}
          </div>
        </div>

        {/* Tabla principal de ítems / lecturas */}
        {columns.length > 0 && (
          <div className='mt-2.5'>
            <table className='w-full border-collapse border border-gray-300 text-[10px]'>
              <thead>
                <tr className='bg-gray-100 text-black'>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`border border-gray-300 px-2 py-1.5 font-bold ${
                        col.widthClass || ''
                      } ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className='border border-gray-300 px-2 py-3 text-center text-gray-500'
                    >
                      Sin registros detallados
                    </td>
                  </tr>
                ) : (
                  rows.map((row, rIdx) => (
                    <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-gray-50/70' : 'bg-white'}>
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`border border-gray-300 px-2 py-1.5 text-black ${
                            col.mono ? 'font-mono' : ''
                          } ${col.bold ? 'font-semibold' : ''} ${
                            col.align === 'right'
                              ? 'text-right'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          }`}
                        >
                          {row[col.key] ?? '—'}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Bloque inferior: Valor en letras / Observaciones + Totales */}
        {(bottomLeftText || (totals && totals.length > 0)) && (
          <div className='mt-2.5 grid grid-cols-12 items-start gap-2.5'>
            <div className='col-span-7'>
              {bottomLeftText && (
                <div className='rounded border border-gray-300 px-2.5 py-2 text-[10px]'>
                  {bottomLeftLabel && (
                    <strong className='uppercase tracking-wide text-emerald-950'>
                      {bottomLeftLabel}:{' '}
                    </strong>
                  )}
                  <span className='italic text-black'>{bottomLeftText}</span>
                </div>
              )}
            </div>

            {totals && totals.length > 0 && (
              <div className='col-span-5 rounded border border-gray-300 px-3 py-2'>
                <div className='space-y-1'>
                  {totals.map((row, idx) =>
                    row.highlight ? (
                      <div
                        key={idx}
                        className='mt-1.5 flex items-center justify-between border-t-2 border-emerald-900 pt-1.5 text-xs font-extrabold text-black'
                      >
                        <span className='uppercase'>{row.label}:</span>
                        <span>{row.value}</span>
                      </div>
                    ) : (
                      <div
                        key={idx}
                        className='flex items-center justify-between text-[11px] text-gray-700'
                      >
                        <span>{row.label}:</span>
                        <span className='font-semibold text-black'>{row.value}</span>
                      </div>
                    ),
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Firmas corporativas (Manual o Electrónica) */}
        <CorporateSignaturesFooter labels={signatures} slots={signatureSlots} />
      </div>
    </>
  );
}
