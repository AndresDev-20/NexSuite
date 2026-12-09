# Plan · Inventarios Claro

> Pedido del 2026-12-08. **Estado: propuesta, esperando aprobación de Yeison.** No hay código ni migraciones todavía.
> Fuente: `Maestro_Comisiones_Recarga_Movil_Diciembre_2026.xlsx` (lo mandó una persona que trabaja con Claro).

## 1. Qué pide el negocio

Carlos vende teléfonos y accesorios con NexSuite. Además vende **equipos de Claro** (celulares y SIM cards). Lo de Claro tiene sus propias reglas:

- Tiene otra comisión, otra ganancia y otros procesos.
- **No se mezcla** con el inventario normal: sus productos se registran solo en su apartado.
- Al vender, se puede elegir un producto Claro.
- El módulo tiene que mostrar cuánto se gana, cuánto se pierde y la utilidad de Claro, por separado del resto del negocio.

## 2. Qué dice el Excel (8 hojas)

| Hoja | Qué trae | Qué significa para el sistema |
|---|---|---|
| **Guia** | Viene de **Recarga Móvil S.A.S.**, el distribuidor de Claro, como «base inicial diciembre 2026». Propone registrar cada venta con: fecha, empleado, IMEI/serial, referencia, marca, precio antes de IVA, forma de pago y si se cumplió la meta de contado. | Esos son los campos mínimos de una venta Claro. |
| **Parametros_Claro** | «Reconocimiento» de Claro por **rango de precio antes de IVA**, en 14 tramos: de $0 (hasta $18.200) a $47.700 (desde $702.001). Es igual para contado y para financiado. | Es la comisión base de Claro por equipo. |
| **Aceleradores_Contado** | Pago extra **solo en ventas de contado**. Depende del rango de precio y de si se **cumplió o no la meta**. Por ejemplo, de $1.500.000 a $2.499.999 paga $40.000 si se cumple y $28.000 si no. Hasta $299.000 paga $0. | La meta se sabe al cerrar el mes, así que el acelerador queda **provisional** hasta el cierre. |
| **Claro_Kit_Financiado** | Bonificación por equipo financiado, en tramos casi iguales a los de Parametros_Claro. | La Guía advierte: **no sumarla** con la tabla general. Falta que Claro diga cuál aplica en cada caso. |
| **Xiaomi_Dic2026** | Incentivo del fabricante por **referencia exacta**, de $0 a $100.000 (por ejemplo, Xiaomi 17T Pro 12+512 paga $100.000). Vale solo para diciembre de 2026. | Es una tabla por marca y por mes. |
| **Honor_Dic2026** | Incentivo **base**, **extra** por cumplir el target total, **TOTAL** y un «incentivo promotor» de $5.000 a $10.000 en algunas referencias. La Guía dice que el TOTAL ya incluye el extra. Vale para diciembre de 2026. | Igual que Xiaomi. El extra depende de una meta y el incentivo promotor parece ser para el vendedor. |
| **Calculadora** | Columnas: Fecha · Empleado · IMEI · Marca · Referencia · Tipo operación (Contado/Financiado) · Precio antes de IVA · Meta (Cumple/No cumple/No aplica) · Comisión Claro · Acelerador · Incentivo marca · TOTAL. | Este es **el informe que Claro espera**. Lo sacamos igual, y también en Excel. |
| Nota final | «Validar con Claro la aplicación exacta de la tabla general frente a Kit Financiado antes de liquidar». La Guía también dice que faltan las metas por empleado o punto de venta, el reparto entre empresa y asesor, otras marcas y las condiciones de legalización y devolución. | Esto va en las preguntas de la sección 13. |

**Lo que el Excel no trae:** nada sobre **SIM cards**, ICCID, activación de líneas, prepago o postpago, ni recargas. Tampoco dice el costo del equipo ni si llega en consignación o a crédito. Todo esto va en las preguntas.

### Cómo trabaja normalmente un punto de venta de Claro en Colombia (para confirmar)

Lo que sigue es lo habitual con un distribuidor como Recarga Móvil. **No lo tomo como decisión** hasta que lo confirmen:

- El distribuidor entrega equipos y SIM con una **remisión**. Cada equipo tiene IMEI y cada SIM tiene ICCID.
- Al vender, el punto de venta **legaliza** la venta en la plataforma del distribuidor o de Claro: cliente, cédula, línea, IMEI e ICCID. Solo las ventas legalizadas pagan comisión.
- El distribuidor **liquida las comisiones por mes**, normalmente el mes siguiente. Puede **descontar** (reversar) una comisión si la línea se cae, si hay fraude o si falta un documento.
- En una venta **financiada**, Claro le financia el equipo al cliente y le cobra las cuotas en su factura. El punto de venta recibe la cuota inicial, si la hay, y la bonificación.

