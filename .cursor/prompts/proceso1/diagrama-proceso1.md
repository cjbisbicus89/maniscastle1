```
                         PROCESO DE COMPRAS (FLUJO REAL IMPLEMENTADO)
                         
    ┌─────────┐
    │  ITEM   │  ←── Configurado con: has_batch_no=1, inspection_required_before_purchase=1
    └────┬────┘
         │
         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  1. ORDEN DE    │────→│  2. RECEPCIÓN   │────→│  3. CALIDAD     │
│     COMPRA      │     │  (Borrador)     │     │                 │
│                 │     │  Llega mercancía│     │  ¿Pasa control? │
│  • Proveedor    │     │  • Revisa cant. │     │  • Evalúa el PR │
│  • Producto     │     │  • Estado: Draft│     │                 │
│  • Cantidad     │     │                 │     │  SI → APROBAR   │
│                 │     │                 │     │  NO → RECHAZAR  │
│  [CREAR] →      │     │  [CREAR]        │     │  [CREAR] →      │
│  [ENVIAR]       │     │  docstatus=0    │     │  [APROBAR]      │
└─────────────────┘     └────────┬────────┘     └────────┬────────┘
                                 │                       │
                                 │                       ▼
                                 │              ┌─────────────────┐
                                 │              │  3.5 CREAR LOTE │
                                 │              │  (Desde Calidad)│
                                 │              │                 │
                                 │              │  Se genera ID   │
                                 │              │  y se asigna al │
                                 │              │  ítem del PR    │
                                 │              └────────┬────────┘
                                 │                       │
                                 ▼                       ▼
                        ┌─────────────────────────────────┐
                        │  4. CONFIRMAR INVENTARIO        │
                        │  (Submit de la Recepción - PR)  │
                        │                                 │
                        │  Acción final que ingresa el    │
                        │  stock físico y contable.       │
                        │                                 │
                        │  [ENVIAR / SUBMIT]              │
                        │  docstatus=1                    │
                        └────────────────┬────────────────┘
                                         │
                                         ▼
                            ┌─────────────────────────┐
                            │   RESULTADO: Materia    │
                            │   Prima disponible en   │
                            │   Bodega para Producción│
                            └─────────────────────────┘


ESTADOS ERPNEXT:
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│  BORRADOR   │─────→│   ENVIADO   │─────→│  CANCELADO  │
│  (editable) │      │ (firme/stock)│      │  (anulado)  │
│  docstatus=0 │      │  docstatus=1 │      │  docstatus=2 │
└─────────────┘      └─────────────┘      └─────────────┘
```



