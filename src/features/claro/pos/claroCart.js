// Inventarios Claro · C3 (Fase 68): las líneas Claro del carrito del punto de venta.
// Van en la misma venta (claroItems) pero aparte de los productos normales: no llevan descuento ni ofertas.
import { LINE_LABELS } from "../claroApi";

const cents = (value) => Math.round(Number(value || 0) * 100);

export const CLARO_KIND_NAMES = { equipo: "Equipo", sim: "SIM card", kit: "Kit" };

/** Una unidad escaneada (respuesta de /claro/sell/lookup) como línea del carrito. */
export const unitLine = (unit) => ({
  key: `unidad-${unit.id}`,
  concept: "unidad",
  unit,
  name: `${CLARO_KIND_NAMES[unit.product.kind] ?? ""} ${unit.product.name}`.trim(),
  price: String(Number(unit.product.saleprice)),
  listPrice: Number(unit.product.saleprice),
  payment: "contado",
  phonenumber: "",
  iccid: "",
});

export const serviceLine = ({ concept, linekind, idlinerate, planname, phonenumber, price, iccid }) => ({
  key: `${concept}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
  concept,
  linekind: linekind ?? null,
  idlinerate: idlinerate ?? null,
  planname: planname ?? "",
  name: concept === "recarga" ? "Recarga Claro" : LINE_LABELS[linekind] ?? "Línea Claro",
  price: String(price ?? ""),
  phonenumber: phonenumber ?? "",
  iccid: iccid ?? "",
});

export const claroLineCents = (line) => cents(line.price);
export const claroTotalCents = (lines) => lines.reduce((sum, line) => sum + claroLineCents(line), 0);

/** Códigos de una unidad para mostrar. */
export const unitCodes = (unit) => [unit?.imei && `IMEI ${unit.imei}`, unit?.iccid && `ICCID ${unit.iccid}`].filter(Boolean).join(" · ");

/** Lo que falta antes de cobrar (el servidor vuelve a revisar todo). */
export const claroProblems = (lines, { customer, canDiscount }) => {
  const problems = [];
  if (lines.some((line) => line.concept !== "recarga") && !customer) {
    problems.push("Lo de Claro (equipos, SIM y líneas) va a nombre de un cliente: elígelo o créalo con «Nuevo cliente».");
  }
  lines.forEach((line) => {
    if (line.concept === "unidad" && !canDiscount && cents(line.price) < cents(line.listPrice)) {
      problems.push(`${line.name}: vale ${line.listPrice.toLocaleString("es-CO")}; para cobrarlo más barato necesitas «Dar descuentos».`);
    }
    if (line.concept === "recarga" && !(cents(line.price) > 0)) problems.push("Recarga Claro: escribe el valor.");
    if (line.concept === "recarga" && !/^\d{7,15}$/.test(line.phonenumber)) problems.push("Recarga Claro: escribe el número que se recarga.");
    if (line.phonenumber && !/^\d{7,15}$/.test(line.phonenumber)) problems.push(`${line.name}: el número de línea son solo números (7 a 15).`);
    if (line.iccid && !/^\d{18,22}$/.test(line.iccid)) problems.push(`${line.name}: el ICCID son solo números (18 a 22).`);
  });
  return problems;
};

/** Para POST /sales. */
export const claroPayload = (lines) =>
  lines.map((line) => ({
    concept: line.concept,
    ...(line.concept === "unidad" && { idunit: line.unit.id, payment: line.payment }),
    ...(line.concept === "linea" && { linekind: line.linekind, ...(line.idlinerate && { idlinerate: line.idlinerate }) }),
    ...(line.planname?.trim() && { planname: line.planname.trim() }),
    ...(line.phonenumber && { phonenumber: line.phonenumber }),
    ...(line.iccid && { iccid: line.iccid }),
    price: Number(line.price || 0),
  }));
