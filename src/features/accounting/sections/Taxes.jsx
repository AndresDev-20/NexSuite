import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Switch from "../../../components/forms/Switch/Switch";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import DataTable from "../../../components/tables/DataTable/DataTable";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getAccounts, getRates, getUvt, saveRate, saveUvt } from "../accountingApi";
import { formatAmount, formatDay, todayInColombia } from "../accountingFormat";
import useLoad from "../useLoad";

const KINDS = {
  "tax-rates": { title: "Tarifas de impuestos", singular: "tarifa", kinds: [{ value: "iva", label: "IVA" }, { value: "ica", label: "ICA" }, { value: "otro", label: "Otro" }] },
  withholdings: { title: "Conceptos de retención", singular: "retención", kinds: [{ value: "renta", label: "Retención en la fuente" }, { value: "iva", label: "ReteIVA" }, { value: "ica", label: "ReteICA" }] },
};

const RateModal = ({ kind, rate, accounts, onClose, onSaved }) => {
  const toast = useToast();
  const config = KINDS[kind];
  const editing = Boolean(rate?.id);
  const [form, setForm] = useState(() => ({
    code: rate?.code ?? "",
    name: rate?.name ?? "",
    kind: rate?.kind ?? config.kinds[0].value,
    percent: rate?.percent ?? "",
    minuvt: rate?.minuvt ?? "",
    idaccount: rate?.account ? String(rate.account.id) : "",
    validfrom: rate?.validfrom ?? todayInColombia(),
    validto: rate?.validto ?? "",
    notes: rate?.notes ?? "",
    isactive: rate?.isactive ?? true,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      code: form.code.trim(),
      name: form.name.trim(),
      kind: form.kind,
      percent: Number(form.percent),
      idaccount: form.idaccount ? Number(form.idaccount) : null,
      validfrom: form.validfrom,
      validto: form.validto || null,
      notes: form.notes.trim() || null,
      ...(kind === "withholdings" && { minuvt: form.minuvt === "" ? null : Number(form.minuvt) }),
      ...(editing && { isactive: form.isactive }),
    };
    try {
      const { message } = await saveRate(kind, rate?.id, body);
      toast.success(message ?? "Guardado.");
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError, `No se pudo guardar la ${config.singular}.`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={editing ? `${rate.code} · ${rate.name}` : `Nueva ${config.singular}`} subtitle="NexSuite no trae tarifas ni topes: hoy el negocio no cobra IVA." icon="wallet" busy={busy} onClose={onClose}>
      <form className="acc-form" onSubmit={submit}>
        <div className="acc-form__grid">
          <Field label="Código" required maxLength={20} value={form.code} onChange={set("code")} data-autofocus />
          <Field label="Nombre" required minLength={2} maxLength={100} value={form.name} onChange={set("name")} />
          <Select label="Tipo" value={form.kind} options={config.kinds} onChange={set("kind")} />
          <Field label="Tarifa %" required type="number" min="0" max="100" step="0.001" value={form.percent} onChange={set("percent")} />
          {kind === "withholdings" && <Field label="Tope en UVT (opcional)" type="number" min="0" step="0.01" value={form.minuvt} onChange={set("minuvt")} />}
          <Select label="Cuenta (opcional)" value={form.idaccount} placeholder="Sin cuenta" options={accounts.map((account) => ({ value: String(account.id), label: `${account.code} ${account.name}` }))} onChange={set("idaccount")} />
          <Field label="Vigente desde" type="date" required value={form.validfrom} onChange={set("validfrom")} />
          <Field label="Hasta (opcional)" type="date" value={form.validto} onChange={set("validto")} />
        </div>
        <Field label="Notas" maxLength={255} value={form.notes} onChange={set("notes")} />
        {editing && <Switch label={form.isactive ? "Activa" : "Inactiva"} checked={form.isactive} onChange={(value) => setForm((current) => ({ ...current, isactive: value }))} />}
        {error && (
          <p className="acc-error" role="alert">
            {error}
          </p>
        )}
        <FormActions>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" icon="check" disabled={busy}>
            Guardar
          </Button>
        </FormActions>
      </form>
    </Modal>
  );
};

const RatesCard = ({ kind, accounts, canConfigure }) => {
  const config = KINDS[kind];
  const { data, status, error, reload } = useLoad(() => getRates(kind), [kind]);
  const [editing, setEditing] = useState(null);

  const columns = [
    { key: "code", header: "Código", primary: true, render: (rate) => <strong className="acc-mono">{rate.code}</strong> },
    { key: "name", header: "Nombre", render: (rate) => rate.name },
    { key: "kind", header: "Tipo", render: (rate) => config.kinds.find((item) => item.value === rate.kind)?.label ?? rate.kind },
    { key: "percent", header: "Tarifa", align: "end", render: (rate) => `${Number(rate.percent).toLocaleString("es-CO", { maximumFractionDigits: 3 })} %` },
    ...(kind === "withholdings" ? [{ key: "minuvt", header: "Tope UVT", align: "end", render: (rate) => (rate.minuvt === null || rate.minuvt === undefined ? "—" : Number(rate.minuvt).toLocaleString("es-CO")) }] : []),
    { key: "valid", header: "Vigencia", render: (rate) => `${formatDay(rate.validfrom)}${rate.validto ? ` a ${formatDay(rate.validto)}` : " en adelante"}` },
    { key: "status", header: "Estado", render: (rate) => (rate.isactive ? <span className="acc-badge acc-badge--ok">Activa</span> : <span className="acc-badge acc-badge--off">Inactiva</span>) },
  ];

  return (
    <div className="acc-card">
      <div className="acc-card__head">
        <h2 className="acc-card__title">{config.title}</h2>
        {canConfigure && (
          <Button variant="outline" icon="plus" onClick={() => setEditing({})}>
            Agregar
          </Button>
        )}
      </div>
      {status === "loading" && <StateMessage icon="wallet" title="Cargando…" />}
      {status === "error" && <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />}
      {status === "ready" && data.length === 0 && <p className="acc-muted">Sin datos. Hoy no se usan: el negocio no cobra IVA ni practica retenciones.</p>}
      {status === "ready" && data.length > 0 && (
        <DataTable
          caption={config.title}
          columns={columns}
          rows={data}
          getRowKey={(rate) => rate.id}
          renderActions={canConfigure ? (rate) => (
            <RowActions>
              <RowAction icon="edit" label={`Editar ${rate.code}`} onClick={() => setEditing(rate)} />
            </RowActions>
          ) : undefined}
        />
      )}
      {editing && (
        <RateModal
          kind={kind}
          rate={editing}
          accounts={accounts}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
};

const UvtCard = ({ canConfigure }) => {
  const toast = useToast();
  const { data, status, error, reload } = useLoad(() => getUvt(), []);
  const [year, setYear] = useState(String(Number(todayInColombia().slice(0, 4))));
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const { message } = await saveUvt({ year: Number(year), value: Number(value), ...(notes.trim() && { notes: notes.trim() }) });
      toast.success(message ?? "UVT guardada.");
      setValue("");
      setNotes("");
      reload();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, "No se pudo guardar la UVT."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="acc-card">
      <h2 className="acc-card__title">UVT por año</h2>
      {status === "loading" && <StateMessage icon="wallet" title="Cargando…" />}
      {status === "error" && <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />}
      {status === "ready" &&
        (data.length === 0 ? (
          <p className="acc-muted">Sin valores. La UVT de cada año la fija la DIAN; hoy no se usa.</p>
        ) : (
          <ul className="acc-uvt">
            {data.map((item) => (
              <li key={item.year}>
                <strong>{item.year}</strong> {formatAmount(item.value)}
                {item.notes && <span className="acc-muted"> · {item.notes}</span>}
              </li>
            ))}
          </ul>
        ))}
      {canConfigure && (
        <form className="acc-uvt__form" onSubmit={submit}>
          <Field label="Año" type="number" required min="2000" max="2100" value={year} onChange={(event) => setYear(event.target.value)} />
          <Field label="Valor" type="number" required min="1" step="1" value={value} onChange={(event) => setValue(event.target.value)} />
          <Field label="Nota (opcional)" maxLength={255} value={notes} onChange={(event) => setNotes(event.target.value)} />
          <Button type="submit" icon="check" disabled={busy || !value}>
            Guardar
          </Button>
          {formError && (
            <p className="acc-error" role="alert">
              {formError}
            </p>
          )}
        </form>
      )}
    </div>
  );
};

/** Impuestos y UVT (Fase 66): nacen vacíos; hoy el negocio no cobra IVA ni practica retenciones. */
const Taxes = ({ can }) => {
  const canConfigure = can("accounting.configure");
  const accounts = useLoad(() => getAccounts({ postable: true, active: true }), []);
  return (
    <div className="acc-stack">
      <p className="acc-note">Hoy NexSuite no calcula IVA, ICA ni retenciones (el negocio es «no responsable de IVA», por confirmar). Estas tablas quedan listas para cuando el contador las active.</p>
      <UvtCard canConfigure={canConfigure} />
      <RatesCard kind="tax-rates" accounts={accounts.data ?? []} canConfigure={canConfigure} />
      <RatesCard kind="withholdings" accounts={accounts.data ?? []} canConfigure={canConfigure} />
    </div>
  );
};

export default Taxes;
