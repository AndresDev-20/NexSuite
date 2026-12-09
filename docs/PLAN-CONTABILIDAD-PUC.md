# Plan — Contabilidad PUC (partida doble) para NexSuite

> Estado: **primera entrega, para aprobar.** No hay código, migraciones ni cambios en la base.
> **Cambio de rumbo (2026-12-08, Yeison):** estas empresas **no tienen contador** ni habrá facturación electrónica.
> El sistema mismo es el PUC: decide las cuentas, hace los asientos y la apertura solo, y el administrador entra a ver
> la contabilidad. Donde este documento dice «confirmar con el contador», la recomendación queda como decisión del sistema.
> Fecha: 2026-12-08. Números de fase provisionales: **Fase A = 66** y **Fase B = 67** (la última usada es la 65).
> Pedido de Yeison: un módulo de contabilidad profesional para Colombia (PUC del Decreto 2650 de 1993, partida doble,
> NIIF, libros, estados financieros, cierres, conciliación bancaria, retenciones e IVA parametrizables y un puerto para
> documentos tributarios, sin implementarlo).

**Cómo leer las marcas**

| Marca | Significa |
|---|---|
| ✅ Confirmado | Está en el código o es una decisión ya tomada y escrita en `PROGRESS.md`. |
| 💡 Propuesta | Lo que yo recomiendo; se hace así si lo apruebas. |
| ❓ Pendiente | Lo decide el **contador** (cuentas, tarifas, normas) o **Yeison / Carlos** (negocio). No se programa hasta tener la respuesta. |

**Lo que este plan no inventa:** tarifas de IVA, retención o ICA, topes, valores de la UVT ni la ubicación final de
las cuentas auxiliares. Los códigos PUC de 4 dígitos que aparecen son **💡 sugerencias** del Decreto 2650 para que el
contador las confirme; los auxiliares (6 u 8 dígitos) los define él. El sistema guarda todo eso en tablas editables.

---

## 1. Diagnóstico: cómo registra hoy NexSuite el dinero y el inventario

### 1.1 Lo que ya hay y sirve (✅)

| Pieza | Dónde está | Por qué sirve para la contabilidad |
|---|---|---|
| Montos en `DECIMAL(14,2)` y cálculos en **centavos enteros** (`cents()` / `fromCents()`) | todos los servicios de dinero | Ya no se suman flotantes: la base para la aritmética exacta existe, aunque está **copiada en 6+ archivos**. |
| **Transacciones** con `LOCK.UPDATE` en ventas, compras, caja, devoluciones, traslados | `sale.service.js`, `purchaseOrder.service.js`, `cash.service.js`… | El asiento puede entrar **en la misma transacción** sin cambiar la forma de trabajar. |
| **Idempotencia** (`idempotencykey`) en ventas, gastos, abonos, apartados, devoluciones, bodega, pedidos | modelos | Un reintento no duplica la operación; el asiento hereda la llave. |
| **Numeración** por sucursal con bloqueo (`branches.invoicenext`, `returnnext`) | `sale.service.js` | El mismo patrón sirve para los consecutivos de comprobantes. |
| **Auditoría inmutable** (`auditlogs`, `audit.record()` en la misma transacción) | Fase 2.2 | Ya existe el «quién, cuándo, antes → después». |
| **Inventario perpetuo** con kardex (`stockmovements` con `balance`) | Fase 4 | Cada entrada y salida tiene tipo, cantidad y referencia (`entity`, `entityid`). |
| **Costo de lo vendido guardado** en cada línea (`saleitems.unitcost`, `sales.costtotal`, `salereturns.costtotal`) | ventas y devoluciones | El costo de ventas sale exacto, venta por venta. |
| **Costo promedio ponderado** al confirmar compras (`averageCost`) | `purchaseOrder.service.js:645` | Método de valoración aceptado. **Es global por producto** (`products.cost_price`), no por sucursal. |
| **Anular, no borrar**: ventas, gastos, abonos, pagos a proveedores, comisiones, bodega | `status` + `voidedat/cancelledat` | Encaja con «los asientos se corrigen con reverso». |
| **Terceros por módulo**: `customers`, `suppliers`, `thirdparties` (gastos), `relatedparties` (bodega), `users` (vendedores) | modelos | Hay datos de identificación (tipo, número, DV del NIT calculado en el servidor). |
| **Medios de pago** configurables (`paymentmethods`: transferencia, tarjeta, financiado) | Fase 40 | Cada medio puede apuntar a su cuenta contable. |
| **Sucursales y cajas** (`branches`, `cashregisters`, `cashsessions`) | Fases 5 y 8 | Son los **centros de costo** naturales. |
| Zona horaria America/Bogota y fechas del día (`todayInColombia`) | servicios | La fecha del asiento es la fecha colombiana de la operación. |
| Base aislada `db_nextsuite_test` y 107 archivos de prueba, incluida `deadlocks.test.js` | `BackEnd/tests` | Se puede probar la partida doble en todas las operaciones. |

### 1.2 Cómo se mueve el dinero hoy (✅)

- **Caja = solo efectivo.** Cada turno (`cashsessions`) tiene base, ingresos y retiros (`cashmovements`), esperado,
  contado y diferencia. Al cerrar, una parte **se queda** en la caja (`keptamount`) y el resto **se entrega al
  administrador** (`handoveramount`, `receivedby`). La caja abre sola cada día con su base (`openingbase`).
- **Medios electrónicos** (transferencia, Nequi, Daviplata, tarjeta, medios creados como «Bancolombia») **no entran a
  la caja**: quedan «fuera de caja» y se cuadran en *Pagos por medio*. **No hay cuentas bancarias** ni registro de
  cuándo llega la plata al banco.
- **Financieras** (Sistecrédito, Addi, Alocrédito) se tratan como tarjeta: la venta queda pagada, la plata llega
  después. El **recargo** (pagos − precio) se guarda aparte (`sales.surcharge`, `salepayments.surcharge`) y por
  decisión del negocio **no es utilidad** (Fases 54 y 54.2).
- **Fiado**: `sales.creditamount`, `creditpaid`, `creditrefunded`, cuotas (`saleinstallments`) y saldos iniciales de
  cartera (`customerbalances`). Los abonos (`customerpayments`) se reparten a la deuda que vence primero.
- **Apartados**: los abonos (`layawaypayments`) son plata recibida antes de entregar; al entregar se vuelve venta.
- **Compras**: una compra abierta tiene partes por proveedor (`orders`) **de contado o a crédito**. La de contado
  queda pagada al confirmar (`paidamount = total`) **sin decir de dónde salió la plata**. Los abonos a proveedores
  (`supplierpayments`) tampoco salen de una caja ni de un banco identificado.
- **Gastos**: con categoría, tercero, sucursal o general; solo `efectivo_caja` sale de un turno; los demás medios no
  dicen de qué cuenta salieron. Los **gastos fijos** solo recuerdan; no causan nada.
- **Comisiones**: se calculan al vender (`salecommissions`, pendientes) y se pagan por fuera o con un retiro de caja
  (`commissionpayouts`).
- **Bodega** (préstamos y ventas al hermano, otro negocio): la mercancía prestada sale de las existencias; la vendida
  queda como deuda del relacionado (`relatedpayments`).
