import { useEffect, useState } from "react";
import api from "../../../api/client";
import Modal from "../../../components/feadback/Modal/Modal";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Switch from "../../../components/forms/Switch/Switch";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import { toList } from "../../../utils/apiResponse";
import getErrorMessage from "../../../utils/getErrorMessage";
import "./changeProduct.css";

const SEARCH_DELAY_MS = 300;

/**
 * Fase 87.1: corregir el producto de una unidad cargada en el que no era (ej. el IMEI de un A17 cargado en un A07).
 * Solo productos con IMEI o serial y activos. Si estaba de baja, puede quedar disponible otra vez. onSaved(unidad).
 */
const ChangeProductModal = ({ unit, onClose, onSaved }) => {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState([]);
  const [chosen, setChosen] = useState(null);
  const [restore, setRestore] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (!unit) return undefined;
    setQuery("");
    setChosen(null);
    setRestore(true);
    setProblem("");
  }, [unit]);

  // El servidor busca (puede haber miles de productos); se espera a que dejes de escribir
  useEffect(() => {
    if (!unit) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const response = await api.get("/products", { params: { isactive: "true", ...(query.trim() && { search: query.trim() }) } });
        if (!cancelled) setProducts(toList(response).filter((product) => product.hasserial && product.id !== unit.productId).slice(0, 40));
      } catch (error) {
        if (!cancelled) setProblem(getErrorMessage(error));
      }
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [unit, query]);

  const save = async () => {
    if (!chosen) return setProblem("Elige el producto correcto.");
    setBusy(true);
    setProblem("");
    try {
      const response = await api.put(`/product-units/${unit.id}/product`, { idproduct: chosen.id, ...(unit.status === "baja" && { restore }) });
      onSaved(response, chosen);
    } catch (error) {
      setProblem(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(unit)} icon="refresh" title="Cambiar de producto" subtitle={unit ? `${unit.serial} · hoy está en ${unit.productName}` : ""} onClose={onClose} busy={busy}>
      {unit && (
        <div className="change-product">
          <p className="change-product__lead">
            Para corregir una unidad cargada en el producto equivocado. Las existencias de los dos productos se ajustan solas y el cambio queda registrado.
          </p>
          <SearchInput label="Producto correcto" placeholder="Ej: Samsung A17" value={query} onChange={setQuery} />
          {products.length === 0 ? (
            <p className="change-product__empty">
              <Icon name="search" /> No hay productos con IMEI que coincidan.
            </p>
          ) : (
            <ul className="change-product__list">
              {products.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    className={`change-product__item${chosen?.id === product.id ? " is-chosen" : ""}`}
                    aria-pressed={chosen?.id === product.id}
                    onClick={() => setChosen(product)}
                  >
                    <span className="change-product__name">
                      <strong>{product.nameproduct}</strong>
                      <small>{product.sku}</small>
                    </span>
                    {chosen?.id === product.id && <Icon name="check" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {unit.status === "baja" && (
            <Switch label="Dejarla disponible" description="Estaba dada de baja: vuelve a las existencias del producto correcto." checked={restore} onChange={setRestore} />
          )}
          {chosen && (
            <p className="change-product__summary">
              <Icon name="refresh" /> {unit.productName} <span aria-hidden="true">→</span> <strong>{chosen.nameproduct}</strong>
            </p>
          )}
          {problem && (
            <p className="change-product__problem" role="alert">
              {problem}
            </p>
          )}
          <FormActions>
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button icon="check" onClick={save} disabled={busy || !chosen}>
              {busy ? "Guardando…" : "Cambiar de producto"}
            </Button>
          </FormActions>
        </div>
      )}
    </Modal>
  );
};

export default ChangeProductModal;
