import { useState } from "react";
import api from "../../../api/client";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import Field from "../../../components/forms/Field/Field";
import Modal from "../../../components/feadback/Modal/Modal";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal, stripNonDigits } from "../../../utils/validators";
import { downloadPdf, fetchPdf, printPdf } from "./receipt";
import { isFinancedMethod, paymentLabel } from "./paymentMethods";
import "./financingAct.css";

/**
 * Acta de financiamiento (Fase 61, docs/PLAN-ACTA-FINANCIAMIENTO.md): en ventas pagadas con una financiera, el botón
 * abre una ventanita con lo que ya sabe el sistema y casillas opcionales (cuotas, Claro/Libre, ICC…). Lo escrito se
 * guarda con la venta y el acta sale en carta lista para firmar. Es opcional.
 */
const financedOf = (sale) => (sale?.payments ?? []).filter((payment) => isFinancedMethod(payment.method));

export const hasFinancingAct = (sale) => Boolean(sale) && !sale.isVoided && financedOf(sale).length > 0;

const LINES = [
  ["", "Ninguna"],
  ["claro", "Claro"],
  ["libre", "Libre"],
];

const toForm = (act) => ({
  installments: act?.installments != null ? String(act.installments) : "",
  installmentvalue: act?.installmentvalue != null ? String(act.installmentvalue) : "",
  financed: act?.financed != null ? String(act.financed) : "",
  line: act?.line ?? "",
  icc: act?.icc ?? "",
  other: act?.other ?? "",
});

// Lo vacío no se manda: el acta guardada se reemplaza entera con lo que quede escrito.
const toPayload = (form) => ({
  installments: form.installments === "" ? undefined : Number(form.installments),
  installmentvalue: form.installmentvalue === "" ? undefined : Number(form.installmentvalue),
  financed: form.financed === "" ? undefined : Number(form.financed),
  line: form.line || undefined,
  icc: form.icc.trim() || undefined,
  other: form.other.trim() || undefined,
});