- **Ofertas y rifas**: las ofertas cambian el precio o regalan unidades (`saleitems.isgift`, con su costo); la rifa
  **no mueve dinero** (solo guarda participantes).
- **IVA**: ✅ decisión del 2026-10-26: «la empresa **no maneja IVA**». La factura dice «No responsable de IVA» (desde el
  eslogan) y «No es factura electrónica» (Fase 64). No hay retenciones ni ICA en ninguna parte.

### 1.3 Qué tan lejos está de la partida doble

NexSuite es hoy una **contabilidad de módulos (sencilla y gerencial)**: cada módulo sabe sus saldos y los informes
los juntan (P y G del balance mensual, centro de informes). Le falta:

| Falta | Consecuencia |
|---|---|
| Plan de cuentas, comprobantes y asientos | No hay libro diario, mayor ni balance de prueba. |
| **Contrapartida bancaria** en todo lo que no es efectivo | Ventas por Nequi, gastos por transferencia, compras de contado y pagos a proveedores no dicen de qué cuenta salió o entró la plata. **Es el hueco más grande.** |
| Consignaciones de datáfono y financieras | Lo que deben Addi, Sistecrédito o el banco del datáfono no se puede saldar. |
| Concepto en los ingresos y retiros manuales de caja | Solo traen un motivo de texto: no se sabe a qué cuenta van. |
| Patrimonio y saldos iniciales | La mercancía cargada sin compra (`branchstocks.unpurchased`) y los saldos iniciales de cartera no tienen contrapartida. |
| Costo por sucursal | El costo promedio es global: si una sucursal compra más caro, se revalúa la mercancía de las otras. Contablemente el total cuadra; por centro de costo, no exacto. |
| Periodos y cierres contables | Los turnos se cierran, pero no hay meses cerrados ni bloqueo de fechas. |
| Impuestos parametrizables | No hay tarifas, conceptos de retención, UVT ni ICA. |

**Conclusión:** la información operativa está casi toda (cantidades, costos, terceros, fechas, anulaciones). Lo que
falta es **a qué cuenta va cada peso** y **de dónde sale o a dónde llega lo que no es efectivo**. Por eso la Fase B
agrega un campo «cuenta de origen/destino» donde hoy no existe (compras de contado, pagos a proveedores, gastos no
en efectivo, consignaciones).

---

## 2. Operación del sistema → asiento contable

Convenciones: **D** = débito, **C** = crédito. Todas las líneas llevan **tercero** y **centro de costo (sucursal)**
cuando la cuenta lo pide. Las cuentas se nombran por su **`system_key`** (💡) y al lado el código PUC sugerido de
4 dígitos (💡, el contador lo confirma ❓). «Medio» = la cuenta configurada para el medio de pago:

| `system_key` | Cuenta sugerida (Decreto 2650) |
|---|---|
| `CASH_REGISTER` (una por caja) / `CASH_GENERAL` (administrador) | 1105 Caja |
| `BANK:<medio>` (transferencia, Nequi, Daviplata, medios creados) | 1110 Bancos o 1120 Cuentas de ahorro ❓ |
| `CARD_RECEIVABLE` (datáfono) | 1380 Deudores varios o directo a 1110 ❓ |
| `FINANCIER_RECEIVABLE:<financiera>` | 1380 Deudores varios ❓ |
| `CUSTOMERS` | 1305 Clientes |
| `RELATED_RECEIVABLE` (bodega) | 1305 o 1380 ❓ |
| `EMPLOYEE_RECEIVABLE` (faltantes cobrados) | 1365 Cuentas por cobrar a trabajadores ❓ |
| `INVENTORY` | 1435 Mercancías no fabricadas por la empresa |
| `SUPPLIERS` | 2205 Proveedores nacionales |
| `COSTS_PAYABLE` (comisiones, gastos causados) | 2335 Costos y gastos por pagar ❓ |
| `CUSTOMER_ADVANCES` (apartados) | 2805 Anticipos y avances recibidos |
| `SALES_REVENUE` | 4135 Comercio al por mayor y al por menor |
| `SALES_RETURNS` | 4175 Devoluciones en ventas (DB) |
| `SURCHARGE_REVENUE` | ❓ (ver decisión 8) |
| `OTHER_INCOME` (sobrantes) | 4295 Diversos ❓ |
| `COST_OF_SALES` | 6135 Comercio al por mayor y al por menor |
| `INVENTORY_LOSS` / `INVENTORY_GAIN` | 5195 / 5315 y 4250 / 4295 ❓ |
| `COMMISSIONS_EXPENSE` | 5105 o 5205 Gastos de personal ❓ |
| `CASH_SHORTAGE` | 5315 Gastos extraordinarios o 5195 ❓ |
| `BANK_FEES` | 5305 Financieros |
| `EXPENSE:<categoría>` | según la categoría (Arriendo → 5120, Servicios públicos → 5135…) ❓ |
| `OPENING_EQUITY` (apertura) | 3105 / 3705 o cuenta de apertura que diga el contador ❓ |
| `UNSUPPORTED_STOCK` (mercancía cargada sin compra) | puente ❓ |
| `CASH_IN_TRANSIT_UNCLASSIFIED` (ingresos/retiros sin concepto) | puente ❓ |

### 2.1 Ventas, cobros y cartera

| # | Operación (módulo) | Débito | Crédito | Notas |
|---|---|---|---|---|
| 1 | **Venta de contado** (Vender, Cobrar pedido) | `CASH_REGISTER` del turno (efectivo neto de cambio); `BANK:<medio>`; `CARD_RECEIVABLE` | `SALES_REVENUE` por `sales.total` | Centro de costo = sucursal de la venta, aunque cobre una caja compartida. |
| 1b | — costo de la venta (misma venta) | `COST_OF_SALES` por `sales.costtotal` | `INVENTORY` | Con el `unitcost` guardado en cada línea; los regalos (`isgift`) también salen al costo ❓ (decisión 10). |
| 2 | **Venta fiada** (con o sin cuota inicial) | `CUSTOMERS` (tercero = cliente) por `creditamount`; la cuota inicial a su medio | `SALES_REVENUE` | Las cuotas (`saleinstallments`) son calendario: no hacen asiento. |
| 3 | **Venta por financiera** (Addi, Sistecrédito, Alocrédito) | `FINANCIER_RECEIVABLE:<financiera>` por lo que paga la financiera (precio + recargo) | `SALES_REVENUE` por el precio; el **recargo** a ❓ (decisión 8) | Fase 54.2: el recargo = pagos − precio. |
| 4 | **Descuento** de la línea, de oferta o al cobrar (`discount`, `offerdiscount`, `chargediscount`) | — | — | 💡 La venta se registra **por el neto** (ya es `sales.total`); ❓ decisión 9 si el contador lo quiere aparte. |
| 5 | **Ajustar recargo** de una venta anterior (permiso «Ajustar recargo de ventas») | `FINANCIER_RECEIVABLE` | cuenta del recargo | Asiento de ajuste con fecha del día del ajuste si el mes ya está cerrado. |
| 6 | **Anular venta** (`sales.void`) | — | — | **Reverso** exacto de 1/1b/2/3 con referencia al asiento original. En un mes cerrado: el reverso sale con la fecha de hoy. |
| 7 | **Devolución de venta** (Fase 46) | `SALES_RETURNS` por `salereturns.total`; `INVENTORY` por `salereturns.costtotal` | El medio del reembolso (`salereturnrefunds`): `CASH_REGISTER`, `BANK:<medio>`, `FINANCIER_RECEIVABLE`; si rebaja fiado, `CUSTOMERS`; `COST_OF_SALES` por el costo | La parte proporcional del recargo vuelve por la misma financiera (Fase 54). |
| 8 | **Abono del cliente a su cuenta** (Cartera) | `CASH_REGISTER` o `BANK:<medio>` | `CUSTOMERS` (tercero = cliente) | Un solo asiento aunque se reparta en varias deudas. |
| 9 | **Anular un abono** | reverso de 8 | | |
| 10 | **Saldo inicial de cartera** (`customerbalances`) | `CUSTOMERS` | `OPENING_EQUITY` ❓ | Solo los creados **después** de la fecha de corte; los anteriores entran en la apertura (§ 7.1). |
| 11 | **Pedido a caja** creado / vencido / cancelado | — | — | Sin asiento hasta que se cobra (fila 1). |
| 12 | **Rifa** (participación) | — | — | Sin asiento. El premio, cuando se entrega, ❓ decisión 10. |
| 13 | **Acta de financiamiento**, factura de venta, comprobantes | — | — | Documentos; no hacen asiento. |

