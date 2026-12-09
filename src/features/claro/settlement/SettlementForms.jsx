import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { claroApi } from "../claroApi";
import { CashSource, MonthField } from "../closing/closingShared";
import { monthName } from "../closing/month";

const ErrorLine = ({ error }) =>
  error ? (
    <p className="claro-form__error" role="alert">
      {error}
    </p>
  ) : null;

/** Nueva liquidación: de qué mes son las ventas y el soporte del distribuidor. */
export const NewSettlementForm = ({ month: initialMonth, onCreated, onClose }) => {
  const [form, setForm] = useState({ month: initialMonth, reference: "", receivedat: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onCreated(
        await claroApi.createSettlement({
          month: form.month,
          reference: form.reference.trim() || null,
          receivedat: form.receivedat || null,
          notes: form.notes.trim() || null,
        })
      );
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo crear la liquidación."));
      setBusy(false);
    }
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <p className="claro-form__note">
        Trae una línea por cada venta Claro del mes que todavía tiene algo por liquidar, con lo que se espera recibir. Luego llenas lo que pagó el distribuidor, a mano o con su Excel.
      </p>
      <div className="claro-form__grid claro-form__grid--two">
        <MonthField label="Mes de las ventas" value={form.month} onChange={(value) => setForm((current) => ({ ...current, month: value }))} />
        <Field label="Fecha de la liquidación (opcional)" type="date" value={form.receivedat} onChange={set("receivedat")} />
      </div>
      <Field label="Número o soporte del distribuidor (opcional)" maxLength={60} placeholder="Ej.: LQ-2026-11 o el asunto del correo" value={form.reference} onChange={set("reference")} />
      <Field label="Notas (opcional)" maxLength={500} value={form.notes} onChange={set("notes")} />
      <ErrorLine error={error} />
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="plus" disabled={busy}>
          {busy ? "Creando…" : `Liquidar ${monthName(form.month)}`}
        </Button>
      </FormActions>
    </form>
  );
};

const FIELD_LABELS = {
  code: "IMEI, ICCID o número de la línea",
  amount: "Valor pagado",
  note: "Detalle (opcional)",
};

