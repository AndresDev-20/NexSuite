import Field from "../../../components/forms/Field/Field";
import Icon from "../../../components/ui/Icon/Icon";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal, stripNonDigits } from "../../../utils/validators";
import { financierRulesOf, isFinancedMethod, paymentLabel } from "./paymentMethods";
import { financePercentOf, minDownOf, storeFeeOf } from "./surcharge";
import "./finance.css";

/*
 * Fase 87.5 (Carlos, 2026-12-20): «pagó con crédito, ADDI y efectivo… tiene que salir el recargo de cada financiera;
 * todo tiene que dar». Con varios medios de pago, cada financiera lleva lo suyo:
 *   su parte de la venta (lo que escribe el cajero) · su plazo · su % de recargo sobre su parte · su cobro de la tienda
 *   · su cuota inicial mínima sobre su parte (se paga hoy: el fiado no cuenta).
 * A la financiera se le cobra su parte + su cobro de la tienda + su recargo. El servidor hace la misma cuenta.
 */
const cents = (value) => Math.round(Number(value || 0) * 100);

/** Hay varias filas de pago y alguna es de financiera: cada una lleva su bloque. */
export const isMultiFinance = (payments) => payments.length > 1 && payments.some((payment) => isFinancedMethod(payment.method));

/** Lo de cada financiera (centavos), por key del pago, y las sumas. */
export const multiFinanceOf = (payments) => {
  const rows = new Map();
  let storeFee = 0;
  let surcharge = 0;
  let required = 0;
  payments.filter((payment) => isFinancedMethod(payment.method)).forEach((payment) => {
    const part = cents(payment.amount);
    const percent = financePercentOf(payment);
    const rowSurcharge = Math.round((part * percent) / 100);
    const fee = storeFeeOf(payment);
    const minimum = part > 0 ? minDownOf(payment.method, part) : 0;
    const owed = part + fee + rowSurcharge;
    const count = Number(payment.installments) || 0;
    // Valor de cada cuota sugerido (lo que paga la financiera / cuotas), por si el cajero no lo escribe
    const suggested = count > 0 && owed > 0 ? Math.ceil(owed / count / 100) : 0;
    rows.set(payment.key, { part, percent, surcharge: rowSurcharge, fee, minimum, owed, suggested });
    storeFee += fee;
    surcharge += rowSurcharge;
    required += minimum;
  });
  const today = payments.filter((payment) => !isFinancedMethod(payment.method) && payment.method !== "credito").reduce((sum, payment) => sum + cents(payment.amount), 0);
  return { rows, storeFee, surcharge, required, today };
};

/** Lo que falta para cobrar (plazos, cuotas y la cuota inicial mínima de todas). */
export const multiFinanceProblems = (payments, info) => {
  const problems = [];
  payments.filter((payment) => isFinancedMethod(payment.method)).forEach((payment) => {
    const name = paymentLabel(payment.method);
    const row = info.rows.get(payment.key);
    const allowed = (financierRulesOf(payment.method)?.rates ?? []).map((rate) => rate.installments);
    if (!(row?.part > 0)) problems.push(`Escribe la parte de la venta que paga ${name}.`);
    if (!(Number(payment.installments) > 0)) problems.push(`Elige el número de cuotas de ${name}.`);
    else if (allowed.length > 0 && !allowed.includes(Number(payment.installments))) problems.push(`${name} financia a ${allowed.join(", ")} cuotas.`);
  });
  if (info.required > info.today) {
    problems.push(`Cuota inicial mínima de las financieras: ${formatCurrency(info.required / 100)} (hoy se pagan ${formatCurrency(info.today / 100)}; el fiado no cuenta).`);
  }
  return problems;
};

/** El pago para el servidor: su parte + su cobro de la tienda, con su %, sus cuotas y su cobro. */
export const multiFinancePayload = (payment, row) => ({
  amount: (row.part + row.fee) / 100,
  surchargepercent: row.percent,
  installments: Number(payment.installments),
  installmentvalue: Number(payment.installmentvalue) > 0 ? Number(payment.installmentvalue) : row.suggested,
  ...(row.fee > 0 && { storefee: row.fee / 100 }),
});

/** El bloque de una financiera dentro de la fila de su pago. onChange(cambios del pago). */
export const FinancierRow = ({ payment, row, onChange }) => {
  const name = paymentLabel(payment.method);
  const rules = financierRulesOf(payment.method);
  const rates = rules?.rates ?? [];
  // Al cambiar las cuotas el % vuelve a salir solo (de la tabla)
  const setInstallments = (installments) => onChange({ installments, ...(rates.length > 0 && { surcharge: undefined }) });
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
          label="% recargo"
          inputMode="decimal"
          autoComplete="off"
          maxLength={6}
          hint="Sobre su parte"
          onInput={sanitizeDecimal}
          value={payment.surcharge ?? String(row.percent)}
          onChange={(event) => onChange({ surcharge: event.target.value })}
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
      </div>
      <p className="fin__rowsum" role="status">
        <span>
          Su parte <strong>{formatCurrency(row.part / 100)}</strong>
        </span>
        {row.fee > 0 && <span>+ cobro {formatCurrency(row.fee / 100)}</span>}
        <span>
          + recargo {row.percent.toLocaleString("es-CO")} % {formatCurrency(row.surcharge / 100)}
        </span>
        <span className="fin__rowsum-owed">
          <Icon name="wallet" /> {name} paga <strong key={row.owed}>{formatCurrency(row.owed / 100)}</strong>
        </span>
        {row.minimum > 0 && <span className="fin__rowsum-min">Inicial mín. {formatCurrency(row.minimum / 100)}</span>}
      </p>
    </div>
  );
};
