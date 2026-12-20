import Field from "../../../components/forms/Field/Field";
import Icon from "../../../components/ui/Icon/Icon";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal, stripNonDigits } from "../../../utils/validators";
import { financierRulesOf, paymentLabel, surchargeOf, takesSurcharge } from "./paymentMethods";
import PaymentMethodSelect from "./PaymentMethodSelect";
import "./installments.css";
import "./surcharge.css";
import "./finance.css";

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
export const realSurchargeOf = (payments, total, percentOverride = null, priceBase = total) => {
  const paid = payments.reduce((sum, payment) => sum + cents(payment.amount), 0);
  const extra = paid - total;
  const financed = payments.filter((payment) => takesSurcharge(payment.method));
  // Fase 54.3: con el % que se puso en la venta por financiera; si no, el configurado en el medio
  const percent = financed.length === 0 ? 0 : percentOverride !== null ? percentOverride : Math.max(...financed.map((payment) => surchargeOf(payment.method)));
  // Fase 86: el tope va sobre el precio (sin el cobro de la tienda)
  const cap = Math.round((priceBase * percent) / 100);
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

/** Fase 85: el % de la tabla de la financiera para ese número de cuotas (null si no tiene tabla o no está). */
const ratePercentOf = (method, installments) => financierRulesOf(method)?.rates.find((rate) => rate.installments === Number(installments))?.percent ?? null;

/** % que sale solo: el de la tabla según las cuotas o, si no, el del medio. */
export const defaultPercentOf = (payment) => ratePercentOf(payment.method, payment.installments) ?? surchargeOf(payment.method);

/** % de recargo de la venta por financiera: el que escribió el vendedor o, si no, el que sale solo. */
export const financePercentOf = (payment) => {
  if (payment.surcharge !== undefined && payment.surcharge !== "") return Math.min(Math.max(Number(payment.surcharge) || 0, 0), 100);
  return defaultPercentOf(payment);
};

/** Fase 85: cuota inicial mínima de la financiera (centavos): la mayor entre el % del precio y el valor fijo. */
export const minDownOf = (method, total) => {
  const rules = financierRulesOf(method);
  if (!rules) return 0;
  return Math.max(Math.round((total * rules.mindownpercent) / 100), cents(rules.mindownamount));
};

/** Fase 85: lo que no cumple las reglas de la financiera (plazos y cuota inicial). total y plan en centavos. */
export const financeRulesProblems = (payment, total, plan) => {
  const rules = financierRulesOf(payment.method);
  if (!rules) return [];
  const allowed = rules.rates.map((rate) => rate.installments);
  const minimum = minDownOf(payment.method, total);
  return [
    allowed.length > 0 && Number(payment.installments) > 0 && !allowed.includes(Number(payment.installments)) && `${rules.name} financia a ${allowed.join(", ")} cuotas.`,
    minimum > 0 && plan.downCents < minimum && `${rules.name} pide una cuota inicial de mínimo ${formatCurrency(minimum / 100)}.`,
  ].filter(Boolean);
};

/**
 * Los pagos de una venta por financiera con cuota inicial. total y todo en centavos. Devuelve { payments, percent,
 * surcharge, downCents, financed }: la cuota inicial (con su medio) y lo que paga la financiera (precio + recargo − cuota).
 */
/** Fase 86: cobro de la tienda de la venta por financiera (centavos): el escrito o, si no, el de la financiera. */
export const storeFeeOf = (payment) => {
  if (payment.storefee !== undefined && payment.storefee !== "") return Math.max(cents(payment.storefee), 0);
  return cents(financierRulesOf(payment.method)?.storefee ?? 0);
};

export const financePayments = (payment, total, down) => {
  const percent = financePercentOf(payment);
  const surcharge = Math.round((total * percent) / 100);
  // Fase 86: el cobro de la tienda suma a la venta (el recargo sigue sobre el precio)
  const storeFee = storeFeeOf(payment);
  const downCents = Math.min(cents(down.amount), total + storeFee + surcharge);
  const financed = total + storeFee + surcharge - downCents;
  return {
    percent,
    surcharge,
    storeFee,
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
 * El bloque de la venta por financiera (rediseño Fase 86): 1) plazo (los plazos de la financiera como botones, número
 * y valor de las cuotas), 2) recargo y cobro de la tienda, 3) cuota inicial (con su mínimo), y el desglose con la
 * barra de quién paga qué. methodControl: el selector del medio (para cambiarlo).
 */
