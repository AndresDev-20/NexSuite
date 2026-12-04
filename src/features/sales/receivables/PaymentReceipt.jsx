import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Modal from "../../../components/feadback/Modal/Modal";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { downloadPdf, fetchPdf, printPdf } from "../sales/receipt";
import { getMethodLabel } from "./useReceivables";
import useActiveBranch from "../../branches/useActiveBranch";
import "../sales/receiptActions.css";
import "./paymentReceipt.css";

/**
 * Fase 62 (docs/PLAN-COMPROBANTE-ABONOS.md): comprobante del abono (debía antes, abonó, queda debiendo y a qué se
 * aplicó) y estado de cuenta del cliente, en tirilla o carta. Salen al registrar el abono y para reimprimir.
 */
const numberOf = (id) => String(id).padStart(6, "0");
// idbranch: la sucursal activa (su logo, nombre y NIT en el estado de cuenta y en los abonos de antes)
const paymentPdf = (id, idbranch) => (format) => fetchPdf(`/receivables/payments/${id}/receipt`, { format, ...(idbranch && { idbranch }) });
const statementPdf = (customerId, idbranch) => (format) => fetchPdf(`/receivables/customers/${customerId}/statement`, { format, ...(idbranch && { idbranch }) });

/** Imprimir tirilla / carta y descargar el PDF (carta). fetcher(format) trae el PDF. */
const PdfActions = ({ title, fetcher, fileName, primary = true }) => {
  const toast = useToast();
  const [busy, setBusy] = useState("");

  const run = async (key, action, fallback) => {
    setBusy(key);
    try {
      await action();
    } catch (error) {
      toast.error(getErrorMessage(error, fallback));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="receipt-actions">
      <p className="payment-receipt__title">{title}</p>
      <div className="receipt-actions__buttons">
        <Button variant={primary ? "primary" : "outline"} icon="printer" disabled={Boolean(busy)} onClick={() => run("tirilla", async () => printPdf(await fetcher("tirilla")), "No se pudo imprimir la tirilla.")}>
          {busy === "tirilla" ? "Preparando…" : "Imprimir tirilla"}
        </Button>
        <Button variant="outline" icon="printer" disabled={Boolean(busy)} onClick={() => run("carta", async () => printPdf(await fetcher("carta")), "No se pudo imprimir.")}>
          {busy === "carta" ? "Preparando…" : "Imprimir carta"}
        </Button>
        <Button variant="outline" icon="download" disabled={Boolean(busy)} onClick={() => run("pdf", async () => downloadPdf(await fetcher("carta"), fileName), "No se pudo descargar el PDF.")}>
          {busy === "pdf" ? "Descargando…" : "Descargar PDF"}
        </Button>
      </div>
    </div>
  );
};

/**
 * Comprobante de un abono: recién registrado (fresh, con lo que queda debiendo) o para reimprimir.
 * receipt: { payment, customer: { id, name }, owed?, fresh? } o null (cerrado).
 */
export const PaymentReceiptModal = ({ receipt, onClose }) => {
  const { activeBranchId } = useActiveBranch();
  const payment = receipt?.payment;
  const cancelled = payment?.status === "anulado";
  return (
    <Modal
      icon="printer"
      open={Boolean(receipt)}
      title={receipt?.fresh ? "Abono registrado" : `Abono N° ${payment ? numberOf(payment.id) : ""}`}
      subtitle={receipt ? `${receipt.customer.name}${cancelled ? " · ANULADO" : ""}` : undefined}
      onClose={onClose}
    >
      {receipt && (
        <div className="payment-receipt">
          <div className="payment-receipt__figures">
            <div>
              <span>Abonó</span>
              <strong>{formatCurrency(payment.amount)}</strong>
              <small>{getMethodLabel(payment.method)}</small>
            </div>
            {receipt.fresh && (
              <div className={receipt.owed > 0 ? "is-owed" : "is-clear"}>
                <span>Queda debiendo</span>
                <strong>{formatCurrency(receipt.owed)}</strong>
                <small>{receipt.owed > 0 ? "Sale en el comprobante" : "¡Quedó a paz y salvo!"}</small>
              </div>
            )}
          </div>
          <PdfActions title={`Comprobante del abono N° ${numberOf(payment.id)}`} fetcher={paymentPdf(payment.id, activeBranchId)} fileName={`Abono-${numberOf(payment.id)}.pdf`} />
          {receipt.fresh && receipt.owed > 0 && (
            <PdfActions title="Estado de cuenta (lo que debe hoy)" fetcher={statementPdf(receipt.customer.id, activeBranchId)} fileName={`Estado-de-cuenta-${receipt.customer.name}.pdf`} primary={false} />
          )}
          <FormActions>
            <Button variant="outline" onClick={onClose}>
              Listo
            </Button>
          </FormActions>
        </div>
      )}
    </Modal>
  );
};

/** Estado de cuenta del cliente para imprimir. customer: { id, name } o null (cerrado). */
export const StatementModal = ({ customer, onClose }) => {
  const { activeBranchId } = useActiveBranch();
  return (
    <Modal icon="printer" open={Boolean(customer)} title="Imprimir estado de cuenta" subtitle={customer ? `${customer.name} · lo que debe hoy, deuda por deuda` : undefined} onClose={onClose}>
      {customer && (
        <div className="payment-receipt">
          <PdfActions title="Estado de cuenta" fetcher={statementPdf(customer.id, activeBranchId)} fileName={`Estado-de-cuenta-${customer.name}.pdf`} />
          <FormActions>
            <Button variant="outline" onClick={onClose}>
              Cerrar
            </Button>
          </FormActions>
        </div>
      )}
    </Modal>
  );
};
