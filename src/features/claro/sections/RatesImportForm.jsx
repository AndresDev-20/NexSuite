import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { claroApi } from "../claroApi";
import { monthName } from "../closing/month";
import Field from "../../../components/forms/Field/Field";

const STATUS = {
  nueva: ["Nueva", "claro-badge--info"],
  igual: ["Igual a la vigente", "claro-badge--ok"],
  cambia: ["Cambia", "claro-badge--warn"],
};

/** El mes siguiente al actual: lo normal es cargar las tablas antes de que empiece. */
const nextMonth = () => {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

const range = (row) => (row.maxprice === null ? `Desde ${formatCurrency(row.minprice)}` : `${formatCurrency(row.minprice)} – ${formatCurrency(row.maxprice)}`);

/** Tramos del Excel, marcando el valor que cambia frente a la tabla vigente. */
const Tramos = ({ table }) => {
  const before = new Map((table.current?.rows ?? []).map((row) => [row.minprice, row]));
  const accelerator = table.kind === "acelerador";
  return (
    <div className="claro-table-wrap">
      <table className="claro-mini-table claro-mini-table--numbers">
        <thead>
          <tr>
            <th>Precio antes de IVA</th>
            <th>{accelerator ? "Cumple" : "Paga"}</th>
            {accelerator && <th>No cumple</th>}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => {
            const old = before.get(row.minprice);
            const changed = (key) => table.current && (!old || Number(old[key] ?? 0) !== Number(row[key] ?? 0));
            const cell = (key) => (
              <td className={changed(key) ? "claro-import__changed" : undefined}>
                {formatCurrency(row[key] ?? 0)}
                {changed(key) && old && <small> antes {formatCurrency(old[key] ?? 0)}</small>}
              </td>
            );
            return (
              <tr key={row.minprice}>
                <td>{range(row)}</td>
                {cell("value")}
                {accelerator && cell("valuenotmet")}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

/**
 * Importar las tablas de un mes nuevo (C6): se sube el Excel con el formato del «Maestro de comisiones» del distribuidor,
 * se ve qué trae y qué cambia frente a lo vigente, y se guarda lo elegido con vigencia desde el 1 del mes.
 */
const RatesImportForm = ({ onSaved, onClose }) => {
  const [month, setMonth] = useState(nextMonth);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [tables, setTables] = useState(new Set());
  const [brands, setBrands] = useState(new Set());
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const read = async (chosen, chosenMonth = month) => {
    setFile(chosen);
    setPreview(null);
    setError("");
    if (!chosen) return;
    setBusy("read");
    try {
      const data = await claroApi.previewRatesImport(chosen, chosenMonth);
      setPreview(data);
      setTables(new Set(data.tables.filter((table) => table.status !== "igual").map((table) => table.kind)));
      setBrands(new Set(data.brands.map((entry) => entry.brand)));
      setReplace(false);
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo leer el Excel."));
    } finally {
      setBusy("");
    }
  };

  const toggle = (set, setter, value) => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    setter(next);
  };

  const existing = preview?.brands.filter((entry) => brands.has(entry.brand) && entry.existing > 0) ?? [];

  const submit = async (event) => {
    event.preventDefault();
    if (tables.size === 0 && brands.size === 0) return setError("Elige al menos una tabla o una marca.");
    if (existing.length > 0 && !replace) return setError("Algunas marcas ya tienen incentivos en ese mes: marca «Reemplazar» o quítalas.");
    setBusy("save");
    setError("");
    try {
      const result = await claroApi.importRates(file, { month, tables: [...tables].join(","), brands: [...brands].join(","), replace: String(replace) });
      onSaved(result);
    } catch (err) {
      setError(getErrorMessage(err, "No se pudieron guardar las tablas."));
      setBusy("");
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <p className="claro-form__note">
        Sube el Excel del distribuidor con el mismo formato del «Maestro de comisiones» (hojas Parametros_Claro, Aceleradores_Contado, Claro_Kit_Financiado y una por
        marca). Lo ya vendido no cambia: cada venta guarda los valores con los que se vendió.
      </p>
      <div className="claro-form__grid">
        <Field
          label="Mes de las tablas"
          type="month"
          value={month}
          onChange={(event) => {
            if (!event.target.value) return;
            setMonth(event.target.value);
            if (file) read(file, event.target.value);
          }}
        />
        <label className="claro-file">
          <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => read(event.target.files?.[0] ?? null)} />
          <span>{file ? file.name : "Elegir el archivo (.xlsx)"}</span>
        </label>
      </div>
      {busy === "read" && <p className="claro-form__note">Leyendo el Excel…</p>}

      {preview && (
        <div className="claro-import">
          <p className="claro-form__note">
            Vigencia desde el 1 de {monthName(month)}.{preview.ignored.length > 0 && ` Hojas que no son tablas: ${preview.ignored.join(", ")}.`}
          </p>
          {preview.tables.map((table) => (
            <details key={table.kind} className="claro-import__item" open={table.status === "cambia"}>
              <summary>
                <label className="claro-pick" onClick={(event) => event.stopPropagation()}>
                  <input type="checkbox" checked={tables.has(table.kind)} onChange={() => toggle(tables, setTables, table.kind)} />
                  <strong>{table.label}</strong>
                </label>
                <span className="claro-import__meta">
                  Hoja «{table.sheet}» · {table.rows.length} tramos
                </span>
                <span className={`claro-badge ${STATUS[table.status][1]}`}>{STATUS[table.status][0]}</span>
              </summary>
              <Tramos table={table} />
            </details>
          ))}
          {preview.brands.map((entry) => (
            <details key={entry.brand} className="claro-import__item">
              <summary>
                <label className="claro-pick" onClick={(event) => event.stopPropagation()}>
                  <input type="checkbox" checked={brands.has(entry.brand)} onChange={() => toggle(brands, setBrands, entry.brand)} />
                  <strong>Incentivos {entry.brand}</strong>
                </label>
                <span className="claro-import__meta">
                  {entry.items.length} {entry.items.length === 1 ? "referencia" : "referencias"}
                  {entry.existing > 0 ? ` · ya hay ${entry.existing} en ese mes` : ""}
                </span>
                <span className={`claro-badge ${entry.existing ? "claro-badge--warn" : "claro-badge--info"}`}>{entry.existing ? "Ya tiene" : "Nueva"}</span>
              </summary>
              <div className="claro-table-wrap">
                <table className="claro-mini-table claro-mini-table--numbers">
                  <thead>
                    <tr>
                      <th>Referencia</th>
                      <th>Base</th>
                      <th>Extra</th>
                      <th>Total</th>
                      <th>Promotor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entry.items.map((item) => (
                      <tr key={item.reference}>
                        <td>{item.reference}</td>
                        <td>{formatCurrency(item.base)}</td>
                        <td>{formatCurrency(item.extra)}</td>
                        <td>{formatCurrency(item.total)}</td>
                        <td>{formatCurrency(item.promoter)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
          {existing.length > 0 && (
            <label className="claro-pick">
              <input type="checkbox" checked={replace} onChange={(event) => setReplace(event.target.checked)} />
              Reemplazar los incentivos que ya hay de {existing.map((entry) => entry.brand).join(", ")} en {monthName(month)}
            </label>
          )}
          {preview.problems.length > 0 && (
            <ul className="claro-import__problems">
              {preview.problems.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={Boolean(busy)}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={!preview || Boolean(busy) || (tables.size === 0 && brands.size === 0)}>
          {busy === "save" ? "Guardando…" : "Guardar lo elegido"}
        </Button>
      </FormActions>
    </form>
  );
};

export default RatesImportForm;
