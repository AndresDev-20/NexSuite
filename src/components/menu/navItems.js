import REPORT_PERMISSIONS from "../../features/reports/center/reportPermissions";

/*
 * Opciones de navegación. Una opción sin "permission" es visible para todos; con una lista, basta uno.
 * end: la opción se marca solo en su dirección exacta, no en las que empiezan igual.
 * newTab: se abre en otra pestaña y el sistema queda abierto en esta.
 */
const NAV_ITEMS = [
  { label: "Inicio", to: "/welcome", icon: "home" },
  // Administrativo justo después de Inicio: usuarios, roles y sucursales se configuran primero
  {
    label: "Administrativo",
    icon: "shield",
    children: [
      {
        label: "Usuarios",
        to: "/administrativo/usuarios",
        permission: "users.read",
      },
      { label: "Roles", to: "/administrativo/roles", permission: "roles.read" },
      {
        label: "Sucursales",
        to: "/administrativo/sucursales",
        permission: "branches.read",
      },
      {
        label: "Auditoría",
        to: "/administrativo/auditoria",
        permission: "audit.read",
      },
    ],
  },
  // Primero Compras: el proveedor y la compra van antes que los productos y su inventario
  {
    label: "Compras",
    icon: "bag",
    children: [
      {
        label: "Proveedores",
        to: "/compras/proveedores",
        permission: "suppliers.read",
      },
      {
        label: "Compras",
        to: "/compras/registro",
        permission: "orders.read",
      },
      {
        label: "Cuentas por pagar",
        to: "/compras/cuentas-por-pagar",
        permission: "payables.read",
      },
    ],
  },
  {
    label: "Inventarios",
    icon: "box",
    children: [
      {
        label: "Categorías",
        to: "/inventario/categorias",
        permission: "categories.read",
      },
      {
        label: "Productos",
        to: "/inventario/productos",
        permission: "products.read",
      },
      // Debajo de Productos: lo que se consulta, ajusta y corrige de lo que ya entró
      {
        label: "Existencias",
        to: "/inventario/existencias",
        permission: "branch-stock.read",
      },
      {
        label: "Unidades con serial",
        to: "/inventario/seriales",
        permission: "product-units.read",
      },
      // Fase 80: celulares vendidos, agotados y por agotarse en todas las sucursales
      {
        label: "Alertas",
        to: "/inventario/alertas",
        permission: "stock-alerts.read",
      },
      {
        label: "Movimientos",
        to: "/inventario/movimientos",
        permission: "branch-stock.read",
      },
      {
        label: "Traslados",
        to: "/inventario/traslados",
        permission: "transfers.read",
      },
      // Fase 52: pedirle a otra sucursal lo que no hay
      {
        label: "Pedidos entre sucursales",
        to: "/inventario/pedidos",
        permission: ["branch-requests.read", "branch-requests.create", "branch-requests.dispatch"],
      },
      {
        label: "Toma física",
        to: "/inventario/toma-fisica",
        permission: "stock-counts.read",
      },
      // Fase 47: solo si la bodega está activa (Datos del negocio → «Usar la bodega»)
      {
        label: "Bodega",
        to: "/inventario/bodega",
        permission: "warehouse.read",
        feature: "warehouse",
      },
    ],
  },
  {
    label: "Ventas",
    icon: "cart",
    children: [
      { label: "Vender", to: "/ventas/vender", permission: "sales.create" },
      // Fase 18: el vendedor arma el pedido en la tablet; la caja lo cobra
      { label: "Pedido a caja", to: "/ventas/pedido", permission: "sale-orders.create" },
      { label: "Pedidos por cobrar", to: "/ventas/pedidos", permission: "sales.create" },
      { label: "Ventas", to: "/ventas/historial", permission: ["sales.read", "sales.read-all"] },
      // Fase 46: lo devuelto (se devuelve desde el detalle de la venta)
      { label: "Devoluciones", to: "/ventas/devoluciones", permission: ["sales.return", "sales.read-all"] },
      { label: "Clientes", to: "/ventas/clientes", permission: "customers.read" },
      { label: "Cartera", to: "/ventas/cartera", permission: ["receivables.read", "receivables.pay"] },
      { label: "Apartados", to: "/ventas/apartados", permission: "layaways.read" },
      { label: "Ofertas", to: "/ventas/ofertas", permission: "offers.read" },
      // Fase 85: Addi, Sistecrédito… con sus reglas y lo que tienen por consignar
      { label: "Financieras", to: "/ventas/financieras", permission: "payment-methods.manage" },
      // Fase 56: comisiones por vendedor
      { label: "Comisiones", to: "/ventas/comisiones", permission: ["commissions.read", "commissions.read-all", "commissions.configure"] },
      { label: "Reportes", to: "/ventas/reportes", permission: ["sales.read", "sales.read-all"] },
      { label: "Garantías", to: "/ventas/garantias", permission: "warranties.manage" },
      // Fase 16: WhatsApp del negocio (asistente y vendedores)
      { label: "Chats", to: "/ventas/chats", permission: "chats.read" },
    ],
  },
  {
    label: "Caja",
    icon: "wallet",
    children: [
      { label: "Mi caja de hoy", to: "/caja/mi-caja", permission: "cash-sessions.operate" },
      { label: "Turnos", to: "/caja/turnos", permission: "cash-sessions.read" },
      { label: "Pagos por medio", to: "/caja/pagos", permission: "payments.read" },
      { label: "Cajas", to: "/caja/cajas", permission: "cash-registers.read" },
    ],
  },
  {
    label: "Gastos",
    icon: "bag",
    children: [{ label: "Gastos", to: "/gastos/registro", permission: "expenses.read" }],
  },
  {
    label: "Informes",
    icon: "text",
    children: [
      // Fase 23: el centro con todos los informes y, a la mano, los que antes tenían su pantalla
      { label: "Centro de informes", to: "/informes", end: true, permission: REPORT_PERMISSIONS },
      { label: "Inventario", to: "/informes/inventory", permission: "reports.inventory" },
      { label: "Compras", to: "/informes/purchases", permission: "reports.purchases" },
      { label: "Caja", to: "/informes/cash", permission: "reports.cash" },
      { label: "Gastos", to: "/informes/expenses", permission: "reports.expenses" },
      { label: "Comparativo", to: "/informes/comparison?periodo=12-meses&agrupar=month", permission: "reports.comparison" },
    ],
  },
  {
    // Fase 66: Contabilidad PUC (Decreto 2650): una página con pestañas; todo pide «Consultar la contabilidad»
    label: "Contabilidad",
    icon: "ticket",
    children: [
      { label: "Resumen", to: "/contabilidad/resumen", permission: "accounting.read" },
      { label: "Informes", to: "/contabilidad/libros", permission: "accounting.read" },
      { label: "Comprobantes", to: "/contabilidad/comprobantes", permission: "accounting.read" },
      // Fase 67: lo técnico (plan de cuentas, terceros, reglas…) queda en «Avanzado» dentro de la página
      { label: "Ajustes avanzados", to: "/contabilidad/avanzado", permission: "accounting.configure" },
    ],
  },
  {
    // Fase 68: Inventarios Claro (equipos y SIM de Claro), aparte del inventario normal
    label: "Claro",
    icon: "phone",
    // Solo con el módulo prendido (Configuración → Datos del negocio)
    feature: "claro",
    children: [
      // En tres grupos, como el menú de la página de Claro (un título solo sale si queda alguna opción debajo)
      { heading: "Día a día" },
      { label: "Caja Claro", to: "/claro/caja", permission: "claro.read" },
      { label: "Ventas Claro", to: "/claro/ventas", permission: "claro.read" },
      { label: "Inventario Claro", to: "/claro/inventario", permission: "claro.read" },
      { label: "Entradas", to: "/claro/entradas", permission: "claro.read" },
      { label: "Traslados", to: "/claro/traslados", permission: "claro.read" },
      { label: "Pedidos entre sucursales", to: "/claro/pedidos", permission: "claro.read" },
      { label: "Devoluciones y bajas", to: "/claro/devoluciones", permission: "claro.read" },
      { heading: "Resultados" },
      { label: "Resumen y ganancia", to: "/claro/resumen", permission: "claro.reports" },
      { label: "Informes Claro", to: "/claro/informes", permission: "claro.reports" },
      { label: "Metas y cierre del mes", to: "/claro/metas", permission: ["claro.reports", "claro.settle"] },
      { label: "Comisiones de asesores", to: "/claro/asesores", permission: ["claro.reports", "claro.settle"] },
      { label: "Liquidaciones del distribuidor", to: "/claro/liquidaciones", permission: "claro.settle" },
      { label: "Gastos Claro", to: "/claro/gastos", permission: "claro.expenses" },
      { heading: "Configuración" },
      { label: "Productos Claro", to: "/claro/productos", permission: "claro.read" },
      { label: "Comisiones Claro", to: "/claro/comisiones", permission: ["claro.reports", "claro.products-manage"] },
      { label: "Incentivos de marca", to: "/claro/incentivos", permission: ["claro.reports", "claro.products-manage"] },
      { label: "Prepago y pospago", to: "/claro/lineas", permission: ["claro.reports", "claro.products-manage"] },
      { label: "Calculadora", to: "/claro/calculadora", permission: ["claro.reports", "claro.products-manage"] },
      { label: "Ajustes", to: "/claro/ajustes", permission: ["claro.reports", "claro.products-manage"] },
    ],
  },
  // Al final y para todos: tema (claro / noche), animaciones y tamaño del texto de este equipo
  // Fase 24: NexStore, la tienda que ven los clientes (pública), a la mano de quien la administra
  { label: "NexStore", to: "/tienda", icon: "store", newTab: true, permission: ["products.update", "settings.manage"] },
  { label: "Configuración", to: "/configuracion", icon: "settings" },
];

export default NAV_ITEMS;
