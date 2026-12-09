import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { AnimatedNumber } from "../../dashboard/charts";
import BarChart from "../../reports/center/BarChart";
import ReportTable from "../../reports/center/ReportTable";
import { formatValue, formatterOf, isNumeric } from "../../reports/center/reportFormat";
import { claroApi } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { MonthField } from "../closing/closingShared";
import { thisMonth } from "../closing/month";
import "../../../styles/sheet.css";
import "../../sales/ReportsPage/reportsPage.css";
import "../../sales/BalancePage/balancePage.css";
import "../../dashboard/styles/dashboard.css";
import "../../reports/reports.css";
import "../../reports/center/reportCenter.css";

/** Los 8 informes de Claro (plan §8). month: usa el mes; seller: se puede filtrar por asesor. */
const REPORTS = [
  { type: "calculadora", label: "Calculadora Claro", hint: "Las columnas del Excel del distribuidor", month: true, seller: true },
  { type: "ganancia", label: "Ganancia Claro", hint: "P y G Claro del mes y 6 meses", month: true },
  { type: "conciliacion", label: "Conciliación", hint: "Esperado contra pagado, venta por venta", month: true, seller: true },
  { type: "legalizaciones", label: "Legalizaciones pendientes", hint: "Sin legalizar y con cuántos días", month: true, seller: true },
  { type: "comisiones", label: "Comisiones de asesores", hint: "Lo pagado y lo que se les debe", month: true, seller: true },
  { type: "metas", label: "Metas de contado", hint: "Avance y acelerador en juego", month: true, seller: true },
  { type: "inventario", label: "Inventario Claro", hint: "Unidades a hoy, costo y consignación" },
  { type: "unidad", label: "Historia de una unidad", hint: "Por IMEI o ICCID", code: true },
];

const ReportView = ({ report }) => {
  const [tab, setTab] = useState(report.tables[0]?.key);
  const table = report.tables.find((item) => item.key === tab) ?? report.tables[0];
  const money = formatterOf("money");
  return (
    <div className="reports balance claro-report">
      {report.description && <p className="claro-intro">{report.description}</p>}
      <p className="balance-status">
        {report.scopeText}
        {report.closed === false && " · mes abierto: lo esperado es provisional"}
      </p>
      <div className="reports-kpis report-center-kpis">
        {report.summary.map((item, index) => {
          const negative = isNumeric(item.format) && Number(item.value) < 0;
          return (
            <div className="reports-kpi" key={item.key} style={{ "--i": index }}>
              <span className="reports-kpi__label">{item.label}</span>
              <strong className={`reports-kpi__value ${negative ? "report-cell--negative" : ""}`.trim()}>
                {isNumeric(item.format) && item.value !== null ? <AnimatedNumber value={Number(item.value)} format={formatterOf(item.format)} /> : formatValue(item.value, item.format)}
              </strong>
            </div>
          );
        })}
      </div>
      {report.series.map((serie) => (
        <section key={serie.key} className="claro-panel" aria-label={serie.title}>
          <h3 className="claro-panel__title">{serie.title}</h3>
          <BarChart
            data={serie.data}
            series={serie.keys.map((key) => ({ key, name: key === "profit" ? "Utilidad Claro" : "Ingreso Claro" }))}
            formatValue={money}
            ariaLabel={serie.title}
            animKey={report.type}
          />
        </section>
      ))}
      <section className="list-page__card balance-data reports-section" aria-label="Detalle del informe">
        {report.tables.length > 1 && (
          <div className="sheet__chips balance-tabs" role="tablist" aria-label="Tablas del informe">
            {report.tables.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={table?.key === item.key}
                className={`sheet__chip ${table?.key === item.key ? "sheet__chip--on" : ""}`.trim()}
                onClick={() => setTab(item.key)}
              >
                {item.title} ({item.rows.length})
              </button>
            ))}
          </div>
        )}
        {table &&
          (table.rows.length === 0 ? (
            <StateMessage icon="search" title={`${table.title}: sin datos`} text="Prueba con otro mes, otra sucursal u otro asesor." />
          ) : (
            <>
              {report.tables.length === 1 && <h3 className="report-table__title">{table.title}</h3>}
              <ReportTable key={`${report.type}-${table.key}`} table={table} />
            </>
          ))}
      </section>
    </div>
  );
};

