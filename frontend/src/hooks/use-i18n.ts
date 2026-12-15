import { useTranslation } from 'react-i18next';

/**
 * Hook personalizado para internacionalización
 * Proporciona funciones de traducción con tipado seguro
 */
export const useI18n = () => {
  const { t, i18n } = useTranslation();

  return {
    t,
    i18n,
    currentLanguage: i18n.language,
    changeLanguage: i18n.changeLanguage,
    isRTL: i18n.dir() === 'rtl',
    
    // Métodos de conveniencia para namespaces comunes
    common: (key: string, options?: any) => t(`common:${key}`, options),
    users: (key: string, options?: any) => t(`users:${key}`, options),
    roles: (key: string, options?: any) => t(`roles:${key}`, options),
    permissions: (key: string, options?: any) => t(`permissions:${key}`, options),
    audit: (key: string, options?: any) => t(`audit:${key}`, options),
    navigation: (key: string, options?: any) => t(`navigation:${key}`, options),
    errors: (key: string, options?: any) => t(`errors:${key}`, options),
    auth: (key: string, options?: any) => t(`auth:${key}`, options),
    dashboard: (key: string, options?: any) => t(`dashboard:${key}`, options),
    
    // Método genérico con fallback
    translate: (key: string, options?: any, fallback?: string) => {
      const result = t(key, options);
      return result === key ? (fallback || key) : result;
    }
  };
};

export default useI18n;
