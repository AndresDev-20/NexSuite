import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getFailures, getOverview, runOpening, saveSettings } from "../accountingApi";
import { MODE_LABELS, formatDay } from "../accountingFormat";
import useLoad from "../useLoad";

/** Modo de los asientos automáticos y fecha de corte (primer día de un mes). Solo para quien configura. */
const SettingsForm = ({ settings, onSaved }) => {
  const toast = useToast();
  const [mode, setMode] = useState(settings.mode);
  const [startdate, setStartdate] = useState(settings.startdate ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { message } = await saveSettings({ mode, startdate: startdate || null });
      toast.success(message ?? "Ajustes guardados.");
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "No se pudieron guardar los ajustes."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="acc-card acc-settings" onSubmit={submit}>
      <h2 className="acc-card__title">Modo y fecha de corte</h2>
      <p className="acc-card__text">
        Lo normal es encenderla desde el <Link to="/contabilidad/resumen">Resumen</Link> y dejarla en <strong>Sombra</strong>: si un asiento falla, la
        venta nunca se frena y la falla queda en «Operaciones sin asiento». Cambiar esto a mano es solo para casos técnicos.
      </p>
      <div className="acc-settings__fields">
        <Select
          label="Modo de los asientos automáticos"
          value={mode}
          hint={MODE_LABELS[mode]?.hint}
          options={Object.entries(MODE_LABELS).map(([value, item]) => ({ value, label: item.label }))}
          onChange={(event) => setMode(event.target.value)}
        />
        <Field label="Fecha de corte (primer día de un mes)" type="date" value={startdate} hint="Antes de esta fecha no se generan asientos automáticos." onChange={(event) => setStartdate(event.target.value)} />
      </div>
      {error && (
        <p className="acc-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" icon="check" disabled={busy}>
        Guardar
      </Button>
    </form>
  );
};

/** Ajustes técnicos (Fase 67): modo, fecha de corte, apertura, cuentas sin asignar y asientos que fallaron. */
const Settings = ({ can }) => {
  const toast = useToast();
  const [opening, setOpening] = useState(false);
  const { data, status, error, reload } = useLoad(async () => {
    const [overview, failures] = await Promise.all([getOverview(), getFailures()]);
    return { ...overview, failureList: failures };
  }, []);

  if (status === "loading") return <StateMessage icon="text" title="Cargando…" />;
  if (status === "error") return <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />;

  const open = async () => {
    setOpening(true);
    try {
      const { data: result } = await runOpening();
      toast.success(result.done ? "Apertura registrada." : result.skipped === "ya-hecha" ? "La apertura ya estaba hecha." : "Todavía no toca la apertura.");
      reload();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, "No se pudo hacer la apertura."));
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="acc-stack">
      <div className="acc-card">
        <h2 className="acc-card__title">Estado</h2>
        <ul className="acc-checklist">
          <li className={data.settings.mode === "apagado" ? "acc-checklist__item" : "acc-checklist__item acc-checklist__item--done"}>
            Modo: <strong>{MODE_LABELS[data.settings.mode].label}</strong>
            {data.settings.startdate ? ` desde el ${formatDay(data.settings.startdate)}` : ""}.
          </li>
          <li className={data.missingParameters.length ? "acc-checklist__item" : "acc-checklist__item acc-checklist__item--done"}>
            {data.missingParameters.length ? `Falta la cuenta de: ${data.missingParameters.map((item) => item.label).join(", ")}.` : "Todas las cuentas del sistema están asignadas."}{" "}
            <Link to="/contabilidad/parametros">Ver cuentas del sistema</Link>
          </li>
          <li className="acc-checklist__item acc-checklist__item--done">{data.entries.toLocaleString("es-CO")} comprobantes registrados.</li>
        </ul>
        {can("accounting.configure") && data.settings.mode !== "apagado" && (
          <Button variant="outline" icon="check" disabled={opening} onClick={open}>
            {opening ? "Revisando…" : "Hacer la apertura ahora (si ya toca)"}
          </Button>
        )}
      </div>

      {can("accounting.configure") && <SettingsForm key={`${data.settings.mode}|${data.settings.startdate}`} settings={data.settings} onSaved={reload} />}

      {data.failureList.length > 0 && (
        <div className="acc-card">
          <h2 className="acc-card__title">Asientos que no se pudieron generar</h2>
          <ul className="acc-failures">
            {data.failureList.map((failure) => (
              <li key={failure.id}>
                <strong>
                  {failure.source.type} {failure.source.id ?? ""} · {failure.source.event}
                </strong>{" "}
                {failure.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default Settings;