Por eso el sistema debe guardar lo que **esperamos** recibir y luego **conciliarlo** con lo que el distribuidor **paga de verdad**.

## 3. Qué ya existe y no se toca

- `products`, `branchstock`, `productunits` y `stockmovements` siguen igual: **ningún producto Claro entra ahí**.
- `commission.service.js` y los demás módulos siguen igual. `sale.service.js`, el punto de venta, `receipt.service.js` y los informes de ganancia **solo se tocan en C3**, para agregar las líneas Claro a la venta y restarlas de la ganancia normal (sección 6).
- `BackEnd/src/services/accounting/` y la pantalla `/contabilidad` son de otra sesión. El asiento de las ventas Claro va en la fase C7 y se coordina con ella.
- **Se reutiliza sin cambiarlo:** permisos por código, acceso por sucursal (`assertBranch`, `scopeWhere`), auditoría (`audit.record`), turno de caja abierto (`CashSession`), medios de pago (`paymentMethods.service.js`), PDFKit para comprobantes (mismo estilo que `*Document.service.js`) y exceljs, que **ya está instalado**. **No hacen falta librerías nuevas.**

## 4. Tablas nuevas (todas con prefijo `claro_`)

Son tablas nuevas y separadas. La migración solo **agrega**: no altera ninguna tabla existente.

| Tabla | Para qué | Campos principales |
|---|---|---|
| `claro_products` | Catálogo Claro | tipo (`equipo` / `sim` / `kit` / `accesorio`), marca, **referencia exacta** (la misma de las tablas de incentivos), precio al público, % IVA (para calcular el precio antes de IVA), costo, modalidad por defecto (`consignacion` / `credito` / `propio`), activo |
| `claro_units` | Cada equipo o SIM físico | producto, sucursal, **IMEI**, IMEI 2, **ICCID** (únicos), estado (`disponible`, `vendido`, `en_camino`, `devuelto_distribuidor`, `devuelto_cliente`, `baja`), entrada de origen, costo de esa unidad, modalidad, venta |
| `claro_receipts` + `claro_receipt_units` | **Entradas** (remisiones del distribuidor) | número de remisión, distribuidor, fecha, sucursal, modalidad, total a pagar o a responder; lista de unidades |
| `claro_transfers` + `claro_transfer_units` | **Traslados** entre sucursales | origen, destino, unidades, quién y cuándo |
| `claro_returns` + `claro_return_units` | **Devoluciones** | tipo (`a_distribuidor` / `de_cliente`), motivo, unidades, reverso de comisión si aplica |
| `claro_movements` | Kardex Claro, una fila por evento de cada unidad | unidad, tipo (`entrada`, `traslado`, `venta`, `anulacion`, `devolucion`, `baja`), documento, sucursal, fecha, usuario |
| `claro_rate_tables` + `claro_rate_rows` | Tablas de comisión **por vigencia** | tipo (`reconocimiento`, `kit_financiado`, `acelerador`), desde/hasta (mes), tramos: mínimo, máximo, valor (y valor «no cumple» para el acelerador) |
| `claro_brand_incentives` | Incentivos Xiaomi, HONOR y otras marcas | mes de vigencia, marca, referencia exacta, base, extra por target, total, incentivo promotor |
| `claro_line_rates` | **Prepago, pospago y portabilidad**, por vigencia | tipo (`activacion_prepago`, `linea_pospago`, `portabilidad_prepago`, `portabilidad_pospago`, `migracion_pre_pos`), plan (nombre y cargo básico, para pospago), comisión de Claro en pesos |
| `claro_goals` | Metas de contado | mes, sucursal o empleado, meta en unidades; al cierre queda `cumple` o `no_cumple` |
| `claro_settings` | Ajustes del módulo | IVA por defecto, qué tabla paga lo financiado, % de comisión de recargas, plazo para legalizar, si el incentivo promotor va al vendedor |
| `claro_seller_rules` | Cuánto gana el **vendedor** por Claro | concepto (equipo, línea, recarga), modo (fijo o % del ingreso Claro), valor |
| `claro_recharges` | Recargas vendidas (C3) | venta, número, valor, comisión |
| `claro_sale_items` | **Cada línea Claro de una venta del punto de venta** (C3) | venta (`idsale`), unidad (o ninguna si es servicio), tipo de operación, plan, línea, ICCID del kit, precio, precio antes de IVA, costo, legalización (estado, número, fecha), fecha de activación y **lo que se espera ganar**: reconocimiento, acelerador provisional, incentivo de marca, incentivo promotor, comisión de línea, comisión del asesor; luego lo **real** pagado y si fue reversado |
| `claro_settlements` + `claro_settlement_lines` | **Liquidación del distribuidor** (lo que pagó de verdad) | mes, valor pagado; por venta: esperado, pagado, diferencia, motivo (reverso, no legalizada…) |

