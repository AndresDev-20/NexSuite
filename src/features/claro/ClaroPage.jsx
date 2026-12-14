import { Navigate, NavLink, useParams } from "react-router-dom";
import StateMessage from "../../components/feadback/StateMessage/StateMessage";
import { useClaroEnabled } from "./module/claroModule";
import usePermissions from "../auth/usePermissions";
import Icon from "../../components/ui/Icon/Icon";
import ProductsSection from "./sections/ProductsSection";
import RatesSection from "./sections/RatesSection";
import IncentivesSection from "./sections/IncentivesSection";
import LineRatesSection from "./sections/LineRatesSection";
import CalculatorSection from "./sections/CalculatorSection";
import SettingsSection from "./sections/SettingsSection";
import StockSection from "./inventory/StockSection";
import ReceiptsSection from "./inventory/ReceiptsSection";
import TransfersSection from "./inventory/TransfersSection";
import ClaroRequestsSection from "./requests/ClaroRequestsSection";
import ReturnsSection from "./inventory/ReturnsSection";
import SalesSection from "./sections/SalesSection";
import ClosingSection from "./closing/ClosingSection";
import SellerCommissionsSection from "./closing/SellerCommissionsSection";
import SettlementsSection from "./settlement/SettlementsSection";
import ProfitSection from "./profit/ProfitSection";
import ReportsSection from "./reports/ReportsSection";
import ClaroCashSection from "./cash/ClaroCashSection";
import ClaroExpensesSection from "./expenses/ClaroExpensesSection";
import "../../styles/listPage.css";
import "./claro.css";
import ClaroMark from "./ClaroMark";

/**
 * Inventarios Claro (Fase 68, docs/PLAN-INVENTARIOS-CLARO.md). Módulo aparte del inventario normal.
 * C1: catálogo, comisiones de Claro, incentivos de marca, prepago y pospago, calculadora y ajustes.
 * C2: inventario por unidad (IMEI/ICCID), entradas, traslados, devoluciones al distribuidor y bajas.
 * C3: lo vendido en el punto de venta (Ventas Claro), con su legalización.
 * C4: metas de contado y cierre del mes, comisiones de los asesores Claro y devolución del cliente.
 * C5: liquidación del distribuidor (esperado contra pagado) y el Resumen con la ganancia Claro.
 * C6: los 8 informes (pantalla, Excel y PDF) y las tablas de un mes nuevo desde el Excel del distribuidor.
 * C8: la Caja Claro (una por sucursal, con su turno), aparte de las cajas de la tienda.
 */
const SECTIONS = [
  { key: "resumen", label: "Resumen", icon: "chart", Component: ProfitSection, permission: "claro.reports" },
  { key: "informes", label: "Informes", icon: "report", Component: ReportsSection, permission: "claro.reports" },
  { key: "inventario", label: "Inventario", icon: "box", Component: StockSection },
  { key: "entradas", label: "Entradas", icon: "inbox", Component: ReceiptsSection },
  { key: "traslados", label: "Traslados", icon: "truck", Component: TransfersSection },
  { key: "pedidos", label: "Pedidos", icon: "inbox", Component: ClaroRequestsSection },
  { key: "devoluciones", label: "Devoluciones y bajas", icon: "undo", Component: ReturnsSection },
  { key: "caja", label: "Caja", icon: "wallet", Component: ClaroCashSection },
  { key: "ventas", label: "Ventas Claro", icon: "cart", Component: SalesSection },
  { key: "metas", label: "Metas y cierre", icon: "target", Component: ClosingSection, permission: ["claro.reports", "claro.settle"] },
  { key: "asesores", label: "Comisiones de asesores", icon: "users", Component: SellerCommissionsSection, permission: ["claro.reports", "claro.settle"] },
  { key: "liquidaciones", label: "Liquidaciones", icon: "receipt", Component: SettlementsSection, permission: "claro.settle" },
  { key: "gastos", label: "Gastos Claro", icon: "wallet", Component: ClaroExpensesSection, permission: "claro.expenses" },
  { key: "productos", label: "Productos", icon: "tag", Component: ProductsSection },
  { key: "comisiones", label: "Comisiones Claro", icon: "percent", Component: RatesSection, permission: ["claro.reports", "claro.products-manage"] },
  { key: "incentivos", label: "Incentivos de marca", icon: "gift", Component: IncentivesSection, permission: ["claro.reports", "claro.products-manage"] },
  { key: "lineas", label: "Prepago y pospago", icon: "signal", Component: LineRatesSection, permission: ["claro.reports", "claro.products-manage"] },
  { key: "calculadora", label: "Calculadora", icon: "calculator", Component: CalculatorSection, permission: ["claro.reports", "claro.products-manage"] },
  { key: "ajustes", label: "Ajustes", icon: "settings", Component: SettingsSection, permission: ["claro.reports", "claro.products-manage"] },
];

