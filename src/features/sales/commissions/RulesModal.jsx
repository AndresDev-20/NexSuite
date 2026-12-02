import { useEffect, useMemo, useState } from "react";
import Modal from "../../../components/feadback/Modal/Modal";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import LookupFilter from "../../../components/forms/LookupFilter/LookupFilter";
import Switch from "../../../components/forms/Switch/Switch";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import useActiveBranch from "../../branches/useActiveBranch";
import { applyRuleRecalc, getCategoryOptions, getRules, previewRuleRecalc, saveRule, searchRuleProducts } from "./useCommissions";
import { usePaymentMethods } from "../sales/paymentMethods";

const MAX_TIERS = 10;
const newTier = (minamount = "") => ({ key: Math.random().toString(36).slice(2), minamount, maxamount: "", kind: "fijo", value: "" });
const EMPTY = { idbranch: "", target: "todos", idcategory: "", idsubcategory: "", product: null, method: "", combine: "ambas", tiers: [newTier()] };

// Fase 56.12: si la venta también tiene comisión de productos (2026-12-01: lo eligen los administradores)
const COMBINE_OPTIONS = [
  { value: "medio", label: "Solo esta" },
  { value: "producto", label: "Solo la del producto" },
  { value: "ambas", label: "Las dos" },
];
const COMBINE_TEXT = {
  medio: "Si los productos también tienen comisión: se paga solo esta",
  producto: "Si los productos también tienen comisión: se paga solo la de ellos",
  ambas: "Si los productos también tienen comisión: se pagan las dos",
};

const tierValue = (tier) => (tier.kind === "porcentaje" ? `${tier.value.toLocaleString("es-CO")} %` : formatCurrency(tier.value));
const tierRange = (tier) => (tier.maxAmount != null ? `${formatCurrency(tier.minAmount)} a ${formatCurrency(tier.maxAmount)}` : `${formatCurrency(tier.minAmount)} en adelante`);

/** 2026-11-28: regla de un producto = un solo valor (fijo o %) por cada venta de ese producto, sin rangos. */
const productExample = (tier, name) => {
  if (!(Number(tier?.value) > 0)) return "";
  return tier.kind === "porcentaje"
    ? `Cada venta de ${name} deja el ${Number(tier.value).toLocaleString("es-CO")} % de lo que se cobra por él.`
    : `Cada unidad de ${name} que se venda deja ${formatCurrency(Number(tier.value))} de comisión (2 unidades, ${formatCurrency(Number(tier.value) * 2)}).`;
};

/** Fase 56.10: regla por medio de pago = fijo por venta o % de lo pagado con ese medio (sin el recargo). */
const methodExample = (tier, name) => {
  if (!(Number(tier?.value) > 0) || !name) return "";
  if (tier.kind === "porcentaje") {
    const sample = 2000000;
    return `Si en una venta se pagan ${formatCurrency(sample)} con ${name} (sin contar el recargo), deja ${formatCurrency(Math.round((sample * Number(tier.value)) / 100))} de comisión.`;
  }
  return `Cada venta pagada con ${name} deja ${formatCurrency(Number(tier.value))} de comisión.`;
};
/** Fase 56.12: lo que pasa con la de los productos, en palabras. */
const combineExample = (combine, name) =>
  ({
    medio: `Si se vende con ${name}, no se paga la comisión de los productos de esa venta.`,
    producto: `Si los productos de la venta ya tienen comisión, no se paga la de ${name}.`,
    ambas: `Se suma a la comisión de los productos.`,
  })[combine] ?? "";

