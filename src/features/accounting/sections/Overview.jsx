import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getDashboard, startAccounting } from "../accountingApi";
import { formatAmount, formatDay, todayInColombia } from "../accountingFormat";
import useLoad from "../useLoad";

const MONTH_NAMES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const monthLabel = (month) => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} de ${month.slice(0, 4)}`;
const shortMonth = (month) => MONTH_NAMES[Number(month.slice(5, 7)) - 1].slice(0, 3);
const percent = (part, whole) => (whole ? `${Math.round((part / whole) * 1000) / 10}%`.replace(".", ",") : "—");
/** Pesos cortos para ejes y etiquetas: $ 1,2 M · $ 850 mil. */
const compact = (value) => {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1e9) return `${sign}$ ${(abs / 1e9).toFixed(1).replace(".", ",")} mil M`;
  if (abs >= 1e6) return `${sign}$ ${(abs / 1e6).toFixed(1).replace(".", ",")} M`;
  if (abs >= 1e3) return `${sign}$ ${Math.round(abs / 1e3)} mil`;
  return `${sign}$ ${Math.round(abs)}`;
};

/** Cambio contra el mes anterior: ▲ 12,5% · ▼ 3% · «nuevo» si antes era cero. */
const Delta = ({ now, before, inverse = false }) => {
  if (before === undefined || before === null) return null;
  if (before === 0 && now === 0) return <span className="acc-delta acc-delta--flat">Igual que el mes anterior</span>;
  if (before === 0) return <span className="acc-delta acc-delta--flat">Primer mes con movimiento</span>;
  const change = ((now - before) / Math.abs(before)) * 100;
  const up = change >= 0;
  const good = inverse ? !up : up;
  return (
    <span className={`acc-delta ${good ? "acc-delta--good" : "acc-delta--bad"}`}>
      <span aria-hidden="true">{up ? "▲" : "▼"}</span> {`${Math.abs(Math.round(change * 10) / 10)}`.replace(".", ",")}% <span className="acc-delta__ref">vs. mes anterior</span>
    </span>
  );
};

/* ---------- Encender ---------- */

const StartCard = ({ onStarted }) => {
  const toast = useToast();
  const [when, setWhen] = useState("proximo-mes");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const { message } = await startAccounting({ when });
      toast.success(message ?? "Contabilidad encendida.");
      onStarted();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "No se pudo encender la contabilidad."));
    } finally {
      setBusy(false);
    }
  };
  const OPTIONS = [
    { value: "proximo-mes", title: "Desde el 1 del próximo mes", tag: "Recomendado", text: "Todo el mes queda completo. Hasta entonces no se registra nada." },
    { value: "este-mes", title: "Desde el 1 de este mes", text: "Empieza ya. Los saldos quedan bien, pero lo vendido antes de hoy no sale en las ganancias de este mes." },
  ];
  return (
    <div className="acc-panel acc-start">
      <div className="acc-start__intro">
        <span className="acc-start__badge" aria-hidden="true">
          <Icon name="sparkles" />
        </span>
        <div>
          <h2 className="acc-panel__title">Encender la contabilidad</h2>
          <p className="acc-panel__text">
            NexSuite lleva la contabilidad solo: cada venta, compra, gasto, abono o movimiento de caja deja su comprobante en el PUC. Al encenderla toma el
            inventario, la cartera, lo que se debe a proveedores, la bodega y los apartados y arma la apertura sin que escribas nada.
          </p>
        </div>
      </div>
      <div className="acc-start__options" role="radiogroup" aria-label="Desde cuándo">
        {OPTIONS.map((option) => (
          <label key={option.value} className={`acc-start__option ${when === option.value ? "acc-start__option--active" : ""}`.trim()}>
            <input type="radio" name="when" value={option.value} checked={when === option.value} onChange={() => setWhen(option.value)} />
            <span className="acc-start__radio" aria-hidden="true" />
            <span>
              <strong>{option.title}</strong>
              {option.tag && <span className="acc-chip">{option.tag}</span>}
              <small>{option.text}</small>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p className="acc-error" role="alert">
          {error}
        </p>
      )}
      <Button icon="check" disabled={busy} onClick={start}>
        {busy ? "Encendiendo…" : "Encender la contabilidad"}
      </Button>
    </div>
  );
};

/* ---------- Resultado del mes ---------- */

/** De cada peso vendido: cuánto fue costo, cuánto gasto y cuánto quedó. Barra segmentada con leyenda y valores. */
const ResultHero = ({ income, month, previous, current }) => {
  const loss = income.result < 0;
  const base = Math.max(income.sales, income.costs + income.expenses, 1);
  const segments = [
    { key: "cost", label: "Costo de lo vendido", value: income.costs, className: "acc-seg--2" },
    { key: "expenses", label: "Gastos", value: income.expenses, className: "acc-seg--4" },
    ...(loss ? [] : [{ key: "profit", label: "Ganancia", value: Math.max(income.result, 0), className: "acc-seg--3" }]),
  ].filter((segment) => segment.value > 0);
  return (
    <div className="acc-panel acc-result">
      <div className="acc-result__head">
        <div>
          <span className="acc-result__label">{loss ? "Pérdida" : "Ganancia"} de {monthLabel(month)}{month === current ? " · hasta hoy" : ""}</span>
          <strong className={`acc-result__value ${loss ? "acc-result__value--loss" : ""}`}>{formatAmount(Math.abs(income.result))}</strong>
          <Delta now={income.result} before={previous?.result} />
        </div>
        <div className="acc-result__margin">
          <span>Margen</span>
          <strong>{percent(income.result, income.sales)}</strong>
          <small>de cada $100 vendidos</small>
        </div>
      </div>
      <div className="acc-result__bar" role="img" aria-label={`De ${formatAmount(income.sales)} vendidos: ${segments.map((segment) => `${segment.label} ${formatAmount(segment.value)}`).join(", ")}`}>
        {segments.map((segment) => (
          <span key={segment.key} className={`acc-seg ${segment.className}`} style={{ flexGrow: segment.value / base }} title={`${segment.label}: ${formatAmount(segment.value)} (${percent(segment.value, income.sales)})`} />
        ))}
        {segments.length === 0 && <span className="acc-seg acc-seg--empty" style={{ flexGrow: 1 }} />}
      </div>
      <ul className="acc-legend">
        <li>
          <span className="acc-legend__swatch acc-seg--1" />
          Ventas <strong>{formatAmount(income.sales)}</strong>
        </li>
        {segments.map((segment) => (
          <li key={segment.key}>
            <span className={`acc-legend__swatch ${segment.className}`} />
            {segment.label} <strong>{formatAmount(segment.value)}</strong> <span className="acc-muted">{percent(segment.value, income.sales)}</span>
          </li>
        ))}
        {loss && (
          <li>
            <span className="acc-legend__swatch acc-legend__swatch--loss" />
            Pérdida <strong>{formatAmount(Math.abs(income.result))}</strong>
          </li>
        )}
      </ul>
    </div>
  );
};

const Metric = ({ icon, label, value, children }) => (
  <div className="acc-metric">
    <span className="acc-metric__icon" aria-hidden="true">
      <Icon name={icon} />
    </span>
    <span className="acc-metric__label">{label}</span>
    <strong className="acc-metric__value">{value}</strong>
    <span className="acc-metric__foot">{children}</span>
  </div>
);

/* ---------- Posición ---------- */

/** Composición de un total (lo que tiene o lo que debe): barra segmentada + renglones con valor y porcentaje. */
const Composition = ({ title, icon, total, parts }) => {
  const shown = parts.filter((part) => part.value > 0);
  return (
    <div className="acc-panel acc-comp">
      <div className="acc-comp__head">
        <span className="acc-comp__icon" aria-hidden="true">
          <Icon name={icon} />
        </span>
        <span className="acc-comp__title">{title}</span>
        <strong className="acc-comp__total">{formatAmount(total)}</strong>
      </div>
      <div className="acc-comp__bar" role="img" aria-label={`${title}: ${shown.map((part) => `${part.label} ${formatAmount(part.value)}`).join(", ") || "sin saldo"}`}>
        {shown.map((part) => (
          <span key={part.label} className={`acc-seg ${part.className}`} style={{ flexGrow: part.value }} title={`${part.label}: ${formatAmount(part.value)}`} />
        ))}
        {shown.length === 0 && <span className="acc-seg acc-seg--empty" style={{ flexGrow: 1 }} />}
      </div>
      <dl className="acc-comp__rows">
        {parts.map((part) => (
          <div key={part.label} className="acc-comp__row">
            <dt>
              <span className={`acc-legend__swatch ${part.className}`} />
              {part.label}
            </dt>
            <dd>
              <strong>{formatAmount(part.value)}</strong>
              <span className="acc-muted">{total > 0 && part.value > 0 ? percent(part.value, total) : ""}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

/* ---------- Tendencia ---------- */

const CHART = { width: 640, height: 220, top: 16, bottom: 28, left: 64, right: 12 };

/** Ventas y ganancia de los últimos seis meses: barras con eje en cero (la pérdida baja), tooltip al pasar. */
const Trend = ({ series }) => {
  const [active, setActive] = useState(null);
  const values = series.flatMap((item) => [item.sales, item.result]);
  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const plotHeight = CHART.height - CHART.top - CHART.bottom;
  const y = (value) => CHART.top + ((max - value) / span) * plotHeight;
  const slot = (CHART.width - CHART.left - CHART.right) / series.length;
  const barWidth = Math.min(22, slot / 3.2);
  const ticks = [max, (max + min) / 2, min].filter((value, index, list) => list.indexOf(value) === index);
  const zero = y(0);
  const bar = (x, value, className) => {
    const top = Math.min(y(value), zero);
    const height = Math.max(Math.abs(y(value) - zero), value === 0 ? 0 : 1.5);
    return <rect x={x} y={top} width={barWidth} height={height} rx={Math.min(4, barWidth / 2)} className={className} />;
  };
  const item = active === null ? null : series[active];
  return (
    <div className="acc-panel acc-trend">
      <div className="acc-panel__head">
        <h2 className="acc-panel__title">Últimos seis meses</h2>
        <ul className="acc-legend acc-legend--inline">
          <li>
            <span className="acc-legend__swatch acc-seg--1" /> Ventas
          </li>
          <li>
            <span className="acc-legend__swatch acc-seg--3" /> Ganancia
          </li>
          <li>
            <span className="acc-legend__swatch acc-legend__swatch--loss" /> Pérdida
          </li>
        </ul>
      </div>
      <div className="acc-trend__plot" onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} className="acc-trend__svg" role="img" aria-label="Ventas y ganancia por mes">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={CHART.left} x2={CHART.width - CHART.right} y1={y(tick)} y2={y(tick)} className="acc-trend__grid" />
              <text x={CHART.left - 8} y={y(tick)} className="acc-trend__axis" textAnchor="end" dominantBaseline="middle">
                {compact(tick)}
              </text>
            </g>
          ))}
          <line x1={CHART.left} x2={CHART.width - CHART.right} y1={zero} y2={zero} className="acc-trend__zero" />
          {series.map((point, index) => {
            const center = CHART.left + slot * index + slot / 2;
            return (
              <g key={point.month} onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} tabIndex={0} className="acc-trend__group" aria-label={`${monthLabel(point.month)}: ventas ${formatAmount(point.sales)}, ${point.result < 0 ? "pérdida" : "ganancia"} ${formatAmount(Math.abs(point.result))}`}>
                <rect x={center - slot / 2} y={CHART.top} width={slot} height={plotHeight} className={`acc-trend__hit ${active === index ? "acc-trend__hit--on" : ""}`} />
                {bar(center - barWidth - 1, point.sales, "acc-trend__bar acc-fill--1")}
                {bar(center + 1, point.result, `acc-trend__bar ${point.result < 0 ? "acc-fill--loss" : "acc-fill--3"}`)}
                <text x={center} y={CHART.height - 8} className="acc-trend__axis acc-trend__month" textAnchor="middle">
                  {shortMonth(point.month)}
                </text>
              </g>
            );
          })}
        </svg>
        {item && (
          <div className="acc-tooltip" style={{ left: `${((CHART.left + slot * active + slot / 2) / CHART.width) * 100}%`, transform: `translateX(${active === 0 ? "-20%" : active === series.length - 1 ? "-80%" : "-50%"})` }} role="status">
            <strong>{monthLabel(item.month)}</strong>
            <span>
              <i className="acc-legend__swatch acc-seg--1" /> Ventas {formatAmount(item.sales)}
            </span>
            <span>
              <i className={`acc-legend__swatch ${item.result < 0 ? "acc-legend__swatch--loss" : "acc-seg--3"}`} /> {item.result < 0 ? "Pérdida" : "Ganancia"} {formatAmount(Math.abs(item.result))}
            </span>
          </div>
        )}
      </div>
      <details className="acc-trend__table">
        <summary>Ver como tabla</summary>
        <table className="acc-table">
          <thead>
            <tr>
              <th>Mes</th>
              <th className="acc-num">Ventas</th>
              <th className="acc-num">Ganancia o pérdida</th>
            </tr>
          </thead>
          <tbody>
            {series.map((point) => (
              <tr key={point.month}>
                <td>{monthLabel(point.month)}</td>
                <td className="acc-num">{formatAmount(point.sales)}</td>
                <td className="acc-num">{formatAmount(point.result)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
};

/* ---------- Sucursales ---------- */

const Branches = ({ branches, month }) => {
  const top = Math.max(...branches.map((branch) => branch.sales), 1);
  return (
    <div className="acc-panel">
      <div className="acc-panel__head">
        <h2 className="acc-panel__title">Sucursales · {monthLabel(month)}</h2>
        <span className="acc-muted">Ordenadas por ventas</span>
      </div>
      <ol className="acc-rank">
        {branches.map((branch, index) => (
          <li key={branch.idcostcenter ?? "none"} className="acc-rank__item">
            <span className="acc-rank__pos">{index + 1}</span>
            <div className="acc-rank__main">
              <div className="acc-rank__line">
                <strong>{branch.name}</strong>
                <span className="acc-rank__sales">{formatAmount(branch.sales)}</span>
              </div>
              <div className="acc-rank__track" aria-hidden="true">
                <span className="acc-rank__fill acc-fill--1" style={{ width: `${(branch.sales / top) * 100}%` }} />
              </div>
              <div className="acc-rank__meta">
                <span>Costo {formatAmount(branch.costs)}</span>
                <span>Gastos {formatAmount(branch.expenses)}</span>
                <span className={`acc-status ${branch.result < 0 ? "acc-status--bad" : "acc-status--good"}`}>
                  <span aria-hidden="true">{branch.result < 0 ? "▼" : "▲"}</span>
                  {branch.result < 0 ? "Pérdida" : "Ganancia"} {formatAmount(Math.abs(branch.result))}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p className="acc-muted acc-panel__foot">«Administración» son los gastos generales que no son de una sola sucursal.</p>
    </div>
  );
};

/* ---------- Página ---------- */

/**
 * Resumen de la contabilidad (Fase 67, sin contador): el tablero del administrador. Resultado del mes, de dónde se va
 * cada peso vendido, lo que tiene y lo que debe el negocio, los últimos seis meses y cada sucursal.
 */
const Overview = ({ can, onChanged }) => {
  const current = todayInColombia().slice(0, 7);
  const [month, setMonth] = useState(current);
  const { data, status, error, reload } = useLoad(() => getDashboard({ month }), [month]);

  if (!data && status !== "error") return <StateMessage icon="text" title="Cargando la contabilidad…" />;
  if (status === "error") return <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />;

  const { settings, opening, position, income, series } = data;
  if (settings.mode === "apagado") {
    return (
      <div className="acc-stack">
        {can("accounting.configure") ? (
          <StartCard
            onStarted={() => {
              reload();
              onChanged?.();
            }}
          />
        ) : (
          <StateMessage icon="lock" title="La contabilidad está apagada" text="Pídele a quien administra el sistema que la encienda." />
        )}
      </div>
    );
  }

  if (!opening.done && !opening.due) {
    return (
      <div className="acc-panel acc-waiting">
        <span className="acc-start__badge" aria-hidden="true">
          <Icon name="sparkles" />
        </span>
        <div>
          <h2 className="acc-panel__title">Todo listo para el {formatDay(settings.startdate)}</h2>
          <p className="acc-panel__text">Ese día NexSuite arma la apertura solo y desde ahí registra cada operación. Aquí vas a ver cómo va el negocio.</p>
        </div>
      </div>
    );
  }

  const previous = series.length > 1 ? series[series.length - 2] : null;
  return (
    <div className="acc-stack acc-dashboard">
      <div className="acc-toolbar acc-toolbar--dash">
        <label className="acc-month-picker">
          <Icon name="text" className="acc-month-picker__icon" />
          <span className="list-page__sr">Mes</span>
          <input type="month" max={current} value={month} onChange={(event) => setMonth(event.target.value || current)} />
        </label>
        <span className="acc-muted">Lo que tiene y lo que debe es al {formatDay(data.range.to)}.</span>
        {status === "loading" && <span className="acc-muted">Actualizando…</span>}
      </div>

      {data.failures > 0 && (
        <div className="acc-alert" role="alert">
          <Icon name="alert" className="acc-alert__icon" />
          <span>
            <strong>
              {data.failures} {data.failures === 1 ? "operación no quedó" : "operaciones no quedaron"} en la contabilidad.
            </strong>{" "}
            La venta o el gasto sí se hizo; revísalas en <Link to="/contabilidad/libros">Informes → Operaciones sin asiento</Link>.
          </span>
        </div>
      )}

      <div className="acc-grid acc-grid--hero">
        <ResultHero income={income} month={data.month} previous={previous} current={current} />
        <div className="acc-metrics">
          <Metric icon="cart" label="Ventas" value={formatAmount(income.sales)}>
            <Delta now={income.sales} before={previous?.sales} />
          </Metric>
          <Metric icon="box" label="Costo de lo vendido" value={formatAmount(income.costs)}>
            {percent(income.costs, income.sales)} de las ventas
          </Metric>
          <Metric icon="wallet" label="Gastos" value={formatAmount(income.expenses)}>
            {percent(income.expenses, income.sales)} de las ventas
          </Metric>
        </div>
      </div>

      <div className="acc-grid acc-grid--three">
        <Composition
          title="Lo que tiene"
          icon="store"
          total={position.assets}
          parts={[
            { label: "Caja y bancos", value: position.cash, className: "acc-seg--1" },
            { label: "Le deben", value: position.receivable, className: "acc-seg--2" },
            { label: "Mercancía", value: position.inventory, className: "acc-seg--3" },
            { label: "Otros", value: position.otherAssets, className: "acc-seg--4" },
          ]}
        />
        <Composition
          title="Lo que debe"
          icon="inbox"
          total={position.liabilities}
          parts={[
            { label: "A proveedores", value: position.suppliers, className: "acc-seg--1" },
            { label: "Abonos de apartados", value: position.advances, className: "acc-seg--2" },
            { label: "Comisiones y otros", value: position.otherLiabilities, className: "acc-seg--3" },
          ]}
        />
        <div className="acc-panel acc-equity">
          <span className="acc-comp__icon" aria-hidden="true">
            <Icon name="shield" />
          </span>
          <span className="acc-comp__title">Lo que es del negocio</span>
          <strong className="acc-equity__value">{formatAmount(position.equity)}</strong>
          <p className="acc-panel__text">Lo que tiene menos lo que debe: el capital con el que se arrancó más lo ganado.</p>
          <span className={`acc-status ${position.balanced ? "acc-status--good" : "acc-status--bad"}`}>
            <Icon name={position.balanced ? "check" : "alert"} className="acc-status__icon" />
            {position.balanced ? "Las cuentas cuadran" : "Las cuentas no cuadran"}
          </span>
        </div>
      </div>

      <div className="acc-grid acc-grid--split">
        <Trend series={series} />
        {data.branches.length > 0 ? (
          <Branches branches={data.branches} month={data.month} />
        ) : (
          <div className="acc-panel">
            <h2 className="acc-panel__title">Sucursales</h2>
            <p className="acc-panel__text">Sin movimiento en {monthLabel(data.month)}.</p>
          </div>
        )}
      </div>

      <Link to="/contabilidad/libros" className="acc-cta">
        <Icon name="text" className="acc-cta__icon" />
        <span>
          <strong>Ver el detalle</strong>
          <small>Estado de resultados, estado de situación financiera y libros, con Excel y PDF.</small>
        </span>
        <Icon name="chevron" className="acc-cta__arrow" />
      </Link>
    </div>
  );
};

export default Overview;
