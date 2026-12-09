import { useId, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import usePermissions from "../../features/auth/usePermissions";
import Icon from "../ui/Icon/Icon";
import NAV_ITEMS from "./navItems";
import { useWarehouseEnabled } from "../../features/inventory/warehouse/warehouseApi";
import { useClaroEnabled } from "../../features/claro/module/claroModule";
import "./menu.css";


const getLinkClass =
  (block) =>
  ({ isActive }) =>
    `${block} ${isActive ? `${block}--active` : ""}`.trim();

const MenuGroup = ({
  item,
  index,
  id,
  isActive,
  isOpen,
  onToggle,
  onNavigate,
}) => (
  <li className="menu__item" style={{ "--i": index }}>
    <button
      type="button"
      className={`menu__link ${isActive ? "menu__link--active" : ""}`.trim()}
      aria-expanded={isOpen}
      aria-controls={id}
      onClick={onToggle}
    >
      <span className="menu__icon-box">
        <Icon name={item.icon} className="menu__icon" />
      </span>
      <span className="menu__text">{item.label}</span>
      <Icon
        name="chevron"
        className={`menu__chevron ${isOpen ? "menu__chevron--open" : ""}`.trim()}
      />
    </button>

    <div
      id={id}
      className={`menu__submenu ${isOpen ? "menu__submenu--open" : ""}`.trim()}
    >
      <div className="menu__submenu-inner">
        <ul className="menu__sublist">
          {item.children.map((child) =>
            child.heading ? (
              <li key={`heading-${child.heading}`} className="menu__subheading">
                {child.heading}
              </li>
            ) : (
            <li key={child.to}>
              <NavLink
                to={child.to}
                end={child.end}
                onClick={onNavigate}
                className={getLinkClass("menu__sublink")}
              >
                {child.label}
              </NavLink>
            </li>
            ),
          )}
        </ul>
      </div>
    </div>
  </li>
);

/** Quita los títulos de grupo que se quedaron sin opciones debajo (por permisos). */
const withoutEmptyHeadings = (children) =>
  children.filter((child, index) => !child.heading || (children[index + 1] && !children[index + 1].heading));

const Menu = ({ onNavigate }) => {
  const { pathname } = useLocation();
  const { can } = usePermissions();
  // Opciones que dependen de algo que el negocio prende o apaga (la bodega, Fase 47)
  const warehouseEnabled = useWarehouseEnabled();
  const claroEnabled = useClaroEnabled();
  const baseId = useId(); // el Menu se monta en el sidebar y en el drawer: los ids no pueden repetirse
  // Un solo grupo abierto (acordeón). Lo que abre o cierra el usuario vale mientras siga en la misma
  // página; al navegar queda abierto solo el grupo de la página actual y los demás se cierran
  const [manual, setManual] = useState({ pathname: null, label: null }); // label null = todos cerrados

  // Deja solo lo que el usuario puede ver; un grupo sin opciones desaparece
  const items = useMemo(
    () =>
      NAV_ITEMS.filter((item) => item.feature !== "claro" || claroEnabled === true).map((item) =>
        item.children
          ? {
              ...item,
              children: withoutEmptyHeadings(
                item.children.filter((child) => child.heading || (can(child.permission) && (!child.feature || (child.feature === "warehouse" && warehouseEnabled === true)))),
              ),
            }
          : item,
      ).filter((item) =>
        item.children ? item.children.some((child) => !child.heading) : can(item.permission),
      ),
    [can, warehouseEnabled, claroEnabled],
  );

  const isGroupActive = (item) =>
    item.children.some((child) => child.to && pathname.startsWith(child.to));
  const activeGroup = items.find((item) => item.children && isGroupActive(item))?.label ?? null;
  const openLabel = manual.pathname === pathname ? manual.label : activeGroup;
  const isGroupOpen = (item) => openLabel === item.label;
  // Abrir un grupo cierra el que estaba abierto; tocar el abierto lo cierra
  const toggleGroup = (item) =>
    setManual({ pathname, label: openLabel === item.label ? null : item.label });

  return (
    <nav className="menu" aria-label="Navegación principal">
      <ul className="menu__list">
        {items.map((item, index) =>
          item.children ? (
            <MenuGroup
              key={item.label}
              item={item}
              index={index}
              id={`${baseId}-submenu-${index}`}
              isActive={isGroupActive(item)}
              isOpen={isGroupOpen(item)}
              onToggle={() => toggleGroup(item)}
              onNavigate={onNavigate}
            />
          ) : item.newTab ? (
            // Se abre en otra pestaña (la tienda en línea): el sistema queda abierto en esta
            <li className="menu__item" key={item.to} style={{ "--i": index }}>
              <a className="menu__link" href={`#${item.to}`} target="_blank" rel="noopener noreferrer" onClick={onNavigate}>
                <span className="menu__icon-box">
                  <Icon name={item.icon} className="menu__icon" />
                </span>
                <span className="menu__text">{item.label}</span>
                <span className="menu__external" aria-hidden="true">
                  ↗
                </span>
                <span className="menu__sr">(se abre en otra pestaña)</span>
              </a>
            </li>
          ) : (
            <li className="menu__item" key={item.to} style={{ "--i": index }}>
              <NavLink
                to={item.to}
                end
                onClick={onNavigate}
                className={getLinkClass("menu__link")}
              >
                <span className="menu__icon-box">
                  <Icon name={item.icon} className="menu__icon" />
                </span>
                <span className="menu__text">{item.label}</span>
              </NavLink>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
};

export default Menu;
