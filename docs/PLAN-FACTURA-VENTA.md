# Plan: factura de venta como la de papel (Fase 64)

Pedido del 2026-12-04, con la foto de la factura física de Tienda Móvil: mejorar la factura de venta (tirilla 80 mm y
hoja carta) para que se parezca a la de papel, con mejor diseño.

## Decisiones (2026-12-04)

- Se titula **«FACTURA DE VENTA N° …»**; al pie se deja la línea pequeña «No es factura electrónica».
- El **texto legal es fijo**, como el del papel: «Esta factura se asimila en todos sus efectos a una letra de cambio
  según el artículo 774 del Código de Comercio» y la nota de garantía (no cubre teléfonos apagados ni equipos sin
  registrar; sin esta factura no se responde por garantía).
- **«Afiliado a: ADDI · SISTECRÉDITO · CLARO»** se marca solo: ADDI o SISTECRÉDITO si se pagó con esa financiera, CLARO
  si el acta de financiamiento es de línea Claro.
- «No responsable de IVA · Distribuidor autorizado Claro» sale del **eslogan** de Configuración → Negocio (sin cambios
  en la base).

## Orden de la factura

1. Logo, negocio (eslogan, NIT, teléfono, dirección) y la sucursal.
2. Recuadro **FACTURA DE VENTA N°** con **DÍA · MES · AÑO** (y la hora).
3. **Cliente primero**: nombre, C.C., celular, correo, IMEI (1) e IMEI (2) del equipo, ICCID y No. Cel. (estos dos en
   blanco para llenar a mano).
4. Tabla **CANT. · DESCRIPCIÓN · VLR. UNIT. · VLR. TOTAL** con IMEI y garantía de cada equipo.
5. Descuentos, **TOTAL**, efectivo y cambio, pagos y fiado.
6. **Afiliado a** con los cuadritos, **Correo** y **Clave** (la clave en blanco, se llena a mano).
7. Texto legal.
8. **Al final el vendedor**: firmas de **Vendedor** (con su nombre y la caja) y **Comprador** (con su nombre y documento).
9. Pie del negocio, número para garantías y «No es factura electrónica».

Sin migración: solo cambia el PDF (servidor). El correo con la factura dice «Factura de venta».

## Cambios pedidos el mismo día

- La **tirilla se deja como estaba** antes de la Fase 64; el rediseño queda solo en la hoja carta.
- En el cliente **no van las casillas IMEI (1) / IMEI (2)**: el IMEI ya sale en la descripción del producto.
- «Afiliado a» son **todas las financieras del negocio** (medios de pago financiados activos) más CLARO, y se marca sola
  la que se usó; va en su propia fila a todo el ancho, debajo del TOTAL, para que no se monte sobre él.
