import Field from "../../../components/forms/Field/Field";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal, stripNonDigits } from "../../../utils/validators";
import { paymentLabel, surchargeOf, takesSurcharge } from "./paymentMethods";
import PaymentMethodSelect from "./PaymentMethodSelect";
import "./installments.css";
import "./surcharge.css";

/*
 * Recargo de las financieras (Fase 54.2, 2026-11-28): el cajero mete los pagos reales —lo que dio el cliente y el
 * crédito real con la financiera— y lo que pase del precio de la venta es el recargo. No es ganancia (la venta queda en
 * el precio) y tiene tope: el % de la financiera (Configuración → Medios de pago) sobre el precio. El servidor hace la
 * misma cuenta al cobrar. Antes (54 y 54.1) el % se le sumaba a lo de la financiera; así no cuadraba cuando el cliente
 * pagaba el recargo en efectivo.
 */
const cents = (value) => Math.round(Number(value || 0) * 100);

/**
 * El recargo de la venta según los pagos (todo en centavos). payments: los efectivos; total: el precio de la venta.
 * Devuelve { surcharge, over, percent, cap, names }: surcharge es lo que pasa del precio con una financiera (dentro del
 * tope); over, lo que pasa sin financiera o por encima del tope (no deja cobrar).
 */
export const realSurchargeOf = (payments, total, percentOverride = null) => {
  const paid = payments.reduce((sum, payment) => sum + cents(payment.amount), 0);
  const extra = paid - total;
  const financed = payments.filter((payment) => takesSurcharge(payment.method));
  // Fase 54.3: con el % que se puso en la venta por financiera; si no, el configurado en el medio
  const percent = financed.length === 0 ? 0 : percentOverride !== null ? percentOverride : Math.max(...financed.map((payment) => surchargeOf(payment.method)));
  const cap = Math.round((total * percent) / 100);
  const names = [...new Set(financed.map((payment) => paymentLabel(payment.method)))].join(" y ");
  if (extra <= 0) return { surcharge: 0, over: 0, percent, cap, names };
  if (financed.length > 0 && extra <= cap) return { surcharge: extra, over: 0, percent, cap, names };
  return { surcharge: 0, over: extra, percent, cap, names };
};

/** El problema de los pagos que pasan el precio (para la lista de «antes de cobrar»). */
export const overProblem = (info) => {
  if (info.over <= 0) return null;
  const over = formatCurrency(info.over / 100);
  if (!info.names) return `Los pagos pasan el total por ${over}.`;
  if (info.percent <= 0) return `Los pagos pasan el total por ${over}: ${info.names} no tiene % de recargo en Configuración → Medios de pago.`;
  return `Los pagos pasan el total por ${over}: el recargo de ${info.names} es máximo ${info.percent} % del precio (${formatCurrency(info.cap / 100)}).`;
};

/**
 * El valor de un pago. Con una financiera es el crédito real (si el crédito trae el recargo adentro, con el recargo);
 * con un solo pago por financiera también se puede cambiar. onChange(cambios del pago).
 */
export const PaymentAmountField = ({ payment, readOnly, onChange }) => (
  <Field
    label={takesSurcharge(payment.method) ? `Crédito con ${paymentLabel(payment.method)}` : "Valor"}
    inputMode="decimal"
    autoComplete="off"
    maxLength={12}
    readOnly={readOnly}
    onInput={sanitizeDecimal}
    value={payment.amount}
    hint={takesSurcharge(payment.method) && !readOnly ? "Lo que presta la financiera, tal cual" : undefined}
    onChange={(event) => onChange({ amount: event.target.value, custom: true })}
  />
);

