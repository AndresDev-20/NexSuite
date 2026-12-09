import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import ReportTable from "../../reports/center/ReportTable";
import { formatValue, isNumeric } from "../../reports/center/reportFormat";
import { downloadBook, getAccounts, getBook, getCostCenters, getThirdParties } from "../accountingApi";
import { firstOfMonth, formatDay, todayInColombia } from "../accountingFormat";
import useLoad from "../useLoad";

const BOOKS = [
  { value: "income", group: "estados", icon: "sparkles", label: "Estado de resultados", hint: "Cuánto se vendió, cuánto costó, los gastos y la ganancia del rango; por sucursal si eliges su centro de costo." },
  { value: "balance", group: "estados", icon: "shield", label: "Estado de situación financiera", hint: "Lo que tiene el negocio, lo que debe y su patrimonio a la fecha «Hasta»." },
  { value: "reconciliation", group: "controles", icon: "check", label: "Conciliación con los módulos", hint: "Saldos de hoy: inventario, cartera, proveedores, bodega y apartados contra la contabilidad. Todo debería decir «Cuadra»." },
  { value: "unposted", group: "controles", icon: "alert", label: "Operaciones sin asiento", hint: "Operaciones desde la fecha de corte que no quedaron en la contabilidad. Debería estar vacío." },
  { value: "trial", group: "libros", icon: "text", label: "Balance de prueba", hint: "Todas las cuentas hasta el nivel que elijas, con la prueba de que débitos = créditos." },
  { value: "journal", group: "libros", icon: "ticket", label: "Libro diario", hint: "Cada línea de cada comprobante, en orden." },
  { value: "ledger", group: "libros", icon: "inbox", label: "Libro mayor y balances", hint: "Cuentas de 4 dígitos: saldo anterior, débitos, créditos y saldo final." },
  { value: "auxiliary", group: "libros", icon: "search", label: "Libro auxiliar", hint: "Los movimientos de una cuenta (y sus subcuentas) con saldo corrido." },
  { value: "thirdparties", group: "libros", icon: "users", label: "Saldos por tercero", hint: "Cuánto debe o se le debe a cada tercero, por cuenta." },
];
const GROUPS = [
  { key: "estados", label: "Estados financieros" },
  { key: "controles", label: "Controles" },
  { key: "libros", label: "Libros contables" },
];
/** Libros a una fecha (sin «Desde») o a hoy (sin fechas). */
const AT_DATE = ["balance"];
const NO_DATES = ["reconciliation", "unposted"];
const LEVELS = [
  { value: "1", label: "Clase" },
  { value: "2", label: "Grupo" },
  { value: "3", label: "Cuenta" },
  { value: "4", label: "Subcuenta" },
  { value: "5", label: "Auxiliar" },
];

/**
 * Libros (Fase 66): diario, mayor y balances, balance de prueba, auxiliar y saldos por tercero. Fase 67: estados
 * financieros, conciliación con los módulos y operaciones sin asiento. Excel y PDF con «Exportar».
 */
