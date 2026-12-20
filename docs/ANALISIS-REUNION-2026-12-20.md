# Análisis para la reunión con Carlos (2026-12-20)

Solo análisis: todavía no se cambió nada del código. Cada problema tiene lo que pasa hoy, la causa, la solución y lo que respondió Carlos. Lo que todavía falta decidir sale como **Pendiente**.

---

## Problema 1 · En la venta Claro no salen las financieras

**Lo que pasa hoy**
En Vender → «Venta por Claro», el medio de pago solo muestra Efectivo, Transferencia, Nequi, Daviplata y Tarjeta.

**Causa**
Las bloqueé el 18 de diciembre (Fase 86) para que la plata de Claro no se mezclara con la de la tienda. Con una financiera, la venta Claro salía en «Por recibir» de la tienda y la comisión de la financiera iba a la contabilidad general.

**Respuestas de Carlos**
- Se puede vender un equipo Claro por las financieras. La tienda le responde a Claro por la plata del equipo: para Claro es una venta normal, y la financiera es un asunto entre la tienda y la financiera.
- El cobro de la tienda ($120.000) y la comisión de $20.000 también van en las ventas Claro.

**Solución**
1. Quitar el bloqueo: en la venta Claro salen las financieras, con el mismo panel de 3 pasos.
2. El equipo Claro se le reporta a Claro como siempre (por su precio), sin importar con qué pagó el cliente.
3. Todo lo de la financiera en una venta Claro **queda en Claro**, nunca en las cuentas de la tienda:
   - **Por recibir:** la venta sale marcada «Claro», para saber que esa plata es de Claro cuando la financiera consigne.
   - **Cobro de la tienda:** suma a la utilidad Claro.
   - **Comisión que cobra la financiera:** resta en la utilidad Claro.
   - **Comisión de $20.000 al vendedor:** se paga, pero como gasto de Claro. Hoy las ventas Claro no generan comisiones de la tienda; hay que habilitar solo la regla por medio de pago.
4. Pruebas: una venta Claro con financiera no toca ni las ventas, ni la utilidad, ni los gastos de la tienda.

**Pendiente (confirmar con Yeison):** que el cobro de la tienda y los $20.000 de las ventas Claro vayan a la utilidad **Claro** y no a la de la tienda. Así lo dice la regla «la plata de Claro nunca se mezcla».

**Tamaño:** mediano. No necesita cambios en la base de datos.

---

## Problema 2 · Fiado + varias financieras + efectivo en la misma venta

**Lo que pasa hoy**
- El panel de 3 pasos solo aparece con **un solo pago** con financiera. Con dos o más pagos, el sistema toma todo lo que pasa del precio como **un solo recargo**:
  - el tope se calcula con el % más alto sobre todo el precio;
  - el recargo se reparte según lo que presta cada una, no según el % de cada financiera;
  - en pantalla y en la factura sale una sola fila, «Recargo Alocrédito y Addi».
- Las cuotas, el cobro de la tienda y el acta de financiamiento son **uno por venta**.
- **Fiado + financiera está prohibido:** el servidor y la pantalla dicen «Sistecrédito, Addi y Alocrédito no se combinan con una venta fiada». Además, esa regla tiene los nombres escritos en el código: una financiera nueva creada en Ventas → Financieras no queda cubierta.

**Respuestas de Carlos**
- «Crédito» es el **fiado de la tienda**. Entonces la venta puede ser fiado + financieras + efectivo.
- El recargo y la cuota inicial mínima de cada financiera van **sobre la parte de cada una**.
- Con dos financieras, el cobro de la tienda va **en las dos**, y cada uno se puede cambiar.

**Solución**
1. **Cada financiera tiene su propio bloque:**
   - **su parte** del precio;
   - plazo y cuotas, con el % que sale solo;
   - **su recargo**, calculado sobre su parte;
   - **su cobro de la tienda**, que sale solo y se puede cambiar;
   - **su cuota inicial mínima**, sobre su parte;
   - número y valor de sus cuotas.
2. **Fiado:** se quita la prohibición. La parte fiada va a la cartera del cliente con su fecha o sus cuotas, como una venta fiada normal, y con los mismos permisos y cupo de hoy.
3. **Efectivo, Nequi, tarjeta:** lo que el cliente paga hoy.
4. **Resumen que siempre cuadra:** precio + recargos + cobros de la tienda = paga hoy + fiado + lo que paga cada financiera. El sistema no deja cobrar si no cuadra.
5. **Factura:** una fila de recargo y otra de cobro por cada financiera, cada pago con sus cuotas, y el fiado con su plan.
6. Un **acta de financiamiento** por cada financiera.
7. **Servidor:**
   - guardar el %, las cuotas y el cobro **en cada pago**, no en la venta. Necesita una migración que solo agrega columnas;
   - recalcular el cobro de la tienda como la suma de los de cada financiera;
   - quitar la regla con nombres fijos.