/** El aviso del recargo debajo de los pagos: cuánto es, qué % del precio y que no es ganancia. */
export const RealSurchargeNote = ({ info, total }) =>
  info.surcharge > 0 ? (
    <p className="surcharge-field__total surcharge-note" role="status" key={info.surcharge}>
      Recargo de {info.names}: <strong>{formatCurrency(info.surcharge / 100)}</strong>
      <small>
        {total > 0 ? `${((info.surcharge * 100) / total).toLocaleString("es-CO", { maximumFractionDigits: 1 })} % del precio` : ""} · máximo {info.percent} % ({formatCurrency(info.cap / 100)}) · no es ganancia
      </small>
    </p>
  ) : null;

/** Filas del resumen: el recargo y el total que paga el cliente. surcharge y total en centavos. */
export const SurchargeTotals = ({ surcharge, total }) =>
  surcharge > 0 ? (
    <>
      <div className="surcharge-total__row">
        <dt>Recargo de financieras</dt>
        <dd>+ {formatCurrency(surcharge / 100)}</dd>
      </div>
      <div className="surcharge-total__row surcharge-total__row--grand">
        <dt>Total con recargo</dt>
        <dd key={surcharge}>{formatCurrency((total + surcharge) / 100)}</dd>
      </div>
    </>
  ) : null;

/*
 * Fase 54.3 (2026-11-28, reunión con Carlos): venta por una financiera con % y cuota inicial, como la hace él.
 * Precio $2.400.000 · Addi 10 % → recargo $240.000 (sobre el precio) → total $2.640.000 · cuota inicial $640.000 en
 * efectivo (entra a la caja) · Addi paga $2.000.000. La venta queda en el precio: la ganancia es precio − costo y el
 * recargo va aparte (no es ganancia).
 */

/** % de recargo de la venta por financiera: el que escribió el vendedor o, si no, el del medio. */
export const financePercentOf = (payment) => {
  if (payment.surcharge !== undefined && payment.surcharge !== "") return Math.min(Math.max(Number(payment.surcharge) || 0, 0), 100);
  return surchargeOf(payment.method);
};

/**
 * Los pagos de una venta por financiera con cuota inicial. total y todo en centavos. Devuelve { payments, percent,
 * surcharge, downCents, financed }: la cuota inicial (con su medio) y lo que paga la financiera (precio + recargo − cuota).
 */
export const financePayments = (payment, total, down) => {
  const percent = financePercentOf(payment);
  const surcharge = Math.round((total * percent) / 100);
  const downCents = Math.min(cents(down.amount), total + surcharge);
  const financed = total + surcharge - downCents;
  return {
    percent,
    surcharge,
    downCents,
    financed,
    payments: [
      ...(downCents > 0 ? [{ key: "down", method: down.method, amount: String(downCents / 100), received: down.received, reference: down.reference }] : []),
      { ...payment, amount: financed > 0 ? String(financed / 100) : "" },
    ],
  };
};

/**
 * 2026-12-11: número y valor de las cuotas de la financiera. Salen en la factura junto al pago y ya llenas en el acta
 * de financiamiento. 2026-12-14: obligatorios (el servidor también los exige).
 */
/** Lo que falta de las cuotas de la venta por financiera (para no dejar cobrar). */
export const financeInstallmentsProblems = (payment) => {
  const name = paymentLabel(payment.method);
  return [
    !(Number(payment.installments) > 0) && `Escribe el número de cuotas de ${name}.`,
    !(Number(payment.installmentvalue) > 0) && `Escribe el valor de cada cuota de ${name}.`,
  ].filter(Boolean);
};

export const financeInstallmentsPayload = (payment) => ({
  ...(Number(payment?.installments) > 0 && { financeinstallments: Number(payment.installments) }),
  ...(Number(payment?.installmentvalue) > 0 && { financeinstallmentvalue: Number(payment.installmentvalue) }),
});

/**
 * El bloque de la venta por financiera: % de recargo, cuota inicial (medio, valor, recibido o referencia), la
 * referencia de la financiera y las cuentas. methodControl: el selector del medio (para cambiarlo).
 */
