import { useEffect, useState } from "react";
import api from "../../../api/client";
import { toList } from "../../../utils/apiResponse";
import usePermissions from "../../auth/usePermissions";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { FormActions, FormLayout, FormSection } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import Icon from "../../../components/ui/Icon/Icon";
import ProductFormModal from "../../inventory/products/ProductFormModal";
import SupplierFormModal from "../suppliers/SupplierFormModal";
import getErrorMessage from "../../../utils/getErrorMessage";
import { dayInColombia, todayInColombia } from "../../../utils/dates";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal, stripNonDigits } from "../../../utils/validators";
import FundSourceSelect from "../../sales/sales/FundSourceSelect";
import { PAYMENT_TERMS, SERIAL_TYPES, itemsTotal } from "./orderOptions";
import {
  allocationsOf,
  hasLoaded,
  initialState,
  lineQuantity,
  loadedCount,
  newProductLine,
  parseSerials,
  priceChanged,
  purchaseTotal,
  toPayload,
  validate,
} from "./purchaseForm";
import { fetchLoadedStock } from "./useOrders";
import PurchaseProductPicker from "./PurchaseProductPicker";
import useSerialCheck from "./useSerialCheck";
import "./orderFormModal.css";

const MAX_QUANTITY_LENGTH = 7; // hasta 1.000.000
const MAX_COST_LENGTH = 13;

const toOptions = (list, getLabel) => list.map((item) => ({ value: String(item.id), label: getLabel(item) }));
const unitsText = (count) => `${count} ${count === 1 ? "unidad" : "unidades"}`;
const MAX_SHOWN_SERIAL_ERRORS = 4;

/**
 * Cuántas hay hoy del producto en cada sucursal (pedido del 2026-11-26: «que nos muestre cuántas tiene cada
 * sucursal, así sabemos si le asignamos o no»). Con «Consultar existencias»; sin él, no se muestra nada.
 */
const useStockByBranch = (productId) => {
  const { can } = usePermissions();
  const allowed = can("branch-stock.read");
  const [stock, setStock] = useState({ productId: null, byBranch: null });
  useEffect(() => {
    if (!allowed) return undefined;
    let active = true;
    api
      .get("/branch-stock", { params: { idproduct: productId } })
      .then((response) => {
        if (!active) return;
        setStock({ productId, byBranch: Object.fromEntries(toList(response).map((row) => [row.idbranch, row.quantity])) });
      })
      .catch(() => active && setStock({ productId, byBranch: null }));
    return () => {
      active = false;
    };
  }, [allowed, productId]);
  return stock.productId === productId ? stock.byBranch : null;
};
const stockHint = (byBranch, branchId) => {
  if (!byBranch) return undefined;
  const quantity = byBranch[branchId] ?? 0;
  return quantity === 0 ? "Hoy: no hay" : `Hoy hay ${quantity}`;
};

