```
                         PROCESO DE PRODUCCIÓN (ERPNext v15)
                    Materia Prima → Producto Terminado

    ┌─────────┐
    │   BOM   │  ←── Receta creada previamente (Master Data)
    └────┬────┘
         │
         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  1. ORDEN DE    │────→│  2. TRANSFERIR  │────→│  3. COMPLETAR   │
│   FABRICACIÓN   │     │  MP A WIP       │     │  TARJETA DE     │
│                 │     │                 │     │  TRABAJO        │
│  • Producto     │     │  Mueve MP a     │     │                 │
│  • Receta BOM   │     │  bodega WIP     │     │  • Tiempo inicio│
│  • Cantidad     │     │  (FEFO aplicado)│     │  • Tiempo fin   │
│  • Fecha plan   │     │                 │     │  • Merma        │
│                 │     │  [CREAR] →      │     │  • Operario     │
│  [CREAR] →      │     │  [ENVIAR]       │     │  [COMPLETAR]    │
│  [ENVIAR]       │     │                 │     │                 │
└─────────────────┘     └─────────────────┘     └────────┬────────┘
                                                         │
                                                         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  4. FABRICACIÓN │────→│  5. CONTROL DE  │────→│  6. RESULTADO:   │
│                 │     │     CALIDAD     │     │   PRODUCTO      │
│  • Crea PT      │     │                 │     │   TERMINADO     │
│  • Descuenta MP │     │  ¿Pasa control? │     │                 │
│    del WIP      │     │                 │     │  • En bodega PT  │
│  • Crea lote PT │     │  SI → ACEPTAR   │     │  • Lote único   │
│    auto         │     │  NO → RECHAZAR  │     │  • Costo calc.  │
│  • Calcula costo│     │                 │     │  • Trazable     │
│    auto         │     │  [CREAR] →      │     │                 │
│                 │     │  [APROBAR]      │     │                 │
│  [CREAR] →      │     │                 │     │                 │
│  [CONFIRMAR]    │     │                 │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘


NOTAS CRÍTICAS:
┌─────────────────────────────────────────────────────────────┐
│  • Work Order Submit crea Job Cards automáticamente           │
│  • NO crear Job Cards con POST (solo GET y PUT)              │
│  • Material Transfer for Manufacture mueve MP a WIP          │
│  • Manufacture descuenta MP del WIP y crea PT                │
│  • NO usar Material Issue (doble consumo de inventario)      │
│  • Quality Inspection va DESPUÉS de fabricación              │
│  • Lote PT se crea automáticamente en Manufacture            │
└─────────────────────────────────────────────────────────────┘


ESTADOS ERPNEXT:
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│  BORRADOR   │─────→│   ENVIADO   │─────→│  CANCELADO  │
│  (editable) │      │ (firme/stock)│      │  (anulado)  │
│  docstatus=0 │      │  docstatus=1 │      │  docstatus=2 │
└─────────────┘      └─────────────┘      └─────────────┘
```