Las tablas de comisión del Excel de diciembre de 2026 se **cargan con la migración** como datos iniciales, y luego se editan en pantalla. Cuando Claro mande el Excel de otro mes, se puede **importar** con exceljs, en la fase C6.

## 5. Entradas, traslados y devoluciones

- **Entrada:** se escanean o se pegan los IMEI e ICCID de la remisión. El sistema rechaza los repetidos y valida que el IMEI tenga 15 dígitos y el ICCID 19 o 20. Cada unidad queda `disponible` en la sucursal, con su costo y su modalidad. Comprobante en tirilla y carta.
- **Traslado:** se eligen unidades de una sucursal y pasan a otra. Por ahora inmediato, igual que los traslados actuales. Comprobante en tirilla y carta.
- **Devolución al distribuidor:** cuando un equipo está dañado, no se vendió o el distribuidor lo recoge. La unidad sale como `devuelto_distribuidor` y baja lo que se le debe si era consignación. Comprobante.
- **Devolución de cliente:** anula o devuelve una venta Claro. La unidad vuelve a `disponible` (o a `baja` si llega dañada), se devuelve la plata por caja y la comisión esperada se marca como **reversada**. Comprobante.
- **Baja:** pérdida o robo, con motivo. Cuenta como **pérdida** en la ganancia Claro.
- Todo queda en `claro_movements` y en la auditoría. La búsqueda por IMEI o ICCID muestra toda la historia de la unidad.

## 6. Cómo se vende un producto Claro (decidido por Yeison el 2026-12-08)

**Se vende en el punto de venta normal, en la misma venta y el mismo comprobante.** Yeison lo pidió así: «se van a vender también ahí por el punto de venta normal del sistema, y ahí se eligen que son por Claro… en la factura dice todo».

1. En el punto de venta hay una pestaña o botón **«Claro»** al lado de la búsqueda de productos. Se escanea el IMEI o el ICCID, y solo aparecen unidades Claro `disponibles` de la sucursal. La línea entra al carrito marcada **«Claro»**, junto a los productos normales.
2. También se pueden agregar **servicios Claro sin unidad física**: línea pospago (con plan), portabilidad, migración de prepago a pospago y recarga.
3. Por cada línea Claro se piden estos datos:
   - **Obligatorios:** cédula y nombre del cliente (los mismos del cliente de la venta), tipo de operación y precio cobrado.
   - **Opcionales al vender:** número de línea, ICCID de la SIM del kit, plan y número de legalización u orden de Claro. Se pueden completar después en «Claro → Ventas».
4. Se cobra **una sola vez** con los medios de pago de siempre, en el turno de caja abierto. La plata entra a la caja como cualquier venta.
5. El **comprobante de la venta** (tirilla y carta) muestra las líneas Claro con IMEI o ICCID, línea, plan y tipo de operación, en un bloque «Claro».
6. Estado de **legalización** por línea Claro: `pendiente` → `legalizada` / `rechazada`.

**Cómo se mantiene separado aunque esté en la misma venta:**
- Las líneas Claro **no** van en `saleitems` ni tocan `branchstock`: van en `claro_sale_items`, con el `idsale` de la venta.
- La venta guarda aparte cuánto de su total y de su costo es Claro (`sales.clarototal` y `sales.clarocost`, dos columnas nuevas con valor 0 por defecto, en la migración de C3). Así:
  - la caja, los pagos y el comprobante cuadran con el total completo;
  - la **ganancia y los informes del negocio normal** restan la parte Claro, y Claro tiene **su propia ganancia**;
  - las **comisiones normales** de los vendedores no cuentan las líneas Claro, que tienen su propia regla.
- Anular o devolver la venta también devuelve las unidades Claro y marca su comisión como **reversada**.
- El asiento contable de la parte Claro se hace en C7, con la sesión de Contabilidad.

Este es el único punto que toca el núcleo de ventas (`sale.service.js`, el punto de venta, el comprobante y los informes que restan la parte Claro). Se hace en C3, con pruebas de toda la suite para que nada se descuadre.

## 7. Cómo se calculan la comisión y la ganancia de Claro

Al vender, el sistema calcula y **guarda una foto** de lo esperado (en cada `claro_sale_items`):

