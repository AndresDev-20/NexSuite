import { useEffect, useMemo, useState } from "react";
import api from "../../../api/client";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import { unwrap } from "../../../utils/apiResponse";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { AnimatedNumber, AreaChart } from "../../dashboard/charts";
import { formatDay } from "../../purchases/orders/orderOptions";
import SaleDetailModal from "../sales/SaleDetailModal";
import useSales from "../sales/useSales";
import "./reportDetail.css";

const SEGMENT_COLORS = ["var(--red-600)", "var(--chart-ink)", "var(--chart-3)", "var(--chart-2)", "var(--chart-5)", "var(--chart-4)", "var(--chart-6)"];
const count = new Intl.NumberFormat("es-CO");
const timeFormatter = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" });
const dayFormatter = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short" });

const money = (value) => formatCurrency(Math.round(value));
const plural = (value, one, many) => `${count.format(value)} ${value === 1 ? one : many}`;
const initials = (name) =>
  (name || "?").split(" ").filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
const normalize = (text) => (text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const whenOf = (iso, singleDay) => (singleDay ? timeFormatter.format(new Date(iso)) : `${dayFormatter.format(new Date(iso))} · ${timeFormatter.format(new Date(iso))}`);

/** Cifra de la cabecera: el número cuenta hasta su valor y entra en cascada. */
const Stat = ({ label, value, format = money, detail, tone, index }) => (
  <div className={`rdetail-stat ${tone ? `rdetail-stat--${tone}` : ""}`.trim()} style={{ "--i": index }}>
    <span className="rdetail-stat__label">{label}</span>
    <strong className="rdetail-stat__value">
      <AnimatedNumber value={value} format={format} />
    </strong>
    {detail && <span className="rdetail-stat__detail">{detail}</span>}
  </div>
);

/** Cómo se repartió el dinero: una barra partida por medio de pago, con su leyenda. */
const PaymentMix = ({ payments, highlight }) => {
  const total = payments.reduce((sum, row) => sum + row.amount, 0) || 1;
  return (
    <div className="rdetail-mix">
      <div className="rdetail-mix__bar" role="img" aria-label={payments.map((row) => `${row.label} ${money(row.amount)}`).join(", ")}>
        {payments.map((row, index) => (
          <span
            key={row.method}
            className={`rdetail-mix__segment ${highlight && row.method !== highlight ? "rdetail-mix__segment--dim" : ""}`.trim()}
            style={{ "--w": `${(row.amount / total) * 100}%`, "--c": SEGMENT_COLORS[index % SEGMENT_COLORS.length], "--i": index }}
          />
        ))}
      </div>
      <ul className="rdetail-mix__legend">
        {payments.map((row, index) => (
          <li key={row.method} className={`rdetail-mix__item ${row.method === highlight ? "rdetail-mix__item--on" : ""}`.trim()}>
            <span className="rdetail-mix__dot" style={{ "--c": SEGMENT_COLORS[index % SEGMENT_COLORS.length] }} aria-hidden="true" />
            <span className="rdetail-mix__name">{row.label}</span>
            <span className="rdetail-mix__meta">
              {plural(row.count, "pago", "pagos")} · {Math.round((row.amount / total) * 100)}%
            </span>
            <strong className="rdetail-mix__amount">{money(row.amount)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Lo más vendido de esas ventas, con una barra por valor. */
const TopProducts = ({ products, productCount }) => {
  const max = Math.max(...products.map((row) => row.total), 1);
  return (
    <ol className="rdetail-top">
      {products.map((row, index) => (
        <li className="rdetail-top__item" key={row.idproduct} style={{ "--i": index }}>
          <span className="rdetail-top__rank">{index + 1}</span>
          <div className="rdetail-top__body">
            <div className="rdetail-top__row">
              <span className="rdetail-top__name">{row.name}</span>
              <strong className="rdetail-top__amount">{money(row.total)}</strong>
            </div>
            <div className="rdetail-top__bar">
              <span style={{ "--w": `${(row.total / max) * 100}%`, "--i": index }} />
            </div>
            <span className="rdetail-top__meta">
              {plural(row.quantity, "unidad", "unidades")}
              {row.sku && ` · ${row.sku}`}
            </span>
          </div>
        </li>
      ))}
      {productCount > products.length && <li className="rdetail-top__more">y {plural(productCount - products.length, "producto más", "productos más")}</li>}
    </ol>
  );
};

/** Una venta: la línea de arriba siempre; al tocarla, los productos (con IMEI) y los pagos. */
const SaleCard = ({ sale, method, showSeller, singleDay, costs, index, onOpen }) => {
  const [open, setOpen] = useState(false);
  const methodPart = method ? sale.payments.filter((payment) => payment.method === method).reduce((sum, payment) => sum + payment.amount, 0) : null;
  const units = sale.items.reduce((sum, item) => sum + item.quantity, 0);
  const lead = sale.items[0];
  return (
    <li className={`rdetail-sale ${open ? "rdetail-sale--open" : ""}`.trim()} style={{ "--i": Math.min(index, 12) }}>
      <button type="button" className="rdetail-sale__head" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span className="rdetail-sale__avatar" aria-hidden="true">
          {showSeller ? initials(sale.seller) : <Icon name="receipt" />}
        </span>
        <span className="rdetail-sale__main">
          <span className="rdetail-sale__title">
            <span className="rdetail-sale__number">{sale.number}</span>
            <span className="rdetail-sale__when">{whenOf(sale.createdat, singleDay)}</span>
          </span>
          <span className="rdetail-sale__what">
            {lead ? `${lead.quantity > 1 ? `${lead.quantity} × ` : ""}${lead.name}` : "Sin productos"}
            {sale.items.length > 1 && ` y ${plural(sale.items.length - 1, "producto más", "productos más")}`}
          </span>
          <span className="rdetail-sale__meta">
            {[showSeller && sale.seller, sale.customer?.name ?? "Consumidor final", sale.branch].filter(Boolean).join(" · ")}
          </span>
          <span className="rdetail-sale__chips">
            {sale.payments.map((payment, position) => (
              <span key={`${payment.method}-${position}`} className={`rdetail-chip ${payment.method === method ? "rdetail-chip--on" : ""}`.trim()}>
                {payment.label} {money(payment.amount)}
              </span>
            ))}
            {sale.credit > 0 && <span className="rdetail-chip rdetail-chip--warn">Fiado {money(sale.credit)}</span>}
          </span>
        </span>
        <span className="rdetail-sale__side">
          <strong className="rdetail-sale__total">{money(methodPart ?? sale.total)}</strong>
          {methodPart !== null && methodPart !== sale.total && <span className="rdetail-sale__of">de {money(sale.total)}</span>}
          {costs && sale.profit !== undefined && <span className="rdetail-sale__profit">+{money(sale.profit)}</span>}
          <Icon name="chevron" className="rdetail-sale__chevron" />
        </span>
      </button>
      {open && (
        <div className="rdetail-sale__body">
          <ul className="rdetail-items">
            {sale.items.map((item, position) => (
              <li className="rdetail-items__row" key={position}>
                <span className="rdetail-items__qty">{item.quantity}×</span>
                <span className="rdetail-items__name">
                  {item.name}
                  {item.gift && <span className="rdetail-chip rdetail-chip--gift">Regalo</span>}
                  {item.serials.length > 0 && <span className="rdetail-items__serials">IMEI {item.serials.join(" · ")}</span>}
                  {item.sku && <span className="rdetail-items__sku">{item.sku}</span>}
                </span>
                <strong className="rdetail-items__total">{money(item.total)}</strong>
              </li>
            ))}
          </ul>
          <dl className="rdetail-facts">
            <div>
              <dt>Cliente</dt>
              <dd>
                {sale.customer ? sale.customer.name : "Consumidor final"}
                {sale.customer?.document && <span>{sale.customer.document}</span>}
                {sale.customer?.phone && <span>{sale.customer.phone}</span>}
              </dd>
            </div>
            <div>
              <dt>Pagó</dt>
              <dd>
                {sale.payments.map((payment, position) => (
                  <span key={position}>
                    {payment.label}: {money(payment.amount)}
                    {payment.reference && ` · Ref. ${payment.reference}`}
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>
                {money(sale.total)}
                <span>{plural(units, "unidad", "unidades")}</span>
                {sale.surcharge > 0 && <span>Recargo financiera {money(sale.surcharge)}</span>}
                {sale.claro > 0 && <span>Incluye Claro {money(sale.claro)}</span>}
              </dd>
            </div>
          </dl>
          <div className="rdetail-sale__actions">
            <Button variant="outline" icon="eye" onClick={() => onOpen(sale.id)}>
              Ver la venta completa
            </Button>
          </div>
        </div>
      )}
    </li>
  );
};

/** Un abono de cartera: quién, cuánto y cómo quedó la deuda. */
const AbonoRow = ({ abono, singleDay, index }) => (
  <li className="rdetail-sale rdetail-abono" style={{ "--i": Math.min(index, 12) }}>
    <div className="rdetail-sale__head rdetail-sale__head--static">
      <span className="rdetail-sale__avatar" aria-hidden="true">
        {initials(abono.customer?.name)}
      </span>
      <span className="rdetail-sale__main">
        <span className="rdetail-sale__title">
          <span className="rdetail-sale__number">{abono.customer?.name ?? "Cliente"}</span>
          <span className="rdetail-sale__when">{whenOf(abono.createdat, singleDay)}</span>
        </span>
        <span className="rdetail-sale__meta">
          {[abono.customer?.document, abono.user && `Recibió ${abono.user}`, abono.branch, abono.reference && `Ref. ${abono.reference}`].filter(Boolean).join(" · ")}
        </span>
        {abono.owedafter !== null && (
          <span className="rdetail-sale__chips">
            <span className="rdetail-chip">Debía {money(abono.owedbefore ?? 0)}</span>
            <span className={`rdetail-chip ${abono.owedafter > 0 ? "rdetail-chip--warn" : "rdetail-chip--ok"}`}>{abono.owedafter > 0 ? `Queda ${money(abono.owedafter)}` : "Quedó a paz y salvo"}</span>
          </span>
        )}
      </span>
      <span className="rdetail-sale__side">
        <strong className="rdetail-sale__total">{money(abono.amount)}</strong>
      </span>
    </div>
  </li>
);

/**
 * Reportes → al tocar un medio de pago de «Lo que entró» o un vendedor de «Por vendedor» (pedido del 2026-12-11):
 * todas las ventas que hay detrás, con cifras, cómo pagaron, lo más vendido, día a día y cada venta con sus
 * productos e IMEI. target: { method, label, kind } o { iduser, name }; params: los filtros del reporte.
 */
const ReportDetailModal = ({ target, params, periodLabel, onClose }) => {
  const [state, setState] = useState({ loading: true, error: "", data: null });
  const [query, setQuery] = useState("");
  const [viewingSale, setViewingSale] = useState(null);
  const [reload, setReload] = useState(0);
  const { getSale } = useSales();

  const request = useMemo(() => {
    if (!target) return null;
    return {
      ...params,
      ...(target.method && { method: target.method }),
      ...(target.kind && { kind: target.kind }),
      ...(target.iduser && { iduser: target.iduser }),
    };
  }, [target, params]);

  useEffect(() => {
    if (!request) return undefined;
    let alive = true;
    setState({ loading: true, error: "", data: null });
    setQuery("");
    api
      .get("/reports/sales/detail", { params: request })
      .then((response) => alive && setState({ loading: false, error: "", data: unwrap(response) }))
      .catch((error) => alive && setState({ loading: false, error: getErrorMessage(error, "No se pudo cargar el detalle."), data: null }));
    return () => {
      alive = false;
    };
  }, [request, reload]);

  const data = state.data;
  const abonos = data?.kind === "abonos";
  const singleDay = params.from === params.to;
  const bySeller = Boolean(target?.iduser) && !target?.method;
  const title = target ? (target.method ? `${target.label}${abonos ? " · abonos de cartera" : ""}` : target.name) : "";
  const subtitle = target ? `${target.method ? (abonos ? "Abonos de cartera" : "Ventas pagadas con este medio") : "Ventas del vendedor"} · ${periodLabel}` : "";

  const filteredSales = useMemo(() => {
    if (!data?.sales) return [];
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (!words.length) return data.sales;
    return data.sales.filter((sale) => {
      const haystack = normalize(
        [sale.number, sale.seller, sale.branch, sale.customer?.name, sale.customer?.document, ...sale.items.flatMap((item) => [item.name, item.sku, ...item.serials]), ...sale.payments.map((payment) => `${payment.label} ${payment.reference ?? ""}`)].join(" ")
      );
      return words.every((word) => haystack.includes(word));
    });
  }, [data, query]);

  const filteredAbonos = useMemo(() => {
    if (!data?.abonos) return [];
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return data.abonos.filter((abono) => {
      const haystack = normalize([abono.customer?.name, abono.customer?.document, abono.user, abono.reference, abono.branch].join(" "));
      return words.every((word) => haystack.includes(word));
    });
  }, [data, query]);

  const renderBody = () => {
    if (state.loading) {
      return (
        <div className="rdetail-loading" role="status" aria-live="polite">
          <span className="list-page__sr">Cargando el detalle…</span>
          {Array.from({ length: 5 }, (_, index) => (
            <span className="rdetail-loading__bar" key={index} style={{ "--i": index }} />
          ))}
        </div>
      );
    }
    if (state.error) {
      return (
        <StateMessage tone="error" icon="alert" title="No pudimos cargar el detalle" text={state.error}>
          <Button variant="outline" icon="refresh" onClick={() => setReload((value) => value + 1)}>
            Reintentar
          </Button>
        </StateMessage>
      );
    }
    if (!data) return null;
    const { summary } = data;

    if (abonos) {
      return (
        <div className="rdetail">
          <div className="rdetail-hero">
            <Stat index={0} tone="brand" label={`Entró por ${data.methodLabel}`} value={summary.amount} detail={plural(summary.count, "abono", "abonos")} />
            <Stat index={1} label="Clientes" value={summary.customers} format={(value) => count.format(Math.round(value))} detail="Que abonaron" />
            <Stat index={2} label="Abono promedio" value={summary.average} />
          </div>
          {renderList()}
        </div>
      );
    }

    const highlight = data.method;
    return (
      <div className="rdetail">
        <div className="rdetail-hero">
          {highlight ? (
            <Stat index={0} tone="brand" label={`Entró por ${data.methodLabel}`} value={summary.methodAmount} detail={`${plural(summary.count, "venta", "ventas")} por ${money(summary.total)} en total`} />
          ) : (
            <Stat index={0} tone="brand" label="Vendió" value={summary.total} detail={plural(summary.count, "venta", "ventas")} />
          )}
          <Stat index={1} label="Ventas" value={summary.count} format={(value) => count.format(Math.round(value))} detail={plural(summary.units, "unidad", "unidades")} />
          <Stat index={2} label="Venta promedio" value={summary.average} detail={plural(summary.customers, "cliente registrado", "clientes registrados")} />
          {data.costs ? (
            <Stat index={3} tone="ok" label="Ganancia" value={summary.profit} detail={summary.sold > 0 ? `${Math.round((summary.profit / summary.sold) * 100)}% de lo vendido` : ""} />
          ) : (
            <Stat index={3} label="Descuentos" value={summary.discount} detail={summary.credit > 0 ? `Fiado ${money(summary.credit)}` : "Sin fiado"} />
          )}
        </div>

        {summary.count > 0 && (
          <div className="rdetail-panels">
            <section className="rdetail-panel" style={{ "--i": 0 }}>
              <h3 className="rdetail-panel__title">{highlight ? "Cómo pagaron esas ventas" : "Cómo le pagaron"}</h3>
              <p className="rdetail-panel__hint">{highlight ? `Si una venta se pagó con ${data.methodLabel} y otro medio, salen los dos.` : "Todo lo que recibió, por medio de pago."}</p>
              <PaymentMix payments={data.payments} highlight={highlight} />
            </section>
            <section className="rdetail-panel" style={{ "--i": 1 }}>
              <h3 className="rdetail-panel__title">Lo más vendido</h3>
              <p className="rdetail-panel__hint">{plural(data.productCount, "producto distinto", "productos distintos")}, el de más valor primero.</p>
              <TopProducts products={data.products} productCount={data.productCount} />
            </section>
          </div>
        )}

        {data.byDay.length > 1 && (
          <section className="rdetail-panel rdetail-panel--chart" style={{ "--i": 2 }}>
            <h3 className="rdetail-panel__title">Día a día</h3>
            <AreaChart
              labels={data.byDay.map((row) => String(Number(row.date.slice(8))))}
              titles={data.byDay.map((row) => `${formatDay(row.date)} · ${plural(row.count, "venta", "ventas")}`)}
              animKey={`${title}-${params.from}-${params.to}`}
              formatValue={money}
              ariaLabel="Ventas por día"
              series={[{ name: "Ventas", data: data.byDay.map((row) => row.total), color: "var(--red-600)" }]}
            />
          </section>
        )}

        {renderList()}
      </div>
    );
  };

  const renderList = () => {
    const rows = abonos ? filteredAbonos : filteredSales;
    const all = abonos ? data.abonos : data.sales;
    return (
      <section className="rdetail-list">
        <header className="rdetail-list__head">
          <div>
            <h3 className="rdetail-panel__title">{abonos ? "Los abonos" : "Las ventas"}</h3>
            <p className="rdetail-panel__hint">
              {query ? `${plural(rows.length, "coincide", "coinciden")} de ${count.format(all.length)}` : abonos ? "El más reciente primero." : "La más reciente primero. Toca una para ver sus productos, IMEI y pagos."}
            </p>
          </div>
          {all.length > 3 && (
            <div className="rdetail-list__search">
              <SearchInput value={query} onChange={setQuery} label="Buscar en el detalle" placeholder={abonos ? "Cliente, cédula, referencia…" : "Número, cliente, producto, IMEI…"} />
            </div>
          )}
        </header>
        {all.length === 0 ? (
          <p className="rdetail-empty">{abonos ? "No hubo abonos con este medio en el periodo." : "No hay ventas en el periodo."}</p>
        ) : rows.length === 0 ? (
          <p className="rdetail-empty">Nada coincide con «{query}».</p>
        ) : (
          <ul className="rdetail-sales">
            {abonos
              ? rows.map((abono, index) => <AbonoRow key={abono.id} abono={abono} singleDay={singleDay} index={index} />)
              : rows.map((sale, index) => (
                  <SaleCard key={sale.id} sale={sale} method={data.method} showSeller={!bySeller} singleDay={singleDay} costs={data.costs} index={index} onOpen={setViewingSale} />
                ))}
          </ul>
        )}
        {data.truncated && <p className="rdetail-note">Salen los {count.format(all.length)} más recientes. Para ver todos, acorta el periodo o usa «Ver las ventas».</p>}
      </section>
    );
  };

  return (
    <>
      <Modal open={Boolean(target)} title={title} subtitle={subtitle} icon={target?.method ? "wallet" : "users"} size="xl" onClose={onClose}>
        {renderBody()}
      </Modal>
      <SaleDetailModal saleId={viewingSale} getSale={getSale} onReturned={() => setReload((value) => value + 1)} onClose={() => setViewingSale(null)} />
    </>
  );
};

export default ReportDetailModal;
