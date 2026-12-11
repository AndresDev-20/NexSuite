import { useState } from "react";
import api from "../../api/client";
import Switch from "../../components/forms/Switch/Switch";
import useToast from "../../components/feadback/Toast/useToast";
import { unwrap } from "../../utils/apiResponse";
import getErrorMessage from "../../utils/getErrorMessage";
import usePermissions from "../auth/usePermissions";
import "../inventory/warehouse/warehouse.css";

/**
 * Configuración → Datos del negocio: «Mostrar el recargo en la factura» (2026-12-11, pedido de Carlos y Lorena).
 * Apagado (por defecto): en la factura, la tirilla y el acta de una venta por financiera el precio ya lleva el recargo y
 * no sale la línea «Recargo Addi (12 %)». Se guarda al tocarlo; solo con «Configurar el negocio».
 */
const SurchargeSetting = ({ enabled, onSaved }) => {
  const toast = useToast();
  const { can } = usePermissions();
  const [busy, setBusy] = useState(false);
  const allowed = can("settings.manage");

  const change = async (value) => {
    setBusy(true);
    try {
      const data = unwrap(await api.put("/settings/business", { showsurcharge: value }));
      onSaved(data);
      toast.success(value ? "La factura muestra el recargo aparte." : "La factura ya no muestra el recargo: va dentro del precio.");
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo cambiar el ajuste."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="business-settings__section wh-setting" aria-label="Recargo en la factura">
      <Switch
        label="Mostrar el recargo en la factura"
        description="En las ventas por financiera (Addi, Sistecrédito…). Apagado: la factura, la tirilla y el acta muestran el precio con el recargo incluido, sin la línea «Recargo». Prendido: el recargo sale aparte, como antes."
        checked={Boolean(enabled)}
        disabled={!allowed || busy}
        onChange={change}
      />
      <span className="wh-setting__state">
        <span className={`wh-setting__dot ${enabled ? "wh-setting__dot--on" : ""}`.trim()} aria-hidden="true" />
        {busy ? "Guardando…" : enabled ? "Se muestra aparte" : "Dentro del precio"}
        {!allowed && " · lo cambia quien tiene «Configurar el negocio»"}
      </span>
    </section>
  );
};

export default SurchargeSetting;
