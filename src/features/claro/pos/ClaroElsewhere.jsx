import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../../../components/ui/Icon/Icon";
import { formatCurrency } from "../../../utils/money";
import { claroApi } from "../claroApi";
import "../../sales/sales/otherBranchesStock.css";

/**
 * Vender en modo Claro: el equipo que no hay en esta sucursal pero sí en otras (aunque el vendedor no tenga acceso a
 * ellas): cuántas unidades tiene cada una, sin IMEI. «Pedir» abre Claro → Pedidos con el pedido ya lleno.
 */
const ClaroElsewhere = ({ query, branchId }) => {
  const navigate = useNavigate();
  const text = query.trim();
  const [found, setFound] = useState({ for: "", rows: [] });

  useEffect(() => {
    if (text.length < 2 || !branchId) return undefined;
    let current = true;
    const timer = setTimeout(() => {
      claroApi
        .elsewhere(text, branchId)
        .then((rows) => current && setFound({ for: text, rows: rows ?? [] }))
        .catch(() => current && setFound({ for: text, rows: [] }));
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, branchId]);

  // Solo lo que aquí no hay
  const rows = text.length >= 2 && found.for === text ? found.rows.filter((row) => row.here === 0) : [];
  if (rows.length === 0) return null;

  const ask = (product, branch) =>
    navigate("/claro/pedidos", {
      state: { claroRequest: { idbranch: Number(branchId), source: { id: branch.id, name: branch.nameBranch, quantity: branch.quantity }, product } },
    });

  return (
    <section className="other-stock" aria-label="Equipos Claro en otras sucursales">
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
              <strong>{product.name}</strong>
              <small>
                {product.brand} · {product.reference} · {formatCurrency(product.saleprice)}
              </small>
            </span>
            <span className="other-stock__branches">
              {branches.map((branch) => (
                <span key={branch.id} className="other-stock__branch">
                  <span className="other-stock__branch-name">{branch.nameBranch}</span>
                  <span className="other-stock__qty">{branch.quantity === 1 ? "1 und." : `${branch.quantity} und.`}</span>
                  <button type="button" className="other-stock__ask" onClick={() => ask(product, branch)} title={`Pedir ${product.name} a ${branch.nameBranch}`}>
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

export default ClaroElsewhere;
