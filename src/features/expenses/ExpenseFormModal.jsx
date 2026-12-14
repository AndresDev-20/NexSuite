import { useEffect, useMemo, useState } from "react";
import Button from "../../components/ui/Button/Button";
import Field from "../../components/forms/Field/Field";
import Select from "../../components/forms/Select/Select";
import { FormActions, FormLayout, FormSection } from "../../components/forms/FormLayout/FormLayout";
import Modal from "../../components/feadback/Modal/Modal";
import Icon from "../../components/ui/Icon/Icon";
import useOpenRegisters, { sessionOptions } from "../sales/sales/useOpenRegisters";
import { todayInColombia } from "../../utils/dates";
import getErrorMessage from "../../utils/getErrorMessage";
import { formatCurrency } from "../../utils/money";
import { sanitizeDecimal } from "../../utils/validators";
import { formatDay } from "../purchases/orders/orderOptions";
import { EXPENSE_METHODS, monthLabel } from "./useExpenses";
import "./expenses.css";
import FundSourceSelect, { PaidFromName } from "../sales/sales/FundSourceSelect";

const GENERAL = "general";
const ELECTRONIC = ["transferencia", "nequi", "daviplata", "tarjeta"];
// Ícono de cada medio de pago (2026-11-13)
// Fase 68: en Gastos Claro el efectivo de caja es el de la Caja Claro
const CLARO_METHODS = EXPENSE_METHODS.map((method) =>
  method.value === "efectivo_caja" ? { ...method, label: "Efectivo de la Caja Claro", hint: "Sale del turno abierto de la Caja Claro" } : method
);
const METHOD_ICONS = { efectivo_caja: "wallet", efectivo: "home", transferencia: "refresh", nequi: "phone", daviplata: "phone", tarjeta: "key" };

/**
 * Registrar un gasto: fecha, monto, categoría, sucursal (o general del negocio), descripción, medio
 * de pago (en efectivo: de una caja abierta o fuera de caja) y soporte. La clave del envío se crea
 * una vez por formulario: un doble clic o un reintento no lo registra dos veces.
 */
