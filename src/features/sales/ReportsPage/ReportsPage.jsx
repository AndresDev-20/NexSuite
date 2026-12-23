import { useEffect, useMemo, useState } from "react";
import PrintClosingButton from "../../cash/PrintClosingButton";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import DataTable from "../../../components/tables/DataTable/DataTable";
import usePermissions from "../../auth/usePermissions";
import useActiveBranch from "../../branches/useActiveBranch";
import { AnimatedNumber, AreaChart } from "../../dashboard/charts";
import { formatDay } from "../../purchases/orders/orderOptions";
import { downloadReport } from "../../reports/reportsApi";
import DailyHistory from "./DailyHistory";
import ReportDetailModal from "./ReportDetailModal";
import SoldProducts from "./SoldProducts";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getMethodLabel } from "../sales/useSales";
import useSalesReport, { PERIODS, periodRange } from "../reports/useSalesReport";
import { todayInColombia } from "../../../utils/dates";
import { formatCurrency } from "../../../utils/money";
import "../../../styles/listPage.css";
import "../../../styles/sheet.css";
import "../../dashboard/styles/dashboard.css";
import "../SalesPage/salesPage.css";
import "./reportsPage.css";

const PRODUCTS_SHOWN = 15;
const quantityFormatter = new Intl.NumberFormat("es-CO");

const formatMoney = (value) => formatCurrency(Math.round(value));
const getInitials = (name) =>
  name.split(" ").filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

const salesLabel = (count) => `${quantityFormatter.format(count)} ${count === 1 ? "venta" : "ventas"}`;
const marginOf = (profit, total) => (total > 0 ? `${Math.round((profit / total) * 100)}% del vendido` : "");

/** Columnas de ventas por sucursal o día; con costos agrega ganancia. */
const figureColumns = (first, costs) => [
  first,
  { key: "count", header: "Ventas", render: (row) => quantityFormatter.format(row.count) },
  { key: "total", header: "Vendido", render: (row) => <strong>{formatCurrency(row.total)}</strong> },
  { key: "credit", header: "Fiado", render: (row) => (row.credit > 0 ? formatCurrency(row.credit) : "—") },
  ...(costs ? [{ key: "profit", header: "Ganancia", render: (row) => formatCurrency(row.profit) }] : []),
];

/** Cifra principal: el número cuenta hasta su valor y la tarjeta entra en cascada (index). */
const Kpi = ({ label, value, detail, tone, index }) => (
  <div className={`reports-kpi ${tone ? `reports-kpi--${tone}` : ""}`.trim()} style={{ "--i": index }}>
    <span className="reports-kpi__label">{label}</span>
    <strong className="reports-kpi__value">
      <AnimatedNumber value={value} format={formatMoney} />
    </strong>
    {detail && <span className="reports-kpi__detail">{detail}</span>}
  </div>
);

/** Fase 93: qué turnos suma el efectivo entregado y qué falta por contar o por recibir. */
const handoverDetail = ({ counted, toCount, toReceive }) =>
  [
    counted > 0 && `${counted} ${counted === 1 ? "turno contado" : "turnos contados"}`,
    toCount > 0 && `${toCount === 1 ? "falta" : "faltan"} ${toCount} por contar`,
    toReceive > 0 && `${toReceive} por recibir`,
  ]
    .filter(Boolean)
    .join(" · ");

/** Fase 95: lo que se fió en esas fechas y cuánto ya se descontó (abonos y devoluciones). */
const creditDetail = ({ credit, creditOwed }) => {
  const settled = credit - creditOwed;
  const status = creditOwed <= 0 ? "ya no deben nada" : settled > 0 ? `ya se descontaron ${formatCurrency(settled)}` : "sin abonos todavía";
  return `Se fió ${formatCurrency(credit)} en estas fechas · ${status}`;
};

const Section = ({ title, subtitle, index = 0, children }) => (
  <section className="list-page__card reports-section" style={{ "--i": index }}>
    <header className="reports-section__head">
      <h2 className="reports-section__title">{title}</h2>
      {subtitle && <p className="reports-section__subtitle">{subtitle}</p>}
    </header>
    {children}
  </section>
);

