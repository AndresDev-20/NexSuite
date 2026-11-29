import api from "../../api/client";
import { unwrap } from "../../utils/apiResponse";

/*
 * Respaldos de la base (Fase 57.1, docs/PLAN-RESPALDOS-DRIVE.md). Solo el Developer: el servidor lo revisa con el
 * rol guardado (403 para los demás).
 */

/** { remote, last, lastAutomatic, lastRemote, automaticLate, keep: { days, months }, daily: [...], monthly: [...] } */
export const getBackups = async () => unwrap(await api.get("/settings/backups"));

/** Saca uno ahora (y lo sube a Google Drive si está enlazado). → { name, size, remote, status, message } */
export const runBackup = async () => {
  const { data } = await api.post("/settings/backups");
  return { ...data.data, message: data.message };
};

/** Descarga un respaldo con la contraseña del Developer (va en el cuerpo, nunca en la URL). */
export const downloadBackup = async ({ folder, name, password }) => {
  let response;
  try {
    response = await api.post("/settings/backups/download", { folder, name, password }, { responseType: "blob" });
  } catch (error) {
    // El error llega como blob: se lee para mostrar el mensaje del servidor
    const blob = error?.response?.data;
    if (blob instanceof Blob) {
      try {
        error.response.data = JSON.parse(await blob.text());
      } catch {
        // sin mensaje legible: queda el genérico
      }
    }
    throw error;
  }
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return name;
};