```
Precio antes de IVA   = precio cobrado ÷ (1 + IVA del producto)
Reconocimiento Claro  = tramo de «Parametros_Claro» según el precio antes de IVA
                        (o «Kit Financiado» si la operación es financiada y Claro lo confirma; nunca las dos)
Acelerador de contado = solo si es de contado: tramo según precio, valor «cumple» o «no cumple»
                        → provisional («no cumple») hasta el cierre del mes; al cerrar se ajusta
Incentivo de marca    = referencia exacta en la tabla de la marca del mes (HONOR: columna TOTAL)
─────────────────────────────────────────────────────────────
Ingreso Claro esperado = Reconocimiento + Acelerador + Incentivo marca

Margen del equipo      = Precio antes de IVA − Costo de la unidad   (0 si la utilidad es solo comisión, ver pregunta 3)
Comisión del asesor    = regla propia de Claro (ver pregunta 5) + incentivo promotor HONOR si es para él
Utilidad Claro         = Margen del equipo + Ingreso Claro esperado − Comisión del asesor
```

- **Al conciliar** la liquidación del distribuidor, el ingreso **real** reemplaza al esperado. Las diferencias quedan a la vista con su motivo (reverso, no legalizada, tabla distinta).
- **Pérdidas** que restan en el informe: comisiones reversadas, bajas (al costo), devoluciones con daño y diferencias de liquidación.
- Las comisiones de los asesores por Claro van **aparte** de las comisiones normales: no se suman en `salecommission`.

## 8. Informes de Claro

Pantalla «Claro → Informes». Todos filtran por mes, sucursal y vendedor, y se exportan a Excel.

1. **Calculadora Claro:** las mismas columnas del Excel que mandaron (Fecha … TOTAL), para enviársela o compararla con el distribuidor.
2. **Inventario Claro:** unidades por sucursal y estado, valor al costo, días en bodega y unidades en consignación (lo que se le debe al distribuidor).
3. **Historia de una unidad:** por IMEI o ICCID.
4. **Ganancia Claro (P y G Claro):** ventas, margen de equipos, ingresos Claro esperados y reales, comisiones de asesores, pérdidas y **utilidad**. Por mes, por sucursal y con la evolución de 6 meses.
5. **Metas de contado:** avance del mes por sucursal o empleado, cuánto falta y cuánto acelerador se gana si se cumple.
6. **Conciliación con el distribuidor:** esperado contra pagado, venta por venta, con las diferencias.
7. **Legalizaciones pendientes:** ventas sin legalizar y con cuántos días.
8. **Comisiones de asesores Claro:** lo que se le debe a cada vendedor.

Los valores de ganancia y costo se protegen con los permisos `profits.read` y `costs.read`, como en el resto del sistema.

## 9. Comprobantes (tirilla 80 mm y carta)

Cada operación tiene su comprobante en tirilla y en carta, con el mismo estilo y logo de `brand.service.js`. Los botones de imprimir salen apenas termina la acción y otra vez en cada fila del historial.

- Entrada Claro (remisión recibida)
- Traslado Claro
- Devolución al distribuidor
- **Venta Claro:** cliente, cédula, IMEI/ICCID, línea, tipo de operación, pagos y la garantía la da el fabricante o Claro
- Devolución o anulación de venta Claro
- Baja de unidad
- Liquidación del mes, solo en carta: esperado, pagado y diferencias
- Pago de comisiones Claro a un asesor

## 10. Permisos nuevos

Se crean con una migración, como `20261222000000-profits-permission.js`, y se asignan a los roles developer y administrador. Carlos se los da a los demás roles.

`claro.read` · `claro.products-manage` (catálogo y tablas de comisión) · `claro.stock-manage` (entradas, traslados, devoluciones, bajas) · `claro.sell` · `claro.sales-read-all` · `claro.settle` (cierre de mes y conciliación) · `claro.reports`

## 11. Fases

Los números de fase en `PROGRESS.md` se asignan al construir, después de la 67. Cada fase lleva **su fila en `PROGRESS.md`** y **su sección en `VERIFICACION.md`**. El orden es: servidor → pantallas → `npm test` en la base aislada → revisión en el navegador. Cada migración se le **anuncia a Yeison antes de correrla en desarrollo**. Nada sube a producción hasta «Súbelo».

