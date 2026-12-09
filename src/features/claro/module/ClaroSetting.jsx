import { useState } from "react";
import Switch from "../../../components/forms/Switch/Switch";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import usePermissions from "../../auth/usePermissions";
import { updateClaroEnabled, useClaroEnabled } from "./claroModule";
import "../../inventory/warehouse/warehouse.css";

/**
 * Configuración → Datos del negocio: «Usar el módulo Claro» (Fase 68). Apagado no aparece en ningún lado; lo ya
 * registrado se conserva y vuelve al prenderlo. Solo con «Configurar el negocio».
 */
const ClaroSetting = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const enabled = useClaroEnabled();
  const [busy, setBusy] = useState(false);
  if (enabled === null) return null;
  const allowed = can("settings.manage");

  const change = async (value) => {
    setBusy(true);
    try {
      const result = await updateClaroEnabled(value);
      toast.success(result.enabled ? "Módulo Claro activado: ya está en el menú «Claro»." : "Módulo Claro apagado: ya no aparece en el sistema.");
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo cambiar el módulo Claro."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="business-settings__section wh-setting" aria-label="Módulo Claro">
      <Switch
        label="Usar el módulo Claro"
        description="Para los negocios que venden equipos, SIM, líneas y recargas de Claro: inventario por IMEI, Caja Claro, comisiones de Claro y su ganancia aparte. Si no trabajas con Claro, déjalo apagado: no aparece en ningún lado."
        checked={enabled}
        disabled={!allowed || busy}
        onChange={change}
      />
      <span className="wh-setting__state">
        <span className={`wh-setting__dot ${enabled ? "wh-setting__dot--on" : ""}`.trim()} aria-hidden="true" />
        {busy ? "Guardando…" : enabled ? "Activo" : "Apagado"}
        {!allowed && " · lo cambia quien tiene «Configurar el negocio»"}
      </span>
    </section>
  );
};

export default ClaroSetting;
