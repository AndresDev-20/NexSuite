import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Switch from "../../../components/forms/Switch/Switch";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import DataTable from "../../../components/tables/DataTable/DataTable";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency, toNumber } from "../../../utils/money";
import { todayInColombia } from "../../../utils/dates";
import { claroApi, LINE_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "./SectionState";

const KIND_OPTIONS = Object.entries(LINE_LABELS).map(([value, label]) => ({ value, label }));

const LineForm = ({ initial, onSubmit, onClose }) => {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const postpaid = form.kind === "linea_pospago" || form.kind === "portabilidad_pospago" || form.kind === "migracion_pre_pos";

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit({
        kind: form.kind,
        planname: form.planname || null,
        basiccharge: form.basiccharge === "" ? null : toNumber(form.basiccharge),
        commission: toNumber(form.commission),
        validfrom: form.validfrom,
        validto: form.validto || null,
        isactive: form.isactive,
        notes: form.notes || null,
      });
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar."));
      setBusy(false);
    }
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <div className="claro-form__grid">
        <Select label="Tipo" required options={KIND_OPTIONS} value={form.kind} onChange={set("kind")} />
        <Field label={postpaid ? "Plan" : "Plan (opcional)"} required={form.kind === "linea_pospago"} value={form.planname} onChange={set("planname")} placeholder="Ej.: Plan 30 GB" />
        {postpaid && <Field label="Cargo básico mensual" prefix="$" inputMode="decimal" value={form.basiccharge} onChange={set("basiccharge")} />}
        <Field label="Comisión que paga Claro" required prefix="$" inputMode="decimal" value={form.commission} onChange={set("commission")} />
        <Field label="Vigente desde" type="date" required value={form.validfrom} onChange={set("validfrom")} />
        <Field label="Vigente hasta" type="date" value={form.validto} onChange={set("validto")} />
        <Field className="claro-form__wide" label="Notas" value={form.notes} onChange={set("notes")} />
        <div className="claro-form__wide">
          <Switch label="Activa" checked={form.isactive} onChange={(checked) => setForm((current) => ({ ...current, isactive: checked }))} />
        </div>
      </div>
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="claro-form__actions">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
};

const LineRatesSection = ({ canManage }) => {
  const toast = useToast();
  const { data, loading, error, reload } = useLoad(() => claroApi.lineRates(), [], "No se pudieron cargar las comisiones de líneas.");
  const [editing, setEditing] = useState(null);

  if (!data) return <SectionState loading={loading} error={error} onRetry={reload} label="lista de comisiones de líneas" />;

  const save = async (body) => {
    if (editing.id) await claroApi.updateLineRate(editing.id, body);
    else await claroApi.createLineRate(body);
    toast.success("Comisión de línea guardada.");
    setEditing(null);
    reload({ silent: true });
  };

  const blank = { kind: "activacion_prepago", planname: "", basiccharge: "", commission: "", validfrom: todayInColombia(), validto: "", isactive: true, notes: "" };
  const columns = [
    {
      key: "kind",
      header: "Tipo",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{LINE_LABELS[row.kind]}</strong>
          {row.planname && <small>{row.planname}</small>}
        </span>
      ),
    },
    { key: "basic", header: "Cargo básico", align: "end", render: (row) => (row.basiccharge === null ? "—" : formatCurrency(row.basiccharge)) },
    { key: "commission", header: "Comisión Claro", align: "end", render: (row) => <strong>{formatCurrency(row.commission)}</strong> },
    { key: "valid", header: "Vigencia", render: (row) => `${row.validfrom}${row.validto ? ` a ${row.validto}` : " en adelante"}` },
    {
      key: "status",
      header: "Estado",
      render: (row) => <span className={`claro-badge ${row.isactive ? "claro-badge--ok" : "claro-badge--off"}`}>{row.isactive ? "Activa" : "Inactiva"}</span>,
    },
  ];

  return (
    <div className="claro-stack">
      <p className="claro-intro">
        Lo que paga Claro por cada <strong>línea</strong>: activación de SIM prepago, línea pospago según el plan, portabilidad (cuando el cliente se trae su número
        de otro operador) y migración de prepago a pospago. El Excel del distribuidor no trae estos valores: <strong>cárgalos cuando Claro los confirme</strong>.
        Mientras tanto cuentan como $0. La comisión por recargas se pone en Ajustes.
      </p>
      {canManage && (
        <div className="claro-toolbar claro-toolbar--end">
          <Button className="claro-toolbar__add" icon="plus" onClick={() => setEditing(blank)}>
            Nueva comisión de línea
          </Button>
        </div>
      )}
      {data.length === 0 ? (
        <StateMessage icon="phone" title="Aún no hay comisiones de líneas" text="Agrega lo que paga Claro por activación prepago, cada plan pospago y las portabilidades." />
      ) : (
        <DataTable
          caption="Comisiones de líneas Claro"
          columns={columns}
          rows={data}
          getRowKey={(row) => row.id}
          renderActions={
            canManage
              ? (row) => (
                  <RowActions>
                    <RowAction
                      icon="edit"
                      label={`Editar ${LINE_LABELS[row.kind]}`}
                      onClick={() =>
                        setEditing({
                          ...row,
                          planname: row.planname ?? "",
                          basiccharge: row.basiccharge === null ? "" : String(toNumber(row.basiccharge)),
                          commission: String(toNumber(row.commission)),
                          validto: row.validto ?? "",
                          notes: row.notes ?? "",
                        })
                      }
                    />
                  </RowActions>
                )
              : undefined
          }
        />
      )}
      <Modal open={Boolean(editing)} title={editing?.id ? "Editar comisión de línea" : "Nueva comisión de línea"} icon="phone" size="wide" onClose={() => setEditing(null)}>
        {editing && <LineForm initial={editing} onSubmit={save} onClose={() => setEditing(null)} />}
      </Modal>
    </div>
  );
};

export default LineRatesSection;
