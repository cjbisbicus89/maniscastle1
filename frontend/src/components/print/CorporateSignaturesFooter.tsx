'use client';

import React from 'react';
import type { SignatureSlotData } from './signature-types';

interface CorporateSignaturesFooterProps {
  labels: [string, string, string];
  slots?: [SignatureSlotData, SignatureSlotData, SignatureSlotData];
}

export default function CorporateSignaturesFooter({
  labels,
  slots,
}: CorporateSignaturesFooterProps) {
  return (
    <div className='mt-8 grid grid-cols-3 gap-6 text-center text-[10px] text-gray-700'>
      {labels.map((fallbackLabel, idx) => {
        const slot = slots?.[idx];
        const title = slot?.label || fallbackLabel;
        const isElectronic =
          slot?.mode === 'electronic' &&
          Boolean(slot.signerName?.trim() || slot.drawnDataUrl);

        return (
          <div key={idx} className='flex flex-col justify-end'>
            {/* Espacio superior: firma electrónica o espacio en blanco para bolígrafo */}
            <div className='flex h-12 items-end justify-center pb-1'>
              {isElectronic ? (
                slot?.style === 'draw' && slot.drawnDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={slot.drawnDataUrl}
                    alt={`Firma electrónica ${slot.signerName || title}`}
                    className='max-h-11 max-w-[155px] object-contain'
                  />
                ) : (
                  <span
                    className='text-lg italic leading-none text-slate-900'
                    style={{
                      fontFamily: "'Brush Script MT', 'Segoe Script', 'Georgia', cursive, serif",
                    }}
                  >
                    {slot?.signerName}
                  </span>
                )
              ) : null}
            </div>

            {/* Línea de firma */}
            <div className='border-t border-gray-500 pt-1'>
              <p className='font-semibold text-black'>{title}</p>

              {isElectronic ? (
                <div className='mt-0.5 space-y-0.5 leading-tight'>
                  {slot?.signerName && (
                    <p className='text-[9.5px] font-medium text-gray-800'>
                      {slot.signerName}
                      {slot.signerRole ? ` · ${slot.signerRole}` : ''}
                    </p>
                  )}
                  <p className='font-mono text-[8px] text-emerald-900'>
                    Firmado electrónicamente
                    {slot?.signedAt ? ` · ${slot.signedAt}` : ''}
                    {slot?.verificationCode ? ` · ${slot.verificationCode}` : ''}
                  </p>
                </div>
              ) : (
                <p className='mt-0.5 text-[8.5px] text-gray-500'>Firma manual</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
