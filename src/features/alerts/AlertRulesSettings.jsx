import { useCallback, useEffect, useState } from "react";
import Button from "../../components/ui/Button/Button";
import Field from "../../components/forms/Field/Field";
import Select from "../../components/forms/Select/Select";
import Switch from "../../components/forms/Switch/Switch";
import { FormActions, FormLayout } from "../../components/forms/FormLayout/FormLayout";
import useToast from "../../components/feadback/Toast/useToast";
import getErrorMessage from "../../utils/getErrorMessage";
import { getAlertRules, saveAlertRules } from "./alertsApi";
import "./alertSettings.css";

const PHONES = [
  { value: "todas", label: "Cada vez que se venda uno" },
  { value: "pocas", label: "Solo cuando queden pocos" },
  { value: "no", label: "No avisar por venta" },
];
const toForm = (data) => ({ alertphones: data.alertphones, alertphonesleft: String(data.alertphonesleft), alertlowstock: Boolean(data.alertlowstock), payablealertdays: String(data.payablealertdays) });

/** De qué avisar (Fase 80), para todo el negocio. Con «Configurar el negocio». */
const AlertRulesSettings = () => {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));

  const load = useCallback(async () => {
    setError("");
    try {
      setForm(toForm(await getAlertRules()));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo cargar de qué avisar."));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const submit = async (event) => {
    event.preventDefault();
    const left = Number(form.alertphonesleft);
    if (form.alertphonesleft === "" || !Number.isInteger(left) || left < 0 || left > 100) return setError("Pocos celulares: escribe un número de 0 a 100.");
    const days = Number(form.payablealertdays);
    if (!Number.isInteger(days) || days < 1 || days > 60) return setError("Compras a crédito: escribe los días, de 1 a 60.");
    setBusy(true);
    setError("");
    try {
      setForm(toForm(await saveAlertRules({ alertphones: form.alertphones, alertphonesleft: left, alertlowstock: form.alertlowstock, payablealertdays: days })));
      toast.success("Alertas guardadas.");
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar."));
    } finally {
      setBusy(false);
    }
  };

  if (!form) {
    return error ? (
      <div role="alert">
        <p>{error}</p>
        <Button variant="outline" icon="refresh" onClick={load}>
          Reintentar
        </Button>
      </div>
    ) : (
      <p role="status">Cargando…</p>
    );
  }

  return (
    <FormLayout onSubmit={submit} error={error}>
      <div className="alert-settings">
        <div className="form-layout__row">
          <Select label="Celulares vendidos" options={PHONES} value={form.alertphones} onChange={(event) => set({ alertphones: event.target.value })} />
          <Field
            label="Pocos celulares son"
            type="number"
            min={0}
            max={100}
            inputMode="numeric"
            hint="Con estas unidades o menos en una sucursal, sale «Por agotarse»."
            value={form.alertphonesleft}
            disabled={form.alertphones === "no"}
            onChange={(event) => set({ alertphonesleft: event.target.value })}
          />
        </div>
        <Switch
          label="Productos agotados o por agotarse"
          description="Cualquier producto: cuando baja al mínimo de su sucursal y cuando llega a cero. El mínimo se pone en Inventarios → Existencias."
          checked={form.alertlowstock}
          onChange={(alertlowstock) => set({ alertlowstock })}
        />
        <Field
          label="Compras a crédito: avisar cuántos días antes de vencerse"
          type="number"
          min={1}
          max={60}
          inputMode="numeric"
          hint="También avisa el día antes, el mismo día y si se vence. Le llega a quien ve Cuentas por pagar."
          value={form.payablealertdays}
          onChange={(event) => set({ payablealertdays: event.target.value })}
        />
        <p className="alert-settings__note">Las de existencias le llegan a quien tenga «Recibir alertas de existencias» en su rol (Administrativo → Roles), de todas las sucursales y sin precios.</p>
      </div>
      <FormActions>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : "Guardar"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

export default AlertRulesSettings;
