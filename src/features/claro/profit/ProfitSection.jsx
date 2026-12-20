import { useState } from "react";
import Select from "../../../components/forms/Select/Select";
import { formatCurrency as formatExact } from "../../../utils/money";
import { claroApi } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { MonthField } from "../closing/closingShared";
import { monthName, thisMonth } from "../closing/month";

/** En el resumen, pesos enteros (el margen sale con centavos por el IVA). */
const formatCurrency = (value) => formatExact(Math.round(Number(value) || 0));
const SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const shortMonth = (month) => {
  const [year, value] = month.split("-").map(Number);
  return `${SHORT[value - 1]} ${String(year).slice(2)}`;
};
const tone = (value) => (value < 0 ? "claro-negative" : value > 0 ? "claro-positive" : undefined);

/** Cómo se llega a la utilidad: cada paso con su barra, proporcional al más grande. */
const Waterfall = ({ total }) => {
  const steps = [
    { label: "Margen de los equipos", hint: "Precio antes de IVA menos el costo de la unidad", value: total.margin },
    { label: "Pagó el distribuidor", hint: "Lo real de las ventas ya liquidadas", value: total.settledReal },
    { label: "Falta por liquidar", hint: "Lo esperado de las ventas que el distribuidor no ha liquidado", value: total.pending, soft: true },
    ...(total.unmatched ? [{ label: "Pagos sin venta en NexSuite", hint: "Filas de la liquidación que no se encontraron", value: total.unmatched }] : []),
    { label: "Comisiones de asesores", hint: "Lo que gana el asesor por Claro", value: -total.commissions },
    { label: "Bajas", hint: "Costo de las unidades dadas de baja en el mes", value: -total.writeOffs },
    // Fase 68: Gastos Claro (GC-) vigentes del mes
    ...(total.expenses ? [{ label: "Gastos Claro", hint: "Lo registrado en Gastos Claro este mes", value: -total.expenses }] : []),
    // Fase 87.4: ventas Claro cobradas con financiera (Addi, Alocrédito…)
    ...(total.financeIncome ? [{ label: "Recargo y cobro de la tienda", hint: "De las ventas Claro con financiera", value: total.financeIncome }] : []),
    ...(total.financierFees ? [{ label: "Comisión de las financieras", hint: "Lo que la financiera le descuenta a la tienda en ventas Claro", value: -total.financierFees }] : []),
  ];
  const max = Math.max(1, ...steps.map((step) => Math.abs(step.value)), Math.abs(total.profit));
  return (
    <ol className="claro-waterfall" aria-label="Cómo se llega a la utilidad Claro">
      {steps.map((step, index) => (
        <li key={step.label} style={{ "--delay": `${index * 70}ms` }}>
          <span className="claro-cell">
            <strong>{step.label}</strong>
            <small>{step.hint}</small>
          </span>
          <span className="claro-waterfall__track" aria-hidden="true">
            <span
              className={`claro-waterfall__bar ${step.value < 0 ? "is-minus" : "is-plus"} ${step.soft ? "is-soft" : ""}`.trim()}
              style={{ "--size": `${(Math.abs(step.value) / max) * 100}%` }}
            />
          </span>
          <strong className={`claro-waterfall__value ${tone(step.value) ?? ""}`.trim()}>
            {step.value > 0 ? "+" : ""}
            {formatCurrency(step.value)}
          </strong>
        </li>
      ))}
      <li className="claro-waterfall__total" style={{ "--delay": `${steps.length * 70}ms` }}>
        <span className="claro-cell">
          <strong>Utilidad Claro</strong>
          <small>Lo que queda</small>
        </span>
        <span className="claro-waterfall__track" aria-hidden="true">
          <span className={`claro-waterfall__bar ${total.profit < 0 ? "is-minus" : "is-total"}`} style={{ "--size": `${(Math.abs(total.profit) / max) * 100}%` }} />
        </span>
        <strong className={`claro-waterfall__value ${tone(total.profit) ?? ""}`.trim()}>{formatCurrency(total.profit)}</strong>
      </li>
    </ol>
  );
};

/** Últimos 6 meses: barras de la utilidad (o del ingreso Claro, sin permiso de ganancias). */
const Trend = ({ months, showProfit, current }) => {
  const key = showProfit ? "profit" : "income";
  const max = Math.max(1, ...months.map((month) => Math.abs(month[key])));
  return (
    <section className="claro-panel" aria-label="Últimos 6 meses">
      <h3 className="claro-panel__title">{showProfit ? "Utilidad Claro" : "Ingreso Claro"} · últimos 6 meses</h3>
      <ol className="claro-trend">
        {months.map((month, index) => (
          <li key={month.month} className={month.month === current ? "is-current" : undefined} style={{ "--delay": `${index * 60}ms` }}>
            <span className={`claro-trend__value ${tone(month[key]) ?? ""}`.trim()}>{month.sold || month[key] ? formatCurrency(month[key]) : "—"}</span>
            <span className="claro-trend__track">
              <span className={`claro-trend__bar ${month[key] < 0 ? "is-minus" : ""}`.trim()} style={{ "--size": `${(Math.abs(month[key]) / max) * 100}%` }} />
            </span>
            <span className="claro-trend__label">
              {shortMonth(month.month)}
              {month.closed ? "" : " ·"}
            </span>
          </li>
        ))}
      </ol>
      <p className="claro-panel__meta">«·» después del mes: todavía no está cerrado (lo esperado es provisional).</p>
    </section>
  );
};

