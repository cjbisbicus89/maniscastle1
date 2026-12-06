import { useState, useEffect } from 'react';

/**
 * Hook personalizado para manejo de timezone
 * Proporciona funciones para trabajar con diferentes zonas horarias
 */
export const useTimezone = () => {
  const [timezone, setTimezone] = useState<string>('');
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    // Detectar timezone del navegador
    const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setTimezone(detectedTimezone);
  }, []);

  /**
   * Convierte una fecha a la timezone especificada
   */
  const convertToTimezone = (date: Date | string, targetTimezone?: string): Date => {
    if (!isClient) return new Date(date);
    
    const targetTz = targetTimezone || timezone;
    const sourceDate = typeof date === 'string' ? new Date(date) : date;
    
    // Formatear en la timezone objetivo y parsear de nuevo
    const formatted = sourceDate.toLocaleString('en-US', {
      timeZone: targetTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    
    return new Date(formatted);
  };

  /**
   * Formatea una fecha en la timezone especificada
   */
  const formatDate = (
    date: Date | string,
    options?: Intl.DateTimeFormatOptions,
    targetTimezone?: string
  ): string => {
    if (!isClient) return String(date);
    
    const targetTz = targetTimezone || timezone;
    const sourceDate = typeof date === 'string' ? new Date(date) : date;
    
    const defaultOptions: Intl.DateTimeFormatOptions = {
      timeZone: targetTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    };
    
    return sourceDate.toLocaleString('es-ES', { ...defaultOptions, ...options });
  };

  /**
   * Formatea una fecha como relativa (hace X minutos, etc.)
   */
  const formatRelativeTime = (date: Date | string): string => {
    if (!isClient) return String(date);
    
    const sourceDate = typeof date === 'string' ? new Date(date) : date;
    const now = new Date();
    const diffMs = now.getTime() - sourceDate.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'ahora mismo';
    if (diffMins < 60) return `hace ${diffMins} minuto${diffMins !== 1 ? 's' : ''}`;
    if (diffHours < 24) return `hace ${diffHours} hora${diffHours !== 1 ? 's' : ''}`;
    if (diffDays < 7) return `hace ${diffDays} día${diffDays !== 1 ? 's' : ''}`;
    
    // Para fechas más antiguas, mostrar la fecha completa
    return formatDate(sourceDate, {
      day: 'numeric',
      month: 'short',
      year: diffDays >= 365 ? 'numeric' : undefined
    });
  };

  /**
   * Obtiene el offset de una timezone en minutos
   */
  const getTimezoneOffset = (targetTimezone?: string): number => {
    if (!isClient) return 0;
    
    const targetTz = targetTimezone || timezone;
    const now = new Date();
    const utcTime = new Date(now.getTime() + (now.getTimezoneOffset() * 60000));
    const targetTime = new Date(utcTime.toLocaleString('en-US', { timeZone: targetTz }));
    
    return (targetTime.getTime() - utcTime.getTime()) / 60000;
  };

  /**
   * Verifica si una fecha está en el día actual en la timezone especificada
   */
  const isToday = (date: Date | string, targetTimezone?: string): boolean => {
    if (!isClient) return false;
    
    const targetTz = targetTimezone || timezone;
    const sourceDate = typeof date === 'string' ? new Date(date) : date;
    const now = new Date();
    
    const sourceDateInTz = convertToTimezone(sourceDate, targetTz);
    const nowInTz = convertToTimezone(now, targetTz);
    
    return sourceDateInTz.toDateString() === nowInTz.toDateString();
  };

  /**
   * Lista de timezones comunes
   */
  const commonTimezones = [
    { value: 'America/Mexico_City', label: 'Ciudad de México (GMT-6)' },
    { value: 'America/New_York', label: 'Nueva York (GMT-5)' },
    { value: 'America/Chicago', label: 'Chicago (GMT-6)' },
    { value: 'America/Denver', label: 'Denver (GMT-7)' },
    { value: 'America/Los_Angeles', label: 'Los Ángeles (GMT-8)' },
    { value: 'Europe/London', label: 'Londres (GMT+0)' },
    { value: 'Europe/Paris', label: 'París (GMT+1)' },
    { value: 'Europe/Berlin', label: 'Berlín (GMT+1)' },
    { value: 'Asia/Tokyo', label: 'Tokio (GMT+9)' },
    { value: 'Asia/Shanghai', label: 'Shanghái (GMT+8)' },
    { value: 'Australia/Sydney', label: 'Sídney (GMT+10)' },
    { value: 'UTC', label: 'UTC (GMT+0)' }
  ];

  /**
   * Obtiene todas las timezones disponibles
   */
  const getAvailableTimezones = (): string[] => {
    if (!isClient) return [];
    
    // Fallback para navegadores que no soportan supportedValuesOf
    return commonTimezones.map(tz => tz.value);
  };

  return {
    timezone,
    setTimezone,
    isClient,
    convertToTimezone,
    formatDate,
    formatRelativeTime,
    getTimezoneOffset,
    isToday,
    commonTimezones,
    getAvailableTimezones
  };
};

export default useTimezone;