/** Devoluciones y cambios por garantía entregados en el periodo (se restan de lo vendido y la ganancia). */
const WarrantiesSection = ({ warranties, costs, index }) => {
  const { refunds, exchanges } = warranties;
  const parts = [refunds.credit > 0 && `${formatCurrency(refunds.credit)} rebajado de deudas`, refunds.cash > 0 && `${formatCurrency(refunds.cash)} en efectivo`].filter(Boolean);
  return (
    <Section title="Garantías" subtitle="Devoluciones y cambios entregados en el periodo." index={index}>
      <ul className="sheet__rows">
        <li className="sheet__row reports-rise" style={{ "--i": 0 }}>
          <div className="sheet__row-main">
            <span className="sheet__row-title">Dinero devuelto</span>
            <span className="sheet__row-meta">
              {refunds.count} {refunds.count === 1 ? "devolución" : "devoluciones"}
              {parts.length > 0 && ` · ${parts.join(" y ")}`}
            </span>
          </div>
          <div className="sheet__row-side">
            <span className="sheet__number">−{formatCurrency(refunds.amount)}</span>
          </div>
        </li>
        <li className="sheet__row reports-rise" style={{ "--i": 1 }}>
          <div className="sheet__row-main">
            <span className="sheet__row-title">Cambios por otro equipo</span>
            <span className="sheet__row-meta">
              {exchanges.count} {exchanges.count === 1 ? "cambio" : "cambios"}
              {costs ? " · lo que costaron los equipos entregados" : ""}
            </span>
          </div>
          {costs && (
            <div className="sheet__row-side">
              <span className="sheet__number">−{formatCurrency(exchanges.cost)}</span>
            </div>
          )}
        </li>
      </ul>
    </Section>
  );
};

/** Devoluciones de venta del periodo (Fase 46): restan de lo vendido; el dinero salió por cada medio. */
const ReturnsSection = ({ returns, costs, index }) => (
  <Section title="Devoluciones de venta" subtitle="Lo que los clientes devolvieron en el periodo; los productos volvieron al inventario." index={index}>
    <ul className="sheet__rows">
      <li className="sheet__row reports-rise" style={{ "--i": 0 }}>
        <div className="sheet__row-main">
          <span className="sheet__row-title">Valor devuelto</span>
          <span className="sheet__row-meta">
            {returns.count} {returns.count === 1 ? "devolución" : "devoluciones"}
            {returns.credit > 0 && ` · ${formatCurrency(returns.credit)} rebajado de deudas`}
            {costs && returns.cost !== null && ` · ${formatCurrency(returns.cost)} de costo volvió al inventario`}
          </span>
        </div>
        <div className="sheet__row-side">
          <span className="sheet__number">−{formatCurrency(returns.amount)}</span>
        </div>
      </li>
      {returns.byMethod.map((row, position) => (
        <li className="sheet__row reports-rise" style={{ "--i": position + 1 }} key={row.method}>
          <div className="sheet__row-main">
            <span className="sheet__row-title">{row.label}</span>
            <span className="sheet__row-meta">{row.method === "efectivo" ? "Salió de las cajas" : "Salió por fuera de la caja"}</span>
          </div>
          <div className="sheet__row-side">
            <span className="sheet__number">−{formatCurrency(row.amount)}</span>
          </div>
        </li>
      ))}
    </ul>
    <Link className="sheet__link" to="/ventas/devoluciones">
      Ver las devoluciones
    </Link>
  </Section>
);

