import { useEffect, useState } from "react";
import Icon from "../../../components/ui/Icon/Icon";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { claroApi } from "../claroApi";
import { unitCodes } from "./claroCart";
import ClaroServiceForm from "./ClaroServiceForm";
import ClaroElsewhere from "./ClaroElsewhere";
import usePermissions from "../../auth/usePermissions";

const KIND_LABELS = { equipo: "Equipo", sim: "SIM", kit: "Kit" };

/**
 * Resultados del buscador del punto de venta en modo Claro (Fase 68): las unidades disponibles de la sucursal que
 * coinciden con lo escrito (nombre, referencia, marca o parte del IMEI/ICCID) y, abajo, las líneas y recargas.
 * onResults le avisa al punto de venta qué salió, para que Enter agregue la única que coincide.
 */
const ClaroSearch = ({ query, branchId, inCart, onAddUnit, onAddService, onResults }) => {
  const [state, setState] = useState({ items: [], loading: false, error: "", for: "" });
  const [service, setService] = useState(null); // "linea" | "recarga"
  const { can } = usePermissions();
  const text = query.trim();

  useEffect(() => {
    if (text.length < 2 || !branchId) {
      onResults?.([]);
      return undefined;
    }
    let current = true;
    const timer = setTimeout(() => {
      setState((previous) => ({ ...previous, loading: true, error: "" }));
      claroApi
        .searchUnits(text, branchId)
        .then((items) => {
          if (!current) return;
          setState({ items: items ?? [], loading: false, error: "", for: text });
          onResults?.(items ?? []);
        })
        .catch((err) => current && setState({ items: [], loading: false, error: getErrorMessage(err, "No se pudo buscar en Claro."), for: text }));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // onResults cambia en cada render del punto de venta: solo importa lo escrito y la sucursal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, branchId]);

  const items = text.length >= 2 ? state.items : [];

  return (
    <div className="claro-search">
      {state.error && <p className="pos__error">{state.error}</p>}
      {text.length >= 2 && state.loading && items.length === 0 && <p className="pos__hint">Buscando en Claro…</p>}
      {text.length >= 2 && !state.loading && !state.error && state.for === text && items.length === 0 && (
        <p className="pos__hint">Ningún equipo, SIM o kit Claro disponible en esta sucursal coincide.</p>
      )}
      {text.length === 1 && <p className="pos__hint">Escribe al menos 2 letras o números.</p>}

      {items.length > 0 && (
        <ul className="pos__results">
          {items.map((unit, index) => {
            const added = inCart(unit);
            return (
              <li key={unit.id} style={{ "--i": Math.min(index, 8) }}>
                <button type="button" className="pos__result claro-search__result" disabled={added} onClick={() => onAddUnit(unit)}>
                  <span className="pos__result-avatar claro-search__avatar" aria-hidden="true">
                    C
                  </span>
                  <span className="pos__result-main">
                    <span className="pos__result-name">{unit.product.name}</span>
                    <span className="pos__hint">
                      {KIND_LABELS[unit.product.kind] ?? "Claro"} · {unitCodes(unit)}
                    </span>
                  </span>
                  <span className="pos__result-side">
                    <strong>{formatCurrency(unit.product.saleprice)}</strong>
                    <span className="pos__stock pos__stock--ok">{added ? "En la venta" : "Disponible"}</span>
                  </span>
                  <span className="pos__result-add" aria-hidden="true">
                    <Icon name={added ? "check" : "plus"} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Lo que aquí no hay pero sí en otras sucursales, con «Pedir» */}
      {can("claro.sell") && <ClaroElsewhere query={query} branchId={branchId} />}

      {!text && !service && (
        <div className="pos__scan-empty claro-search__empty">
          <span className="pos__scan-art claro-search__art" aria-hidden="true">
            C
          </span>
          <strong>Vendiendo Claro</strong>
          <span>Escribe el nombre o la referencia, o escanea el IMEI o el ICCID. Va en la misma venta y se cobra con el medio de pago que elijas.</span>
        </div>
      )}
      {service ? (
        <ClaroServiceForm
          key={service}
          kind={service}
          onCancel={() => setService(null)}
          onAdd={(line) => {
            onAddService(line);
            setService(null);
          }}
        />
      ) : (
        <div className="claro-search__services" aria-label="Servicios Claro sin equipo">
          <button type="button" className="claro-search__service" onClick={() => setService("linea")}>
            <Icon name="phone" />
            <span>
              <strong>Línea</strong>
              <small>Pospago, portabilidad, migración</small>
            </span>
          </button>
          <button type="button" className="claro-search__service" onClick={() => setService("recarga")}>
            <Icon name="wallet" />
            <span>
              <strong>Recarga</strong>
              <small>Valor y número</small>
            </span>
          </button>
        </div>
      )}

    </div>
  );
};

export default ClaroSearch;