/**
 * Claro → Resumen (C5): la ganancia Claro del mes, aparte del resto del negocio. Con lo que pagó el distribuidor en las
 * ventas ya liquidadas y lo esperado en las que faltan. Sin «Ver precio de costo» y «Ver ganancias» solo salen ventas e
 * ingresos.
 */
const ProfitSection = () => {
  const [month, setMonth] = useState(thisMonth);
  const [idbranch, setIdbranch] = useState("");
  const branches = useLoad(() => claroApi.branches(), [], "");
  const summary = useLoad(() => claroApi.profit({ month, ...(idbranch && { idbranch }) }), [month, idbranch], "No se pudo cargar la ganancia Claro.");

  const data = summary.data;
  const total = data?.total;
  const branchOptions = (branches.data ?? []).map((branch) => ({ value: String(branch.id), label: branch.nameBranch }));

  return (
    <div className="claro-stack">
      <div className="claro-toolbar">
        <MonthField value={month} onChange={setMonth} />
        {branchOptions.length > 1 && (
          <Select label="Sucursal" placeholder="Todas las sucursales" options={branchOptions} value={idbranch} onChange={(event) => setIdbranch(event.target.value)} />
        )}
      </div>
      {!data ? (
        <SectionState loading={summary.loading} error={summary.error} onRetry={summary.reload} label="ganancia Claro" />
      ) : (
        <div className="claro-stack" key={`${month}-${idbranch}`}>
          <section className={`claro-profit-hero ${data.showProfit && total.profit < 0 ? "is-loss" : ""}`.trim()} aria-live="polite">
            <div>
              <p className="claro-profit-hero__eyebrow">
                {data.showProfit ? "Utilidad Claro" : "Ingreso Claro"} · {monthName(month)}
              </p>
              <p className="claro-profit-hero__value">{formatCurrency(data.showProfit ? total.profit : total.income)}</p>
              <p className="claro-profit-hero__text">
                {total.sold} {total.sold === 1 ? "venta Claro" : "ventas Claro"} por {formatCurrency(total.charged)} cobrados ·{" "}
                {total.pending > 0 ? `${formatCurrency(total.pending)} todavía por liquidar` : total.sold ? "todo liquidado" : "sin ventas"}
              </p>
            </div>
            <div className="claro-profit-hero__tags">
              <span className={`claro-badge ${data.closed ? "claro-badge--ok" : "claro-badge--warn"}`}>{data.closed ? "Mes cerrado" : "Mes abierto: provisional"}</span>
              <span className="claro-badge claro-badge--info">
                {data.settlements.length === 0 ? "Sin liquidación" : `${data.settlements.length} ${data.settlements.length === 1 ? "liquidación" : "liquidaciones"}`}
              </span>
            </div>
          </section>

          <dl className="claro-kpis">
            <div>
              <dt>Esperado del distribuidor</dt>
              <dd>{formatCurrency(total.expected)}</dd>
            </div>
            <div>
              <dt>Liquidado: esperado / pagado</dt>
              <dd className="claro-kpis__pair">
                {formatCurrency(total.settledExpected)} <small>/ {formatCurrency(total.settledReal)}</small>
              </dd>
            </div>
            <div>
              <dt>Pagó de menos</dt>
              <dd className={total.shortfall > 0 ? "claro-negative" : undefined}>{formatCurrency(total.shortfall)}</dd>
            </div>
            {data.showProfit ? (
              <div>
                <dt>Pérdidas (de menos + bajas)</dt>
                <dd className={total.losses > 0 ? "claro-negative" : undefined}>{formatCurrency(total.losses)}</dd>
              </div>
            ) : (
              <div>
                <dt>Comisiones de asesores</dt>
                <dd>{formatCurrency(total.commissions)}</dd>
              </div>
            )}
          </dl>

          {data.showProfit && (
            <section className="claro-panel" aria-label="Cómo se calcula">
              <h3 className="claro-panel__title">Cómo se llega a la utilidad</h3>
              <Waterfall total={total} />
              {total.pending > 0 && (
                <p className="claro-panel__meta">
                  Con todo lo esperado (como si el distribuidor pagara completo) la utilidad sería {formatCurrency(total.profitExpected)}.
                </p>
              )}
            </section>
          )}

          <Trend months={data.months} showProfit={data.showProfit} current={month} />

          {data.branches.length > 1 && (
            <section className="claro-panel" aria-label="Por sucursal">
              <h3 className="claro-panel__title">Por sucursal</h3>
              <div className="claro-table-wrap">
                <table className="claro-mini-table claro-mini-table--numbers">
                  <thead>
                    <tr>
                      <th>Sucursal</th>
                      <th>Ventas</th>
                      <th>Ingreso Claro</th>
                      <th>Comisiones</th>
                      {data.showProfit && <th>Utilidad</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {data.branches.map((branch) => (
                      <tr key={branch.idbranch}>
                        <td>{branch.name}</td>
                        <td>{branch.sold}</td>
                        <td>{formatCurrency(branch.income)}</td>
                        <td>{formatCurrency(branch.commissions)}</td>
                        {data.showProfit && <td className={tone(branch.profit)}>{formatCurrency(branch.profit)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {!data.showProfit && <p className="claro-panel__meta">El margen de los equipos y la utilidad solo salen con «Ver precio de costo» y «Ver ganancias».</p>}
        </div>
      )}
    </div>
  );
};

export default ProfitSection;