/** Ejemplo en palabras con el primer tramo completo: «Una venta de $350.000 en Celulares deja $5.000». */
const exampleOf = (tiers, scopeLabel) => {
  const tier = tiers.find((item) => Number(item.minamount) > 0 && Number(item.value) > 0);
  if (!tier) return "";
  const min = Number(tier.minamount);
  const max = tier.maxamount === "" ? null : Number(tier.maxamount);
  // Un valor de venta creíble dentro del tramo (con «desde $1» sin límite, $1.000.000)
  const sample = max ? Math.round((min + max) / 2 / 1000) * 1000 || min : min >= 100000 ? min : 1000000;
  const amount = tier.kind === "porcentaje" ? Math.round((sample * Number(tier.value)) / 100) : Number(tier.value);
  const where = scopeLabel === "Todos los productos" ? "cualquier producto" : scopeLabel;
  return `Ejemplo: una venta de ${formatCurrency(sample)} en ${where} deja ${formatCurrency(amount)} de comisión.`;
};

/** Revisión rápida antes de enviar (el servidor revisa lo mismo). Devuelve el problema o "". */
const tiersProblem = (tiers) => {
  const rows = tiers.map((tier, index) => ({ ...tier, index, min: Number(tier.minamount), max: tier.maxamount === "" ? null : Number(tier.maxamount) }));
  for (const tier of rows) {
    if (tier.minamount === "" || tier.value === "" || !(Number(tier.value) > 0)) return `Tramo ${tier.index + 1}: escribe «Desde» y la comisión.`;
    if (tier.kind === "porcentaje" && Number(tier.value) > 100) return `Tramo ${tier.index + 1}: el porcentaje no puede pasar de 100.`;
    if (tier.max !== null && tier.max < tier.min) return `Tramo ${tier.index + 1}: «Hasta» no puede ser menor que «Desde».`;
  }
  const sorted = [...rows].sort((a, b) => a.min - b.min);
  for (let index = 0; index < sorted.length - 1; index += 1) {
    if (sorted[index].max === null) return "Solo el último tramo puede quedar sin «Hasta».";
    if (sorted[index + 1].min <= sorted[index].max) return `Los tramos se cruzan: después de ${formatCurrency(sorted[index].max)} el siguiente debe empezar más arriba.`;
  }
  return "";
};

/**
 * Reglas de comisión (Fase 56 y 56.1). Con «Configurar comisiones» se crean y se cambian: sucursal, a qué productos
 * aplica (todos, una categoría o una subcategoría) y los tramos «desde – hasta → fijo o %», uno por uno. Los demás
 * solo las ven. Cada producto cuenta en la regla más específica; cambiar una regla no cambia lo ya calculado.
 */
