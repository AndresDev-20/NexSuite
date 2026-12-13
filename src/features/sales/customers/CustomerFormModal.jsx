import { useState } from "react";
import { useForm } from "react-hook-form";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { FormActions, FormLayout, FormSection } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { calculateNitDv } from "../../../utils/nit";
import { EMAIL_PATTERN, PHONE_PATTERN, sanitizeDecimal, stripNonDigits } from "../../../utils/validators";
import { DOCUMENT_RULES, IDENTIFICATION_TYPES, NIT_TYPE, normalizeDocument } from "./customerOptions";
import "./customerFormModal.css";

const MAX_CREDIT_DAYS = 365;

/**
 * 2026-12-13: nombres y apellidos van aparte en el formulario y se guardan juntos en «name». Al editar se parte el
 * nombre guardado: con 3 o más palabras, las 2 últimas son los apellidos (en Colombia se usan los dos); con 2, la última.
 */
const splitName = (name) => {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const cut = words.length >= 3 ? words.length - 2 : words.length === 2 ? 1 : words.length;
  return { firstnames: words.slice(0, cut).join(" "), lastnames: words.slice(cut).join(" ") };
};

const toFormValues = (customer) => ({
  name: customer?.name ?? "",
  ...splitName(customer?.name),
  phone: customer?.phone ?? "",
  // Al crear arranca en CC (lo más común); al editar, el que tenga
  typeidentification: customer ? (customer.typeidentification ?? "") : "CC",
  document: customer?.document ?? "",
  email: customer?.email ?? "",
  address: customer?.address ?? "",
  city: customer?.city ?? "",
  notes: customer?.notes ?? "",
  creditlimit: customer && customer.creditLimit > 0 ? String(customer.creditLimit) : "",
  creditdays: customer && customer.creditDays > 0 ? String(customer.creditDays) : "",
});

/**
 * Textos recortados. Los opcionales vacíos: al crear se omiten; al editar viajan null para
 * borrarlos. Sin tipo de documento no hay documento. El cupo y el plazo solo viajan con el
 * permiso "Asignar cupo de crédito" (el servidor los rechaza sin él).
 */
const buildPayload = (values, isEdit, canCredit) => {
  const isNit = values.typeidentification === NIT_TYPE;
  const fullName = `${values.firstnames.trim()} ${values.lastnames.trim()}`.replace(/\s+/g, " ").trim();
  const payload = { name: isNit ? values.name.trim() : fullName };

  const optional = (key, value) => {
    if (value || isEdit) payload[key] = value || null;
  };
  optional("phone", values.phone.trim());
  optional("email", values.email.trim());
  optional("address", values.address.trim());
  optional("city", values.city.trim());
  optional("notes", values.notes.trim());

  const document = values.typeidentification ? normalizeDocument(values.document) : "";
  if (document || isEdit) {
    payload.typeidentification = document ? values.typeidentification : null;
    payload.document = document || null;
  }

  if (canCredit) {
    payload.creditlimit = Number(values.creditlimit || 0);
    payload.creditdays = Number(values.creditdays || 0);
  }
  return payload;
};

