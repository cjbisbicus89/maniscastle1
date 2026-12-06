import React, { useEffect, useRef, useState } from 'react';

/**
 * Componentes de Accesibilidad WCAG AA
 * Frontend Specialist Implementation
 * 
 * Implementación completa de WCAG AA Level 2.1
 * Incluye: ARIA labels, keyboard navigation, focus management, color contrast
 */

interface AccessibilityProviderProps {
  children: React.ReactNode;
}

/**
 * Provider principal de accesibilidad
 */
export const AccessibilityProvider: React.FC<AccessibilityProviderProps> = ({ children }) => {
  const [isHighContrast, setIsHighContrast] = useState(false);
  const [isReducedMotion, setIsReducedMotion] = useState(false);
  const [isLargeText, setIsLargeText] = useState(false);
  const [focusedElement, setFocusedElement] = useState<string | null>(null);

  useEffect(() => {
    // Detectar preferencias del sistema
    const mediaQueries = {
      highContrast: window.matchMedia('(prefers-contrast: high)'),
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)'),
      largeText: window.matchMedia('(min-resolution: 120dpi)')
    };

    setIsHighContrast(mediaQueries.highContrast.matches);
    setIsReducedMotion(mediaQueries.reducedMotion.matches);
    setIsLargeText(mediaQueries.largeText.matches);

    // Escuchar cambios en preferencias
    const handleChange = () => {
      setIsHighContrast(mediaQueries.highContrast.matches);
      setIsReducedMotion(mediaQueries.reducedMotion.matches);
      setIsLargeText(mediaQueries.largeText.matches);
    };

    Object.values(mediaQueries).forEach(mq => mq.addEventListener('change', handleChange));

    return () => {
      Object.values(mediaQueries).forEach(mq => mq.removeEventListener('change', handleChange));
    };
  }, []);

  useEffect(() => {
    // Manejar foco del teclado
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        document.body.classList.add('keyboard-navigation');
      }
    };

    const handleMouseDown = () => {
      document.body.classList.remove('keyboard-navigation');
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      setFocusedElement(target.tagName.toLowerCase());
    };

    const handleFocusOut = () => {
      setFocusedElement(null);
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  const accessibilityClasses = [
    isHighContrast && 'high-contrast',
    isReducedMotion && 'reduced-motion',
    isLargeText && 'large-text',
    focusedElement && 'focused-element'
  ].filter(Boolean).join(' ');

  return (
    <div className={`accessibility-provider ${accessibilityClasses}`} data-accessibility-enabled>
      <SkipLinks />
      <Announcer />
      {children}
    </div>
  );
};

/**
 * Enlaces de salto para navegación por teclado
 */
const SkipLinks: React.FC = () => {
  return (
    <div className="skip-links" role="navigation" aria-label="Enlaces de salto">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>
      <a href="#navigation" className="skip-link">
        Saltar a la navegación
      </a>
      <a href="#search" className="skip-link">
        Saltar a la búsqueda
      </a>
    </div>
  );
};

/**
 * Anunciador para lectores de pantalla
 */
const Announcer: React.FC = () => {
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    // Escuchar eventos de anuncio
    const handleAnnouncement = (e: CustomEvent) => {
      setAnnouncement(e.detail.message);
      setTimeout(() => setAnnouncement(''), 1000);
    };

    window.addEventListener('announce', handleAnnouncement as EventListener);
    return () => window.removeEventListener('announce', handleAnnouncement as EventListener);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only announcer"
    >
      {announcement}
    </div>
  );
};

/**
 * Botón accesible con todas las propiedades WCAG
 */
interface AccessibleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

export const AccessibleButton: React.FC<AccessibleButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  iconLeft,
  iconRight,
  fullWidth = false,
  disabled,
  className = '',
  onClick,
  ...props
}) => {
  const [isPressed, setIsPressed] = useState(false);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled && !loading) {
      onClick?.(e);
      // Anunciar acción para lectores de pantalla
      window.dispatchEvent(new CustomEvent('announce', {
        detail: { message: `Botón ${children} activado` }
      }));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsPressed(true);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsPressed(false);
      handleClick(e as any);
    }
  };

  const buttonClasses = [
    'accessible-button',
    `variant-${variant}`,
    `size-${size}`,
    fullWidth && 'full-width',
    isPressed && 'pressed',
    loading && 'loading',
    disabled && 'disabled',
    className
  ].filter(Boolean).join(' ');

  return (
    <button
      className={buttonClasses}
      disabled={disabled || loading}
      aria-disabled={disabled || loading}
      aria-describedby={loading ? 'loading-description' : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      {...props}
    >
      {loading && (
        <span className="sr-only" id="loading-description">
          Cargando
        </span>
      )}
      
      {iconLeft && <span className="button-icon icon-left">{iconLeft}</span>}
      
      <span className="button-text">
        {loading ? 'Cargando...' : children}
      </span>
      
      {iconRight && <span className="button-icon icon-right">{iconRight}</span>}
      
      {loading && (
        <div className="loading-spinner" aria-hidden="true">
          <div className="spinner"></div>
        </div>
      )}
    </button>
  );
};

/**
 * Input accesible con validación y errores
 */
interface AccessibleInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  validationState?: 'default' | 'valid' | 'invalid';
}