| Fase | Qué incluye |
|---|---|
| **C1 · Base Claro** | Migración con las tablas de catálogo, comisiones e inventario `claro_*` y los permisos (las de ventas van en C3 y las de liquidación en C5, para no diseñarlas antes de tiempo). Siembra de las tablas de diciembre de 2026 del Excel. Catálogo de productos Claro. Menú «Claro» con Productos y Tablas de comisión (ver y editar). Pruebas. |
| **C2 · Inventario Claro** | Entradas, traslados, devoluciones al distribuidor y bajas. Búsqueda e historia por IMEI o ICCID. Comprobantes de cada operación. Pruebas: no hay IMEI ni ICCID repetidos, no se traslada lo vendido, el acceso por sucursal se respeta. |
| **C3 · Venta Claro en el punto de venta** | Migración de `claro_sale_items`, `claro_recharges` y las columnas `sales.clarototal` / `sales.clarocost`. Botón «Claro» en el punto de venta, datos del cliente y de la línea, bloque «Claro» en el comprobante de la venta, legalización, anulación y devolución. La ganancia y las comisiones normales restan la parte Claro. Cálculo y foto del ingreso esperado. Pruebas de los tramos (por ejemplo, $299.000 → $30.300; $299.001 → $34.600) y del acelerador solo en contado. |
| **C4 · Metas y cierre de mes** | Metas de contado. Cierre del mes: ajusta el acelerador provisional a «cumple» o «no cumple» y el extra HONOR. Comisiones de los asesores Claro y su pago por caja con comprobante. |
| **C5 · Conciliación y ganancia** | Cargar la liquidación del distribuidor (a mano o desde su Excel). Esperado contra pagado. P y G Claro, pérdidas y utilidad. |
| **C6 · Informes** | Los 8 informes de la sección 8, en pantalla y en Excel. Importar las tablas de un mes nuevo desde un Excel con el mismo formato. |
| **C7 · Asientos contables** | La venta, la comisión por cobrar a Claro, la liquidación y la consignación dejan su asiento. **Se coordina con la sesión de Contabilidad**, porque esos archivos son suyos. |

## 12. Riesgos y cómo se cuidan

- **Datos de producción:** las migraciones solo crean tablas nuevas. No se toca ninguna tabla existente, así que no hay riesgo para lo que ya hay.
- **Cuadre de caja:** la Venta Claro entra al turno de caja como ingreso propio. El cuadre suma ventas normales más ventas Claro, por separado y a la vista.
- **Tablas que cambian cada mes:** cada tabla tiene vigencia, y una venta usa la tabla de **su** mes. Lo ya vendido no cambia si se edita una tabla.
- **Reglas que Claro no ha confirmado:** el sistema calcula «esperado» y la conciliación muestra la verdad. Si una regla estaba mal, se corrige la tabla y no se pierde nada.

## 13. Preguntas de negocio (respuestas de Yeison o Carlos; algunas hay que hacérselas a Claro o a Recarga Móvil)

1. ~~¿Venta Claro aparte o en la venta normal?~~ **Respondida:** en el punto de venta normal, en el mismo comprobante (sección 6).
2. **¿Cómo llega la mercancía Claro?** ¿En consignación (se le paga al distribuidor lo que se vende), a crédito (se debe todo lo recibido) o comprada de contado? ¿Puede ser distinta por remisión?
3. **¿De dónde sale la ganancia en un equipo?** ¿Carlos lo vende más caro de lo que le cuesta, o lo vende al precio que fija Claro y gana solo las comisiones?
4. **Contado contra financiado:** cuando la venta es financiada, ¿se paga la tabla general o la de «Kit Financiado»? (El Excel dice que hay que confirmarlo con Claro.)
5. **Comisión del asesor por Claro:** ¿qué le toca al vendedor? ¿Un valor fijo, un porcentaje de lo que paga Claro, o nada? ¿El «incentivo promotor» de HONOR es para el vendedor?
6. **Metas de contado:** ¿la meta es por sucursal o por empleado? ¿Quién la asigna (Recarga Móvil) y cuánto es la de diciembre?
7. **SIM cards:** ¿se venden solas (prepago)? ¿Qué paga Claro por activar una SIM o una línea pospago? ¿Hay comisión por recargas? El Excel no lo trae.
8. **Legalización y reversos:** ¿la venta se legaliza en una plataforma del distribuidor? ¿Cuántos días hay para hacerlo? ¿En qué casos descuentan una comisión ya pagada?
9. **Liquidación:** ¿Recarga Móvil paga las comisiones cada mes? ¿Manda un Excel o un soporte con el detalle por IMEI? (Si lo manda, sirve para la conciliación automática.)
10. **IVA:** ¿los precios de Claro que maneja Carlos ya traen IVA? ¿Hay equipos sin IVA (los de menor valor)? El sistema guarda el % por producto.
11. **¿En cuáles sucursales** se vende Claro: en las 4 o solo en algunas?

## 14. Decisiones tomadas

