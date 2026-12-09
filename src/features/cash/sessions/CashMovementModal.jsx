import { useState } from "react";
import { useForm } from "react-hook-form";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { FormActions, FormLayout } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
// Sus estilos van con el modal: también se abre desde Claro → Caja
import "../cash.css";

const COPY = {
  ingreso: { title: "Registrar ingreso", reason: "Ej: sencillo para dar cambios", confirm: "Registrar ingreso" },
  retiro: { title: "Registrar retiro", reason: "Ej: plata para el arriendo del local", confirm: "Registrar retiro" },
};

/** Fase 67 (B.1): por qué entró o salió la plata; con esto la contabilidad la pone en su cuenta. */
const CONCEPTS = {
  ingreso: [
    { value: "caja_general", label: "Sencillo o plata de la caja general" },
    { value: "prestamo_dueno", label: "Préstamo del dueño" },
    { value: "otro", label: "Otro" },
  ],
  retiro: [
    { value: "caja_general", label: "Llevar a la caja general" },
    { value: "retiro_dueno", label: "Retiro del dueño" },
    { value: "otro", label: "Otro" },
  ],
};

const MovementForm = ({ type, expected, busy, onCancel, onSubmit }) => {
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { amount: "", concept: "", reason: "" } });

  const submit = handleSubmit(async (values) => {
    setServerError("");
    try {
      await onSubmit({ type, amount: Number(values.amount), concept: values.concept, reason: values.reason.trim() });
    } catch (error) {
      setServerError(getErrorMessage(error, "No se pudo registrar el movimiento. Inténtalo de nuevo."));
    }
  });

  return (
    <FormLayout onSubmit={submit} error={serverError}>
      {/* A ciegas (expected null) no se dice cuánto hay: el servidor revisa que el retiro alcance (A8) */}
      {expected !== null && (
        <p className="my-cash__since">
          En la caja debería haber <strong>{formatCurrency(expected)}</strong>.
        </p>
      )}
      <Field
        label="Monto"
        required
        inputMode="decimal"
        autoComplete="off"
        maxLength={15}
        onInput={sanitizeDecimal}
        data-autofocus
        error={errors.amount?.message}
        {...register("amount", {
          validate: (value) => {
            const amount = Number(value);
            if (!value || !(amount > 0)) return "Escribe un monto mayor que 0.";
            if (type === "retiro" && expected !== null && Math.round(amount * 100) > Math.round(expected * 100)) {
              return `No hay tanto efectivo (hay ${formatCurrency(expected)}).`;
            }
            return true;
          },
        })}
      />
      <Select
        label={type === "ingreso" ? "¿De dónde viene la plata?" : "¿Para qué sale la plata?"}
        required
        placeholder="Elige el concepto"
        options={CONCEPTS[type]}
        error={errors.concept?.message}
        {...register("concept", { validate: (value) => Boolean(value) || "Elige el concepto." })}
      />
      <Field
        label="Motivo"
        required
        maxLength={255}
        placeholder={COPY[type].reason}
        error={errors.reason?.message}
        {...register("reason", { validate: (value) => value.trim().length >= 3 || "Escribe el motivo (mínimo 3 letras)." })}
      />
      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon={type === "ingreso" ? "plus" : "wallet"} disabled={busy}>
          {busy ? "Guardando…" : COPY[type].confirm}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

/** Ingreso o retiro de efectivo del turno. type: "ingreso" | "retiro" | null (cerrado). expected: null a ciegas. */
const CashMovementModal = ({ type, expected, onClose, onSubmit }) => {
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
    <Modal icon="wallet" open={Boolean(type)} title={type ? COPY[type].title : ""} onClose={onClose} busy={busy}>
      {type && <MovementForm type={type} expected={expected} busy={busy} onCancel={onClose} onSubmit={handleSubmit} />}
    </Modal>
  );
};

export default CashMovementModal;
