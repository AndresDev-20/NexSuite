import { useState } from "react";
import { Link, NavLink, Navigate, useParams } from "react-router-dom";
import Icon from "../../components/ui/Icon/Icon";
import usePermissions from "../auth/usePermissions";
import Overview from "./sections/Overview";
import Entries from "./sections/Entries";
import Books from "./sections/Books";
import AdvancedHub from "./sections/AdvancedHub";
import { ADVANCED } from "./advancedSections";
import { getSettings } from "./accountingApi";
import { formatDay } from "./accountingFormat";
import useLoad from "./useLoad";
import "../../styles/listPage.css";
import "../../styles/sheet.css";
import "./accounting.css";

/** Lo que ve el administrador: tres vistas, siempre arriba. */
const MAIN = [
  { key: "resumen", label: "Resumen", icon: "home", Component: Overview, title: "Cómo va el negocio", subtitle: "Lo que tiene, lo que debe y cuánto ganó. NexSuite lleva la contabilidad solo." },
  { key: "libros", label: "Informes", icon: "text", Component: Books, title: "Informes", subtitle: "Estados financieros, controles y libros contables, listos para Excel y PDF." },
  { key: "comprobantes", label: "Comprobantes", icon: "ticket", Component: Entries, title: "Comprobantes", subtitle: "Cada operación deja su comprobante. No se editan ni se borran: se corrigen con un reverso." },
];

const STATUS = {
  apagado: { label: "Apagada", tone: "off" },
  sombra: { label: "En línea", tone: "on" },
  estricto: { label: "En línea · estricto", tone: "on" },
};

/** Estado de la contabilidad en el encabezado: un punto que late cuando está encendida. */
const StatusPill = ({ version }) => {
  const { data } = useLoad(() => getSettings(), [version]);
  if (!data) return <span className="acc-pill acc-pill--ghost">Cargando…</span>;
  const status = STATUS[data.mode] ?? STATUS.apagado;
  return (
    <span className={`acc-pill acc-pill--${status.tone}`}>
      <span className="acc-pill__dot" aria-hidden="true" />
      {status.label}
      {data.mode !== "apagado" && data.startdate && <span className="acc-pill__meta">desde {formatDay(data.startdate)}</span>}
    </span>
  );
};

/**
 * Contabilidad PUC (Fases 66 y 67): NexSuite es el contador. Un encabezado tipo centro de control con tres vistas para
 * el administrador (Resumen, Informes, Comprobantes) y un centro de ajustes en tarjetas para lo técnico, que solo ve
 * quien tiene «Configurar la contabilidad». Cada acción revisa su permiso en el servidor.
 */
const AccountingPage = () => {
  const { section } = useParams();
  const { can } = usePermissions();
  const [version, setVersion] = useState(0);
  const technical = can("accounting.configure");
  const main = MAIN.find((item) => item.key === section);
  const advanced = technical ? ADVANCED.find((item) => item.key === section) : null;
  const hub = technical && section === "avanzado";
  if (!main && !advanced && !hub) return <Navigate to="/contabilidad/resumen" replace />;

  const title = main?.title ?? (hub ? "Ajustes avanzados" : advanced.label);
  const subtitle = main?.subtitle ?? (hub ? "La parte técnica. NexSuite ya trae todo listo: entra solo si necesitas revisar o cambiar algo." : advanced.description);
  const Component = main?.Component ?? advanced?.Component;

  return (
    <section className="list-page accounting">
      <header className="acc-hero">
        <div className="acc-hero__glow" aria-hidden="true" />
        <div className="acc-hero__top">
          <div className="acc-hero__heading">
            <span className="acc-hero__eyebrow">Contabilidad · PUC Decreto 2650</span>
            <h1 className="acc-hero__title">{title}</h1>
            <p className="acc-hero__subtitle">{subtitle}</p>
          </div>
          <StatusPill version={version} />
        </div>
        <nav className="acc-nav" aria-label="Vistas de la contabilidad">
          {MAIN.map((item) => (
            <NavLink key={item.key} to={`/contabilidad/${item.key}`} className={({ isActive }) => `acc-nav__item ${isActive ? "acc-nav__item--active" : ""}`.trim()}>
              <Icon name={item.icon} className="acc-nav__icon" />
              {item.label}
            </NavLink>
          ))}
          {technical && (
            <NavLink to="/contabilidad/avanzado" className={() => `acc-nav__item acc-nav__item--end ${hub || advanced ? "acc-nav__item--active" : ""}`.trim()}>
              <Icon name="settings" className="acc-nav__icon" />
              Ajustes avanzados
            </NavLink>
          )}
        </nav>
      </header>

      {advanced && (
        <nav className="acc-crumbs" aria-label="Estás en">
          <Link to="/contabilidad/avanzado">Ajustes avanzados</Link>
          <Icon name="chevron" className="acc-crumbs__sep" />
          <span aria-current="page">{advanced.label}</span>
        </nav>
      )}

      {hub ? <AdvancedHub /> : <Component can={can} onChanged={() => setVersion((current) => current + 1)} />}
    </section>
  );
};

export default AccountingPage;
