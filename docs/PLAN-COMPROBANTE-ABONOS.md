# Plan: comprobante de abono y estado de cuenta del cliente (Fase 62)

Pedido del 2026-12-04: cuando un cliente abona a lo que debe, que salga **su comprobante para imprimir** (cuánto
dio, cuánto debía, cuánto queda debiendo) y que también se pueda imprimir **la hoja de la deuda**.

## Decisiones (2026-12-04)

- Son **dos documentos**: el **comprobante del abono** y el **estado de cuenta** del cliente (lo que debe hoy).
- Los botones salen **apenas se registra el abono** y también **al lado de cada abono** en la cuenta del cliente,
  para reimprimir. El estado de cuenta, con un botón en la cuenta del cliente.
- Los dos en **tirilla 80 mm y hoja carta**, con «Descargar PDF», como la factura de venta.
- (Mismo día) Con el **logo, el nombre y el NIT de la sucursal** y un diseño cuidado, sobre todo la tirilla: cada
  abono guarda la sucursal donde se recibió (en efectivo, la de la caja; si no, la activa en pantalla).

## Comprobante del abono

| Sale | De dónde |
| --- | --- |
| Logo, sucursal, «COMPROBANTE DE ABONO N° 000123», fecha y hora | El abono y el turno donde entró |
| Cliente y documento | La cuenta del cliente |
| **Debía antes** · **Abonó** (medio de pago y referencia) · **Queda debiendo** | Se guarda al registrar el abono |
| A qué se aplicó: «Venta FAC-000045: abonó $X, le queda $Y», «Saldo inicial del 3 nov: …» | El reparto que ya hace el sistema (la que vence primero, primero) |
| Recibió (quien registró) | El abono |
| Si el abono está **anulado**: «ANULADO», motivo y quién | El abono |

## Estado de cuenta

Cliente, fecha de hoy, **total que debe**, cuánto está **vencido** y el **cupo disponible**; cada deuda abierta (venta
fiada o saldo inicial) con su fecha, vencimiento, valor, lo abonado y lo que falta, sus productos y, si tiene cuotas,
cada cuota; y los últimos abonos.

## Cambios

- **Migración** (pide tu autorización para la base de desarrollo): en los abonos, `idbranch` (dónde se recibió), `owedbefore` y `owedafter` (lo que
  debía antes y lo que quedó debiendo) y en cada reparto `balanceafter` (lo que le quedó a esa deuda). Así el
  comprobante se reimprime igual aunque después haya más abonos. Solo agrega columnas; los abonos de antes las
  calculan con su reparto.
- Servidor: `GET /receivables/payments/:id/receipt?format=tirilla|carta` y
  `GET /receivables/customers/:id/statement?format=tirilla|carta`, con los mismos permisos de ver la cartera.
- Pantalla: al registrar el abono la ventana muestra «Abono registrado» con lo que queda debiendo y los botones
  (imprimir tirilla, carta, PDF y el estado de cuenta); en la lista de abonos un botón de imprimir en cada uno; en
  la cuenta del cliente «Estado de cuenta».
- Pruebas: antes / abonó / queda, reparto en dos deudas, reimpresión igual tras otro abono, abono anulado, sin
  permiso 403.
