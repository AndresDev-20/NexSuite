import { useMemo, useState } from "react";
import Modal from "../../../components/feadback/Modal/Modal";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import Field from "../../../components/forms/Field/Field";
import { FormActions, FormLayout, FormSection } from "../../../components/forms/FormLayout/FormLayout";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import normalizeText from "../../../utils/normalizeText";
import { OFFER_TYPES, REWARD_TYPES, createOffer, drawDayText, typeOf, updateOffer } from "./offerApi";
import ProductPicker from "./ProductPicker";
import "./offers.css";

const cents = (value) => Math.round(Number(value || 0) * 100);
const asProduct = (row) => ({ id: row.idproduct, name: row.name, sku: row.sku, salePrice: row.listprice, hasSerial: row.hasserial });
const asCategory = (row) => ({ id: row.idcategory, name: row.name });
// Fase 78: estos tipos aceptan categorías enteras (el combo no)
const WITH_CATEGORIES = ["regalo", "rifa", "precio", "segundo", "porcentaje", "fidelidad"];

/**
 * El formulario desde una oferta (editar) o vacío (crear). Fase 83: quien no ve todas las sucursales no tiene
 * «Todas»; si tiene una sola, ya viene marcada.
 */
const toForm = (offer, type, { canAll = true, branches = [] } = {}) => ({
  type: offer?.type ?? type,
  name: offer?.name ?? "",
  description: offer?.description ?? "",
  startsat: offer?.startsat ?? "",
  endsat: offer?.endsat ?? "",
  allBranches: offer ? offer.allbranches && canAll : canAll,
  branches: offer?.branches.map((branch) => branch.id) ?? (!canAll && branches.length === 1 ? [branches[0].id] : []),
  limit: offer?.limitqty ? String(offer.limitqty) : "",
  buyqty: String(offer?.buyqty ?? 1),
  giftqty: String(offer?.giftqty ?? 1),
  groupsize: String(offer?.groupsize ?? 2),
  percent: String(offer?.percent ?? (["porcentaje", "fidelidad"].includes(offer?.type ?? type) ? 10 : 100)),
  price: offer?.price ? String(offer.price) : "",
  prize: offer?.prize ?? "",
  drawdate: offer?.drawdate ?? "",
  // Rifa por el valor de la compra (Fase 81): así empieza una nueva
  byAmount: offer ? Boolean(offer.minamount) : true,
  minamount: offer?.minamount ? String(offer.minamount) : "50000",
  amountmode: offer?.amountmode ?? "compra",
  allProducts: offer ? Boolean(offer.allproducts) : true,
  // Fidelidad (Fase 78)
  buycount: String(offer?.buycount ?? 6),
  windowmonths: String(offer?.windowmonths ?? 5),
  rewardtype: offer?.rewardtype ?? "regalo",
  rewardvalue: offer?.rewardvalue ? String(offer.rewardvalue) : "",
  triggers: offer?.triggers.map(asProduct) ?? [],
  gifts: offer?.gifts.map(asProduct) ?? [],
  items: offer?.items.map((row) => ({ product: asProduct(row), price: row.price ? String(row.price) : "", quantity: String(row.quantity ?? 1) })) ?? [],
  // Fase 78: categorías enteras
  triggerCategories: offer?.triggerCategories.map(asCategory) ?? [],
  giftCategories: offer?.giftCategories.map(asCategory) ?? [],
  itemCategories: offer?.itemCategories.map((row) => ({ category: asCategory(row), price: row.price ? String(row.price) : "" })) ?? [],
});

const ids = (list) => list.map((entry) => entry.id);

/** Lo que se envía según el tipo. */
const toPayload = (form) => {
  const items = (withPrice) => [
    ...form.items.map((item) => ({ idproduct: item.product.id, ...(withPrice && { price: Number(item.price) }) })),
    ...form.itemCategories.map((item) => ({ idcategory: item.category.id, ...(withPrice && { price: Number(item.price) }) })),
  ];
  const triggers = { triggers: ids(form.triggers), triggerCategories: ids(form.triggerCategories) };
  const gifts = { gifts: ids(form.gifts), giftCategories: ids(form.giftCategories) };
  return {
    name: form.name.trim(),
    type: form.type,
    ...(form.description.trim() && { description: form.description.trim() }),
    ...(form.startsat && { startsat: form.startsat }),
    ...(form.endsat && { endsat: form.endsat }),
    ...(!form.allBranches && { branches: form.branches }),
    limitqty: form.limit ? Number(form.limit) : null,
    ...(form.type === "regalo" && { buyqty: Number(form.buyqty), giftqty: Number(form.giftqty), ...triggers, ...gifts }),
    ...(form.type === "rifa" && {
      prize: form.prize.trim(),
      drawdate: form.drawdate,
      ...(form.byAmount && { minamount: Number(form.minamount), amountmode: form.amountmode }),
      ...(form.allProducts ? { allproducts: true } : triggers),
    }),
    ...(form.type === "precio" && { items: items(true) }),
    ...(form.type === "segundo" && { groupsize: Number(form.groupsize), percent: Number(form.percent), items: items(false) }),
    ...(form.type === "porcentaje" && { percent: Number(form.percent), items: items(false) }),
    ...(form.type === "combo" && { price: Number(form.price), items: form.items.map((item) => ({ idproduct: item.product.id, quantity: Number(item.quantity) || 1 })) }),
    ...(form.type === "fidelidad" && {
      buycount: Number(form.buycount),
      windowmonths: Number(form.windowmonths),
      rewardtype: form.rewardtype,
      ...triggers,
      ...(form.rewardtype === "regalo" && { giftqty: Number(form.giftqty), ...gifts }),
      ...(form.rewardtype === "porcentaje" && { percent: Number(form.percent) }),
      ...(form.rewardtype === "valor" && { rewardvalue: Number(form.rewardvalue) }),
    }),
  };
};

