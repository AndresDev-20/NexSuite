import { useRef, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Switch from "../../../components/forms/Switch/Switch";
import Icon from "../../../components/ui/Icon/Icon";
import Stepper from "../../../components/forms/Stepper/Stepper";
import { FormActions, FormLayout, FormSection } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency, toNumber } from "../../../utils/money";
import { sanitizeDecimal, stripNonDigits } from "../../../utils/validators";
import { todayInColombia } from "../../../utils/dates";
import useActiveBranch from "../../branches/useActiveBranch";
import { MODALITY_LABELS } from "../claroApi";
import ClaroLoader from "../ClaroLoader";
import EarningsPreview from "./EarningsPreview";
import usePermissions from "../../auth/usePermissions";
import useClaroAssignment from "./useClaroAssignment";
import { CODES_HELP, MAX_UNITS_PER_BRANCH } from "./claroUnits";
import "../../inventory/products/productFormModal.css";
import "../../inventory/products/assignBranchesModal.css";
import "./claroWizard.css";
import ClaroMark from "../ClaroMark";

const MAX_SHOWN_ERRORS = 4;
const MODALITY_OPTIONS = Object.entries(MODALITY_LABELS).map(([value, label]) => ({ value, label }));
const KINDS = [
  { value: "equipo", label: "Equipo", hint: "Celular con su IMEI", icon: "phone" },
  { value: "sim", label: "SIM card", hint: "Solo la SIM, con su ICCID", icon: "ticket" },
  { value: "kit", label: "Kit", hint: "Equipo + SIM (IMEI e ICCID)", icon: "box" },
];
const KIND_NAMES = { equipo: "Equipo", sim: "SIM card", kit: "Kit" };

/*
 * «Nuevo producto Claro» por pasos, igual al «Nuevo producto» del inventario normal: Producto → Precios →
 * Sucursales (a dónde llega, cuántas y el IMEI / ICCID de cada una; opcional). Al editar, los dos primeros.
 */
const BASE_STEPS = [
  { key: "producto", label: "Producto", description: "Tipo, marca, referencia y nombre" },
  { key: "precios", label: "Precios", description: "Venta, costo y lo que paga Claro" },
];
const BRANCHES_STEP = { key: "sucursales", label: "Sucursales", description: "A dónde llega, cuántas y sus IMEI (opcional)" };

const toForm = (product) => ({
  kind: product?.kind ?? "equipo",
  brand: product?.brand ?? "",
  reference: product?.reference ?? "",
  name: product?.name ?? "",
  saleprice: product ? String(toNumber(product.saleprice)) : "",
  vatrate: product ? String(toNumber(product.vatrate)) : "19",
  cost: product?.cost !== undefined && product?.cost !== null ? String(toNumber(product.cost)) : "",
  modality: product?.modality ?? "consignacion",
  notes: product?.notes ?? "",
  isactive: product?.isactive ?? true,
});

/** Errores del paso (el servidor vuelve a revisar todo). */
const stepErrors = (step, form, canSeeCosts) => {
  if (step === 0) {
    return {
      ...(!form.brand.trim() && { brand: "Escribe la marca." }),
      ...(!form.reference.trim() && { reference: "Escribe la referencia exacta." }),
      ...(form.name.trim().length < 2 && { name: "Escribe el nombre (2 letras o más)." }),
    };
  }
  if (step === 1) {
    const vat = Number(form.vatrate);
    return {
      ...(!(Number(form.saleprice) > 0) && { saleprice: "Escribe el precio de venta." }),
      ...((form.vatrate === "" || !(vat >= 0 && vat <= 100)) && { vatrate: "Entre 0 y 100." }),
      ...(canSeeCosts && form.cost !== "" && !(Number(form.cost) >= 0) && { cost: "Escribe un costo válido." }),
    };
  }
  return {};
};

/** Tarjeta de la columna: el producto Claro se va armando mientras se escribe. */
const ClaroPreview = ({ form, total }) => {
  const kind = KINDS.find((item) => item.value === form.kind);
  return (
    <div className="product-wizard__preview claro-wizard__preview" aria-hidden="true">
      <ClaroMark size="md" />
      <span className="product-wizard__preview-icon claro-wizard__preview-icon">
        <Icon name={kind.icon} />
      </span>
      <strong className={`product-wizard__preview-name ${form.name.trim() ? "" : "product-wizard__preview-name--empty"}`.trim()}>{form.name.trim() || "Nombre del producto"}</strong>
      <span className="product-wizard__preview-meta">{[form.brand.trim(), form.reference.trim()].filter(Boolean).join(" · ") || "Marca · referencia"}</span>
      <span className="product-wizard__preview-price">{Number(form.saleprice) > 0 ? formatCurrency(Number(form.saleprice)) : "$ —"}</span>
      <span className="product-wizard__preview-tags">
        <span className="product-wizard__tag claro-wizard__tag">{KIND_NAMES[form.kind]}</span>
        <span className="product-wizard__tag">{MODALITY_LABELS[form.modality]}</span>
        {total > 0 && (
          <span className="product-wizard__tag product-wizard__tag--shop" key={total}>
            {total} {total === 1 ? "unidad" : "unidades"}
          </span>
        )}
      </span>
    </div>
  );
};

