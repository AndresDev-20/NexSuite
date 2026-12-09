import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Switch from "../../../components/forms/Switch/Switch";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { claroApi } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "./SectionState";
import Icon from "../../../components/ui/Icon/Icon";
import { setClaroSalesEnabled } from "../module/claroModule";

/** Ajustes que Claro o el distribuidor aún no confirman (plan, sección 14): editables, nunca fijos en el código. */
const SettingsSection = ({ canManage }) => {
  const toast = useToast();
  const { data, loading, error, reload } = useLoad(() => claroApi.settings(), [], "No se pudieron cargar los ajustes.");
  // Lo que el usuario cambió encima de lo guardado
  const [edits, setValues] = useState({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  if (!data) return <SectionState loading={loading} error={error} onRetry={reload} label="lista de ajustes" />;

  const values = { ...Object.fromEntries(data.map((row) => [row.key, row.value])), ...edits };
  const set = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      await claroApi.updateSettings(values);
      toast.success("Ajustes de Claro guardados.");
      await reload({ silent: true });
      setValues({});
    } catch (err) {
      setFormError(getErrorMessage(err, "No se pudieron guardar los ajustes."));
    } finally {
      setBusy(false);
    }
  };

  // «Acceso para vender»: se guarda apenas se toca, aparte del resto de ajustes
  const salesOn = data.find((row) => row.key === "sales_enabled")?.value === "true";
  const toggleSales = async (checked) => {
    setBusy(true);
    try {
      await claroApi.updateSettings({ sales_enabled: checked ? "true" : "false" });
      setClaroSalesEnabled(checked);
      toast.success(checked ? "Listo: ya se puede vender Claro en Vender y en Pedido a caja." : "Venta Claro cerrada: al tocar Claro sale el aviso «Muy pronto».");
      await reload({ silent: true });
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo cambiar el acceso para vender."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="claro-form claro-settings" onSubmit={submit}>
      <section className={`claro-access ${salesOn ? "claro-access--on" : ""}`.trim()} aria-label="Acceso para vender">
        <span className="claro-access__icon" aria-hidden="true">
          <Icon name={salesOn ? "check" : "lock"} />
        </span>
        <div className="claro-access__switch">
          <Switch
            label="Acceso para vender"
            description={
              salesOn
                ? "Activo: en Vender y en Pedido a caja, «Venta por Claro» abre la venta Claro."
                : "Cerrado: en Vender y en Pedido a caja, al tocar «Venta por Claro» sale el aviso «Muy pronto»."
            }
            checked={salesOn}
            disabled={!canManage || busy}
            onChange={toggleSales}
          />
        </div>
      </section>
      <p className="claro-intro">Lo que el distribuidor o Claro todavía no han confirmado queda aquí, para cambiarlo sin tocar el sistema.</p>
      <fieldset className="claro-form__grid" disabled={!canManage || busy}>
        <Field className="claro-form__wide" label="Distribuidor de Claro" value={values.distributor_name ?? ""} onChange={set("distributor_name")} hint="Quien entrega la mercancía y liquida las comisiones." />
        <Select
          className="claro-form__wide"
          label="Una venta financiada se paga con…"
          options={[
            { value: "kit_financiado", label: "La tabla «Bonificación equipo financiado» (kit)" },
            { value: "reconocimiento", label: "La tabla general de reconocimiento" },
          ]}
          value={values.financed_table}
          onChange={set("financed_table")}
          hint="Nunca se suman las dos. El Excel pide confirmarlo con Claro."
        />
        <Field label="IVA por defecto (%)" inputMode="decimal" value={values.default_vat ?? ""} onChange={set("default_vat")} hint="Para los productos Claro nuevos." />
        <Field label="Comisión por recargas (%)" inputMode="decimal" value={values.recharge_commission_pct ?? ""} onChange={set("recharge_commission_pct")} hint="Del valor recargado." />
        <Field label="Días para legalizar una venta" inputMode="numeric" value={values.legalization_days ?? ""} onChange={set("legalization_days")} hint="Vacío: sin plazo. Sirve para avisar las pendientes." />
        <div className="claro-form__wide">
          <Switch
            label="El incentivo promotor de la marca es para el vendedor"
            description="Ej.: HONOR da $5.000 o $10.000 por algunas referencias."
            checked={values.promoter_to_seller === "true"}
            disabled={!canManage || busy}
            onChange={(checked) => setValues((current) => ({ ...current, promoter_to_seller: checked ? "true" : "false" }))}
          />
        </div>
      </fieldset>
      {formError && (
        <p className="claro-form__error" role="alert">
          {formError}
        </p>
      )}
      {canManage && (
        <div className="claro-form__actions">
          <Button type="submit" icon="check" disabled={busy}>
            {busy ? "Guardando…" : "Guardar ajustes"}
          </Button>
        </div>
      )}
    </form>
  );
};

export default SettingsSection;
