# Plan: comisión por medio de pago (Fase 56.10)

Pedido del 2026-11-29: «crear una regla de comisión por método de pago: por crédito damos comisiones».

## Decisiones (2026-11-29)

1. **El caso principal son las financieras** (Addi, Sistecrédito, Alocrédito), pero la regla se puede hacer para
   **cualquier medio de pago** (también el fiado, transferencia, tarjeta…).
2. **Se suma** a la comisión normal. Ej.: un celular deja $20.000 por la regla de Celulares y, como se pagó con Addi,
   deja además lo de la regla de Addi.
3. **Cálculo**: valor **fijo por venta** o **% de lo que se pagó con ese medio** (no de toda la venta).
4. **Fiado**: la comisión se gana **al vender**, como las demás.

## Cómo funciona

- En **Comisiones → Configurar reglas → Nueva regla**, «Aplica a» tiene una opción nueva: **«Un medio de pago»**.
  Se elige el medio (Addi, Sistecrédito, Crédito (fiado), Transferencia…), la sucursal (o todas) y:
  - **Valor fijo**: «Por cada venta pagada con Addi: $10.000».
  - **Porcentaje**: «El 2 % de lo que se pague con Addi».
- Sin rangos «desde / hasta» (como la regla por producto).
- Una sola regla activa por medio de pago y sucursal; la de la sucursal le gana a la de «todas las sucursales».

### Ejemplo con la venta del primo

Samsung de $2.400.000 · cuota inicial $640.000 en efectivo · Addi $2.000.000 con 10 % de recargo ($240.000).

- La regla de Celulares le da al vendedor lo que le da hoy (no cambia nada).
- Regla «2 % de lo pagado con Addi»: **2 % de $1.760.000 = $35.200**.
  - **Ojo, para que lo apruebes:** el % va sobre lo que Addi paga **del precio** ($2.000.000 − $240.000 de
    recargo), no sobre el recargo, porque el recargo no es ganancia del negocio (tu decisión de la Fase 54).
- Regla «$10.000 por venta pagada con Addi»: **$10.000**.
- Si la venta se pagó toda en efectivo, la regla de Addi no da nada.

### Devoluciones, anulaciones y cambio de vendedor

- **Anular** la venta: la comisión del medio de pago se anula, como las otras.
- **Devolver** parte: el % baja en proporción a lo que se devolvió (si devuelven la mitad del valor, queda la mitad).
  El valor fijo se mantiene mientras quede algo de la venta; si se devuelve todo, queda en $0.
- Si la comisión ya estaba pagada, queda el **ajuste** en negativo, como hoy.
- **Cambiar de vendedor**: pasa al nuevo vendedor, como las demás.
- Se calcula con la regla del día de la venta (si después cambian el %, lo ya vendido no cambia).

### Dónde se ve

- En el detalle del vendedor, la venta muestra su línea aparte: «**Pagado con Addi** · 2 % de $1.760.000».
- En el estado de comisiones y en el comprobante del pago (tirilla y carta), con el mismo texto.
- En la lista de reglas: tarjeta «Pagado con Addi · 2 % de lo pagado con ese medio».

## Cambios

- **Base de datos** (migración, pide tu autorización antes de aplicarla en desarrollo):
  - `commissionrules.paymentmethod`: el medio de pago de la regla (vacío = regla de productos, como hoy).
  - `salecommissions.paymentmethod`: para saber que esa comisión salió por el medio de pago (y recalcularla bien).
  Solo agrega columnas; no cambia ninguna regla ni comisión existente.
- **Servidor**: crear y editar la regla (validar que el medio exista; una por medio y sucursal), calcularla al vender,
  recalcularla al anular, devolver o cambiar de vendedor; textos en el estado y el comprobante.
- **Pantalla**: la opción «Un medio de pago» en Configurar reglas, la tarjeta de la regla y la línea en el detalle
  del vendedor.
- **Pruebas**: % sobre lo pagado con Addi sin el recargo; fijo por venta; venta sin ese medio no da nada; se suma a la
  de Celulares; devolución parcial baja el %; anular la deja en 0; con la comisión ya pagada queda el ajuste; regla
  de la sucursal gana a la de todas; una sola regla por medio y sucursal (409).
