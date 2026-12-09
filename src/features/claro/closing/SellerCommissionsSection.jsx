import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import usePermissions from "../../auth/usePermissions";
import { claroApi, CONCEPT_LABELS, LEGALIZATION_LABELS, LINE_LABELS, SELLER_CONCEPT_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { DoneView, PrintButtons } from "../inventory/shared";
import { formatDateTime, personName } from "../inventory/format";
import { CashSource, MonthField } from "./closingShared";
import { monthName, thisMonth } from "./month";

const MODES = [
  { value: "fijo", label: "Valor fijo por venta" },
  { value: "porcentaje", label: "% de lo que paga Claro" },
];

const ruleText = (line) =>
  line.sellermode === "porcentaje" ? `${line.sellervalue} % de ${formatCurrency(line.expectedincome)}` : line.sellermode === "fijo" ? "Valor fijo" : "Sin regla";
const lineName = (line) => (line.concept === "linea" ? LINE_LABELS[line.linekind] ?? "Línea" : line.concept === "recarga" ? "Recarga" : `${CONCEPT_LABELS[line.concept]} ${line.name ?? ""}`.trim());

/** Cuánto gana el asesor por Claro, por concepto. Lo ya vendido conserva la regla con la que se vendió. */
const RulesPanel = ({ data, canEdit, onSaved }) => {
  const [rules, setRules] = useState(() => data.rules.map((rule) => ({ ...rule, value: String(rule.value) })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const change = (concept, changes) => setRules((current) => current.map((rule) => (rule.concept === concept ? { ...rule, ...changes } : rule)));

  const save = async (event) => {
    event.preventDefault();
    if (rules.some((rule) => rule.mode === "porcentaje" && Number(rule.value) > 100)) return setError("El porcentaje va de 0 a 100.");
    setBusy(true);
    setError("");
    try {
      onSaved(await claroApi.saveSellerRules(rules.map((rule) => ({ concept: rule.concept, mode: rule.mode, value: Number(rule.value || 0) }))));
      toast.success("Reglas guardadas. Lo ya vendido conserva su regla.");
    } catch (err) {
      setError(getErrorMessage(err, "No se pudieron guardar las reglas."));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-panel" onSubmit={save}>
      <div className="claro-panel__header">
        <div>
          <h3 className="claro-panel__title">Cuánto gana el asesor por Claro</h3>
          <p className="claro-panel__text">
            Aparte de las comisiones del negocio normal. {data.promoterToSeller ? "El incentivo promotor de la marca (HONOR) también es para el asesor." : "El incentivo promotor de la marca no es para el asesor (Ajustes)."}
          </p>
        </div>
      </div>
      <div className="claro-seller-rules">
        {rules.map((rule) => (
          <div key={rule.concept} className="claro-seller-rule">
            <strong>{SELLER_CONCEPT_LABELS[rule.concept]}</strong>
            <Select label="Cómo se paga" options={MODES} value={rule.mode} disabled={!canEdit} onChange={(event) => change(rule.concept, { mode: event.target.value })} />
            <Field
              label={rule.mode === "porcentaje" ? "Porcentaje" : "Valor"}
              prefix={rule.mode === "porcentaje" ? "%" : "$"}
              inputMode="decimal"
              maxLength={12}
              disabled={!canEdit}
              value={rule.value}
              onChange={(event) => change(rule.concept, { value: event.target.value.replace(/[^\d.]/g, "") })}
            />
          </div>
        ))}
      </div>
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      {canEdit && (
        <div className="claro-form__actions claro-form__actions--start">
          <Button type="submit" icon="check" disabled={busy}>
            {busy ? "Guardando…" : "Guardar reglas"}
          </Button>
        </div>
      )}
    </form>
  );
};

/** Pagar lo elegido a un asesor, de una caja abierta o por fuera. */
const PayForm = ({ month, seller, ids, amount, onPaid, onClose }) => {
  const [cash, setCash] = useState({ source: "caja", idsession: "" });
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (cash.source === "caja" && !cash.idsession) return setError("Elige la caja de donde sale el efectivo.");
    setBusy(true);
    setError("");
    try {
      onPaid(
        await claroApi.paySeller({
          iduser: seller.iduser,
          month,
          ids,
          source: cash.source,
          ...(cash.source === "caja" && { idsession: Number(cash.idsession) }),
          notes: notes.trim() || null,
        })
      );
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo registrar el pago."));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <p className="claro-cell">
        <strong>
          {seller.name} · {formatCurrency(amount)}
        </strong>
        <small>
          {ids.length} {ids.length === 1 ? "línea" : "líneas"} de {monthName(month)}
        </small>
      </p>
      <CashSource value={cash} onChange={setCash} />
      <Field label="Nota (opcional)" maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} />
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="wallet" disabled={busy}>
          {busy ? "Pagando…" : `Pagar ${formatCurrency(amount)}`}
        </Button>
      </FormActions>
    </form>
  );
};

/** Un asesor: lo pendiente y lo pagado del mes, con las líneas para elegir qué pagar. */
const SellerCard = ({ seller, canPay, closed, onPay }) => {
  const pendingLines = seller.lines.filter((line) => !line.payout);
  const [picked, setPicked] = useState(() => new Set(pendingLines.map((line) => line.id)));
  const [open, setOpen] = useState(false);
  const toggle = (id) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const chosen = pendingLines.filter((line) => picked.has(line.id));
  const amount = chosen.reduce((total, line) => total + Math.round(line.commission * 100), 0) / 100;

  return (
    <li className="claro-seller">
      <div className="claro-seller__head">
        <span className="claro-cell">
          <strong>{seller.name}</strong>
          <small>
            {seller.lines.length} {seller.lines.length === 1 ? "línea Claro" : "líneas Claro"} con comisión
          </small>
        </span>
        <span className="claro-seller__money">
          <span>
            Pendiente <strong>{formatCurrency(seller.pending)}</strong>
          </span>
          <span>
            Pagado <strong>{formatCurrency(seller.paid)}</strong>
          </span>
        </span>
        <div className="claro-panel__actions">
          <Button variant="outline" icon="chevron" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? "Ocultar" : "Ver líneas"}
          </Button>
          {canPay && closed && chosen.length > 0 && (
            <Button icon="wallet" onClick={() => onPay(seller, chosen.map((line) => line.id), amount)}>
              Pagar {formatCurrency(amount)}
            </Button>
          )}
        </div>
      </div>
      {open && (
        <ul className="claro-seller__lines">
          {seller.lines.map((line) => (
            <li key={line.id} className={line.payout ? "is-paid" : undefined}>
              {canPay && closed && !line.payout ? (
                <input type="checkbox" aria-label={`Pagar la línea de ${line.sale}`} checked={picked.has(line.id)} onChange={() => toggle(line.id)} />
              ) : (
                <span className="claro-seller__dot" aria-hidden="true" />
              )}
              <span className="claro-cell">
                <strong>{lineName(line)}</strong>
                <small>
                  {line.sale} · {formatDateTime(line.date)} · {line.codes || line.phonenumber || "—"} · Legalización {LEGALIZATION_LABELS[line.legalization]?.toLowerCase()}
                </small>
              </span>
              <span className="claro-cell claro-cell--end">
                <strong>{formatCurrency(line.commission)}</strong>
                <small>
                  {ruleText(line)}
                  {line.promoter > 0 ? ` + promotor ${formatCurrency(line.promoter)}` : ""}
                  {line.payout ? ` · pagada en ${line.payout.number}` : ""}
                </small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

/**
 * Claro → Comisiones de asesores (C4): las reglas, lo que se le debe a cada asesor por Claro en el mes y su pago con
 * comprobante. Solo se paga cuando el mes está cerrado (antes el acelerador y el extra son provisionales).
 */
const SellerCommissionsSection = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canSettle = can("claro.settle");
  const [month, setMonth] = useState(thisMonth);
  const [paying, setPaying] = useState(null); // { seller, ids, amount }
  const [paid, setPaid] = useState(null);

  const rules = useLoad(() => claroApi.sellerRules(), [], "No se pudieron cargar las reglas.");
  const list = useLoad(() => claroApi.sellerCommissions({ month }), [month], "No se pudieron cargar las comisiones.");
  const payouts = useLoad(() => claroApi.payouts({ month }), [month], "No se pudieron cargar los pagos.");

  const renderSellers = () => {
    const state = <SectionState loading={list.loading && !list.data} error={list.error} onRetry={list.reload} label="lista de comisiones" />;
    if ((list.loading && !list.data) || list.error) return state;
    if (list.data.sellers.length === 0) {
      return <StateMessage icon="wallet" title={`Sin comisiones Claro en ${monthName(month)}`} text="Las comisiones salen de las reglas de arriba y de lo vendido en el mes." />;
    }
    return (
      <ul className="claro-sellers" key={month}>
        {list.data.sellers.map((seller) => (
          <SellerCard key={`${seller.iduser}-${seller.pending}`} seller={seller} canPay={canSettle} closed={list.data.closed} onPay={(who, ids, amount) => setPaying({ seller: who, ids, amount })} />
        ))}
      </ul>
    );
  };

  return (
    <div className="claro-stack">
      <div className="claro-toolbar">
        <MonthField value={month} onChange={setMonth} />
      </div>
      {rules.data && <RulesPanel key={JSON.stringify(rules.data)} data={rules.data} canEdit={canSettle} onSaved={() => rules.reload({ silent: true })} />}
      {list.data && !list.data.closed && (
        <p className="claro-warning">
          {monthName(month)} no está cerrado: estas comisiones son provisionales y todavía no se pagan. Ciérralo en «Metas y cierre».
        </p>
      )}
      {renderSellers()}

      {payouts.data?.length > 0 && (
        <section className="claro-panel" aria-label="Pagos del mes">
          <h3 className="claro-panel__title">Pagos de {monthName(month)}</h3>
          <ul className="claro-payouts">
            {payouts.data.map((payout) => (
              <li key={payout.id}>
                <span className="claro-cell">
                  <strong>
                    {payout.number} · {personName(payout.seller)}
                  </strong>
                  <small>
                    {formatDateTime(payout.createdat)} · {payout.items} líneas · {payout.source === "caja" ? "de la caja" : "por fuera de la caja"}
                  </small>
                </span>
                <strong>{formatCurrency(payout.amount)}</strong>
                <PrintButtons kind="seller-payouts" id={payout.id} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <Modal open={Boolean(paying)} title="Pagar comisiones Claro" subtitle={monthName(month)} icon="wallet" size="wide" onClose={() => setPaying(null)}>
        {paying && (
          <PayForm
            month={month}
            {...paying}
            onClose={() => setPaying(null)}
            onPaid={(payout) => {
              setPaying(null);
              setPaid(payout);
              toast.success(`Pago ${payout.number} registrado.`);
              list.reload({ silent: true });
              payouts.reload({ silent: true });
            }}
          />
        )}
      </Modal>
      <Modal open={Boolean(paid)} title="Pago registrado" icon="check" onClose={() => setPaid(null)}>
        {paid && (
          <DoneView
            title="Pago de comisiones Claro"
            number={paid.number}
            lines={[`${personName(paid.seller)} · ${formatCurrency(paid.amount)}`, `${paid.lines.length} líneas de ${monthName(paid.month)}`, paid.source === "caja" ? "Salió de la caja como retiro del turno." : "Por fuera de la caja."]}
            kind="seller-payouts"
            id={paid.id}
            onClose={() => setPaid(null)}
          />
        )}
      </Modal>
    </div>
  );
};

export default SellerCommissionsSection;
