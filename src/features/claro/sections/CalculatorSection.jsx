import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency, toNumber } from "../../../utils/money";
import { todayInColombia } from "../../../utils/dates";
import { claroApi } from "../claroApi";

const GOAL_OPTIONS = [
  { value: "pendiente", label: "Aún no se sabe (se cuenta «no cumple»)" },
  { value: "cumple", label: "Cumple la meta" },
  { value: "no_cumple", label: "No cumple la meta" },
];
const ACCELERATOR_STATUS = { provisional: "provisional, hasta cerrar el mes", cumple: "cumple la meta", no_cumple: "no cumple la meta", no_aplica: "no aplica (financiado)" };

/**
 * La misma calculadora del Excel de Recarga Móvil: precio, tipo de operación, meta y referencia →
 * reconocimiento + acelerador + incentivo de marca. Con el costo, muestra lo que queda.
 */
const CalculatorSection = ({ canSeeCosts }) => {
  const [form, setForm] = useState({ price: "", vatrate: "19", withVat: "si", operation: "contado", goal: "pendiente", brand: "", reference: "", cost: "", date: todayInColombia() });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const price = toNumber(form.price);
      setResult(
        await claroApi.calculate({
          ...(form.withVat === "si" ? { price, vatrate: toNumber(form.vatrate) } : { priceBeforeVat: price }),
          operation: form.operation,
          goal: form.operation === "contado" ? form.goal : undefined,
          brand: form.brand || undefined,
          reference: form.reference || undefined,
          date: form.date,
        })
      );
    } catch (err) {
      setResult(null);
      setError(getErrorMessage(err, "No se pudo calcular."));
    } finally {
      setBusy(false);
    }
  };

  const cost = toNumber(form.cost);
  const margin = result ? toNumber(result.priceBeforeVat) - cost : 0;
  const profit = result ? margin + toNumber(result.expectedIncome) : 0;

  return (
    <div className="claro-calculator">
      <form className="claro-form claro-calculator__form" onSubmit={submit}>
        <p className="claro-intro">Escribe los datos de una venta para ver cuánto pagarían Claro y la marca, con las tablas vigentes en esa fecha.</p>
        <div className="claro-form__grid">
          <Field label="Precio" required prefix="$" inputMode="decimal" value={form.price} onChange={set("price")} data-autofocus />
          <Select
            label="El precio…"
            options={[
              { value: "si", label: "incluye IVA" },
              { value: "no", label: "es antes de IVA" },
            ]}
            value={form.withVat}
            onChange={set("withVat")}
          />
          {form.withVat === "si" && <Field label="IVA (%)" inputMode="decimal" value={form.vatrate} onChange={set("vatrate")} />}
          <Select
            label="Tipo de operación"
            options={[
              { value: "contado", label: "Contado" },
              { value: "financiado", label: "Financiado" },
            ]}
            value={form.operation}
            onChange={set("operation")}
          />
          {form.operation === "contado" && <Select label="Meta de contado del mes" options={GOAL_OPTIONS} value={form.goal} onChange={set("goal")} />}
          <Field label="Marca" value={form.brand} onChange={set("brand")} placeholder="HONOR, Xiaomi…" />
          <Field className="claro-form__wide" label="Referencia exacta" value={form.reference} onChange={set("reference")} />
          {canSeeCosts && <Field label="Costo del equipo" prefix="$" inputMode="decimal" value={form.cost} onChange={set("cost")} hint="Opcional: para ver cuánto queda." />}
          <Field label="Fecha de la venta" type="date" value={form.date} onChange={set("date")} />
        </div>
        {error && (
          <p className="claro-form__error" role="alert">
            {error}
          </p>
        )}
        <div className="claro-form__actions">
          <Button type="submit" icon="sparkles" disabled={busy || !form.price}>
            {busy ? "Calculando…" : "Calcular"}
          </Button>
        </div>
      </form>

      <section className="claro-result" aria-live="polite">
        {!result ? (
          <p className="claro-result__empty">Aquí aparece el resultado.</p>
        ) : (
          <>
            <p className="claro-result__label">Claro y la marca pagan</p>
            <p className="claro-result__total">{formatCurrency(result.expectedIncome)}</p>
            <dl className="claro-result__lines">
              <div>
                <dt>Precio antes de IVA</dt>
                <dd>{formatCurrency(result.priceBeforeVat)}</dd>
              </div>
              <div>
                <dt>{result.recognitionTable === "kit_financiado" ? "Bonificación financiado" : "Reconocimiento Claro"}</dt>
                <dd>{formatCurrency(result.recognition)}</dd>
              </div>
              <div>
                <dt>Acelerador de contado · {ACCELERATOR_STATUS[result.acceleratorStatus]}</dt>
                <dd>{formatCurrency(result.accelerator)}</dd>
              </div>
              <div>
                <dt>Incentivo de marca{result.incentiveFound ? "" : " · referencia no encontrada este mes"}</dt>
                <dd>{formatCurrency(result.brandIncentive)}</dd>
              </div>
              {toNumber(result.promoter) > 0 && (
                <div>
                  <dt>Incentivo promotor (para el vendedor)</dt>
                  <dd>{formatCurrency(result.promoter)}</dd>
                </div>
              )}
              {canSeeCosts && cost > 0 && (
                <>
                  <div>
                    <dt>Margen del equipo (precio antes de IVA − costo)</dt>
                    <dd className={margin < 0 ? "claro-preview__loss" : "claro-preview__gain"}>{formatCurrency(margin)}</dd>
                  </div>
                  <div className="claro-result__profit">
                    <dt>Queda en total (sin la comisión del vendedor)</dt>
                    <dd className={profit < 0 ? "claro-preview__loss" : "claro-preview__gain"}>{formatCurrency(profit)}</dd>
                  </div>
                </>
              )}
            </dl>
            <p className="claro-result__note">
              Tablas usadas: {[result.tables.reconocimiento, result.tables.kit_financiado, result.tables.acelerador].filter(Boolean).map((table) => table.name).join(" · ") || "ninguna vigente"}.
            </p>
          </>
        )}
      </section>
    </div>
  );
};

export default CalculatorSection;
