'use client';

import React, { useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/lib/i18n';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem('erp_language');
      if (savedLang === 'en' || savedLang === 'es') {
        if (i18n.language !== savedLang) {
          i18n.changeLanguage(savedLang);
        }
        document.documentElement.lang = savedLang;
      }
    } catch {
      // Ignorar errores de almacenamiento
    }
    setMounted(true);
  }, []);

  // Durante SSR o antes de montar, no renderizamos el Provider para evitar desajustes de hidratación
  // pero permitimos que los hijos se rendericen (aunque sea con las claves)
  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <I18nextProvider i18n={i18n}>
      {children}
    </I18nextProvider>
  );
};

export default I18nProvider;
