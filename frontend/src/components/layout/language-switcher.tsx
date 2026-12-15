'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import { IconWorld } from '@tabler/icons-react';

const LANG_STORAGE_KEY = 'erp_language';

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const currentLang = (i18n.language || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';

  const switchLanguage = (lang: 'es' | 'en') => {
    if (lang === currentLang) return;
    i18n.changeLanguage(lang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      // Ignorar errores de almacenamiento
    }
  };

  return (
    <div
      className='inline-flex h-8 items-center rounded-lg border border-border/70 bg-background/80 p-0.5 text-xs shadow-2xs'
      role='group'
      aria-label='Selector de idioma'
      title={currentLang === 'es' ? 'Cambiar idioma (Español / English)' : 'Switch language (Español / English)'}
    >
      <IconWorld className='mx-1.5 h-3.5 w-3.5 text-muted-foreground' />
      <button
        type='button'
        onClick={() => switchLanguage('es')}
        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
          currentLang === 'es'
            ? 'bg-emerald-700 text-white shadow-2xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        ES
      </button>
      <button
        type='button'
        onClick={() => switchLanguage('en')}
        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
          currentLang === 'en'
            ? 'bg-emerald-700 text-white shadow-2xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        EN
      </button>
    </div>
  );
}