### 2.2 Apartados

| # | Operación | Débito | Crédito | Notas |
|---|---|---|---|---|
| 14 | **Abono a un apartado** | `CASH_REGISTER` o `BANK:<medio>` | `CUSTOMER_ADVANCES` (tercero = cliente) | La unidad apartada sigue en el inventario. |
| 15 | **Entregar el apartado** (se vuelve venta) | `CUSTOMER_ADVANCES` por lo abonado; el saldo por su medio | `SALES_REVENUE`; y el costo como 1b | |
| 16 | **Cancelar / vencer con devolución** | `CUSTOMER_ADVANCES` | `CASH_REGISTER` o `BANK:<medio>` | Si no se devuelve todo, lo retenido ❓ decisión 21. |

### 2.3 Compras, proveedores e inventario

| # | Operación | Débito | Crédito | Notas |
|---|---|---|---|---|
| 17 | **Confirmar compra a crédito** (parte de un proveedor) | `INVENTORY` por cada sucursal (centro de costo) | `SUPPLIERS` (tercero = proveedor) | Número de factura del proveedor (`orders.invoicenumber`) en el asiento. |
| 18 | **Confirmar compra de contado** | `INVENTORY` | **❓ cuenta de origen** (hoy no se guarda; decisión 16) | 💡 Fase B pide «¿De dónde salió la plata?» como en comisiones. |
| 19 | **Compra de lo ya cargado** (Fase 28, `documented`) | `UNSUPPORTED_STOCK` (puente) | `SUPPLIERS` o el origen | Salda la mercancía que entró sin compra. |
| 20 | **Abono a proveedor** (`supplierpayments`) | `SUPPLIERS` | `CASH_GENERAL`, `CASH_REGISTER` o `BANK:<medio>` ❓ | Hoy el medio es efectivo / transferencia / tarjeta / otro sin cuenta. |
| 21 | **Anular compra confirmada / anular abono** | reverso | | |
| 22 | **Carga inicial / aumentar existencias sin compra** (`saldo_inicial`, `unpurchased`) | `INVENTORY` al costo | `UNSUPPORTED_STOCK` (puente) ❓ | |
| 23 | **Ajuste de existencias** (daño, pérdida, corrección de conteo) | Si baja: `INVENTORY_LOSS` | `INVENTORY` | Si sube: al revés contra `INVENTORY_GAIN`. Al costo promedio del momento. |
| 24 | **Conteo físico aprobado** | igual que 23 | | Un asiento por conteo aprobado. |
| 25 | **Traslado entre sucursales** (inmediato o pedido entre sucursales) | `INVENTORY` centro de costo destino | `INVENTORY` centro de costo origen | 💡 Asiento solo de centros de costo, mismo valor; el total no cambia. ❓ decisión 17. |
| 26 | **Cambio de costo promedio** (otra sucursal compra) | — | — | El costo es global (✅). Ver riesgo R6. |

### 2.4 Caja

| # | Operación | Débito | Crédito | Notas |
|---|---|---|---|---|
| 27 | **Abrir turno con base** | — | — | 💡 La base es plata que ya está en esa caja: sin asiento. Si viene del administrador, es la fila 31 al revés. |
| 28 | **Ingreso manual de caja** | `CASH_REGISTER` | ❓ concepto (decisión 14); mientras tanto `CASH_IN_TRANSIT_UNCLASSIFIED` | |
| 29 | **Retiro manual de caja** | ❓ concepto / puente | `CASH_REGISTER` | |
| 30 | **Cerrar turno con diferencia** | Faltante: `CASH_SHORTAGE` o `EMPLOYEE_RECEIVABLE` ❓ | `CASH_REGISTER` | Sobrante: `CASH_REGISTER` contra `OTHER_INCOME` ❓. |
| 31 | **Entrega al administrador** (`handoveramount` recibido) | `CASH_GENERAL` (tercero o caja del administrador) | `CASH_REGISTER` | Traslado entre cajas; no es ingreso. |
| 32 | **Reabrir un turno contado** | reverso del asiento de diferencia (30) | | Al volver a contar se genera el nuevo. |
| 33 | **Consignación de efectivo al banco** (nueva, Fase B o C) | `BANK:<cuenta>` | `CASH_GENERAL` | No existe hoy como operación. |
| 34 | **Liquidación de datáfono o financiera** (nueva) | `BANK:<cuenta>`; comisión a `BANK_FEES` | `CARD_RECEIVABLE` / `FINANCIER_RECEIVABLE` | No existe hoy; es lo que permite saldar 1380. |

### 2.5 Gastos y comisiones

| # | Operación | Débito | Crédito | Notas |
|---|---|---|---|---|
| 35 | **Gasto** (Gastos) | `EXPENSE:<categoría>` (centro de costo = sucursal, o «Administración» si es general ❓) | `CASH_REGISTER` si es `efectivo_caja`; si no, **❓ cuenta de origen** (decisión 15) | Tercero = el de Gastos (`thirdparties`) o «A quién se le pagó». |
| 36 | **Anular gasto** | reverso | | |
| 37 | **Gasto fijo del mes** (recordatorio) | — | — | 💡 Sin asiento hasta registrarlo; ❓ causación mensual (decisión 15). |
| 38 | **Comisión causada al vender** (`salecommissions` pendiente) | `COMMISSIONS_EXPENSE` | `COSTS_PAYABLE` (tercero = vendedor) | ❓ decisión 11: causar al vender o al pagar. |
| 39 | **Comisión anulada** (venta anulada o devuelta, ajustes) | reverso o ajuste | | |
| 40 | **Pago de comisiones** (por fuera o de una caja) | `COSTS_PAYABLE` | `CASH_REGISTER` (retiro del turno) o la cuenta de origen | Anular el pago = reverso. |

### 2.6 Bodega (relacionados), garantías