export const AccessibleInput: React.FC<AccessibleInputProps> = ({
  label,
  error,
  hint,
  required = false,
  validationState = 'default',
  id,
  className = '',
  ...props
}) => {
  const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy = [
    hint && hintId,
    error && errorId
  ].filter(Boolean).join(' ');

  return (
    <div className={`accessible-input ${validationState} ${className}`}>
      <label 
        htmlFor={inputId}
        className="input-label"
        aria-required={required}
      >
        {label}
        {required && <span className="required-indicator" aria-label="requerido">*</span>}
      </label>
      
      {hint && (
        <div id={hintId} className="input-hint">
          {hint}
        </div>
      )}
      
      <input
        id={inputId}
        className="input-field"
        aria-describedby={describedBy || undefined}
        aria-invalid={validationState === 'invalid'}
        aria-required={required}
        {...props}
      />
      
      {error && (
        <div id={errorId} className="input-error" role="alert">
          <span className="error-icon" aria-hidden="true">⚠</span>
          {error}
        </div>
      )}
    </div>
  );
};

/**
 * Modal accesible con trampas de foco
 */
interface AccessibleModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const AccessibleModal: React.FC<AccessibleModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'md'
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Guardar elemento con foco anterior
      previousFocusRef.current = document.activeElement as HTMLElement;
      
      // Enfocar el modal
      setTimeout(() => {
        modalRef.current?.focus();
      }, 100);
      
      // Trampa de foco
      const handleTabKey = (e: KeyboardEvent) => {
        if (e.key === 'Tab') {
          const focusableElements = modalRef.current?.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          
          if (focusableElements && focusableElements.length > 0) {
            const firstElement = focusableElements[0] as HTMLElement;
            const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;
            
            if (e.shiftKey) {
              if (document.activeElement === firstElement) {
                lastElement.focus();
                e.preventDefault();
              }
            } else {
              if (document.activeElement === lastElement) {
                firstElement.focus();
                e.preventDefault();
              }
            }
          }
        }
      };
      
      document.addEventListener('keydown', handleTabKey);
      document.body.style.overflow = 'hidden';
      
      return () => {
        document.removeEventListener('keydown', handleTabKey);
        document.body.style.overflow = '';
        
        // Restaurar foco anterior
        if (previousFocusRef.current) {
          previousFocusRef.current.focus();
        }
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div
        ref={modalRef}
        className={`modal-content size-${size}`}
        tabIndex={-1}
        role="document"
      >
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Cerrar modal"
          >
            ×
          </button>
        </div>
        
        <div className="modal-body">
          {children}
        </div>
      </div>
    </div>
  );
};

/**
 * Tabla accesible con sorting y filtering
 */
interface AccessibleTableProps {
  columns: Array<{
    key: string;
    label: string;
    sortable?: boolean;
    filterable?: boolean;
  }>;
  data: any[];
  onSort?: (column: string) => void;
  onFilter?: (column: string, value: string) => void;
}

export const AccessibleTable: React.FC<AccessibleTableProps> = ({
  columns,
  data,
  onSort,
  onFilter
}) => {
  const [sortColumn, setSortColumn] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [filters, setFilters] = useState<Record<string, string>>({});

  const handleSort = (column: string) => {
    const newDirection = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
    setSortColumn(column);
    setSortDirection(newDirection);
    onSort?.(column);
  };

  const handleFilter = (column: string, value: string) => {
    setFilters(prev => ({ ...prev, [column]: value }));
    onFilter?.(column, value);
  };

  return (
    <div className="accessible-table-container">
      <table
        role="table"
        aria-label="Tabla de datos"
        className="accessible-table"
      >
        <thead>
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column.key}
                role="columnheader"
                scope="col"
                aria-sort={
                  sortColumn === column.key
                    ? sortDirection === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
              >
                <div className="column-header">
                  <span>{column.label}</span>
                  
                  {column.sortable && (
                    <button
                      className="sort-button"
                      onClick={() => handleSort(column.key)}
                      aria-label={`Ordenar por ${column.label}`}
                    >
                      <span className="sort-indicator" aria-hidden="true">
                        {sortColumn === column.key ? (sortDirection === 'asc' ? '^^' : 'vv') : '↔'}
                      </span>
                    </button>
                  )}
                  
                  {column.filterable && (
                    <input
                      type="text"
                      placeholder="Filtrar..."
                      className="column-filter"
                      value={filters[column.key] || ''}
                      onChange={(e) => handleFilter(column.key, e.target.value)}
                      aria-label={`Filtrar ${column.label}`}
                    />
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        
        <tbody>
          {data.map((row, index) => (
            <tr key={index} role="row">
              {columns.map((column) => (
                <td
                  key={column.key}
                  role="gridcell"
                  aria-label={`${column.label}: ${row[column.key]}`}
                >
                  {row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      
      {data.length === 0 && (
        <div className="table-empty" role="status">
          No hay datos disponibles
        </div>
      )}
    </div>
  );
};

/**
 * Hook para anuncios de accesibilidad
 */
export const useAnnouncer = () => {
  const announce = (message: string, priority: 'polite' | 'assertive' = 'polite') => {
    window.dispatchEvent(new CustomEvent('announce', {
      detail: { message, priority }
    }));
  };

  return { announce };
};

/**
 * Hook para manejo de foco
 */
export const useFocusManagement = () => {
  const trapFocus = (container: HTMLElement) => {
    const focusableElements = container.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    ) as NodeListOf<HTMLElement>;

    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleTabKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === lastElement) {
            firstElement.focus();
            e.preventDefault();
          }
        }
      }
    };

    container.addEventListener('keydown', handleTabKey);
    firstElement.focus();

    return () => {
      container.removeEventListener('keydown', handleTabKey);
    };
  };

  const restoreFocus = (element: HTMLElement) => {
    element.focus();
  };

  return { trapFocus, restoreFocus };
};

export default {
  AccessibilityProvider,
  AccessibleButton,
  AccessibleInput,
  AccessibleModal,
  AccessibleTable,
  useAnnouncer,
  useFocusManagement
};
