```
                    PROCESO 4: VENTAS Y FACTURACIÓN
                      Módulo de Venta → Cliente Final

    ┌─────────┐
    │  STOCK  │  ←── Stock en Módulo M01 (desde Proceso 3)
    │ MÓDULO  │     18,993 unidades / 34 productos
    └────┬────┘
         │
         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  1. CLIENTE     │────→│  2. POS         │────→│  3. PAGO        │
│    LLEGA        │     │    INVOICE      │     │                 │
│                 │     │                 │     │  • Efectivo     │
│  • Marina       │     │  • Items        │     │  • Datáfono     │
│    Rodriguez    │     │    seleccionados│     │  • Transferencia│
│  • Selecciona   │     │  • Lote FEFO    │     │                 │
│    productos    │     │    automático   │     │  [PAGAR]        │
│                 │     │                 │     │                 │
│  [ATENDER]      │     │  [CREAR] →      │     │                 │
│                 │     │  [CONFIRMAR]    │     │                 │
└─────────────────┘     └─────────────────┘     └────────┬────────┘
                                                         │
                                                         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  4. ENTREGA     │────→│  5. EMPAQUES    │────→│   RESULTADO:    │
│                 │     │                 │     │   Venta         │
│  • Ticket       │     │  • Canastilla   │     │   Completada    │
│    impreso      │     │    #001         │     │                 │
│  • Productos    │     │  • Cajas        │     │  • Stock        │
│    al cliente   │     │    retornables  │     │    descontado   │
│                 │     │                 │     │  • Ingreso      │
│  [ENTREGAR]     │     │  [REGISTRAR]    │     │    registrado   │
└─────────────────┘     └─────────────────┘     └─────────────────┘


ESTADOS:
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│   BORRADOR  │─────→│   PAGADO    │─────→│  CANCELADO  │
│  (editable) │      │ (completado)│      │  (anulado)  │
│             │      │  Se procesa  │      │  No afecta  │
│ docstatus=0 │      │  docstatus=1 │      │  docstatus=2 │
└─────────────┘      └─────────────┘      └─────────────┘
```