- **2026-12-08 · Yeison aprobó el plan** y pidió completarlo con lo que se sabe de Claro: prepago, pospago, portabilidad y recargas (tabla `claro_line_rates`, `claro_recharges`).
- **2026-12-08 · Venta en el punto de venta normal**, con un solo comprobante (sección 6).
- **2026-12-08 · Objetivo principal:** saber si Claro le está dejando ganancia a Carlos, cuánto queda y cuánto se pierde. La pantalla de entrada de «Claro» será un **Resumen** con la utilidad Claro del mes (desde C3, con lo esperado; desde C5, con lo real).
- Mientras no lleguen las respuestas de Claro o Recarga Móvil, **todo lo que falta queda como ajuste editable**, nunca fijo en el código:
  - lo financiado paga la tabla «Kit Financiado» (es la que lleva ese nombre) y nunca se suma con la general;
  - el acelerador queda como «no cumple» hasta el cierre del mes;
  - los valores de prepago, pospago y recargas empiezan en $0 hasta que Carlos los cargue;
  - el vendedor no gana nada por Claro hasta que se configure su regla;
  - el IVA por defecto es 19 %, editable por producto (0 % para los equipos sin IVA).
- **C3 (2026-12-08):** las recargas van en `claro_sale_items` con concepto «recarga», sin la tabla `claro_recharges`. Una SIM suelta gana la activación prepago vigente. Lo de Claro se vende directo en el punto de venta: no va en pedidos a caja ni en apartados. El descuento de la venta solo rebaja lo del inventario normal. La devolución de un producto Claro por el cliente queda para C4 (por ahora se anula la venta mientras el turno siga abierto).
- **C4 (2026-12-08):**
  - **Metas:** de un asesor, de una sucursal o de todo el negocio; cuentan equipos y kits de contado vendidos (no anulados ni devueltos). A cada venta le aplica la de su asesor; si no tiene, la de su sucursal; si tampoco, la general; sin meta, el acelerador queda «no cumple».
  - **Extra de la marca (HONOR):** como el acelerador, queda **provisional** mientras el mes está abierto (se cuenta solo la base) y se suma al cerrar si la marca cumplió su target. Por eso «Claro pagaría» de un HONOR X7e de contado baja de $131.700 a $101.700 hasta el cierre.
  - **Cierre del mes:** se puede cerrar el mes en curso o uno pasado; lo que se venda en un mes ya cerrado queda de una vez con su resultado. Reabrir solo mientras no se haya pagado ninguna comisión Claro de ese mes.
  - **Comisión del asesor:** su regla (fija o % de lo que paga Claro por la línea) más el incentivo promotor si el ajuste lo dice; cada línea guarda la regla con la que se vendió. Solo se pagan meses cerrados, eligiendo las líneas, desde una caja abierta (retiro) o por fuera; comprobante CPC-.
  - **Devolución del cliente:** solo equipos, SIM y kits (las líneas y recargas son servicios ya activados); la unidad vuelve a «disponible» en la sucursal de la venta (si llegó dañada, luego se da de baja o se devuelve al distribuidor); el dinero sale de una caja abierta de esa sucursal; comprobante CR-. Una venta con algo Claro devuelto, o con la comisión Claro ya pagada, no se anula.
  - **Caja y contabilidad hasta C7:** el pago de comisiones y la devolución dejan un retiro de caja normal, con su asiento contra la cuenta puente (como cualquier retiro). Los asientos propios de Claro siguen en C7, con la sesión de Contabilidad.
- **C5 (2026-12-08):**
  - **Liquidación:** una por mes de ventas (pueden ser varias), borrador → confirmada (LIQ-). Al crearla trae cada venta del mes con algo por liquidar: lo esperado menos lo ya pagado (una venta devuelta o anulada que ya se pagó espera un reverso negativo). Se llena a mano o desde el Excel del distribuidor: la persona elige las columnas de código (IMEI, ICCID o número) y valor; las filas de una misma venta se suman y las que no están en NexSuite quedan aparte («No está en NexSuite»).
  - **Confirmada no se cambia:** un error del distribuidor o nuestro se corrige con otra liquidación (lo pagado puede ser negativo). Cada diferencia lleva motivo: reverso, no legalizada, valor distinto, no está en NexSuite u otro (se sugiere solo).
  - **Dinero:** entra a una caja abierta como ingreso del turno o por fuera (banco). Hasta C7 el ingreso va como cualquier ingreso de caja, contra la cuenta puente.
  - **Una venta liquidada no se anula** (si el cliente devuelve, es «Devolución» y el reverso llega en la siguiente liquidación).
  - **Ganancia Claro (Resumen):** utilidad = margen de los equipos (precio antes de IVA − costo) + lo que pagó el distribuidor en lo liquidado + lo esperado en lo que falta + pagos sin venta en NexSuite − comisiones de asesores − bajas (al costo). Pérdidas = lo que pagó de menos + bajas. Margen y utilidad solo con «Ver precio de costo» y «Ver ganancias».
