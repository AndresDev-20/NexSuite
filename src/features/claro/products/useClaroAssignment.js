import { useState } from "react";
import { claroLineErrors, CODES_HELP, emptyIngress, MAX_UNITS_PER_BRANCH, parseClaroLines } from "./claroUnits";
import { todayInColombia } from "../../../utils/dates";

const emptyBranch = { quantity: "", codes: "" };

/**
 * A qué sucursales llega el producto Claro, cuántas unidades y sus IMEI / ICCID (uno por línea), como la
 * carga inicial del inventario normal (useBranchAssignment). kind: equipo | sim | kit · branches: [{ id, name }].
 */
const useClaroAssignment = ({ kind, branches }) => {
  const [chosen, setChosen] = useState({}); // sucursal → { quantity, codes }
  const [ingress, setIngress] = useState(emptyIngress);
  const [submitted, setSubmitted] = useState(false);
  const what = CODES_HELP[kind].what;

  const seen = new Map();
  const rows = branches
    .filter((branch) => chosen[branch.id])
    .map((branch) => {
      const values = chosen[branch.id];
      const quantity = Number(values.quantity);
      const quantityError =
        values.quantity === ""
          ? "Escribe la cantidad."
          : !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_UNITS_PER_BRANCH
            ? `Escribe una cantidad de 1 a ${MAX_UNITS_PER_BRANCH}.`
            : "";
      const units = parseClaroLines(values.codes, kind);
      const codeErrors = claroLineErrors(units, kind, seen, branch.name);
      return { branch, values, quantity, quantityError, units, codeErrors };
    });
  const total = rows.reduce((sum, row) => sum + (row.quantityError ? 0 : row.quantity), 0);

  // Un código por unidad: la cantidad y las líneas deben coincidir
  const countError = (row) => {
    if (row.quantityError || row.units.length === row.quantity) return "";
    const missing = row.quantity - row.units.length;
    return missing > 0 ? `Faltan ${missing} ${what}: debe haber uno por unidad.` : `Sobran ${-missing} ${what}: son ${row.quantity} unidades.`;
  };
  const ingressError = !ingress.receiptdate ? "Escribe la fecha de llegada." : ingress.receiptdate > todayInColombia() ? "No puede ser una fecha futura." : "";
  const hasErrors = Boolean(ingressError) || rows.some((row) => row.quantityError || row.codeErrors.length > 0 || countError(row));

  const toggle = (branch) =>
    setChosen((current) => {
      const next = { ...current };
      if (next[branch.id]) delete next[branch.id];
      else next[branch.id] = emptyBranch;
      return next;
    });
  const change = (branchId, field, value) => setChosen((current) => ({ ...current, [branchId]: { ...current[branchId], [field]: value } }));
  const changeIngress = (field) => (event) => setIngress((current) => ({ ...current, [field]: event.target.value }));
  /** Otro tipo de producto pide otros códigos: se borran los escritos (las cantidades quedan). */
  const clearCodes = () => setChosen((current) => Object.fromEntries(Object.entries(current).map(([id, values]) => [id, { ...values, codes: "" }])));

  /** El `stock` de POST /claro/products. */
  const toPayload = () => ({
    receiptdate: ingress.receiptdate,
    document: ingress.document,
    distributor: ingress.distributor,
    branches: rows.map((row) => ({
      idbranch: row.branch.id,
      units: row.units.map(({ imei, imei2, iccid }) => ({ ...(imei && { imei }), ...(imei2 && { imei2 }), ...(iccid && { iccid }) })),
    })),
  });

  return { kind, what, branches, rows, total, ingress, ingressError, submitted, setSubmitted, toggle, change, changeIngress, clearCodes, countError, hasErrors, toPayload };
};

export default useClaroAssignment;
