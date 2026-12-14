import { useState } from "react";
import Button from "../../components/ui/Button/Button";
import useToast from "../../components/feadback/Toast/useToast";
import getErrorMessage from "../../utils/getErrorMessage";
import { downloadPdf, fetchPdf, printPdf } from "../sales/sales/receipt";
import "../sales/sales/receiptActions.css";

/** Comprobante de egreso de un gasto (PDF del servidor). format: "tirilla" | "carta". */
// Fase 68: los gastos Claro (GC-) tienen su comprobante en /claro/expenses
const fetchExpenseReceipt = (expense, format) => fetchPdf(`${expense.number?.startsWith("GC-") ? "/claro/expenses" : "/expenses"}/${expense.id}/receipt`, { format });

/**
 * Fase 42 · Botones del comprobante de egreso: imprimir en tirilla o carta y descargar el PDF
 * (GTO-000001.pdf). Sirven al registrar el gasto y para reimprimirlo desde su detalle.
 */
const ExpenseReceiptActions = ({ expense }) => {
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
      <p className="expense-receipt__title">
        Comprobante de egreso{expense.number?.startsWith("GC-") ? " Claro" : ""} {expense.number}
      </p>
      <div className="receipt-actions__buttons">
        <Button
          icon="printer"
          disabled={Boolean(busy)}
          onClick={() => run("tirilla", async () => printPdf(await fetchExpenseReceipt(expense, "tirilla")), "No se pudo imprimir la tirilla.")}
        >
          {busy === "tirilla" ? "Preparando…" : "Imprimir tirilla"}
        </Button>
        <Button
          variant="outline"
          icon="printer"
          disabled={Boolean(busy)}
          onClick={() => run("carta", async () => printPdf(await fetchExpenseReceipt(expense, "carta")), "No se pudo imprimir.")}
        >
          {busy === "carta" ? "Preparando…" : "Imprimir carta"}
        </Button>
        <Button
          variant="outline"
          icon="download"
          disabled={Boolean(busy)}
          onClick={() => run("pdf", async () => downloadPdf(await fetchExpenseReceipt(expense, "carta"), `${expense.number}.pdf`), "No se pudo descargar el PDF.")}
        >
          {busy === "pdf" ? "Descargando…" : "Descargar PDF"}
        </Button>
      </div>
    </div>
  );
};

export default ExpenseReceiptActions;
