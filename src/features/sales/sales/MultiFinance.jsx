import Field from "../../../components/forms/Field/Field";
import Icon from "../../../components/ui/Icon/Icon";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal, stripNonDigits } from "../../../utils/validators";
import { financierRulesOf, isFinancedMethod, paymentLabel } from "./paymentMethods";
import { defaultPercentOf, minDownOf, storeFeeOf } from "./surcharge";
import "./finance.css";

/*
 * Fase 87.5 (Carlos, 2026-12-20): fiado + varias financieras + efectivo en una venta, cada financiera con su plazo,
 * sus cuotas, su cobro de la tienda y su cuota inicial mínima (se paga hoy: el fiado no cuenta).
 * Fase 87.6 (Carlos, 2026-12-20): «el 12 % en 958 daría 1.073.000». El recargo es UNO SOLO para la venta y va sobre
 * TODO el precio (empieza con el más alto de las financieras y se puede cambiar). En cada financiera se escribe el
 * cupo que usa (lo que paga, ya con su parte del recargo y su cobro de la tienda):
 *   total = precio + precio × % + cobros de la tienda, y los pagos deben sumar eso.
 * El servidor hace la misma cuenta: lo que pase del precio es el recargo, con tope del % sobre el precio.
 */
const cents = (value) => Math.round(Number(value || 0) * 100);

/** Hay varias filas de pago y alguna es de financiera: cada una lleva su bloque. */
export const isMultiFinance = (payments) => payments.length > 1 && payments.some((payment) => isFinancedMethod(payment.method));

/**
 * Lo de cada financiera (centavos), por key del pago, y las sumas. price: el precio de la venta (sin recargo ni
 * cobros); percentText: el % que escribió el cajero ("" = el que sale solo).
 */
export const multiFinanceOf = (payments, price, percentText = "") => {
  const financed = payments.filter((payment) => isFinancedMethod(payment.method));
  const autoPercent = Math.max(0, ...financed.map((payment) => Number(defaultPercentOf(payment)) || 0));
  const typed = percentText !== undefined && percentText !== null && String(percentText).trim() !== "";
  const percent = typed ? Math.min(Math.max(Number(percentText) || 0, 0), 100) : autoPercent;
  const surcharge = Math.round((price * percent) / 100);
  // El recargo lo pagan las financieras, repartido según lo que pone cada una (sin su cobro de la tienda)
  const nets = financed.map((payment) => Math.max(cents(payment.amount) - storeFeeOf(payment), 0));
  const netTotal = nets.reduce((sum, value) => sum + value, 0);
  const rows = new Map();
  let storeFee = 0;
  let required = 0;
  let left = surcharge;
  financed.forEach((payment, index) => {
    const cupo = cents(payment.amount);
    const fee = storeFeeOf(payment);
    const share = netTotal <= 0 ? 0 : index === financed.length - 1 ? left : Math.round((surcharge * nets[index]) / netTotal);
    left -= share;
    // Su parte del precio: el cupo sin su cobro y sin su parte del recargo
    const part = Math.max(nets[index] - share, 0);
    const minimum = part > 0 ? minDownOf(payment.method, part) : 0;
    const count = Number(payment.installments) || 0;
    // Valor de cada cuota sugerido (el cupo / cuotas), por si el cajero no lo escribe
    const suggested = count > 0 && cupo > 0 ? Math.ceil(cupo / count / 100) : 0;
    rows.set(payment.key, { cupo, fee, share, part, minimum, suggested });
    storeFee += fee;
    required += minimum;
  });
  const today = payments.filter((payment) => !isFinancedMethod(payment.method) && payment.method !== "credito").reduce((sum, payment) => sum + cents(payment.amount), 0);
  const names = [...new Set(financed.map((payment) => paymentLabel(payment.method)))].join(" y ");
  return { rows, storeFee, surcharge, percent, autoPercent, typed, required, today, price, names };
};

/** Lo que falta para cobrar (cupos, plazos, cobros y la cuota inicial mínima de todas). */
export const multiFinanceProblems = (payments, info) => {
  const problems = [];
  payments.filter((payment) => isFinancedMethod(payment.method)).forEach((payment) => {
    const name = paymentLabel(payment.method);
    const row = info.rows.get(payment.key);
    const allowed = (financierRulesOf(payment.method)?.rates ?? []).map((rate) => rate.installments);
    if (!(row?.cupo > 0)) problems.push(`Escribe el cupo que usa ${name}.`);
    else if (row.fee >= row.cupo) problems.push(`${name}: el cobro de la tienda no puede ser todo su cupo.`);
    if (!(Number(payment.installments) > 0)) problems.push(`Elige el número de cuotas de ${name}.`);
    else if (allowed.length > 0 && !allowed.includes(Number(payment.installments))) problems.push(`${name} financia a ${allowed.join(", ")} cuotas.`);
  });
  if (info.required > info.today) {
    problems.push(`Cuota inicial mínima de las financieras: ${formatCurrency(info.required / 100)} (hoy se pagan ${formatCurrency(info.today / 100)}; el fiado no cuenta).`);
  }
  return problems;
};