export const FinancePanel = ({ payment, total, plan, down, onDownChange, onChange, methodControl }) => {
  const name = paymentLabel(payment.method);
  return (
    <section className="credit-panel finance-panel" aria-label={`Venta por ${name}`}>
      <header className="credit-panel__head">
        <div>
          <p className="credit-panel__title">Venta por {name}</p>
          <p className="credit-panel__meta">El recargo va sobre el precio y no es ganancia.</p>
        </div>
        {methodControl}
      </header>

      <div className="credit-panel__row">
        <Field
          label="% recargo"
          inputMode="decimal"
          autoComplete="off"
          maxLength={6}
          placeholder={String(surchargeOf(payment.method))}
          onInput={sanitizeDecimal}
          value={payment.surcharge ?? String(surchargeOf(payment.method))}
          onChange={(event) => onChange({ surcharge: event.target.value })}
        />
        <Field label={`Referencia de ${name}`} autoComplete="off" maxLength={100} placeholder="Nº del crédito" value={payment.reference} onChange={(event) => onChange({ reference: event.target.value })} />
      </div>

      <div className="credit-panel__row">
        <Field
          label="Número de cuotas"
          required
          inputMode="numeric"
          autoComplete="off"
          maxLength={3}
          placeholder="Ej: 6"
          onInput={stripNonDigits}
          value={payment.installments ?? ""}
          onChange={(event) => onChange({ installments: event.target.value })}
        />
        <Field
          label="Valor de cada cuota"
          prefix="$"
          inputMode="decimal"
          autoComplete="off"
          required
          maxLength={12}
          placeholder="0"
          hint="Obligatorio · sale en la factura y en el acta."
          onInput={sanitizeDecimal}
          value={payment.installmentvalue ?? ""}
          onChange={(event) => onChange({ installmentvalue: event.target.value })}
        />
      </div>

      <div className="credit-panel__step">
        <p className="credit-panel__step-title">
          Cuota inicial <span className="credit-panel__step-hint">lo que el cliente da hoy (entra a la caja)</span>
        </p>
        <div className="credit-panel__row">
          <PaymentMethodSelect use="pay" label="Medio" value={down.method} onChange={(event) => onDownChange({ ...down, method: event.target.value, received: "", reference: "" })} />
          <Field label="Valor" inputMode="decimal" autoComplete="off" maxLength={12} placeholder="0" onInput={sanitizeDecimal} value={down.amount} onChange={(event) => onDownChange({ ...down, amount: event.target.value })} />
          {down.method === "efectivo" ? (
            <Field label="Recibido" inputMode="decimal" autoComplete="off" maxLength={12} placeholder="Con cuánto paga" onInput={sanitizeDecimal} value={down.received} onChange={(event) => onDownChange({ ...down, received: event.target.value })} />
          ) : (
            <Field label="Referencia" autoComplete="off" maxLength={100} placeholder="Nº de la transacción" value={down.reference} onChange={(event) => onDownChange({ ...down, reference: event.target.value })} />
          )}
        </div>
      </div>

      <dl className="finance-panel__sums">
        <div>
          <dt>Precio (la venta)</dt>
          <dd>{formatCurrency(total / 100)}</dd>
        </div>
        <div>
          <dt>Recargo {plan.percent} % · no es ganancia</dt>
          <dd>+ {formatCurrency(plan.surcharge / 100)}</dd>
        </div>
        <div>
          <dt>Total con recargo</dt>
          <dd>{formatCurrency((total + plan.surcharge) / 100)}</dd>
        </div>
        {plan.downCents > 0 && (
          <div>
            <dt>Cuota inicial</dt>
            <dd>− {formatCurrency(plan.downCents / 100)}</dd>
          </div>
        )}
        <div className="finance-panel__owed">
          <dt>{name} paga</dt>
          <dd key={plan.financed}>{formatCurrency(plan.financed / 100)}</dd>
        </div>
      </dl>
    </section>
  );
};
