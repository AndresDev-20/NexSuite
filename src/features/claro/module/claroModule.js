import { useSyncExternalStore } from "react";
import api from "../../../api/client";
import { unwrap } from "../../../utils/apiResponse";

/*
 * Módulo Claro prendido o apagado (Configuración → Datos del negocio → «Usar el módulo Claro»). Apagado no aparece en
 * ningún lado: ni en el menú ni en Vender. Un solo valor para toda la app: null = todavía no se sabe.
 */
let enabledValue = null;
let loading = null;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

const loadEnabled = () => {
  loading ??= api
    .get("/claro/status")
    .then((response) => {
      enabledValue = Boolean(unwrap(response)?.enabled);
    })
    .catch(() => {
      enabledValue = false;
    })
    .finally(() => {
      loading = null;
      emit();
    });
  return loading;
};

/** true | false | null (cargando). Se consulta una vez por sesión. */
export const useClaroEnabled = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      if (enabledValue === null) loadEnabled();
      return () => listeners.delete(listener);
    },
    () => enabledValue
  );

/** Prender o apagar («Configurar el negocio»). El menú y Vender cambian sin recargar. */
export const updateClaroEnabled = async (enabled) => {
  const { data } = await api.put("/claro/status", { enabled });
  enabledValue = Boolean(data.data.enabled);
  emit();
  return { message: data.message, enabled: enabledValue };
};
