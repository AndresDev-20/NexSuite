# Plan: descuento opcional al cobrar un pedido (Fase 60)

Pedido del 2026-12-02: «dejemos el descuento del vendedor en el pedido a caja como está, y agreguemos que al
**cobrar** se pueda dar descuento, opcional». Carlos quiere que lo dé el vendedor; Armando, quien cobra.

## Decisiones (2026-12-02)

- **Quién**: quien tenga el permiso **«Dar descuentos»** (el mismo de siempre). Cada negocio decide en Roles:
  - Carlos: lo deja como está (el vendedor descuenta al armar el pedido).
  - Armando: se lo quita al Vendedor y se lo deja al Cajero → el descuento solo se da al cobrar.
- **Si el pedido ya trae descuento del vendedor** (cambio del 2026-12-02, reemplaza «sumar uno más»): **llega puesto** en
  «Descuento» al cobrar y no se cambia ni se suma otro. Si llega **en cero**, quien cobra puede darlo.
- **Cómo**: un solo descuento **al total del pedido**, escribiendo **pesos o %**, con **motivo opcional**.

## Cómo funciona

- En **Cobrar pedido**, debajo de lo que trae el pedido, una opción **«Dar descuento»** (cerrada por defecto). Al
  abrirla: elegir **$ o %**, el valor y el motivo (opcional). Muestra en vivo cuánto queda: «Total $X → $Y».
- No puede pasar de lo que vale el pedido (después de ofertas). Si el pedido trae descuento del vendedor, la sección
  lo muestra ya puesto (sin poder cambiarlo) y el servidor rechaza otro (409).
- Sin «Dar descuentos» la opción no sale, y el servidor lo rechaza (403) si llega igual.
- Lo cobrado, la caja, las comisiones y los informes usan el total con descuento, como el descuento del vendedor.
- La **tirilla y la carta** dicen «Descuentos» (del vendedor, como hoy) o «Descuento en caja (motivo)».
- Queda en la auditoría de la venta: cuánto, quién cobró y el motivo.

## Cambios

- **Migración** (pide tu autorización para la base de desarrollo): `sales.chargediscount` (lo descontado al cobrar,
  0 si nada) y `sales.chargediscountreason`. Solo agrega columnas; las ventas de antes quedan en 0.
- Servidor: `POST /sale-orders/:id/charge` acepta `chargediscount` y `chargediscountreason`; pide «Dar descuentos»;
  se suma al descuento del pedido; tope del total; auditoría; recibos.
- Pantalla: la sección «Dar descuento» en Cobrar pedido con su diseño, en $ o %.
- Pruebas: con permiso descuenta; si trae el del vendedor no se da otro (409); sin permiso 403; no pasa del total; el recibo los separa;
  el pedido sin descuento en caja sigue igual.
