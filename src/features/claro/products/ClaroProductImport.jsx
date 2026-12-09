import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { claroApi, MODALITY_LABELS } from "../claroApi";
import { DoneCheck } from "../inventory/shared";
import "./claroProductImport.css";

const ACTIONS = {
  crear: ["Nuevo", "claro-badge--info"],
  actualizar: ["Se actualiza", "claro-badge--warn"],
  igual: ["Igual", "claro-badge--ok"],
};
const KINDS = { equipo: "Equipo", sim: "SIM", kit: "Kit" };
const count = (value) => Number(value).toLocaleString("es-CO");

/**
 * Importar productos Claro desde Excel: se descarga la plantilla del sistema, se llena y se sube. Primero se revisa
 * (qué es nuevo, qué se actualiza y qué tiene errores) y luego se guarda de un solo golpe.
 */
const ClaroProductImport = ({ onDone, onClose }) => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  const download = async () => {
    setBusy("template");
    setError("");
    try {
      await claroApi.downloadProductTemplate();
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo descargar la plantilla."));
    } finally {
      setBusy("");
    }
  };

  const read = async (chosen) => {
    setFile(chosen);
    setPreview(null);
    setError("");
    if (!chosen) return;
    setBusy("read");
    try {
      setPreview(await claroApi.previewProductsImport(chosen));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo leer el Excel."));
    } finally {
      setBusy("");
    }
  };

  const save = async () => {
    setBusy("save");
    setError("");
    try {
      const result = await claroApi.importProducts(file);
      setDone(result);
      onDone?.(result);
    } catch (err) {
      setError(getErrorMessage(err, "No se pudieron guardar los productos."));
    } finally {
      setBusy("");
    }
  };

  if (done) {
    return (
      <div className="claro-done">
        <DoneCheck />
        <p className="claro-done__title">{done.message ?? "Productos guardados."}</p>
        {done.data.totals.errors > 0 && (
          <p className="claro-form__note">
            {done.data.totals.errors === 1 ? "1 fila con error no se guardó" : `${count(done.data.totals.errors)} filas con error no se guardaron`}: corrígelas en el
            Excel y vuelve a subirlo; lo que ya quedó bien saldrá como «Igual».
          </p>
        )}
        <p className="claro-form__note">Las unidades (IMEI / ICCID) se registran en Claro → Entradas.</p>
        <div className="claro-form__actions">
          <Button onClick={onClose}>Listo</Button>
        </div>
      </div>
    );
  }

  const totals = preview?.totals;
  const toSave = totals ? totals.create + totals.update : 0;

  return (
    <div className="claro-form claro-pimport">
      <ol className="claro-pimport__steps">
        <li className="claro-pimport__step">
          <span className="claro-pimport__num">1</span>
          <div>
            <strong>Descarga la plantilla</strong>
            <p>Excel con las columnas del sistema: Tipo, Marca, Referencia, Nombre, Precio, IVA, Modalidad y Notas. Tipo y Modalidad traen lista para elegir.</p>
          </div>
          <Button variant="outline" icon="download" disabled={busy === "template"} onClick={download}>
            {busy === "template" ? "Descargando…" : "Plantilla"}
          </Button>
        </li>
        <li className="claro-pimport__step">
          <span className="claro-pimport__num">2</span>
          <div>
            <strong>Llénala y súbela</strong>
            <p>Una fila por producto, hasta 20.000. Si la marca y la referencia ya existen, se actualizan sus datos.</p>
          </div>
          <label className={`claro-pimport__file ${file ? "is-chosen" : ""}`.trim()}>
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(event) => {
                read(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
            <Icon name="upload" />
            <span>{file ? file.name : "Elegir el Excel (.xlsx)"}</span>
          </label>
        </li>
      </ol>

      {busy === "read" && (
        <p className="claro-pimport__reading">
          <span className="claro-pimport__spinner" aria-hidden="true" /> Revisando el Excel…
        </p>
      )}
      {error && <p className="claro-form__error">{error}</p>}

      {preview && (
        <section className="claro-pimport__result" aria-label="Revisión del Excel">
          <dl className="claro-pimport__totals">
            <div className="is-new">
              <dt>Nuevos</dt>
              <dd>{count(totals.create)}</dd>
            </div>
            <div className="is-update">
              <dt>Se actualizan</dt>
              <dd>{count(totals.update)}</dd>
            </div>
            <div className="is-same">
              <dt>Iguales</dt>
              <dd>{count(totals.same)}</dd>
            </div>
            <div className={totals.errors > 0 ? "is-error" : "is-same"}>
              <dt>Con errores</dt>
              <dd>{count(totals.errors)}</dd>
            </div>
          </dl>
          {preview.warnings.map((warning) => (
            <p key={warning} className="claro-form__note">
              {warning}
            </p>
          ))}

          {preview.errors.length > 0 && (
            <details className="claro-pimport__box claro-pimport__box--error" open>
              <summary>
                Filas con errores: no se guardan ({count(totals.errors)}
                {totals.errors > preview.errors.length ? `, se muestran ${preview.errors.length}` : ""})
              </summary>
              <div className="claro-table-wrap">
                <table className="claro-mini-table">
                  <thead>
                    <tr>
                      <th>Fila</th>
                      <th>Producto</th>
                      <th>Qué corregir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.errors.map((row) => (
                      <tr key={row.row}>
                        <td>{row.row}</td>
                        <td>{[row.brand, row.reference].filter(Boolean).join(" · ") || "—"}</td>
                        <td>{row.errors.join(" ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          {preview.rows.length > 0 && (
            <details className="claro-pimport__box" open={preview.errors.length === 0}>
              <summary>
                Productos del Excel
                {totals.rows - totals.errors > preview.rows.length ? ` (se muestran los primeros ${preview.rows.length})` : ""}
              </summary>
              <div className="claro-table-wrap">
                <table className="claro-mini-table">
                  <thead>
                    <tr>
                      <th>Fila</th>
                      <th>Producto</th>
                      <th>Tipo</th>
                      <th>Precio</th>
                      <th>Modalidad</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row) => (
                      <tr key={row.row}>
                        <td>{row.row}</td>
                        <td>
                          <span className="claro-cell">
                            <strong>{row.name}</strong>
                            <small>
                              {row.brand} · {row.reference}
                              {row.code ? ` · ${row.code}` : ""}
                            </small>
                          </span>
                        </td>
                        <td>{KINDS[row.kind] ?? "—"}</td>
                        <td>
                          {formatCurrency(row.saleprice)}
                          {row.before !== null && Number(row.before) !== Number(row.saleprice) && <small> antes {formatCurrency(row.before)}</small>}
                        </td>
                        <td>{MODALITY_LABELS[row.modality] ?? "—"}</td>
                        <td>
                          <span className={`claro-badge ${ACTIONS[row.action][1]}`}>{ACTIONS[row.action][0]}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </section>
      )}

      <div className="claro-form__actions">
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button icon="upload" disabled={!preview || toSave === 0 || busy !== ""} onClick={save}>
          {busy === "save" ? "Guardando…" : toSave > 0 ? `Importar ${count(toSave)} ${toSave === 1 ? "producto" : "productos"}` : "Importar"}
        </Button>
      </div>
    </div>
  );
};

export default ClaroProductImport;
