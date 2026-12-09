import { useRef, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { RowAction } from "../../../components/tables/RowActions/RowActions";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { fetchPdf, printPdf } from "../../sales/sales/receipt";
import { claroApi, documentPath } from "../claroApi";
import { unitCodes } from "./format";

/** Imprimir el comprobante de un documento Claro en tirilla (80 mm) o en carta. kind: receipts | transfers | returns. */
export const PrintButtons = ({ kind, id, compact = false }) => {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const print = async (format) => {
    setBusy(format);
    try {
      printPdf(await fetchPdf(documentPath(kind, id), { format }));
    } catch (error) {
      toast.error(getErrorMessage(error, "No se pudo preparar el comprobante."));
    } finally {
      setBusy("");
    }
  };
  // En una tabla: botones de fila pequeños, como en el resto del sistema
  if (compact) {
    return (
      <>
        <RowAction icon="printer" text={busy === "tirilla" ? "…" : "Tirilla"} label="Imprimir tirilla" disabled={Boolean(busy)} onClick={() => print("tirilla")} />
        <RowAction icon="printer" text={busy === "carta" ? "…" : "Carta"} label="Imprimir en carta" disabled={Boolean(busy)} onClick={() => print("carta")} />
      </>
    );
  }
  return (
    <div className="claro-print">
      <Button variant="outline" icon="printer" disabled={Boolean(busy)} onClick={() => print("tirilla")}>
        {busy === "tirilla" ? "Preparando…" : "Tirilla"}
      </Button>
      <Button variant="outline" icon="printer" disabled={Boolean(busy)} onClick={() => print("carta")}>
        {busy === "carta" ? "Preparando…" : "Carta"}
      </Button>
    </div>
  );
};

/** Visto bueno animado: el círculo se dibuja y luego el chulo (sin animación si se pidió menos movimiento). */
export const DoneCheck = () => (
  <svg className="claro-check" viewBox="0 0 52 52" aria-hidden="true">
    <circle className="claro-check__circle" cx="26" cy="26" r="23" />
    <path className="claro-check__mark" d="M15 27 l7 7 l15 -16" />
  </svg>
);

/** Lo que queda después de guardar un documento: número, resumen y los botones para imprimir. */
export const DoneView = ({ title, number, lines, kind, id, onClose, onAnother, anotherLabel }) => (
  <div className="claro-done">
    <DoneCheck />
    <p className="claro-done__title">
      {title} <strong>{number}</strong>
    </p>
    <ul className="claro-done__lines">
      {lines.filter(Boolean).map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
    <p className="claro-form__note">Imprime el comprobante para firmarlo:</p>
    <PrintButtons kind={kind} id={id} />
    <div className="claro-form__actions">
      {onAnother && (
        <Button variant="outline" icon="plus" onClick={onAnother}>
          {anotherLabel}
        </Button>
      )}
      <Button onClick={onClose}>Listo</Button>
    </div>
  </div>
);

export const BranchSelect = ({ label = "Sucursal", value, onChange, options, hint, disabled }) => (
  <Select label={label} required placeholder="Elige la sucursal" options={options} value={value} onChange={(event) => onChange(event.target.value)} hint={hint} disabled={disabled} />
);

const clean = (value) => value.replace(/[\s-]/g, "").toUpperCase();

/**
 * Agrega unidades disponibles de una sucursal escaneando o escribiendo su IMEI o ICCID (Enter).
 * units: [{ id, imei, iccid, product }]. Avisa si el código no existe, no está disponible o ya se agregó.
 */
export const UnitScanner = ({ idbranch, units, onChange }) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  const add = async () => {
    const value = clean(code);
    if (!value) return;
    if (!idbranch) {
      setError("Primero elige la sucursal.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const found = await claroApi.units({ search: value, idbranch, limit: 10 });
      const unit = found.items.find((item) => [item.imei, item.imei2, item.iccid].includes(value));
      if (!unit) setError(`No hay ninguna unidad Claro con ${value} en esta sucursal.`);
      else if (unit.status !== "disponible") setError(`${value} no está disponible (${unit.status.replace("_", " ")}).`);
      else if (units.some((item) => item.id === unit.id)) setError(`${value} ya está en la lista.`);
      else {
        onChange([...units, unit]);
        setCode("");
      }
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo buscar la unidad."));
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  };

  return (
    <div className="claro-scanner">
      <div className="claro-scanner__input">
        <Field
          ref={input}
          label="IMEI o ICCID"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
          placeholder="Escanea o escribe y pulsa Enter"
          inputMode="numeric"
          error={error || undefined}
          autoComplete="off"
        />
        <Button variant="outline" icon="plus" onClick={add} disabled={busy || !code.trim()}>
          {busy ? "Buscando…" : "Agregar"}
        </Button>
      </div>
      {units.length > 0 && (
        <ol className="claro-unit-list" aria-label="Unidades agregadas">
          {units.map((unit) => (
            <li key={unit.id}>
              <span className="claro-cell">
                <strong>{unit.product?.name}</strong>
                <small>{unitCodes(unit)}</small>
              </span>
              <RowAction icon="trash" tone="danger" label={`Quitar ${unit.imei ?? unit.iccid}`} onClick={() => onChange(units.filter((item) => item.id !== unit.id))} />
            </li>
          ))}
        </ol>
      )}
      <p className="claro-form__note">{units.length === 1 ? "1 unidad" : `${units.length} unidades`} en la lista.</p>
    </div>
  );
};
