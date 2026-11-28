# Plan — Fase 54.2: el recargo de la financiera sale de los pagos reales

**Aprobado el 2026-11-28 y hecho** (servidor, pantallas y pruebas; sin migración).

Pedido del 2026-11-28, de parte de Carlos. En PostVenta, para que el recargo de la financiera no sumara a la ganancia,
se «maquillaba» el crédito: un equipo de $1.000.000, el cliente daba $200.000 de inicial y la financiera le prestaba
$920.000 (con su 12 %), pero en el sistema se ponía el crédito en $800.000 para completar el millón. Así nunca cuadraba
con el extracto de la financiera y se prestaba para manipular el efectivo.

Hoy NexSuite calcula el recargo con el % y lo suma a lo que paga la financiera; cuando el cliente paga el recargo de
otra forma (por ejemplo en efectivo), sale «Los pagos pasan el total» o la caja queda descuadrada.

## Cómo queda

El cajero mete **lo que de verdad pasó** y el sistema saca el recargo solo:

| | Ejemplo 1 | Ejemplo 2 |
|---|---|---|
| Precio del equipo (la venta) | $1.000.000 | $3.300.000 |
| Efectivo que dio el cliente | $200.000 | $660.000 |
| Crédito real con la financiera | $920.000 | $3.000.000 |
| **Recargo** (pagos − precio) | **$120.000** | **$360.000** |

- **La venta** queda en el precio del equipo; la **ganancia** se calcula sobre eso. El **recargo** queda aparte y no
  es ganancia (como hoy).
- **La caja** cuenta el efectivo real que dio el cliente.
- **La financiera** queda con el crédito real, venta por venta, para cuadrar con su extracto (Pagos por medio y el
  informe de caja ya lo muestran por medio).
- Solo puede haber recargo si la venta lleva una financiera (o un medio con % de recargo). Sin financiera, los pagos
  deben sumar exactamente el precio, como siempre.

## Control

- **Tope:** el recargo no puede pasar del % configurado de la financiera sobre el precio de la venta (12 % de
  $1.000.000 = $120.000; 12 % de $3.300.000 = $396.000). Si pasa, no deja cobrar: «Sobran $X».
- En Vender se ve siempre: «Recargo de Sistecrédito: $120.000 (12 % del equipo) · no es ganancia».
- El detalle de la venta y los comprobantes dicen el recargo; el informe de ventas lo muestra aparte (como hoy).

## Pantallas (Vender y Cobrar pedido)

- En el pago de la financiera, **«Valor» es el crédito real** (lo que presta la financiera). Se quita el campo de ayer
  «… paga (con recargo)» y el «% recargo» de cada pago.
- Con un solo pago por financiera, el valor se puede cambiar (para cuando el crédito incluye el recargo).
- Lo que pase del precio de la venta sale como **recargo** (no como «sobra»), mientras no pase el tope.

## Servidor

- `POST /sales` y el cobro de pedidos: los pagos pueden sumar **precio + recargo**; recargo = pagos − precio; solo con
  financiera y hasta el tope. Se guarda como hoy: el recargo de la venta aparte y repartido entre los pagos de
  financiera (así la caja no lo toca y las devoluciones lo devuelven en proporción).
- Las pantallas de antes (con «% recargo» por pago) siguen funcionando mientras recargan la página.
- Sin migración. Pruebas en la base aislada con los dos ejemplos, el tope y la caja.

## Por decidir

- Si el recargo se le paga después a la financiera o se queda en el local (Carlos no respondió). Por ahora solo se
  aparta de la ganancia; «por pagar a la financiera» se puede agregar después.
