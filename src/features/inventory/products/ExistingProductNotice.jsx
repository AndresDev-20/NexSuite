import { useEffect, useState } from "react";
import api from "../../../api/client";
import { unwrap } from "../../../utils/apiResponse";
import { formatCurrency } from "../../../utils/money";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import "./existingProduct.css";

const SEARCH_DELAY_MS = 450;
const MIN_NAME = 3;
const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,49}$/;
const BARCODE_PATTERN = /^[A-Z0-9-]{4,50}$/;
const clean = (value) => (value ?? "").replace(/\s+/g, "").toUpperCase();

/** Lo que envía GET /products/existing (Fase 63), con nombres de la pantalla. */
export const normalizeExisting = (row) => ({
  id: row.id,
  name: row.nameproduct,
  sku: row.sku ?? "",
  barcode: row.barcode ?? "",
  categoryName: row.category ?? "",
  hasSerial: Boolean(row.hasserial),
  salePrice: Number(row.sale_price ?? 0),
  isActive: row.isactive !== false,
  archived: Boolean(row.archived),
  inMyBranch: Boolean(row.inMyBranch),
  // Asignado (aunque esté agotado) en alguna sucursal que no es la suya; no se sabe cuál ni cuánto
  inOtherBranches: Boolean(row.inOtherBranches),
  // Creado pero sin ninguna sucursal todavía
  unassigned: Boolean(row.unassigned),
});

/** Dónde está, sin decir cuál tienda ni cuánto: en la suya, en otra o en ninguna (así esté agotado). */
export const placeOf = (product, where = "tu sucursal") =>
  product.inMyBranch
    ? { tone: "here", label: `Ya está en ${where}` }
    : product.inOtherBranches
      ? { tone: "other", label: "En otra sucursal" }
      : { tone: "none", label: "Sin sucursal todavía" };

const Place = ({ product, where }) => {
  const place = placeOf(product, where);
  return <span className={`existing-product__place existing-product__place--${place.tone}`}>{place.label}</span>;
};

/**
 * Mientras escribe el nombre, el SKU o el código de barras, busca en TODO el catálogo (Fase 63). Devuelve
 * { exact, similar }: exact es el que tiene ese mismo SKU o código (no se puede crear otro igual); similar,
 * hasta 6 con un nombre parecido (por palabras, en cualquier orden, así estén agotados).
 */
const useExistingProducts = ({ name, sku, barcode, idbranch, enabled }) => {
  const [found, setFound] = useState({ exact: null, similar: [] });
  const code = clean(sku);
  const bar = clean(barcode);
  const term = (name ?? "").trim();

  useEffect(() => {
    const params = {
      ...(SKU_PATTERN.test(code) && { sku: code }),
      ...(BARCODE_PATTERN.test(bar) && { barcode: bar }),
      ...(term.length >= MIN_NAME && { search: term }),
      ...(idbranch && { idbranch }),
    };
    if (!enabled || (!params.sku && !params.barcode && !params.search)) {
      setFound({ exact: null, similar: [] });
      return undefined;
    }
    let active = true;
    const timer = setTimeout(() => {
      api
        .get("/products/existing", { params })
        .then((response) => {
          if (!active) return;
          const rows = (unwrap(response) ?? []).map(normalizeExisting);
          const exact = rows.find((row) => (params.sku && row.sku.toUpperCase() === params.sku) || (params.barcode && row.barcode === params.barcode)) ?? null;
          setFound({ exact, similar: rows.filter((row) => row.id !== exact?.id).slice(0, 6) });
        })
        .catch(() => active && setFound({ exact: null, similar: [] }));
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [code, bar, term, idbranch, enabled]);

  return found;
};

const metaOf = (product) =>
  [product.sku && `SKU ${product.sku}`, product.barcode, product.categoryName, product.hasSerial && "con IMEI"].filter(Boolean).join(" · ");

/** El botón o el aviso de cada producto encontrado: lo decide la pantalla (Inventario o Compras). */
const Action = ({ product, actionFor, compact = false }) => {
  const action = actionFor(product);
  if (!action) return null;
  if (action.note) return <p className="existing-product__note">{action.note}</p>;
  return (
    <Button variant={compact ? "outline" : "primary"} icon={action.icon ?? "store"} onClick={() => action.onClick(product)}>
      {compact ? action.shortLabel ?? action.label : action.label}
    </Button>
  );
};

/**
 * Tarjeta «Este producto ya está creado» del formulario de nuevo producto (Fase 63).
 * duplicate: el producto que devolvió el servidor al intentar crearlo (409) · branchName: la sucursal activa ·
 * actionFor(product) → { label, shortLabel?, icon?, text?, onClick } | { note, text? } | null (text cambia el párrafo).
 */
const ExistingProductNotice = ({ name, sku, barcode, idbranch, branchName, duplicate = null, actionFor }) => {
  const { exact: typed, similar } = useExistingProducts({ name, sku, barcode, idbranch, enabled: true });
  const exact = duplicate ?? typed;
  const others = similar.filter((product) => product.id !== exact?.id);
  if (!exact && others.length === 0) return null;
  const where = branchName || "tu sucursal";

  return (
    <div className="existing-product" role="status" aria-live="polite">
      {exact && (
        <article className={`existing-product__card${exact.inMyBranch ? " existing-product__card--here" : ""}`}>
          <span className="existing-product__icon" aria-hidden="true">
            <Icon name={exact.inMyBranch ? "check" : "box"} />
          </span>
          <div className="existing-product__body">
            <span className="existing-product__eyebrow">{exact.archived ? "Está archivado" : exact.inMyBranch ? `Ya está en ${where}` : "Este producto ya está creado"}</span>
            <strong className="existing-product__name">
              {exact.name} {!exact.archived && !exact.inMyBranch && <Place product={exact} where={where} />}
            </strong>
            <span className="existing-product__meta">
              {metaOf(exact)}
              {exact.salePrice > 0 && <b> · {formatCurrency(exact.salePrice)}</b>}
            </span>
            <p className="existing-product__text">
              {!exact.archived && actionFor(exact)?.text
                ? actionFor(exact).text
                : exact.archived
                ? "Alguien lo eliminó con historia: restáuralo en Archivados en vez de crearlo otra vez."
                : exact.inMyBranch
                  ? "No hace falta crearlo otra vez: búscalo en la lista. Para sumarle lo que llegó usa una compra o Ajustar."
                  : exact.unassigned
                    ? `Ya está creado, pero todavía no está en ninguna tienda: cárgalo en ${where} con lo que te llegó.`
                    : `No hace falta crearlo otra vez: asígnalo a ${where} y carga lo que te llegó. Es el mismo producto, con el mismo SKU; nada sale de las otras tiendas.`}
            </p>
            {!exact.archived && <Action product={exact} actionFor={actionFor} />}
          </div>
        </article>
      )}

      {others.length > 0 && (
        <div className="existing-product__similar">
          <span className="existing-product__eyebrow">{exact ? "También parecidos" : "¿Es alguno de estos? Ya están creados en el sistema"}</span>
          <ul>
            {others.map((product) => (
              <li key={product.id}>
                <span>
                  <strong>
                    {product.name} <Place product={product} where={where} />
                  </strong>
                  <small>{metaOf(product)}</small>
                </span>
                <Action product={product} actionFor={actionFor} compact />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ExistingProductNotice;