8. «Por recibir» y la comisión de cada financiera ya funcionan pago por pago; se revisan con dos financieras.
9. **Pruebas:**
   - 2 financieras + efectivo;
   - fiado + financiera;
   - fiado + 2 financieras + efectivo;
   - anulación y devolución.

**Pendiente:** ¿la cuota inicial de una financiera puede quedar **fiada**, o tiene que pagarse hoy? Recomiendo que se pague hoy, porque la financiera normalmente exige recibirla.

**Tamaño:** grande. Es el más delicado: toca plata, la factura, la cartera, la contabilidad y el acta. La migración solo agrega columnas, y te pido permiso antes de aplicarla en tu base.

---

## Problema 3 · IMEI dado de baja que no deja volver a cargarlo

**Lo que pasó**
El IMEI de un A17 quedó en un A07. Lo dieron de baja, y al cargarlo en el A17 el sistema dice que ya existe.

**Causa**
El sistema no deja repetir un IMEI, ni siquiera en una unidad dada de baja, y no dice dónde está.

**Se puede resolver hoy, sin cambios**
En **Inventario → Unidades con serial**: filtrar por «Dada de baja», buscar el IMEI y tocar **Eliminar** (necesita el permiso «Eliminar unidades»). Después se carga el IMEI en el A17. Eliminar queda registrado en la auditoría.

**Solución (para que no vuelva a pasar)**
1. Mensaje claro: «Ese IMEI está dado de baja en Samsung A07 (Centro)», con un botón para eliminarlo ahí mismo si la persona tiene el permiso.
2. **«Cambiar de producto»** en la unidad: pasa la unidad del A07 al A17 en un solo paso, mueve las existencias de los dos productos y deja la corrección registrada.
3. Un acceso directo a «Dadas de baja».

**Pendiente:** ¿quién puede eliminar o corregir unidades, solo el administrador o también el encargado de sucursal?

**Tamaño:** pequeño o mediano. No necesita cambios en la base de datos.

---

## Problema 4 · El precio de venta no sale en el traslado (para el sticker)

**Causa**
La lista de traslados, el detalle y los pedidos entre sucursales no muestran el precio de venta, y el traslado no tiene documento para imprimir.

**Solución**
1. Mostrar el **precio de venta** de cada producto en el detalle del traslado y en el pedido entre sucursales (al despachar y al recibir).
2. Un comprobante del traslado en **tirilla y carta**, con producto, IMEI, cantidad y precio de venta.
3. Opcional: imprimir los **stickers** desde el sistema, con nombre, precio e IMEI en código de barras.

**Pendiente**
- ¿El precio es el mismo en todas las sucursales? Hoy hay un solo precio por producto.
- ¿Quieren imprimir los stickers? Si sí, ¿con qué impresora y de qué tamaño?

**Tamaño:** pequeño.

---

## Problema 5 (nuevo) · Ver el % de utilidad al crear un producto

**Lo que pide Carlos**
Al crear un producto, ver qué porcentaje está ganando. Su ejemplo: cuesta $20.000 y se vende en $35.000.

**Lo que ya existe**
En Productos → Nuevo producto, en el paso **Precios**, ya sale un recuadro «Ganancia por unidad» con la ganancia y un %. Pero:
- **El % sale sobre el precio de venta:** en el ejemplo da 42,9 % (15.000 ÷ 35.000). Lo que normalmente se dice en la tienda («le gano el 75 %») es **sobre el costo** (15.000 ÷ 20.000).
- **Solo lo ve quien tiene dos permisos:** «Ver precio de costo» y el de ver ganancias. Quien crea los productos puede no verlo.
- Si el producto se crea sin costo (el costo lo fija la primera compra), no hay cómo calcularlo.

**Solución**
1. Mostrar los dos números, claros:
   - «Ganas **$15.000** por unidad»;
   - «**75 %** sobre el costo» (el principal);
   - «42,9 % del precio de venta» (más pequeño).
2. Al revés también: escribir el **% que quiere ganar** y que el sistema calcule el precio de venta. Por ejemplo, costo $20.000 + 75 % = $35.000.
3. Mostrarlo también al editar el producto, en su detalle y en la lista de productos (una columna «% utilidad» para quien ve costos).
4. Mostrar el recuadro a quien tenga el permiso «Ver precio de costo», sin pedir además el de ganancias.

**Pendiente:** confirmar que el % que quiere Carlos es **sobre el costo** (75 % en el ejemplo).

**Tamaño:** pequeño. No necesita cambios en la base de datos.

---

## Orden recomendado

1. **Problema 3:** hoy mismo, sin código, desde Unidades con serial. Después, el mensaje claro y «Cambiar de producto».
2. **Problemas 5 y 4:** son rápidos y se usan todos los días.
3. **Problema 1:** financieras en Claro.
4. **Problema 2:** fiado + varias financieras. Es el más grande y va con pruebas de plata.

Ninguno borra datos. Solo el problema 2 necesita una migración, que solo agrega columnas; te pido permiso antes de aplicarla.
