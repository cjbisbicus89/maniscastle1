```
                    PROCESO DE ALISTAMIENTO Y DISTRIBUCIÓN (PROCESO 3)
                      Producto Terminado → Puntos de Venta (M01-M26)

    ┌─────────┐
    │   PT    │  ←── Producto Terminado en Bodega (Catálogo ERPNext)
    └────┬────┘
         │
         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  0. ORIGEN DEL  │     │  1. CONTROL     │     │  2. REVISIÓN    │
│     PEDIDO      │────→│  ALISTAMIENTO   │────→│   Y FIRMAS      │
│  (PORTAL WEB)   │     │  (BODEGA PT)    │     │                 │
│                 │     │                 │     │  Alistador:     │
│  Administrador  │     │  Bodega recibe: │     │  Prepara físico │
│  del Módulo:    │     │  • Cliente M17  │     │                 │
│  • Ingresa PIN  │     │  • Ítems exactos│     │  Revisor:       │
│  • Selecciona   │     │  • Cantidades   │     │  Valida         │
│    Módulo (M17) │     │                 │     │                 │
│  • Agrega ítems │     │  Imprime        │     │  Firmas:        │
│    tipo carrito │     │  "Hablador"     │     │  • Revisor ____ │
│                 │     │                 │     │  • Canastilla # │
│  [ENVIAR PEDIDO]│     │  Estado:        │     │                 │
└─────────────────┘     │  ALISTADO       │     │  Estado:        │
       │                └────────┬────────┘     │  REVISADO       │
       │                         │              └────────┬────────┘
       │ (Auto-Crea Stock Entry) │                       │
       ▼                         ▼                       ▼
                        ┌─────────────────┐     ┌─────────────────┐
                        │  3. SALIDA /    │────→│  4. RECEPCIÓN   │
                        │    DESPACHO     │     │    EN MÓDULO    │
                        │                 │     │                 │
                        │  Destino:       │     │  • Verifica vs  │
                        │  M01-M26        │     │    app/ticket   │
                        │                 │     │  • Firma recep. │
                        │                 │     │                 │
                        │  Estado:        │     │  Estado:        │
                        │  DESPACHADO     │     │  RECIBIDO       │
                        │  (Resta Stock)  │     │  (Firma Vendedor)
                        └─────────────────┘     └─────────────────┘


ESTADOS DEL SISTEMA (MÁQUINA DE ESTADOS STOCK ENTRY):
┌─────────────┐      ┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│  ALISTADO   │─────→│  REVISADO   │─────→│  DESPACHADO │─────→│  RECIBIDO   │
│  (Borrador) │      │ (Borrador)  │      │ (Submit)    │      │ (Submit)    │
│  docstatus=0│      │ docstatus=0 │      │ docstatus=1 │      │ docstatus=1 │
│  Inicia Flujo      │  Asigna Caja│      │  Mueve Stock│      │  Firma Final│
└─────────────┘      └─────────────┘      └─────────────┘      └─────────────┘
```

```mermaid
sequenceDiagram
    actor W as Admin Módulo (Portal Web)
    actor A as Alistador (Bodega)
    actor R as Revisor
    actor V as Vendedor (Módulo)
    participant ERP as ERPNext (Stock Entry)
    
    %% Generación del Pedido
    W->>ERP: 1. Envía pedido (Catálogo Digital)
    Note over W, ERP: Módulo solicita reposición seleccionando<br/>productos exactos del catálogo.
    Note right of W: Stock Entry Creado<br/>Estado: 'Alistado'
    
    %% Alistamiento Físico
    A->>ERP: 2. Revisa pantalla e imprime Hablador
    Note right of A: Bodega recibe el pedido digital.<br/>No se necesita digitar nada en Excel.
    
    %% Revisión y Firmas (Borrador)
    R->>ERP: 3. Aprueba Revisión y asigna Canastilla
    Note right of R: Stock Entry (Borrador)<br/>Estado: 'Revisado'<br/>Firma dual registrada
    
    %% Despacho Físico (Submit - Movimiento Contable)
    A->>ERP: 4. Ejecuta Despacho
    Note right of A: Stock Entry (SUBMIT)<br/>Estado: 'Despachado'<br/>¡Stock se resta de Bodega PT y entra a Módulo!
    
    %% Recepción (Update posterior al Submit)
    V->>ERP: 5. Confirma Recepción
    Note right of V: Stock Entry (Update)<br/>Estado: 'Recibido'<br/>Queda firma del Vendedor
```
