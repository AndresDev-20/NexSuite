import { useSyncExternalStore } from "react";
import api from "../../../api/client";
import { unwrap } from "../../../utils/apiResponse";

/*
 * Módulo Claro prendido o apagado (Configuración → Datos del negocio → «Usar el módulo Claro»). Apagado no aparece en
 * ningún lado: ni en el menú ni en Vender. Un solo valor para toda la app: null = todavía no se sabe.
 */
let enabledValue = null;
// «Acceso para vender» (Claro → Ajustes): apagado, Vender y Pedido a caja muestran el aviso «Muy pronto»
let salesValue = null;
let loading = null;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

const loadEnabled = () => {
  loading ??= api
    .get("/claro/status")
    .then((response) => {
      const status = unwrap(response);
      enabledValue = Boolean(status?.enabled);
      salesValue = Boolean(status?.salesenabled);
    })
    .catch(() => {
      enabledValue = false;
      salesValue = false;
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
  // El acceso para vender depende de que el módulo esté prendido: se vuelve a consultar
  loadEnabled();
  return { message: data.message, enabled: enabledValue };
};

/** true | false | null (cargando): ¿ya se puede vender Claro? Si no, sale el aviso «Muy pronto». */
export const useClaroSalesEnabled = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      if (salesValue === null) loadEnabled();
      return () => listeners.delete(listener);
    },
    () => salesValue
  );

/** Después de guardar «Acceso para vender» en Ajustes: Vender y Pedido a caja cambian sin recargar. */
export const setClaroSalesEnabled = (enabled) => {
  salesValue = Boolean(enabled);
  emit();
};
