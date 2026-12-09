import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import DataTable from "../../../components/tables/DataTable/DataTable";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { closePeriod, getPeriods, reopenPeriod } from "../accountingApi";
import { formatAmount, formatDay, todayInColombia } from "../accountingFormat";
import useLoad from "../useLoad";

/** El mes anterior a hoy, "AAAA-MM". */
const previousMonth = () => {
  const [year, month] = todayInColombia().split("-").map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
};
const toPeriod = (value) => ({ year: Number(value.slice(0, 4)), month: Number(value.slice(5, 7)) });

/** Cerrar (mes) o reabrir (con motivo). */
const PeriodModal = ({ action, period, onClose, onSaved }) => {
  const toast = useToast();
  const reopening = action === "reopen";
  const [month, setMonth] = useState(period?.key ?? previousMonth());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { message } = reopening ? await reopenPeriod({ ...toPeriod(month), reason: reason.trim() }) : await closePeriod(toPeriod(month));
      toast.success(message ?? (reopening ? "Periodo reabierto." : "Periodo cerrado."));
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError, reopening ? "No se pudo reabrir el periodo." : "No se pudo cerrar el periodo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={reopening ? `Reabrir ${period.label}` : "Cerrar un mes"}
      subtitle={reopening ? "Solo se reabre el último mes cerrado, y queda el motivo en la auditoría." : "Los meses se cierran en orden y solo cuando ya terminaron. Un mes cerrado no recibe asientos."}
      icon="lock"
      busy={busy}
      onClose={onClose}
    >
      <form className="acc-form" onSubmit={submit}>
        {!reopening && <Field label="Mes" type="month" required value={month} onChange={(event) => setMonth(event.target.value)} data-autofocus />}
        {reopening && <Field label="Motivo" required minLength={5} maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} data-autofocus />}
        {error && (
          <p className="acc-error" role="alert">
            {error}
          </p>
        )}
        <FormActions>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" variant={reopening ? "danger" : "primary"} icon="lock" disabled={busy || !month || (reopening && reason.trim().length < 5)}>
            {reopening ? "Reabrir" : "Cerrar el mes"}
          </Button>
        </FormActions>
      </form>
    </Modal>
  );
};

/** Periodos (Fase 66): meses abiertos y cerrados; cerrar pide «Cerrar periodos» y reabrir «Reabrir periodos». */
const Periods = ({ can }) => {
  const { data, status, error, reload } = useLoad(() => getPeriods(), []);
  const [modal, setModal] = useState(null);

  if (status === "loading") return <StateMessage icon="lock" title="Cargando periodos…" />;
  if (status === "error") return <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />;

  const columns = [
    { key: "label", header: "Mes", primary: true, render: (period) => <strong>{period.label}</strong> },
    {
      key: "status",
      header: "Estado",
      render: (period) =>
        period.status === "cerrado" ? (
          <span className="acc-badge acc-badge--off">Cerrado {period.closedat ? `el ${formatDay(period.closedat)}` : ""}</span>
        ) : (
          <span className="acc-badge acc-badge--ok">Abierto{period.reopencount ? ` (reabierto ${period.reopencount} ${period.reopencount === 1 ? "vez" : "veces"})` : ""}</span>
        ),
    },
    { key: "entries", header: "Comprobantes", align: "end", render: (period) => period.entries.toLocaleString("es-CO") },
    { key: "debit", header: "Débitos", align: "end", render: (period) => <span className="acc-num">{formatAmount(period.debit)}</span> },
    { key: "credit", header: "Créditos", align: "end", render: (period) => <span className="acc-num">{formatAmount(period.credit)}</span> },
  ];
  const done = () => {
    setModal(null);
    reload();
  };

  return (
    <div className="acc-stack">
      {can("accounting.close") && (
        <div className="acc-toolbar">
          <Button icon="lock" onClick={() => setModal({ action: "close" })}>
            Cerrar un mes
          </Button>
        </div>
      )}
      {data.length === 0 ? (
        <StateMessage icon="lock" title="Todavía no hay periodos" text="Cada mes se abre solo con su primer comprobante." />
      ) : (
        <DataTable
          caption="Periodos contables"
          columns={columns}
          rows={data}
          getRowKey={(period) => period.id}
          renderActions={
            can("accounting.reopen")
              ? (period) =>
                  period.status === "cerrado" && (
                    <RowActions>
                      <RowAction icon="refresh" label={`Reabrir ${period.label}`} text="Reabrir" onClick={() => setModal({ action: "reopen", period })} />
                    </RowActions>
                  )
              : undefined
          }
        />
      )}
      {modal && <PeriodModal action={modal.action} period={modal.period} onClose={() => setModal(null)} onSaved={done} />}
    </div>
  );
};

export default Periods;