const badPercent = (value) => !(Number(value) > 0 && Number(value) <= 100);

/** Revisión rápida antes de enviar (el servidor revisa todo otra vez). */
const problemOf = (form) => {
  const triggers = form.triggers.length + form.triggerCategories.length;
  const gifts = form.gifts.length + form.giftCategories.length;
  if (form.name.trim().length < 3) return "Escribe el nombre de la oferta.";
  if (form.type === "regalo") {
    if (triggers === 0) return "Paso 1: elige qué producto o categoría tiene que comprar el cliente.";
    if (gifts === 0) return "Paso 2: elige al menos un regalo.";
    if (!(Number(form.buyqty) >= 1) || !(Number(form.giftqty) >= 1)) return "Las cantidades deben ser 1 o más.";
  } else if (form.type === "rifa") {
    if (form.prize.trim().length < 3) return "Escribe el premio de la rifa.";
    if (!form.drawdate) return "Elige la fecha del sorteo.";
    if (form.byAmount && !(cents(form.minamount) > 0)) return "Escribe desde cuánto debe ser la compra.";
    if (!form.allProducts && triggers === 0) return "Elige al menos un producto o categoría que dé participación, o «Todos los productos».";
  } else if (form.type === "fidelidad") {
    if (triggers === 0) return "Paso 1: elige qué productos o categorías cuentan como compra.";
    if (!(Number(form.buycount) >= 2 && Number(form.buycount) <= 100)) return "Paso 2: las compras deben ser de 2 a 100.";
    if (!(Number(form.windowmonths) >= 1 && Number(form.windowmonths) <= 24)) return "Paso 2: los meses deben ser de 1 a 24.";
    if (form.rewardtype === "regalo" && gifts === 0) return "Paso 3: elige al menos un regalo.";
    if (form.rewardtype === "regalo" && !(Number(form.giftqty) >= 1)) return "Paso 3: los regalos deben ser 1 o más.";
    if (form.rewardtype === "porcentaje" && badPercent(form.percent)) return "Paso 3: el descuento debe ser de 1 a 100 %.";
    if (form.rewardtype === "valor" && !(cents(form.rewardvalue) > 0)) return "Paso 3: escribe el valor del descuento.";
  } else if (form.items.length + form.itemCategories.length === 0) return "Agrega al menos un producto o categoría.";
  if (form.type === "precio") {
    const bad = form.items.find((item) => !(cents(item.price) > 0) || cents(item.price) >= cents(item.product.salePrice));
    if (bad) return `${bad.product.name}: el precio de oferta debe ser menor que ${formatCurrency(bad.product.salePrice)}.`;
    const category = form.itemCategories.find((item) => !(cents(item.price) > 0));
    if (category) return `Categoría ${category.category.name}: escribe el precio de oferta.`;
  }
  if (form.type === "porcentaje" && badPercent(form.percent)) return "El descuento debe ser de 1 a 100 %.";
  if (form.type === "combo") {
    const list = form.items.reduce((sum, item) => sum + cents(item.product.salePrice) * (Number(item.quantity) || 1), 0);
    if (!(cents(form.price) > 0) || cents(form.price) >= list) return `El combo debe costar menos que ${formatCurrency(list / 100)}.`;
  }
  if (!form.allBranches && form.branches.length === 0) return "Elige en qué sucursales va la oferta.";
  if (form.startsat && form.endsat && form.endsat < form.startsat) return "La fecha de fin no puede ser antes de la de inicio.";
  return "";
};

/** Fase 78: el premio de la fidelidad en palabras. */
const rewardText = (form) => {
  if (form.rewardtype === "porcentaje") return `${form.percent || "…"} % menos`;
  if (form.rewardtype === "valor") return `${form.rewardvalue ? formatCurrency(Number(form.rewardvalue)) : "…"} menos`;
  const names = [...form.gifts, ...form.giftCategories].map((entry) => entry.name).join(" o ");
  return names ? `${Number(form.giftqty) > 1 ? `${form.giftqty} × ` : ""}${names} gratis` : "un regalo";
};