/**
 * Claro → Informes (C6): los 8 informes del plan en pantalla, y cada uno en Excel y PDF con los mismos datos.
 * Filtran por mes, sucursal y asesor (los que apliquen). Costos y ganancia se protegen en el servidor.
 */
const ReportsSection = () => {
  const toast = useToast();
  const [type, setType] = useState("calculadora");
  const [month, setMonth] = useState(thisMonth);
  const [idbranch, setIdbranch] = useState("");
  const [iduser, setIduser] = useState("");
  const [code, setCode] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const current = REPORTS.find((item) => item.type === type);
  const branches = useLoad(() => claroApi.branches(), [], "");
  const sellers = useLoad(() => claroApi.sellers(), [], "");

  const params = {
    ...(current.month && { month }),
    ...(!current.code && idbranch && { idbranch }),
    ...(current.seller && iduser && { iduser }),
    ...(current.code && { code: search }),
  };
  const key = JSON.stringify([type, params]);
  const report = useLoad(() => (current.code && !search ? Promise.resolve(null) : claroApi.report(type, params)), [key], "No se pudo armar el informe.");

  const download = async (format) => {
    setBusy(format);
    try {
      const name = await claroApi.downloadReport(type, params, format);
      toast.success(`Se descargó ${name}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo descargar el informe."));
    } finally {
      setBusy("");
    }
  };

  const branchOptions = (branches.data ?? []).map((branch) => ({ value: String(branch.id), label: branch.nameBranch }));
  const sellerOptions = (sellers.data ?? []).map((seller) => ({ value: String(seller.id), label: seller.name ?? `${seller.firstNames ?? ""} ${seller.lastNames ?? ""}`.trim() }));
  const data = report.data;

  return (
    <div className="claro-stack">
      <div className="claro-report-picker" role="tablist" aria-label="Qué informe ver">
        {REPORTS.map((item) => (
          <button
            key={item.type}
            type="button"
            role="tab"
            aria-selected={type === item.type}
            className={`claro-report-picker__item ${type === item.type ? "is-on" : ""}`.trim()}
            onClick={() => setType(item.type)}
          >
            <strong>{item.label}</strong>
            <small>{item.hint}</small>
          </button>
        ))}
      </div>

      <div className="claro-toolbar">
        {current.month && <MonthField value={month} onChange={setMonth} />}
        {!current.code && branchOptions.length > 1 && (
          <Select label="Sucursal" placeholder="Todas las sucursales" options={branchOptions} value={idbranch} onChange={(event) => setIdbranch(event.target.value)} />
        )}
        {current.seller && sellerOptions.length > 0 && (
          <Select label="Asesor" placeholder="Todos los asesores" options={sellerOptions} value={iduser} onChange={(event) => setIduser(event.target.value)} />
        )}
        {current.code && (
          <form
            className="claro-report-code"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(code.trim());
            }}
          >
            <Field label="IMEI o ICCID" value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="off" />
            <Button type="submit" icon="search" disabled={!code.trim()}>
              Buscar
            </Button>
          </form>
        )}
        <div className="claro-report-actions">
          <Button variant="outline" icon="download" onClick={() => download("excel")} disabled={!data || Boolean(busy)} >
            {busy === "excel" ? "Descargando…" : "Excel"}
          </Button>
          <Button variant="outline" icon="download" onClick={() => download("pdf")} disabled={!data || Boolean(busy)} >
            {busy === "pdf" ? "Descargando…" : "PDF"}
          </Button>
        </div>
      </div>

      {current.code && !search ? (
        <StateMessage icon="search" title="Busca una unidad" text="Escribe o escanea el IMEI o el ICCID para ver todo lo que le pasó." />
      ) : !data ? (
        <SectionState loading={report.loading} error={report.error} onRetry={report.reload} label="informe" />
      ) : (
        <ReportView key={key} report={data} />
      )}
    </div>
  );
};

export default ReportsSection;
