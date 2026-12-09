import api from "../../api/client";
import { unwrap } from "../../utils/apiResponse";

/* Contabilidad PUC (Fase 66): todo bajo /accounting. Cada función devuelve `data`; los mensajes del servidor llegan en `message`. */

const withMessage = (response) => ({ data: unwrap(response), message: response?.data?.message });

export const getOverview = async () => unwrap(await api.get("/accounting/overview"));
export const saveSettings = async (body) => withMessage(await api.put("/accounting/settings", body));
// Fase 67: resumen del administrador, encender la contabilidad y correr la apertura
export const getSettings = async () => unwrap(await api.get("/accounting/settings"));
export const getDashboard = async (params) => unwrap(await api.get("/accounting/dashboard", { params }));
export const startAccounting = async (body) => withMessage(await api.post("/accounting/start", body));
export const runOpening = async () => withMessage(await api.post("/accounting/opening", {}));

export const getAccounts = async (params) => unwrap(await api.get("/accounting/accounts", { params }));
export const createAccount = async (body) => withMessage(await api.post("/accounting/accounts", body));
export const updateAccount = async (id, body) => withMessage(await api.put(`/accounting/accounts/${id}`, body));

export const getCostCenters = async () => unwrap(await api.get("/accounting/cost-centers"));
export const createCostCenter = async (body) => withMessage(await api.post("/accounting/cost-centers", body));
export const updateCostCenter = async (id, body) => withMessage(await api.put(`/accounting/cost-centers/${id}`, body));

export const getThirdParties = async (params) => unwrap(await api.get("/accounting/third-parties", { params }));
export const createThirdParty = async (body) => withMessage(await api.post("/accounting/third-parties", body));
export const updateThirdParty = async (id, body) => withMessage(await api.put(`/accounting/third-parties/${id}`, body));
export const syncThirdParties = async () => withMessage(await api.post("/accounting/third-parties/sync", {}));

export const getParameters = async () => unwrap(await api.get("/accounting/parameters"));
export const saveParameter = async (body) => withMessage(await api.put("/accounting/parameters", body));

export const getPolicies = async () => unwrap(await api.get("/accounting/policies"));
export const savePolicy = async (key, body) => withMessage(await api.put(`/accounting/policies/${key}`, body));
export const confirmPolicy = async (key, body) => withMessage(await api.post(`/accounting/policies/${key}/confirm`, body));

export const getPeriods = async () => unwrap(await api.get("/accounting/periods"));
export const closePeriod = async (body) => withMessage(await api.post("/accounting/periods/close", body));
export const reopenPeriod = async (body) => withMessage(await api.post("/accounting/periods/reopen", body));

export const getVoucherTypes = async () => unwrap(await api.get("/accounting/voucher-types"));
export const getEntries = async (params) => unwrap(await api.get("/accounting/entries", { params }));
export const getEntry = async (id) => unwrap(await api.get(`/accounting/entries/${id}`));
export const createEntry = async (body) => withMessage(await api.post("/accounting/entries", body));
export const reverseEntry = async (id, body) => withMessage(await api.post(`/accounting/entries/${id}/reverse`, body));
export const getFailures = async () => unwrap(await api.get("/accounting/failures"));

export const getRates = async (kind) => unwrap(await api.get(`/accounting/${kind}`));
export const saveRate = async (kind, id, body) => withMessage(id ? await api.put(`/accounting/${kind}/${id}`, body) : await api.post(`/accounting/${kind}`, body));
export const getUvt = async () => unwrap(await api.get("/accounting/uvt"));
export const saveUvt = async (body) => withMessage(await api.put("/accounting/uvt", body));

/** Un libro en el formato único (pantalla). */
export const getBook = async (type, params) => unwrap(await api.get(`/accounting/books/${type}`, { params }));

/** Descarga un libro en Excel o PDF con el nombre que manda el servidor. */
export const downloadBook = async (type, params, format) => {
  let response;
  try {
    response = await api.get(`/accounting/books/${type}`, { params: { ...params, format }, responseType: "blob" });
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
  const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `${type}.${format === "excel" ? "xlsx" : "pdf"}`;
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return fileName;
};
