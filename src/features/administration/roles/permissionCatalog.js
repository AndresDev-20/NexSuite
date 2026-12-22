/**
 * Textos de los permisos del sistema (lo que lee el administrador).
 * Cada "code" debe coincidir con el campo code que inserta el seeder del backend
 * (api/seeders/...-seed-system-permissions.js) y con el que exige checkPermission en las rutas.
 */
export const PERMISSION_CATALOG = [
  {
    key: "categories",
    title: "Inventarios · Categorías",
    permissions: [
      { code: "categories.read", label: "Ver categorías", description: "Consultar las categorías de productos." },
      { code: "categories.create", label: "Crear categorías", description: "Registrar categorías nuevas." },
      { code: "categories.update", label: "Editar categorías", description: "Cambiar el nombre de una categoría." },
      { code: "categories.delete", label: "Eliminar categorías", description: "Quitar categorías que ya no se usan." },
    ],
  },
  {
    key: "sales",
    title: "Ventas · Punto de venta",
    permissions: [
      { code: "sales.create", label: "Vender", description: "Registrar ventas en su turno de caja (Ventas → Vender)." },
      { code: "sales.read", label: "Ver sus ventas", description: "Consultar las ventas que hizo." },
      { code: "sales.read-all", label: "Ver ventas de todos", description: "Consultar las ventas de todos los vendedores de sus sucursales." },
      {
        code: "sales.periods",
        label: "Ver ventas de otros días",
        description: "Filtros Ayer, 7 días, 30 días, 12 meses, Día y Mes en el Inicio, y fechas en Ventas → Reportes. Sin este permiso solo ve las ventas de hoy.",
      },
      { code: "sales.discount", label: "Dar descuentos", description: "Bajar el precio en una venta (por producto o a toda la venta)." },
      { code: "sales.gift", label: "Dar obsequios", description: "Al vender, dar un producto de obsequio en $0 (el vidrio, la silicona…). La factura lo muestra con su precio normal y «OBSEQUIO». Lo traen caja y el administrador." },
      {
        code: "sales.credit-override",
        label: "Fiar sin cupo",
        description: "Fiarle a un cliente que no tiene cupo o por encima de su cupo, sin máximo (el cliente debe tener documento y teléfono). Queda en la auditoría quién lo autorizó.",
      },
      {
        code: "sales.void",
        adminOnly: true, // solo roles del sistema (Fase 91): a los demás no se les muestra ni se les puede dar
        label: "Anular ventas",
        description: "Anular con motivo una venta mal registrada mientras su turno de caja siga abierto: todo vuelve al inventario, la caja y la cartera. Solo lo tiene el Administrador.",
      },
      {
        code: "sales.return",
        label: "Hacer devoluciones",
        description: "Devolver una venta, toda o en parte: el producto vuelve al inventario, primero se rebaja lo que debe y el dinero sale por los mismos medios (el efectivo de una caja abierta de la sucursal).",
      },
      {
        code: "sales.return-late",
        label: "Devolver fuera de plazo",
        description: "Hacer devoluciones de ventas que ya pasaron el plazo de Configuración del negocio (quedan marcadas «fuera de plazo»).",
      },
      {
        code: "sales.change-seller",
        label: "Cambiar el vendedor de una venta",
        description: "Corregir el vendedor de una venta registrada a nombre de otro, con el motivo. La comisión pasa al vendedor correcto y queda en la auditoría. Pensado solo para administradores.",
      },
      {
        code: "sales.surcharge",
        label: "Ajustar recargo de ventas",
        description: "Ponerle o cambiarle el recargo de la financiera (Addi, Sistecrédito…) a una venta ya hecha. No toca la caja ni la ganancia; queda en la auditoría.",
      },
    ],
  },
  {
    key: "commissions",
    title: "Ventas · Comisiones",
    permissions: [
      { code: "commissions.read", label: "Ver mis comisiones", description: "Consultar e imprimir las comisiones propias (Ventas → Comisiones)." },
      { code: "commissions.read-all", label: "Ver comisiones de todos", description: "Consultar e imprimir las comisiones de todos los vendedores de sus sucursales." },
      { code: "commissions.configure", label: "Configurar comisiones", description: "Crear, cambiar y desactivar las reglas de comisión. Cambiar una regla no cambia lo ya calculado." },
      { code: "commissions.pay", label: "Pagar comisiones", description: "Marcar como pagadas las comisiones pendientes de un vendedor e imprimir el comprobante. No saca dinero de la caja." },
    ],
  },
  {
    key: "customers",
    title: "Ventas · Clientes",
    permissions: [
      { code: "customers.read", label: "Ver clientes", description: "Consultar los clientes, sus datos y su cupo." },
      { code: "customers.create", label: "Crear clientes", description: "Registrar clientes nuevos (sin cupo de crédito)." },
      { code: "customers.update", label: "Editar clientes", description: "Modificar los datos de un cliente y activarlo o desactivarlo." },
      { code: "customers.delete", label: "Eliminar clientes", description: "Quitar clientes que nunca se usaron." },
      {
        code: "customers.credit",
        label: "Asignar cupo de crédito",
        description: "Decidir a quién se le fía, cuánto (cupo) y a cuántos días (plazo).",
      },
    ],
  },
  {
    key: "products",
    title: "Inventarios · Productos",
    permissions: [
      { code: "products.read", label: "Ver productos", description: "Consultar el catálogo de productos." },
      { code: "products.create", label: "Crear productos", description: "Registrar productos nuevos." },
      { code: "products.update", label: "Editar productos", description: "Modificar precios, categoría y datos (el costo exige Ver precio de costo)." },
      { code: "products.delete", label: "Eliminar productos", description: "Quitar productos del catálogo." },
      {
        code: "products.assign-own",
        label: "Cargar productos de otras sucursales",
        description: "Si un producto que llegó ya está creado porque otra tienda lo tiene, encontrarlo y cargarlo en su sucursal con la cantidad que llegó (no ve ni mueve nada de las otras tiendas).",
      },
      {
        code: "costs.read",
        label: "Ver precio de costo",
        description: "Ver y cambiar el precio de costo de los productos y el inventario a costo. Sin él, el sistema no muestra costos fuera de compras. La ganancia va aparte, con «Ver ganancias».",
      },
    ],
  },
  {
    key: "stock-counts",
    title: "Inventarios · Toma física",
    permissions: [
      { code: "stock-counts.read", label: "Ver conteos", description: "Consultar los conteos de inventario de sus sucursales." },
      { code: "stock-counts.create", label: "Contar", description: "Crear un conteo, anotar lo contado y enviarlo a revisión." },
      { code: "stock-counts.approve", label: "Aprobar conteos", description: "Revisar diferencias y aprobar (corrige existencias), devolver o anular." },
    ],
  },
  {
    key: "transfers",
    title: "Inventarios · Traslados",
    permissions: [
      { code: "transfers.read", label: "Ver traslados", description: "Consultar los traslados que salen o llegan a sus sucursales." },
      { code: "transfers.create", label: "Registrar traslados", description: "Pasar mercancía de una de sus sucursales a otra." },
    ],
  },
  {
    key: "branch-requests",
    title: "Inventarios · Pedidos entre sucursales",
    permissions: [
      { code: "branch-requests.read", label: "Ver pedidos entre sucursales", description: "Consultar los pedidos que hacen y reciben sus sucursales." },
      { code: "branch-requests.create", label: "Pedir a otra sucursal", description: "Ver cuántas hay en cada sucursal, pedirle a otra, cancelar el pedido y confirmar «Recibido» cuando llega." },
      { code: "branch-requests.dispatch", label: "Atender pedidos de otras sucursales", description: "Enviar lo pedido (elige los IMEI; puede ser parcial), rechazarlo con motivo o devolver un envío que no llegó." },
    ],
  },
  {
    key: "branch-stock",
    title: "Inventarios · Existencias por sucursal",
    permissions: [
      { code: "branch-stock.read", label: "Ver existencias", description: "Consultar las existencias de cada sucursal." },
      { code: "branch-stock.create", label: "Registrar existencias", description: "Dar de alta un producto en una sucursal." },
      { code: "branch-stock.update", label: "Editar mínimo", description: "Fijar las existencias mínimas que activan el aviso de reposición." },
      { code: "branch-stock.adjust", label: "Ajustar existencias", description: "Sumar o restar existencias con un motivo (queda en los movimientos)." },
      { code: "branch-stock.delete", label: "Eliminar existencias", description: "Quitar un producto de una sucursal." },
      { code: "stock-alerts.read", label: "Recibir alertas de existencias", description: "Le avisa y le suena cuando se vende un celular o un producto se está agotando, en TODAS las sucursales (sin precios). Para quien surte desde la bodega." },
    ],
  },
  {
    key: "product-units",
    title: "Inventarios · Unidades con serial",
    permissions: [
      { code: "product-units.read", label: "Ver unidades", description: "Consultar IMEI/seriales, su proveedor y su garantía." },
      { code: "product-units.create", label: "Registrar unidades", description: "Registrar los IMEI o seriales de los equipos que llegan." },
      { code: "product-units.update", label: "Editar unidades", description: "Corregir datos o cambiar el estado (garantía, baja…)." },
      { code: "product-units.delete", label: "Eliminar unidades", description: "Quitar una unidad registrada por error." },
    ],
  },
  {
    key: "suppliers",
    title: "Compras · Proveedores",
    permissions: [
      { code: "suppliers.read", label: "Ver proveedores", description: "Abrir Compras → Proveedores y ver sus datos: NIT, teléfonos, correos, dirección y su resumen de compras." },
      { code: "suppliers.pick", label: "Elegir proveedor (solo el nombre)", description: "Elegir el proveedor por su nombre al crear un producto, cargar IMEI o filtrar, sin ver sus datos de contacto." },
      { code: "suppliers.create", label: "Crear proveedores", description: "Registrar proveedores nuevos." },
      { code: "suppliers.update", label: "Editar proveedores", description: "Modificar los datos de un proveedor." },
      { code: "suppliers.delete", label: "Eliminar proveedores", description: "Quitar proveedores del sistema." },
    ],
  },
  {
    key: "orders",
    title: "Compras",
    permissions: [
      { code: "orders.read", label: "Ver compras", description: "Consultar las compras y su reparto por sucursal." },
      { code: "orders.create", label: "Crear compras", description: "Registrar compras en borrador." },
      { code: "orders.update", label: "Editar compras", description: "Corregir una compra mientras está en borrador." },
      { code: "orders.confirm", label: "Confirmar compras", description: "Hacer entrar la mercancía al inventario de cada sucursal." },
      { code: "orders.cancel", label: "Anular compras", description: "Anular con motivo una compra en borrador." },
    ],
  },
  {
    key: "cash",
    title: "Caja",
    permissions: [
      { code: "cash-registers.read", label: "Ver cajas", description: "Consultar las cajas de sus sucursales." },
      { code: "cash-registers.manage", label: "Configurar cajas", description: "Crear, renombrar, desactivar o eliminar cajas; su horario, su base del día y los días sin abrir." },
      { code: "cash-sessions.read", label: "Ver turnos", description: "Consultar los turnos de caja y su efectivo esperado." },
      { code: "cash-sessions.operate", label: "Atender caja", description: "Ver la caja de hoy de su sucursal y contarla al cierre; abrir a mano las cajas que no abren solas y mover el efectivo de su propio turno." },
      {
        code: "cash-sessions.close-any",
        label: "Cerrar turnos de otros",
        description: "Contar o dejar de vender en cualquier caja de sus sucursales, abrir a mano una caja que abre sola y registrar ingresos y retiros de la caja.",
      },
      {
        code: "cash-sessions.resume",
        label: "Volver a vender un turno por contar",
        description: "Poner a vender otra vez una caja de hoy que quedó por contar (por la hora de cierre o porque dejó de vender). Es el mismo turno y luego se cierra a mano.",
      },
      {
        code: "cash-sessions.receive",
        label: "Recibir el dinero de las cajas",
        description: "Confirmar cuánto le entregaron al contar una caja (lo que sobra después de dejar la base del día siguiente).",
      },
      {
        code: "cash-sessions.reopen",
        label: "Reabrir turnos contados",
        description: "Devolver a «por contar» un turno ya contado (con el motivo) para contarlo otra vez, antes de recibir su entrega.",
      },
      {
        code: "payments.read",
        label: "Ver pagos por medio",
        description: "Consultar los pagos por tarjeta, Nequi, Daviplata, transferencia, Sistecrédito, Addi y Alocrédito, que no entran a la caja.",
      },
    ],
  },
  {
    key: "expenses",
    title: "Gastos",
    permissions: [
      { code: "expenses.read", label: "Ver gastos", description: "Consultar los gastos de sus sucursales (y los generales del negocio con acceso a todas)." },
      { code: "expenses.create", label: "Registrar gastos", description: "Registrar arriendo, servicios, nómina, domicilios…; en efectivo, de una caja abierta o de fuera de caja." },
      { code: "expenses.cancel", label: "Anular gastos", description: "Anular un gasto con motivo; si salió de una caja cuyo turno no se ha contado, el dinero vuelve a ella." },
      { code: "expenses.configure", label: "Configurar gastos", description: "Agregar, renombrar, activar o desactivar las categorías de gastos (y los gastos fijos)." },
    ],
  },
  {
    key: "warranties",
    title: "Ventas · Garantías",
    permissions: [
      {
        code: "warranties.manage",
        label: "Gestionar garantías",
        description: "Recibir productos por garantía (buscando la venta por IMEI o número), seguir el caso con el proveedor y entregarlo con su comprobante.",
      },
      {
        code: "warranties.approve",
        label: "Aprobar cambios y devoluciones",
        description: "Con la garantía vigente, cambiar el producto por otro de la sucursal o devolver lo que pagó (primero se rebaja lo que debe y el resto sale en efectivo de una caja abierta).",
      },
    ],
  },
  {
    key: "reports",
    title: "Ventas · Reportes",
    permissions: [
      {
        code: "profits.read",
        label: "Ver ganancias",
        description: "Ver la ganancia en todo el sistema: bruta, neta, después de gastos, margen, % de utilidad y costo de lo vendido (Inicio, reportes, cuadres, ventas, informes y balance). Sin él no aparece en ninguna parte.",
      },
      {
        code: "reports.balance",
        label: "Descargar balance mensual",
        description: "Descargar en PDF o Excel el balance del mes de todo el negocio: ventas, ganancia, compras, inventario, cartera, cuentas por pagar y caja. Necesita también «Ver ganancias».",
      },
    ],
  },
  {
    key: "receivables",
    title: "Ventas · Cartera",
    permissions: [
      { code: "receivables.read", label: "Consultar cartera", description: "Ver quién debe, cuánto, lo vencido y el estado de cuenta de cada cliente." },
      {
        code: "receivables.pay",
        label: "Registrar abonos de clientes",
        description: "Recibir abonos de lo que deben los clientes (en efectivo entra a su turno de caja). Incluye ver la cartera.",
      },
      {
        code: "receivables.manage",
        label: "Anular abonos y cargar saldos iniciales",
        description: "Anular con motivo un abono de cliente y cargar o anular deudas de antes del sistema.",
      },
    ],
  },
  {
    key: "offers",
    title: "Ventas · Ofertas",
    permissions: [
      { code: "offers.read", label: "Consultar ofertas", description: "Ver las ofertas (regalos, precios especiales, 2x1 y combos), su vigencia y cuánto se han usado." },
      { code: "offers.manage", label: "Crear y editar ofertas", description: "Crear, editar, pausar y eliminar ofertas. Al vender se aplican solas para todos." },
    ],
  },
  {
    key: "layaways",
    title: "Ventas · Apartados",
    permissions: [
      { code: "layaways.read", label: "Consultar apartados", description: "Ver los apartados de sus sucursales: productos, abonos, saldo y fecha límite." },
      {
        code: "layaways.create",
        label: "Crear apartados y recibir abonos",
        description: "Apartar productos para un cliente desde Vender, recibir sus abonos (en efectivo entran a la caja), ampliar la fecha y entregarlos (entregar exige además «Vender»).",
      },
      {
        code: "layaways.cancel",
        label: "Cancelar apartados y devolver abonos",
        description: "Cancelar un apartado devolviéndole al cliente lo abonado y registrar la devolución de los vencidos.",
      },
    ],
  },
  {
    key: "warehouse",
    title: "Inventarios · Bodega",
    // Fase 47: solo se muestra con la bodega activa (Datos del negocio → «Usar la bodega»)
    feature: "warehouse",
    permissions: [
      { code: "warehouse.read", label: "Consultar bodega", description: "Ver lo prestado y vendido a relacionados (colegas o clientes especiales), quién debe y los préstamos vencidos." },
      {
        code: "warehouse.manage",
        label: "Prestar a relacionados y recibir devoluciones",
        description: "Prestar productos de la sucursal a un relacionado, recibir lo que devuelve, ampliar el plazo y crear o editar relacionados.",
      },
      {
        code: "warehouse.sell",
        label: "Vender a relacionados y recibir abonos",
        description: "Vender a precio especial (precio de venta menos un descuento) desde un préstamo o desde la sucursal y recibir sus pagos y abonos.",
      },
      {
        code: "warehouse.void",
        label: "Anular ventas y abonos de relacionados",
        description: "Anular con motivo una venta sin abonos (los productos vuelven a la sucursal) o un abono (si entró a caja, sale de una caja abierta).",
      },
    ],
  },
  {
    key: "payables",
    title: "Compras · Cuentas por pagar",
    permissions: [
      { code: "payables.read", label: "Ver cuentas por pagar", description: "Consultar saldos, vencimientos y abonos de las compras a crédito." },
      { code: "payables.pay", label: "Registrar abonos", description: "Registrar pagos a proveedores de compras a crédito." },
      { code: "payables.cancel", label: "Anular abonos", description: "Anular con motivo un abono registrado por error." },
    ],
  },
  {
    key: "users",
    title: "Administrativo · Usuarios",
    permissions: [
      { code: "users.read", label: "Ver usuarios", description: "Consultar la lista de usuarios." },
      { code: "users.create", label: "Crear usuarios", description: "Registrar usuarios y asignarles un rol." },
      { code: "users.update", label: "Editar usuarios", description: "Modificar datos, rol y contraseña." },
      { code: "users.delete", label: "Eliminar usuarios", description: "Quitar usuarios del sistema." },
    ],
  },
  {
    key: "branch-users",
    title: "Administrativo · Sucursales de cada usuario",
    permissions: [
      { code: "branch-users.read", label: "Ver asignaciones", description: "Consultar en qué sucursales trabaja cada usuario." },
      { code: "branch-users.create", label: "Asignar sucursales", description: "Vincular usuarios a sucursales." },
      { code: "branch-users.delete", label: "Retirar sucursales", description: "Desvincular usuarios de sucursales." },
    ],
  },
  {
    key: "roles",
    title: "Administrativo · Roles",
    permissions: [
      { code: "roles.read", label: "Ver roles", description: "Consultar los roles del sistema." },
      { code: "roles.create", label: "Crear roles", description: "Crear tipos de usuario nuevos." },
      { code: "roles.update", label: "Editar roles", description: "Cambiar nombre y descripción de un rol." },
      { code: "roles.delete", label: "Eliminar roles", description: "Quitar roles que ya no se usan." },
    ],
  },
  {
    key: "role-permissions",
    title: "Administrativo · Permisos de los roles",
    permissions: [
      { code: "role-permissions.read", label: "Ver permisos de un rol", description: "Consultar qué puede hacer cada rol." },
      { code: "role-permissions.create", label: "Asignar permisos", description: "Darle permisos a un rol." },
      { code: "role-permissions.delete", label: "Retirar permisos", description: "Quitarle permisos a un rol." },
    ],
  },
  {
    key: "permissions",
    title: "Administrativo · Catálogo de permisos",
    permissions: [
      { code: "permissions.read", label: "Ver catálogo de permisos", description: "Consultar los permisos que existen para asignarlos a los roles." },
    ],
  },
  {
    key: "audit",
    title: "Administrativo · Auditoría",
    permissions: [
      { code: "audit.read", label: "Ver auditoría", description: "Consultar quién hizo qué y cuándo en el sistema." },
    ],
  },
  {
    key: "sale-orders",
    title: "Ventas · Pedidos a caja",
    permissions: [
      {
        code: "sale-orders.create",
        label: "Enviar pedidos a caja",
        description: "Armar el pedido en la tablet (productos, cantidades e IMEI) y enviarlo a las cajas de su sucursal; las unidades quedan apartadas 20 minutos. La venta queda a su nombre. Necesita también consultar productos, existencias y unidades con serial; para cobrarlo, la caja necesita «Vender».",
      },
    ],
  },
  {
    key: "chats",
    title: "Ventas · Chats de WhatsApp",
    permissions: [
      { code: "chats.read", label: "Ver chats", description: "Ver las conversaciones de WhatsApp de sus sucursales y lo que respondió el asistente; recibe el aviso de las que esperan vendedor." },
      { code: "chats.reply", label: "Atender chats", description: "Tomar una conversación, responderle al cliente por el WhatsApp del negocio, cerrarla o devolvérsela al asistente." },
      { code: "chats.settings", label: "Configurar el chat", description: "Encender o apagar el asistente, el horario de atención, el mensaje de fuera de servicio, el saludo y qué puede hacer el asistente." },
    ],
  },
  {
    key: "report-center",
    title: "Informes · Centro de informes",
    permissions: [
      { code: "reports.sales", label: "Informe de ventas", description: "Cuánto se vendió: por periodo, sucursal, vendedor y medio de pago." },
      { code: "reports.profit", label: "Informe de ganancias", description: "Utilidad bruta, neta y margen. Necesita también «Ver ganancias»." },
      { code: "reports.products", label: "Informe de productos", description: "Qué se vende y qué no: los más y menos vendidos y la mercancía quieta." },
      { code: "reports.inventory", label: "Informe de inventario", description: "Existencias, bajo mínimo y rotación de sus sucursales." },
      { code: "reports.purchases", label: "Informe de compras", description: "Compras por proveedor, producto y sucursal." },
      { code: "reports.receivables", label: "Informe de cartera", description: "Lo que deben los clientes: por cliente, antigüedad y cuotas vencidas." },
      { code: "reports.payables", label: "Informe de cuentas por pagar", description: "Lo que se debe a proveedores, vencido y por vencer." },
      { code: "reports.cash", label: "Informe de caja", description: "Turnos, faltantes, sobrantes y medios de pago." },
      { code: "reports.expenses", label: "Informe de gastos", description: "Gastos por categoría, sucursal y mes." },
      { code: "reports.comparison", label: "Informe comparativo", description: "Este periodo contra el mismo tramo del anterior y el año a la fecha." },
      { code: "reports.export", label: "Descargar informes", description: "Descargar los informes del centro en Excel y PDF." },
    ],
  },
  {
    key: "settings",
    title: "Administrativo · Configuración del negocio",
    permissions: [
      {
        code: "settings.manage",
        label: "Configurar el negocio",
        description: "Cambiar el nombre, NIT, teléfono, correo, dirección y pie de los comprobantes (Configuración → Datos del negocio).",
      },
      {
        code: "payment-methods.manage",
        label: "Configurar medios de pago",
        description: "Crear medios de pago como «Bancolombia», cambiarles el nombre y ocultar los que no se usan, también los del sistema (Configuración → Medios de pago).",
      },
    ],
  },
  {
    key: "branches",
    title: "Administrativo · Sucursales",
    permissions: [
      { code: "branches.read", label: "Ver sucursales", description: "Consultar los locales de la empresa." },
      { code: "branches.create", label: "Crear sucursales", description: "Registrar locales nuevos." },
      { code: "branches.update", label: "Editar sucursales", description: "Modificar los datos de un local." },
      { code: "branches.delete", label: "Eliminar sucursales", description: "Quitar locales del sistema." },
      {
        code: "branches.all-access",
        label: "Acceso a todas las sucursales",
        description: "Ver y operar en todas las sucursales sin tenerlas asignadas.",
      },
    ],
  },
  {
    // Fase 68: Inventarios Claro (docs/PLAN-INVENTARIOS-CLARO.md)
    key: "claro",
    feature: "claro",
    title: "Claro · Inventarios Claro",
    permissions: [
      { code: "claro.read", label: "Consultar Claro", description: "Ver productos, inventario, ventas, pedidos y Caja Claro. Lo que paga Claro, las comisiones y la ganancia no: eso va con informes, liquidar o configurar." },
      { code: "claro.products-manage", label: "Configurar productos y comisiones Claro", description: "Crear y editar productos Claro, tablas de comisión, incentivos de marca, comisiones de líneas y ajustes." },
      { code: "claro.stock-manage", label: "Mover inventario Claro", description: "Recibir equipos y SIM del distribuidor, trasladarlos, devolverlos y darlos de baja." },
      { code: "claro.sell", label: "Vender productos Claro", description: "Agregar equipos, SIM y líneas Claro a una venta del punto de venta." },
      { code: "claro.sales-read-all", label: "Ver ventas Claro de todos", description: "Consultar las ventas Claro de todos los vendedores de sus sucursales." },
      { code: "claro.settle", label: "Liquidar y conciliar Claro", description: "Cerrar el mes de Claro y comparar lo esperado con lo que pagó el distribuidor." },
      { code: "claro.reports", label: "Ver informes y ganancia Claro", description: "Ver los informes de Claro: utilidad, pérdidas, metas y conciliación." },
      { code: "claro.expenses", label: "Gastos Claro", description: "Registrar y anular los gastos de Claro (GC-): salen de la Caja Claro o por fuera y restan en la ganancia Claro." },
    ],
  },
];