export const FinancePanel = ({ payment, total, plan, down, onDownChange, onChange, methodControl }) => {
  const name = paymentLabel(payment.method);
  // Fase 85: los plazos de la financiera y su cuota inicial mínima
  const rules = financierRulesOf(payment.method);
  const rates = rules?.rates ?? [];
  const minimum = minDownOf(payment.method, total);
  const autoPercent = defaultPercentOf(payment);
  const ratePercent = ratePercentOf(payment.method, payment.installments);
  // Al cambiar las cuotas, el % vuelve a salir solo (de la tabla)
  const setInstallments = (installments) => onChange({ installments, ...(rates.length > 0 && { surcharge: undefined }) });
  const charged = total + plan.storeFee + plan.surcharge;
  const downShare = charged > 0 ? Math.min((plan.downCents * 100) / charged, 100) : 0;
  const short = minimum > 0 && plan.downCents < minimum;
  const minShare = charged > 0 ? Math.min((minimum * 100) / charged, 100) : 0;

  return (
    <section className="fin" aria-label={`Venta por ${name}`}>
      <header className="fin__head">
        <span className="fin__badge" aria-hidden="true">
          <Icon name="wallet" />
        </span>
        <div className="fin__titles">
          <p className="fin__title">Venta por {name}</p>
          <p className="fin__meta">
            {rates.length > 0 ? `${rates.length} ${rates.length === 1 ? "plazo" : "plazos"}` : "Cualquier número de cuotas"}
            {minimum > 0 && ` · inicial mín. ${formatCurrency(minimum / 100)}`}
          </p>
        </div>
        <div className="fin__method">{methodControl}</div>
      </header>

      <div className="fin__step" style={{ "--d": 1 }}>
        <p className="fin__step-title">
          <span className="fin__num">1</span> Plazo
        </p>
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
        <div className="fin__row">
          <Field label="Número de cuotas" required inputMode="numeric" autoComplete="off" maxLength={3} placeholder="Ej: 6" onInput={stripNonDigits} value={payment.installments ?? ""} onChange={(event) => setInstallments(event.target.value)} />
          <Field
            label="Valor de cada cuota"
            prefix="$"
            inputMode="decimal"
            autoComplete="off"
            required
            maxLength={12}
            placeholder="0"
            hint="Sale en la factura y en el acta."
            onInput={sanitizeDecimal}
            value={payment.installmentvalue ?? ""}
            onChange={(event) => onChange({ installmentvalue: event.target.value })}
          />
        </div>
      </div>

      <div className="fin__step" style={{ "--d": 2 }}>
        <p className="fin__step-title">
          <span className="fin__num">2</span> Recargo y cobro
        </p>
        <div className="fin__row fin__row--3">
          <Field
            label="% recargo"
            inputMode="decimal"
            autoComplete="off"
            maxLength={6}
            placeholder={String(autoPercent)}
            hint={rates.length > 0 ? (ratePercent !== null ? `El de ${payment.installments} cuotas` : "Sale solo con las cuotas") : "No es ganancia"}
            onInput={sanitizeDecimal}
            value={payment.surcharge ?? String(autoPercent)}
            onChange={(event) => onChange({ surcharge: event.target.value })}
          />
          <Field
            label="Cobro de la tienda"
            prefix="$"
            inputMode="decimal"
            autoComplete="off"
            maxLength={12}
            placeholder="0"
            hint="Opcional · sí es ganancia"
            onInput={sanitizeDecimal}
            value={payment.storefee ?? (Number(rules?.storefee) > 0 ? String(rules.storefee) : "")}
            onChange={(event) => onChange({ storefee: event.target.value })}
          />
          <Field label={`Referencia de ${name}`} autoComplete="off" maxLength={100} placeholder="Nº del crédito" value={payment.reference} onChange={(event) => onChange({ reference: event.target.value })} />
        </div>
      </div>

      <div className="fin__step" style={{ "--d": 3 }}>
        <p className="fin__step-title">
          <span className="fin__num">3</span> Cuota inicial <small>lo que el cliente da hoy (entra a la caja)</small>
          {minimum > 0 && (
            <span className={`fin__min ${short ? "is-short" : "is-ok"}`.trim()}>
              <Icon name={short ? "alert" : "check"} /> {short ? `Mínimo ${formatCurrency(minimum / 100)}` : "Cumple el mínimo"}
            </span>
          )}
        </p>
        <div className="fin__row fin__row--3">
          <PaymentMethodSelect use="pay" label="Medio" value={down.method} onChange={(event) => onDownChange({ ...down, method: event.target.value, received: "", reference: "" })} />
          <Field label="Valor" prefix="$" inputMode="decimal" autoComplete="off" maxLength={12} placeholder="0" onInput={sanitizeDecimal} value={down.amount} onChange={(event) => onDownChange({ ...down, amount: event.target.value })} />
          {down.method === "efectivo" ? (
            <Field label="Recibido" prefix="$" inputMode="decimal" autoComplete="off" maxLength={12} placeholder="Con cuánto paga" onInput={sanitizeDecimal} value={down.received} onChange={(event) => onDownChange({ ...down, received: event.target.value })} />
          ) : (
            <Field label="Referencia" autoComplete="off" maxLength={100} placeholder="Nº de la transacción" value={down.reference} onChange={(event) => onDownChange({ ...down, reference: event.target.value })} />
          )}
        </div>
      </div>

      <div className="fin__summary" style={{ "--d": 4 }}>
        <div className="fin__bar" aria-hidden="true">
          <span className="fin__bar-down" style={{ width: `${downShare}%` }} />
          <span className="fin__bar-financed" style={{ width: `${100 - downShare}%` }} />
          {minimum > 0 && <span className="fin__bar-min" style={{ left: `${minShare}%` }} title="Cuota inicial mínima" />}
        </div>
        <div className="fin__legend">
          <span>
            <i className="fin__dot fin__dot--down" /> Cuota inicial <strong key={plan.downCents}>{formatCurrency(plan.downCents / 100)}</strong>
          </span>
          <span>
            <i className="fin__dot fin__dot--financed" /> {name} <strong key={plan.financed}>{formatCurrency(plan.financed / 100)}</strong>
          </span>
        </div>
        <dl className="fin__sums">
          <div>
            <dt>Precio (la venta)</dt>
            <dd>{formatCurrency(total / 100)}</dd>
          </div>
          {plan.storeFee > 0 && (
            <div className="fin__sums-gain">
              <dt>Cobro de la tienda · ganancia</dt>
              <dd key={plan.storeFee}>+ {formatCurrency(plan.storeFee / 100)}</dd>
            </div>
          )}
          <div>
            <dt>Recargo {plan.percent.toLocaleString("es-CO")} % · no es ganancia</dt>
            <dd key={plan.surcharge}>+ {formatCurrency(plan.surcharge / 100)}</dd>
          </div>
          <div className="fin__sums-total">
            <dt>Paga el cliente</dt>
            <dd key={charged}>{formatCurrency(charged / 100)}</dd>
          </div>
          {plan.downCents > 0 && (
            <div>
              <dt>Cuota inicial (hoy)</dt>
              <dd>− {formatCurrency(plan.downCents / 100)}</dd>
            </div>
          )}
        </dl>
        <div className="fin__owed">
          <span>{name} paga</span>
          <strong key={plan.financed}>{formatCurrency(plan.financed / 100)}</strong>
        </div>
      </div>
    </section>
  );
};
