import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../../api/client";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import ConfirmDialog from "../../../components/feadback/ConfirmDialog/ConfirmDialog";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { unwrap } from "../../../utils/apiResponse";
import getErrorMessage from "../../../utils/getErrorMessage";
import { normalizeSerial } from "../stockCounts/countOptions";
import { getStatusLabel } from "./productUnitOptions";
import "./serialCheck.css";

/**
 * Fase 89 · «Inventariar» (idea de un vendedor): se pistolean los equipos de la tienda y la pantalla dice cuántos van y
 * cuáles faltan, con su IMEI y su producto. Es una revisión: no cambia existencias ni estados (eso es de la Toma física).
 * Lo pistoleado queda guardado en este equipo, por sucursal, hasta «Empezar de nuevo».
 */
const EMPTY = { scanned: [], extras: [] };
const keyOf = (branchId) => `nexsuite.serialCheck.${branchId}`;

const readProgress = (branchId) => {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(branchId)));
    return Array.isArray(saved?.scanned) && Array.isArray(saved?.extras) ? saved : EMPTY;
  } catch {
    return EMPTY;
  }
};

const matches = (unit, code) => normalizeSerial(unit.serial) === code || (unit.imei2 && normalizeSerial(unit.imei2) === code);

const UnitRows = ({ units, tag }) => (
  <ul className="serial-check__list">
    {units.map((unit) => (
      <li key={unit.id} className="serial-check__row">
        <span className="serial-check__product">
          <strong>{unit.product}</strong>
          <small>{unit.sku}</small>
        </span>
        <span className="serial-check__serial">
          {unit.serial}
          {unit.imei2 && <small>IMEI 2 {unit.imei2}</small>}
        </span>
        {tag(unit) && <span className="serial-check__tag">{tag(unit)}</span>}
      </li>
    ))}
  </ul>
);