| # | Operación | Débito | Crédito | Notas |
|---|---|---|---|---|
| 41 | **Préstamo al relacionado** | ❓ cuenta de orden (8115 Bienes en poder de terceros / 8905) o subcuenta de inventario | `INVENTORY` o su contrapartida de orden | Decisión 20. La mercancía sigue siendo del negocio. |
| 42 | **Devolución del préstamo** | reverso de 41 | | |
| 43 | **Venta al relacionado** (precio especial) | `RELATED_RECEIVABLE` (tercero = relacionado) o el medio si paga | `SALES_REVENUE` | Más el costo como 1b. Si venía prestado, se cierra la línea de orden. |
| 44 | **Pago del relacionado / anulación** | medio | `RELATED_RECEIVABLE` | Anular = reverso. |
| 45 | **Garantía recibida / enviada al proveedor / reparada** | — | — | Sin asiento (la unidad no cambia de dueño). |
| 46 | **Garantía: cambio por otro equipo** | ❓ (gasto de garantías o cuenta por cobrar al proveedor si él responde) | `INVENTORY` por el costo del equipo de reemplazo | Decisión 19. |
| 47 | **Garantía: devolución de dinero** | `SALES_RETURNS` (y la unidad vuelve o va al proveedor) | medio del reembolso o `CUSTOMERS` | Como la fila 7. |

### 2.7 Lo que no hace asiento (✅)

Usuarios, roles, productos, categorías, ofertas (salvo su efecto en el precio), temporadas, tienda en línea, chatbot,
pedidos entre sucursales (hasta que se trasladan), cierres de sucursal por día, respaldos y auditoría.

---

## 3. Reglas del motor contable (💡 todas, salvo lo marcado)

1. **Una sola puerta: `journal.post`.** Ningún módulo escribe en las tablas contables; todos llaman al servicio
   central con la transacción abierta de su operación. Los comprobantes manuales del contador también pasan por ahí.
2. **Misma transacción que la operación.** Si el asiento no cuadra o la cuenta no sirve, se deshace también la venta,
   la compra o el gasto. (Para el arranque, ver el «modo sombra» en § 7.2.)
3. **Partida doble exacta.** Débitos = créditos en **centavos enteros**, cada línea con un solo lado y monto > 0.
4. **Aritmética decimal exacta.** ❓ decisión 31: `decimal.js` (necesita tu permiso para agregarla) o un único
   módulo `money.js` con centavos enteros y `BigInt` para los totales (sin librería nueva). Los dos son exactos; hoy
   los servicios ya usan centavos, pero repetidos en 6+ archivos.
5. **Solo los auxiliares reciben movimientos.** `accounts.is_postable = true` y activa; las cuentas de clase, grupo,
   cuenta y subcuenta solo suman.
6. **Cuentas por `system_key`, nunca por código.** El código del motor pide `SALES_REVENUE`; la tabla de parámetros
   dice qué auxiliar es. Si el contador cambia el auxiliar, no se toca el código. Si falta el parámetro, el motor
   responde «Falta configurar la cuenta de …» y no deja pasar la operación (en modo estricto).
7. **Inmutables.** Un asiento contabilizado no se edita ni se borra: se corrige con un **reverso** (mismas líneas al
   revés, ligado al original) y, si hace falta, un asiento nuevo. Se protege en tres capas: el servicio, *triggers* de
   MySQL que rechazan `UPDATE`/`DELETE` en `journal_entries` y `journal_lines`, y la auditoría.
8. **Periodos cerrados bloqueados.** Mensuales. No se contabiliza con fecha de un mes cerrado; el reverso de algo de
   un mes cerrado sale con la fecha de hoy. Reabrir un mes pide permiso propio, motivo y queda en la auditoría.
9. **Numeración consecutiva sin huecos** por tipo de comprobante (y año ❓ decisión 26), con `SELECT … FOR UPDATE`
   sobre la fila de `voucher_sequences`, tomada **al final** de la transacción para que el bloqueo dure poco y en un
   orden fijo para no crear interbloqueos.
10. **Idempotencia.** Cada asiento automático lleva `source_type` + `source_id` + `event` (por ejemplo
    `sale/1234/create`, `sale/1234/void`) con índice único: repetir la llamada devuelve el asiento que ya existe.
11. **Fecha y hora de Colombia** (`America/Bogota`): la fecha contable es la del día de la operación.
12. **Tercero y centro de costo obligatorios** cuando la cuenta lo exige (`requires_third_party`,
    `requires_cost_center`).
13. **Permisos por código en el servidor** (💡): `accounting.read`, `accounting.post` (comprobantes manuales),
    `accounting.reverse`, `accounting.configure` (plan de cuentas y parámetros), `accounting.close`,
    `accounting.reopen`, `accounting.reconcile`, `accounting.export`. Developer y Administrador por defecto; ❓ plantilla
    de rol «Contador».
14. **Nada dice «factura electrónica».** El sistema sigue diciendo «Factura de venta» y «No es factura electrónica»
    (Fase 64). Para el futuro queda solo un **puerto** neutro, `taxDocuments` (interfaz `emit`, `status`, `void`)
    con una implementación vacía que no hace nada; ninguna pantalla, botón ni documento lo menciona.

### 3.1 Contrato de `journal.post` (💡)

```js
// services/accounting/journal.service.js
await journal.post({
  transaction,                 // obligatoria: la de la operación
  source: { type: 'sale', id: sale.id, event: 'create' },   // idempotencia
  voucherType: 'FV',           // tipo de comprobante (tabla voucher_types)
  date: saleDayInColombia,     // fecha contable
  idbranch: sale.idbranch,     // centro de costo por defecto
  description: `Venta ${sale.number}`,
  lines: [
    { key: 'CASH_REGISTER', scope: { idregister }, debit: '150000.00' },
    { key: 'SALES_REVENUE', credit: '150000.00', idthirdparty },
    { key: 'COST_OF_SALES', debit: sale.costtotal },
    { key: 'INVENTORY',     credit: sale.costtotal },
  ],
  actor,                       // { userId, ip } como en audit.record
});
// journal.reverse({ transaction, source: { type: 'sale', id, event: 'void' }, of: { type: 'sale', id, event: 'create' }, date, actor })
```

Pasos internos: valida el periodo (bloqueo compartido de la fila del mes) → resuelve cada `key` a su auxiliar →
valida auxiliar, activo, tercero y centro de costo → suma en centavos y exige cuadre → busca la idempotencia →
toma el consecutivo → inserta encabezado y líneas → `audit.record()`.

Cada módulo tendrá su «traductor» pequeño (`accounting/postings/sale.js`, `purchase.js`…) que arma las líneas a
partir de la operación; así la tabla de la § 2 queda en un solo sitio y con pruebas por fila.

---

## 4. Modelo de datos propuesto (💡)

> **Así quedó construido (Fase A, 2026-12-08):** las tablas llevan el prefijo `acc_` y columnas sin guion bajo, como el
> resto del proyecto: `acc_accounts`, `acc_cost_centers`, `acc_third_parties`, `acc_third_party_links`,
> `acc_voucher_types`, `acc_sequences`, `acc_periods`, `acc_entries`, `acc_lines`, `acc_period_balances`,
> `acc_parameters`, `acc_policies`, `acc_settings`, `acc_tax_rates`, `acc_withholdings`, `acc_uvt` y `acc_failures`
> (migración `20261243000000-accounting-core.js`). Fechas `createdat/updatedat`. El diagrama de abajo es el diseño;
> los nombres reales son esos.