const ExpenseForm = ({ branches, defaultBranchId, canGeneral, categories, thirdParties, fixed, claro = false, busy, onCancel, onSubmit }) => {
  const today = todayInColombia();
  const [key] = useState(() => crypto.randomUUID());
  // Pagar el mes de un gasto fijo: el gasto ya viene lleno (se confirma el monto real y el medio)
  const [values, setValues] = useState(() =>
    fixed
      ? {
          date: today,
          amount: String(fixed.amount),
          idcategory: String(fixed.categoryId),
          idbranch: fixed.branchId ? String(fixed.branchId) : GENERAL,
          description: `${fixed.name} · ${monthLabel(fixed.period)}`,
          method: fixed.method ?? "transferencia",
          idsession: "",
          paidfrom: "",
          reference: "",
          // El tercero del gasto fijo, si sigue activo (uno inactivo ya no se elige)
          idthirdparty: fixed.thirdPartyId && thirdParties.some((item) => item.id === fixed.thirdPartyId) ? String(fixed.thirdPartyId) : "",
          payee: fixed.payee,
          invoicenumber: "",
        }
      : {
          date: today,
          amount: "",
          idcategory: "",
          // Sin sucursal activa y con varias, se elige (nunca "general" por defecto)
          idbranch: defaultBranchId ? String(defaultBranchId) : branches.length === 1 ? String(branches[0].id) : "",
          description: "",
          method: "transferencia",
          idsession: "",
          paidfrom: "",
          reference: "",
          idthirdparty: "",
          payee: "",
          invoicenumber: "",
        }
  );
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const { sessions, loading: registersLoading, error: registersError, getRegisters } = useOpenRegisters();
  const set = (name, value) => setValues((current) => ({ ...current, [name]: value }));

  const fromRegister = values.method === "efectivo_caja";
  // Fase 67 (B.1): una transferencia o la tarjeta del negocio dice de qué cuenta salió
  const withAccount = ["transferencia", "tarjeta"].includes(values.method);
  useEffect(() => {
    // Fase 68: un gasto Claro sale de la Caja Claro
    if (fromRegister) getRegisters({ claro });
  }, [fromRegister, getRegisters, claro]);
  const methods = claro ? CLARO_METHODS : EXPENSE_METHODS;

  // Cajas abiertas de la sucursal del gasto (uno general: cualquiera de las del usuario)
  const registerSessions = useMemo(
    () => sessions.filter((session) => values.idbranch === GENERAL || values.idbranch === "" || String(session.branchId) === values.idbranch),
    [sessions, values.idbranch]
  );
  // La caja elegida, si sigue entre las de la sucursal; con una sola, esa
  const chosenSession = registerSessions.some((session) => String(session.id) === values.idsession)
    ? values.idsession
    : registerSessions.length === 1
      ? String(registerSessions[0].id)
      : "";

  const branchOptions = [
    ...branches.map((branch) => ({ value: String(branch.id), label: branch.name })),
    ...(canGeneral ? [{ value: GENERAL, label: "General del negocio (no es de una sucursal)" }] : []),
  ];

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!values.date || values.date > today) next.date = "Elige la fecha (hoy o antes).";
    if (!(Number(values.amount) > 0)) next.amount = "Escribe el monto (mayor que 0).";
    if (!values.idcategory) next.idcategory = "Elige la categoría.";
    if (!values.idbranch) next.idbranch = "Elige la sucursal.";
    if (values.description.trim().length < 3) next.description = "Describe el gasto (mínimo 3 letras).";
    if (fromRegister && !chosenSession) next.idsession = "Elige la caja de donde sale el efectivo.";
    if (withAccount && !values.paidfrom) next.paidfrom = "Elige de qué cuenta salió.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setServerError("");
    const optional = (name) => (values[name].trim() ? { [name]: values[name].trim() } : {});
    try {
      await onSubmit({
        idempotencykey: key,
        date: values.date,
        amount: Number(values.amount),
        idcategory: Number(values.idcategory),
        idbranch: values.idbranch === GENERAL ? null : Number(values.idbranch),
        description: values.description.trim(),
        method: values.method,
        ...(fromRegister && { idsession: Number(chosenSession) }),
        ...(withAccount && { paidfrom: values.paidfrom }),
        ...(ELECTRONIC.includes(values.method) && optional("reference")),
        ...(values.idthirdparty ? { idthirdparty: Number(values.idthirdparty) } : optional("payee")),
        ...optional("invoicenumber"),
        ...(fixed && { idfixedexpense: fixed.id, period: fixed.period }),
      });
    } catch (error) {
      setServerError(getErrorMessage(error, "No se pudo registrar el gasto."));
    }
  };

  // Resumen de la columna derecha
  const amount = Number(values.amount) || 0;
  const categoryName = categories.find((category) => String(category.id) === values.idcategory)?.name ?? "";
  const branchName = branchOptions.find((option) => option.value === values.idbranch)?.label ?? "";
  const methodLabel = methods.find((method) => method.value === values.method)?.label ?? "";
  const sessionLabel = fromRegister ? sessionOptions(registerSessions).find((option) => option.value === chosenSession)?.label ?? "" : "";
  const paidTo = values.idthirdparty ? thirdParties.find((item) => String(item.id) === values.idthirdparty)?.companyname ?? "" : values.payee.trim();

  return (
    <FormLayout onSubmit={submit} error={serverError}>
      <div className="expense-form">
        <div className="expense-form__main">
          {fixed && (
            <p className="expense-fixed-note">
              Pago de <strong>{fixed.name}</strong> de {monthLabel(fixed.period)} (vence el {formatDay(fixed.dueDate)}). Confirma el monto real y cómo se pagó.
            </p>
          )}
          <FormSection icon="wallet" title="El gasto" description="Cuándo, cuánto, de qué y de qué sucursal.">
            <div className="form-layout__row">
              <Field label="Fecha" type="date" required max={today} value={values.date} error={errors.date} onChange={(event) => set("date", event.target.value)} />
              <Field
                className="expense-form__amount"
                label="Monto"
                required
                prefix="$"
                inputMode="decimal"
                autoComplete="off"
                maxLength={15}
                placeholder="0"
                data-autofocus
                onInput={sanitizeDecimal}
                hint={Number(values.amount) > 0 ? formatCurrency(Number(values.amount)) : undefined}
                value={values.amount}
                error={errors.amount}
                onChange={(event) => set("amount", event.target.value)}
              />
            </div>
            <div className="form-layout__row">
              <Select
                label="Categoría"
                required
                placeholder="Elige la categoría"
                options={categories.filter((category) => category.isActive).map((category) => ({ value: String(category.id), label: category.name }))}
                value={values.idcategory}
                error={errors.idcategory}
                onChange={(event) => set("idcategory", event.target.value)}
              />
              <Select
                label="Sucursal"
                required
                placeholder="Elige la sucursal"
                options={branchOptions}
                disabled={Boolean(fixed)}
                value={values.idbranch}
                error={errors.idbranch}
                onChange={(event) => set("idbranch", event.target.value)}
              />
            </div>
            <Field
              label="Descripción"
              required
              maxLength={255}
              placeholder={claro ? "Ej: volantes de planes, domicilio de equipos a Ibagué" : "Ej: arriendo de octubre, recibo de la luz, domicilio a Ibagué"}
              value={values.description}
              error={errors.description}
              onChange={(event) => set("description", event.target.value)}
            />
          </FormSection>

          <FormSection icon="cart" title="El pago" description="Cómo se pagó, a quién y con qué soporte.">
            <fieldset className="expense-methods">
              <legend className="expense-methods__legend">¿Cómo se pagó?</legend>
              <div className="expense-methods__grid" role="radiogroup" aria-label="Medio de pago">
                {methods.map((method) => (
                  <button
                    key={method.value}
                    type="button"
                    role="radio"
                    aria-checked={values.method === method.value}
                    className={`expense-method ${values.method === method.value ? "expense-method--on" : ""}`.trim()}
                    onClick={() => set("method", method.value)}
                  >
                    <span className="expense-method__icon" aria-hidden="true">
                      <Icon name={METHOD_ICONS[method.value] ?? "wallet"} />
                    </span>
                    <span className="expense-method__title">{method.label}</span>
                    <span className="expense-method__hint">{method.hint}</span>
                    <span className="expense-method__check" aria-hidden="true">
                      <Icon name="check" />
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            {fromRegister &&
              (registersError ? (
                <p className="expense-form__error" role="alert">
                  {registersError}
                </p>
              ) : registersLoading ? (
                <p className="expense-form__note">Buscando cajas abiertas…</p>
              ) : registerSessions.length === 0 ? (
                <p className="expense-form__error" role="alert">
                  {claro
                    ? "La Caja Claro de esa sucursal no tiene el turno abierto: elige «Efectivo fuera de caja» o abre la Caja Claro."
                    : "No hay cajas con turno abierto en esa sucursal: elige «Efectivo fuera de caja» o abre una caja."}
                </p>
              ) : (
                <Select
                  label={claro ? "Caja Claro de donde sale el efectivo" : "Caja de donde sale el efectivo"}
                  required
                  placeholder="Elige la caja"
                  options={sessionOptions(registerSessions)}
                  value={chosenSession}
                  error={errors.idsession}
                  onChange={(event) => set("idsession", event.target.value)}
                />
              ))}

            {withAccount && (
              <FundSourceSelect
                withGeneral={false}
                label="¿De qué cuenta salió?"
                placeholder="Elige el banco o la billetera"
                required
                value={values.paidfrom}
                error={errors.paidfrom}
                onChange={(event) => set("paidfrom", event.target.value)}
              />
            )}

            {ELECTRONIC.includes(values.method) && (
              <Field label="Referencia del pago" maxLength={100} placeholder="Opcional: número de la transferencia o voucher" value={values.reference} onChange={(event) => set("reference", event.target.value)} />
            )}

            <div className="form-layout__row">
              {thirdParties.length > 0 && (
                <Select
                  label="Tercero"
                  placeholder="No es un tercero registrado"
                  options={thirdParties.map((item) => ({ value: String(item.id), label: item.companyname }))}
                  value={values.idthirdparty}
                  onChange={(event) => set("idthirdparty", event.target.value)}
                />
              )}
              {!values.idthirdparty && (
                <Field label="A quién se le pagó" maxLength={120} placeholder="Opcional. Ej: Don Pedro (arrendador)" value={values.payee} onChange={(event) => set("payee", event.target.value)} />
              )}
            </div>
            <Field label="Factura o recibo" maxLength={50} placeholder="Opcional: número del soporte" value={values.invoicenumber} onChange={(event) => set("invoicenumber", event.target.value)} />
          </FormSection>
        </div>

        <aside className="expense-summary" aria-live="polite">
          <span className="expense-summary__label">Resumen del gasto</span>
          <strong className="expense-summary__amount" key={amount}>
            {formatCurrency(amount)}
          </strong>
          <span className={`expense-summary__description ${values.description.trim() ? "" : "expense-summary__description--empty"}`.trim()}>
            {values.description.trim() || "Escribe en qué se gastó"}
          </span>
          <dl className="expense-summary__list">
            <div>
              <dt>Fecha</dt>
              <dd>{values.date ? formatDay(values.date) : "—"}</dd>
            </div>
            <div>
              <dt>Categoría</dt>
              <dd>{categoryName || "—"}</dd>
            </div>
            <div>
              <dt>Sucursal</dt>
              <dd>{branchName || "—"}</dd>
            </div>
            <div>
              <dt>Pago</dt>
              <dd>{methodLabel}</dd>
            </div>
            {withAccount && values.paidfrom && (
              <div>
                <dt>Sale de</dt>
                <dd>
                  <PaidFromName code={values.paidfrom} />
                </dd>
              </div>
            )}
            {sessionLabel && (
              <div>
                <dt>Sale de</dt>
                <dd>{sessionLabel}</dd>
              </div>
            )}
            {paidTo && (
              <div>
                <dt>A quién</dt>
                <dd>{paidTo}</dd>
              </div>
            )}
          </dl>
          <span className={`expense-summary__badge ${fromRegister ? "expense-summary__badge--cash" : ""}`.trim()}>
            <Icon name={fromRegister ? "wallet" : "check"} />
            {fromRegister ? "Sale del efectivo de la caja" : "No toca ninguna caja"}
          </span>
        </aside>
      </div>

      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy || (fromRegister && registerSessions.length === 0)}>
          {busy ? "Guardando…" : Number(values.amount) > 0 ? `Registrar ${formatCurrency(Number(values.amount))}` : "Registrar gasto"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

/** open / onClose; onSubmit(payload) async y lanza el error del servidor. */
const ExpenseFormModal = ({ open, fixed = null, onClose, onSubmit, ...formProps }) => {
  const { claro } = formProps;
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
      open={open}
      size="wide"
      icon="wallet"
      title={fixed ? `Pagar ${fixed.name}` : claro ? "Registrar gasto Claro" : "Registrar gasto"}
      subtitle={
        fixed
          ? "Confirma el monto real y cómo se pagó."
          : claro
            ? "Volantes, recargas de prueba, domicilios de equipos… lo que sale por Claro. Resta en la ganancia Claro."
            : "Arriendo, servicios, domicilios… todo lo que sale del negocio."
      }
      onClose={onClose}
      busy={busy}
    >
      {open && <ExpenseForm key={fixed ? `${fixed.id}-${fixed.period}` : "nuevo"} fixed={fixed} busy={busy} onCancel={onClose} onSubmit={handleSubmit} {...formProps} />}
    </Modal>
  );
};

export default ExpenseFormModal;