/** Cargar el Excel del distribuidor: se lee, se eligen las columnas y se cargan las filas en el borrador. */
export const ExcelForm = ({ settlement, onImported, onClose }) => {
  const [file, setFile] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [columns, setColumns] = useState({ code: "", amount: "", note: "" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const read = async (chosen) => {
    setFile(chosen);
    setSheet(null);
    setError("");
    if (!chosen) return;
    setBusy("read");
    try {
      const data = await claroApi.readSettlementExcel(chosen);
      setSheet(data);
      setColumns({ code: String(data.guess.code ?? ""), amount: String(data.guess.amount ?? ""), note: String(data.guess.note ?? "") });
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo leer el Excel."));
    } finally {
      setBusy("");
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!columns.code || !columns.amount) return setError("Elige la columna del código y la del valor pagado.");
    setBusy("import");
    setError("");
    try {
      onImported(
        await claroApi.importSettlement(settlement.id, file, { code: columns.code, amount: columns.amount, ...(columns.note && { note: columns.note }) })
      );
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo cargar el Excel."));
      setBusy("");
    }
    return undefined;
  };

  const options = (sheet?.headers ?? []).map((header) => ({ value: String(header.column), label: header.title }));
  const preview = (sheet?.rows ?? []).slice(0, 6);

  return (
    <form className="claro-form" onSubmit={submit}>
      <p className="claro-form__note">
        Sube el Excel que mandó {settlement.distributor.replace(/\.$/, "")}. Cada fila se busca por IMEI, ICCID o número de línea; si una venta viene en varias filas, se suman.
      </p>
      <label className="claro-file">
        <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => read(event.target.files?.[0] ?? null)} />
        <span>{file ? file.name : "Elegir el archivo (.xlsx)"}</span>
      </label>
      {busy === "read" && <p className="claro-form__note">Leyendo el Excel…</p>}
      {sheet && (
        <>
          <p className="claro-form__note">
            Hoja «{sheet.sheet}» · títulos en la fila {sheet.headerRow} · {sheet.rows.length} filas con datos.
          </p>
          <div className="claro-form__grid">
            {Object.entries(FIELD_LABELS).map(([key, label]) => (
              <Select
                key={key}
                label={label}
                required={key !== "note"}
                placeholder={key === "note" ? "Ninguna" : "Elige la columna"}
                options={options}
                value={columns[key]}
                onChange={(event) => setColumns((current) => ({ ...current, [key]: event.target.value }))}
              />
            ))}
          </div>
          <div className="claro-table-wrap">
            <table className="claro-mini-table">
              <thead>
                <tr>
                  <th>Fila</th>
                  <th>Código</th>
                  <th>Valor</th>
                  {columns.note && <th>Detalle</th>}
                </tr>
              </thead>
              <tbody>
                {preview.map((row) => (
                  <tr key={row.row}>
                    <td>{row.row}</td>
                    <td>{row.values[columns.code] || "—"}</td>
                    <td>{row.values[columns.amount] || "—"}</td>
                    {columns.note && <td>{row.values[columns.note] || "—"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <ErrorLine error={error} />
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={Boolean(busy)}>
          Cancelar
        </Button>
        <Button type="submit" icon="download" disabled={!sheet || Boolean(busy)}>
          {busy === "import" ? "Cargando…" : `Cargar ${sheet?.rows.length ?? 0} filas`}
        </Button>
      </FormActions>
    </form>
  );
};

/** Agregar a mano una venta Claro (de este mes o de otro, por ejemplo un reverso). */
export const AddSaleForm = ({ taken, onAdd, onClose }) => {
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const search = async (event) => {
    event.preventDefault();
    if (q.trim().length < 3) return setError("Escribe al menos 3 caracteres.");
    setBusy(true);
    setError("");
    try {
      setResults(await claroApi.searchSettlementItems(q.trim()));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo buscar."));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <div className="claro-form">
      <form className="claro-search-row" onSubmit={search}>
        <Field label="IMEI, ICCID, número de línea o número de venta" value={q} onChange={(event) => setQ(event.target.value)} autoFocus />
        <Button type="submit" icon="search" disabled={busy}>
          {busy ? "Buscando…" : "Buscar"}
        </Button>
      </form>
      <ErrorLine error={error} />
      {results && results.length === 0 && <p className="claro-form__note">No se encontró ninguna venta Claro con eso.</p>}
      {results?.length > 0 && (
        <ul className="claro-payouts">
          {results.map((row) => (
            <li key={row.idsaleitem}>
              <span className="claro-cell">
                <strong>
                  {row.item.sale} · {row.description}
                </strong>
                <small>
                  {row.item.codes || "—"} · {row.item.branch} · {monthName(String(row.item.date).slice(0, 7))}
                </small>
              </span>
              <span className="claro-cell claro-cell--end">
                <strong>{formatCurrency(row.expected)}</strong>
                <small>por liquidar</small>
              </span>
              {taken.has(row.idsaleitem) ? (
                <span className="claro-badge">Ya está</span>
              ) : (
                <Button variant="outline" icon="plus" onClick={() => onAdd(row.idsaleitem)}>
                  Agregar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <FormActions>
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      </FormActions>
    </div>
  );
};

/** Confirmar: a dónde entra el dinero. */
export const ConfirmForm = ({ settlement, onConfirmed, onClose }) => {
  const paid = settlement.totals.paid;
  const [cash, setCash] = useState({ source: paid > 0 ? "caja" : "fuera", idsession: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (cash.source === "caja" && !cash.idsession) return setError("Elige la caja a la que entra el efectivo.");
    setBusy(true);
    setError("");
    try {
      onConfirmed(await claroApi.confirmSettlement(settlement.id, { destination: cash.source, ...(cash.source === "caja" && { idsession: Number(cash.idsession) }) }));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo confirmar la liquidación."));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <dl className="claro-kpis claro-kpis--compact">
        <div>
          <dt>Esperado</dt>
          <dd>{formatCurrency(settlement.totals.expected)}</dd>
        </div>
        <div>
          <dt>Pagó el distribuidor</dt>
          <dd>{formatCurrency(paid)}</dd>
        </div>
        <div>
          <dt>Diferencia</dt>
          <dd className={settlement.totals.difference < 0 ? "claro-negative" : undefined}>{formatCurrency(settlement.totals.difference)}</dd>
        </div>
      </dl>
      <p className="claro-form__note">
        Al confirmar, lo pagado reemplaza a lo esperado en la ganancia Claro de cada venta y la liquidación ya no se cambia. Un error se corrige con otra liquidación.
      </p>
      {paid > 0 ? <CashSource value={cash} onChange={setCash} incoming /> : <p className="claro-warning">Lo pagado no es mayor que $0: no entra dinero a ninguna caja.</p>}
      <ErrorLine error={error} />
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Confirmando…" : "Confirmar liquidación"}
        </Button>
      </FormActions>
    </form>
  );
};
