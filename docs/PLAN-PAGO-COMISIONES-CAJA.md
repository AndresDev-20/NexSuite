# Plan — Fase 56.2: pagar las comisiones por fuera o de una caja

**Aprobado y hecho el 2026-11-28** (servidor, pantalla y pruebas).

Pedido del 2026-11-28. Hoy «Pagar comisiones» solo deja constancia: no saca plata de ninguna caja, y si se paga con el
efectivo de una caja hay que registrar el retiro aparte. Se quiere elegir al pagar.

## Cómo queda

En el detalle del vendedor → **Pagar comisiones**, antes de confirmar:

- **¿De dónde sale la plata?**
  - **Por fuera de la caja** (transferencia, efectivo de la oficina…): como hoy, no toca ninguna caja.
  - **De una caja abierta**: se elige la caja (las que tienen turno abierto en las sucursales de quien paga; si se
    filtró una sucursal, solo las de esa sucursal). Se registra **un retiro en ese turno** por el valor del pago, con el
    motivo «Pago de comisiones COM-000005 a Julián Castaño», en la misma operación. Así la caja cuadra al cerrar.
- Si la caja no tiene tanto efectivo, no deja: «No hay tanto efectivo en esa caja» (sin decir cuánto a quien cuenta a
  ciegas, como en los gastos).
- El comprobante del pago (tirilla y carta) y la lista de pagos dicen de dónde salió: «Por fuera de la caja» o «Retiro
  de Caja 1 · Centro».

## Servidor

- Migración nueva (solo agrega): `commissionpayouts.idsession` y `commissionpayouts.idmovement` (vacíos = por fuera).
  La pruebo en la base aislada y te pido permiso antes de aplicarla en desarrollo.
- `POST /commissions/payouts` recibe `source` (`fuera` | `caja`) e `idsession`; revisa la caja como en los gastos
  (existe, es de tus sucursales, turno abierto, alcanza el efectivo) y crea el retiro.
- La lista de cajas abiertas (`/sales/registers`) también la puede abrir quien tiene «Pagar comisiones».
- Pruebas: por fuera (la caja no cambia), de la caja (el esperado baja y aparece el retiro), caja cerrada (409), sin
  efectivo suficiente (409), caja de otra sucursal (403).

## Pantalla

- En el formulario de pago: dos opciones (Por fuera de la caja / De una caja abierta) y, con la segunda, la lista de
  cajas abiertas (recuerda la última usada en el equipo).