// payment (Fase 87.5): con varias financieras, el pago de la financiera de esta acta
const ActForm = ({ sale, act, payment, onSaved, onClose }) => {
  const toast = useToast();
  const [form, setForm] = useState(() => toForm(act));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));

  const financed = payment ? [payment] : financedOf(sale);
  const credit = financed.reduce((sum, payment) => sum + payment.amount, 0);
  // Fase 87.5: la inicial es lo que se paga hoy (el fiado de la tienda no cuenta)
  const down = sale.payments.filter((payment) => !isFinancedMethod(payment.method) && payment.method !== "credito").reduce((sum, payment) => sum + payment.amount, 0);
  const financier = [...new Set(financed.map((payment) => paymentLabel(payment.method)))].join(" / ");
  const imeis = sale.items.flatMap((item) => (item.serials ?? []).map((unit) => unit.serial)).filter(Boolean);

  const run = async (key) => {
    setBusy(key);
    setError("");
    try {
      const params = payment ? { params: { payment: payment.id } } : undefined;
      const saved = (await api.put(`/sales/${sale.id}/financing-act`, toPayload(form), params)).data?.data ?? null;
      onSaved(saved);
      const pdf = await fetchPdf(`/sales/${sale.id}/financing-act`, payment ? { payment: payment.id } : undefined);
      if (key === "print") printPdf(pdf);
      else downloadPdf(pdf, `Acta-${sale.number}${payment ? `-${paymentLabel(payment.method)}` : ""}.pdf`);
      toast.success(key === "print" ? "Acta lista para imprimir." : "Acta descargada.");
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo preparar el acta. Inténtalo de nuevo."));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="financing-act">
      <section className="financing-act__ticket" aria-label="Lo que ya sabe el sistema">
        <header>
          <span className="financing-act__badge">{financier}</span>
          <span className="financing-act__number">
            Factura <strong>{sale.number}</strong>
          </span>
        </header>
        <dl>
          <div>
            <dt>Cliente</dt>
            <dd>{sale.customer ? `${sale.customer.name}${sale.customer.document ? ` · C.C. ${sale.customer.document}` : ""}` : "Consumidor final (sale en blanco)"}</dd>
          </div>
          <div>
            <dt>Producto</dt>
            <dd>{sale.items.filter((item) => !item.gift).map((item) => item.name).join(", ")}</dd>
          </div>
          {imeis.length > 0 && (
            <div>
              <dt>IMEI</dt>
              <dd className="financing-act__mono">{imeis.join(" · ")}</dd>
            </div>
          )}
        </dl>
        <div className="financing-act__money">
          <div>
            <span>Valor del producto</span>
            <strong>{formatCurrency(sale.total + sale.surcharge)}</strong>
          </div>
          <div>
            <span>Crédito utilizado</span>
            <strong>{formatCurrency(credit)}</strong>
          </div>
          <div>
            <span>Inicial</span>
            <strong>{down > 0 ? formatCurrency(down) : "—"}</strong>
          </div>
        </div>
      </section>

      <p className="financing-act__hint">
        <Icon name="edit" /> Todo lo de abajo es opcional: lo que dejes vacío sale en blanco para llenarlo a mano.
      </p>

      <div className="financing-act__grid">
        <Field label="Número de cuotas" inputMode="numeric" maxLength={3} value={form.installments} onInput={stripNonDigits} onChange={(event) => set({ installments: event.target.value })} />
        <Field label="Valor de las cuotas" prefix="$" inputMode="decimal" maxLength={13} value={form.installmentvalue} onInput={sanitizeDecimal} onChange={(event) => set({ installmentvalue: event.target.value })} />
        <Field label="Valor financiado" prefix="$" inputMode="decimal" maxLength={13} value={form.financed} onInput={sanitizeDecimal} onChange={(event) => set({ financed: event.target.value })} />
        <div className="financing-act__line">
          <span className="financing-act__label">Categoría</span>
          <div className="financing-act__modes" role="radiogroup" aria-label="Categoría">
            {LINES.map(([value, label]) => (
              <button key={value || "none"} type="button" role="radio" aria-checked={form.line === value} className={form.line === value ? "is-active" : ""} onClick={() => set({ line: value })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <Field label="ICC (SIM)" maxLength={40} value={form.icc} onChange={(event) => set({ icc: event.target.value })} />
        <Field label="Otro (cuál)" maxLength={100} value={form.other} onChange={(event) => set({ other: event.target.value })} />
      </div>

      {error && (
        <p className="financing-act__error" role="alert">
          {error}
        </p>
      )}

      <FormActions>
        <Button variant="outline" disabled={Boolean(busy)} onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="outline" icon="download" disabled={Boolean(busy)} onClick={() => run("download")}>
          {busy === "download" ? "Preparando…" : "Descargar PDF"}
        </Button>
        <Button icon="printer" disabled={Boolean(busy)} onClick={() => run("print")}>
          {busy === "print" ? "Preparando…" : "Imprimir acta"}
        </Button>
      </FormActions>
    </div>
  );
};

/** Fase 87.5: lo escrito del acta de una financiera o, si no hay, sus cuotas de la venta. */
const actOfPayment = (sale, payment, saved) =>
  saved?.[payment.id] ?? sale.financingAct?.payments?.[payment.id] ?? { installments: payment.installments, installmentvalue: payment.installmentValue };

/**
 * El botón «Acta de financiamiento» (solo si la venta se pagó con una financiera) y su ventanita. Fase 87.5: con
 * varias financieras (cada una con sus cuotas), un botón por financiera.
 */
const FinancingActButton = ({ sale }) => {
  const [open, setOpen] = useState(null);
  const [act, setAct] = useState(sale?.financingAct ?? null);
  const [byPayment, setByPayment] = useState({});
  if (!hasFinancingAct(sale)) return null;
  const perPayment = financedOf(sale).filter((payment) => Number(payment.installments) > 0);
  const choices = perPayment.length > 1 ? perPayment : [null];
  const current = open === null ? undefined : choices.find((payment) => (payment?.id ?? 0) === open);
  return (
    <>
      {choices.map((payment) => (
        <Button key={payment?.id ?? 0} variant="outline" icon="ticket" className="financing-act__trigger" onClick={() => setOpen(payment?.id ?? 0)}>
          {payment ? `Acta ${paymentLabel(payment.method)}` : "Acta de financiamiento"}
        </Button>
      ))}
      <Modal
        icon="ticket"
        open={current !== undefined}
        title={current ? `Acta de financiamiento · ${paymentLabel(current.method)}` : "Acta de financiamiento"}
        subtitle="Opcional · sale en carta, lista para firmar."
        onClose={() => setOpen(null)}
      >
        {current !== undefined && (
          <ActForm
            sale={sale}
            payment={current}
            act={current ? actOfPayment(sale, current, byPayment) : act}
            onSaved={(saved) => (current ? setByPayment((value) => ({ ...value, [current.id]: saved })) : setAct(saved))}
            onClose={() => setOpen(null)}
          />
        )}
      </Modal>
    </>
  );
};

export default FinancingActButton;
