import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Switch from "../../../components/forms/Switch/Switch";
import { FormActions, FormLayout, FormSection } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import getErrorMessage from "../../../utils/getErrorMessage";
import { calculateMargin, formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import { cleanFeatures } from "./productOptions";
import FeaturesEditor from "./FeaturesEditor";
import Stepper from "../../../components/forms/Stepper/Stepper";
import Icon from "../../../components/ui/Icon/Icon";
import BranchAssignmentFields from "./BranchAssignmentFields";
import ExistingProductNotice, { normalizeExisting } from "./ExistingProductNotice";
import useBranchAssignment from "./useBranchAssignment";
import PurchasePicker from "./PurchasePicker";
import { purchaseApi } from "../../purchases/orders/purchaseApi";
import "./productFormModal.css";
import SupplierPicker from "../../purchases/suppliers/SupplierPicker";
import useSupplierChoices from "../../purchases/suppliers/useSupplierChoices";
import SupplierFormModal from "../../purchases/suppliers/SupplierFormModal";
import CategoryFormModal from "../categories/CategoryFormModal";
import usePermissions from "../../auth/usePermissions";
import useToast from "../../../components/feadback/Toast/useToast";
import api from "../../../api/client";
import { unwrap } from "../../../utils/apiResponse";
import { DEFAULT_WARRANTY_MONTHS } from "../productUnits/productUnitOptions";

const MAX_PRICE_LENGTH = 13;
const MAX_DESCRIPTION = 500;

// Mismos patrones del backend (validators/inventory.schemas.js)
const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,49}$/;
const BARCODE_PATTERN = /^[A-Z0-9-]{4,50}$/;

/** Sin espacios y en mayúsculas, como lo guarda el servidor. */
const normalizeCode = (value) => value.replace(/\s+/g, "").toUpperCase();

const toFormValues = (product) => ({
  nameproduct: product?.name ?? "",
  sku: product?.sku ?? "",
  barcode: product?.barcode ?? "",
  idcategory: product?.categoryId != null ? String(product.categoryId) : "",
  idsubcategory: product?.subcategoryId != null ? String(product.subcategoryId) : "",
  idsupplier: product?.supplierId != null ? String(product.supplierId) : "",
  unit: product?.unit ?? "unidad",
  cost_price: product?.costPrice != null ? String(product.costPrice) : "",
  sale_price: product ? String(product.salePrice) : "",
  description: product?.description ?? "",
  hasserial: product?.hasSerial ?? false,
  warrantymonths: String((product?.hasSerial ? product.unitWarrantyMonths : null) ?? product?.warrantyMonths ?? 0),
  showinshop: product?.showInShop ?? false,
  features: (product?.features ?? []).map((feature) => ({ name: feature.name, value: feature.value })),
});

/**
 * SKU vacío: al crear lo genera el servidor; al editar se conserva el actual.
 * Código de barras y descripción vacíos: al editar se envían null para borrarlos.
 * Sin "Ver precio de costo" el costo no se envía (el servidor lo rechazaría): al crear queda en 0 y lo
 * fija la primera compra.
 * Proveedor habitual: solo con «Consultar proveedores» (withSupplier); vacío al editar lo quita.
 */
const buildPayload = (values, isEdit, showCost, withSupplier, initialWarranty) => {
  const sku = normalizeCode(values.sku);
  const barcode = normalizeCode(values.barcode);
  const description = values.description.trim();

  return {
    nameproduct: values.nameproduct.trim(),
    idcategory: Number(values.idcategory),
    // Fase 33: opcional; vacía al editar la quita
    ...((values.idsubcategory || isEdit) && { idsubcategory: values.idsubcategory ? Number(values.idsubcategory) : null }),
    ...(withSupplier && (values.idsupplier || isEdit) && { idsupplier: values.idsupplier ? Number(values.idsupplier) : null }),
    unit: values.unit,
    ...(showCost && { cost_price: Number(values.cost_price) }),
    sale_price: Number(values.sale_price),
    hasserial: values.hasserial,
    // Garantía con el cliente. Sin serial, la del producto. Con serial va en cada unidad: al crear queda como la del
    // producto (2026-12-14: las unidades que entren la traen por defecto); al editar solo se envía si la cambió, y
    // entonces el servidor la aplica a los equipos que siguen en inventario
    ...((!values.hasserial || !isEdit || Number(values.warrantymonths) !== Number(initialWarranty)) && { warrantymonths: Number(values.warrantymonths) || 0 }),
    ...(sku && { sku }),
    ...((barcode || isEdit) && { barcode: barcode || null }),
    ...((description || isEdit) && { description: description || null }),
    // Tienda en línea (Fase 24): la lista completa reemplaza la anterior
    showinshop: values.showinshop,
    features: cleanFeatures(values.features),
  };
};

