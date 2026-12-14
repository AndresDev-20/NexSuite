import { isValidImei } from "../../../utils/serial";
import { todayInColombia } from "../../../utils/dates";

/*
 * Unidades Claro escritas o escaneadas una por línea (el lector termina cada lectura en Enter), igual que
 * «Asignar a sucursales» del inventario normal:
 * - Equipo: el IMEI; si es doble SIM, el IMEI 2 en la misma línea (separado por espacio o coma).
 * - SIM: el ICCID (de 17 a 20 caracteres: el del kit prepago trae 17).
 * - Kit: el IMEI y el ICCID de su SIM en la misma línea.
 * El servidor vuelve a validar todo.
 */

export const MAX_UNITS_PER_BRANCH = 500;
const ICCID = /^\d{16,19}[0-9F]$/;

export const CODES_HELP = {
  equipo: { label: "IMEI de cada equipo", what: "IMEI", placeholder: "Uno por línea: escanea o escribe y presiona Enter.\nDoble SIM: IMEI e IMEI 2 en la misma línea." },
  sim: { label: "ICCID de cada SIM", what: "ICCID", placeholder: "Uno por línea: escanea el código de la SIM y presiona Enter." },
  kit: { label: "IMEI e ICCID de cada kit", what: "kits", placeholder: "Uno por línea: el IMEI del equipo y el ICCID de su SIM, separados por espacio.\nEj: 356408604853775 89571012345678901" },
};

const parseLine = (line, kind) => {
  if (kind === "sim") return { iccid: line.replace(/[\s-]/g, "").toUpperCase() };
  const tokens = line.toUpperCase().split(/[\s,;]+/).filter(Boolean);
  if (kind === "equipo") {
    const [imei = "", imei2, ...rest] = line.split(/[^0-9]+/).filter(Boolean);
    return { imei, imei2, extra: rest.length > 0 };
  }
  const imeis = tokens.filter((token) => /^\d{15}$/.test(token));
  const others = tokens.filter((token) => !/^\d{15}$/.test(token));
  return { imei: imeis[0] ?? "", imei2: imeis[1], iccid: others[0] ?? "", extra: imeis.length > 2 || others.length > 1 };
};

export const parseClaroLines = (text, kind) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => parseLine(line, kind));

/** Errores de las unidades leídas; seen (compartido entre sucursales) busca los repetidos en toda la carga. */
export const claroLineErrors = (units, kind, seen, where) => {
  const errors = [];
  units.forEach((unit, index) => {
    const label = `Línea ${index + 1}`;
    const problem =
      (kind !== "sim" && !isValidImei(unit.imei) && "el IMEI no es válido (15 números y el último es de control)") ||
      (kind !== "sim" && unit.imei2 && !isValidImei(unit.imei2) && "el IMEI 2 no es válido") ||
      (unit.imei2 && unit.imei2 === unit.imei && "el IMEI 2 es igual al IMEI") ||
      (kind !== "equipo" && !ICCID.test(unit.iccid) && (kind === "kit" && !unit.iccid ? "falta el ICCID de la SIM" : "el ICCID debe tener de 17 a 20 caracteres")) ||
      (unit.extra && "sobran códigos en esta línea") ||
      "";
    if (problem) errors.push(`${label}: ${problem}.`);
    [unit.imei, unit.imei2, unit.iccid].filter(Boolean).forEach((code) => {
      if (seen.has(code)) errors.push(`${label}: ${code} está repetido (${seen.get(code)}).`);
      else seen.set(code, where);
    });
  });
  return errors;
};

export const emptyIngress = () => ({ receiptdate: todayInColombia(), document: "", distributor: "" });