const Books = ({ can }) => {
  const toast = useToast();
  const today = todayInColombia();
  const [form, setForm] = useState({ type: "income", from: firstOfMonth(today), to: today, level: "3", idaccount: "", idthirdparty: "", idcostcenter: "" });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");
  const options = useLoad(async () => {
    const [accounts, centers, thirds] = await Promise.all([getAccounts({ active: true }), getCostCenters(), getThirdParties({ pageSize: 200 })]);
    return { accounts, centers, thirds: thirds.items };
  }, []);
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const book = BOOKS.find((item) => item.value === form.type);
  const needsAccount = form.type === "auxiliary";
  const hasLevel = ["trial", "balance", "income"].includes(form.type);
  const levels = form.type === "trial" ? LEVELS : LEVELS.slice(1, 4);

  const params = () => ({
    ...(!NO_DATES.includes(form.type) && !AT_DATE.includes(form.type) && { from: form.from || undefined }),
    ...(!NO_DATES.includes(form.type) && { to: form.to || undefined }),
    ...(hasLevel && { level: Math.min(Number(form.level), form.type === "trial" ? 5 : 4) }),
    ...(["auxiliary", "thirdparties"].includes(form.type) && form.idaccount && { idaccount: Number(form.idaccount) }),
    ...(form.type !== "ledger" && form.type !== "trial" && form.idthirdparty && { idthirdparty: Number(form.idthirdparty) }),
    ...(!NO_DATES.includes(form.type) && form.idcostcenter && { idcostcenter: Number(form.idcostcenter) }),
  });

  const show = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      setReport(await getBook(form.type, params()));
    } catch (requestError) {
      setReport(null);
      setError(getErrorMessage(requestError, "No se pudo armar el libro."));
    } finally {
      setLoading(false);
    }
  };

  const download = async (format) => {
    setDownloading(format);
    try {
      const fileName = await downloadBook(form.type, params(), format);
      toast.success(`Descargado: ${fileName}`);
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, "No se pudo descargar el libro."));
    } finally {
      setDownloading("");
    }
  };

  return (
    <div className="acc-stack">
      <div className="acc-catalog" role="radiogroup" aria-label="Informe">
        {GROUPS.map((group) => (
          <div key={group.key} className="acc-catalog__group">
            <span className="acc-catalog__label">{group.label}</span>
            <div className="acc-catalog__items">
              {BOOKS.filter((item) => item.group === group.key).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={form.type === item.value}
                  className={`acc-catalog__item ${form.type === item.value ? "acc-catalog__item--active" : ""}`.trim()}
                  onClick={() => {
                    setForm((current) => ({ ...current, type: item.value }));
                    setReport(null);
                  }}
                >
                  <Icon name={item.icon} className="acc-catalog__icon" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <form className="acc-card acc-books" onSubmit={show}>
        <div className="acc-books__head">
          <strong>{book?.label}</strong>
          <span>{book?.hint}</span>
        </div>
        <div className="acc-form__grid">
          {!NO_DATES.includes(form.type) && !AT_DATE.includes(form.type) && <Field label="Desde" type="date" required value={form.from} onChange={set("from")} />}
          {!NO_DATES.includes(form.type) && <Field label={AT_DATE.includes(form.type) ? "A la fecha" : "Hasta"} type="date" required value={form.to} onChange={set("to")} />}
          {hasLevel && <Select label="Hasta el nivel" value={levels.some((item) => item.value === form.level) ? form.level : "3"} options={levels} onChange={set("level")} />}
          {["auxiliary", "thirdparties"].includes(form.type) && (
            <Select
              label={needsAccount ? "Cuenta *" : "Cuenta"}
              value={form.idaccount}
              placeholder={needsAccount ? "Elige la cuenta" : "Todas"}
              options={(options.data?.accounts ?? []).map((account) => ({ value: String(account.id), label: `${account.code} ${account.name}` }))}
              onChange={set("idaccount")}
            />
          )}
          {["journal", "auxiliary", "thirdparties"].includes(form.type) && (
            <Select label="Tercero" value={form.idthirdparty} placeholder="Todos" options={(options.data?.thirds ?? []).map((third) => ({ value: String(third.id), label: `${third.name} · ${third.document}` }))} onChange={set("idthirdparty")} />
          )}
          {!NO_DATES.includes(form.type) && <Select label="Centro de costo" value={form.idcostcenter} placeholder="Todos" options={(options.data?.centers ?? []).map((center) => ({ value: String(center.id), label: `${center.code} · ${center.name}` }))} onChange={set("idcostcenter")} />}
        </div>
        <div className="acc-books__actions">
          <Button type="submit" icon="search" disabled={loading || (needsAccount && !form.idaccount)}>
            {loading ? "Armando…" : "Ver informe"}
          </Button>
          {can("accounting.export") && (
            <>
              <Button variant="outline" icon="download" disabled={Boolean(downloading) || (needsAccount && !form.idaccount)} onClick={() => download("excel")}>
                {downloading === "excel" ? "Descargando…" : "Excel"}
              </Button>
              <Button variant="outline" icon="download" disabled={Boolean(downloading) || (needsAccount && !form.idaccount)} onClick={() => download("pdf")}>
                {downloading === "pdf" ? "Descargando…" : "PDF"}
              </Button>
            </>
          )}
        </div>
      </form>
      {error && <StateMessage icon="alert" tone="error" title="No se pudo armar el libro" text={error} />}
      {!report && !error && !loading && <StateMessage icon="text" title="Elige el informe y el rango" text="Luego pulsa «Ver informe»." />}
      {report && (
        <div className="acc-stack">
          <p className="acc-note">
            <strong>{report.heading ?? report.title}</strong> · {report.filters.from === report.filters.to ? `Al ${formatDay(report.filters.to)}` : `Del ${formatDay(report.filters.from)} al ${formatDay(report.filters.to)}`}
            {report.scopeText ? ` · ${report.scopeText}` : ""}
          </p>
          {report.summary.length > 0 && (
            <div className="sheet__kpis acc-kpis">
              {report.summary.map((item) => (
                <div key={item.key} className="sheet__kpi acc-kpi">
                  <span className="sheet__kpi-label">{item.label}</span>
                  <strong className={`sheet__kpi-value ${isNumeric(item.format) && Number(item.value) < 0 ? "report-cell--negative" : ""}`.trim()}>{formatValue(item.value, item.format)}</strong>
                </div>
              ))}
            </div>
          )}
          {report.tables.every((table) => table.rows.length === 0) ? (
            <StateMessage icon="search" title="Sin movimientos en ese rango" text="Prueba con otras fechas o sin filtros." />
          ) : (
            report.tables.map((table) => <ReportTable key={`${table.key}-${report.filters.from}-${report.filters.to}`} table={table} />)
          )}
        </div>
      )}
    </div>
  );
};

export default Books;