Convenciones del proyecto: tablas en minúsculas, llaves `id` enteras, `createdAt/updatedAt`, montos `DECIMAL(18,2)`
(más que el `14,2` de los módulos, para acumulados). Todo con migraciones que **solo agregan** (✅ regla de trabajo).

```mermaid
erDiagram
    accounts ||--o{ accounts : "padre"
    accounts ||--o{ journal_lines : "recibe"
    accounts ||--o{ accounting_parameters : "se usa en"
    journal_entries ||--|{ journal_lines : "tiene"
    journal_entries ||--o| journal_entries : "reversa a"
    voucher_types ||--o{ journal_entries : "clasifica"
    voucher_types ||--o{ voucher_sequences : "numera"
    period_closes ||--o{ journal_entries : "contiene"
    third_parties ||--o{ journal_lines : "tercero"
    third_parties ||--o{ third_party_links : "se liga a"
    cost_centers ||--o{ journal_lines : "centro de costo"
    branches ||--o| cost_centers : "es"
    tax_rates ||--o{ journal_lines : "base gravable"
    withholding_concepts ||--o{ journal_lines : "retención"
    uvt_values ||--o{ withholding_concepts : "tope en UVT"
    bank_accounts ||--o{ bank_statements : "extractos"
    bank_statements ||--|{ bank_statement_lines : "renglones"
    bank_statement_lines ||--o{ bank_reconciliation_matches : "cruza"
    journal_lines ||--o{ bank_reconciliation_matches : "cruza"
    accounts ||--o| bank_accounts : "auxiliar del banco"
    journal_entries ||--o{ accounting_audit : "historial"
    account_period_balances }o--|| accounts : "saldo cerrado"

    accounts {
        int id PK
        string code UK "1105, 110505, 11050501"
        string name
        int idparent FK
        tinyint level "1 clase .. 5 auxiliar"
        enum nature "debito|credito"
        bool is_postable "solo auxiliares"
        bool requires_third_party
        bool requires_cost_center
        bool isactive
        string niif_group "mapeo a estados NIIF"
    }
    accounting_parameters {
        int id PK
        string system_key "SALES_REVENUE, BANK:nequi"
        string scope_type "global|branch|register|paymentmethod|expensecategory"
        int scope_id
        int idaccount FK
        date validfrom
    }
    voucher_types {
        int id PK
        string code UK "FV, RC, CE, CC, NC, AJ, CM, AP"
        string name
        bool automatic
    }
    voucher_sequences {
        int id PK
        int idvouchertype FK
        int year
        int idbranch "nulo si es global"
        int next
    }
    journal_entries {
        bigint id PK
        int idvouchertype FK
        int number
        date entrydate
        int idperiod FK
        string description
        string source_type
        int source_id
        string source_event
        bigint idreversed FK "si es reverso"
        enum status "contabilizado|reversado"
        decimal totaldebit
        decimal totalcredit
        int idbranch
        int iduser
        string idempotencykey UK "source_type/id/event"
    }
    journal_lines {
        bigint id PK
        bigint identry FK
        int line
        int idaccount FK
        int idthirdparty FK
        int idcostcenter FK
        decimal debit
        decimal credit
        string detail
        decimal taxbase "base de impuesto o retencion"
        int idtaxrate FK
        int idwithholding FK
        string doc_ref "factura del proveedor, venta"
    }
    third_parties {
        int id PK
        enum typeorganization "natural|juridica"
        string typeidentification
        string document
        tinyint digitoverification
        string name
        string address
        string city
        string email
        string phone
        bool isactive
    }
    third_party_links {
        int id PK
        int idthirdparty FK
        enum source "customer|supplier|thirdparty|relatedparty|user|paymentmethod"
        int source_id
    }
    cost_centers {
        int id PK
        string code UK
        string name
        int idbranch FK "nulo = administracion"
        bool isactive
    }
    period_closes {
        int id PK
        int year
        tinyint month
        enum status "abierto|cerrado"
        datetime closedat
        int closedby
        datetime reopenedat
        int reopenedby
        string reopenreason
    }
    account_period_balances {
        int idaccount FK
        int idperiod FK
        int idthirdparty
        int idcostcenter
        decimal debit
        decimal credit
        decimal closing
    }
    tax_rates {
        int id PK
        string code "IVA, ICA"
        string name
        decimal percent "lo carga el contador"
        int idaccount FK
        date validfrom
        date validto
        bool isactive
    }
    withholding_concepts {
        int id PK
        string code
        string name
        decimal percent "lo carga el contador"
        decimal minuvt "tope en UVT"
        int idaccount FK
        date validfrom
        date validto
    }
    uvt_values {
        int year PK
        decimal value "lo carga el contador"
    }
    bank_accounts {
        int id PK
        int idaccount FK
        string bank
        string number_masked
        enum kind "ahorros|corriente|billetera"
    }
    bank_statements {
        int id PK
        int idbankaccount FK
        date fromdate
        date todate
        decimal openingbalance
        decimal closingbalance
        enum status "abierto|conciliado"
    }
    bank_statement_lines {
        int id PK
        int idstatement FK
        date date
        string description
        decimal amount
        string reference
    }
    bank_reconciliation_matches {
        int id PK
        int idstatementline FK
        bigint idjournalline FK
        decimal amount
        int iduser
    }
    accounting_audit {
        bigint id PK
        string action "post, reverse, close, reopen, parameter"
        string entity
        int entityid
        json details
        int iduser
    }
```

### 4.1 Cómo se adapta a lo que ya existe

| Tabla nueva | Relación con lo existente |
|---|---|
| `cost_centers` | Una por sucursal (`branches`) más «Administración» para lo general (gastos sin sucursal). Se crean solas al crear una sucursal. |
| `third_parties` + `third_party_links` | **No reemplaza** `customers`, `suppliers`, `thirdparties`, `relatedparties` ni `users`: los **liga** por tipo + número de identificación. Un mismo NIT que es proveedor y tercero de gastos queda como **un** tercero contable. Clientes sin documento → tercero genérico «Consumidor final» ❓ decisión 28. |
| `accounting_parameters` | Liga `system_key` a auxiliares, con alcance: por caja (`cashregisters`), por medio de pago (`paymentmethods`), por categoría de gasto (`expensecategories`), por sucursal o global. |
| `bank_accounts` | Una por cada cuenta real (banco, Nequi, Daviplata). Los medios de pago apuntan a ellas. |
| `accounting_audit` | 💡 Se usa la `auditlogs` que ya existe (área «contabilidad»); esta tabla solo si el contador pide un libro separado. |
| `account_period_balances` | Saldos **solo de meses cerrados** (foto al cerrar). El mes abierto se calcula sumando líneas (ver R4). |
| Tablas de los módulos | Se agregan columnas solo donde falta la contrapartida: `orders.idpaymentaccount`, `supplierpayments.idpaymentaccount`, `expenses.idpaymentaccount`, `cashmovements.idconcept`. Todas opcionales, para no romper lo viejo. |

