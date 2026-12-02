# Plan: acta de financiamiento al vender con una financiera (Fase 61)

Pedido del 2026-12-02: al vender con una financiera (Sistecrédito, Addi, Alocrédito) se llena a mano el «Acta de
financiamiento» (modelo: `acta sistecredito.pdf`). Que el sistema la saque **ya llena** con los datos de la venta,
para imprimirla y firmarla. **Opcional**: se imprime solo si se quiere.

## Decisiones (2026-12-02)

- **Un solo formato** para todas las financieras; el título lleva el nombre del medio usado («ACTA DE FINANCIAMIENTO
  SISTECREDITO», «…ADDI», «…ALOCREDITO»).
- Lo que el sistema no sabe se escribe en una **ventanita antes de imprimir** (todo opcional; lo vacío sale en
  blanco para llenarlo a mano).
- Lo escrito **se guarda con la venta**: al reimprimir sale igual.
- El botón **«Acta de financiamiento»** sale **junto a imprimir la factura** al terminar de cobrar (Vender y Cobrar
  pedido) y en el **detalle de la venta**. Solo en ventas pagadas (todo o en parte) con una financiera.

## Qué lleva el acta (carta, como el modelo)

| En el acta | De dónde sale |
| --- | --- |
| Fecha · N° factura · logo | La venta (fecha y número) y el logo de la empresa |
| Nombre del cliente · C.C. | El cliente de la venta (si es consumidor final, en blanco) |
| Tipo de producto (Celulares / Accesorios / Electrodomésticos / Otro) | La categoría de los productos (marcado con X) |
| Marca – color | El nombre de los productos vendidos |
| IMEI | Los IMEI de la venta (IMEI 1 y 2) |
| ICC · Categoría Claro / Libre · Otro (cuál) | **Ventanita** |
| Valor del producto + 10 % | Lo que paga el cliente con el recargo de la financiera |
| Valor del crédito utilizado | Lo pagado con la financiera (con su recargo) |
| Inicial (X y valor) | Lo pagado con los otros medios (efectivo, transferencia…) |
| Valor financiado · Número de cuotas · Valor de las cuotas | **Ventanita** |
| Firma cliente: nombre, C.C., cel., correo, dirección | El cliente de la venta |
| Firma vendedor | Línea con el nombre del vendedor debajo |

## Cambios

- **Migración** (pide tu autorización para la base de desarrollo): `sales.financingact` (JSON con lo de la
  ventanita). Solo agrega una columna; las ventas de antes quedan vacías.
- Servidor: `PUT /sales/:id/financing-act` (guarda lo de la ventanita, queda en la auditoría) y
  `GET /sales/:id/financing-act` (el PDF). Mismos permisos y sucursales que imprimir la factura; solo si la venta
  tiene un pago con financiera (si no, 409).
- Pantalla: el botón y la ventanita (con lo del sistema a la vista y las casillas opcionales), en Vender, Cobrar
  pedido y el detalle de la venta.
- Pruebas: datos y valores del acta, sin financiera 409, otra sucursal 403, lo guardado se reimprime igual.
