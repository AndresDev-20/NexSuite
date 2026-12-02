# Plan: cambiar el precio de venta desde la compra (Fase 59)

Pedido del 2026-12-02: «junto al costo unitario de la compra, un input con el precio de venta actual del producto,
para poderlo subir si queremos, con un diseño magnífico».

## Decisión (2026-12-02)

- El precio nuevo **se aplica al confirmar la compra** (cuando entra la mercancía). Mientras es borrador, queda guardado
  en la compra; si el borrador se cancela, el precio no cambia.

## Cómo funciona

- En **Compras → Nueva compra** (y al editar un borrador), cada producto muestra, junto a «Costo unitario»:
  - **«Precio de venta»** con el precio actual ya escrito.
  - Si lo cambias: una etiqueta «Sube de $1.200.000 a $1.300.000 (+8,3 %)» (o «Baja…»).
  - **Ganancia por unidad** con el costo de esta compra y el precio (solo para quien puede ver ganancias), en verde; en
    rojo si el precio queda **por debajo del costo** (avisa, no bloquea).
- Al **confirmar** la compra, el producto queda con el precio nuevo (en Vender, la tienda y las listas) y queda en la
  auditoría («Precio de venta de $X a $Y, compra COMP-…»). En el detalle de la compra se ve qué precios cambió.
- Si se **agregan productos a una compra ya confirmada**, el precio se aplica de una vez (ya entró la mercancía).
- **Quién**: solo quien puede **editar productos** cambia el precio (lo revisa el servidor). Los demás lo ven sin poder
  cambiarlo y la compra se guarda igual.

## Cambios

- **Migración** (pide tu autorización para la base de desarrollo): `orderitems.saleprice`, el precio de venta pedido en
  la compra (vacío = no cambia). Solo agrega una columna.
- Servidor: guardar el precio en el borrador, aplicarlo al confirmar (y al agregar a una confirmada), auditoría y el
  detalle de la compra.
- Pantalla: el campo con su diseño en la tarjeta de cada producto de la compra.
- Pruebas: el precio cambia solo al confirmar; cancelar no lo cambia; sin «editar productos» no se aplica (403 o se
  ignora); agregar a una confirmada lo aplica; queda en la auditoría.
