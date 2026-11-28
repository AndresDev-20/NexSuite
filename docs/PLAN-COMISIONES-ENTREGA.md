# Plan — Fase 56.3: pagar comisiones con la plata que entrega el cajero

**Aprobado y hecho el 2026-11-28** (servidor, pantalla y pruebas; sin migración).

Pedido del 2026-11-28. Al final del día el cajero cuenta la caja y entrega la plata al administrador. Pagar comisiones
«de una caja abierta» exige que la caja siga abierta y que el administrador esté a esa hora. Es más práctico pagarlas
**cuando el administrador recibe la entrega**: paga las comisiones con esa plata y recibe el resto.

Decisiones (2026-11-28): se hace en **Recibir dinero**; se mantiene también «De una caja abierta» y queda **por defecto**
al pagar desde Comisiones.

## Cómo queda

En **Caja → Turnos → Recibir** (la entrega de un turno ya contado, sin recibir todavía):

- Bloque nuevo **«Pagar comisiones con esta entrega»**: los vendedores de esa sucursal con comisiones pendientes (todo lo
  pendiente hasta hoy), cada uno con su valor y un botón **«Pagar»**. Al pagar se crea el pago COM-… con su comprobante
  (tirilla y carta) para que el vendedor firme.
- Las cuentas de la entrega:

  | | |
  |---|---|
  | El cajero entrega | $1.500.000 |
  | Comisiones pagadas con esta entrega | − $97.998 |
  | **Debes recibir** | **$1.402.002** |

- «Recibido» se compara con lo que **debes recibir** (la diferencia, si la hay, queda como hoy).
- No se pueden pagar más comisiones que lo que queda de la entrega.
- El conteo del cajero no cambia y la caja no se reabre.

En los comprobantes: el pago dice «Salió de la entrega del turno de Caja 1 · Centro»; el detalle del turno y el cuadre
del administrador muestran las comisiones pagadas con la entrega.

## Servidor

- Sin migración: el pago guarda el turno (`idsession`) y, a diferencia de «de una caja abierta», sin retiro
  (`idmovement` vacío): así se sabe que salió de la entrega.
- `POST /commissions/payouts` con `source: 'entrega'` e `idsession`: el turno debe estar contado (`cerrada`), con
  entrega y **sin recibir**, de tus sucursales; el pago no puede pasar de lo que queda de la entrega. Exige además
  «Recibir dinero de las cajas».
- `POST /cash-sessions/:id/receive`: lo esperado es la entrega menos las comisiones pagadas con ella; la diferencia se
  calcula contra eso. El detalle del turno trae las comisiones pagadas con la entrega.
- Pruebas en la base aislada: pagar con la entrega, recibir el resto sin diferencia, tope de la entrega, turno ya
  recibido (409), turno abierto (409), sin permiso de recibir (403).