/* ---------- Formulario (solo existe mientras el modal está abierto) ---------- */
const CustomerForm = ({ customer, canCredit, busy, onCancel, onSubmit }) => {
  const isEdit = Boolean(customer);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({ defaultValues: toFormValues(customer) });

  const type = watch("typeidentification");
  const rule = DOCUMENT_RULES[type];
  const isNit = type === NIT_TYPE;
  const dv = isNit ? calculateNitDv(watch("document")) : null;
  const hasCredit = canCredit && Number(watch("creditlimit") || 0) > 0;

  /* El backend vuelve a validar: esto es solo para dar respuesta rápida. */
  const rules = {
    // Con NIT: la razón social; si no, nombres y apellidos (los cuatro datos obligatorios: 2026-12-13)
    name: { validate: (value, values) => values.typeidentification !== NIT_TYPE || value.trim().length >= 2 || "Escribe la razón social." },
    firstnames: { validate: (value, values) => values.typeidentification === NIT_TYPE || value.trim().length >= 2 || "Escribe los nombres." },
    lastnames: { validate: (value, values) => values.typeidentification === NIT_TYPE || value.trim().length >= 2 || "Escribe los apellidos." },
    phone: {
      validate: (value) => {
        const text = value.trim();
        if (!text) return "Escribe el teléfono.";
        return PHONE_PATTERN.test(text) || "Escribe un teléfono válido.";
      },
    },
    document: {
      validate: (value, values) => {
        const current = DOCUMENT_RULES[values.typeidentification];
        if (!current) return true;
        const text = normalizeDocument(value);
        if (!text) return "Escribe el número de documento.";
        return current.pattern.test(text) || current.hint;
      },
    },
    typeidentification: {
      // Debe devolver true (no el valor): cualquier texto se toma como mensaje de error
      validate: (value) => Boolean(value) || "Elige el tipo de documento.",
    },
    email: { validate: (value) => !value.trim() || EMAIL_PATTERN.test(value.trim()) || "Escribe un correo válido." },
    creditlimit: { validate: (value) => !value || Number(value) >= 0 || "Escribe un cupo válido." },
    creditdays: {
      validate: (value, values) => {
        if (!(Number(values.creditlimit || 0) > 0)) return true;
        const days = Number(value);
        return (days >= 1 && days <= MAX_CREDIT_DAYS) || `Escribe el plazo (de 1 a ${MAX_CREDIT_DAYS} días).`;
      },
    },
  };

  const submit = handleSubmit(async (values) => {
    setServerError("");
    try {
      await onSubmit(buildPayload(values, isEdit, canCredit));
    } catch (error) {
      setServerError(
        getErrorMessage(error, isEdit ? "No se pudo guardar el cliente. Inténtalo de nuevo." : "No se pudo crear el cliente. Inténtalo de nuevo.")
      );
    }
  });

  return (
    <FormLayout onSubmit={submit} error={serverError}>
      <FormSection icon="users" title="Datos del cliente" description="Nombres, apellidos, documento y teléfono son obligatorios.">
        <div className="customer-form__row customer-form__row--identification">
          <Select
            label="Tipo de documento"
            required
            placeholder="Elige el tipo"
            options={IDENTIFICATION_TYPES}
            error={errors.typeidentification?.message}
            {...register("typeidentification", rules.typeidentification)}
          />
          <Field
            label={isNit ? "NIT (sin dígito de verificación)" : "Número de documento"}
            required={Boolean(rule)}
            disabled={!rule}
            inputMode={rule?.numeric ? "numeric" : "text"}
            autoComplete="off"
            maxLength={20}
            onInput={rule?.numeric ? stripNonDigits : undefined}
            hint={rule?.hint}
            error={errors.document?.message}
            {...register("document", rules.document)}
          />
          {isNit && <Field label="DV" readOnly tabIndex={-1} value={dv ?? ""} placeholder="—" hint="Se calcula solo" />}
        </div>

        {isNit ? (
          <Field label="Razón social" required autoComplete="off" maxLength={100} placeholder="Ej: Distribuciones Rovira S.A.S." error={errors.name?.message} {...register("name", rules.name)} />
        ) : (
          <div className="customer-form__row">
            <Field
              label="Nombres"
              required
              autoComplete="off"
              maxLength={60}
              placeholder="Ej: Hernando"
              data-autofocus
              error={errors.firstnames?.message}
              {...register("firstnames", rules.firstnames)}
            />
            <Field
              label="Apellidos"
              required
              autoComplete="off"
              maxLength={60}
              placeholder="Ej: Suárez Rojas"
              error={errors.lastnames?.message}
              {...register("lastnames", rules.lastnames)}
            />
          </div>
        )}

        <Field
          label="Teléfono"
          required
          type="tel"
          inputMode="tel"
          autoComplete="off"
          maxLength={20}
          placeholder="Ej: 313 301 2111"
          error={errors.phone?.message}
          {...register("phone", rules.phone)}
        />
      </FormSection>

      <FormSection icon="mail" title="Contacto y ubicación" description="Opcional: para enviarle comprobantes y ubicarlo.">
        <div className="customer-form__row">
          <Field
            label="Correo"
            type="email"
            autoComplete="off"
            maxLength={100}
            placeholder="Opcional"
            error={errors.email?.message}
            {...register("email", rules.email)}
          />
          <Field label="Ciudad" autoComplete="off" maxLength={100} placeholder="Opcional" {...register("city")} />
        </div>

        <Field label="Dirección" autoComplete="off" maxLength={150} placeholder="Opcional" {...register("address")} />
      </FormSection>

      <FormSection icon="wallet" title="Crédito y notas" description="Cuánto se le puede fiar y lo que conviene recordar.">
        {canCredit ? (
          <div className="customer-form__row">
            <Field
              label="Cupo de crédito"
              inputMode="decimal"
              autoComplete="off"
              maxLength={15}
              placeholder="0 = solo contado"
              onInput={sanitizeDecimal}
              hint="Lo máximo que puede deber. Para fiarle necesita documento y teléfono."
              error={errors.creditlimit?.message}
              {...register("creditlimit", rules.creditlimit)}
            />
            <Field
              label="Plazo (días)"
              required={hasCredit}
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              placeholder="Ej: 30"
              onInput={stripNonDigits}
              error={errors.creditdays?.message}
              {...register("creditdays", rules.creditdays)}
            />
          </div>
        ) : (
          isEdit && (
            <p className="customer-form__note">
              {customer.creditLimit > 0
                ? `Cupo de crédito: ${formatCurrency(customer.creditLimit)} a ${customer.creditDays} días.`
                : "Solo de contado."}{" "}
              El cupo lo asigna quien tiene el permiso "Asignar cupo de crédito".
            </p>
          )
        )}

        <Field label="Notas" multiline maxLength={255} placeholder="Opcional" {...register("notes")} />
      </FormSection>

      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon={isEdit ? "check" : "plus"} disabled={busy}>
          {busy ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear cliente"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

/**
 * customer = null → crear · customer = {…} → editar.
 * canCredit: permiso "Asignar cupo de crédito" (muestra y envía cupo y plazo).
 * onSubmit(payload) debe ser async y lanzar el error si algo falla.
 */
const CustomerFormModal = ({ open, customer = null, canCredit, onClose, onSubmit }) => {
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
      icon="users"
      title={customer ? "Editar cliente" : "Nuevo cliente"}
      subtitle={customer ? customer.name : "Los campos con * son obligatorios."}
      onClose={onClose}
      busy={busy}
    >
      <CustomerForm customer={customer} canCredit={canCredit} busy={busy} onCancel={onClose} onSubmit={handleSubmit} />
    </Modal>
  );
};

export default CustomerFormModal;
