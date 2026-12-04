# Plan: cargar en mi sucursal un producto que ya existe en otra (Fase 63)

Pedido del 2026-12-04: quien solo tiene acceso a una tienda recibe equipos nuevos (por ejemplo un iPhone 17 Pro Max)
que **ya están creados** en el catálogo porque otra sucursal los tiene. No los encuentra (en Inventario → Productos
solo ve los de su tienda) y si los crea de nuevo el sistema dice «Ya existe un registro con esos datos» (mismo SKU o
código de barras). Hoy la única salida es darle acceso a todas las sucursales, y no se quiere.

**No es un traslado:** no se le pide nada a la otra tienda ni se mueve nada de allá. Es inventario nuevo que llegó.

## Decisiones (2026-12-04)

- Si el producto **no existe en ninguna tienda**, se crea desde cero, como hoy.
- Si **ya existe**, no se crea otro: se usa el mismo producto (mismo SKU y nombre), se **asigna a la sucursal del
  usuario** y se le carga la cantidad que llegó (con IMEI si es celular, costo y mínimo).
- Lo hace quien tenga el **permiso nuevo «Cargar productos de otras sucursales»**. Lo reciben solos los roles del
  sistema (Developer y Administrador); a los demás se lo das tú en Roles.

## Cómo se ve

1. **Nuevo producto** (Inventario → Productos y el «Crear producto» de Compras): mientras escribe el nombre, el SKU o
   el código de barras, el sistema busca en **todo el catálogo**. Si lo encuentra en otra tienda sale una tarjeta:
   «Este producto ya está creado: iPhone 17 Pro Max 256 GB · SKU PRD-000412. No hace falta crearlo otra vez:
   asígnalo a Rovira Centro y carga lo que te llegó.» con el botón **«Cargar en mi sucursal»**.
2. Si igual lo guarda y el servidor responde que ya existe, sale **la misma tarjeta** en vez del error.
3. **«Cargar en mi sucursal»** abre el formulario de siempre de «Asignar a sucursales», pero **solo con su tienda**:
   cantidad o IMEI, costo y mínimo. Al guardar, el producto queda en su lista como cualquier otro.
4. En **Compras** el buscador ya muestra todo el catálogo; se agrega la etiqueta **«Aún no está en tu sucursal»**
   para que sepa que es el mismo producto y no lo cree otra vez.

## Ajuste del mismo día

- También **por el nombre** mientras escribe (por palabras, en cualquier orden), en todo el sistema **así esté agotado**,
  con el estado de cada uno: «Ya está en tu sucursal», «En otra sucursal» o «Sin sucursal todavía».
- Vale para **todo lo que carga inventario**: Nuevo producto, «Buscar en todo el sistema», Compras y el Excel de importar
  (que también pide el permiso nuevo).

## Lo que NO ve de las otras tiendas

Ni cantidades, ni IMEI, ni ventas, ni movimientos, ni en qué tienda está. Solo nombre, SKU, código, categoría y si
maneja IMEI, para no duplicarlo. El **precio de venta** es del producto (lo comparten todas): lo ve, y cambiarlo sigue
pidiendo «Editar productos».

## Cambios

- **Migración** (pide tu autorización para la base de desarrollo): agrega el permiso «Cargar productos de otras
  sucursales» (`products.assign-own`) y se lo da a Developer y Administrador. No cambia otros datos.
- Servidor:
  - `GET /products/existing?search=&sku=&barcode=`: busca en todo el catálogo (hasta 5) y dice por cada uno si ya
    está en la sucursal activa. Solo los datos de arriba. Con «Crear productos» o el permiso nuevo.
  - La carga inicial (`POST /products/:id/initial-stock`): si el producto está en otras tiendas y en ninguna del
    usuario, además de lo de hoy exige el permiso nuevo (un producto recién creado, sin tienda, sigue igual).
    Solo a sucursales suyas (como hoy).
  - Al crear, si el SKU o el código ya existen, el error trae cuál producto es (para la tarjeta).
- Pantalla: la tarjeta en «Nuevo producto», «Cargar en mi sucursal» con el formulario de asignar solo con su
  tienda, y la etiqueta en Compras.
- Pruebas: buscar sin ver existencias de otras tiendas, cargar con el permiso, sin permiso 403, otra sucursal 403,
  producto nuevo sin tienda sigue igual, el error de duplicado trae el producto.
