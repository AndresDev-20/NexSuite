import useActiveBranch from "../branches/useActiveBranch";
import { useChatSummary } from "../chats/useChats";
import { usePendingOrders } from "../saleOrders/useSaleOrders";
import { useLayawayAlerts } from "../sales/layaways/layawayApi";
import { useWarehouseAlerts, useWarehouseEnabled } from "../inventory/warehouse/warehouseApi";
import { useDuePayables } from "./alertsApi";
import { useRequestsSummary } from "../inventory/requests/requestsApi";

const plural = (count, one, many) => (count === 1 ? one : many);

/**
 * Lo que espera atención, para la campana: [{ key, count, text, detail?, icon, tone, to }]. Primero los pedidos a caja
 * (el cliente está esperando). Cada uno solo para quien tiene su permiso.
 */
const useBellNotices = ({ can, ring, userId }) => {
  const { activeBranchId } = useActiveBranch();
  // Conversaciones de WhatsApp que esperan vendedor (Fase 16)
  const { waiting: chats } = useChatSummary(can("chats.read"));
  // Pedidos a caja esperando cobro (Fase 18)
  const orders = usePendingOrders(can("sales.create"), activeBranchId);
  // Apartados por vencer o con dinero por devolver (Fase 30)
  const layaways = useLayawayAlerts(can("layaways.read"), activeBranchId);
  // Préstamos de la bodega vencidos (Fase 47); con la bodega activa
  const warehouseEnabled = useWarehouseEnabled();
  const warehouse = useWarehouseAlerts(warehouseEnabled === true && can("warehouse.read"), activeBranchId);
  // Pedidos entre sucursales (Fase 52): por atender (me pidieron) y envíos por recibir
  const requests = useRequestsSummary(can("branch-requests.create") || can("branch-requests.dispatch"));
  // Compras a crédito vencidas o por vencer (Fase 82); suena una vez al día
  const due = useDuePayables(can("payables.read"), userId, ring);

  return [
    { key: "orders", count: orders, text: plural(orders, "pedido espera en caja", "pedidos esperan en caja"), icon: "cart", tone: "danger", to: "/ventas/pedidos" },
    { key: "chats", count: chats, text: plural(chats, "chat espera vendedor", "chats esperan vendedor"), icon: "mail", tone: "info", to: "/ventas/chats" },
    { key: "layaways", count: layaways.dueSoon, text: plural(layaways.dueSoon, "apartado vence pronto", "apartados vencen pronto"), icon: "clock", tone: "warning", to: "/ventas/apartados?filtro=por-vencer" },
    { key: "refunds", count: layaways.refunds, text: plural(layaways.refunds, "apartado tiene dinero por devolver", "apartados tienen dinero por devolver"), icon: "wallet", tone: "warning", to: "/ventas/apartados?filtro=por-devolver" },
    { key: "loans", count: warehouse.overdue, text: plural(warehouse.overdue, "préstamo vencido en la bodega", "préstamos vencidos en la bodega"), icon: "box", tone: "danger", to: "/inventario/bodega?filtro=vencido" },
    { key: "overdue", count: due.overdue, text: plural(due.overdue, "compra a crédito vencida", "compras a crédito vencidas"), detail: due.detail("overdue"), icon: "wallet", tone: "danger", to: "/compras/cuentas-por-pagar?status=vencida" },
    { key: "due", count: due.soon, text: plural(due.soon, "compra a crédito por vencer", "compras a crédito por vencer"), detail: due.detail("soon"), icon: "wallet", tone: "warning", to: "/compras/cuentas-por-pagar" },
    { key: "dispatch", count: requests.toDispatch, text: plural(requests.toDispatch, "pedido de otra sucursal por atender", "pedidos de otras sucursales por atender"), icon: "truck", tone: "info", to: "/inventario/pedidos?bandeja=incoming" },
    { key: "receive", count: requests.toReceive, text: plural(requests.toReceive, "envío en camino por recibir", "envíos en camino por recibir"), icon: "truck", tone: "info", to: "/inventario/pedidos?bandeja=mine" },
  ].filter((notice) => notice.count > 0);
};

export default useBellNotices;
