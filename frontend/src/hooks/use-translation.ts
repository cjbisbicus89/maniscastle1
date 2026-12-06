import { useTranslation } from 'react-i18next';
import { useCallback, useMemo } from 'react';
import i18n from '../lib/i18n';

// Translation hook with enhanced functionality
export const useTranslationEnhanced = (namespace?: string) => {
  const { t, i18n: i18nInstance, ready } = useTranslation(namespace);

  // Enhanced translate function with better error handling
  const translate = useCallback((key: string, options?: any) => {
    try {
      const result = t(key, options);
      
      // Log missing translations in development
      if (process.env.NODE_ENV === 'development' && result === key) {
        console.warn(`Missing translation: ${key} for language: ${i18nInstance.language}`);
      }
      
      return result;
    } catch (error) {
      console.error(`Translation error for key: ${key}`, error);
      return key; // Return key as fallback
    }
  }, [t, i18nInstance.language]);

  // Format translation with variables
  const format = useCallback((key: string, variables: Record<string, any>) => {
    return translate(key, { replace: variables });
  }, [translate]);

  // Check if translation exists
  const exists = useCallback((key: string) => {
    return i18nInstance.exists(key);
  }, [i18nInstance]);

  // Change language
  const changeLanguage = useCallback(async (lng: string) => {
    try {
      await i18nInstance.changeLanguage(lng);
      return true;
    } catch (error) {
      console.error('Failed to change language:', error);
      return false;
    }
  }, [i18nInstance]);

  // Get current language
  const currentLanguage = useMemo(() => i18nInstance.language, [i18nInstance.language]);

  // Get supported languages
  const supportedLanguages = useMemo(() => ['en', 'es'], []);

  // Check if current language is RTL
  const isRTL = useMemo(() => {
    // Add RTL languages here if needed
    const rtlLanguages = ['ar', 'he', 'fa'];
    return rtlLanguages.includes(currentLanguage);
  }, [currentLanguage]);

  // Get language display name
  const getLanguageDisplayName = useCallback((lng: string) => {
    const names: Record<string, string> = {
      en: 'English',
      es: 'Español',
      fr: 'Français',
      de: 'Deutsch',
      it: 'Italiano',
      pt: 'Português',
      ru: 'Русский',
      zh: '中文',
      ja: '日本語',
      ko: '한국어',
      ar: 'العربية',
      he: 'עברית',
      fa: 'فارسی',
    };
    return names[lng] || lng.toUpperCase();
  }, []);

  // Format date/time according to current locale
  const formatDateTime = useCallback((date: Date | string, options?: Intl.DateTimeFormatOptions) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat(currentLanguage, {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...options,
    }).format(dateObj);
  }, [currentLanguage]);

  // Format number according to current locale
  const formatNumber = useCallback((number: number, options?: Intl.NumberFormatOptions) => {
    return new Intl.NumberFormat(currentLanguage, options).format(number);
  }, [currentLanguage]);

  // Format currency according to current locale
  const formatCurrency = useCallback((amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat(currentLanguage, {
      style: 'currency',
      currency,
    }).format(amount);
  }, [currentLanguage]);

  // Format percentage according to current locale
  const formatPercentage = useCallback((value: number, options?: Intl.NumberFormatOptions) => {
    return new Intl.NumberFormat(currentLanguage, {
      style: 'percent',
      ...options,
    }).format(value);
  }, [currentLanguage]);

  // Pluralization helper
  const pluralize = useCallback((key: string, count: number, options?: any) => {
    return translate(key, { count, ...options });
  }, [translate]);

  // Context-based translation
  const translateWithContext = useCallback((key: string, context: string, options?: any) => {
    return translate(`${key}_${context}`, options);
  }, [translate]);

  // Namespace-specific translation
  const translateNS = useCallback((ns: string, key: string, options?: any) => {
    return i18nInstance.t(`${ns}:${key}`, options);
  }, [i18nInstance]);

  return {
    // Core translation functions
    t: translate,
    format,
    exists,
    
    // Language management
    changeLanguage,
    currentLanguage,
    supportedLanguages,
    isRTL,
    getLanguageDisplayName,
    
    // Formatting functions
    formatDateTime,
    formatNumber,
    formatCurrency,
    formatPercentage,
    
    // Advanced translation features
    pluralize,
    translateWithContext,
    translateNS,
    
    // React i18next properties
    i18n: i18nInstance,
    ready,
  };
};

// Default export for backward compatibility
export const useAppTranslation = useTranslationEnhanced;

// Export type for better TypeScript support
export type TranslationHook = ReturnType<typeof useTranslationEnhanced>;
