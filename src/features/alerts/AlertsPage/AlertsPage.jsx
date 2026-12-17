import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Select from "../../../components/forms/Select/Select";
import Pagination from "../../../components/tables/Pagination/Pagination";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import getErrorMessage from "../../../utils/getErrorMessage";
import { LEVELS, agoText, leftText, listAlertBranches, listAlerts, listLowStock, othersText } from "../alertsApi";
import { AlertText } from "../AlertsBell";
import "../../../styles/listPage.css";
import "../alertsBell.css";
import "./alertsPage.css";

const SEARCH_DELAY_MS = 300;
const REFRESH_MS = 30000;

const VIEWS = [
  { value: "", label: "Todos los avisos", icon: "bell" },
  { value: "ventas", label: "Celulares vendidos", icon: "phone" },
  { value: "agotado", label: "Agotados ahora", icon: "alert" },
  { value: "bajo", label: "Por agotarse", icon: "box" },
];
// «Agotados ahora» y «Por agotarse» son el estado de ahora; las otras dos, la historia de los avisos
const isLive = (view) => view === "agotado" || view === "bajo";

const AlertRow = ({ alert }) => {
  const level = LEVELS[alert.level];
  return (
    <li className={`alerts-row alerts-row--${level.tone}`}>
      <span className={`alerts-item__icon alerts-item__icon--${level.tone}`}>
        <Icon name={level.icon} />
      </span>
      <div className="alerts-row__main">
        <span className="alerts-row__title">
          <AlertText alert={alert} />
        </span>
        <small>
          {agoText(alert.createdat)}
          {alert.saleNumber && ` · Venta ${alert.saleNumber}`}
          {alert.user && ` · ${alert.user.name}`}
        </small>
        <small>{othersText(alert.others)}</small>
      </div>
      <div className="alerts-row__side">
        <strong className={`alerts-item__left--${level.tone}`}>{leftText(alert.left)}</strong>
        {alert.now !== alert.left && <small>Hoy hay {alert.now}</small>}
      </div>
    </li>
  );
};

const LowRow = ({ row }) => {
  const level = LEVELS[row.level];
  return (
    <li className={`alerts-row alerts-row--${level.tone}`}>
      <span className={`alerts-item__icon alerts-item__icon--${level.tone}`}>
        <Icon name={level.icon} />
      </span>
      <div className="alerts-row__main">
        <span className="alerts-row__title">
          <strong>{row.product.name}</strong>
        </span>
        <small>
          {row.branch.name} · {row.product.sku}
        </small>
        <small>{othersText(row.others)}</small>
      </div>
      <div className="alerts-row__side">
        <strong className={`alerts-item__left--${level.tone}`}>{leftText(row.quantity)}</strong>
        {row.minimum > 0 && <small>Mínimo {row.minimum}</small>}
      </div>
    </li>
  );
};

/** Inventarios → Alertas (Fase 80): celulares vendidos, agotados y por agotarse en todas las sucursales. */
const AlertsPage = () => {
  const [params, setParams] = useSearchParams();
  const view = params.get("ver") ?? "";
  const branch = params.get("sucursal") ?? "";
  const search = params.get("buscar") ?? "";
  const page = Number(params.get("pagina")) || 1;
  const [text, setText] = useState(search);
  const [branches, setBranches] = useState([]);
  const [state, setState] = useState({ loading: true, error: "", data: null });
  const request = useRef(0);

  const setParam = useCallback(
    (key, value) =>
      setParams((current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, String(value));
        else next.delete(key);
        if (key !== "pagina") next.delete("pagina");
        return next;
      }),
    [setParams]
  );

  const load = useCallback(
    async (silent = false) => {
      const current = ++request.current;
      if (!silent) setState((before) => ({ ...before, loading: true, error: "" }));
      const filters = { page, ...(branch && { idbranch: branch }), ...(search && { search }) };
      try {
        const data = isLive(view) ? await listLowStock({ ...filters, state: view }) : await listAlerts({ ...filters, ...(view && { kind: view }) });
        if (current === request.current) setState({ loading: false, error: "", data: { ...data, view } });
      } catch (error) {
        if (current === request.current && !silent) setState({ loading: false, error: getErrorMessage(error, "No se pudieron cargar las alertas."), data: null });
      }
    },
    [view, branch, search, page]
  );

  useEffect(() => {
    load();
    const timer = setInterval(() => load(true), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    listAlertBranches()
      .then(setBranches)
      .catch(() => {}); // sin la lista, solo falta el filtro
  }, []);

  useEffect(() => {
    const value = text.trim();
    if (value === search) return undefined;
    const timer = setTimeout(() => setParam("buscar", value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, search, setParam]);

  // Al cambiar de vista, los datos viejos son de otra forma: no se pintan
  const data = state.data?.view === view ? state.data : null;

  const renderContent = () => {
    if (state.error) {
      return (
        <StateMessage tone="error" icon="alert" title="No pudimos cargar las alertas" text={state.error}>
          <Button variant="outline" icon="refresh" onClick={() => load()}>
            Reintentar
          </Button>
        </StateMessage>
      );
    }
    if (!data) return <p role="status">Cargando las alertas…</p>;
    if (data.items.length === 0) {
      return (
        <StateMessage
          icon="check"
          title={search || branch ? "Sin resultados" : isLive(view) ? "Todo bien surtido" : "Todavía no hay avisos"}
          text={search || branch ? "No hay nada con esos filtros." : isLive(view) ? "No hay productos en ese estado en ninguna sucursal." : "Aquí sale cada celular que se venda y cada producto que se esté agotando."}
        />
      );
    }
    return (
      <div aria-busy={state.loading}>
        <ul className="alerts-rows">{data.items.map((item) => (isLive(view) ? <LowRow key={item.id} row={item} /> : <AlertRow key={item.id} alert={item} />))}</ul>
        <Pagination page={data.page} pages={data.pages} total={data.total} label={isLive(view) ? "productos" : "avisos"} disabled={state.loading} onChange={(value) => setParam("pagina", value)} />
      </div>
    );
  };

  return (
    <section className="list-page">
      <header className="list-page__header">
        <div>
          <h1 className="list-page__title">Alertas</h1>
          <p className="list-page__subtitle">Los celulares que se venden y los productos que se están agotando, en todas las sucursales.</p>
        </div>
      </header>

      <div className="alerts-views" role="group" aria-label="Qué ver">
        {VIEWS.map((item) => (
          <button key={item.value} type="button" aria-pressed={view === item.value} className={`alerts-view ${view === item.value ? "alerts-view--on" : ""}`.trim()} onClick={() => setParam("ver", item.value)}>
            <Icon name={item.icon} />
            {item.label}
          </button>
        ))}
      </div>

      <div className="list-page__card">
        <div className="alerts-page__filters">
          <SearchInput label="Buscar producto" placeholder="Nombre o código" value={text} onChange={setText} />
          <Select
            label="Sucursal"
            placeholder="Todas las sucursales"
            options={branches.map((item) => ({ value: String(item.id), label: item.name }))}
            value={branch}
            onChange={(event) => setParam("sucursal", event.target.value)}
          />
        </div>
        {renderContent()}
      </div>
    </section>
  );
};

export default AlertsPage;