- **C6 (2026-12-08):**
  - **Informes:** cada uno sale en el formato único del centro de informes (resumen + tablas), así la pantalla, el Excel y el PDF muestran lo mismo. Inventario e Historia de una unidad son «a hoy» (sin mes). La Conciliación separa lo liquidado de lo que falta por recibir (sin liquidar o pagado de menos, que puede llegar en otra liquidación).
  - **Importar tablas:** las hojas se reconocen por su nombre y sus títulos (Parametros_Claro, Aceleradores_Contado, Claro_Kit_Financiado y una hoja por marca). Primero se muestra qué cambia; se guarda solo lo elegido. La tabla nueva empieza el 1 del mes y la anterior termina el día antes; si ya hay una que empieza ese día, se reemplazan sus tramos. Los incentivos de una marca que ya tiene ese mes piden «Reemplazar».
  - El Excel de Recarga Móvil trae comentarios que la librería no abría: se reintenta sin comentarios ni formato de tabla (solo se leen valores).

## 15. C7 · Asientos Claro (acordado con la sesión de Contabilidad el 2026-12-08)

Contabilidad liviana: el sistema decide las cuentas, sin contador. Lo de Claro va en cuentas propias para que la conciliación del inventario normal y la ganancia del negocio no se mezclen.

**Cuentas nuevas** (auxiliares bajo cuentas que ya existen):

| system_key | Auxiliar | Para qué |
|---|---|---|
| `CLARO_INVENTORY` | 14350003 Equipos y SIM Claro | Unidades propias o a crédito (las de consignación no son del negocio) |
| `CLARO_PAYABLE` | 22050002 Distribuidor Claro | Lo que se le debe: entradas a crédito y unidades en consignación vendidas o perdidas |
| `CLARO_RECEIVABLE` | 13800003 Comisiones por cobrar a Claro | Lo que Claro y las marcas van a pagar (esperado) |
| `CLARO_SALES_REVENUE` | 41350010 Venta de equipos y servicios Claro | El precio cobrado de las líneas Claro |
| `CLARO_COMMISSION_INCOME` | 41350011 Comisiones e incentivos Claro | Reconocimiento, acelerador, incentivo de marca y comisión de líneas |
| `CLARO_COST_OF_SALES` | 61350002 Costo de equipos Claro | El costo de la unidad vendida |

Se reutilizan: caja del turno, caja general, bancos, `COMMISSIONS_EXPENSE` / `COSTS_PAYABLE` (asesores), `INVENTORY_LOSS` (bajas) y `CASH_UNCLASSIFIED` (plata «por fuera» sin cuenta).

**Asientos:**

| Operación | Asiento |
|---|---|
| Entrada a crédito | Inventario Claro / Distribuidor Claro |
| Entrada propia | Inventario Claro / Partidas por clasificar (no se sabe de dónde salió la plata) |
| Entrada en consignación | Ninguno (no es del negocio) |
| Venta (dentro del FV de la venta) | Medios de pago / Ventas normales **y** Venta Claro (`clarototal` aparte). Costo Claro / Inventario Claro (o Distribuidor Claro si es consignación). Comisiones por cobrar / Comisiones Claro (lo esperado). Comisiones a vendedores / Por pagar al asesor (su comisión Claro) |
| Anular la venta | Reverso de todo (ya lo hace) |
| Cierre del mes / reabrirlo | La diferencia del acelerador, el extra de la marca y la comisión del asesor contra lo ya asentado / reverso |
| Devolución del cliente (CR-) | Venta Claro / caja; Inventario Claro (o Distribuidor) / Costo Claro; Comisiones Claro / Comisiones por cobrar; comisión del asesor reversada |
| Liquidación confirmada (LIQ-) | Caja del turno (o Bancos si fue por fuera) / Comisiones por cobrar por lo esperado de esas ventas; lo pagado de más o de menos contra Comisiones Claro |
| Pago de comisiones al asesor (CPC-) | Por pagar al asesor / caja del turno (o partidas por clasificar si fue por fuera: no se guarda de dónde salió) |
| Devolución al distribuidor | Distribuidor Claro / Inventario Claro (consignación: ninguno) |
| Baja | Pérdidas de inventario / Inventario Claro (consignación: / Distribuidor Claro, porque hay que pagarla) |

Hoy el pago de comisiones, la devolución del cliente y la liquidación a caja van como ingreso o retiro de caja contra la cuenta puente: C7 los cambia por su asiento propio.