Tipos de comprobante sugeridos (💡, el contador los ajusta ❓): **FV** factura de venta, **NC** devolución en venta,
**RC** recibo de caja (abonos y apartados), **CE** comprobante de egreso (gastos, pagos a proveedores, comisiones),
**CC** compra, **AJ** ajuste de inventario, **TR** traslados y movimientos de caja, **CM** comprobante manual del
contador, **AP** apertura, **CI** cierre.

---

## 5. Conciliaciones módulo ↔ contabilidad (💡)

Un informe «Conciliación» (Fase B) compara, a una fecha y por sucursal o tercero, el saldo contable con el del módulo.
Cualquier diferencia sale en rojo con el detalle de qué operación no tiene asiento o qué asiento no tiene operación.

| Conciliación | Saldo contable | Saldo del módulo |
|---|---|---|
| **Cartera** | `CUSTOMERS` por tercero | lo que debe cada cliente (`sales.creditamount − creditpaid − creditrefunded` + saldos iniciales − aplicados) |
| **Proveedores** | `SUPPLIERS` por tercero | `orders.total − paidamount` de las partes confirmadas a crédito |
| **Inventario** | `INVENTORY` total y por centro de costo | Σ `branchstocks.quantity × products.cost_price` (más lo prestado en bodega si queda en inventario) |
| **Caja** | `CASH_REGISTER` por caja | esperado del turno abierto o lo que se quedó en la caja al cerrar (`keptamount`) |
| **Anticipos (apartados)** | `CUSTOMER_ADVANCES` por tercero | `layaways.paid − refunded` de los vigentes |
| **Comisiones** | `COSTS_PAYABLE` por vendedor | `salecommissions` pendientes |
| **Financieras y datáfono** | `FINANCIER_RECEIVABLE` / `CARD_RECEIVABLE` | ventas por ese medio menos las liquidaciones registradas (fila 34) |
| **Bancos** | `BANK:<cuenta>` | extracto cargado (conciliación bancaria, Fase C) |

---

## 6. Riesgos y cómo se mitigan

| # | Riesgo | Mitigación |
|---|---|---|
| R1 | **Una falla contable frena las ventas.** Con el asiento en la misma transacción, un parámetro sin configurar o un error de cuadre tumba la venta en el mostrador. | **Modo por negocio** en `accounting_settings`: `apagado` → `sombra` → `estricto`. En **sombra** el asiento se intenta dentro de un `SAVEPOINT` de la misma transacción; si falla, se deshace solo el asiento, se guarda el error en `journal_failures` y la venta sigue. Se pasa a **estricto** cuando lleve ❓ N días sin fallas y la conciliación dé cero. Antes de estricto, una pantalla «Revisar configuración» dice qué `system_key` falta. |
| R2 | **Históricos**: las tiendas tienen meses de datos sin asientos; el costo promedio de cada fecha no se guardó (solo el de cada venta). | **Fecha de corte** con **asiento de apertura** (§ 7.1) armado desde los saldos de los módulos a esa fecha + saldos de bancos que den Carlos y Armando; no se regeneran asientos viejos. Opcional: un informe «reconstrucción histórica» solo de consulta, sin contabilizar. |
| R3 | **Concurrencia en el consecutivo**: todas las ventas de las 4 sucursales piden la misma fila. | Bloqueo de la fila **al final** de la transacción (dura milisegundos); orden fijo de bloqueos (operación → unidades → consecutivo) para no crear interbloqueos; prueba de estrés en la línea de `deadlocks.test.js`. Si hiciera falta, consecutivo por sucursal (decisión 26). |
| R4 | **Rendimiento**: `journal_lines` crecerá unas 4–8 líneas por venta. | Índices `(idaccount, entrydate)`, `(idthirdparty, idaccount)`, `(idcostcenter, entrydate)`, `(source_type, source_id)`. **No** se lleva un saldo que se actualice en cada venta (sería una fila caliente bloqueada por todas las cajas); el mes abierto se suma y los cerrados se leen de `account_period_balances`. Prueba de rendimiento como `test:perf` con un año simulado. |
| R5 | **Redondeo y flotantes**. | Un único `money.js` (o `decimal.js`, decisión 31); el motor rechaza montos con más de 2 decimales; pruebas de cuadre con miles de ventas mixtas. |
| R6 | **Costo promedio global vs centro de costo**: al comprar más caro en una sucursal, la mercancía de las otras cambia de valor en el módulo pero no en la contabilidad de su centro. | El total del inventario cuadra; por centro de costo la conciliación se muestra **informativa**. Si el contador exige inventario por centro exacto: asiento de revaluación al confirmar cada compra o pasar a costo por sucursal (decisión 17; esto último es un cambio grande que no recomiendo ahora). |
| R7 | **Operaciones sin contrapartida** (compras de contado, pagos a proveedores, gastos no en efectivo, movimientos manuales de caja). | Nuevo campo «¿De dónde salió la plata?» / «Concepto» en esas pantallas. Mientras no se elija, va a una **cuenta puente** que el contador ve en una lista para reclasificar con un comprobante manual. |
| R8 | **Anulaciones y reaperturas de meses cerrados** (anular hoy una venta de octubre). | El reverso sale con la fecha de hoy y referencia al original (no se toca el mes cerrado). Reabrir el mes pide `accounting.reopen`, motivo y queda en la auditoría. |
| R9 | **Alguien edita la base a mano** (soporte, scripts). | *Triggers* que rechazan `UPDATE/DELETE` en las tablas contables; las migraciones de corrección se hacen con asientos, no con SQL. |
| R10 | **Dos bases distintas** (Carlos y Armando) con planes de cuentas distintos. | El catálogo y los parámetros son datos de cada base; la semilla es la misma y cada contador la ajusta. |
| R11 | **Pruebas**: más de 100 archivos de prueba crean ventas, compras y gastos. | En pruebas el modo por defecto es `apagado` salvo en los archivos nuevos de contabilidad; luego una corrida completa en `estricto` para cazar operaciones sin asiento. |

---

## 7. Arranque

### 7.1 Asiento de apertura (💡)

A la **fecha de corte** (❓ decisión 3), un asistente arma el comprobante **AP** con:

| Saldo | De dónde sale |
|---|---|
| Inventario por sucursal | existencias × costo promedio a esa fecha |
| Cartera por cliente | lo que debe cada cliente |
| Proveedores por tercero | partes a crédito pendientes |
| Anticipos de apartados | apartados vigentes |
| Comisiones por pagar | comisiones pendientes |
| Caja por caja | lo que había en cada caja |
| Bancos, Nequi, Daviplata, financieras por cobrar | **los dicta Carlos / Armando con su extracto** (el sistema no los sabe) |
| Activos fijos, obligaciones, capital | los dicta el contador |
| Diferencia | a `OPENING_EQUITY` ❓ |

El asistente muestra el borrador; el contador lo revisa y lo contabiliza. Desde ese día cada operación genera su
asiento.

### 7.2 Modo sombra → estricto

Ver R1. En sombra, un informe diario «Operaciones sin asiento» y la conciliación (§ 5) muestran lo que falta.

---

## 8. ❓ Decisiones pendientes (con mi recomendación)