const RulesModal = ({ open, canConfigure, onClose, onChanged }) => {
  const toast = useToast();
  const { branches, allBranches } = useActiveBranch();
  const [rules, setRules] = useState(null);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // Fase 56.12: después de cambiar la opción, las ventas pendientes ya hechas que cambiarían ({ rule, sales, before, after })
  const [recalc, setRecalc] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    let current = true;
    setRules(null);
    setFormOpen(false);
    setEditing(null);
    setProblem("");
    Promise.all([getRules(), canConfigure ? getCategoryOptions() : Promise.resolve([])])
      .then(([list, options]) => current && (setRules(list), setCategories(options)))
      .catch((error) => current && (setRules([]), setProblem(getErrorMessage(error, "No se pudieron cargar las reglas."))));
    return () => {
      current = false;
    };
  }, [open, canConfigure]);

  const category = categories.find((item) => String(item.id) === form.idcategory);
  const scopeLabel =
    form.target === "producto"
      ? form.product?.label ?? "el producto"
      : form.target === "todos"
      ? "Todos los productos"
      : form.target === "subcategoria" && category && form.idsubcategory
        ? category.subcategories.find((item) => String(item.id) === form.idsubcategory)?.name ?? "la subcategoría"
        : category?.name ?? "la categoría";
  // Fase 56.10: los medios de pago para la regla (Efectivo, los activos y Crédito (fiado))
  const { saleMethods, labelOf } = usePaymentMethods();
  const single = form.target === "producto" || form.target === "medio"; // un solo valor, sin rangos
  const example = useMemo(
    () =>
      form.target === "producto"
        ? productExample(form.tiers[0], form.product?.label ?? "el producto")
        : form.target === "medio"
          ? [methodExample(form.tiers[0], form.method ? labelOf(form.method) : ""), form.method ? combineExample(form.combine, labelOf(form.method)) : ""].filter(Boolean).join(" ")
          : exampleOf(form.tiers, scopeLabel),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form.target, form.tiers, form.product, form.method, form.combine, scopeLabel]
  );

  const startNew = () => {
    setForm({ ...EMPTY, idbranch: allBranches ? "" : String(branches[0]?.id ?? ""), tiers: [newTier()] });
    setEditing(null);
    setProblem("");
    setFormOpen(true);
  };
  const startEdit = (rule) => {
    setEditing(rule.id);
    setForm({
      idbranch: rule.branchId ? String(rule.branchId) : "",
      target: rule.methodCode ? "medio" : rule.productId ? "producto" : rule.subcategoryId ? "subcategoria" : rule.categoryId ? "categoria" : "todos",
      method: rule.methodCode ?? "",
      combine: rule.combine ?? "ambas",
      product: rule.productId ? { id: rule.productId, label: rule.productName, detail: rule.productSku } : null,
      idcategory: rule.categoryId ? String(rule.categoryId) : "",
      idsubcategory: rule.subcategoryId ? String(rule.subcategoryId) : "",
      tiers: rule.tiers.map((tier) => ({ ...newTier(String(tier.minAmount)), maxamount: tier.maxAmount == null ? "" : String(tier.maxAmount), kind: tier.kind, value: String(tier.value) })),
    });
    setProblem("");
    setFormOpen(true);
  };
  const close = () => {
    setFormOpen(false);
    setEditing(null);
    setProblem("");
  };

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value, ...(key === "idcategory" && { idsubcategory: "" }) }));
  const setTier = (key, field) => (event) => setForm((current) => ({ ...current, tiers: current.tiers.map((tier) => (tier.key === key ? { ...tier, [field]: event.target.value } : tier)) }));
  const addTier = () =>
    setForm((current) => {
      const last = current.tiers[current.tiers.length - 1];
      const start = last?.maxamount !== "" && last?.maxamount !== undefined ? String(Number(last.maxamount) + 1) : "";
      return { ...current, tiers: [...current.tiers, newTier(start)] };
    });
  const removeTier = (key) => setForm((current) => ({ ...current, tiers: current.tiers.filter((tier) => tier.key !== key) }));

  const replace = (rule) => setRules((list) => (list.some((item) => item.id === rule.id) ? list.map((item) => (item.id === rule.id ? rule : item)) : [...list, rule]));

  const submit = async (event) => {
    event.preventDefault();
    if (form.target === "producto" && !form.product) return setProblem("Busca y elige el producto.");
    if ((form.target === "categoria" || form.target === "subcategoria") && !form.idcategory) return setProblem("Elige la categoría.");
    if (form.target === "subcategoria" && !form.idsubcategory) return setProblem("Elige la subcategoría.");
    if (form.target === "medio" && !form.method) return setProblem("Elige el medio de pago.");
    // Por producto o por medio de pago: un solo valor, sin rangos
    const productTier = form.tiers[0];
    if (single) {
      if (!(Number(productTier?.value) > 0)) return setProblem(form.target === "medio" ? "Escribe cuánto se paga por ese medio de pago." : "Escribe cuánto se paga por ese producto.");
      if (productTier.kind === "porcentaje" && Number(productTier.value) > 100) return setProblem("El porcentaje no puede pasar de 100.");
    }
    const found = single ? "" : tiersProblem(form.tiers);
    if (found) return setProblem(found);
    setBusy(true);
    setProblem("");
    try {
      const { rule, message } = await saveRule(editing, {
        idbranch: form.idbranch ? Number(form.idbranch) : null,
        idcategory: form.target === "categoria" || form.target === "subcategoria" ? Number(form.idcategory) : null,
        idsubcategory: form.target === "subcategoria" ? Number(form.idsubcategory) : null,
        idproduct: form.target === "producto" ? form.product.id : null,
        paymentmethod: form.target === "medio" ? form.method : null,
        ...(form.target === "medio" && { combine: form.combine }),
        tiers: (single ? [{ ...productTier, minamount: "0", maxamount: "" }] : form.tiers).map((tier) => ({
          minamount: Number(tier.minamount),
          maxamount: tier.maxamount === "" ? null : Number(tier.maxamount),
          kind: tier.kind,
          value: Number(tier.value),
        })),
      });
      const before = editing ? (rules ?? []).find((item) => item.id === editing) : null;
      replace(rule);
      toast.success(message);
      close();
      onChanged?.();
      // Fase 56.12: si cambió la opción, ¿hay ventas pendientes ya hechas que corregir?
      if (before && rule.methodCode && rule.combine !== "ambas" && before.combine !== rule.combine) {
        const preview = await previewRuleRecalc(rule.id).catch(() => null);
        if (preview?.sales > 0) setRecalc({ rule, ...preview });
      }
    } catch (error) {
      setProblem(getErrorMessage(error, "No se pudo guardar la regla."));
    } finally {
      setBusy(false);
    }
  };

  const applyRecalc = async () => {
    setBusy(true);
    try {
      const { message } = await applyRuleRecalc(recalc.rule.id);
      toast.success(message);
      setRecalc(null);
      onChanged?.();
    } catch (error) {
      toast.error(getErrorMessage(error, "No se pudieron corregir las ventas."));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (rule) => {
    try {
      const { rule: saved } = await saveRule(rule.id, { isactive: !rule.active });
      replace(saved);
      toast.success(saved.active ? "Regla activada." : "Regla desactivada.");
      onChanged?.();
    } catch (error) {
      toast.error(getErrorMessage(error, "No se pudo cambiar la regla."));
    }
  };

  const sorted = (rules ?? []).slice().sort((a, b) => b.active - a.active || a.scope.localeCompare(b.scope, "es"));

  return (
    <Modal open={open} icon="settings" title="Reglas de comisión" subtitle="Cada producto cuenta en la regla más específica (producto, subcategoría, categoría o todos); la del medio de pago se suma o la reemplaza, según su regla" size="wide" busy={busy} onClose={onClose}>
      <div className="commission-rules">
        {recalc && (
          <div className="commission-recalc" role="alertdialog" aria-label="Corregir ventas ya hechas">
            <strong>
              Hay {recalc.sales} {recalc.sales === 1 ? "venta pendiente pagada" : "ventas pendientes pagadas"} con {recalc.rule.methodLabel} que {recalc.sales === 1 ? "tiene" : "tienen"} las dos comisiones.
            </strong>
            <span>
              Con la opción nueva, lo pendiente de esas ventas pasa de <b>{formatCurrency(recalc.before)}</b> a <b>{formatCurrency(recalc.after)}</b>. Las comisiones ya pagadas no se tocan.
            </span>
            <div className="commission-recalc__actions">
              <Button icon="check" disabled={busy} onClick={applyRecalc}>
                {busy ? "Corrigiendo…" : "Aplicar a esas ventas"}
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => setRecalc(null)}>
                Solo para las ventas nuevas
              </Button>
            </div>
          </div>
        )}
        {rules === null ? (
          <p className="sheet__loading">Cargando reglas…</p>
        ) : sorted.length === 0 ? (
          <p className="commission-rules__empty">Todavía no hay reglas: las ventas no generan comisión.</p>
        ) : (
          <ul className="commission-rules__list">
            {sorted.map((rule, index) => (
              <li key={rule.id} className={`commission-rule ${rule.active ? "" : "commission-rule--off"} ${editing === rule.id ? "commission-rule--editing" : ""}`.trim()} style={{ "--i": index }}>
                <div className="commission-rule__top">
                  <div className="commission-rule__title">
                    <strong>{rule.scope}</strong>
                    <span>{rule.branchName || "Todas las sucursales"}</span>
                  </div>
                  {canConfigure && (
                    <div className="commission-rule__actions">
                      <Switch label={rule.active ? "Activa" : "Inactiva"} checked={rule.active} onChange={() => toggle(rule)} />
                      <Button variant="outline" icon="edit" onClick={() => startEdit(rule)}>
                        Editar
                      </Button>
                    </div>
                  )}
                </div>
                <ul className="commission-rule__tiers">
                  {rule.methodCode && rule.tiers.length === 1 ? (
                    <>
                      <li>
                        <span>{rule.tiers[0].kind === "fijo" ? "Por cada venta" : `De lo pagado con ${rule.methodLabel} (sin recargo)`}</span>
                        <strong>{tierValue(rule.tiers[0])}</strong>
                      </li>
                      <li className="commission-rule__combine">
                        <span>{COMBINE_TEXT[rule.combine] ?? COMBINE_TEXT.ambas}</span>
                      </li>
                    </>
                  ) : rule.productId && rule.tiers.length === 1 && rule.tiers[0].minAmount === 0 && rule.tiers[0].maxAmount == null ? (
                    <li>
                      <span>{rule.tiers[0].kind === "fijo" ? "Por cada unidad" : "De lo que se cobra"}</span>
                      <strong>{tierValue(rule.tiers[0])}</strong>
                    </li>
                  ) : (
                    rule.tiers.map((tier, position) => (
                      <li key={position}>
                        <span>{tierRange(tier)}</span>
                        <strong>{tierValue(tier)}</strong>
                      </li>
                    ))
                  )}
                </ul>
              </li>
            ))}
          </ul>
        )}

        {canConfigure && !formOpen && (
          <Button icon="plus" className="commission-rules__new" onClick={startNew}>
            Nueva regla
          </Button>
        )}

        {canConfigure && formOpen && (
          <form className="commission-rules__form" onSubmit={submit}>
            <h3 className="sheet__section-title">{editing ? "Editar regla" : "Nueva regla"}</h3>
            <div className="commission-rules__scope">
              <Select
                label="Sucursal"
                value={form.idbranch}
                onChange={set("idbranch")}
                options={[...(allBranches ? [{ value: "", label: "Todas las sucursales" }] : []), ...branches.map((branch) => ({ value: String(branch.id), label: branch.name }))]}
              />
              <Select
                label="Aplica a"
                value={form.target}
                onChange={set("target")}
                options={[
                  { value: "todos", label: "Todos los productos" },
                  { value: "categoria", label: "Una categoría" },
                  { value: "subcategoria", label: "Una subcategoría" },
                  { value: "producto", label: "Un producto (opcional)" },
                  { value: "medio", label: "Un medio de pago" },
                ]}
              />
              {form.target === "medio" && (
                <Select label="Medio de pago" value={form.method} placeholder="Elige el medio de pago" onChange={set("method")} options={saleMethods} />
              )}
              {form.target === "medio" && (
                <Select label="Si el producto tiene comisión, pagar" value={form.combine} onChange={set("combine")} options={COMBINE_OPTIONS} />
              )}
              {form.target === "producto" && (
                <LookupFilter
                  label="Producto"
                  icon="box"
                  placeholder="Nombre, código o código de barras"
                  value={form.product}
                  onChange={(product) => setForm((current) => ({ ...current, product }))}
                  search={searchRuleProducts}
                  emptyText="Ningún producto coincide"
                />
              )}
              {(form.target === "categoria" || form.target === "subcategoria") && (
                <Select label="Categoría" value={form.idcategory} placeholder="Elige la categoría" onChange={set("idcategory")} options={categories.map((item) => ({ value: String(item.id), label: item.name }))} />
              )}
              {form.target === "subcategoria" && (
                <Select
                  label="Subcategoría"
                  value={form.idsubcategory}
                  disabled={!category}
                  placeholder={category ? (category.subcategories.length ? "Elige la subcategoría" : "Sin subcategorías") : "Primero la categoría"}
                  onChange={set("idsubcategory")}
                  options={(category?.subcategories ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
                />
              )}
            </div>

            {single ? (
              <div className="commission-product-value">
                <Select
                  label="Tipo"
                  value={form.tiers[0]?.kind ?? "fijo"}
                  onChange={setTier(form.tiers[0]?.key, "kind")}
                  options={[
                    { value: "fijo", label: "Valor fijo" },
                    { value: "porcentaje", label: "Porcentaje" },
                  ]}
                />
                <Field
                  label={
                    form.target === "medio"
                      ? form.tiers[0]?.kind === "porcentaje"
                        ? "Comisión (% de lo pagado con ese medio)"
                        : "Comisión por cada venta ($)"
                      : form.tiers[0]?.kind === "porcentaje"
                        ? "Comisión (% de lo que se cobra)"
                        : "Comisión por cada unidad ($)"
                  }
                  inputMode="decimal"
                  value={form.tiers[0]?.value ?? ""}
                  onInput={sanitizeDecimal}
                  onChange={setTier(form.tiers[0]?.key, "value")}
                  placeholder={form.tiers[0]?.kind === "porcentaje" ? "3" : "20000"}
                />
              </div>
            ) : (
            <div className="commission-tiers">
              <div className="commission-tiers__head" aria-hidden="true">
                <span>Desde</span>
                <span>Hasta</span>
                <span>Tipo</span>
                <span>Comisión</span>
                <span />
              </div>
              {form.tiers.map((tier, index) => (
                <fieldset className="commission-tier" key={tier.key}>
                  <legend className="commission-tier__legend">Tramo {index + 1}</legend>
                  <Field label="Desde" inputMode="numeric" value={tier.minamount} onInput={sanitizeDecimal} onChange={setTier(tier.key, "minamount")} placeholder="300000" />
                  <Field label="Hasta" inputMode="numeric" value={tier.maxamount} onInput={sanitizeDecimal} onChange={setTier(tier.key, "maxamount")} placeholder="Sin límite" />
                  <Select
                    label="Tipo"
                    value={tier.kind}
                    onChange={setTier(tier.key, "kind")}
                    options={[
                      { value: "fijo", label: "Valor fijo" },
                      { value: "porcentaje", label: "Porcentaje" },
                    ]}
                  />
                  <Field label={tier.kind === "porcentaje" ? "Comisión (%)" : "Comisión ($)"} inputMode="decimal" value={tier.value} onInput={sanitizeDecimal} onChange={setTier(tier.key, "value")} placeholder={tier.kind === "porcentaje" ? "1,5" : "5000"} />
                  <button type="button" className="commission-tier__remove" aria-label={`Quitar el tramo ${index + 1}`} disabled={form.tiers.length === 1} onClick={() => removeTier(tier.key)}>
                    <Icon name="x" />
                  </button>
                </fieldset>
              ))}
              {form.tiers.length < MAX_TIERS && (
                <button type="button" className="commission-tiers__add" onClick={addTier}>
                  <Icon name="plus" /> Agregar tramo
                </button>
              )}
            </div>
            )}

            <p className="commission-rules__preview" aria-live="polite">
              {example || "Se mira solo el valor de esos productos dentro de la venta (con el descuento repartido y sin el recargo de la financiera). «Desde» y «Hasta» incluyen el valor; el último tramo puede quedar sin «Hasta»."}
            </p>
            {problem && (
              <p className="sale-seller__problem" role="alert">
                {problem}
              </p>
            )}
            <div className="sale-surcharge__actions">
              <Button type="submit" icon="check" disabled={busy}>
                {busy ? "Guardando…" : editing ? "Guardar cambios" : "Crear regla"}
              </Button>
              <Button variant="outline" disabled={busy} onClick={close}>
                Cancelar
              </Button>
            </div>
          </form>
        )}
        {!formOpen && problem && (
          <p className="sale-seller__problem" role="alert">
            {problem}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default RulesModal;
