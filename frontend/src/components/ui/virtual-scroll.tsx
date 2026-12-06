import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

/**
 * VirtualScroll Component - Optimización para listados grandes
 * 
 * Implementación de virtual scrolling para manejar listas con miles de items
 * sin comprometer el rendimiento. Solo renderiza los elementos visibles.
 */
interface VirtualScrollProps<T> {
  items: T[];
  itemHeight: number;
  containerHeight: number;
  renderItem: (item: T, index: number, style: React.CSSProperties) => React.ReactNode;
  getItemKey?: (item: T, index: number) => string | number;
  overscan?: number;
  className?: string;
}

export function VirtualScroll<T>({
  items,
  itemHeight,
  containerHeight,
  renderItem,
  getItemKey,
  overscan = 5,
  className
}: VirtualScrollProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Calcular el rango de items visibles
  const visibleRange = useMemo(() => {
    const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const endIndex = Math.min(
      items.length - 1,
      Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
    );
    return { startIndex, endIndex };
  }, [scrollTop, itemHeight, containerHeight, overscan, items.length]);

  // Items visibles
  const visibleItems = useMemo(() => {
    return items.slice(visibleRange.startIndex, visibleRange.endIndex + 1);
  }, [items, visibleRange]);

  // Manejar scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  // Altura total del contenido
  const totalHeight = items.length * itemHeight;

  // Generar key para item
  const getItemKeyDefault = useCallback((item: T, index: number) => {
    if (getItemKey) return getItemKey(item, index);
    return index;
  }, [getItemKey]);

  // Estilo para contenedor de scroll
  const scrollContainerStyle: React.CSSProperties = {
    height: containerHeight,
    overflow: 'auto',
    position: 'relative'
  };

  // Estilo para spacer superior
  const topSpacerStyle: React.CSSProperties = {
    height: visibleRange.startIndex * itemHeight,
    width: '100%'
  };

  // Estilo para contenedor de items
  const itemsContainerStyle: React.CSSProperties = {
    position: 'absolute',
    top: visibleRange.startIndex * itemHeight,
    width: '100%'
  };

  return (
    <div 
      ref={containerRef}
      style={scrollContainerStyle}
      className={className}
      onScroll={handleScroll}
    >
      {/* Spacer superior para mantener la posición correcta */}
      <div style={topSpacerStyle} />
      
      {/* Contenedor de items visibles */}
      <div style={itemsContainerStyle}>
        {visibleItems.map((item, index) => {
          const actualIndex = visibleRange.startIndex + index;
          const itemStyle: React.CSSProperties = {
            position: 'absolute',
            top: (actualIndex * itemHeight),
            left: 0,
            right: 0,
            height: itemHeight,
            width: '100%'
          };

          return (
            <div key={getItemKeyDefault(item, actualIndex)} style={itemStyle}>
              {renderItem(item, actualIndex, itemStyle)}
            </div>
          );
        })}
      </div>

      {/* Información de depuración (solo en desarrollo) */}
      {process.env.NODE_ENV === 'development' && (
        <div 
          style={{
            position: 'fixed',
            bottom: 10,
            right: 10,
            background: 'rgba(0,0,0,0.8)',
            color: 'white',
            padding: '8px',
            borderRadius: '4px',
            fontSize: '12px',
            zIndex: 1000
          }}
        >
          <div>Total: {items.length}</div>
          <div>Visible: {visibleItems.length}</div>
          <div>Range: {visibleRange.startIndex} - {visibleRange.endIndex}</div>
          <div>Scroll: {Math.round(scrollTop)}px</div>
        </div>
      )}
    </div>
  );
}

/**
 * Hook para virtual scrolling simplificado
 */
export function useVirtualScroll<T>({
  items,
  itemHeight,
  containerHeight,
  overscan = 5
}: {
  items: T[];
  itemHeight: number;
  containerHeight: number;
  overscan?: number;
}) {
  const [scrollTop, setScrollTop] = useState(0);

  const visibleRange = useMemo(() => {
    const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const endIndex = Math.min(
      items.length - 1,
      Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
    );
    return { startIndex, endIndex };
  }, [scrollTop, itemHeight, containerHeight, overscan, items.length]);

  const visibleItems = useMemo(() => {
    return items.slice(visibleRange.startIndex, visibleRange.endIndex + 1);
  }, [items, visibleRange]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const totalHeight = items.length * itemHeight;

  return {
    visibleItems,
    visibleRange,
    totalHeight,
    handleScroll,
    scrollTop
  };
}

/**
 * Componente de lista virtual con búsqueda y filtrado
 */
interface VirtualListProps<T> {
  items: T[];
  itemHeight: number;
  containerHeight: number;
  renderItem: (item: T, index: number) => React.ReactNode;
  getItemKey?: (item: T, index: number) => string | number;
  searchPlaceholder?: string;
  searchableFields?: (keyof T)[];
  filterFn?: (item: T, searchTerm: string) => boolean;
  className?: string;
}

export function VirtualList<T>({
  items,
  itemHeight,
  containerHeight,
  renderItem,
  getItemKey,
  searchPlaceholder = "Buscar...",
  searchableFields,
  filterFn,
  className
}: VirtualListProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredItems, setFilteredItems] = useState(items);

  // Filtrar items cuando cambia el término de búsqueda
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredItems(items);
      return;
    }

    const filtered = items.filter(item => {
      if (filterFn) {
        return filterFn(item, searchTerm);
      }

      if (searchableFields) {
        return searchableFields.some(field => {
          const value = item[field];
          return value && 
            typeof value === 'string' && 
            value.toLowerCase().includes(searchTerm.toLowerCase());
        });
      }

      // Búsqueda genérica en todas las propiedades string
      return Object.values(item as any).some((value: any) => 
        value && 
        typeof value === 'string' && 
        value.toLowerCase().includes(searchTerm.toLowerCase())
      );
    });

    setFilteredItems(filtered);
  }, [searchTerm, items, searchableFields, filterFn]);

  // Renderizado de item con estilo
  const renderItemWithStyle = (item: T, index: number, style: React.CSSProperties) => {
    return (
      <div style={style}>
        {renderItem(item, index)}
      </div>
    );
  };

  return (
    <div className={className}>
      {/* Barra de búsqueda */}
      <div className="mb-4">
        <input
          type="text"
          placeholder={searchPlaceholder}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Lista virtual */}
      <div className="border border-gray-200 rounded-md">
        {filteredItems.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-gray-500">
            {searchTerm ? 'No se encontraron resultados' : 'No hay elementos para mostrar'}
          </div>
        ) : (
          <VirtualScroll
            items={filteredItems}
            itemHeight={itemHeight}
            containerHeight={containerHeight}
            renderItem={renderItemWithStyle}
            getItemKey={getItemKey}
          />
        )}
      </div>

      {/* Información */}
      <div className="mt-2 text-sm text-gray-600">
        Mostrando {filteredItems.length} de {items.length} elementos
      </div>
    </div>
  );
}

export default VirtualScroll;