**Hecho (2026-12-08):** Contabilidad pidió que lo hiciera todo esta sesión (no editaba nada). Los códigos de ingresos quedaron 41350010 y 41350011 porque una prueba de Contabilidad usa 41350003. La devolución normal de ventas no trae líneas Claro (lo Claro vuelve por CR-). Lo esperado y la comisión del asesor se asientan por diferencia contra lo ya contabilizado en cada venta, así el cierre, la reapertura y las devoluciones cuadran solos.
- **2026-12-08 · Modo Claro en el punto de venta (pedido de Yeison):** el botón «Claro» no abre una ventana: queda marcado y el mismo buscador busca equipos, SIM y kits Claro disponibles en la sucursal (nombre, referencia, marca o parte del IMEI/ICCID); Línea y Recarga se llenan ahí mismo. Se cobra en la misma venta con cualquier medio, incluido el fiado.

## 16. C8 · Caja Claro (aprobada y hecha el 2026-12-08)

**El problema:** hoy lo cobrado de Claro entra a la caja normal de la tienda, revuelto con lo demás; no hay una caja de Claro donde ver lo del día, y las devoluciones, el pago de comisiones y las liquidaciones salen o entran por la caja normal.

**Decidido por Yeison (2026-12-08):**
- Una **Caja Claro por sucursal**, dentro del módulo Claro, con su propio turno. No una sucursal «Claro» aparte: los equipos siguen en sus sucursales.
- **Dos ventas, dos comprobantes:** en modo Claro la venta es solo de Claro y se cobra en la Caja Claro. Si el cliente compra también algo normal, eso se cobra aparte en la caja normal.

**Cómo queda:**
- **Claro → Caja:** cada sucursal que vende Claro tiene su Caja Claro. Se abre turno con base, se ven las ventas y movimientos del día, se registran ingresos y retiros, y se cierra contando el efectivo (esperado, contado y diferencia). Comprobante de apertura y de cierre en tirilla y carta. No aparece en Cajas, turnos ni informes de caja normales.
- **Un cajero puede tener abiertos a la vez su turno normal y el turno Claro** (son cajas distintas).
- **Punto de venta, modo Claro:** tiene su propia venta (su carrito), aparte de la normal; al pasar de un modo al otro no se pierde ninguna de las dos. Para cobrar pide un turno Claro abierto en la sucursal. Se cobra con los medios de siempre (efectivo, transferencia, financieras, fiado). El comprobante es el mismo de siempre, con el bloque Claro.
- **Lo que mueve la Caja Claro:** el efectivo de las ventas Claro; la devolución del cliente (CR-); el pago de comisiones a los asesores (CPC-) y la liquidación del distribuidor (LIQ-) cuando se hacen «desde la caja».
- **Fiado de Claro:** el abono de una venta Claro se recibe en la Caja Claro.
- **Ganancia:** sigue igual, solo en el módulo Claro. Las ventas Claro siguen saliendo en el historial de ventas, pero no suman en la caja ni en la ganancia normales.
- **Contabilidad:** una cuenta más, «Caja Claro» (11050003); el efectivo de la Caja Claro va ahí y no a las cajas registradoras.
- **Lo ya vendido no cambia:** las ventas mezcladas de antes se quedan como están.

**Fases:**
- **C8.1 · Servidor:** migración (cajas y turnos Claro, movimientos, la venta guarda su turno Claro, la cuenta contable), abrir, mover y cerrar el turno, la venta Claro cobrada en la Caja Claro, devoluciones, pagos, liquidaciones y abonos por la Caja Claro, asientos. Pruebas.
- **C8.2 · Pantallas:** pestaña «Caja» en Claro, el modo Claro con su propia venta en el punto de venta, comprobantes. Revisión en el navegador.

**Hecho (2026-12-08):**
- **Migración `20261255000000-claro-cash`:** `cashregisters.claro`, `cashsessions.claro`, `sales.claro` y `customerpayments.claro`. El índice único de `openuser` pasa a (`openuser`, `claro`). Cuenta 11050003 «Caja Claro».
- **Servidor:** `services/claro/cash.service.js` con rutas `/claro/cash/...`: cajas, turno propio, hoy, historial, abrir, movimientos, cerrar y comprobante. Las Cajas Claro salen de las listas e informes de caja normales.
  - `sessionFor` / `openRegisters` reciben `claro`. Una venta con `claroItems` no lleva productos normales y va a una Caja Claro.
  - Devolución CR-, pago CPC- y liquidación LIQ- exigen Caja Claro.
  - El abono `claro: true` paga solo ventas Claro.
  - Al crear la Caja Claro se pone su parámetro CASH_REGISTER (alcance caja) → 11050003.
- **Pantallas:**
  - pestaña Claro → Caja;
  - en el punto de venta, venta Claro aparte, con la otra en espera (número en el botón);
  - la caja de devoluciones, pagos y liquidaciones es la Caja Claro;
  - en Cartera, «Lo de la tienda» / «Lo de Claro».
- **Pruebas:** `claroCash.test.js` (nueva); las de Claro, ajustadas a la Caja Claro.