**Para el contador (normas, cuentas y tributos):**

1. **Persona y régimen de cada negocio** (Carlos — Recarga Móvil; Armando — Mundo Celumovil): ¿persona natural o
   jurídica?, ¿«no responsable de IVA» confirmado?, ¿obligado a llevar contabilidad? *Recomendación:* confirmarlo por
   escrito antes de la Fase B; el motor sirve para cualquiera.
2. **Marco normativo NIIF** (grupo 2 o grupo 3 / microempresas). *Recomendación:* que el contador lo diga; el plan de
   cuentas lleva un campo `niif_group` para armar los estados sin cambiar código.
3. **Fecha de corte para empezar.** *Recomendación:* el **primer día de un mes**, el siguiente a terminar la Fase B
   en modo sombra (por ejemplo 1 de febrero de 2027), nunca a mitad de mes.
4. **Contrapartida del asiento de apertura** (`OPENING_EQUITY`). *Recomendación:* la que indique el contador; el
   sistema no la elige.
5. **Plan de cuentas inicial.** *Recomendación:* cargar clases, grupos y cuentas del Decreto 2650 y **solo los
   auxiliares de la tabla de la § 2**, que el contador aprueba o cambia en una lista antes de sembrarlos.
6. **Cuentas bancarias reales**: ¿Nequi y Daviplata son del negocio o personales?, ¿qué bancos hay? *Recomendación:*
   una `bank_account` por cuenta real y cada medio de pago apuntando a la suya; si es personal, el contador dice cómo
   tratarla.
7. **Datáfono**: ¿la plata llega al día siguiente al banco con comisión descontada? *Recomendación:* cuenta por cobrar
   al datáfono y liquidación (fila 34) con la comisión a gasto financiero.
8. **Recargo de las financieras.** El negocio decidió que **no es utilidad** (✅ Fase 54), pero la plata sí entra.
   *Recomendación:* ingreso en una subcuenta propia («Recargo financieras») y, cuando la financiera descuente su
   comisión, gasto financiero; los informes gerenciales lo siguen mostrando aparte. El contador decide la cuenta.
9. **Descuentos y ofertas**: ¿neto en la venta o aparte? *Recomendación:* **neto** (como ya guarda `sales.total`),
   con el detalle del descuento en el comprobante.
10. **Regalos de ofertas y premios de rifas**: ¿costo de ventas o gasto de publicidad? *Recomendación:* regalo al
    **costo de ventas** de la misma venta (ya está en `costtotal`); premio de rifa como gasto cuando se entregue,
    con una salida de inventario con motivo «premio».
11. **Comisiones**: ¿los vendedores son empleados (nómina) o contratistas?, ¿causar al vender o al pagar?
    *Recomendación:* causar **al vender** (gasto del mismo mes de la venta) contra «costos y gastos por pagar».
12. **Faltantes y sobrantes de caja**: ¿se le cobran al cajero? *Recomendación:* faltante a cuenta por cobrar del
    trabajador solo si el negocio lo cobra; si no, gasto. Sobrante a ingresos diversos.
13. **Cajas**: ¿un auxiliar por caja registradora o por sucursal?, ¿«caja general» del administrador para lo que se
    entrega? *Recomendación:* auxiliar por caja registradora (así cuadra turno por turno) y una caja general.
14. **Ingresos y retiros manuales de caja**: *Recomendación:* lista corta de **conceptos** (préstamo del dueño,
    retiro del dueño, cambio de sencillo, otro) con su cuenta; «otro» va a puente.
15. **Gastos**: cuenta por cada categoría (Arriendo, Servicios públicos, Nómina, Transporte, Publicidad, Mantenimiento,
    Impuestos, Papelería, Otros); centro «Administración» para los generales; ¿causar los gastos fijos cada mes?
    *Recomendación:* no causar los fijos por ahora; sí pedir «¿de qué cuenta salió?» en los no-efectivo.
16. **Compras de contado y pagos a proveedores**: ¿de qué cuenta sale la plata? *Recomendación:* pedirlo en la
    pantalla (lista de cajas y cuentas), igual que en comisiones.
17. **Inventario por sucursal**: ¿el contador necesita el inventario exacto por centro de costo? *Recomendación:* no
    por ahora (ver R6); total exacto y por centro informativo.
18. **Ajustes y conteos**: cuentas de pérdida, daño y sobrante de inventario.
19. **Garantías con cambio de equipo**: ¿gasto de garantías o cobro al proveedor? *Recomendación:* gasto si el
    negocio asume; cuenta por cobrar al proveedor cuando el caso esté «en proveedor» y él responda.
20. **Bodega (préstamos al otro negocio)**: ¿cuentas de orden o subcuenta de inventario «en poder de terceros»?
    *Recomendación:* subcuenta de inventario, para que el inventario contable siga cuadrando con el físico + prestado.
21. **Apartados cancelados**: ¿se retiene algo? *Recomendación:* hoy el sistema devuelve lo que el usuario escribe;
    si queda algo sin devolver, a ingresos diversos.
22. **Devoluciones fuera de plazo** (`late`): mismo asiento que las normales. *Recomendación:* sí, igual.
23. **IVA**: confirmar que sigue **apagado**. *Recomendación:* tablas y campos listos (`tax_rates` vacía) y el
    interruptor en la configuración; no se activa sin el contador.
24. **Retenciones**: ¿el negocio es agente retenedor o autorretenedor? *Recomendación:* `withholding_concepts` y
    `uvt_values` **vacías**; el contador carga conceptos, tarifas, topes y la UVT de cada año.
25. **ICA**: municipios de las sucursales y tarifa. *Recomendación:* lo carga el contador en `tax_rates`; sin dato,
    no se calcula.
26. **Numeración**: ¿consecutivo por tipo y año, global o por sucursal? *Recomendación:* **por tipo y año, global**
    (un solo libro); por sucursal solo si el contador lo pide.
27. **Periodos**: ¿mensuales?, ¿quién cierra y reabre? *Recomendación:* mensuales; cierra el contador o el
    Administrador; reabrir solo Developer y Administrador con motivo.
28. **Consumidor final**: ¿qué identificación usar para el tercero genérico? *Recomendación:* la que diga el contador.
29. **Libros oficiales**: ¿se imprimen o se exportan para registrar? *Recomendación:* exportar Libro diario, Mayor y
    balances en PDF y Excel con numeración de páginas.

**Para Yeison / Carlos / Armando (negocio y proyecto):**

30. **¿Lo usan los dos negocios?** *Recomendación:* el mismo código en las dos bases, con el modo `apagado` hasta que
    cada contador lo configure.
31. **`decimal.js`**: ¿la agrego? *Recomendación:* **sí**, solo en el servidor y solo dentro de `money.js`; si no
    quieres librerías nuevas, `money.js` con centavos enteros y `BigInt` también es exacto.
32. **Rol «Contador»**: ¿plantilla editable con solo los permisos de contabilidad e informes? *Recomendación:* sí,
    sin vender ni tocar caja.
33. **¿El contador entra al sistema?** *Recomendación:* con su usuario y el rol anterior; sin acceso a la base.
34. **Nómina**: fuera de este módulo; los pagos de nómina siguen como gastos de categoría «Nómina». *Recomendación:*
    dejarlo así y revisarlo cuando haya contador.