/** Lo que va en el pago de cada financiera además del cupo (amount): sus cuotas y su cobro de la tienda. */
export const multiFinancePayload = (payment, row) => ({
  installments: Number(payment.installments),
  installmentvalue: Number(payment.installmentvalue) > 0 ? Number(payment.installmentvalue) : row.suggested,
  ...(row.fee > 0 && { storefee: row.fee / 100 }),
});

/** El % de la venta (uno solo, sobre todo el precio) y la cuenta del total. */
export const MultiFinanceSummary = ({ info, value, onChange }) => {
  const total = info.price + info.surcharge + info.storeFee;
  return (
    <section className="fin fin--row fin--sum" aria-label="Recargo de la venta">
      {/* 2026-12-20: el % arriba y el desglose en filas, como con una sola financiera (antes iba todo de lado y se veía feo) */}
      <div className="fin__sum-percent">
        <Field
          label="% de recargo de la venta"
          inputMode="decimal"
          autoComplete="off"
          maxLength={6}
          placeholder={String(info.autoPercent)}
          hint={`Sobre todo el precio. Sale solo el más alto de ${info.names} (${info.autoPercent.toLocaleString("es-CO")} %); cámbialo si es otro.`}
          onInput={sanitizeDecimal}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      <div className="fin__summary">
        <dl className="fin__sums">
          <div>
            <dt>Precio (la venta)</dt>
            <dd>{formatCurrency(info.price / 100)}</dd>
          </div>
          <div>
            <dt>Recargo {info.percent.toLocaleString("es-CO")} % · no es ganancia</dt>
            <dd key={info.surcharge}>+ {formatCurrency(info.surcharge / 100)}</dd>
          </div>
          {info.storeFee > 0 && (
            <div className="fin__sums-gain">
              <dt>Cobros de la tienda · ganancia</dt>
              <dd key={info.storeFee}>+ {formatCurrency(info.storeFee / 100)}</dd>
            </div>
          )}
          <div className="fin__sums-total">
            <dt>Paga el cliente</dt>
            <dd key={total}>{formatCurrency(total / 100)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
};

/** El bloque de una financiera dentro de la fila de su pago. onChange(cambios del pago). */
export const FinancierRow = ({ payment, row, onChange }) => {
  const name = paymentLabel(payment.method);
  const rules = financierRulesOf(payment.method);
  const rates = rules?.rates ?? [];
  const setInstallments = (installments) => onChange({ installments });
  return (
    <div className="fin fin--row" aria-label={`Lo de ${name}`}>
      {rates.length > 0 && (
        <div className="fin__terms" role="group" aria-label={`Plazos de ${name}`}>
          {rates.map((rate) => {
            const on = Number(payment.installments) === rate.installments;
            return (
              <button key={rate.installments} type="button" className={`fin__term ${on ? "is-on" : ""}`.trim()} aria-pressed={on} onClick={() => setInstallments(String(rate.installments))}>
                <strong>{rate.installments}</strong>
                <span>cuotas</span>
                <small>{Number(rate.percent).toLocaleString("es-CO")} %</small>
              </button>
            );
          })}
        </div>
      )}
      <div className="fin__row fin__row--4">
        <Field label="Cuotas" required inputMode="numeric" autoComplete="off" maxLength={3} placeholder="Ej: 6" onInput={stripNonDigits} value={payment.installments ?? ""} onChange={(event) => setInstallments(event.target.value)} />
        <Field
          label="Valor de la cuota"
          prefix="$"
          inputMode="decimal"
          autoComplete="off"
          maxLength={12}
          placeholder={row.suggested > 0 ? String(row.suggested) : "0"}
          hint={row.suggested > 0 && !payment.installmentvalue ? "Sugerido; cámbialo si es otro" : undefined}
          onInput={sanitizeDecimal}
          value={payment.installmentvalue ?? ""}
          onChange={(event) => onChange({ installmentvalue: event.target.value })}
        />
        <Field
          label="Cobro de la tienda"
          prefix="$"
          inputMode="decimal"
          autoComplete="off"
          maxLength={12}
          placeholder="0"
          onInput={sanitizeDecimal}
          value={payment.storefee ?? (Number(rules?.storefee) > 0 ? String(rules.storefee) : "")}
          onChange={(event) => onChange({ storefee: event.target.value })}
        />
        {/* La referencia del crédito va aquí, con lo demás de la financiera (no suelta al lado del medio) */}
        <Field
          label={`Referencia de ${name}`}
          autoComplete="off"
          maxLength={100}
          placeholder="Nº del crédito"
          value={payment.reference ?? ""}
          onChange={(event) => onChange({ reference: event.target.value })}
        />
      </div>
      <p className="fin__rowsum" role="status">
        <span>
          Del precio <strong>{formatCurrency(row.part / 100)}</strong>
        </span>
        <span>+ recargo {formatCurrency(row.share / 100)}</span>
        {row.fee > 0 && <span>+ cobro {formatCurrency(row.fee / 100)}</span>}
        <span className="fin__rowsum-owed">
          <Icon name="wallet" /> {name} paga <strong key={row.cupo}>{formatCurrency(row.cupo / 100)}</strong>
        </span>
        {row.minimum > 0 && <span className="fin__rowsum-min">Inicial mín. {formatCurrency(row.minimum / 100)}</span>}
      </p>
    </div>
  );
};
