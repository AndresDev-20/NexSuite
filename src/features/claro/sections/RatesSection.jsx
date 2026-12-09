import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Modal from "../../../components/feadback/Modal/Modal";
import useToast from "../../../components/feadback/Toast/useToast";
import { RowAction } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency, toNumber } from "../../../utils/money";
import { todayInColombia } from "../../../utils/dates";
import { claroApi, RATE_HELP, RATE_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "./SectionState";
import RatesImportForm from "./RatesImportForm";

const KINDS = ["reconocimiento", "kit_financiado", "acelerador"];

const isActive = (table, today) => table.validfrom <= today && (!table.validto || table.validto >= today);
const range = (row) =>
  row.maxprice === null || row.maxprice === undefined
    ? `Desde ${formatCurrency(row.minprice)}`
    : `${formatCurrency(row.minprice)} – ${formatCurrency(row.maxprice)}`;

const RatesTable = ({ table }) => (
  <table className="claro-rates">
    <thead>
      <tr>
        <th>Precio antes de IVA</th>
        <th className="claro-rates__num">{table.kind === "acelerador" ? "Cumple meta" : "Paga"}</th>
        {table.kind === "acelerador" && <th className="claro-rates__num">No cumple</th>}
      </tr>
    </thead>
    <tbody>
      {table.rows.map((row) => (
        <tr key={row.id ?? row.minprice}>
          <td>{range(row)}</td>
          <td className="claro-rates__num">{formatCurrency(row.value)}</td>
          {table.kind === "acelerador" && <td className="claro-rates__num">{formatCurrency(row.valuenotmet)}</td>}
        </tr>
      ))}
    </tbody>
  </table>
);

const blankRow = { minprice: "", maxprice: "", value: "", valuenotmet: "" };

const RateForm = ({ initial, onSubmit, onClose }) => {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const accelerator = form.kind === "acelerador";

  const setRow = (index, key, value) =>
    setForm((current) => ({ ...current, rows: current.rows.map((row, at) => (at === index ? { ...row, [key]: value } : row)) }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const rows = form.rows
        .filter((row) => row.minprice !== "" || row.value !== "")
        .map((row) => ({
          minprice: toNumber(row.minprice),
          maxprice: row.maxprice === "" || row.maxprice === null ? null : toNumber(row.maxprice),
          value: toNumber(row.value),
          ...(accelerator && { valuenotmet: toNumber(row.valuenotmet) }),
        }));
      await onSubmit({ name: form.name, validfrom: form.validfrom, validto: form.validto || null, notes: form.notes || null, rows });
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar la tabla."));
      setBusy(false);
    }
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <div className="claro-form__grid">
        <Field className="claro-form__wide" label="Nombre" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Field label="Vigente desde" type="date" required value={form.validfrom} onChange={(e) => setForm({ ...form, validfrom: e.target.value })} />
        <Field label="Vigente hasta" type="date" value={form.validto ?? ""} onChange={(e) => setForm({ ...form, validto: e.target.value })} hint="Vacío: sin fecha de fin." />
      </div>

      <p className="claro-form__note">Deja el «Hasta» del último tramo vacío para «en adelante». Lo ya vendido no cambia aunque edites la tabla.</p>
      <div className="claro-rows">
        <div className="claro-rows__head" aria-hidden="true">
          <span>Desde ($)</span>
          <span>Hasta ($)</span>
          <span>{accelerator ? "Cumple ($)" : "Paga ($)"}</span>
          {accelerator && <span>No cumple ($)</span>}
          <span />
        </div>
        {form.rows.map((row, index) => (
          <div className={`claro-rows__row ${accelerator ? "claro-rows__row--wide" : ""}`} key={index}>
            <Field label={`Tramo ${index + 1}: desde`} inputMode="decimal" value={row.minprice} onChange={(e) => setRow(index, "minprice", e.target.value)} />
            <Field label="Hasta" inputMode="decimal" value={row.maxprice ?? ""} onChange={(e) => setRow(index, "maxprice", e.target.value)} />
            <Field label={accelerator ? "Cumple" : "Paga"} inputMode="decimal" value={row.value} onChange={(e) => setRow(index, "value", e.target.value)} />
            {accelerator && <Field label="No cumple" inputMode="decimal" value={row.valuenotmet ?? ""} onChange={(e) => setRow(index, "valuenotmet", e.target.value)} />}
            <RowAction icon="trash" tone="danger" label={`Quitar tramo ${index + 1}`} onClick={() => setForm({ ...form, rows: form.rows.filter((_, at) => at !== index) })} />
          </div>
        ))}
        <Button variant="outline" icon="plus" onClick={() => setForm({ ...form, rows: [...form.rows, { ...blankRow }] })}>
          Agregar tramo
        </Button>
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
          {busy ? "Guardando…" : "Guardar tabla"}
        </Button>
      </div>
    </form>
  );
};

const toFormRows = (rows) =>
  rows.map((row) => ({
    minprice: String(toNumber(row.minprice)),
    maxprice: row.maxprice === null ? "" : String(toNumber(row.maxprice)),
    value: String(toNumber(row.value)),
    valuenotmet: row.valuenotmet === null ? "" : String(toNumber(row.valuenotmet)),
  }));

const RatesSection = ({ canManage }) => {
  const toast = useToast();
  const today = todayInColombia();
  const { data, loading, error, reload } = useLoad(() => claroApi.rateTables(), [], "No se pudieron cargar las tablas de comisión.");
  const [editing, setEditing] = useState(null);
  const [importing, setImporting] = useState(false);

  if (!data) return <SectionState loading={loading} error={error} onRetry={reload} label="tabla de comisiones" />;

  const save = async (body) => {
    if (editing.id) await claroApi.updateRateTable(editing.id, body);
    else await claroApi.createRateTable({ ...body, kind: editing.kind });
    toast.success(editing.id ? "Tabla actualizada. Lo ya vendido no cambia." : "Nueva vigencia creada.");
    setEditing(null);
    reload({ silent: true });
  };

  return (
    <div className="claro-stack">
      <p className="claro-intro">
        Tablas del distribuidor por <strong>rango de precio antes de IVA</strong>. Vienen del Excel de Recarga Móvil (diciembre de 2026). Si Claro cambia los
        valores, crea una <strong>nueva vigencia</strong> o importa el Excel del mes nuevo: cada venta usa la tabla de su fecha.
      </p>
      {canManage && (
        <div className="claro-toolbar">
          <Button icon="upload" onClick={() => setImporting(true)}>
            Importar el Excel de un mes nuevo
          </Button>
        </div>
      )}
      {KINDS.map((kind) => {
        const tables = data.filter((table) => table.kind === kind);
        const current = tables.find((table) => isActive(table, today));
        const others = tables.filter((table) => table !== current);
        return (
          <article className="claro-panel" key={kind}>
            <header className="claro-panel__header">
              <div>
                <h2 className="claro-panel__title">{RATE_LABELS[kind]}</h2>
                <p className="claro-panel__text">{RATE_HELP[kind]}</p>
              </div>
              {canManage && (
                <div className="claro-panel__actions">
                  {current && (
                    <Button variant="outline" icon="edit" onClick={() => setEditing({ ...current, rows: toFormRows(current.rows) })}>
                      Editar tramos
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    icon="plus"
                    onClick={() =>
                      setEditing({ kind, name: current?.name ?? RATE_LABELS[kind], validfrom: today, validto: "", notes: "", rows: current ? toFormRows(current.rows) : [{ ...blankRow }] })
                    }
                  >
                    Nueva vigencia
                  </Button>
                </div>
              )}
            </header>
            {current ? (
              <>
                <p className="claro-panel__meta">
                  Vigente desde {current.validfrom}
                  {current.validto ? ` hasta ${current.validto}` : ""} · {current.name}
                </p>
                <RatesTable table={current} />
              </>
            ) : (
              <p className="claro-panel__empty">No hay una tabla vigente hoy: las ventas de este tipo quedarían en $0.</p>
            )}
            {others.length > 0 && (
              <details className="claro-panel__history">
                <summary>Otras vigencias ({others.length})</summary>
                {others.map((table) => (
                  <div key={table.id} className="claro-panel__past">
                    <p className="claro-panel__meta">
                      {table.name} · desde {table.validfrom}
                      {table.validto ? ` hasta ${table.validto}` : ""}
                      {table.validfrom > today ? " · empieza más adelante" : ""}
                      {canManage && (
                        <button type="button" className="claro-link" onClick={() => setEditing({ ...table, rows: toFormRows(table.rows) })}>
                          Editar
                        </button>
                      )}
                    </p>
                    <RatesTable table={table} />
                  </div>
                ))}
              </details>
            )}
          </article>
        );
      })}

      <Modal open={importing} title="Importar las tablas de un mes nuevo" subtitle="Desde el Excel del distribuidor" icon="upload" size="wide" onClose={() => setImporting(false)}>
        {importing && (
          <RatesImportForm
            onClose={() => setImporting(false)}
            onSaved={(result) => {
              toast.success(`Se guardaron ${result.summary}.`);
              setImporting(false);
              reload({ silent: true });
            }}
          />
        )}
      </Modal>
      <Modal
        open={Boolean(editing)}
        title={editing?.id ? `Editar: ${RATE_LABELS[editing.kind]}` : `Nueva vigencia: ${RATE_LABELS[editing?.kind] ?? ""}`}
        icon="ticket"
        size="wide"
        onClose={() => setEditing(null)}
      >
        {editing && <RateForm initial={editing} onSubmit={save} onClose={() => setEditing(null)} />}
      </Modal>
    </div>
  );
};

export default RatesSection;