35. **Días en modo sombra antes de estricto.** *Recomendación:* un mes completo con cero diferencias.
36. **Nuevas operaciones**: consignaciones de efectivo y liquidaciones de datáfono/financieras (filas 33 y 34).
    *Recomendación:* entran en la Fase B, porque sin ellas las cuentas por cobrar a financieras nunca se saldan.

---

## 9. Plan de las Fases A y B

Como siempre: **servidor primero, luego pantallas**; migraciones probadas en `db_nextsuite_test` (arriba y abajo)
y **te pido permiso antes de aplicarlas en desarrollo**; cada parte con su fila en `PROGRESS.md` y su sección en
`VERIFICACION.md` antes de «## 15. Producción».

### Fase A (66) — Núcleo contable (sin tocar los módulos)

> **Estado (2026-12-08):** ✅ construida y probada en `db_nextsuite_test` (13 pruebas en `accountingCore.test.js`),
> con su pantalla `/contabilidad`. Migrada en desarrollo el 2026-12-08 con permiso de Yeison. Siguiente: Fase B.

| Tarea | Contenido |
|---|---|
| **A.1 Migración del núcleo** | `accounts`, `voucher_types`, `voucher_sequences`, `journal_entries`, `journal_lines`, `period_closes`, `account_period_balances`, `cost_centers`, `third_parties`, `third_party_links`, `accounting_parameters`, `accounting_settings` (modo), `tax_rates`, `withholding_concepts`, `uvt_values`, `journal_failures`; *triggers* de inmutabilidad; índices; permisos nuevos. Solo agrega. |
| **A.2 Semilla** | Clases, grupos y cuentas del Decreto 2650 + los auxiliares que apruebe el contador (decisión 5); tipos de comprobante; centros de costo de las sucursales + Administración; `system_keys` sin cuenta asignada (se asignan en A.7). |
| **A.3 `money.js`** | Centavos exactos (o `decimal.js`, decisión 31) y pruebas; los servicios viejos **no** se cambian en esta fase. |
| **A.4 `journal.post` y `journal.reverse`** | Las 14 reglas de la § 3: cuadre, auxiliares, periodo, consecutivo con bloqueo, idempotencia, tercero y centro obligatorios, auditoría; modos apagado / sombra / estricto. |
| **A.5 Terceros contables** | Ligar clientes, proveedores, terceros de gastos, relacionados y vendedores por tipo + número; el genérico «Consumidor final». |
| **A.6 Comprobantes manuales** | Crear (CM), ver, reversar; con adjuntar referencia del documento. |
| **A.7 Parámetros** | Pantalla para asignar cada `system_key` (y por caja, medio de pago y categoría de gasto) a su auxiliar; «Revisar configuración» que dice qué falta. |
| **A.8 Periodos** | Cerrar mes (foto de saldos), reabrir con motivo. |
| **A.9 Informes base** | Libro diario, Libro mayor y balances, Auxiliar por cuenta y por tercero, Balance de prueba; pantalla, PDF y Excel con el formato del centro de informes. |
| **A.10 Pantallas** | Menú **Contabilidad**: Plan de cuentas, Terceros, Centros de costo, Parámetros, Comprobantes, Periodos, Informes. |
| **A.11 Pruebas** | Cuadre, auxiliares, periodos cerrados, inmutabilidad (*triggers*), idempotencia, consecutivo concurrente sin huecos ni interbloqueos, permisos. |

### Fase B (67) — Asientos automáticos de todos los módulos

> **Estado (2026-12-08):** ✅ construida **sin migración** y ajustada a «el sistema es el contador»: B.2 a B.6 (asientos
> de todos los módulos en `BackEnd/src/services/accounting/postings/`), B.8 (apertura automática por diferencias entre
> los módulos y la contabilidad, `opening.service.js`, con reloj del servidor), B.9 (conciliación y operaciones sin
> asiento), B.10 (estados financieros) y B.11 (encender con un botón: modo sombra; `POST /accounting/start`), más el
> resumen del administrador (`dashboard.service.js`). Lo que no se sabe de dónde salió va al puente hasta la **B.1**
> (migración, con permiso). Falta también la **B.7** (consignaciones y liquidaciones). Desarrollo sigue Apagado.

| Tarea | Contenido |
|---|---|
| **B.1 Contrapartidas que faltan** ✅ (2026-12-08, en pruebas; desarrollo espera permiso: `paidfrom` = «caja_general» o un medio de tipo transferencia; `cashmovements.concept`; auxiliares 23550001 y 31300001) | Migración: `orders.idpaymentaccount`, `supplierpayments.idpaymentaccount`, `expenses.idpaymentaccount`, `cashmovements.idconcept` (opcionales); conceptos de caja; pantallas «¿De dónde salió la plata?» en compras de contado, abonos a proveedores y gastos no en efectivo. |
| **B.2 Ventas** | Filas 1 a 7: contado, fiado, financieras, recargo y su ajuste, anulación, devolución. Más pedidos a caja cobrados. |
| **B.3 Cartera y apartados** | Filas 8 a 10 y 14 a 16. |
| **B.4 Compras e inventario** | Filas 17 a 26: compras, abonos, anulaciones, carga inicial, ajustes, conteos, traslados. |
| **B.5 Caja** | Filas 27 a 32: movimientos, diferencias, entregas, reaperturas. |
| **B.6 Gastos, comisiones, bodega y garantías** | Filas 35 a 47. |
| **B.7 Nuevas operaciones** ❌ descartada el 2026-12-08 (contabilidad liviana: datáfono y financieras van directo a `BANK_DEFAULT` por medio; sin liquidaciones ni comisión) | Consignación de efectivo y liquidación de datáfono/financieras (filas 33 y 34, decisión 36). |
| **B.8 Apertura** | Asistente del asiento de apertura a la fecha de corte (§ 7.1). |
| **B.9 Conciliaciones** | Informe de la § 5 y «Operaciones sin asiento». |
| **B.10 Estados financieros básicos** | Estado de situación financiera y estado de resultados por periodo y centro de costo. |
| **B.11 Modo sombra → estricto** | Activar sombra en desarrollo, correr toda la suite (107 archivos) en estricto para cazar operaciones sin asiento, y pasar a estricto cuando se cumpla la decisión 35. |

### Después (Fase C en adelante, solo para que se vea el camino)

Conciliación bancaria con extractos (tablas ya en el diagrama), IVA y retenciones activos cuando el contador los
configure, cierre anual (CI) y traslado de utilidades, flujo de efectivo y cambios en el patrimonio, deterioro de
cartera, información exógena, y el puerto `taxDocuments` con un proveedor real si algún día se pide.

---

## 10. Lo que necesito para seguir

1. Que apruebes (o cambies) este plan.
2. Las respuestas de **30 a 36** (tuyas) — sobre todo la **31 (`decimal.js`)**.
3. Que el contador de cada negocio vea la tabla de la § 2 y responda **1 a 29**. La **Fase A** se puede empezar
   **sin** esas respuestas (solo necesita la 5 para la semilla de auxiliares; mientras tanto siembro solo hasta
   4 dígitos). La **Fase B** sí las necesita.
