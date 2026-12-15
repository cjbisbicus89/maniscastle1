/**
 * 🌐 USE APP TRANSLATION - Hook personalizado de i18n
 * 
 * Abstracción sobre react-i18next con:
 * - Cambio de idioma dinámico
 * - Formateo de fechas/números/monedas
 * - Detección de idioma disponible
 * - Persistencia en localStorage
 */

import { useTranslation } from 'react-i18next';
import { useCallback, useMemo } from 'react';

interface UseAppTranslationReturn {
  /** Función de traducción principal */
  t: (key: string, options?: Record<string, any>) => string;
  
  /** Cambiar idioma */
  changeLanguage: (lng: 'es' | 'en') => Promise<void>;
  
  /** Idioma actual */
  currentLanguage: string;
  
  /** Idiomas disponibles */
  availableLanguages: Array<{ code: string; name: string }>;
  
  /** Formatear fecha según idioma */
  formatDate: (date: Date | string, options?: Intl.DateTimeFormatOptions) => string;
  
  /** Formatear número según idioma */
  formatNumber: (num: number, options?: Intl.NumberFormatOptions) => string;
  
  /** Formatear moneda */
  formatCurrency: (amount: number, currency?: string) => string;
  
  /** Verificar si existe traducción */
  exists: (key: string) => boolean;
}

export function useAppTranslation(namespace?: string): UseAppTranslationReturn {
  const { t, i18n } = useTranslation(namespace);

  /** Cambiar idioma con persistencia */
  const changeLanguage = useCallback(async (lng: 'es' | 'en') => {
    await i18n.changeLanguage(lng);
    localStorage.setItem('app-language', lng);
  }, [i18n]);

  /** Idioma actual */
  const currentLanguage = useMemo(() => i18n.language || 'es', [i18n.language]);

  /** Idiomas disponibles */
  const availableLanguages = useMemo(() => [
    { code: 'es', name: 'Español' },
    { code: 'en', name: 'English' },
  ], []);

  /** Formatear fecha según locale actual */
  const formatDate = useCallback((date: Date | string, options?: Intl.DateTimeFormatOptions) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat(currentLanguage, {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...options,
    }).format(d);
  }, [currentLanguage]);

  /** Formatear número según locale actual */
  const formatNumber = useCallback((num: number, options?: Intl.NumberFormatOptions) => {
    return new Intl.NumberFormat(currentLanguage, options).format(num);
  }, [currentLanguage]);

  /** Formatear moneda */
  const formatCurrency = useCallback((amount: number, currency = 'COP') => {
    return new Intl.NumberFormat(currentLanguage, {
      style: 'currency',
      currency,
    }).format(amount);
  }, [currentLanguage]);

  /** Verificar si existe traducción */
  const exists = useCallback((key: string) => {
    return i18n.exists(key);
  }, [i18n]);

  return {
    t: (key: string, options?: Record<string, any>) => t(key, options),
    changeLanguage,
    currentLanguage,
    availableLanguages,
    formatDate,
    formatNumber,
    formatCurrency,
    exists,
  };
}