const optionalCode = (pattern, message) => ({
  validate: (value) => {
    const code = normalizeCode(value);
    return !code || pattern.test(code) || message;
  },
});

/* El backend vuelve a validar: esto es solo para dar respuesta rápida. */
const RULES = {
  nameproduct: {
    validate: (value) => {
      const text = value.trim();
      if (!text) return "Escribe el nombre del producto.";
      if (text.length < 2) return "Debe tener al menos 2 caracteres.";
      return true;
    },
  },
  sku: optionalCode(SKU_PATTERN, "De 2 a 50 caracteres: letras, números, punto, guion o guion bajo."),
  barcode: optionalCode(BARCODE_PATTERN, "De 4 a 50 caracteres: letras, números o guion."),
  idcategory: { validate: (value) => value !== "" || "Elige una categoría." },
  cost_price: {
    validate: (value) => {
      if (!value) return "Escribe el precio de costo.";
      const number = Number(value);
      return (Number.isFinite(number) && number >= 0) || "Escribe un valor válido.";
    },
  },
  sale_price: {
    validate: (value) => {
      if (!value) return "Escribe el precio de venta.";
      const number = Number(value);
      return (Number.isFinite(number) && number > 0) || "El precio de venta debe ser mayor que cero.";
    },
  },
};

/** Fase 89: ¿queda por debajo del costo? Un producto que ya estaba así se deja guardar si no se tocan sus precios. */
const isBelowCost = (values, product) => {
  const cost = Number(values.cost_price) || 0;
  const sale = Number(values.sale_price) || 0;
  const untouched = product && cost === Number(product.costPrice) && sale === Number(product.salePrice);
  return sale > 0 && sale < cost && !untouched;
};
const BELOW_COST = "No puede ser menor que el precio de costo. Revisa los dos valores.";

/** «75 %», «42,9 %» */
const pctText = (value) => `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(value)} %`;

/**
 * Ganancia y margen en vivo (no bloquea el guardado). Fase 87.2 (pedido de Carlos): el % principal es sobre el costo
 * (costo $20.000 y venta $35.000 = 75 %); el % del precio de venta va al lado, más pequeño. Con «% que quieres ganar»
 * calcula el precio de venta (redondeado a la centena); onPrice(precio).
 */
const MarginCard = ({ cost, sale, onPrice }) => {
  const [wanted, setWanted] = useState("");
  const margin = sale ? calculateMargin(cost, sale) : null;
  const costNumber = Number(cost) || 0;
  const suggested = costNumber > 0 && Number(wanted) > 0 ? Math.round((costNumber * (1 + Number(wanted) / 100)) / 100) * 100 : null;
  const losing = margin && margin.profit < 0;
  return (
    <div className="product-form__margin-box">
      {margin ? (
        <p className={`product-form__margin product-form__margin--${losing ? "bad" : "good"}`} role="status">
          <span className="product-form__margin-label">{losing ? "El precio de venta está por debajo del costo" : "Ganas por unidad"}</span>
          <strong className="product-form__margin-value">{formatCurrency(margin.profit)}</strong>
          {margin.markup !== null && <span className="product-form__margin-chip">{pctText(margin.markup)} sobre el costo</span>}
          <small className="product-form__margin-sub">{pctText(margin.percent)} del precio de venta</small>
        </p>
      ) : (
        <p className="product-form__margin">Escribe el costo y el precio de venta para ver cuánto ganas.</p>
      )}
      {costNumber > 0 && (
        <div className="product-form__wanted">
          <Field
            label="% que quieres ganar"
            inputMode="decimal"
            autoComplete="off"
            maxLength={6}
            placeholder="Ej: 75"
            onInput={sanitizeDecimal}
            value={wanted}
            onChange={(event) => setWanted(event.target.value)}
          />
          <Button variant="outline" icon="calculator" disabled={!suggested} onClick={() => onPrice(suggested)}>
            {suggested ? `Vender a ${formatCurrency(suggested)}` : "Calcular precio"}
          </Button>
        </div>
      )}
    </div>
  );
};

