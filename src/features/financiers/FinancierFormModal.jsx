import { useState } from "react";
import Modal from "../../components/feadback/Modal/Modal";
import Button from "../../components/ui/Button/Button";
import Icon from "../../components/ui/Icon/Icon";
import Field from "../../components/forms/Field/Field";
import { FormActions, FormLayout, FormSection } from "../../components/forms/FormLayout/FormLayout";
import getErrorMessage from "../../utils/getErrorMessage";
import { formatCurrency } from "../../utils/money";
import { sanitizeDecimal, stripNonDigits } from "../../utils/validators";
import { saveFinancier } from "./financiersApi";
import "./financiers.css";

const cents = (value) => Math.round(Number(value || 0) * 100);
const EXAMPLE_PRICE = 1000000;

const toForm = (financier) => ({
  name: financier?.name ?? "",
  nit: financier?.nit ?? "",
  contact: financier?.contact ?? "",
  phone: financier?.phone ?? "",
  notes: financier?.notes ?? "",
  surchargepercent: financier ? String(financier.surchargepercent ?? 0) : "",
  rates: (financier?.installmentrates ?? []).map((rate) => ({ installments: String(rate.installments), percent: String(rate.percent) })),
  mindownpercent: financier && Number(financier.mindownpercent) > 0 ? String(financier.mindownpercent) : "",
  mindownamount: financier && Number(financier.mindownamount) > 0 ? String(financier.mindownamount) : "",
  feepercent: financier && Number(financier.feepercent) > 0 ? String(financier.feepercent) : "",
  feefixed: financier && Number(financier.feefixed) > 0 ? String(financier.feefixed) : "",
  paydays: financier ? String(financier.paydays ?? 0) : "",
  storefee: financier && Number(financier.storefee) > 0 ? String(financier.storefee) : "",
});

const badPercent = (value) => value !== "" && !(Number(value) >= 0 && Number(value) <= 100);

const problemOf = (form) => {
  if (form.name.trim().length < 2) return "Escribe el nombre de la financiera.";
  if (badPercent(form.surchargepercent)) return "El % de recargo va de 0 a 100.";
  const counts = form.rates.map((rate) => Number(rate.installments));
  if (form.rates.some((rate) => !(Number(rate.installments) >= 1) || rate.percent === "" || badPercent(rate.percent))) return "En el recargo según cuotas, escribe las cuotas y su % (0 a 100).";
  if (new Set(counts).size !== counts.length) return "En el recargo según cuotas hay un número de cuotas repetido.";
  if (badPercent(form.mindownpercent) || badPercent(form.feepercent)) return "Los porcentajes van de 0 a 100.";
  if (form.paydays !== "" && !(Number(form.paydays) >= 0 && Number(form.paydays) <= 365)) return "Los días para consignar van de 0 a 365.";
  return "";
};

const toPayload = (form) => ({
  name: form.name.trim(),
  nit: form.nit.trim(),
  contact: form.contact.trim(),
  phone: form.phone.trim(),
  notes: form.notes.trim(),
  surchargepercent: Number(form.surchargepercent || 0),
  installmentrates: form.rates.map((rate) => ({ installments: Number(rate.installments), percent: Number(rate.percent) })),
  mindownpercent: Number(form.mindownpercent || 0),
  mindownamount: Number(form.mindownamount || 0),
  feepercent: Number(form.feepercent || 0),
  feefixed: Number(form.feefixed || 0),
  paydays: Number(form.paydays || 0),
  storefee: Number(form.storefee || 0),
});

