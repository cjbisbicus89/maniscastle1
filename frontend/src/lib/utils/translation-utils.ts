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
  const { t, i18n } = useTranslation(['inventory', 'common', 'purchases']);
  const isEnglish = (i18n.language || 'es').toLowerCase().startsWith('en');

  const translateInspectionType = (type: string): string => {
    const typeMapEs: Record<string, string> = {
      Incoming: 'Entrada (MP)',
      'In Process': 'En Proceso',
      Outgoing: 'Salida (PT)',
    };
    const typeMapEn: Record<string, string> = {
      Incoming: 'Incoming (RM)',
      'In Process': 'In Process',
      Outgoing: 'Outgoing (FG)',
    };
    if (isEnglish && typeMapEn[type]) return typeMapEn[type];
    if (!isEnglish && typeMapEs[type]) return typeMapEs[type];

    let translated = t(`inventory:quality_inspection.types.${type}`, '');
    if (translated && translated !== `inventory:quality_inspection.types.${type}`) {
      return translated;
    }
    const normalizedType = type.replace(/\s+/g, '_');
    translated = t(`inventory:quality_inspection.types.${normalizedType}`, '');
    if (translated && translated !== `inventory:quality_inspection.types.${normalizedType}`) {
      return translated;
    }
    return type;
  };

  const translateStatus = (status: string): string => {
    const statusMapEs: Record<string, string> = {
      Accepted: 'Aprobada',
      Rejected: 'Rechazada',
      Draft: 'Borrador',
      Cancelled: 'Anulada',
      Submitted: 'Validada',
    };
    const statusMapEn: Record<string, string> = {
      Accepted: 'Accepted',
      Rejected: 'Rejected',
      Draft: 'Draft',
      Cancelled: 'Cancelled',
      Submitted: 'Submitted',
    };
    if (isEnglish && statusMapEn[status]) return statusMapEn[status];
    if (!isEnglish && statusMapEs[status]) return statusMapEs[status];

    let translated = t(`common:statuses.${status}`, '');
    if (translated && translated !== `common:statuses.${status}`) {
      return translated;
    }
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