/*
 * «Nuevo producto» por pasos (2026-11-13). Al crear desde Productos: Producto → Precios → Tienda →
 * Sucursales (la asignación es opcional: sin sucursales queda «pendiente de asignar»). Al editar, o al
 * crearlo desde una compra (ahí reparte la compra), los tres primeros. Cada paso revisa sus campos antes
 * de seguir; todos quedan montados (solo se ve el actual) para no perder lo escrito ni sus reglas.
 */
const BASE_STEPS = [
  { key: "producto", label: "Producto", description: "Nombre, códigos, categoría y proveedor" },
  { key: "precios", label: "Precios", description: "Costo, venta, serial y garantía" },
  { key: "tienda", label: "Tienda", description: "Lo que ven los clientes en NexStore" },
];
const BRANCHES_STEP = { key: "sucursales", label: "Sucursales", description: "A dónde llega y cuánto (opcional)" };
const STEP_FIELDS = [["nameproduct", "sku", "barcode", "idcategory"], ["cost_price", "sale_price", "warrantymonths"], [], []];
/** En qué paso está un campo con error (para llevar ahí al guardar). */
const stepOfField = (name) => {
  if (name.startsWith("features")) return 2;
  const index = STEP_FIELDS.findIndex((fields) => fields.includes(name));
  return index === -1 ? 0 : index;
};

/** Tarjeta de la columna lateral: el producto se va armando mientras se escribe. */
const ProductPreview = ({ name, sku, category, supplier, salePrice, hasSerial, showInShop, isEdit }) => (
  <div className="product-wizard__preview" aria-hidden="true">
    <span className="product-wizard__preview-icon">
      <Icon name="box" />
    </span>
    <strong className={`product-wizard__preview-name ${name ? "" : "product-wizard__preview-name--empty"}`.trim()}>
      {name || "Nombre del producto"}
    </strong>
    <span className="product-wizard__preview-meta">
      {sku || (isEdit ? "" : "SKU automático")}
      {category ? ` · ${category}` : ""}
    </span>
    <span className="product-wizard__preview-price">{Number(salePrice) > 0 ? formatCurrency(Number(salePrice)) : "$ —"}</span>
    <span className="product-wizard__preview-tags">
      {supplier && <span className="product-wizard__tag">{supplier}</span>}
      {hasSerial && <span className="product-wizard__tag product-wizard__tag--serial">Con serial</span>}
      {showInShop && <span className="product-wizard__tag product-wizard__tag--shop">En NexStore</span>}
    </span>
  </div>
);

