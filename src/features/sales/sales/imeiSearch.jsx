import { useEffect, useState } from "react";
import api from "../../../api/client";
import { unwrap } from "../../../utils/apiResponse";
import { formatCurrency } from "../../../utils/money";

/*
 * Buscar por IMEI mientras se escribe (2026-11-28): en Vender y en Pedido a caja, si lo escrito parece un IMEI o un
 * serial (sin espacios, 5 o más caracteres y con números), se buscan las unidades disponibles de la sucursal que lo
 * contienen (completo o una parte, por ejemplo los últimos dígitos) y se muestran para tocarlas. Las apartadas en
 * pedidos a caja no salen. Sin permiso de ver unidades, no hace nada.
 */
const DELAY_MS = 300;
const MAX_MATCHES = 8;

const clean = (text) => String(text ?? "").replace(/\s+/g, "");
/** ¿Lo escrito puede ser (parte de) un IMEI o serial? */
export const looksLikeSerial = (text) => {
  const value = clean(text);
  return value.length >= 5 && /\d/.test(value) && /^[0-9A-Za-z-]+$/.test(value);
};

/** La unidad que es exactamente lo escrito (IMEI 1 o IMEI 2). */
export const exactUnit = (units, text) => {
  const value = clean(text).toUpperCase();
  return units.find((unit) => unit.serial === value || (unit.imei2 && unit.imei2.toUpperCase() === value)) ?? null;
};

/** Para agregar al carrito: solo lo que la línea necesita de la unidad. */
// 2026-12-14: con sus meses de garantía, para mostrarlos en el carrito
export const unitForCart = (unit) => ({ id: unit.id, serial: unit.serial, imei2: unit.imei2 ?? null, serialtype: unit.serialtype, warrantymonths: unit.warrantymonths ?? unit.warrantyMonths ?? null });

/** Las unidades disponibles de la sucursal que coinciden con lo escrito. Devuelve { matches, searching }. */
export const useImeiMatches = (branchId, query) => {
  const value = clean(query);
  const active = Boolean(branchId) && looksLikeSerial(value);
  const [state, setState] = useState({ key: "", matches: [] });
  const key = `${branchId}|${value}`;

  useEffect(() => {
    if (!active) return undefined;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const units = unwrap(await api.get("/product-units", { params: { search: value, idbranch: branchId, status: "disponible" } })) ?? [];
        if (current) setState({ key, matches: units.filter((unit) => !unit.reserved).slice(0, MAX_MATCHES) });
      } catch {
        // Sin permiso de ver unidades o sin conexión: se queda la búsqueda por nombre
        if (current) setState({ key, matches: [] });
      }
    }, DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [active, branchId, value, key]);

  if (!active) return { matches: [], searching: false };
  return { matches: state.key === key ? state.matches : [], searching: state.key !== key };
};

/** La lista de IMEI encontrados. productOf(idproduct) → producto (para nombre y precio); onPick(unit, product). */
export const ImeiMatches = ({ matches, productOf, inCart = () => false, onPick }) =>
  matches.length > 0 && (
    <ul className="pos__results pos__imei-results" aria-label="IMEI encontrados">
      {matches.map((unit, index) => {
        const product = productOf(unit.idproduct);
        const taken = inCart(unit.id);
        return (
          <li key={unit.id} style={{ "--i": Math.min(index, 8) }}>
            <button type="button" className="pos__result" disabled={!product || taken} onClick={() => onPick(unit, product)}>
              <span className="pos__result-avatar pos__result-avatar--serial" aria-hidden="true">
                #
              </span>
              <span className="pos__result-main">
                <span className="pos__result-name">{product?.name ?? unit.product?.nameproduct ?? "Producto"}</span>
                <span className="pos__hint">
                  IMEI {unit.serial}
                  {unit.imei2 && ` · ${unit.imei2}`}
                  {taken && " · ya está en la venta"}
                </span>
              </span>
              {product && (
                <span className="pos__result-side">
                  <strong>{formatCurrency(product.salePrice)}</strong>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