const SerialCheckPanel = ({ branchId, branchName }) => {
  const toast = useToast();
  const [data, setData] = useState({ loading: true, error: "", units: [], away: [] });
  const [progress, setProgress] = useState(() => readProgress(branchId));
  const [scan, setScan] = useState("");
  const [message, setMessage] = useState(null); // { tone, text }
  const [restarting, setRestarting] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = unwrap(await api.get("/product-units/check", { params: { idbranch: branchId } }));
      setData({ loading: false, error: "", units: result.units, away: result.away });
    } catch (error) {
      setData((current) => ({ ...current, loading: false, error: getErrorMessage(error, "No se pudieron cargar las unidades.") }));
    }
  }, [branchId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    try {
      localStorage.setItem(keyOf(branchId), JSON.stringify(progress));
    } catch {
      // Sin almacenamiento: lo pistoleado vale mientras la pantalla esté abierta
    }
  }, [branchId, progress]);

  // Lo que se vendió o trasladó mientras tanto ya no está en units: deja de contar solo
  const done = useMemo(() => new Set(progress.scanned), [progress.scanned]);
  const missing = data.units.filter((unit) => !done.has(unit.id));
  const found = data.units.length - missing.length;
  const complete = data.units.length > 0 && missing.length === 0;

  const addExtra = (code, text) =>
    setProgress((current) => ({ ...current, extras: [{ code, text }, ...current.extras.filter((extra) => extra.code !== code)] }));

  /** No está disponible aquí: se busca en todas las sucursales del usuario para decir qué pasó con él. */
  const explain = async (code) => {
    setMessage({ tone: "error", text: `${code}: no está en la lista de esta sucursal. Buscando dónde está…` });
    let text = "No está registrado en tus sucursales.";
    try {
      const rows = unwrap(await api.get("/product-units", { params: { search: code } }));
      const unit = rows.find((row) => matches(row, code));
      if (unit) text = `${unit.product?.nameproduct ?? "Producto"}: en el sistema está «${getStatusLabel(unit.status)}» en ${unit.branch?.nameBranch ?? "otra sucursal"}.`;
    } catch (error) {
      text = `No se pudo buscar dónde está (${getErrorMessage(error, "sin conexión")}).`;
    }
    addExtra(code, text);
    setMessage({ tone: "error", text: `${code}: ${text}` });
  };

  const handleScan = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const code = normalizeSerial(scan);
    setScan("");
    if (!code) return;
    const unit = data.units.find((item) => matches(item, code));
    if (!unit) {
      explain(code);
      return;
    }
    if (done.has(unit.id)) {
      setMessage({ tone: "info", text: `${unit.product} · ${unit.serial}: ya lo habías pistoleado.` });
      return;
    }
    setProgress((current) => (current.scanned.includes(unit.id) ? current : { ...current, scanned: [...current.scanned, unit.id] }));
    setMessage({ tone: "ok", text: `${unit.product} · ${unit.serial}` });
  };

  const copyMissing = async () => {
    const lines = [`Faltan por pistolear en ${branchName}: ${missing.length} de ${data.units.length}`, ...missing.map((unit) => `• ${unit.product} · ${unit.serial}`)];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.success("Lista de faltantes copiada.");
    } catch {
      toast.error("No se pudo copiar la lista en este navegador.");
    }
  };

  if (data.loading) return <p role="status">Cargando las unidades de {branchName}…</p>;
  if (data.error && data.units.length === 0) {
    return (
      <StateMessage tone="error" icon="alert" title="No pudimos cargar las unidades" text={data.error}>
        <Button variant="outline" icon="refresh" onClick={load}>
          Reintentar
        </Button>
      </StateMessage>
    );
  }
  if (data.units.length === 0 && data.away.length === 0) {
    return <StateMessage icon="barcode" title="No hay unidades con serial en esta sucursal" text="Cuando entren equipos con IMEI o serial, aquí los puedes pistolear." />;
  }

  return (
    <div className="serial-check">
      <Field
        label="Pistolea el IMEI o serial"
        autoComplete="off"
        spellCheck={false}
        autoFocus
        placeholder="Escanea o escribe y presiona Enter"
        value={scan}
        onChange={(event) => setScan(event.target.value)}
        onKeyDown={handleScan}
      />
      {message && (
        <p className={`serial-check__message serial-check__message--${message.tone}`} role="status">
          {message.text}
        </p>
      )}

      <dl className="serial-check__totals">
        <div>
          <dt>En el sistema</dt>
          <dd>{data.units.length}</dd>
        </div>
        <div className="serial-check__total--ok">
          <dt>Pistoleadas</dt>
          <dd>{found}</dd>
        </div>
        <div className={missing.length > 0 ? "serial-check__total--missing" : "serial-check__total--ok"}>
          <dt>Faltan</dt>
          <dd>{missing.length}</dd>
        </div>
      </dl>
      <progress className="serial-check__bar" max={data.units.length || 1} value={found} aria-label="Avance del inventario" />
      {data.error && (
        <p className="serial-check__message serial-check__message--error" role="alert">
          No se pudo actualizar: {data.error}
        </p>
      )}

      <div className="serial-check__actions">
        <Button variant="outline" icon="refresh" onClick={load}>
          Actualizar
        </Button>
        <Button variant="outline" disabled={missing.length === 0} onClick={copyMissing}>
          Copiar faltantes
        </Button>
        <Button variant="outline" disabled={progress.scanned.length === 0 && progress.extras.length === 0} onClick={() => setRestarting(true)}>
          Empezar de nuevo
        </Button>
      </div>

      {complete ? (
        <p className="serial-check__complete" role="status">
          Todo cuadra: pistoleaste las {data.units.length} unidades que hay en el sistema.
        </p>
      ) : (
        missing.length > 0 && (
          <section>
            <h2 className="serial-check__title">Faltan por pistolear ({missing.length})</h2>
            <UnitRows units={missing} tag={(unit) => (unit.reserved ? "Apartada" : "")} />
          </section>
        )
      )}

      {progress.extras.length > 0 && (
        <section>
          <h2 className="serial-check__title">Pistoleadas que no deberían estar aquí ({progress.extras.length})</h2>
          <ul className="serial-check__list">
            {progress.extras.map((extra) => (
              <li key={extra.code} className="serial-check__row">
                <span className="serial-check__serial">{extra.code}</span>
                <span>{extra.text}</span>
                <button
                  type="button"
                  className="serial-check__remove"
                  onClick={() => setProgress((current) => ({ ...current, extras: current.extras.filter((item) => item.code !== extra.code) }))}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.away.length > 0 && (
        <section>
          <h2 className="serial-check__title">Están afuera, no las busques ({data.away.length})</h2>
          <UnitRows units={data.away} tag={(unit) => getStatusLabel(unit.status)} />
        </section>
      )}

      <p className="serial-check__note">
        Esto es una revisión: no cambia las existencias. Lo pistoleado queda guardado en este equipo. Para corregir el inventario usa Toma física.
      </p>

      <ConfirmDialog
        open={restarting}
        title="Empezar de nuevo"
        message="Se borra lo que llevas pistoleado en este equipo para esta sucursal."
        detail="Las existencias no cambian."
        confirmLabel="Empezar de nuevo"
        errorFallback="No se pudo empezar de nuevo."
        onConfirm={async () => {
          setProgress(EMPTY);
          setMessage(null);
          setRestarting(false);
          await load();
        }}
        onClose={() => setRestarting(false)}
      />
    </div>
  );
};

export default SerialCheckPanel;