/* ---------- Formulario (solo existe mientras el modal está abierto) ---------- */
const ProductForm = ({ product, categories, categoryHint, showCost, branchStep, existing, busy, onCancel, onSubmit }) => {
  const isEdit = Boolean(product);
  const [serverError, setServerError] = useState("");
  // Fase 63: el producto que el servidor dijo que ya existe (mismo SKU o código) al intentar crearlo
  const [duplicate, setDuplicate] = useState(null);
  const [creatingSupplier, setCreatingSupplier] = useState(false);
  // Nueva categoría sin salir del producto (con «Crear categorías»); la lista de la página aún no la trae
  const { can } = usePermissions();
  const toast = useToast();
  const canCreateCategory = can("categories.create");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategories, setNewCategories] = useState([]);
  const [pendingCategory, setPendingCategory] = useState(null); // se elige cuando su opción ya está en la lista
  // Fase 33: nueva subcategoría de la categoría elegida, sin salir del producto
  const [creatingSubcategory, setCreatingSubcategory] = useState(false);
  const [newSubcategories, setNewSubcategories] = useState([]);
  const [pendingSubcategory, setPendingSubcategory] = useState(null);
  const [currentSupplier] = useState(() =>
    product?.supplierId != null ? { id: product.supplierId, companyname: product.supplierName, isactive: product.supplierActive } : null
  );
  const supplierChoices = useSupplierChoices(currentSupplier);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm({ defaultValues: toFormValues(product) });

  const [name, sku, idcategory, idsupplier, cost, sale, hasSerial, showInShop, idsubcategory, barcode, warrantyMonths] = watch([
    "nameproduct",
    "sku",
    "idcategory",
    "idsupplier",
    "cost_price",
    "sale_price",
    "hasserial",
    "showinshop",
    "idsubcategory",
    "barcode",
    "warrantymonths",
  ]);

  // Si cambia el SKU o el código, la tarjeta del 409 ya no aplica (la de mientras escribe sigue)
  useEffect(() => setDuplicate(null), [sku, barcode]);

  /** 409 «ya está creado»: vuelve al primer paso con la tarjeta del producto que ya existe. */
  const failed = (error, fallback) => {
    const found = error?.response?.status === 409 && error.response.data?.existing;
    if (found && existing) {
      setDuplicate(normalizeExisting(found));
      goTo(0);
    }
    setServerError(getErrorMessage(error, fallback));
  };

  // La categoría recién creada se elige cuando su opción ya existe en la lista
  useEffect(() => {
    if (!pendingCategory) return;
    setValue("idcategory", pendingCategory, { shouldDirty: true, shouldValidate: true });
    setValue("idsubcategory", "", { shouldDirty: true });
    setPendingCategory(null);
  }, [pendingCategory, setValue]);
  useEffect(() => {
    if (!pendingSubcategory) return;
    setValue("idsubcategory", pendingSubcategory, { shouldDirty: true });
    setPendingSubcategory(null);
  }, [pendingSubcategory, setValue]);

  const allCategories = [...categories, ...newCategories.filter((created) => !categories.some((category) => category.id === created.id))];
  const categoryOptions = allCategories
    .map((category) => ({ value: String(category.id), label: category.nameCategory }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));
  const selectedCategory = allCategories.find((category) => String(category.id) === idcategory) ?? null;
  const categoryName = selectedCategory?.nameCategory ?? "";
  // Fase 33: las subcategorías activas de la categoría elegida (y la que ya tenía el producto, aunque esté inactiva)
  const subcategoryOptions = [...(selectedCategory?.subcategories ?? []), ...newSubcategories.filter((sub) => String(sub.idcategory) === idcategory)]
    .filter((sub, index, list) => list.findIndex((other) => other.id === sub.id) === index)
    .filter((sub) => sub.isActive !== false || (isEdit && sub.id === product.subcategoryId))
    .map((sub) => ({ value: String(sub.id), label: sub.isActive === false ? `${sub.nameSubcategory} (inactiva)` : sub.nameSubcategory }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));
  const subcategoryName = subcategoryOptions.find((option) => option.value === idsubcategory)?.label.replace(" (inactiva)", "") ?? "";
  const supplierName = supplierChoices.options.find((option) => option.value === idsupplier)?.label ?? "";

  // Con existencias no se cambia el manejo de seriales (el servidor también lo impide)
  const serialLocked = isEdit && product.quantity > 0;
  // La garantía con que abrió el formulario: con serial solo se envía si la cambia
  const initialWarranty = toFormValues(product).warrantymonths;

  // Sucursales (último paso al crear desde Productos)
  const withBranches = Boolean(branchStep) && !isEdit;
  const steps = withBranches ? [...BASE_STEPS, BRANCHES_STEP] : BASE_STEPS;
  const assignment = useBranchAssignment({
    hasSerial,
    branches: withBranches ? branchStep.branches : [],
    suppliers: withBranches ? branchStep.suppliers : [],
    defaultSupplierId: idsupplier || null,
    // 2026-12-14: las unidades que entran al crear traen la garantía escrita en el producto
    defaultWarranty: warrantyMonths,
  });
  const canAssignHere = withBranches && (hasSerial ? branchStep.canUnits : branchStep.canStock);

  // Fase 32.3: «¿A qué compra va?» (con «Editar compras» y «Ver precio de costo»: la compra lleva el costo)
  const canPurchase = withBranches && Boolean(branchStep.canPurchase);
  const [openPurchases, setOpenPurchases] = useState(() => ({ status: canPurchase ? "loading" : "ready", items: [] }));
  const [purchaseId, setPurchaseId] = useState(null);
  useEffect(() => {
    if (!canPurchase) return undefined;
    let active = true;
    purchaseApi
      .open()
      .then((items) => active && setOpenPurchases({ status: "ready", items }))
      .catch(() => active && setOpenPurchases({ status: "error", items: [] }));
    return () => {
      active = false;
    };
  }, [canPurchase]);
  const chosenPurchase = openPurchases.items.find((purchase) => purchase.id === purchaseId) ?? null;
  // A una compra se mandan las cantidades aunque no tenga permiso de cargar existencias (entran al confirmarla)
  const showAssignment = canAssignHere || Boolean(chosenPurchase);

  // Pasos: al crear se avanza en orden; al editar se salta a cualquiera y se guarda desde cualquiera
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(isEdit ? steps.length - 1 : 0);
  const [direction, setDirection] = useState("forward");
  const wizardRef = useRef(null);
  const lastStep = step === steps.length - 1;
  const goTo = (index) => {
    setDirection(index < step ? "back" : "forward");
    setStep(index);
    setReached((current) => Math.max(current, index));
    // Arriba del paso nuevo (dentro de la ventana)
    wizardRef.current?.closest(".modal__body")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goNext = async () => {
    const fields = (STEP_FIELDS[step] ?? []).filter((field) => showCost || field !== "cost_price");
    if (await trigger(fields)) goTo(step + 1);
  };

  const save = handleSubmit(
    async (values) => {
      setServerError("");
      // Fase 32.3: a una compra (con su proveedor, su costo y las cantidades por sucursal)
      if (chosenPurchase) {
        assignment.setSubmitted(true);
        const idsupplierOfPurchase = hasSerial ? assignment.supplierValue : values.idsupplier;
        const problem = !idsupplierOfPurchase
          ? "Para mandarlo a la compra elige su proveedor (paso Producto)."
          : !(Number(values.cost_price) > 0)
            ? "Para mandarlo a la compra escribe su precio de costo."
            : assignment.rows.length === 0
              ? "Elige al menos una sucursal con su cantidad para la compra."
              : assignment.hasErrors
                ? "Corrige los datos marcados de las sucursales."
                : "";
        if (problem) {
          setServerError(problem);
          goTo(!idsupplierOfPurchase && !hasSerial ? 0 : !(Number(values.cost_price) > 0) ? stepOfField("cost_price") : steps.length - 1);
          return;
        }
        const stock = assignment.toPayload();
        const item = {
          idsupplier: Number(idsupplierOfPurchase),
          unitcost: Number(values.cost_price),
          ...(hasSerial && { serialtype: stock.serialtype, warrantymonths: stock.warrantymonths }),
          branches: stock.branches.map((branch) => ({ idbranch: branch.idbranch, quantity: branch.quantity, ...(branch.units && { units: branch.units }) })),
        };
        try {
          await onSubmit(buildPayload(values, isEdit, showCost, supplierChoices.canRead, initialWarranty), null, { id: chosenPurchase.id, title: chosenPurchase.title, item });
        } catch (error) {
          failed(error, "No se pudo crear el producto. Inténtalo de nuevo.");
        }
        return;
      }
      // La asignación solo se envía si eligió sucursales (y tiene permiso)
      const assigning = canAssignHere && assignment.rows.length > 0;
      if (assigning) {
        assignment.setSubmitted(true);
        if (assignment.hasErrors) {
          setServerError("Corrige los datos marcados de las sucursales (o quítalas para asignar después).");
          goTo(steps.length - 1);
          return;
        }
      }
      try {
        await onSubmit(buildPayload(values, isEdit, showCost, supplierChoices.canRead, initialWarranty), assigning ? assignment.toPayload() : null);
      } catch (error) {
        failed(error, isEdit ? "No se pudo guardar el producto. Inténtalo de nuevo." : "No se pudo crear el producto. Inténtalo de nuevo.");
      }
    },
    // Si falta algo, lleva al paso donde está el primer error
    (invalid) => {
      const first = Object.keys(invalid)[0];
      if (first) goTo(stepOfField(first));
    }
  );
  // Enter en un campo: al crear, avanza de paso; en el último (o al editar), guarda
  const submit = (event) => {
    if (!isEdit && !lastStep) {
      event.preventDefault();
      goNext();
      return;
    }
    save(event);
  };

  const total = assignment.total;
  const createLabel = chosenPurchase
    ? `Crear y agregar a ${chosenPurchase.title}`
    : withBranches && assignment.rows.length > 0
      ? `Crear y asignar ${total} ${total === 1 ? "unidad" : "unidades"}`
      : "Crear producto";

  return (
    <>
      <FormLayout onSubmit={submit} error={serverError}>
        <div className="product-wizard" ref={wizardRef} data-direction={direction}>
          <aside className="product-wizard__rail">
            <Stepper steps={steps} current={step} reached={reached} allSelectable={isEdit} vertical onSelect={goTo} />
            <ProductPreview
              name={name.trim()}
              sku={sku.trim().toUpperCase()}
              category={subcategoryName ? `${categoryName} · ${subcategoryName}` : categoryName}
              supplier={supplierName.replace(" (inactivo)", "")}
              salePrice={sale}
              hasSerial={hasSerial}
              showInShop={showInShop}
              isEdit={isEdit}
            />
          </aside>

          <div className="product-wizard__main">
            {/* Paso 1: Producto */}
            <div className="step-panel" hidden={step !== 0}>
              <FormSection icon="box" title="Datos del producto" description="Cómo se llama y cómo se encuentra en el sistema.">
                <Field
                  label="Nombre del producto"
                  required
                  autoComplete="off"
                  maxLength={100}
                  placeholder="Ej: Samsung Galaxy A55 128 GB"
                  data-autofocus
                  error={errors.nameproduct?.message}
                  {...register("nameproduct", RULES.nameproduct)}
                />
                <div className="form-layout__row">
                  <Field
                    label="SKU (código interno)"
                    autoComplete="off"
                    maxLength={50}
                    placeholder={isEdit ? undefined : "Automático"}
                    hint={isEdit ? "Vacío conserva el actual." : "Vacío: se genera solo (PRD-000123)."}
                    error={errors.sku?.message}
                    {...register("sku", RULES.sku)}
                  />
                  <Field
                    label="Código de barras"
                    autoComplete="off"
                    maxLength={50}
                    placeholder="Escanéalo o escríbelo"
                    error={errors.barcode?.message}
                    {...register("barcode", RULES.barcode)}
                  />
                </div>
                {/* Fase 63: si ya está creado (aunque sea en otra tienda), no se crea otro: se carga en la suya */}
                {!isEdit && existing && (
                  <ExistingProductNotice
                    name={name}
                    sku={sku}
                    barcode={barcode}
                    idbranch={existing.idbranch}
                    branchName={existing.branchName}
                    duplicate={duplicate}
                    actionFor={existing.actionFor}
                  />
                )}
                <Field label="Descripción" multiline maxLength={MAX_DESCRIPTION} placeholder="Opcional: características, referencia, color…" {...register("description")} />
              </FormSection>

              <FormSection icon="bag" title="Clasificación y proveedor" description="Dónde se agrupa y a quién se le compra.">
                <div className="purchase-form__supplier">
                  <Select
                    label="Categoría"
                    required
                    placeholder="Selecciona una categoría"
                    options={categoryOptions}
                    hint={categoryHint}
                    error={errors.idcategory?.message}
                    {...register("idcategory", {
                      ...RULES.idcategory,
                      // La subcategoría era de la otra categoría (Fase 33)
                      onChange: () => setValue("idsubcategory", "", { shouldDirty: true }),
                    })}
                  />
                  {canCreateCategory && (
                    <Button variant="outline" icon="plus" className="purchase-form__inline" onClick={() => setCreatingCategory(true)}>
                      Nueva categoría
                    </Button>
                  )}
                </div>
                {selectedCategory && (subcategoryOptions.length > 0 || canCreateCategory) && (
                  <div className="purchase-form__supplier">
                    <Select
                      label="Subcategoría (opcional)"
                      placeholder={subcategoryOptions.length ? "Sin subcategoría" : "Esta categoría aún no tiene subcategorías"}
                      options={subcategoryOptions}
                      hint={`Por ejemplo, la marca o el tipo dentro de ${categoryName}.`}
                      {...register("idsubcategory")}
                    />
                    {canCreateCategory && selectedCategory.isActive !== false && (
                      <Button variant="outline" icon="plus" className="purchase-form__inline" onClick={() => setCreatingSubcategory(true)}>
                        Nueva subcategoría
                      </Button>
                    )}
                  </div>
                )}
                <Controller
                  name="idsupplier"
                  control={control}
                  render={({ field }) => (
                    <SupplierPicker choices={supplierChoices} value={field.value} current={currentSupplier} onChange={field.onChange} onNew={() => setCreatingSupplier(true)} />
                  )}
                />
              </FormSection>
            </div>

            {/* Paso 2: Precios */}
            <div className="step-panel" hidden={step !== 1}>
              <FormSection
                icon="wallet"
                title="Precios"
                description={showCost ? "El costo se actualiza solo con cada compra (costo promedio)." : "El costo lo fija la primera compra de este producto."}
              >
                <div className="form-layout__row">
                  {showCost && (
                    <Field
                      label="Precio de costo"
                      required
                      prefix="$"
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={MAX_PRICE_LENGTH}
                      placeholder="0"
                      onInput={sanitizeDecimal}
                      error={errors.cost_price?.message}
                      {...register("cost_price", { ...RULES.cost_price, deps: ["sale_price"] })}
                    />
                  )}
                  <Field
                    label="Precio de venta"
                    required
                    prefix="$"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={MAX_PRICE_LENGTH}
                    placeholder="0"
                    onInput={sanitizeDecimal}
                    error={errors.sale_price?.message}
                    {...register("sale_price", {
                      validate: (value, values) => {
                        const basic = RULES.sale_price.validate(value);
                        return basic !== true ? basic : !(showCost && isBelowCost(values, product)) || BELOW_COST;
                      },
                    })}
                  />
                </div>
                {/* Fase 87.2: lo ve quien ve el costo (antes también pedía «Ver ganancias») */}
                {showCost && <MarginCard cost={cost} sale={sale} onPrice={(price) => setValue("sale_price", String(price), { shouldDirty: true, shouldValidate: true })} />}
              </FormSection>

              <FormSection icon="shield" title="Serial y garantía" description="Cómo se identifica cada unidad y qué garantía tiene el cliente.">
                <Controller
                  name="hasserial"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      label="Maneja serial"
                      description={serialLocked ? "No se puede cambiar mientras el producto tenga existencias." : "Cada unidad se identifica con su IMEI o serial (equipos, celulares…)."}
                      checked={field.value}
                      disabled={serialLocked}
                      onChange={(checked) => {
                        field.onChange(checked);
                        // 2026-12-14: un equipo nuevo arranca con la garantía de siempre de las unidades (12 meses)
                        if (!isEdit && checked && String(warrantyMonths).trim() === "0") setValue("warrantymonths", String(DEFAULT_WARRANTY_MONTHS), { shouldDirty: true });
                      }}
                    />
                  )}
                />
                {/* 2026-12-14: siempre visible (antes, al crear un producto con serial no salía) */}
                <Field
                  label="Meses de garantía"
                  inputMode="numeric"
                  maxLength={3}
                  hint={
                    hasSerial
                      ? isEdit
                        ? "Cambia la garantía de los equipos que siguen en inventario; los ya vendidos conservan la suya (0 = sin garantía)."
                        : "Los equipos que entren la traen; en cada compra se puede cambiar (0 = sin garantía)."
                      : "Desde el día de la venta (0 = sin garantía). Sale en el formato de garantía."
                  }
                  error={errors.warrantymonths?.message}
                  {...register("warrantymonths", {
                    validate: (value) => (/^\d{1,3}$/.test(String(value).trim()) && Number(value) <= 120) || "Escribe de 0 a 120 meses.",
                  })}
                />
              </FormSection>
            </div>

            {/* Paso 3: Tienda */}
            <div className="step-panel" hidden={step !== 2}>
              <FormSection icon="store" title="Tienda en línea" description="Lo que ven los clientes en NexStore.">
                <Controller
                  name="showinshop"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      label="Mostrar en la tienda"
                      description="Sale en NexStore con su precio y características. Si no hay existencias, sale como «Agotado»."
                      checked={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
                <FeaturesEditor control={control} register={register} errors={errors} />
              </FormSection>
            </div>

            {/* Paso 4: Sucursales (solo al crear desde Productos) */}
            {withBranches && (
              <div className="step-panel" hidden={step !== 3}>
                <FormSection
                  icon="home"
                  title={chosenPurchase ? "Cantidades de la compra" : "Asignar a sucursales"}
                  description={
                    chosenPurchase
                      ? `Van a ${chosenPurchase.title}: llegan a cada sucursal al confirmar la compra.`
                      : "Opcional: si no eliges ninguna, el producto queda «pendiente de asignar» y lo haces después."
                  }
                >
                  {canPurchase && <PurchasePicker state={openPurchases} value={purchaseId} onChange={setPurchaseId} />}
                  {showAssignment ? (
                    <BranchAssignmentFields assignment={assignment} suppliersHint={branchStep.suppliersHint} />
                  ) : (
                    <p className="product-wizard__note">
                      {branchStep.branches.length === 0
                        ? "No tienes sucursales asignadas: el producto queda pendiente de asignar."
                        : hasSerial
                          ? "Para registrar unidades con serial necesitas el permiso «Registrar unidades»: el producto queda pendiente de asignar."
                          : "Para cargar existencias necesitas el permiso «Registrar existencias»: el producto queda pendiente de asignar."}
                    </p>
                  )}
                </FormSection>
              </div>
            )}
          </div>
        </div>

        <FormActions>
          {step === 0 ? (
            <Button variant="outline" onClick={onCancel} disabled={busy}>
              Cancelar
            </Button>
          ) : (
            <Button variant="outline" icon="chevron" className="product-form__back" onClick={() => goTo(step - 1)} disabled={busy}>
              Atrás
            </Button>
          )}
          {!lastStep && (
            <Button variant={isEdit ? "outline" : "primary"} icon="chevron" onClick={goNext} disabled={busy} className="product-form__next">
              Siguiente
            </Button>
          )}
          {(isEdit || lastStep) && (
            <Button type="submit" icon={isEdit ? "check" : "plus"} disabled={busy}>
              {busy ? "Guardando…" : isEdit ? "Guardar cambios" : createLabel}
            </Button>
          )}
        </FormActions>
      </FormLayout>

      {/* Por fuera del formulario del producto: un formulario dentro de otro guardaría el producto */}
      <CategoryFormModal
        open={creatingCategory}
        onClose={() => setCreatingCategory(false)}
        onSubmit={async (payload) => {
          const created = unwrap(await api.post("/categories", payload));
          setNewCategories((current) => [...current, { id: created.id, nameCategory: created.nameCategory }]);
          setPendingCategory(String(created.id));
          toast.success(`Categoría ${created.nameCategory} creada.`);
          setCreatingCategory(false);
        }}
      />
      <CategoryFormModal
        open={creatingSubcategory}
        parent={selectedCategory}
        onClose={() => setCreatingSubcategory(false)}
        onSubmit={async (payload) => {
          const created = unwrap(await api.post(`/categories/${selectedCategory.id}/subcategories`, payload));
          setNewSubcategories((current) => [
            ...current,
            { id: created.id, idcategory: created.idcategory, nameSubcategory: created.nameSubcategory, isActive: true },
          ]);
          setPendingSubcategory(String(created.id));
          toast.success(`Subcategoría ${created.nameSubcategory} creada.`);
          setCreatingSubcategory(false);
        }}
      />
      <SupplierFormModal
        open={creatingSupplier}
        onClose={() => setCreatingSupplier(false)}
        onSubmit={async (payload) => {
          const id = await supplierChoices.create(payload);
          setValue("idsupplier", id, { shouldDirty: true });
          setCreatingSupplier(false);
        }}
      />
    </>
  );
};