/** Gastos del periodo por categoría (13.3): se restan de la ganancia. */
const ExpensesSection = ({ expenses, index, costs }) => {
  const max = Math.max(...expenses.byCategory.map((row) => row.amount), 1);
  return (
    <Section title="Gastos" subtitle={`${expenses.count} ${expenses.count === 1 ? "gasto" : "gastos"} en el periodo${costs ? ": se restan de la ganancia." : "."}`} index={index}>
      <ul className="sheet__rows">
        {expenses.byCategory.map((row, position) => (
          <li className="sheet__row reports-rise" key={row.name} style={{ "--i": position }}>
            <div className="sheet__row-main">
              <span className="sheet__row-title">{row.name}</span>
              <span className="sheet__row-meta">
                {row.count} {row.count === 1 ? "gasto" : "gastos"}
              </span>
              <div className="rank__bar reports-bar">
                <span className="rank__fill rank__fill--dark" style={{ "--w": `${(row.amount / max) * 100}%`, "--i": position }} />
              </div>
            </div>
            <div className="sheet__row-side">
              <span className="sheet__number">−{formatCurrency(row.amount)}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="reports-note">
        Total gastado: <strong>{formatCurrency(expenses.total)}</strong>
      </p>
    </Section>
  );
};

/** 2026-12-11: una fila que abre el detalle (clic, Enter o espacio). */
const clickable = (onOpen, label) => ({
  role: "button",
  tabIndex: 0,
  "aria-label": label,
  onClick: onOpen,
  onKeyDown: (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  },
});

const OpenHint = () => <span className="reports-clickable__hint">Ver detalle ›</span>;

/** Lo que entró por medio de pago (ventas y abonos de cartera). El crédito no es dinero: va aparte. Cada fila abre sus ventas. */
const MoneyIn = ({ report, branchFiltered, onOpen }) => {
  const sales = report.byMethod.filter((row) => row.method !== "credito");
  const credit = report.byMethod.find((row) => row.method === "credito");
  const salesMoney = sales.reduce((sum, row) => sum + row.amount, 0);
  const abonos = report.receivablePayments;
  const total = salesMoney + (abonos?.total ?? 0);
  const max = Math.max(...sales.map((row) => row.amount), ...(abonos?.byMethod ?? []).map((row) => row.amount), 1);
  const bar = (amount, position, dark = false) => (
    <div className="rank__bar reports-bar">
      <span className={`rank__fill ${dark ? "rank__fill--dark" : ""}`.trim()} style={{ "--w": `${(amount / max) * 100}%`, "--i": position }} />
    </div>
  );

  return (
    <Section title="Lo que entró" subtitle="Por medio de pago. Solo el efectivo va a la caja. Toca uno para ver sus ventas." index={0}>
      <ul className="sheet__rows">
        {sales.length === 0 && <li className="sheet__empty">No entró dinero por ventas.</li>}
        {sales.map((row, position) => (
          <li
            className="sheet__row reports-rise reports-clickable"
            key={`venta-${row.method}`}
            style={{ "--i": position }}
            {...clickable(() => onOpen({ method: row.method, label: getMethodLabel(row.method) }), `Ver las ventas pagadas con ${getMethodLabel(row.method)}`)}
          >
            <div className="sheet__row-main">
              <span className="sheet__row-title">{getMethodLabel(row.method)}</span>
              <span className="sheet__row-meta">
                Ventas · {row.count} {row.count === 1 ? "pago" : "pagos"} <OpenHint />
              </span>
              {bar(row.amount, position)}
            </div>
            <div className="sheet__row-side">
              <span className="sheet__number">{formatCurrency(row.amount)}</span>
            </div>
          </li>
        ))}
        {abonos?.byMethod.map((row, position) => (
          <li
            className="sheet__row reports-rise reports-clickable"
            key={`abono-${row.method}`}
            style={{ "--i": sales.length + position }}
            {...clickable(() => onOpen({ method: row.method, label: getMethodLabel(row.method), kind: "abonos" }), `Ver los abonos de cartera con ${getMethodLabel(row.method)}`)}
          >
            <div className="sheet__row-main">
              <span className="sheet__row-title">{getMethodLabel(row.method)}</span>
              <span className="sheet__row-meta">
                Abonos de cartera · {row.count} {row.count === 1 ? "abono" : "abonos"} <OpenHint />
              </span>
              {bar(row.amount, sales.length + position, true)}
            </div>
            <div className="sheet__row-side">
              <span className="sheet__number">{formatCurrency(row.amount)}</span>
            </div>
          </li>
        ))}
        <li className="sheet__row reports-total">
          <div className="sheet__row-main">
            <span className="sheet__row-title">Total recibido</span>
          </div>
          <div className="sheet__row-side">
            <span className="sheet__number">
              <AnimatedNumber value={total} format={formatMoney} />
            </span>
          </div>
        </li>
      </ul>
      {credit && (
        <p className="reports-note">
          Además se fiaron <strong>{formatCurrency(credit.amount)}</strong> ({credit.count} {credit.count === 1 ? "venta" : "ventas"}): no es dinero
          recibido. Lo que falta por cobrar está en Cartera.
        </p>
      )}
      {branchFiltered && <p className="reports-note">Los abonos de cartera no son de una sucursal: para verlos, elige «Todas mis sucursales».</p>}
    </Section>
  );
};

/**
 * Reportes de ventas: cuadre del día (o del periodo), lo que entró por medio de pago, ventas por
 * vendedor y por sucursal, día a día y productos vendidos. Sigue la sucursal activa del encabezado.
 */
const ReportsPage = () => {
  const { report, loading, error, getReport } = useSalesReport();
  const { activeBranchId, activeBranch } = useActiveBranch();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showAllProducts, setShowAllProducts] = useState(false);
  // 2026-12-11: el medio de pago o el vendedor que se tocó (abre la ventana con sus ventas)
  const [detail, setDetail] = useState(null);
  const { can } = usePermissions();
  const today = todayInColombia();
  // Fase 79 (2026-12-14): sin «Ver ventas de otros días» solo hoy, sin periodos ni fechas (el servidor rechaza otras fechas)
  const canPeriods = can("sales.periods");

  const from = canPeriods ? searchParams.get("from") || today : today;
  const to = canPeriods ? searchParams.get("to") || from : today;
  const iduser = searchParams.get("iduser") || "";
  const period = PERIODS.find((item) => {
    const range = periodRange(item.value, today);
    return range.from === from && range.to === to;
  })?.value;

  // Los filtros quedan en la dirección (se puede volver atrás o compartir el enlace)
  const setFilters = ({ from: nextFrom = from, to: nextTo = to, iduser: nextUser = iduser }) => {
    const next = {};
    if (nextFrom !== today || nextTo !== today) Object.assign(next, { from: nextFrom, to: nextTo });
    if (nextUser) next.iduser = nextUser;
    setSearchParams(next);
  };
  const setRange = (range) => setFilters(range);

  const paramsOf = () => ({ from, to, ...(activeBranchId && { idbranch: activeBranchId }), ...(iduser && { iduser }) });

  useEffect(() => {
    getReport({ from, to, ...(activeBranchId && { idbranch: activeBranchId }), ...(iduser && { iduser }) });
  }, [from, to, activeBranchId, iduser, getReport]);

  const sellerOptions = (report?.sellers ?? []).map((seller) => ({ value: String(seller.id), label: seller.name }));
  const sellerName = report?.sellers.find((seller) => String(seller.id) === iduser)?.name;

  const costs = Boolean(report?.costs);
  const singleDay = from === to;

  const toast = useToast();
  const [downloading, setDownloading] = useState(false);
  const downloadClose = async () => {
    setDownloading(true);
    try {
      await downloadReport("sales/close", paramsOf(), singleDay ? `cuadre-${from}.xlsx` : `cuadre-${from}-a-${to}.xlsx`);
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo descargar el cuadre. Inténtalo de nuevo."));
    } finally {
      setDownloading(false);
    }
  };
  const branchColumns = useMemo(
    () => figureColumns({ key: "name", header: "Sucursal", primary: true, render: (row) => <strong>{row.name}</strong> }, costs),
    [costs]
  );
  const productColumns = useMemo(
    () => [
      {
        key: "name",
        header: "Producto",
        primary: true,
        render: (row) => (
          <div className="reports-product">
            <strong>{row.name}</strong>
            <span className="reports-product__sku">{row.sku}</span>
          </div>
        ),
      },
      { key: "quantity", header: "Cantidad", render: (row) => quantityFormatter.format(row.quantity) },
      { key: "total", header: "Vendido", render: (row) => <strong>{formatCurrency(row.total)}</strong> },
      ...(costs ? [{ key: "profit", header: "Ganancia", render: (row) => formatCurrency(row.profit) }] : []),
    ],
    [costs]
  );

  // Los filtros del reporte para la ventana de detalle (estables mientras no cambien)
  const detailParams = useMemo(() => ({ from, to, ...(activeBranchId && { idbranch: activeBranchId }), ...(iduser && { iduser }) }), [from, to, activeBranchId, iduser]);

  // Cambiar periodo, vendedor o sucursal vuelve a animar el reporte
  const animKey = `${from}-${to}-${activeBranchId ?? "all"}-${iduser}`;
  const periodLabel = singleDay ? formatDay(from) : `${formatDay(from)} al ${formatDay(to)}`;
  const historyLink = `/ventas/historial?from=${from}&to=${to}${iduser ? `&iduser=${iduser}${sellerName ? `&vendedor=${encodeURIComponent(sellerName)}` : ""}` : ""}`;

  const renderReport = () => {
    if (loading && !report) {
      return (
        <div role="status" aria-live="polite" className="list-page__card">
          <span className="list-page__sr">Cargando el reporte…</span>
          <ul className="list-page__skeleton" aria-hidden="true">
            {Array.from({ length: 4 }, (_, index) => (
              <li className="list-page__skeleton-item" key={index} />
            ))}
          </ul>
        </div>
      );
    }
    if (error) {
      return (
        <StateMessage tone="error" icon="alert" title="No pudimos cargar el reporte" text={error}>
          <Button variant="outline" icon="refresh" onClick={() => getReport(paramsOf())}>
            Reintentar
          </Button>
        </StateMessage>
      );
    }
    if (!report) return null;

    const { totals, warranties } = report;
    const hasWarranties = warranties.refunds.count + warranties.exchanges.count > 0;
    const hasReturns = report.returns.count > 0;
    const hasExpenses = Boolean(report.expenses && report.expenses.count > 0);
    // De la ganancia de las ventas a la que se muestra: menos garantías y devoluciones (Fase 46) y menos gastos
    const deductions = [
      (hasWarranties || hasReturns) && `${hasReturns ? (hasWarranties ? "devoluciones y garantías" : "devoluciones") : "garantías"} ${formatCurrency(totals.profit - totals.netProfit)}`,
      hasExpenses && `gastos ${formatCurrency(totals.expenses)}`,
    ].filter(Boolean);
    const profitDetail = deductions.length
      ? `Ventas ${formatCurrency(totals.profit)} − ${deductions.join(" − ")}`
      : marginOf(totals.finalProfit, totals.net) || "Sin ventas";
    // Fase 93: el efectivo entregado sale cuando hubo turnos en el periodo
    const cash = report.cash?.sessions > 0 ? report.cash : null;
    const kpiCount = (costs ? 4 : 3) + (cash ? 1 : 0) + (totals.surcharge > 0 ? 1 : 0);
    const products = showAllProducts ? report.products : report.products.slice(0, PRODUCTS_SHOWN);

    return (
      <div className={`reports ${loading ? "reports--loading" : ""}`.trim()} aria-busy={loading} key={animKey}>
        {/* De 3 a 6 cifras según los permisos y el periodo; la rejilla se acomoda */}
        <div className={`reports-kpis ${kpiCount === 4 ? "" : "reports-kpis--three"}`.trim()}>
          {/* Pedido del 2026-11-24: el número grande es lo que quedó (neto de devoluciones); lo bruto va debajo */}
          <Kpi
            index={0}
            label={totals.refunds + totals.returns > 0 ? "Vendido (neto)" : "Vendido"}
            value={totals.net}
            detail={
              totals.refunds + totals.returns > 0
                ? `${salesLabel(totals.count)} por ${formatCurrency(totals.total)} − ${formatCurrency(totals.refunds + totals.returns)} devuelto`
                : salesLabel(totals.count)
            }
          />
          {costs && <Kpi index={1} label="Ganancia" value={totals.finalProfit} detail={profitDetail} tone="ok" />}
          <Kpi
            index={2}
            label={totals.credit > 0 ? "Falta por cobrar" : "Fiado"}
            value={totals.creditOwed}
            detail={totals.credit > 0 ? creditDetail(totals) : "Sin ventas fiadas"}
            tone={totals.creditOwed > 0 ? "warning" : undefined}
          />
          <Kpi index={3} label="Descuentos" value={totals.discount} detail={`Sobre ${formatCurrency(totals.subtotal)} de lista`} />
          {cash && (
            <Kpi index={4} label="Efectivo entregado" value={cash.handover} detail={handoverDetail(cash)} tone={cash.toCount > 0 ? "warning" : undefined} />
          )}
          {totals.surcharge > 0 && (
            <Kpi index={5} label="Recargo de financieras" value={totals.surcharge} detail="Lo que pagan de más las financieras: no entra a la caja ni es ganancia" />
          )}
        </div>
        {costs && (
          <p className="reports-note">
            Ganancia = lo vendido menos lo que costó lo vendido, menos lo devuelto (en garantía y devoluciones de venta; lo devuelto en venta recupera su costo) y el costo de los cambios por garantía
            {report.expenses ? ", menos los gastos del negocio." : ". Los gastos del negocio los ve quien tiene «Ver gastos»."}
          </p>
        )}

        {totals.count === 0 && !report.receivablePayments?.total && !hasWarranties && !hasReturns && !hasExpenses ? (
          <StateMessage icon="cart" title="No hubo ventas" text={`No hay ventas ${singleDay ? "ese día" : "en ese periodo"}${activeBranch ? ` en ${activeBranch.name}` : ""}.`} />
        ) : (
          <>
            <div className="reports-grid">
              <MoneyIn report={report} branchFiltered={Boolean(activeBranchId)} onOpen={setDetail} />
              {hasWarranties && <WarrantiesSection warranties={warranties} costs={costs} index={1} />}
              {hasReturns && <ReturnsSection returns={report.returns} costs={costs} index={1} />}
              {hasExpenses && <ExpensesSection expenses={report.expenses} index={2} costs={costs} />}
              {report.scope === "todas" && report.bySeller.length > 0 && (
                <Section title="Por vendedor" subtitle="Quién vendió más primero. Toca uno para ver sus ventas." index={1}>
                  <ol className="rank">
                    {report.bySeller.map((row, position) => (
                      <li
                        className={`rank__item ${row.id ? "reports-clickable" : ""}`.trim()}
                        key={row.id ?? "sin-vendedor"}
                        style={{ "--i": position }}
                        {...(row.id && clickable(() => setDetail({ iduser: row.id, name: row.name }), `Ver las ventas de ${row.name}`))}
                      >
                        <span className="rank__avatar">{getInitials(row.name || "?")}</span>
                        <div className="rank__body">
                          <div className="rank__row">
                            <span className="rank__name">{row.name || "—"}</span>
                            <strong className="rank__amount">{formatCurrency(row.total)}</strong>
                          </div>
                          <div className="rank__bar">
                            <span className="rank__fill" style={{ "--w": `${(row.total / Math.max(report.bySeller[0].total, 1)) * 100}%`, "--i": position }} />
                          </div>
                          <span className="rank__meta">
                            {salesLabel(row.count)}
                            {row.credit > 0 && ` · fiado ${formatCurrency(row.credit)}`}
                            {row.profit !== null && ` · ganancia ${formatCurrency(row.profit)}`} {row.id && <OpenHint />}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Section>
              )}
            </div>

            {report.byBranch.length > 1 && (
              <Section title="Por sucursal" index={2}>
                <DataTable caption="Ventas por sucursal" columns={branchColumns} rows={report.byBranch} getRowKey={(row) => row.id} />
              </Section>
            )}

            {!singleDay && report.byDay.length > 0 && (
              <Section title="Día a día" subtitle="Una fila por día, con el total del periodo (también en «Cuadre en Excel»)." index={3}>
                {report.byDay.length > 1 && (
                  <AreaChart
                    labels={report.byDay.map((row) => String(Number(row.date.slice(8))))}
                    titles={report.byDay.map((row) => formatDay(row.date))}
                    animKey={animKey}
                    formatValue={formatMoney}
                    ariaLabel={costs ? "Ventas y ganancia por día" : "Ventas por día"}
                    series={[
                      { name: "Ventas", data: report.byDay.map((row) => row.total), color: "var(--red-600)" },
                      ...(costs ? [{ name: "Ganancia", data: report.byDay.map((row) => row.profit), color: "var(--chart-ink)" }] : []),
                    ]}
                  />
                )}
                <DailyHistory params={paramsOf()} />
              </Section>
            )}

            {report.products.length > 0 && (
              <Section index={4} title="Productos vendidos" subtitle={`${report.products.length} ${report.products.length === 1 ? "producto" : "productos"}, el de más valor vendido primero.`}>
                {/* Fase 22: el resumen por producto o el detalle de cada venta (como el sistema anterior), con Excel */}
                <SoldProducts params={paramsOf()} fileName={singleDay ? `productos-vendidos-${from}.xlsx` : `productos-vendidos-${from}-a-${to}.xlsx`}>
                  <DataTable caption="Productos vendidos" columns={productColumns} rows={products} getRowKey={(row) => row.id} />
                  {report.products.length > PRODUCTS_SHOWN && (
                    <button type="button" className="sheet__link" onClick={() => setShowAllProducts((current) => !current)}>
                      {showAllProducts ? "Ver menos" : `Ver los ${report.products.length} productos`}
                    </button>
                  )}
                </SoldProducts>
              </Section>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <section className="list-page">
      <header className="list-page__header">
        <div>
          <h1 className="list-page__title">Reportes de ventas</h1>
          <p className="list-page__subtitle">
            {report?.scope === "propias" ? "Tus ventas" : sellerName ? `Las ventas de ${sellerName}` : "Las ventas de tus sucursales"}
            {activeBranch ? ` · ${activeBranch.name}` : ""} · {periodLabel}
          </p>
        </div>
        <div className="list-page__actions">
          {/* Fase 20: el cuadre del periodo elegido en Excel (detalle, ganancia del día, medios, abonos y cajas) */}
          <Button icon="download" onClick={downloadClose} disabled={downloading}>
            {downloading ? "Preparando…" : "Cuadre en Excel"}
          </Button>
          {/* Fase 35: la tirilla del cuadre del día (de un solo día) para la impresora térmica */}
          {singleDay && <PrintClosingButton label="Tirilla del día" day={{ date: from, ...(activeBranchId && { idbranch: activeBranchId }) }} />}
          {/* Fase 48: el balance pide también «Ver ganancias» */}
          {can("reports.balance") && can("profits.read") && (
            <Link className="pos-new-sale balance-link" to="/ventas/balance">
              Balance mensual
            </Link>
          )}
          <Link className="pos-new-sale" to={historyLink}>
            Ver las ventas
          </Link>
        </div>
      </header>

      <div className="list-page__card reports-filters">
        {canPeriods && (
        <div className="sheet__chips" role="group" aria-label="Periodo">
          {PERIODS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`sheet__chip ${period === item.value ? "sheet__chip--on" : ""}`.trim()}
              aria-pressed={period === item.value}
              onClick={() => setRange(periodRange(item.value, today))}
            >
              {item.label}
            </button>
          ))}
        </div>
        )}
        {!canPeriods && <p className="reports-filters__today">Ventas de hoy</p>}
        <div className="reports-filters__dates">
          {report?.scope === "todas" && (
            <Select
              className="reports-filters__seller"
              label="Vendedor"
              placeholder="Todos los vendedores"
              options={sellerOptions}
              value={iduser}
              onChange={(event) => setFilters({ iduser: event.target.value })}
            />
          )}
          {canPeriods && (
            <>
              <Field label="Desde" type="date" max={to} value={from} onChange={(event) => event.target.value && setRange({ from: event.target.value, to })} />
              <Field label="Hasta" type="date" min={from} max={today} value={to} onChange={(event) => event.target.value && setRange({ from, to: event.target.value })} />
            </>
          )}
        </div>
      </div>

      {renderReport()}

      <ReportDetailModal target={detail} params={detailParams} periodLabel={`${periodLabel}${activeBranch ? ` · ${activeBranch.name}` : ""}`} onClose={() => setDetail(null)} />

    </section>
  );
};

export default ReportsPage;
