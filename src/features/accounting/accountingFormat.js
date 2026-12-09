/* Formatos de la contabilidad (Fase 66). Los montos llegan del servidor como texto con 2 decimales («150000.50»). */

const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** "150000.50" → "$ 150.000,5"; vacío o 0 en una línea contable → "". */
export const formatAmount = (value, { blankZero = false } = {}) => {
  if (value === null || value === undefined || value === "") return blankZero ? "" : "—";
  const number = Number(value);
  if (blankZero && number === 0) return "";
  return pesos.format(number);
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "2026-12-08" → "8 dic 2026" */
export const formatDay = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ""));
  return match ? `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}` : "—";
};

/** Hoy en Colombia "AAAA-MM-DD". */
export const todayInColombia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());

/** Primer día del mes de una fecha. */
export const firstOfMonth = (day) => `${day.slice(0, 8)}01`;

export const NATURE_LABELS = { debito: "Débito", credito: "Crédito" };
export const MODE_LABELS = {
  apagado: { label: "Apagado", hint: "Los módulos no generan asientos. Los comprobantes manuales sí se registran." },
  sombra: { label: "Sombra", hint: "Se intenta el asiento de cada operación; si falla, la operación sigue y la falla queda para revisar." },
  estricto: { label: "Estricto", hint: "Si el asiento de una operación falla, la operación no se hace." },
};

/** Suma exacta en centavos de montos escritos por el usuario ("1.500,50" o "1500.50"). Devuelve null si alguno es inválido. */
export const toCents = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return 0;
  const normalized = text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  return Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
};
export const centsToText = (cents) => `${Math.trunc(cents / 100)}.${String(Math.abs(cents % 100)).padStart(2, "0")}`;
