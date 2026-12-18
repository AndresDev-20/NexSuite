import { useMemo, useState } from "react";
import Modal from "../../../components/feadback/Modal/Modal";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Icon from "../../../components/ui/Icon/Icon";
import { formatCurrency } from "../../../utils/money";
import normalizeText from "../../../utils/normalizeText";

/**
 * Fase 86 (2026-12-17): elegir el obsequio de un producto que se vende («al Redmi se le regala el vidrio»). Solo
 * productos sin IMEI y con existencias. products: [{ id, name, sku, barcode, salePrice, free }]; onPick(product).
 */
const CourtesyPicker = ({ line, products, onPick, onClose }) => {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const term = normalizeText(query.trim());
    const matches = term ? products.filter((product) => normalizeText(`${product.name} ${product.sku} ${product.barcode ?? ""}`).includes(term)) : products;
    return matches.slice(0, 60);
  }, [products, query]);

  return (
    <Modal open={Boolean(line)} icon="gift" title="Agregar obsequio" subtitle={line ? `Con ${line.name}: sale en la factura con su precio y $0` : ""} onClose={onClose}>
      {line && (
        <div className="courtesy-pick">
          <SearchInput label="Buscar el obsequio" placeholder="Vidrio, forro, cargador…" value={query} onChange={setQuery} />
          {shown.length === 0 ? (
            <p className="courtesy-pick__empty">
              <Icon name="search" /> No hay productos con existencias que coincidan.
            </p>
          ) : (
            <ul className="courtesy-pick__list">
              {shown.map((product, index) => (
                <li key={product.id} style={{ "--i": Math.min(index, 14) }}>
                  <button type="button" className="courtesy-pick__item" onClick={() => onPick(product)}>
                    <span className="courtesy-pick__icon" aria-hidden="true">
                      <Icon name="gift" />
                    </span>
                    <span className="courtesy-pick__name">
                      <strong>{product.name}</strong>
                      <small>
                        {product.sku} · hay {product.free}
                      </small>
                    </span>
                    <span className="courtesy-pick__price">
                      <s>{formatCurrency(product.salePrice)}</s>
                      <strong>$0</strong>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
};

export default CourtesyPicker;
