// Formatos del inventario Claro (C2).
import useActiveBranch from "../../branches/useActiveBranch";

/** Fecha "AAAA-MM-DD" como "8 dic 2026". */
export const formatDay = (value) =>
  value ? new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", dateStyle: "medium" }).format(new Date(`${value}T00:00:00Z`)) : "";
export const formatDateTime = (value) =>
  value ? new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "";
export const personName = (user) => (user ? `${user.firstNames ?? ""} ${user.lastNames ?? ""}`.trim() : "");
export const unitCodes = (unit) =>
  [unit.imei && `IMEI ${unit.imei}`, unit.imei2 && `IMEI 2 ${unit.imei2}`, unit.iccid && `ICCID ${unit.iccid}`].filter(Boolean).join(" · ");

/** Sucursales del usuario para elegir dónde se hace la operación. */
export const useMyBranches = () => {
  const { branches, activeBranchId } = useActiveBranch();
  return { options: branches.map((branch) => ({ value: String(branch.id), label: branch.name })), defaultId: activeBranchId ? String(activeBranchId) : branches.length === 1 ? String(branches[0].id) : "" };
};