/** Paso Sucursales: el ingreso (fecha, remisión, distribuidor) y cada sucursal con su cantidad y sus códigos. */
const BranchesStep = ({ assignment }) => {
  const { kind, what, branches, rows, total, ingress, ingressError, submitted, toggle, change, changeIngress, countError } = assignment;
  const show = (message) => (submitted ? message || undefined : undefined);
  const help = CODES_HELP[kind];
  return (
    <>
      <fieldset className="assign-branches__ingress">
        <legend className="assign-branches__legend">Llegada (para todas las sucursales)</legend>
        <div className="form-layout__row">
          <Field label="Fecha de llegada" required type="date" max={todayInColombia()} value={ingress.receiptdate} onChange={changeIngress("receiptdate")} error={show(ingressError)} />
          <Field label="Remisión del distribuidor" autoComplete="off" placeholder="Número del documento que llegó" value={ingress.document} onChange={changeIngress("document")} />
        </div>
        <Field label="Distribuidor" autoComplete="off" placeholder="Recarga Móvil S.A.S. (si se deja vacío)" value={ingress.distributor} onChange={changeIngress("distributor")} />
      </fieldset>

      <fieldset className="assign-branches__branches">
        <legend className="assign-branches__legend">
          Sucursales
          {total > 0 && (
            <span className="assign-branches__total">
              {total} {total === 1 ? "unidad" : "unidades"} en {rows.length} {rows.length === 1 ? "sucursal" : "sucursales"}
            </span>
          )}
        </legend>
        {branches.length === 0 && <p className="assign-branches__empty">No tienes sucursales asignadas.</p>}
        {branches.length > 0 && rows.length === 0 && <p className="assign-branches__empty">Toca «Asignar» en cada sucursal que recibe unidades: puedes elegir varias.</p>}

        {branches.map((branch) => {
          const row = rows.find((item) => item.branch.id === branch.id);
          const shown = row ? row.codeErrors.slice(0, MAX_SHOWN_ERRORS) : [];
          const hidden = row ? row.codeErrors.length - shown.length : 0;
          const complete = row && !row.quantityError && row.units.length === row.quantity && row.codeErrors.length === 0;
          return (
            <div className={`assign-branches__branch ${row ? "assign-branches__branch--on" : ""}`.trim()} key={branch.id}>
              <div className="assign-branches__head">
                <span className="assign-branches__name">{branch.name}</span>
                <Button
                  variant={row ? "outline" : "primary"}
                  icon={row ? "x" : "plus"}
                  aria-pressed={Boolean(row)}
                  aria-label={row ? `Quitar ${branch.name}` : `Asignar a ${branch.name}`}
                  onClick={() => toggle(branch)}
                >
                  {row ? "Quitar" : "Asignar"}
                </Button>
              </div>
              {row && (
                <div className="assign-branches__inputs">
                  <div className="assign-branches__numbers">
                    <Field
                      label="Cantidad"
                      required
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={3}
                      onInput={stripNonDigits}
                      hint={`Máximo ${MAX_UNITS_PER_BRANCH}.`}
                      value={row.values.quantity}
                      onChange={(event) => change(branch.id, "quantity", event.target.value)}
                      error={show(row.quantityError)}
                    />
                  </div>
                  <div className="assign-branches__codes">
                    <Field
                      className="assign-branches__codes-field"
                      label={help.label}
                      required
                      multiline
                      rows={Math.min(Math.max(row.units.length + 1, 3), 8)}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={help.placeholder}
                      value={row.values.codes}
                      onChange={(event) => change(branch.id, "codes", event.target.value)}
                      error={show(countError(row))}
                    />
                    <p className={`assign-branches__counter ${complete ? "assign-branches__counter--ok" : ""}`.trim()} aria-live="polite">
                      {row.quantityError ? `${row.units.length} ${what}` : `${row.units.length} de ${row.quantity} ${what}`}
                    </p>
                    {shown.length > 0 && (
                      <ul className="assign-branches__errors" role="alert">
                        {shown.map((error) => (
                          <li key={error}>{error}</li>
                        ))}
                        {hidden > 0 && <li>Y {hidden} más.</li>}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </fieldset>
    </>
  );
};

const WizardForm = ({ product, canSeeCosts, canStock, brands, onCancel, onSubmit }) => {
  const isEdit = Boolean(product?.id);
  const { branches: myBranches } = useActiveBranch();
  // Lo que paga Claro: solo quien ve la ganancia o configura las comisiones
  const { can } = usePermissions();
  const canSeeEarnings = can(["claro.reports", "claro.products-manage"]);
  const [form, setForm] = useState(() => toForm(product));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const withBranches = !isEdit && canStock;
  const steps = withBranches ? [...BASE_STEPS, BRANCHES_STEP] : BASE_STEPS;
  const assignment = useClaroAssignment({ kind: form.kind, branches: withBranches ? myBranches : [] });

  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(isEdit ? steps.length - 1 : 0);
  const [direction, setDirection] = useState("forward");
  const wizardRef = useRef(null);
  const lastStep = step === steps.length - 1;

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const goTo = (index) => {
    setDirection(index < step ? "back" : "forward");
    setStep(index);
    setReached((current) => Math.max(current, index));
    wizardRef.current?.closest(".modal__body")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const check = (index) => {
    const found = stepErrors(index, form, canSeeCosts);
    setErrors(found);
    return Object.keys(found).length === 0;
  };
  const goNext = () => check(step) && goTo(step + 1);
  const chooseKind = (kind) => {
    if (kind === form.kind) return;
    setForm((current) => ({ ...current, kind }));
    assignment.clearCodes(); // otro tipo pide otros códigos
  };

  const save = async () => {
    setServerError("");
    for (const index of [0, 1]) {
      if (!check(index)) return goTo(index);
    }
    const assigning = withBranches && assignment.rows.length > 0;
    if (assigning) {
      assignment.setSubmitted(true);
      if (assignment.hasErrors) {
        setServerError("Corrige los datos marcados de las sucursales (o quítalas para asignar después).");
        return goTo(steps.length - 1);
      }
    }
    const body = {
      kind: form.kind,
      brand: form.brand.trim(),
      reference: form.reference.trim(),
      name: form.name.trim(),
      saleprice: form.saleprice,
      vatrate: form.vatrate,
      modality: form.modality,
      notes: form.notes,
      isactive: form.isactive,
      ...(canSeeCosts && form.cost !== "" && { cost: form.cost }),
      ...(assigning && { stock: assignment.toPayload() }),
    };
    setBusy(true);
    try {
      await onSubmit(body);
    } catch (error) {
      setServerError(getErrorMessage(error, isEdit ? "No se pudo guardar el producto." : "No se pudo crear el producto."));
      setBusy(false);
    }
    return undefined;
  };

  const submit = (event) => {
    event.preventDefault();
    if (!isEdit && !lastStep) goNext();
    else save();
  };

  const total = assignment.total;
  const createLabel = withBranches && assignment.rows.length > 0 ? `Crear y asignar ${total} ${total === 1 ? "unidad" : "unidades"}` : "Crear producto";
  const margin = canSeeCosts && form.cost !== "" && Number(form.saleprice) > 0 ? Number(form.saleprice) / (1 + Number(form.vatrate || 0) / 100) - Number(form.cost) : null;

  return (
    <div className="claro-wizard">
      {busy && <ClaroLoader overlay text={total > 0 && !isEdit ? `Registrando ${total} ${total === 1 ? "unidad" : "unidades"}…` : "Guardando el producto…"} />}
      <FormLayout onSubmit={submit} error={serverError}>
        <div className="product-wizard" ref={wizardRef} data-direction={direction}>
          <aside className="product-wizard__rail">
            <Stepper steps={steps} current={step} reached={reached} allSelectable={isEdit} vertical onSelect={goTo} />
            <ClaroPreview form={form} total={total} />
          </aside>

          <div className="product-wizard__main">
            {/* Paso 1: Producto */}
            <div className="step-panel" hidden={step !== 0}>
              <FormSection icon="phone" title="¿Qué es?" description="Decide si cada unidad lleva IMEI, ICCID o los dos.">
                <div className="claro-kinds" role="radiogroup" aria-label="Tipo de producto Claro">
                  {KINDS.map((kind) => {
                    const locked = isEdit && product.available > 0 && kind.value !== form.kind;
                    return (
                      <button
                        type="button"
                        key={kind.value}
                        role="radio"
                        aria-checked={form.kind === kind.value}
                        disabled={locked}
                        className={`claro-kind ${form.kind === kind.value ? "claro-kind--on" : ""}`.trim()}
                        onClick={() => chooseKind(kind.value)}
                      >
                        <span className="claro-kind__icon">
                          <Icon name={kind.icon} />
                        </span>
                        <strong>{kind.label}</strong>
                        <small>{kind.hint}</small>
                      </button>
                    );
                  })}
                </div>
              </FormSection>
              <FormSection icon="box" title="Datos del producto" description="La referencia debe ir igual que en la tabla de incentivos de la marca.">
                <div className="form-layout__row">
                  <Field label="Marca" required list="claro-brands" autoComplete="off" placeholder="HONOR, Xiaomi, Claro…" data-autofocus value={form.brand} onChange={set("brand")} error={errors.brand} />
                  <Field label="Referencia exacta" required autoComplete="off" placeholder="Ej: HONOR X7e 256Gb" value={form.reference} onChange={set("reference")} error={errors.reference} />
                </div>
                <Field label="Nombre para mostrar" required autoComplete="off" maxLength={200} placeholder="Ej: HONOR X7e 256 GB Negro" value={form.name} onChange={set("name")} error={errors.name} />
                <Field label="Notas" multiline maxLength={500} placeholder="Opcional: color, condiciones del distribuidor…" value={form.notes} onChange={set("notes")} />
                {isEdit && (
                  <Switch
                    label="Activo"
                    description="Los inactivos no se pueden recibir ni vender."
                    checked={form.isactive}
                    onChange={(checked) => setForm((current) => ({ ...current, isactive: checked }))}
                  />
                )}
                <datalist id="claro-brands">
                  {brands.map((brand) => (
                    <option key={brand} value={brand} />
                  ))}
                </datalist>
              </FormSection>
            </div>

            {/* Paso 2: Precios */}
            <div className="step-panel" hidden={step !== 1}>
              <FormSection icon="wallet" title="Precios" description="El precio de venta lleva IVA; el costo es lo que se le paga al distribuidor por unidad.">
                <div className="form-layout__row">
                  <Field label="Precio de venta (con IVA)" required prefix="$" inputMode="decimal" autoComplete="off" maxLength={13} onInput={sanitizeDecimal} value={form.saleprice} onChange={set("saleprice")} error={errors.saleprice} />
                  <Field label="IVA (%)" required inputMode="decimal" maxLength={5} hint="0 para equipos sin IVA." value={form.vatrate} onChange={set("vatrate")} error={errors.vatrate} />
                </div>
                <div className="form-layout__row">
                  {canSeeCosts && <Field label="Costo" prefix="$" inputMode="decimal" autoComplete="off" maxLength={13} onInput={sanitizeDecimal} value={form.cost} onChange={set("cost")} error={errors.cost} />}
                  <Select label="Modalidad" options={MODALITY_OPTIONS} value={form.modality} onChange={set("modality")} hint="Consignación: se le paga al distribuidor cuando se vende." />
                </div>
                {margin !== null && (
                  <p className={`product-form__margin product-form__margin--${margin < 0 ? "bad" : "good"}`} role="status">
                    <span className="product-form__margin-label">{margin < 0 ? "Vendes por debajo del costo" : "Margen del equipo (antes de IVA)"}</span>
                    <strong className="product-form__margin-value">{formatCurrency(margin)}</strong>
                  </p>
                )}
              </FormSection>
              {form.kind !== "sim" && canSeeEarnings && (
                <FormSection icon="sparkles" title="Lo que paga Claro" description="Según las tablas de comisión y los incentivos de este mes.">
                  <EarningsPreview price={form.saleprice} vatrate={form.vatrate} brand={form.brand} reference={form.reference} />
                </FormSection>
              )}
            </div>

            {/* Paso 3: Sucursales */}
            {withBranches && (
              <div className="step-panel" hidden={step !== 2}>
                <FormSection icon="home" title="Asignar a sucursales" description="Opcional: si no eliges ninguna, el producto queda creado y sus unidades se registran después en Entradas.">
                  <BranchesStep assignment={assignment} />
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
    </div>
  );
};

/** product: null para crear; onSubmit(body) async (lanza si falla). */
const ClaroProductWizard = ({ open, product, canSeeCosts, canStock, brands, onClose, onSubmit }) => (
  <Modal
    open={open}
    size="xl"
    icon="phone"
    title={product?.id ? "Editar producto Claro" : "Nuevo producto Claro"}
    subtitle={product?.id ? `${product.name} · ${product.code}` : "Completa los pasos. Solo aparece en Inventarios Claro, nunca en el inventario normal."}
    onClose={onClose}
  >
    {open && <WizardForm product={product} canSeeCosts={canSeeCosts} canStock={canStock} brands={brands} onCancel={onClose} onSubmit={onSubmit} />}
  </Modal>
);

export default ClaroProductWizard;
