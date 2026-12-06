/**
 * UTILIDADES DE TRADUCCIÓN
 * 
 * Funciones para traducir valores que vienen del BFF en inglés
 */

import { useTranslation } from 'react-i18next';

/**
 * Hook para traducir tipos de movimiento de stock
 */
export const useStockEntryTranslation = () => {
  const { t } = useTranslation(['inventory', 'common']);

  const translateStockEntryType = (type: string): string => {
    // Primero intentar con el valor original (con espacios)
    let translated = t(`inventory:stock_entry.types.${type}`, '');
    if (translated && translated !== `inventory:stock_entry.types.${type}`) {
      return translated;
    }
    // Fallback: reemplazar espacios con guiones bajos
    const normalizedType = type.replace(/\s+/g, '_');
    translated = t(`inventory:stock_entry.types.${normalizedType}`, '');
    if (translated && translated !== `inventory:stock_entry.types.${normalizedType}`) {
      return translated;
    }
    // Fallback al valor original
    return type;
  };

  const translatePurpose = (purpose: string): string => {
    // Primero intentar con el valor original (con espacios)
    let translated = t(`inventory:stock_entry.purposes.${purpose}`, '');
    if (translated && translated !== `inventory:stock_entry.purposes.${purpose}`) {
      return translated;
    }
    // Fallback: reemplazar espacios con guiones bajos
    const normalizedPurpose = purpose.replace(/\s+/g, '_');
    translated = t(`inventory:stock_entry.purposes.${normalizedPurpose}`, '');
    if (translated && translated !== `inventory:stock_entry.purposes.${normalizedPurpose}`) {
      return translated;
    }
    // Fallback al valor original
    return purpose;
  };

  const translateStatus = (status: string): string => {
    // Primero intentar con el valor original (con espacios)
    let translated = t(`common:statuses.${status}`, '');
    if (translated && translated !== `common:statuses.${status}`) {
      return translated;
    }
    // Fallback: reemplazar espacios con guiones bajos
    const normalizedStatus = status.replace(/\s+/g, '_');
    translated = t(`common:statuses.${normalizedStatus}`, '');
    if (translated && translated !== `common:statuses.${normalizedStatus}`) {
      return translated;
    }
    // Fallback al valor original
    return status;
  };

  return {
    translateStockEntryType,
    translatePurpose,
    translateStatus,
  };
};

/**
 * Hook para traducir tipos de inspección de calidad
 */
export const useQualityInspectionTranslation = () => {
  const { t } = useTranslation(['inventory', 'common', 'purchases']);

  const translateInspectionType = (type: string): string => {
    // Primero intentar con el valor original (con espacios)
    let translated = t(`inventory.quality_inspection.types.${type}`, '');
    if (translated && translated !== `inventory.quality_inspection.types.${type}`) {
      return translated;
    }
    // Fallback: reemplazar espacios con guiones bajos
    const normalizedType = type.replace(/\s+/g, '_');
    translated = t(`inventory.quality_inspection.types.${normalizedType}`, '');
    if (translated && translated !== `inventory.quality_inspection.types.${normalizedType}`) {
      return translated;
    }
    // Fallback a purchases.quality_inspection (lowercase)
    translated = t(`purchases.quality_inspection.${type.toLowerCase()}`, '');
    if (translated && translated !== `purchases.quality_inspection.${type.toLowerCase()}`) {
      return translated;
    }
    // Fallback al valor original
    return type;
  };

  const translateStatus = (status: string): string => {
    // Primero intentar con el valor original (con espacios)
    let translated = t(`statuses.${status}`, '');
    if (translated && translated !== `statuses.${status}`) {
      return translated;
    }
    // Fallback: reemplazar espacios con guiones bajos
    const normalizedStatus = status.replace(/\s+/g, '_');
    translated = t(`statuses.${normalizedStatus}`, '');
    if (translated && translated !== `statuses.${normalizedStatus}`) {
      return translated;
    }
    // Fallback a purchases.quality_inspection (lowercase)
    translated = t(`purchases.quality_inspection.${status.toLowerCase()}`, '');
    if (translated && translated !== `purchases.quality_inspection.${status.toLowerCase()}`) {
      return translated;
    }
    // Fallback al valor original
    return status;
  };

  return {
    translateInspectionType,
    translateStatus,
  };
};

/**
 * Hook para traducir estados genéricos
 */
export const useStatusTranslation = () => {
  const { t } = useTranslation(['common']);

  const translateStatus = (status: string): string => {
    // Primero intentar con el valor original (con espacios)
    let translated = t(`common:statuses.${status}`, '');
    if (translated && translated !== `common:statuses.${status}`) {
      return translated;
    }
    // Fallback: reemplazar espacios con guiones bajos
    const normalizedStatus = status.replace(/\s+/g, '_');
    translated = t(`common:statuses.${normalizedStatus}`, '');
    if (translated && translated !== `common:statuses.${normalizedStatus}`) {
      return translated;
    }
    // Fallback al valor original
    return status;
  };

  return { translateStatus };
};
