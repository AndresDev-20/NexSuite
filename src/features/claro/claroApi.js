// Inventarios Claro (Fase 68): llamadas al servidor. Todo vive bajo /claro, aparte del inventario normal.
import api from "../../api/client";
import { unwrap } from "../../utils/apiResponse";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const get = async (path, params) => unwrap(await api.get(`/claro${path}`, { params }));
const post = async (path, body) => unwrap(await api.post(`/claro${path}`, body));
const put = async (path, body) => unwrap(await api.put(`/claro${path}`, body));
const del = async (path) => unwrap(await api.delete(`/claro${path}`));
const patch = async (path, body) => unwrap(await api.patch(`/claro${path}`, body));

export const claroApi = {
  products: (params) => get("/products", params),
  brands: () => get("/products/brands"),
  createProduct: (body) => post("/products", body),
  updateProduct: (id, body) => put(`/products/${id}`, body),

  rateTables: (params) => get("/rates", params),
  createRateTable: (body) => post("/rates", body),
  updateRateTable: (id, body) => put(`/rates/${id}`, body),

  incentives: (params) => get("/incentives", params),
  incentiveMonths: () => get("/incentives/months"),
  createIncentive: (body) => post("/incentives", body),
  updateIncentive: (id, body) => put(`/incentives/${id}`, body),
  deleteIncentive: (id) => del(`/incentives/${id}`),
  copyIncentives: (body) => post("/incentives/copy", body),

  lineRates: (params) => get("/line-rates", params),
  createLineRate: (body) => post("/line-rates", body),
  updateLineRate: (id, body) => put(`/line-rates/${id}`, body),

  settings: () => get("/settings"),
  updateSettings: (values) => put("/settings", { values }),
  calculate: (body) => post("/calculate", body),

  // Inventario (C2)
  branches: () => get("/branches"),
  // Pedido Claro entre sucursales
  elsewhere: (q, idbranch) => get("/sell/elsewhere", { q, idbranch }),
  requests: (params) => get("/requests", params),
  requestsSummary: () => get("/requests/summary"),
  createRequest: (body) => post("/requests", body),
  requestDispatchOptions: (id) => get(`/requests/${id}/dispatch-options`),
  dispatchRequest: (id, body) => post(`/requests/${id}/dispatch`, body),
  rejectRequest: (id, body) => post(`/requests/${id}/reject`, body),
  cancelRequest: (id) => post(`/requests/${id}/cancel`, {}),
  stock: (params) => get("/stock", params),
  units: (params) => get("/units", params),
  unitHistory: (code) => get(`/units/history/${encodeURIComponent(code)}`),
  receipts: (params) => get("/receipts", params),
  receipt: (id) => get(`/receipts/${id}`),
  createReceipt: (body) => post("/receipts", body),
  transfers: (params) => get("/transfers", params),
  transfer: (id) => get(`/transfers/${id}`),
  createTransfer: (body) => post("/transfers", body),
  returns: (params) => get("/returns", params),
  returnDoc: (id) => get(`/returns/${id}`),
  createReturn: (body) => post("/returns", body),

  // Venta en el punto de venta y Claro → Ventas (C3)
  lookup: (code, idbranch) => get("/sell/lookup", { code, idbranch }),
  searchUnits: (q, idbranch) => get("/sell/search", { q, idbranch }),
  sellLineRates: () => get("/sell/line-rates"),
  sales: (params) => get("/sales", params),
  sale: (id) => get(`/sales/${id}`),
  updateSale: (id, body) => patch(`/sales/${id}`, body),
  returnSale: (id, body) => post(`/sales/${id}/return`, body),

  // C8: Caja Claro (una por sucursal, con su turno)
  cashRegisters: (params) => get("/cash/registers", params),
  createCashRegister: (body) => post("/cash/registers", body),
  updateCashRegister: (id, body) => put(`/cash/registers/${id}`, body),
  cashToday: () => get("/cash/today"),
  myCash: () => get("/cash/mine"),
  cashSessions: (params) => get("/cash/sessions", params),
  cashSession: (id) => get(`/cash/sessions/${id}`),
  openCash: (body) => post("/cash/sessions", body),
  cashMovement: (id, body) => post(`/cash/sessions/${id}/movements`, body),
  closeCash: (id, body) => post(`/cash/sessions/${id}/close`, body),

  // Metas, cierre del mes y comisiones de los asesores (C4)
  sellers: () => get("/sellers"),
  goals: (month) => get("/goals", { month }),
  createGoal: (body) => post("/goals", body),
  updateGoal: (id, body) => patch(`/goals/${id}`, body),
  deleteGoal: (id) => del(`/goals/${id}`),
  closing: (month) => get("/closing", { month }),
  closeMonth: async (month, body) => unwrap(await api.post("/claro/closing", body, { params: { month } })),
  reopenMonth: async (month, reason) => unwrap(await api.post("/claro/closing/reopen", { reason }, { params: { month } })),
  sellerRules: () => get("/seller-rules"),
  saveSellerRules: (rules) => put("/seller-rules", { rules }),
  sellerCommissions: (params) => get("/seller-commissions", params),
  payouts: (params) => get("/seller-payouts", params),
  paySeller: (body) => post("/seller-payouts", body),

  // Liquidación del distribuidor y ganancia Claro (C5)
  settlements: (params) => get("/settlements", params),
  settlement: (id) => get(`/settlements/${id}`),
  createSettlement: (body) => post("/settlements", body),
  updateSettlement: (id, body) => patch(`/settlements/${id}`, body),
  deleteSettlement: (id) => del(`/settlements/${id}`),
  saveSettlementLines: (id, body) => put(`/settlements/${id}/lines`, body),
  readSettlementExcel: async (file) =>
    unwrap(await api.post("/claro/settlements/excel", file, { headers: { "Content-Type": XLSX }, timeout: 0 })),
  importSettlement: async (id, file, columns) =>
    unwrap(await api.post(`/claro/settlements/${id}/import`, file, { params: columns, headers: { "Content-Type": XLSX }, timeout: 0 })),
  confirmSettlement: (id, body) => post(`/settlements/${id}/confirm`, body),
  searchSettlementItems: (q) => get("/settlements/search", { q }),
  profit: (params) => get("/profit", params),

  // Informes (C6) y tablas de un mes nuevo desde el Excel del distribuidor
  report: (type, params) => get(`/reports/${type}`, params),
  downloadReport: async (type, params, format) => {
    let response;
    try {
      response = await api.get(`/claro/reports/${type}`, { params: { ...params, format }, responseType: "blob", timeout: 0 });
    } catch (error) {
      const blob = error?.response?.data;
      if (blob instanceof Blob) {
        try {
          error.response.data = JSON.parse(await blob.text());
        } catch {
          // Sin mensaje legible: queda el genérico
        }
      }
      throw error;
    }
    const disposition = response.headers?.["content-disposition"] ?? "";
    const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `Claro-${type}.${format === "excel" ? "xlsx" : "pdf"}`;
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return fileName;
  },
  previewRatesImport: async (file, month) =>
    unwrap(await api.post("/claro/rates/import/preview", file, { params: { month }, headers: { "Content-Type": XLSX }, timeout: 0 })),
  importRates: async (file, params) => unwrap(await api.post("/claro/rates/import", file, { params, headers: { "Content-Type": XLSX }, timeout: 0 })),
  // Importar productos Claro desde la plantilla del sistema
  downloadProductTemplate: async () => {
    const response = await api.get("/claro/products/import/template", { responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "plantilla-productos-claro.xlsx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },
  previewProductsImport: async (file) =>
    unwrap(await api.post("/claro/products/import/preview", file, { headers: { "Content-Type": XLSX }, timeout: 0 })),
  importProducts: async (file) => {
    const response = await api.post("/claro/products/import", file, {
      headers: { "Content-Type": XLSX, "X-File-Name": encodeURIComponent(file.name ?? "") },
      timeout: 0,
    });
    return { data: unwrap(response), message: response.data?.message };
  },
};

export const SETTLEMENT_REASONS = {
  reverso: "Reverso",
  no_legalizada: "No legalizada",
  tabla_distinta: "Valor distinto",
  no_encontrada: "No está en NexSuite",
  otro: "Otro motivo",
};

export const LEGALIZATION_LABELS = { pendiente: "Pendiente", legalizada: "Legalizada", rechazada: "Rechazada" };
export const CONCEPT_LABELS = { equipo: "Equipo", sim: "SIM card", kit: "Kit", linea: "Línea", recarga: "Recarga" };

/** Ruta del comprobante PDF (tirilla o carta) de un documento Claro. */
export const documentPath = (kind, id) => `/claro/${kind}/${id}/receipt`;

export const UNIT_STATUS_LABELS = {
  disponible: "Disponible",
  vendido: "Vendido",
  en_camino: "En camino",
  devuelto_distribuidor: "Devuelto al distribuidor",
  baja: "De baja",
};
export const MOVEMENT_LABELS = {
  entrada: "Entrada",
  traslado: "Traslado",
  venta: "Venta",
  anulacion: "Venta anulada",
  devolucion_cliente: "Devolución del cliente",
  devolucion_distribuidor: "Devuelto al distribuidor",
  baja: "Baja",
  ajuste: "Ajuste",
};
export const RETURN_LABELS = { a_distribuidor: "Devolución al distribuidor", baja: "Baja (pérdida)", de_cliente: "Devolución del cliente" };
export const RESULT_LABELS = { pendiente: "Pendiente", cumple: "Cumple", no_cumple: "No cumple" };
export const SELLER_CONCEPT_LABELS = { equipo: "Equipos y kits", linea: "SIM y líneas", recarga: "Recargas" };

export const KIND_LABELS = { equipo: "Equipo (IMEI)", sim: "SIM card (ICCID)", kit: "Kit: equipo + SIM" };
export const MODALITY_LABELS = { consignacion: "Consignación", credito: "A crédito", propio: "Comprado (propio)" };
export const RATE_LABELS = {
  reconocimiento: "Reconocimiento Claro (contado)",
  kit_financiado: "Bonificación equipo financiado",
  acelerador: "Acelerador de contado",
};
export const RATE_HELP = {
  reconocimiento: "Lo que paga Claro por cada equipo según su precio antes de IVA.",
  kit_financiado: "Lo que paga Claro por un equipo financiado. No se suma con el reconocimiento: es uno o el otro.",
  acelerador: "Pago extra solo en ventas de contado: un valor si se cumple la meta del mes y otro si no.",
};
export const LINE_LABELS = {
  activacion_prepago: "Activación prepago",
  linea_pospago: "Línea pospago (plan)",
  portabilidad_prepago: "Portabilidad prepago",
  portabilidad_pospago: "Portabilidad pospago",
  migracion_pre_pos: "Migración prepago → pospago",
};