/* ---------- Fase 59: el precio de venta del producto (se puede subir; cambia al confirmar la compra) ---------- */
const PricePanel = ({ line, onChange }) => {
  const { can } = usePermissions();
  const canPrice = can("products.update");
  const canProfit = can("profits.read");
  const current = line.currentPrice;
  const price = Number(line.salePrice);
  const cost = Number(line.unitCost);
  const hasPrice = line.salePrice !== "" && price > 0;
  const changed = priceChanged(line);
  const diff = changed ? price - current : 0;
  const percent = changed && current > 0 ? (diff / current) * 100 : 0;
  const profit = hasPrice && line.unitCost !== "" ? price - cost : null;
  const margin = profit != null && price > 0 ? (profit / price) * 100 : null;
  const pct = (value) => `${value > 0 ? "+" : ""}${value.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
  if (current == null) return null;
  return (
    <section className={`purchase-price${changed ? " purchase-price--changed" : ""}`} aria-label="Precio de venta">
      <div className="purchase-price__head">
        <span className="purchase-price__icon" aria-hidden="true">
          <Icon name="wallet" />
        </span>
        <div>
          <strong>Precio de venta</strong>
          <span>{canPrice ? "Si lo cambias, el producto queda con el precio nuevo al confirmar la compra." : "Para cambiarlo necesitas el permiso «Editar productos»."}</span>
        </div>
      </div>
      <div className="purchase-price__body">
        <Field
          label="Vender a"
          prefix="$"
          inputMode="decimal"
          autoComplete="off"
          maxLength={MAX_COST_LENGTH}
          value={line.salePrice}
          disabled={!canPrice}
          onInput={sanitizeDecimal}
          onChange={(event) => onChange({ salePrice: event.target.value })}
        />
        <div className="purchase-price__facts">
          <span className="purchase-price__chip">
            Hoy <b>{formatCurrency(current)}</b>
          </span>
          {changed && (
            <span className={`purchase-price__chip purchase-price__chip--${diff > 0 ? "up" : "down"}`}>
              <Icon name={diff > 0 ? "sparkles" : "alert"} />
              {diff > 0 ? "Sube" : "Baja"} a <b>{formatCurrency(price)}</b> ({pct(percent)})
            </span>
          )}
          {changed && (
            <button type="button" className="purchase-price__undo" onClick={() => onChange({ salePrice: String(current) })}>
              Dejar el de hoy
            </button>
          )}
          {canProfit && profit != null && (
            <span className={`purchase-price__chip purchase-price__chip--${profit < 0 ? "loss" : "profit"}`}>
              {profit < 0 ? "Pierdes" : "Ganas"} <b>{formatCurrency(Math.abs(profit))}</b> por unidad
              {margin != null && profit >= 0 && ` · ${margin.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`}
            </span>
          )}
          {!canProfit && hasPrice && line.unitCost !== "" && price < cost && (
            <span className="purchase-price__chip purchase-price__chip--loss">
              <Icon name="alert" /> El precio queda por debajo del costo
            </span>
          )}
        </div>
      </div>
    </section>
  );
};

/* ---------- Un producto de la compra: costo, reparto por sucursal e IMEIs ---------- */
const ProductLine = ({ line, index, leaving = false, branches, errors, onChange, onRemove, onEdit, editing = false }) => {
  const quantity = lineQuantity(line);
  const set = (changes) => onChange({ ...line, ...changes });
  const setQuantity = (branchId, value) => set({ quantities: { ...line.quantities, [branchId]: value } });
  const setSerials = (branchId, value) => set({ serials: { ...line.serials, [branchId]: value } });
  const serialLabel = line.serialType === "imei" ? "IMEI" : "Seriales";
  // 2026-11-26: mientras se escriben, avisa si un IMEI no pasa, está repetido o ya está registrado
  const serialErrors = useSerialCheck(line, allocationsOf(line).map((allocation) => allocation.branchId));
  const stockNow = useStockByBranch(line.productId);

  return (
    <li className={`purchase-line ${leaving ? "purchase-line--leaving" : ""}`.trim()}>
      <header className="purchase-line__head">
        <span className={`purchase-line__index ${line.hasSerial ? "purchase-line__index--serial" : ""}`.trim()} aria-hidden="true">
          {index + 1}
        </span>
        <div className="purchase-line__name">
          <strong>{line.name}</strong>
          <span className="purchase-line__sku">
            {line.sku}
            {line.hasSerial && " · con serial"}
          </span>
        </div>
        {onEdit && (
          <button
            type="button"
            className="purchase-line__edit"
            title="Editar el producto (nombre, precio, categoría…) sin salir de la compra"
            disabled={editing}
            onClick={onEdit}
          >
            <Icon name="edit" className="purchase-line__remove-icon" />
            <span>{editing ? "Abriendo…" : "Editar"}</span>
          </button>
        )}
        <button type="button" className="purchase-line__remove" aria-label={`Quitar ${line.name}`} onClick={onRemove}>
          <Icon name="trash" className="purchase-line__remove-icon" />
        </button>
      </header>

      {hasLoaded(line) && (
        <div className={`purchase-line__loaded ${line.useLoaded ? "" : "purchase-line__loaded--off"}`.trim()}>
          <label className="purchase-line__loaded-toggle">
            <input
              type="checkbox"
              checked={line.useLoaded}
              onChange={(event) => {
                const useLoaded = event.target.checked;
                if (!useLoaded) return set({ useLoaded });
                // Al volver a usarlo, cada sucursal tiene al menos lo cargado
                const quantities = { ...line.quantities };
                Object.keys(line.loaded).forEach((id) => {
                  const loaded = loadedCount({ ...line, useLoaded }, id);
                  quantities[id] = String(Math.max(Number(quantities[id]) || 0, loaded));
                });
                set({ useLoaded, quantities });
              }}
            />
            <span>Documentar lo ya cargado</span>
          </label>
          <p className="purchase-line__loaded-text">
            Ya se cargó al crear el producto:{" "}
            {Object.entries(line.loaded)
              .map(([id, value]) => `${line.hasSerial ? value.units.length : value.count} en ${branches.find((branch) => String(branch.id) === String(id))?.name ?? "otra sucursal"}`)
              .join(", ")}
            .{" "}
            {line.useLoaded
              ? "Esta compra lo documenta: al confirmar no suma esas unidades otra vez. Si compraste más, súbele la cantidad."
              : "Déjalo sin marcar si esas unidades no venían en esta factura: solo entra lo nuevo y el costo queda en el promedio. Márcalo solo si esta es la factura de esas unidades."}
          </p>
          {line.useLoaded && (
            <p className="purchase-line__loaded-warning" role="alert">
              <Icon name="alert" />
              <span>
                Las unidades ya cargadas pasan a valer el <strong>costo de esta compra</strong>, y el costo del producto queda con ese precio. Si las
                compraste antes a otro precio, desmarca esta casilla.
              </span>
            </p>
          )}
        </div>
      )}

      <div className="purchase-line__fields">
        <Field
          label="Costo unitario"
          required
          prefix="$"
          inputMode="decimal"
          autoComplete="off"
          maxLength={MAX_COST_LENGTH}
          value={line.unitCost}
          onInput={sanitizeDecimal}
          onChange={(event) => set({ unitCost: event.target.value })}
        />
        {line.hasSerial && (
          <>
            <Select
              label="Identificador"
              options={SERIAL_TYPES}
              value={line.serialType}
              onChange={(event) => set({ serialType: event.target.value })}
            />
            <Field
              label="Garantía (meses)"
              inputMode="numeric"
              maxLength={3}
              placeholder="0"
              value={line.warrantyMonths}
              onInput={stripNonDigits}
              onChange={(event) => set({ warrantyMonths: event.target.value })}
            />
          </>
        )}
      </div>

      <PricePanel line={line} onChange={set} />

      <fieldset className="purchase-line__split">
        <legend className="purchase-line__legend">
          {branches.length > 1 ? "¿Cuántas van a cada sucursal?" : "Cantidad"}
        </legend>
        <div className="purchase-line__branches">
          {branches.map((branch) => (
            <Field
              key={branch.id}
              label={branch.name}
              inputMode="numeric"
              autoComplete="off"
              maxLength={MAX_QUANTITY_LENGTH}
              placeholder="0"
              hint={stockHint(stockNow, branch.id)}
              value={line.quantities[branch.id] ?? ""}
              onInput={stripNonDigits}
              onChange={(event) => setQuantity(branch.id, event.target.value)}
            />
          ))}
        </div>
      </fieldset>

      {line.hasSerial &&
        allocationsOf(line).map(({ branchId, quantity: branchQuantity }) => {
          const branch = branches.find((candidate) => candidate.id === branchId);
          const count = parseSerials(line.serials[branchId]).length;
          const loaded = loadedCount(line, branchId);
          const fresh = Math.max(branchQuantity - loaded, 0);
          return (
            <div className="purchase-line__serial-group" key={branchId}>
              {loaded > 0 && (
                <div className="purchase-line__loaded-units">
                  <span className="purchase-line__legend">
                    {serialLabel} ya cargados en {branch?.name ?? "la sucursal"} ({loaded})
                  </span>
                  <ul>
                    {line.loaded[branchId].units.map((unit) => (
                      <li key={unit.idunit}>
                        {unit.serial}
                        {unit.imei2 && ` · ${unit.imei2}`}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {fresh > 0 && (
                <Field
                  className="purchase-line__serials"
                  label={`${serialLabel} ${loaded > 0 ? "nuevos " : ""}para ${branch?.name ?? "la sucursal"} (${count} de ${fresh})`}
                  multiline
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={line.serialType === "imei" ? "Uno por línea. IMEI 2 en la misma línea: 35…, 35…" : "Uno por línea"}
                  hint={count < fresh ? "Puedes guardar sin todos; para confirmar la compra deben estar completos." : undefined}
                  value={line.serials[branchId] ?? ""}
                  onChange={(event) => setSerials(branchId, event.target.value)}
                />
              )}
              {fresh > 0 && (serialErrors[branchId]?.length ?? 0) > 0 && (
                <ul className="purchase-line__serial-errors" role="alert">
                  {serialErrors[branchId].slice(0, MAX_SHOWN_SERIAL_ERRORS).map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                  {serialErrors[branchId].length > MAX_SHOWN_SERIAL_ERRORS && <li>Y {serialErrors[branchId].length - MAX_SHOWN_SERIAL_ERRORS} más.</li>}
                </ul>
              )}
              {fresh > 0 && count > 0 && (serialErrors[branchId]?.length ?? 0) === 0 && (
                <p className="purchase-line__serial-ok">
                  <Icon name="check" />
                  {count === 1 ? `El ${serialLabel === "IMEI" ? "IMEI" : "serial"} pasa` : `Los ${count} pasan`}
                </p>
              )}
            </div>
          );
        })}

      {!line.hasSerial && line.useLoaded && hasLoaded(line) && (
        <p className="purchase-line__loaded-note">
          {allocationsOf(line)
            .map(({ branchId, quantity: branchQuantity }) => {
              const loaded = Math.min(loadedCount(line, branchId), branchQuantity);
              const branch = branches.find((candidate) => candidate.id === branchId);
              return `${branch?.name ?? "Sucursal"}: ${loaded} ya ${loaded === 1 ? "cargada" : "cargadas"}${branchQuantity > loaded ? ` + ${branchQuantity - loaded} ${branchQuantity - loaded === 1 ? "nueva" : "nuevas"}` : ""}`;
            })
            .join(" · ")}
        </p>
      )}

      <footer className="purchase-line__foot">
        <span className="purchase-line__units">{unitsText(quantity)}</span>
        <strong className="purchase-line__total" key={itemsTotal([{ quantity, unitCost: line.unitCost }])}>
          {formatCurrency(itemsTotal([{ quantity, unitCost: line.unitCost }]))}
        </strong>
      </footer>

      {errors?.length > 0 && (
        <ul className="purchase-line__errors" role="alert">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </li>
  );
};

/* ---------- Formulario (solo existe mientras el modal está abierto) ---------- */
const OrderForm = ({ order, suppliers, branches, defaultBranchId, products, hint, creation, busy, onCancel, onSubmit, part = null }) => {
  // Fase 32: los productos de un proveedor dentro de una compra abierta (sin fecha, factura ni pago: van al confirmar)
  const partMode = Boolean(part);
  const [state, setState] = useState(() => initialState(order));
  const [errors, setErrors] = useState({ header: {}, products: {} });
  const [serverError, setServerError] = useState("");
  const [creating, setCreating] = useState(null); // "product" | "supplier"
  // 2026-12-02: el producto que se edita sin salir de la compra (y cuál se está abriendo)
  const [editingProduct, setEditingProduct] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  const [editError, setEditError] = useState("");
  const [extraProducts, setExtraProducts] = useState([]); // creados aquí (la lista de la página aún no los trae)
  const [supplierNote, setSupplierNote] = useState(""); // «Proveedor de este producto» cuando se elige solo
  const today = todayInColombia();
  const { header } = state;

  const setHeader = (changes) => setState((current) => ({ ...current, header: { ...current.header, ...changes } }));
  const setLine = (line) =>
    setState((current) => ({ ...current, products: current.products.map((item) => (item.productId === line.productId ? line : item)) }));
  // Quitar: primero sale con su animación y luego se borra de la compra
  const [leaving, setLeaving] = useState([]);
  const removeLine = (productId) => {
    setLeaving((current) => [...current, productId]);
    setTimeout(() => {
      setState((current) => ({ ...current, products: current.products.filter((item) => item.productId !== productId) }));
      setLeaving((current) => current.filter((id) => id !== productId));
    }, 220);
  };
  // Si el producto ya tiene existencias cargadas sin compra, la línea se autocompleta con ellas
  const addLine = async (product) => {
    if (state.products.some((item) => item.productId === product.id)) return;
    // Fase 27: sin proveedor todavía, la compra toma el habitual del producto (si se puede elegir)
    if (!state.header.idsupplier && product.supplierId && suppliers.some((supplier) => supplier.id === product.supplierId)) {
      setHeader({ idsupplier: String(product.supplierId) });
      setSupplierNote(`Proveedor de ${product.name}. Puedes cambiarlo.`);
    }
    let loadedStock = null;
    // Fase 32.4: a una compra confirmada solo entra mercancía nueva (no se documenta lo ya cargado)
    if (!part?.confirmed) {
      try {
        loadedStock = await fetchLoadedStock(product.id, order?.id);
      } catch {
        // Sin poder consultarlo, se agrega como mercancía nueva (el servidor revisa igual al guardar)
      }
    }
    setState((current) =>
      current.products.some((item) => item.productId === product.id)
        ? current
        : { ...current, products: [...current.products, newProductLine(product, defaultBranchId, loadedStock)] }
    );
  };

  const catalog = [...products, ...extraProducts.filter((extra) => !products.some((product) => product.id === extra.id))];
  const chosen = new Set(state.products.map((line) => line.productId));
  // Los productos del proveedor elegido salen primero (Fase 27)
  const supplierId = Number(header.idsupplier) || null;
  const ofSupplier = (product) => supplierId !== null && product.supplierId === supplierId;
  const available = catalog
    .filter((product) => !chosen.has(product.id))
    .sort((a, b) => Number(ofSupplier(b)) - Number(ofSupplier(a)));

  // "Creados hoy": los productos que se crearon hoy (en Colombia) y aún no están en la compra
  const createdToday = available.filter((product) => dayInColombia(product.createdAt) === today);
  const [onlyToday, setOnlyToday] = useState(false);
  const shown = onlyToday ? createdToday : available;
  const addAllToday = () => createdToday.forEach(addLine);

  /*
   * Fase 63: al crear un producto que ya existe (otra tienda lo tiene), la tarjeta ofrece agregarlo a la compra:
   * al confirmarla queda en la sucursal que reciba la mercancía. No se crea otro.
   */
  const defaultBranch = branches.find((branch) => branch.id === defaultBranchId) ?? (branches.length === 1 ? branches[0] : null);
  const existingLookup = {
    idbranch: defaultBranch?.id ?? null,
    branchName: defaultBranch?.name ?? "",
    actionFor: (found) => {
      if (chosen.has(found.id)) return { note: "Ya está en esta compra." };
      const inCatalog = catalog.find((product) => product.id === found.id);
      if (!inCatalog) return { note: "Está inactivo: quien administra los productos debe activarlo primero." };
      return {
        label: "Agregarlo a la compra",
        text: "No hace falta crearlo otra vez: agrégalo a la compra. Al confirmarla queda en la sucursal que recibe la mercancía (es el mismo producto, nada sale de las otras tiendas).",
        shortLabel: "Agregar",
        icon: "plus",
        onClick: () => {
          setCreating(null);
          setOnlyToday(false);
          addLine(inCatalog);
        },
      };
    },
  };

  const handleCreateProduct = async (payload) => {
    const product = await creation.createProduct(payload);
    setExtraProducts((current) => [...current, product]);
    addLine(product);
    setCreating(null);
  };

  const canEditProduct = Boolean(creation.canEditProduct && creation.loadProduct);
  const openProductEdit = async (productId) => {
    setOpeningId(productId);
    setEditError("");
    try {
      setEditingProduct(await creation.loadProduct(productId));
    } catch (error) {
      setEditError(getErrorMessage(error, "No se pudo abrir el producto. Inténtalo de nuevo."));
    } finally {
      setOpeningId(null);
    }
  };

  /** Guarda el producto y la tarjeta de la compra toma el nombre, el código y el precio nuevos. */
  const handleEditProduct = async (payload) => {
    const updated = await creation.updateProduct(editingProduct.id, payload);
    setState((current) => ({
      ...current,
      products: current.products.map((line) => {
        if (line.productId !== updated.id) return line;
        // Si no habían pedido otro precio en la compra, sigue el precio nuevo del producto
        const keepsPrice = line.salePrice === "" || Number(line.salePrice) === Number(line.currentPrice);
        return {
          ...line,
          name: updated.name,
          sku: updated.sku,
          currentPrice: updated.salePrice,
          salePrice: keepsPrice ? String(updated.salePrice) : line.salePrice,
        };
      }),
    }));
    setEditingProduct(null);
  };

  const handleCreateSupplier = async (payload) => {
    const supplier = await creation.createSupplier(payload);
    setSupplierNote("");
    setHeader({ idsupplier: String(supplier.id) });
    setCreating(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    setServerError("");
    const result = validate(state);
    // Fase 67 (B.1): una compra de contado dice de dónde salió la plata (en una compra con varios proveedores se elige al confirmar)
    if (!partMode && state.header.paymentterm === "contado" && !state.header.paidfrom) {
      result.errors.header.paidfrom = "Elige de dónde salió la plata.";
      result.valid = false;
    }
    setErrors(result.errors);
    if (!result.valid) return;

    try {
      await onSubmit(toPayload(state));
    } catch (error) {
      setServerError(getErrorMessage(error, "No se pudo guardar la compra. Inténtalo de nuevo."));
    }
  };

  // Resumen: unidades, total y cuándo vence si es a crédito
  const units = state.products.reduce((sum, line) => sum + lineQuantity(line), 0);
  const total = purchaseTotal(state.products);
  const creditDays = Number(header.creditdays);
  const dueText =
    header.paymentterm === "credito" && creditDays > 0 && header.orderdate
      ? new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
          new Date(Date.parse(`${header.orderdate}T00:00:00Z`) + creditDays * 86400000)
        )
      : "";
  const supplierName = suppliers.find((supplier) => String(supplier.id) === header.idsupplier)?.companyname ?? "";

  return (
    <>
      <FormLayout onSubmit={submit} error={serverError}>
        <div className="purchase-form">
          {/* Productos: lo principal de la compra */}
          <section className="purchase-form__main order-items" aria-labelledby="purchase-products-title">
            <header className="order-items__head">
              <span className="order-items__icon" aria-hidden="true">
                <Icon name="box" />
              </span>
              <div className="order-items__heading">
                <h3 className="order-items__title" id="purchase-products-title">
                  Productos
                </h3>
                <span className="order-items__subtitle">Lo que llegó, cuánto costó y a qué sucursal va.</span>
              </div>
              <span className="order-items__count" key={state.products.length}>
                {state.products.length}
              </span>
            </header>

            <div className="purchase-form__picker">
              <div className="purchase-form__supplier">
                {/* 2026-11-26: buscador por nombre, SKU o código de barras (la lista solo buscaba por la primera letra) */}
                <PurchaseProductPicker
                  products={shown}
                  isOfSupplier={ofSupplier}
                  disabled={shown.length === 0}
                  emptyText={onlyToday ? "No quedan productos creados hoy" : "No quedan productos por agregar"}
                  showAllWhenEmpty={onlyToday}
                  hint={hint}
                  onPick={addLine}
                />
                {creation.canCreateProduct && (
                  <Button variant="outline" icon="plus" className="purchase-form__inline" onClick={() => setCreating("product")}>
                    Producto nuevo
                  </Button>
                )}
              </div>

              <div className="purchase-form__today">
                <label className="purchase-form__today-filter">
                  <input type="checkbox" checked={onlyToday} onChange={(event) => setOnlyToday(event.target.checked)} />
                  <span>Solo los creados hoy ({createdToday.length})</span>
                </label>
                {createdToday.length > 0 && (
                  <Button variant="outline" icon="plus" onClick={addAllToday}>
                    Agregar los {createdToday.length} creados hoy
                  </Button>
                )}
              </div>
            </div>

            {state.products.length > 0 ? (
              <ul className="purchase-form__lines">
                {state.products.map((line, index) => (
                  <ProductLine
                    key={line.productId}
                    line={line}
                    index={index}
                    leaving={leaving.includes(line.productId)}
                    branches={branches}
                    errors={errors.products[line.productId]}
                    onChange={setLine}
                    onRemove={() => removeLine(line.productId)}
                    onEdit={canEditProduct ? () => openProductEdit(line.productId) : undefined}
                    editing={openingId === line.productId}
                  />
                ))}
              </ul>
            ) : (
              <div className="purchase-form__empty">
                <span className="purchase-form__empty-art" aria-hidden="true">
                  <Icon name="cart" />
                </span>
                <strong>Todavía no hay productos</strong>
                <span>Elige arriba lo que llegó. Si no existe, créalo con «Producto nuevo».</span>
              </div>
            )}

            {errors.form && (
              <p className="order-items__error" role="alert">
                {errors.form}
              </p>
            )}
          </section>

          {/* Columna derecha: datos de la compra y resumen */}
          <aside className="purchase-form__side">
            <FormSection
              icon="users"
              title={partMode ? "Proveedor" : "Datos de la compra"}
              description={
                part?.confirmed
                  ? "El de la compra. Lo que agregues entra de una vez al inventario y suma al total (a crédito, al saldo)."
                  : partMode
                    ? "A quién se le compró. La forma de pago y la factura se eligen al confirmar la compra."
                    : "A quién se le compró y cómo se paga."
              }
            >
              <div className="purchase-form__supplier purchase-form__supplier--stack">
                <Select
                  label="Proveedor"
                  required
                  placeholder="Selecciona el proveedor"
                  options={toOptions(suppliers, (supplier) => supplier.companyname)}
                  value={header.idsupplier}
                  data-autofocus
                  disabled={partMode && part.lockSupplier}
                  hint={
                    supplierNote ||
                    (partMode && !part.lockSupplier ? "Si ese proveedor ya está en la compra, estos productos se suman a los suyos." : undefined)
                  }
                  error={errors.header.idsupplier}
                  onChange={(event) => {
                    setSupplierNote("");
                    setHeader({ idsupplier: event.target.value });
                  }}
                />
                {creation.canCreateSupplier && !(partMode && part.lockSupplier) && (
                  <Button variant="outline" icon="plus" className="purchase-form__inline" onClick={() => setCreating("supplier")}>
                    Nuevo proveedor
                  </Button>
                )}
              </div>

              {!partMode && (
              <>
              <div className="form-layout__row">
                <Field
                  label="Fecha de la compra"
                  type="date"
                  required
                  max={today}
                  value={header.orderdate}
                  error={errors.header.orderdate}
                  onChange={(event) => setHeader({ orderdate: event.target.value })}
                />
                <Field
                  label="Factura del proveedor"
                  maxLength={50}
                  placeholder="Opcional"
                  value={header.invoicenumber}
                  onChange={(event) => setHeader({ invoicenumber: event.target.value })}
                />
              </div>

              <div className="purchase-form__terms" role="radiogroup" aria-label="Forma de pago">
                {PAYMENT_TERMS.map((term) => (
                  <button
                    key={term.value}
                    type="button"
                    role="radio"
                    aria-checked={header.paymentterm === term.value}
                    className={`purchase-form__term ${header.paymentterm === term.value ? "purchase-form__term--on" : ""}`.trim()}
                    onClick={() => setHeader({ paymentterm: term.value })}
                  >
                    <Icon name={term.value === "credito" ? "refresh" : "wallet"} />
                    {term.label}
                  </button>
                ))}
              </div>
              {header.paymentterm === "contado" && (
                <FundSourceSelect required value={header.paidfrom} error={errors.header.paidfrom} onChange={(event) => setHeader({ paidfrom: event.target.value })} />
              )}
              {header.paymentterm === "credito" && (
                <Field
                  label="Días de crédito"
                  required
                  inputMode="numeric"
                  maxLength={3}
                  placeholder="30"
                  value={header.creditdays}
                  error={errors.header.creditdays}
                  hint={dueText ? `Vence el ${dueText}.` : undefined}
                  onInput={stripNonDigits}
                  onChange={(event) => setHeader({ creditdays: event.target.value })}
                />
              )}

              <Field
                label="Notas"
                multiline
                maxLength={500}
                placeholder="Ej: llegó en el carro el sábado"
                value={header.notes}
                onChange={(event) => setHeader({ notes: event.target.value })}
              />
              </>
              )}
            </FormSection>

            <div className="purchase-summary" aria-live="polite">
              <span className="purchase-summary__label">Resumen</span>
              <dl className="purchase-summary__list">
                <div>
                  <dt>Proveedor</dt>
                  <dd>{supplierName || "—"}</dd>
                </div>
                <div>
                  <dt>Productos</dt>
                  <dd>{state.products.length}</dd>
                </div>
                <div>
                  <dt>Unidades</dt>
                  <dd>{units.toLocaleString("es-CO")}</dd>
                </div>
                <div>
                  <dt>Pago</dt>
                  <dd>{part?.confirmed ? "Como el resto de la compra" : partMode ? "Al confirmar la compra" : header.paymentterm === "credito" ? (dueText ? `Crédito · vence ${dueText}` : "Crédito") : "Contado"}</dd>
                </div>
              </dl>
              <div className="purchase-summary__total">
                <span>{part?.confirmed ? "Lo que se agrega" : partMode ? "Total de este proveedor" : "Total de la compra"}</span>
                <strong key={total}>{formatCurrency(total)}</strong>
              </div>
            </div>
          </aside>
        </div>

        <FormActions>
          <span className="purchase-form__footer-total" aria-hidden="true">
            <span>Total</span>
            <strong key={total}>{formatCurrency(total)}</strong>
          </span>
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" icon={order ? "check" : "plus"} disabled={busy}>
            {busy ? "Guardando…" : part?.confirmed ? "Agregar y cargar al inventario" : partMode ? "Guardar en la compra" : order ? "Guardar cambios" : "Guardar borrador"}
          </Button>
        </FormActions>
      </FormLayout>

      <ProductFormModal
        open={creating === "product"}
        categories={creation.categories}
        categoryHint={creation.categoryHint}
        showCost={creation.showCost}
        existing={existingLookup}
        onClose={() => setCreating(null)}
        onSubmit={handleCreateProduct}
      />
      {editError && (
        <p className="purchase-form__edit-error" role="alert">
          {editError}
        </p>
      )}
      <ProductFormModal
        open={Boolean(editingProduct)}
        product={editingProduct}
        categories={creation.categories}
        categoryHint={creation.categoryHint}
        showCost={creation.showCost}
        onClose={() => setEditingProduct(null)}
        onSubmit={handleEditProduct}
      />
      <SupplierFormModal open={creating === "supplier"} onClose={() => setCreating(null)} onSubmit={handleCreateSupplier} />
    </>
  );
};

/**
 * Crear (order null) o editar una compra en borrador.
 * suppliers: proveedores que se pueden elegir · branches: [{ id, name }] sucursales del usuario ·
 * defaultBranchId: dónde se pone la primera unidad de cada producto · products: productos activos.
 * creation: { canCreateProduct, canCreateSupplier, categories, categoryHint, createProduct, createSupplier }
 *   para crear un producto o un proveedor sin salir de la compra.
 * part (Fase 32): { title, lockSupplier, confirmed? } para los productos de un proveedor dentro de una compra abierta
 *   (sin fecha, factura ni forma de pago, que se eligen al confirmar); order es entonces esa parte (o null para agregar).
 *   confirmed (Fase 32.4): agregar a una compra ya confirmada; order es esa compra sin sus productos.
 * onSubmit(payload) debe ser async y lanzar el error si algo falla.
 */
const OrderFormModal = ({ open, order = null, part = null, onClose, onSubmit, ...formProps }) => {
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (payload) => {
    setBusy(true);
    try {
      await onSubmit(payload);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      icon="cart"
      open={open}
      size="xl"
      title={
        part?.confirmed
          ? `Agregar productos a ${order.number}`
          : part
            ? order
              ? `Productos de ${order.supplierName}`
              : "Agregar productos"
            : order
              ? `Editar ${order.number}`
              : "Nueva compra de un proveedor"
      }
      subtitle={
        part?.confirmed
          ? `${part.title} · compra confirmada: lo que agregues entra de una vez al inventario.`
          : part
          ? `${part.title} · las unidades entran al confirmar la compra.`
          : order
            ? "Borrador: cámbialo hasta que confirmes la compra."
            : "Lo que llegó del proveedor, repartido entre tus sucursales."
      }
      onClose={onClose}
      busy={busy}
    >
      <OrderForm order={order} part={part} busy={busy} onCancel={onClose} onSubmit={handleSubmit} {...formProps} />
    </Modal>
  );
};

export default OrderFormModal;
