import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../../../components/ui/Icon/Icon";
import { searchAvailability } from "../../inventory/requests/requestsApi";
import "./otherBranchesStock.css";

const SEARCH_DELAY_MS = 350;
const MIN_LENGTH = 2;

/**
 * Vender: lo que no hay en esta sucursal pero sí en otras (aunque el vendedor no tenga acceso a ellas). Muestra cuántas
 * unidades tiene cada sucursal y «Pedir» abre Pedidos entre sucursales con el pedido ya lleno. Con «Pedir a otra sucursal».
 * localStock(id): lo disponible aquí (undefined si el producto no está en esta sucursal).
 */
const OtherBranchesStock = ({ query, branchId, localStock }) => {
  const navigate = useNavigate();
  const term = query.trim();
  const [found, setFound] = useState({ key: "", products: [], branches: [] });

  useEffect(() => {
    if (term.length < MIN_LENGTH) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      searchAvailability(term)
        .then((data) => active && setFound({ key: term, products: data.products ?? [], branches: data.branches ?? [] }))
        .catch(() => active && setFound({ key: term, products: [], branches: [] }));
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term]);

  const rows = useMemo(() => {
    if (term.length < MIN_LENGTH || found.key !== term) return [];
    return found.products
      .filter((product) => !(localStock(product.id) > 0))
      .map((product) => ({
        product,
        branches: found.branches
          .filter((branch) => branch.id !== Number(branchId) && Number(product.stock?.[branch.id] ?? 0) > 0)
          .map((branch) => ({ ...branch, quantity: Number(product.stock[branch.id]) }))
          .sort((a, b) => b.quantity - a.quantity),
      }))
      .filter((row) => row.branches.length > 0);
  }, [found, term, branchId, localStock]);

  if (rows.length === 0) return null;

  const ask = (product, branch) =>
    navigate("/inventario/pedidos", {
      state: {
        request: {
          idbranch: Number(branchId),
          source: { id: branch.id, name: branch.nameBranch },
          product: { id: product.id, name: product.nameproduct, sku: product.sku, hasSerial: product.hasserial, available: branch.quantity },
        },
      },
    });

  return (
    <section className="other-stock" aria-label="En otras sucursales">
      <header className="other-stock__head">
        <Icon name="store" />
        <span>
          <strong>En otras sucursales</strong>
          <small>No hay en esta sucursal. Pídelo a la que lo tiene.</small>
        </span>
      </header>
      <ul className="other-stock__list">
        {rows.map(({ product, branches }, index) => (
          <li key={product.id} className="other-stock__item" style={{ "--i": Math.min(index, 8) }}>
            <span className="other-stock__product">
              <strong>{product.nameproduct}</strong>
              <small>
                {product.sku}
                {product.hasserial && " · con serial"}
              </small>
            </span>
            <span className="other-stock__branches">
              {branches.map((branch) => (
                <span key={branch.id} className="other-stock__branch">
                  <span className="other-stock__branch-name">{branch.nameBranch}</span>
                  <span className="other-stock__qty">{branch.quantity === 1 ? "1 und." : `${branch.quantity} und.`}</span>
                  <button type="button" className="other-stock__ask" onClick={() => ask(product, branch)} title={`Pedir ${product.nameproduct} a ${branch.nameBranch}`}>
                    Pedir
                  </button>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default OtherBranchesStock;
