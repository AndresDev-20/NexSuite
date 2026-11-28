import { useState } from "react";
import { useForm } from "react-hook-form";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import { FormActions, FormLayout } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import usePermissions from "../../auth/usePermissions";
import HandoverCommissions from "./HandoverCommissions";

const toCents = (value) => Math.round(Number(value) * 100);

const ReceiveForm = ({ session, busy, onCancel, onSubmit }) => {
  const [serverError, setServerError] = useState("");
  const { can } = usePermissions();
  // Fase 56.3: comisiones pagadas con esta entrega; lo que se recibe es la entrega menos eso
  const [paid, setPaid] = useState(session.handoverCommissions ?? []);
  const paidTotal = paid.reduce((sum, payout) => sum + toCents(payout.amount), 0) / 100;
  const toReceive = Math.max((toCents(session.handoverAmount) - toCents(paidTotal)) / 100, 0);
  const canPayCommissions = can("commissions.pay") && can("commissions.read-all");
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({ defaultValues: { receivedamount: String(toReceive), receivednotes: "" } });
  const received = watch("receivedamount");
  const difference = received !== "" && Number.isFinite(Number(received)) ? (toCents(received) - toCents(toReceive)) / 100 : 0;
  const onPaid = (payout) => {
    const next = [...paid, payout];
    setPaid(next);
    // Lo que se recibe baja con cada pago
    setValue("receivedamount", String(Math.max((toCents(session.handoverAmount) - next.reduce((sum, item) => sum + toCents(item.amount), 0)) / 100, 0)));
  };

  const submit = handleSubmit(async (values) => {
    setServerError("");
    const notes = values.receivednotes.trim();
    try {
      await onSubmit({ receivedamount: Number(values.receivedamount), ...(notes && { receivednotes: notes }) });
    } catch (error) {
      setServerError(getErrorMessage(error, "No se pudo guardar lo recibido."));
    }
  });

  return (
    <FormLayout onSubmit={submit} error={serverError}>
      <p className="my-cash__since">
        {session.registerName} · {session.branchName}. Lo contó {session.closedByName || "—"}: debe entregar{" "}
        <strong>{formatCurrency(session.handoverAmount)}</strong> (contó {formatCurrency(session.countedAmount)} y dejó{" "}
        {formatCurrency(session.keptAmount)} de base en la caja).
      </p>
      {canPayCommissions && <HandoverCommissions session={session} left={toReceive} paid={paid} onPaid={onPaid} />}
      {paidTotal > 0 && (
        <dl className="handover-commissions__sums">
          <div>
            <dt>Entrega del cajero</dt>
            <dd>{formatCurrency(session.handoverAmount)}</dd>
          </div>
          <div>
            <dt>Comisiones pagadas con la entrega</dt>
            <dd>− {formatCurrency(paidTotal)}</dd>
          </div>
          <div className="handover-commissions__owed">
            <dt>Debes recibir</dt>
            <dd>{formatCurrency(toReceive)}</dd>
          </div>
        </dl>
      )}
      <Field
        label="Dinero recibido"
        required
        inputMode="decimal"
        autoComplete="off"
        maxLength={15}
        onInput={sanitizeDecimal}
        data-autofocus
        hint={difference === 0 ? "Cuadra con lo que debía entregar." : `${difference > 0 ? "Llegan" : "Faltan"} ${formatCurrency(Math.abs(difference))}.`}
        error={errors.receivedamount?.message}
        {...register("receivedamount", { validate: (value) => (value !== "" && Number(value) >= 0) || "Escribe cuánto recibiste." })}
      />
      <Field
        label="Nota"
        multiline
        maxLength={255}
        required={difference !== 0}
        placeholder="Obligatoria si no recibes lo que debía entregar"
        error={errors.receivednotes?.message}
        {...register("receivednotes", {
          validate: (value, values) =>
            toCents(values.receivedamount) === toCents(toReceive) || value.trim().length > 0 || "Explica la diferencia.",
        })}
      />
      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : "Confirmar recibido"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

/** El administrador confirma el dinero que le entregaron de un turno contado. session null = cerrado. */
const ReceiveHandoverModal = ({ session, onClose, onSubmit }) => {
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
    <Modal icon="wallet" size="wide" open={Boolean(session)} title="Recibir el dinero de la caja" onClose={onClose} busy={busy}>
      {session && <ReceiveForm key={session.id} session={session} busy={busy} onCancel={onClose} onSubmit={handleSubmit} />}
    </Modal>
  );
};

export default ReceiveHandoverModal;
