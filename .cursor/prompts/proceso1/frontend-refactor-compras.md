# REFRACTORIZACIÓN DEL FRONTEND: FLUJO NATIVO DE COMPRAS ERPNEXT

## OBJETIVO
Adaptar el frontend del módulo de "Compras" al 100% para que coincida con el flujo nativo de ERPNext documentado en `diagrama-proceso1.md`. Se elimina el paso redundante de "Stock Entry" (Movimientos) y se ajusta la creación de Lotes y Calidad al flujo correcto.

## ARCHIVOS YA ELIMINADOS/MODIFICADOS (No tienes que hacerlo)
- ❌ Se ha eliminado la carpeta `src/app/dashboard/compras/movimientos` completa.
- ❌ Se ha eliminado "Movimientos de Stock" del menú lateral en `nav-config.ts`.

## TAREAS A REALIZAR EN EL FRONTEND

### 1. Actualizar el Formulario de Nueva Recepción (Purchase Receipt)
**Ubicación:** `src/app/dashboard/compras/recepciones/nueva/page.tsx` (y sus componentes hijos si aplican).
- **Lote Obligatorio:** En la tabla de items de la recepción, si el item tiene `has_batch_no=1`, debe existir un campo para asignar/crear el "Batch ID" (Lote) **en ese mismo momento**.
- **Guardar como Borrador (CRÍTICO):** El botón de "Crear" o "Guardar" la recepción debe llamar al API para crear el documento en ERPNext pero **dejándolo en Borrador (`docstatus=0`)**. No se debe hacer submit automáticamente.
- **Notificación:** Al guardar, mostrar un mensaje: "Recepción guardada en borrador. Pendiente de Inspección de Calidad."

### 2. Actualizar el Detalle de Recepción (Purchase Receipt)
**Ubicación:** `src/app/dashboard/compras/recepciones/detalle/[id]/page.tsx`
- **Botón "Confirmar Inventario" (Submit):** Debe existir un botón para hacer Submit (`docstatus=1`) a la recepción.
- **Lógica del Botón:** Si el item requiere inspección de calidad (`inspection_required_before_purchase=1`), este botón solo debería estar habilitado (o ser exitoso) si la inspección de calidad ya fue realizada y aprobada.

### 3. Actualizar la Vista de Lotes (Batch)
**Ubicación:** `src/app/dashboard/compras/lotes/nuevo/page.tsx`
- **Eliminar Flujo Post-Calidad:** Actualmente, esta vista tiene lógica para recibir un ID de Quality Inspection y crear un lote después de la calidad. **ESTE FLUJO YA NO EXISTE.**
- **Rediseño:** La creación manual de lotes aquí debe ser independiente. El lote principal se crea directamente desde el formulario de Recepción, o si se crea aquí, es un proceso suelto previo a la recepción. Quita toda la lógica de `prepareBatchFromQualityInspection` en la UI de nuevo lote.

### 4. Actualizar el Formulario y Detalle de Calidad (Quality Inspection)
**Ubicación:** `src/app/dashboard/compras/calidad/aprobar/[id]/page.tsx` o vistas similares.
- **Redirección o Acción Post-Aprobación:** Cuando una inspección de calidad es aprobada (`status='Accepted'` y `docstatus=1`), el mensaje de éxito debe indicar: "Inspección Aprobada. Ahora puede confirmar la Recepción de Compra para ingresar el inventario".
- Idealmente, poner un botón o enlace que lleve de vuelta a la página de detalle del Purchase Receipt (`/dashboard/compras/recepciones/detalle/[reference_name]`) para que el operario pueda dar el clic final de "Confirmar".

### 5. Limpieza de Traducciones
**Ubicación:** `src/locales/es/purchases.json`
- Eliminar cualquier bloque o key huérfana referente a "Movimientos de Stock" en compras (`purchase_stock_entry`), ya que fue removido.

## REGLAS DE ORO
- Mantén el Design System de los formularios (Card, Grids densos, ❌ cero Collapsibles en forms).
- Usa los custom hooks de API existentes.
- **Cero alucinaciones:** No agregues estados intermedios que no existan en ERPNext. Los estados son `Borrador (0)`, `Enviado (1)`, `Cancelado (2)`.
