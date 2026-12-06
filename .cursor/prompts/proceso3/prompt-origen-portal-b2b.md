# 🎯 PRMPT: Implementación de Portal de Pedidos B2B (Origen Proceso 3)

## 🔴 REGLA DE ORO: NO HARDCODING
Toda la información debe ser dinámica. No deben existir PINs, nombres de módulos, categorías o productos "quemados" en el código. Si se crea un nuevo producto en ERPNext, debe aparecer automáticamente (si no es MP). Si se crea un nuevo cliente (sucursal), debe aparecer en el login.

## Análisis Profundo del Proceso Actual (Basado en Evidencia)
Actualmente, los pedidos de reposición de los Módulos hacia la Bodega Principal siguen un flujo manual (WhatsApp -> Excel -> Hablador):

1. **El Cliente (Sucursal) en WhatsApp (Paso 1):** Mensaje agrupado por categorías (CEREALES, DULCERIA, FRUTOS SECOS, GALLETERIA) con formato `[Producto] ([UOM]):[Cantidad]`.
2. **El Alistador (Bodega) en Excel (Paso 3):** Separa texto de cantidades usando `:` como delimitador.
3. **Generación del Hablador (Planilla de Alistamiento - Paso 4):** Documento final que consolida:
   - Metadata: `Cliente (Módulo)`, `Fecha`, `Alistador`, `Revisor`.
   - Totales físicos: `Cantidad de Canastillas`, `Bolsas`, `Cajas`.
   - Tabla de Ítems: `Codigo`, `Categoría (Itm)`, `Tipo (R/F)`, `Producto`, `Cantidad`, `Empaque`, `Presentación`, `Costo` y `Total`.

## Objetivo de la Nueva Solución
Implementar un "Portal de Pedidos Web/Mobile" (Frontend) que digitalice este flujo. El cliente de la sucursal selecciona su módulo, ingresa un PIN dinámico, y navega por un catálogo categorizado que imita su estructura mental de WhatsApp, enviando un `Stock Entry` (Alistamiento) al BFF.

**Flujo:**
1. Cliente (Sucursal) hace pedido desde el Portal
2. Pedido se registra como Stock Entry (Alistado)
3. Bodega procesa alistamiento, revisión y despacho
4. Cliente recibe pedido en sucursal

## Requisitos de la UI / UX (Para el Cliente de la Sucursal)

### 1. Pantalla Inicial (Identificación)
- **Módulos Dinámicos:** Dropdown cargado desde el BFF (Customers tipo Sucursal/Módulo).
- **Acceso por PIN:** Validación dinámica contra ERPNext o configuración centralizada.
- **Fecha:** Por defecto hoy, informativa.

### 2. Interfaz de Pedido (El "WhatsApp Digital")
- **Navegación por Categorías Dinámicas:** Las categorías (Item Groups) deben venir del BFF.
- **Lista de Productos:** Listar TODO el catálogo excepto Materias Primas (MP).
  - Mostrar nombre, presentación y controles `[-] [ 0 ] [+]` para cantidad de empaques.
- **Carrito Flotante:** Indicador de total de ítems y botón "Ver Resumen".

### 3. Pantalla de Resumen y Envío
- Muestra el listado de lo solicitado agrupado por categorías.
- Botón principal: `[ENVIAR PEDIDO A BODEGA]`.

## Requisitos de Integración (Backend/BFF)

1. **Catálogo Dinámico:** Endpoint que retorne productos PT y otros (excepto MP), agrupados por categoría.
2. **Gestión de Módulos:** Endpoint para listar módulos (Customers tipo Sucursal) y validar sus accesos.
3. **Endpoint de Pedido:** `POST /inventory/alistamiento` crea el `Stock Entry` con:
   - `workflow_state: "Alistado"`
   - `docstatus: 0`
   - Mapeo correcto de `s_warehouse` (Bodega PT) y `t_warehouse` (Sucursales - MC o warehouse asociado al Customer).
4. **Hablador Digital:** La vista de detalle (`/dashboard/inventario/movimientos/detalle/[id]`) debe mostrar los campos del Paso 4 (Canastillas, Bolsas, Cajas) para ser llenados por Bodega.

## Criterios de Aceptación Técnicos
- [ ] **100% Dinámico:** Sin datos hardcoded en Frontend ni BFF.
- [ ] **Mobile-First:** Optimizado para smartphone vertical.
- [ ] **Filtro de Seguridad:** Solo items vendibles/PT (No MP).
- [ ] **Feedback:** Pantalla de éxito con número de referencia de ERPNext.