/** Fase 81: cómo participa, en palabras. what: los productos o categorías elegidos. */
const raffleText = (form, what) => {
  if (!form.allProducts && !what) return "Elige los productos";
  const products = form.allProducts ? "cualquier producto" : what;
  if (!form.byAmount) return `Por cada ${form.allProducts ? "producto" : what} que compres`;
  const amount = cents(form.minamount) > 0 ? formatCurrency(Number(form.minamount)) : "…";
  return form.amountmode === "cada" ? `1 oportunidad por cada ${amount} en ${products}` : `Por compras desde ${amount} en ${products}`;
};

/** Así lo ve el cliente (la etiqueta de la tienda y el aviso de Vender). */
const Preview = ({ form, branches }) => {
  const type = typeOf(form.type);
  const where = form.allBranches ? "Todas las sucursales" : branches.filter((branch) => form.branches.includes(branch.id)).map((branch) => branch.name).join(", ") || "Elige la sucursal";
  const names = (list) => list.map((entry) => entry.name).join(" o ");
  const itemNames = [...form.items.map((item) => item.product), ...form.itemCategories.map((item) => ({ name: `toda la categoría ${item.category.name}` }))];
  let headline = "";
  let detail = null;
  if (form.type === "rifa") {
    headline = `🎟️ Participa en la rifa${form.prize.trim() ? ` de ${form.prize.trim()}` : "…"}`;
    const triggers = [...form.triggers, ...form.triggerCategories];
    detail = (
      <>
        {raffleText(form, names(triggers))}
        {form.drawdate && <span className="offer-preview__save">Sorteo: {drawDayText(form.drawdate)}</span>}
      </>
    );
  } else if (form.type === "regalo") {
    const gifts = [...form.gifts, ...form.giftCategories];
    const triggers = [...form.triggers, ...form.triggerCategories];
    headline = gifts.length ? `🎁 Lleva gratis ${names(gifts)}` : "🎁 Lleva gratis…";
    detail = triggers.length ? `Por la compra de ${Number(form.buyqty) > 1 ? `${form.buyqty} ` : ""}${names(triggers)}` : "Elige qué se compra";
  } else if (form.type === "fidelidad") {
    const triggers = [...form.triggers, ...form.triggerCategories];
    headline = `🏆 ${rewardText(form)}`;
    detail = (
      <>
        {`Con ${form.buycount || "…"} compras${triggers.length ? ` de ${names(triggers)}` : ""} en ${form.windowmonths || "…"} ${Number(form.windowmonths) === 1 ? "mes" : "meses"}`}
        <span className="offer-preview__save">Al ganarlo, la cuenta vuelve a cero</span>
      </>
    );
  } else if (form.type === "porcentaje") {
    headline = `🔻 ${form.percent || "…"} % menos`;
    detail = itemNames.length ? `En ${names(itemNames)}` : "Elige los productos o categorías";
  } else if (form.type === "precio") {
    headline = "🏷️ Precio especial";
    detail = [
      ...form.items.slice(0, 3).map((item) => (
        <span key={`p${item.product.id}`} className="offer-preview__line">
          {item.product.name}: <s>{formatCurrency(item.product.salePrice)}</s> <strong>{item.price ? formatCurrency(Number(item.price)) : "—"}</strong>
        </span>
      )),
      ...form.itemCategories.slice(0, 3).map((item) => (
        <span key={`c${item.category.id}`} className="offer-preview__line">
          Toda la categoría {item.category.name}: <strong>{item.price ? formatCurrency(Number(item.price)) : "—"}</strong>
        </span>
      )),
    ];
  } else if (form.type === "segundo") {
    headline = Number(form.groupsize) === 2 && Number(form.percent) >= 100 ? "✂️ 2x1" : `✂️ Lleva ${form.groupsize}, el último con ${form.percent} % menos`;
    detail = itemNames.length ? names(itemNames) : "Elige los productos";
  } else {
    const list = form.items.reduce((sum, item) => sum + cents(item.product.salePrice) * (Number(item.quantity) || 1), 0);
    headline = `📦 Combo a ${form.price ? formatCurrency(Number(form.price)) : "…"}`;
    detail = (
      <>
        {form.items.map((item) => `${Number(item.quantity) > 1 ? `${item.quantity} × ` : ""}${item.product.name}`).join(" + ") || "Elige los productos"}
        {list > 0 && cents(form.price) > 0 && cents(form.price) < list && (
          <span className="offer-preview__save">
            Antes <s>{formatCurrency(list / 100)}</s> · ahorra {formatCurrency((list - cents(form.price)) / 100)}
          </span>
        )}
      </>
    );
  }
  return (
    <aside className={`offer-preview offer-tone--${type.tone}`} aria-label="Vista previa de la oferta">
      <span className="offer-preview__label">Así la ve el cliente</span>
      <div className="offer-preview__card">
        <span className="offer-preview__ribbon">OFERTA</span>
        <span className="offer-preview__icon" aria-hidden="true">
          <Icon name={type.icon} />
        </span>
        <strong className="offer-preview__name">{form.name.trim() || "Nombre de la oferta"}</strong>
        <span className="offer-preview__headline">{headline}</span>
        <span className="offer-preview__detail">{detail}</span>
        <span className="offer-preview__where">
          <Icon name="pin" />
          {where}
        </span>
      </div>
    </aside>
  );
};