/**
 * product = null → crear · product = {…} → editar.
 * categoryHint: aviso bajo la categoría (cargando, error o sin categorías).
 * showCost: permiso "Ver precio de costo"; sin él no se muestra ni se envía el precio de costo.
 * branchStep (opcional, al crear desde Productos): { branches, suppliers, suppliersHint, canStock, canUnits }
 *   para asignar a sucursales en el último paso.
 * existing (Fase 63, solo al crear): { idbranch, branchName, actionFor(product) } para la tarjeta «ya está creado».
 * onSubmit(payload, assignment) debe ser async y lanzar el error si algo falla; assignment es la carga
 * inicial (POST /products/:id/initial-stock) o null si no eligió sucursales.
 */
const ProductFormModal = ({ open, product = null, categories, categoryHint, showCost, branchStep = null, existing = null, onClose, onSubmit }) => {
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (payload, assignment, purchase) => {
    setBusy(true);
    try {
      await onSubmit(payload, assignment, purchase);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      size="xl"
      icon="box"
      title={product ? "Editar producto" : "Nuevo producto"}
      subtitle={product ? `${product.name} · ${product.sku}` : "Completa los pasos. Los campos con * son obligatorios."}
      onClose={onClose}
      busy={busy}
    >
      <ProductForm
        product={product}
        categories={categories}
        categoryHint={categoryHint}
        showCost={showCost}
        branchStep={branchStep}
        existing={existing}
        busy={busy}
        onCancel={onClose}
        onSubmit={handleSubmit}
      />
    </Modal>
  );
};

export default ProductFormModal;