/** El menú en tres grupos: arriba se elige el grupo y debajo salen sus secciones. */
const GROUPS = [
  { key: "dia", label: "Día a día", hint: "Cobrar, vender y mover equipos", icon: "store", sections: ["caja", "ventas", "inventario", "entradas", "traslados", "pedidos", "devoluciones"] },
  { key: "resultados", label: "Resultados", hint: "Ganancia, metas, pagos y gastos", icon: "chart", sections: ["resumen", "informes", "metas", "asesores", "liquidaciones", "gastos"] },
  { key: "ajustes", label: "Configuración", hint: "Productos, tarifas y ajustes", icon: "settings", sections: ["productos", "comisiones", "incentivos", "lineas", "calculadora", "ajustes"] },
];

const ClaroPage = () => {
  const { section } = useParams();
  const { can } = usePermissions();
  const claroEnabled = useClaroEnabled();
  const visible = SECTIONS.filter((item) => !item.permission || can(item.permission));
  const current = visible.find((item) => item.key === section);
  // Con el módulo apagado (Configuración → Datos del negocio), Claro no existe
  if (claroEnabled === null) return null;
  if (claroEnabled === false) {
    return (
      <section className="list-page">
        <StateMessage icon="settings" title="El módulo Claro está apagado" text="Se prende en Configuración → Datos del negocio → «Usar el módulo Claro»." />
      </section>
    );
  }
  if (!current) return <Navigate to={can("claro.reports") ? "/claro/resumen" : "/claro/inventario"} replace />;

  const groups = GROUPS.map((group) => ({ ...group, items: group.sections.map((key) => visible.find((item) => item.key === key)).filter(Boolean) })).filter(
    (group) => group.items.length > 0
  );
  const currentGroup = groups.find((group) => group.items.includes(current));
  const canManage = can("claro.products-manage");
  const { Component } = current;

  return (
    <section className="list-page claro-page">
      <header className="claro-page__hero">
        <ClaroMark size="lg" tone="white" />
        <div>
          <p className="claro-page__eyebrow">Módulo aparte · no se mezcla con el inventario normal</p>
          <h1 className="list-page__title claro-page__title">Inventarios Claro</h1>
          <p className="claro-page__subtitle">
            Equipos y SIM de Claro con sus propias comisiones, incentivos y ganancia.
          </p>
        </div>
      </header>

      <nav className="claro-nav" aria-label="Secciones de Claro">
        <div className="claro-nav__groups">
          {groups.map((group) => (
            <NavLink
              key={group.key}
              to={`/claro/${group.items[0].key}`}
              className={`claro-nav__group ${group === currentGroup ? "claro-nav__group--active" : ""}`.trim()}
              aria-current={group === currentGroup ? "true" : undefined}
            >
              <span className="claro-nav__group-icon">
                <Icon name={group.icon} />
              </span>
              <span className="claro-nav__group-text">
                <strong>{group.label}</strong>
                <small>{group.hint}</small>
              </span>
            </NavLink>
          ))}
        </div>
        <div className="claro-nav__items" key={currentGroup.key}>
          {currentGroup.items.map((item) => (
            <NavLink
              key={item.key}
              to={`/claro/${item.key}`}
              className={({ isActive }) => `claro-nav__item ${isActive ? "claro-nav__item--active" : ""}`.trim()}
            >
              <Icon name={item.icon} className="claro-nav__item-icon" />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="list-page__card claro-page__card">
        <div className="claro-page__panel" key={current.key}>
          <Component canManage={canManage} canStock={can("claro.stock-manage")} canSeeCosts={can("costs.read")} />
        </div>
      </div>
    </section>
  );
};

export default ClaroPage;