/** Elegir el tipo (solo al crear). */
const TypeChooser = ({ onChoose }) => (
  <div className="offer-types">
    <p className="offer-types__lead">¿Qué tipo de oferta quieres armar?</p>
    <div className="offer-types__grid">
      {OFFER_TYPES.map((type, index) => (
        <button key={type.value} type="button" className={`offer-type offer-tone--${type.tone}`} style={{ "--i": index }} onClick={() => onChoose(type.value)} data-autofocus={index === 0 || undefined}>
          <span className="offer-type__icon" aria-hidden="true">
            <Icon name={type.icon} />
          </span>
          <strong>{type.label}</strong>
          <span>{type.hint}</span>
        </button>
      ))}
    </div>
  </div>
);

/**
 * Fase 78: elegir categorías enteras (todos sus productos, también los que se creen después). categories: [{ id, name,
 * count }]; selected: las elegidas; onToggle(category).
 */
const CategoryChooser = ({ label = "O una categoría entera", categories, selected, onToggle }) => {
  const [query, setQuery] = useState("");
  if (categories.length === 0) return null;
  // Con muchas categorías, un filtro; las elegidas siempre se ven
  const words = normalizeText(query.trim()).split(/\s+/).filter(Boolean);
  const shown = categories.filter((category) => selected.some((entry) => entry.id === category.id) || words.every((word) => normalizeText(category.name).includes(word)));
  return (
    <div className="offer-categories">
      <span className="offer-categories__label">{label}</span>
      {categories.length > 12 && (
        <input className="offer-categories__filter" type="search" placeholder="Filtrar categorías" aria-label={`Filtrar: ${label}`} value={query} onChange={(event) => setQuery(event.target.value)} />
      )}
      <div className="offer-categories__list">
        {shown.length === 0 && <small className="offer-categories__empty">Ninguna categoría con ese nombre.</small>}
        {shown.map((category) => {
          const on = selected.some((entry) => entry.id === category.id);
          return (
            <button key={category.id} type="button" className={`offer-category ${on ? "is-on" : ""}`.trim()} aria-pressed={on} onClick={() => onToggle(category)}>
              {on && <Icon name="check" />}
              {category.name}
              <small>{category.count}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const OfferForm = ({ offer, type, branches, canAll, products, onCancel, onSaved }) => {
  const [form, setForm] = useState(() => toForm(offer, type, { canAll, branches }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const meta = typeOf(form.type);
  const usedIds = [...form.triggers, ...form.gifts, ...form.items.map((item) => item.product)].map((product) => product.id);
  const withCategories = WITH_CATEGORIES.includes(form.type);
  // Las categorías de los productos activos, con cuántos tiene cada una
  const categories = useMemo(() => {
    const byId = new Map();
    products.forEach((product) => {
      if (!product.categoryId) return;
      const current = byId.get(product.categoryId) ?? { id: product.categoryId, name: product.categoryName || `Categoría ${product.categoryId}`, count: 0 };
      byId.set(product.categoryId, { ...current, count: current.count + 1 });
    });
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [products]);

  const updateItem = (id, changes) => set({ items: form.items.map((item) => (item.product.id === id ? { ...item, ...changes } : item)) });
  const updateCategoryItem = (id, changes) => set({ itemCategories: form.itemCategories.map((item) => (item.category.id === id ? { ...item, ...changes } : item)) });
  const removeFrom = (key, id) => set({ [key]: form[key].filter((entry) => (entry.product ?? entry.category ?? entry).id !== id) });
  const toggleIn = (key, category) =>
    set({ [key]: form[key].some((entry) => entry.id === category.id) ? form[key].filter((entry) => entry.id !== category.id) : [...form[key], { id: category.id, name: category.name }] });
  const toggleItemCategory = (category) =>
    set({
      itemCategories: form.itemCategories.some((item) => item.category.id === category.id)
        ? form.itemCategories.filter((item) => item.category.id !== category.id)
        : [...form.itemCategories, { category: { id: category.id, name: category.name }, price: "" }],
    });

  const submit = async (event) => {
    event.preventDefault();
    const problem = problemOf(form);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      const result = offer ? await updateOffer(offer.id, toPayload(form)) : await createOffer(toPayload(form));
      onSaved(result);
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar la oferta."));
    } finally {
      setBusy(false);
    }
  };

  const chips = (key) =>
    form[key].length > 0 && (
      <ul className="offer-chips">
        {form[key].map((product) => (
          <li key={product.id} className="offer-chip">
            <span>
              <strong>{product.name}</strong>
              <small>{formatCurrency(product.salePrice)}</small>
            </span>
            <button type="button" aria-label={`Quitar ${product.name}`} onClick={() => removeFrom(key, product.id)}>
              <Icon name="x" />
            </button>
          </li>
        ))}
      </ul>
    );

  // Paso «qué se compra / qué cuenta» y paso «regalos»: productos o categorías enteras
  const triggerPicker = (label) => (
    <>
      <ProductPicker label={label} products={products} exclude={usedIds} onPick={(product) => set({ triggers: [...form.triggers, product] })} />
      {chips("triggers")}
      <CategoryChooser categories={categories} selected={form.triggerCategories} onToggle={(category) => toggleIn("triggerCategories", category)} />
    </>
  );
  const giftPicker = () => (
    <>
      <ProductPicker label="Regalo" products={products} exclude={usedIds} onPick={(product) => set({ gifts: [...form.gifts, product] })} />
      {chips("gifts")}
      <CategoryChooser label="O cualquiera de una categoría" categories={categories} selected={form.giftCategories} onToggle={(category) => toggleIn("giftCategories", category)} />
    </>
  );

  return (
    <FormLayout onSubmit={submit} error={error}>
      <div className="offer-form">
        <div className="offer-form__main">
          <FormSection
            icon="store"
            title="¿En qué sucursales?"
            description={canAll ? "Una rifa u oferta puede ser de una sola tienda: cada tienda arma la suya con sus productos." : "Solo puedes elegir tus sucursales. Una oferta para todas la crea el administrador."}
          >
            <div className="offer-where" role="group" aria-label="Sucursales de la oferta">
              {canAll && (
                <button type="button" className={`offer-where__option ${form.allBranches ? "is-on" : ""}`.trim()} aria-pressed={form.allBranches} onClick={() => set({ allBranches: true, branches: [] })}>
                  <Icon name={form.allBranches ? "check" : "globe"} />
                  Todas las sucursales
                </button>
              )}
              {branches.map((branch) => {
                const on = !form.allBranches && form.branches.includes(branch.id);
                return (
                  <button
                    key={branch.id}
                    type="button"
                    className={`offer-where__option ${on ? "is-on" : ""}`.trim()}
                    aria-pressed={on}
                    onClick={() => set({ allBranches: false, branches: on ? form.branches.filter((id) => id !== branch.id) : [...(form.allBranches ? [] : form.branches), branch.id] })}
                  >
                    <Icon name={on ? "check" : "pin"} />
                    {branch.name}
                  </button>
                );
              })}
            </div>
          </FormSection>

          <FormSection icon={meta.icon} title={meta.label} description={meta.hint}>
            <Field
              label="Nombre de la oferta"
              required
              maxLength={120}
              placeholder={form.type === "rifa" ? "Ej: Rifa de Navidad" : form.type === "fidelidad" ? "Ej: Cliente frecuente de accesorios" : "Ej: Cabina + manos libres de regalo"}
              data-autofocus
              value={form.name}
              onChange={(event) => set({ name: event.target.value })}
            />

            {form.type === "regalo" && (
              <ol className="offer-steps">
                <li className="offer-step" style={{ "--i": 0 }}>
                  <span className="offer-step__number">1</span>
                  <div className="offer-step__body">
                    <strong>¿Qué tiene que comprar el cliente?</strong>
                    <small>Si eliges varios, sirve cualquiera de ellos. Con una categoría, sirve cualquier producto de ella.</small>
                    {triggerPicker("Producto que se compra")}
                  </div>
                </li>
                <li className="offer-step" style={{ "--i": 1 }}>
                  <span className="offer-step__number">2</span>
                  <div className="offer-step__body">
                    <strong>¿Qué se lleva gratis?</strong>
                    <small>Si pones varios, al vender se escoge uno (el que haya en la sucursal).</small>
                    {giftPicker()}
                  </div>
                </li>
                <li className="offer-step" style={{ "--i": 2 }}>
                  <span className="offer-step__number">3</span>
                  <div className="offer-step__body">
                    <strong>¿Cuántos?</strong>
                    <div className="offer-sentence">
                      <span>Por cada</span>
                      <input type="number" min={1} aria-label="Unidades que compra" value={form.buyqty} onChange={(event) => set({ buyqty: event.target.value })} />
                      <span>que compre, se lleva</span>
                      <input type="number" min={1} aria-label="Regalos que se lleva" value={form.giftqty} onChange={(event) => set({ giftqty: event.target.value })} />
                      <span>de regalo.</span>
                    </div>
                    <small>Lo normal es 1 y 1. Si compra el doble, se lleva el doble.</small>
                  </div>
                </li>
              </ol>
            )}

            {form.type === "fidelidad" && (
              <ol className="offer-steps">
                <li className="offer-step" style={{ "--i": 0 }}>
                  <span className="offer-step__number">1</span>
                  <div className="offer-step__body">
                    <strong>¿Qué cuenta como compra?</strong>
                    <small>Cuenta cada venta al cliente que lleve alguno de estos productos o de estas categorías.</small>
                    {triggerPicker("Producto que cuenta")}
                  </div>
                </li>
                <li className="offer-step" style={{ "--i": 1 }}>
                  <span className="offer-step__number">2</span>
                  <div className="offer-step__body">
                    <strong>¿Cuántas compras y en cuánto tiempo?</strong>
                    <div className="offer-sentence">
                      <span>Cuando lleve</span>
                      <input type="number" min={2} max={100} aria-label="Compras para ganar" value={form.buycount} onChange={(event) => set({ buycount: event.target.value })} />
                      <span>compras en los últimos</span>
                      <input type="number" min={1} max={24} aria-label="Meses" value={form.windowmonths} onChange={(event) => set({ windowmonths: event.target.value })} />
                      <span>{Number(form.windowmonths) === 1 ? "mes," : "meses,"} gana el premio en la siguiente.</span>
                    </div>
                    <small>Cuentan también las compras que ya hizo. Al usar el premio, la cuenta vuelve a cero.</small>
                  </div>
                </li>
                <li className="offer-step" style={{ "--i": 2 }}>
                  <span className="offer-step__number">3</span>
                  <div className="offer-step__body">
                    <strong>¿Qué gana?</strong>
                    <div className="offer-quick offer-reward" role="group" aria-label="Premio">
                      {REWARD_TYPES.map((reward) => (
                        <button key={reward.value} type="button" className={form.rewardtype === reward.value ? "is-on" : ""} aria-pressed={form.rewardtype === reward.value} onClick={() => set({ rewardtype: reward.value })}>
                          {reward.label}
                        </button>
                      ))}
                    </div>
                    {form.rewardtype === "regalo" && (
                      <>
                        {giftPicker()}
                        <Field label="Cuántos regalos" type="number" min={1} value={form.giftqty} onChange={(event) => set({ giftqty: event.target.value })} />
                      </>
                    )}
                    {form.rewardtype === "porcentaje" && (
                      <Field label="Descuento (%)" inputMode="decimal" onInput={sanitizeDecimal} value={form.percent} onChange={(event) => set({ percent: event.target.value })} hint="Sobre lo que lleve de esta oferta en la compra del premio." />
                    )}
                    {form.rewardtype === "valor" && (
                      <Field label="Valor del descuento" prefix="$" inputMode="decimal" onInput={sanitizeDecimal} value={form.rewardvalue} onChange={(event) => set({ rewardvalue: event.target.value })} hint="Sobre lo que lleve de esta oferta en la compra del premio (no pasa de lo que vale)." />
                    )}
                  </div>
                </li>
              </ol>
            )}

            {form.type === "fidelidad" && <p className="offer-note">Para que cuente y para darle el premio, la venta debe ir a nombre del cliente. En Vender se ve su avance («4 de 6 compras») al elegirlo.</p>}

            {form.type === "rifa" && (
              <>
                <p className="offer-note">El sistema no sortea ni da números: solo avisa en Vender y en la factura que la compra participa, y guarda la lista de quién participa. El sorteo lo hacen ustedes aparte.</p>
                <div className="form-layout__row">
                  <Field label="Premio" required maxLength={160} placeholder="Ej: Un televisor de 50 pulgadas" value={form.prize} onChange={(event) => set({ prize: event.target.value })} />
                  <Field label="Fecha del sorteo" required type="date" value={form.drawdate} onChange={(event) => set({ drawdate: event.target.value })} />
                </div>
                <ol className="offer-steps">
                  <li className="offer-step" style={{ "--i": 0 }}>
                    <span className="offer-step__number">1</span>
                    <div className="offer-step__body">
                      <strong>¿Cómo participa el cliente?</strong>
                      <div className="offer-quick" role="group" aria-label="Cómo participa">
                        <button type="button" className={form.byAmount ? "is-on" : ""} aria-pressed={form.byAmount} onClick={() => set({ byAmount: true })}>
                          Por el valor de la compra
                        </button>
                        <button type="button" className={form.byAmount ? "" : "is-on"} aria-pressed={!form.byAmount} onClick={() => set({ byAmount: false })}>
                          Por cada producto
                        </button>
                      </div>
                      {form.byAmount ? (
                        <>
                          <Field label="Compras desde" required prefix="$" inputMode="decimal" onInput={sanitizeDecimal} value={form.minamount} onChange={(event) => set({ minamount: event.target.value })} hint="Se suma todo lo que lleve en la misma compra, con los descuentos ya restados." />
                          <div className="offer-quick" role="group" aria-label="Oportunidades">
                            <button type="button" className={form.amountmode === "compra" ? "is-on" : ""} aria-pressed={form.amountmode === "compra"} onClick={() => set({ amountmode: "compra" })}>
                              1 oportunidad por compra
                            </button>
                            <button type="button" className={form.amountmode === "cada" ? "is-on" : ""} aria-pressed={form.amountmode === "cada"} onClick={() => set({ amountmode: "cada" })}>
                              1 por cada {cents(form.minamount) > 0 ? formatCurrency(Number(form.minamount)) : "monto"}
                            </button>
                          </div>
                        </>
                      ) : (
                        <small>Cada unidad que compre es 1 oportunidad.</small>
                      )}
                    </div>
                  </li>
                  <li className="offer-step" style={{ "--i": 1 }}>
                    <span className="offer-step__number">2</span>
                    <div className="offer-step__body">
                      <strong>¿Qué productos cuentan?</strong>
                      <div className="offer-quick" role="group" aria-label="Qué productos cuentan">
                        <button type="button" className={form.allProducts ? "is-on" : ""} aria-pressed={form.allProducts} onClick={() => set({ allProducts: true })}>
                          Todos los productos
                        </button>
                        <button type="button" className={form.allProducts ? "" : "is-on"} aria-pressed={!form.allProducts} onClick={() => set({ allProducts: false })}>
                          Solo los que yo elija
                        </button>
                      </div>
                      {!form.allProducts && triggerPicker("Productos que dan participación")}
                    </div>
                  </li>
                </ol>
                <small className="offer-hint">No cambia el precio y se junta con otras ofertas. Los regalos y lo de Claro no cuentan.</small>
              </>
            )}

            {form.type === "segundo" && (
              <>
                <div className="offer-quick">
                  <button type="button" className={form.groupsize === "2" && form.percent === "100" ? "is-on" : ""} onClick={() => set({ groupsize: "2", percent: "100" })}>
                    2x1
                  </button>
                  <button type="button" className={form.groupsize === "2" && form.percent === "50" ? "is-on" : ""} onClick={() => set({ groupsize: "2", percent: "50" })}>
                    Segundo a mitad
                  </button>
                  <button type="button" className={form.groupsize === "3" && form.percent === "100" ? "is-on" : ""} onClick={() => set({ groupsize: "3", percent: "100" })}>
                    3x2
                  </button>
                </div>
                <div className="form-layout__row">
                  <Field label="Lleva (unidades)" type="number" min={2} value={form.groupsize} onChange={(event) => set({ groupsize: event.target.value })} />
                  <Field label="El último con (% de descuento)" inputMode="decimal" onInput={sanitizeDecimal} value={form.percent} onChange={(event) => set({ percent: event.target.value })} />
                </div>
              </>
            )}

            {form.type === "porcentaje" && (
              <>
                <div className="offer-quick">
                  {["10", "15", "20", "30", "50"].map((value) => (
                    <button key={value} type="button" className={form.percent === value ? "is-on" : ""} onClick={() => set({ percent: value })}>
                      {value} %
                    </button>
                  ))}
                </div>
                <Field label="Descuento (%)" inputMode="decimal" onInput={sanitizeDecimal} value={form.percent} onChange={(event) => set({ percent: event.target.value })} />
              </>
            )}

            {!["regalo", "rifa", "fidelidad"].includes(form.type) && (
              <>
                <ProductPicker label="Productos" products={products} exclude={usedIds} onPick={(product) => set({ items: [...form.items, { product, price: "", quantity: "1" }] })} />
                {withCategories && (
                  <CategoryChooser
                    label={form.type === "segundo" ? "O una categoría entera (se juntan productos distintos: la unidad más barata lleva el descuento)" : "O una categoría entera"}
                    categories={categories}
                    selected={form.itemCategories.map((item) => item.category)}
                    onToggle={toggleItemCategory}
                  />
                )}
                {form.items.length + form.itemCategories.length > 0 && (
                  <ul className="offer-items">
                    {form.itemCategories.map((item, index) => (
                      <li key={`c${item.category.id}`} style={{ "--i": index }}>
                        <span className="offer-items__name">
                          <span className="offer-items__badge">Categoría entera</span>
                          <strong>{item.category.name}</strong>
                          <small>{form.type === "precio" ? "Los que valgan más quedan a este precio" : "Todos sus productos, también los nuevos"}</small>
                        </span>
                        {form.type === "precio" && (
                          <Field label="Precio de oferta" prefix="$" inputMode="decimal" onInput={sanitizeDecimal} value={item.price} onChange={(event) => updateCategoryItem(item.category.id, { price: event.target.value })} />
                        )}
                        <button type="button" className="offer-items__remove" aria-label={`Quitar la categoría ${item.category.name}`} onClick={() => removeFrom("itemCategories", item.category.id)}>
                          <Icon name="trash" />
                        </button>
                      </li>
                    ))}
                    {form.items.map((item, index) => {
                      const off = form.type === "precio" && cents(item.price) > 0 ? Math.round((1 - cents(item.price) / cents(item.product.salePrice)) * 100) : null;
                      return (
                        <li key={item.product.id} style={{ "--i": index + form.itemCategories.length }}>
                          <span className="offer-items__name">
                            <strong>{item.product.name}</strong>
                            <small>Normal {formatCurrency(item.product.salePrice)}</small>
                          </span>
                          {form.type === "precio" && (
                            <Field label="Precio de oferta" prefix="$" inputMode="decimal" onInput={sanitizeDecimal} value={item.price} onChange={(event) => updateItem(item.product.id, { price: event.target.value })} hint={off > 0 ? `${off} % menos` : undefined} />
                          )}
                          {form.type === "combo" && (
                            <Field label="Cantidad" type="number" min={1} value={item.quantity} onChange={(event) => updateItem(item.product.id, { quantity: event.target.value })} />
                          )}
                          <button type="button" className="offer-items__remove" aria-label={`Quitar ${item.product.name}`} onClick={() => removeFrom("items", item.product.id)}>
                            <Icon name="trash" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {form.type === "combo" && <Field label="Precio del combo" required prefix="$" inputMode="decimal" onInput={sanitizeDecimal} value={form.price} onChange={(event) => set({ price: event.target.value })} />}
              </>
            )}
          </FormSection>

          <FormSection icon="bell" title="Cuándo" description={form.type === "rifa" ? "Las fechas son hasta cuándo se puede participar (normalmente hasta el día del sorteo)." : "Sin fechas, empieza ya y no vence. El límite es opcional."}>
            <div className="form-layout__row">
              <Field label="Desde" type="date" value={form.startsat} onChange={(event) => set({ startsat: event.target.value })} />
              <Field label="Hasta" type="date" value={form.endsat} onChange={(event) => set({ endsat: event.target.value })} />
            </div>
            <Field
              label="Límite"
              type="number"
              min={1}
              placeholder="Sin límite"
              hint={
                form.type === "rifa"
                  ? "Máximo de oportunidades que se dan."
                  : form.type === "regalo"
                    ? "Máximo de regalos que se entregan."
                    : form.type === "combo"
                      ? "Máximo de combos."
                      : form.type === "segundo"
                        ? "Máximo de grupos con descuento."
                        : form.type === "fidelidad"
                          ? "Máximo de premios que se entregan (entre todos los clientes)."
                          : form.type === "porcentaje"
                            ? "Máximo de unidades con el descuento."
                            : "Máximo de unidades con el precio especial."
              }
              value={form.limit}
              onChange={(event) => set({ limit: event.target.value })}
            />
            <Field label="Nota (opcional)" maxLength={255} placeholder="Ej: hasta agotar existencias" value={form.description} onChange={(event) => set({ description: event.target.value })} />
          </FormSection>
        </div>
        <Preview form={form} branches={branches} />
      </div>
      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          {offer ? "Cancelar" : "Cambiar tipo"}
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : offer ? "Guardar cambios" : "Crear oferta"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

/**
 * Crear o editar una oferta (Fase 31). offer: la que se edita (null = nueva); branches: [{ id, name }] (las del
 * usuario); canAll: ve todas las sucursales (Fase 83: solo así hace ofertas para todas);
 * products: los activos para elegir (Fase 78: de ellos salen las categorías). onSaved({ message, data }).
 */
const OfferFormModal = ({ open, offer, branches, canAll = true, products, onClose, onSaved }) => {
  const [type, setType] = useState(null);
  const close = () => {
    setType(null);
    onClose();
  };
  const chosen = offer?.type ?? type;
  return (
    <Modal open={open} size="xl" icon="sparkles" title={offer ? `Editar «${offer.name}»` : "Nueva oferta"} subtitle={chosen ? typeOf(chosen).label : "Elige el tipo"} onClose={close}>
      {open &&
        (chosen ? (
          <OfferForm
            key={`${offer?.id ?? "nueva"}-${chosen}`}
            offer={offer}
            type={chosen}
            branches={branches}
            canAll={canAll}
            products={products}
            onCancel={offer ? close : () => setType(null)}
            onSaved={(result) => {
              setType(null);
              onSaved(result);
            }}
          />
        ) : (
          <TypeChooser onChoose={setType} />
        ))}
    </Modal>
  );
};

export default OfferFormModal;