/** Un ejemplo con un celular de $1.000.000: lo que ve el cliente y lo que le llega a la tienda. */
const Example = ({ form }) => {
  const rates = form.rates.filter((rate) => Number(rate.installments) >= 1 && rate.percent !== "").sort((a, b) => Number(a.installments) - Number(b.installments));
  const rate = rates[rates.length - 1];
  const percent = rate ? Number(rate.percent) : Number(form.surchargepercent || 0);
  const price = cents(EXAMPLE_PRICE);
  const surcharge = Math.round((price * percent) / 100);
  const down = Math.max(Math.round((price * Number(form.mindownpercent || 0)) / 100), cents(form.mindownamount));
  const storeFee = cents(form.storefee);
  const lent = price + storeFee + surcharge - down;
  const fee = Math.round((lent * Number(form.feepercent || 0)) / 100) + cents(form.feefixed);
  const days = Number(form.paydays || 0);
  const row = (label, value, tone) => (
    <div className={tone ? `financier-example__row financier-example__row--${tone}` : "financier-example__row"}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
  return (
    <aside className="financier-example" aria-label="Ejemplo">
      <p className="financier-example__title">
        <Icon name="calculator" /> Así queda un celular de {formatCurrency(EXAMPLE_PRICE)}
        {rate ? ` a ${rate.installments} cuotas` : ""}
      </p>
      <dl>
        {storeFee > 0 && row("Cobro de la tienda (ganancia)", `+ ${formatCurrency(storeFee / 100)}`, "gain")}
        {row("Recargo al cliente", `${formatCurrency(surcharge / 100)} (${percent.toLocaleString("es-CO")} %)`)}
        {row("Cuota inicial mínima", down > 0 ? formatCurrency(down / 100) : "Sin mínimo")}
        {row("La financiera presta", formatCurrency(lent / 100))}
        {row("Comisión a la tienda", fee > 0 ? `− ${formatCurrency(fee / 100)}` : "Sin comisión", fee > 0 ? "minus" : "")}
        {row(days > 0 ? `Le consigna a la tienda en ${days} ${days === 1 ? "día" : "días"}` : "Le consigna a la tienda", formatCurrency((lent - fee) / 100), "total")}
      </dl>
      <p className="financier-example__note">El cliente no ve la comisión: es un gasto de la tienda y resta en la utilidad neta.</p>
    </aside>
  );
};

/** Crear o editar una financiera (Fase 85). financier null = nueva. onSaved({ data, message }). */
const FinancierFormModal = ({ open, financier, onClose, onSaved }) => (
  <Modal open={open} size="xl" icon="wallet" title={financier ? `Editar ${financier.name}` : "Nueva financiera"} subtitle="Sus datos, lo que paga el cliente y lo que le llega a la tienda" onClose={onClose}>
    {open && <FinancierForm key={financier?.id ?? "nueva"} financier={financier} onCancel={onClose} onSaved={onSaved} />}
  </Modal>
);

const FinancierForm = ({ financier, onCancel, onSaved }) => {
  const [form, setForm] = useState(() => toForm(financier));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const setRate = (index, changes) => set({ rates: form.rates.map((rate, position) => (position === index ? { ...rate, ...changes } : rate)) });

  const submit = async (event) => {
    event.preventDefault();
    const problem = problemOf(form);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      onSaved(await saveFinancier(financier?.id, toPayload(form)));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar la financiera."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormLayout onSubmit={submit} error={error}>
      <div className="financier-form">
        <div className="financier-form__main">
          <FormSection icon="wallet" title="Datos" description="Cómo se llama y con quién se habla.">
            <Field label="Nombre" required maxLength={40} placeholder="Ej: Addi" data-autofocus value={form.name} onChange={(event) => set({ name: event.target.value })} />
            <div className="form-layout__row">
              <Field label="NIT" maxLength={30} placeholder="Opcional" value={form.nit} onChange={(event) => set({ nit: event.target.value })} />
              <Field label="Teléfono" maxLength={30} inputMode="tel" placeholder="Opcional" value={form.phone} onChange={(event) => set({ phone: event.target.value })} />
            </div>
            <Field label="Contacto (asesor)" maxLength={120} placeholder="Opcional" value={form.contact} onChange={(event) => set({ contact: event.target.value })} />
          </FormSection>

          <FormSection icon="users" title="Lo que paga el cliente" description="El recargo va sobre el precio y no es ganancia. Al vender, el % sale solo según las cuotas.">
            <Field
              label="% de recargo"
              inputMode="decimal"
              maxLength={6}
              placeholder="0"
              hint={form.rates.length > 0 ? "Se usa si no hay tabla de cuotas." : "El mismo % para cualquier número de cuotas."}
              onInput={sanitizeDecimal}
              value={form.surchargepercent}
              onChange={(event) => set({ surchargepercent: event.target.value })}
            />
            <div className="financier-rates">
              <p className="financier-rates__title">
                Recargo según cuotas <small>Opcional · si la llenas, solo se puede vender a esas cuotas</small>
              </p>
              {form.rates.map((rate, index) => (
                <div className="financier-rates__row" key={index}>
                  <Field label="Cuotas" inputMode="numeric" maxLength={3} placeholder="6" onInput={stripNonDigits} value={rate.installments} onChange={(event) => setRate(index, { installments: event.target.value })} />
                  <Field label="% recargo" inputMode="decimal" maxLength={6} placeholder="10" onInput={sanitizeDecimal} value={rate.percent} onChange={(event) => setRate(index, { percent: event.target.value })} />
                  <button type="button" className="financier-rates__remove" aria-label={`Quitar ${rate.installments || "el plazo"} cuotas`} onClick={() => set({ rates: form.rates.filter((_, position) => position !== index) })}>
                    <Icon name="trash" />
                  </button>
                </div>
              ))}
              <Button variant="outline" icon="plus" onClick={() => set({ rates: [...form.rates, { installments: "", percent: "" }] })}>
                Agregar un plazo
              </Button>
            </div>
            <Field
              label="Cobro de la tienda"
              prefix="$"
              inputMode="decimal"
              maxLength={12}
              placeholder="0"
              hint="Opcional · lo que la tienda le cobra de más al cliente. Sí es ganancia: suma a la venta y a la utilidad. Sale solo al vender y se puede cambiar."
              onInput={sanitizeDecimal}
              value={form.storefee}
              onChange={(event) => set({ storefee: event.target.value })}
            />
            <div className="form-layout__row">
              <Field label="Cuota inicial mínima (%)" inputMode="decimal" maxLength={6} placeholder="0" hint="Del precio" onInput={sanitizeDecimal} value={form.mindownpercent} onChange={(event) => set({ mindownpercent: event.target.value })} />
              <Field label="Cuota inicial mínima ($)" prefix="$" inputMode="decimal" maxLength={12} placeholder="0" hint="Se exige la mayor de las dos" onInput={sanitizeDecimal} value={form.mindownamount} onChange={(event) => set({ mindownamount: event.target.value })} />
            </div>
          </FormSection>

          <FormSection icon="store" title="Lo que le llega a la tienda" description="Opcional: si no lo sabes o la financiera no te cobra nada, déjalo en 0 y todo funciona igual.">
            <div className="financier-help">
              <p>
                <strong>Comisión:</strong> algunas financieras no le consignan a la tienda todo lo que prestaron: se quedan con una parte por cada venta. Ejemplo: presta 00.000, cobra 3 % y le llegan 73.000. Esa diferencia es un gasto de la tienda y el sistema la resta en la utilidad neta. El cliente no la ve.
              </p>
              <p>
                <strong>Días para consignar:</strong> cuántos días tarda la financiera en pasarle la plata a la tienda después de la venta. Sirve para la pestaña «Por recibir»: muestra lo que te deben y avisa en rojo lo que ya se pasó de la fecha.
              </p>
            </div>
            <div className="form-layout__row">
              <Field label="Comisión (%)" inputMode="decimal" maxLength={6} placeholder="0" hint="De lo que presta · 0 si no cobra" onInput={sanitizeDecimal} value={form.feepercent} onChange={(event) => set({ feepercent: event.target.value })} />
              <Field label="Comisión fija por venta" prefix="$" inputMode="decimal" maxLength={12} placeholder="0" onInput={sanitizeDecimal} value={form.feefixed} onChange={(event) => set({ feefixed: event.target.value })} />
            </div>
            <Field label="Días para consignar" inputMode="numeric" maxLength={3} placeholder="0" hint="Después de esos días, lo que no ha llegado sale como vencido." onInput={stripNonDigits} value={form.paydays} onChange={(event) => set({ paydays: event.target.value })} />
            <Field label="Notas" maxLength={255} placeholder="Ej: consigna los martes a Bancolombia" value={form.notes} onChange={(event) => set({ notes: event.target.value })} />
          </FormSection>
        </div>
        <Example form={form} />
      </div>
      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : financier ? "Guardar cambios" : "Crear financiera"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

export default FinancierFormModal;
