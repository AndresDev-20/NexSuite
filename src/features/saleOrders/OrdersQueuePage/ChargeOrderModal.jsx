import useToast from "../../../components/feadback/Toast/useToast";
import { useEffect, useMemo, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Modal from "../../../components/feadback/Modal/Modal";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import { pickSession, rememberSession, sessionOptions } from "../../sales/sales/useOpenRegisters";
import { newSaleKey } from "../../sales/sales/useSales";
import { isFinancedMethod, paymentLabel, takesSurcharge, usePaymentMethods } from "../../sales/sales/paymentMethods";
import { FinancierRow, isMultiFinance, MultiFinanceSummary, multiFinanceOf, multiFinancePayload, multiFinanceProblems } from "../../sales/sales/MultiFinance";
import MethodPicker from "../../sales/sales/MethodPicker";
import { emptyPlan, planPayload, planProblems } from "../../sales/sales/InstallmentsEditor";
import { CreditPanel, buildPayments, creditAccess, downProblems, emptyDown } from "../../sales/sales/downPayment";
import usePermissions from "../../auth/usePermissions";
import NewCustomerButton from "../../sales/customers/NewCustomerButton";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import UnitPickerModal from "../../sales/PosPage/UnitPickerModal";
import { GiftLines, LoyaltyNotice, OfferBadge, OffersSummary, RaffleNotice } from "../../sales/offers/cartOffers";
import { giftLinesOf, useCartOffers } from "../../sales/offers/cartOffersLogic";
import { IMEI_NEEDS_CUSTOMER, countPhones } from "../../sales/sales/imeiCustomer";
import { FinancePanel, PaymentAmountField, financeInstallmentsPayload, financeInstallmentsProblems, financeRulesProblems, financePayments, RealSurchargeNote, overProblem, realSurchargeOf } from "../../sales/sales/surcharge";

const cents = (value) => Math.round(Number(value || 0) * 100);
const pesos = (value) => value / 100;
const emptyPayment = (method = "efectivo", amount = "") => ({ key: newSaleKey(), method, amount, received: "", reference: "" });

/**
 * Fase 60: el descuento al cobrar. Si el vendedor ya dio descuento, llega puesto y no se cambia; si llega en cero,
 * quien tiene «Dar descuentos» puede darlo al total, en pesos o en %, con motivo opcional.
 */
const ChargeDiscount = ({ order, base, discount, canDiscount, onChange }) => {
  const sellerDiscount = order.discountTotal > 0;
  if (sellerDiscount) {
    return (
      <section className="charge-discount charge-discount--seller" aria-label="Descuento">
        <span className="charge-discount__icon" aria-hidden="true">
          <Icon name="lock" />
        </span>
        <div className="charge-discount__text">
          <strong>
            Descuento del vendedor <span className="charge-discount__amount">− {formatCurrency(order.discountTotal)}</span>
          </strong>
          <span>
            Ya viene en el pedido{order.discountReason ? ` · ${order.discountReason}` : ""}. No se cambia al cobrar: si no estás de acuerdo, rechaza el pedido.
          </span>
        </div>
      </section>
    );
  }
  if (!canDiscount) return null;

  const { open, mode, value, reason, amount } = discount;
  const set = (changes) => onChange({ ...discount, ...changes });
  if (!open) {
    return (
      <button type="button" className="charge-discount__open" onClick={() => set({ open: true })}>
        <span className="charge-discount__icon" aria-hidden="true">
          <Icon name="ticket" />
        </span>
        <span className="charge-discount__text">
          <strong>Dar descuento</strong>
          <span>Opcional · el pedido llegó sin descuento del vendedor</span>
        </span>
        <Icon name="plus" className="charge-discount__plus" />
      </button>
    );
  }
  const after = Math.max(base - amount, 0);
  return (
    <section className={`charge-discount charge-discount--open${amount > 0 ? " charge-discount--active" : ""}`} aria-label="Dar descuento">
      <header className="charge-discount__head">
        <span className="charge-discount__icon" aria-hidden="true">
          <Icon name="ticket" />
        </span>
        <div className="charge-discount__text">
          <strong>Dar descuento</strong>
          <span>Al total del pedido. Queda en la factura como «Descuento en caja».</span>
        </div>
        <button type="button" className="charge-discount__close" aria-label="Quitar el descuento" title="Quitar el descuento" onClick={() => onChange(emptyDiscount())}>
          <Icon name="x" />
        </button>
      </header>
      <div className="charge-discount__row">
        <div className="charge-discount__modes" role="radiogroup" aria-label="Descontar en">
          {[
            ["$", "Pesos"],
            ["%", "Porcentaje"],
          ].map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={mode === key} aria-label={label} className={mode === key ? "is-active" : ""} onClick={() => set({ mode: key, value: "" })}>
              {key}
            </button>
          ))}
        </div>
        <Field
          label={mode === "%" ? "Porcentaje" : "Valor"}
          prefix={mode === "$" ? "$" : undefined}
          endAdornment={mode === "%" ? <span className="charge-discount__suffix" aria-hidden="true">%</span> : undefined}
          inputMode="decimal"
          autoComplete="off"
          maxLength={mode === "%" ? 5 : 13}
          value={value}
          autoFocus
          onInput={sanitizeDecimal}
          onChange={(event) => set({ value: event.target.value })}
        />
        <Field label="Motivo (opcional)" maxLength={255} value={reason} placeholder="Ej: cliente frecuente" onChange={(event) => set({ reason: event.target.value })} />
      </div>
      {amount > 0 && (
        <p className="charge-discount__preview">
          <span>
            Total <s>{formatCurrency(pesos(base))}</s>
          </span>
          <Icon name="arrowLeft" className="charge-discount__arrow" />
          <strong>{formatCurrency(pesos(after))}</strong>
          <span className="charge-discount__saving">Ahorra {formatCurrency(pesos(amount))}</span>
        </p>
      )}
    </section>
  );
};

const emptyDiscount = () => ({ open: false, mode: "$", value: "", reason: "", amount: 0 });

/** Lo que vale el descuento en centavos (en % se redondea al peso). */
const discountCents = (discount, base) => {
  if (!discount.open || discount.value === "") return 0;
  if (discount.mode === "%") return Math.round((base * Number(discount.value)) / 100 / 100) * 100;
  return cents(discount.value);
};

/** Contenido del cobro (solo existe mientras el modal está abierto). */
const ChargeForm = ({ order, sessions, me, customers, canReadCustomers, onCustomerCreated, onCancel, onCharge }) => {
  const toast = useToast();
  // Solo las cajas abiertas de la sucursal del pedido
  const branchSessions = sessions.filter((session) => session.branchId === order.branchId);
  const [sessionId, setSessionId] = useState(() => String(pickSession(branchSessions, me)?.id ?? ""));
  const [customerId, setCustomerId] = useState("");
  const [payments, setPayments] = useState([emptyPayment()]);
  const [multiPercent, setMultiPercent] = useState(""); // Fase 87.6: % de la venta con varias financieras
  const [notes, setNotes] = useState("");
  // Hasta cuándo se fía: una fecha o en cuotas (Fase 19)
  const [plan, setPlan] = useState(emptyPlan);
  const [down, setDown] = useState(emptyDown);
  const { can } = usePermissions();
  const [saleKey] = useState(newSaleKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Ofertas (Fase 31): se aplican al cobrar; el regalo lo agrega la caja ({ [idoffer]: { productId | null, units } })
  const [giftChoices, setGiftChoices] = useState({});
  // Fase 60: el descuento al cobrar (solo si el pedido llegó sin el del vendedor)
  const [discountState, setDiscount] = useState(emptyDiscount);
  const [picking, setPicking] = useState(null);
  const bought = useMemo(() => order.items.map((item) => ({ idproduct: item.productId, quantity: Number(item.quantity) })), [order.items]);
  // Fase 78: con el cliente elegido salen sus premios por compras
  // Fase 81: y con el descuento se sabe si la compra alcanza para una rifa por monto
  const [cashierDiscount, setCashierDiscount] = useState(0);
  const { offers, ready: offersReady } = useCartOffers(order.branchId, bought, customerId, (Number(order.discountTotal) || 0) + cashierDiscount / 100);
  const gifts = giftLinesOf(offers.gifts, giftChoices);

  const base = Math.max(cents(order.total) - offers.savings, 0);
  const canDiscount = can("sales.discount") && !(order.discountTotal > 0);
  const discountAmount = canDiscount ? discountCents(discountState, base) : 0;
  useEffect(() => setCashierDiscount(discountAmount), [discountAmount]);
  const discount = { ...discountState, amount: discountAmount };
  const total = Math.max(base - discountAmount, 0);
  const singlePayment = payments.length === 1;
  const { effectivePayments: built, creditOnly } = buildPayments({ payments, total, down });
  // Fase 65: igual que en el punto de venta (54.3), un solo pago por financiera lleva su % de recargo sobre el precio
  // y la cuota inicial (entra a la caja); la financiera paga el resto
  const finance = singlePayment && isFinancedMethod(payments[0].method) ? financePayments(payments[0], total, down) : null;
  // Fase 54.2: con un solo pago de otro medio con recargo se escribe el valor real
  const effectivePayments = finance ? finance.payments : singlePayment && takesSurcharge(payments[0].method) && payments[0].custom ? [{ ...built[0], amount: payments[0].amount }] : built;
  // Fase 87.5: con varios medios y alguna financiera, cada una con su parte, plazo, % y cobro de la tienda
  // Fase 87.6: un solo % para la venta, sobre todo el precio; en cada financiera se escribe el cupo que usa
  // Una sola financiera con cuota inicial también lleva dos pagos: esa es «finance», no «varias financieras»
  const multi = !finance && isMultiFinance(effectivePayments) ? multiFinanceOf(effectivePayments, total, multiPercent) : null;
  const paid = effectivePayments.reduce((sum, payment) => sum + cents(payment.amount), 0);
  // Fase 54.2: lo que pase del precio con una financiera es su recargo (hasta su %): aparte, no entra a la ganancia
  // Fase 86: el cobro de la tienda (venta por financiera) suma a la venta; el tope del recargo sigue sobre el precio
  const storeFee = finance ? finance.storeFee : multi ? multi.storeFee : 0;
  const saleTotal = total + storeFee;
  const surchargeInfo = multi ? { surcharge: 0, over: 0, percent: 0, cap: 0, names: "" } : realSurchargeOf(effectivePayments, saleTotal, finance ? finance.percent : null, total);
  const surchargeTotal = multi ? multi.surcharge : surchargeInfo.surcharge;
  const pending = saleTotal + surchargeTotal - paid;

  const customer = customers.find((item) => String(item.id) === customerId) ?? null;
  const { canCredit, overLimit, problem: creditProblem } = creditAccess(customer, can("sales.credit-override"));
  // Fase 40: los medios configurados (Efectivo, los activos y Crédito)
  const { saleMethods } = usePaymentMethods();
  const methods = saleMethods.filter((method) => method.value !== "credito" || canCredit);

  const updatePayment = (key, changes) => setPayments((current) => current.map((payment) => (payment.key === key ? { ...payment, ...changes } : payment)));
  const addPayment = () => setPayments([...effectivePayments.map((payment) => (singlePayment ? { ...payment, custom: undefined } : payment)), emptyPayment("transferencia", pending > 0 ? String(pesos(pending)) : "")]);
  const removePayment = (key) => setPayments((current) => current.filter((payment) => payment.key !== key));

  const cashPayment = effectivePayments.find((payment) => payment.method === "efectivo");
  const change = cashPayment && cashPayment.received ? cents(cashPayment.received) - cents(cashPayment.amount) : 0;
  const credit = effectivePayments.filter((payment) => payment.method === "credito").reduce((sum, payment) => sum + cents(payment.amount), 0);

  // Celulares (2026-11-24): si el pedido lleva un IMEI (o un regalo con IMEI), el cliente es obligatorio
  const phones = countPhones([...order.items.flatMap((item) => item.serials), ...Object.values(giftChoices).flatMap((choice) => choice?.units ?? [])]);
  const needsCustomer = phones > 0 && !customer;

  const problems = [];
  if (needsCustomer) problems.push(IMEI_NEEDS_CUSTOMER);
  if (discountState.mode === "%" && Number(discountState.value) > 100) problems.push("El descuento no puede pasar del 100 %.");
  if (discountAmount > base) problems.push(`El descuento supera lo que vale el pedido (${formatCurrency(pesos(base))}).`);
  if (!offersReady) problems.push("Calculando las ofertas… un momento.");
  problems.push(...gifts.problems);
  if (!sessionId) problems.push("Elige la caja donde se cobra.");
  if (pending !== 0) problems.push(pending > 0 ? `Faltan ${formatCurrency(pesos(pending))} por pagar.` : overProblem(surchargeInfo));
  if (payments.some((payment) => payment.method === "credito") && !canCredit) problems.push("Para fiar elige un cliente con cupo.");
  if (credit > 0 && creditProblem) problems.push(creditProblem);
  // Fase 87.5: el fiado ya se combina con las financieras; cada una con su plazo y su cuota inicial mínima
  if (multi) problems.push(...multiFinanceProblems(effectivePayments, multi));
  problems.push(...downProblems(down, total, creditOnly));
  if (finance && total > 0 && finance.financed <= 0) problems.push("La cuota inicial cubre todo: si paga todo hoy, cambia el medio de pago.");
  // 2026-12-14: las cuotas de la financiera son obligatorias
  if (finance) problems.push(...financeInstallmentsProblems(payments[0]), ...financeRulesProblems(payments[0], total, finance));
  if (cashPayment && cashPayment.received && change < 0) problems.push("Lo recibido en efectivo no alcanza.");
  problems.push(...planProblems(plan, pesos(credit), customer?.creditDays));

  // Siempre se ve por qué no se pudo cobrar: aviso flotante y la ventana baja hasta el mensaje (pedido del 2026-12-20)
  const showChargeError = (message) => {
    setError(message);
    toast.error(message);
    requestAnimationFrame(() => document.querySelector(".pos__error[role='alert']")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  const submit = async () => {
    if (problems.length > 0) return showChargeError(problems[0]);
    setBusy(true);
    setError("");
    try {
      await onCharge(
        {
          idempotencykey: saleKey,
          idsession: Number(sessionId),
          ...(customer && { idcustomer: customer.id }),
          payments: effectivePayments
            .filter((payment) => cents(payment.amount) > 0)
            .map((payment) => ({
              method: payment.method,
              amount: Number(payment.amount),
              ...(payment.method === "efectivo" && payment.received && { received: Number(payment.received) }),
              ...(payment.reference.trim() && { reference: payment.reference.trim() }),
              // Fase 87.5: lo de cada financiera (su parte + su cobro, su %, sus cuotas)
              ...(multi?.rows.has(payment.key) && multiFinancePayload(payment, multi.rows.get(payment.key))),
            })),
          ...(gifts.items.length > 0 && { gifts: gifts.items }),
          // Fase 65: el % de la financiera que se puso al cobrar (el servidor lo usa de tope del recargo)
          ...(multi && { financepercent: multi.percent }),
          ...(finance && { financepercent: finance.percent, ...financeInstallmentsPayload(payments[0]), ...(finance.storeFee > 0 && { storefee: pesos(finance.storeFee) }) }),
          ...planPayload(plan, pesos(credit), customer?.creditDays),
          ...(notes.trim() && { notes: notes.trim() }),
          ...(discountAmount > 0 && { chargediscount: pesos(discountAmount), ...(discountState.reason.trim() && { chargediscountreason: discountState.reason.trim() }) }),
        },
        change > 0 ? pesos(change) : 0
      );
      rememberSession(Number(sessionId));
    } catch (err) {
      showChargeError(getErrorMessage(err, "No se pudo cobrar el pedido. Inténtalo de nuevo."));
      setBusy(false);
    }
  };

  return (
    <div className="orders-charge">
      <div className="orders-charge__summary">
        <span>
          Pedido <strong>#{order.id}</strong> · vendió {order.sellerName}
        </span>
        <strong className="orders-charge__total">{formatCurrency(pesos(total))}</strong>
      </div>
      {storeFee > 0 && (
        <p className="orders-charge__surcharge">
          Cobro de la tienda + {formatCurrency(pesos(storeFee))}
        </p>
      )}
      {surchargeTotal > 0 && (
        <p className="orders-charge__surcharge">
          Recargo de financieras + {formatCurrency(pesos(surchargeTotal))} · total con recargo <strong>{formatCurrency(pesos(saleTotal + surchargeTotal))}</strong>
        </p>
      )}
      <ul className="orders-card__items">
        {order.items.map((item) => (
          <li key={item.id}>
            {item.quantity} × {item.name}
            {item.discount > 0 && <span className="orders-discount__line"> − {formatCurrency(item.discount)}</span>}
            {item.serials.length > 0 && <span className="pos-mono orders-card__serials">{item.serials.map((unit) => unit.serial).join(", ")}</span>}
            <OfferBadge offer={offers.lines.get(item.productId) ?? null} />
          </li>
        ))}
      </ul>
      {/* Fase 43: el descuento del vendedor ya va en el total. Fase 60: si no trae, quien cobra puede darlo */}
      <ChargeDiscount order={order} base={base} discount={discount} canDiscount={can("sales.discount")} onChange={setDiscount} />
      <GiftLines
        gifts={offers.gifts}
        choices={giftChoices}
        onChange={setGiftChoices}
        onPickUnits={({ gift, option, units }) => setPicking({ productId: option.idproduct, name: option.name, hasSerial: true, units, giftOffer: gift.idoffer })}
      />
      <OffersSummary offers={offers} />
      <RaffleNotice raffles={offers.raffles} />
      <LoyaltyNotice loyalty={offers.loyalty} />

      {branchSessions.length === 0 ? (
        <p className="pos__error">No hay cajas abiertas en {order.branchName}: abre el turno de una caja para cobrarlo.</p>
      ) : (
        <Select label="Caja" required options={sessionOptions(branchSessions)} value={sessionId} hint="El efectivo entra a esta caja." onChange={(event) => setSessionId(event.target.value)} />
      )}

      {needsCustomer && (
        <p className="pos__customer-alert" role="alert">
          <Icon name="alert" />
          <span>
            {phones === 1 ? "El pedido lleva un celular" : `El pedido lleva ${phones} celulares`}: elige el cliente o créalo con «Nuevo cliente».
          </span>
        </p>
      )}
      {canReadCustomers ? (
        <Select
          label="Cliente"
          placeholder={phones > 0 ? "Elige el cliente" : "Consumidor final"}
          required={phones > 0}
          options={customers.filter((item) => item.isActive).map((item) => ({ value: String(item.id), label: `${item.name}${item.document ? ` · ${item.document}` : ""}` }))}
          value={customerId}
          hint={customer && customer.creditLimit > 0 ? `Cupo de crédito ${formatCurrency(customer.creditLimit)} a ${customer.creditDays} días` : undefined}
          onChange={(event) => {
            setCustomerId(event.target.value);
            setPlan(emptyPlan());
            setPayments((current) => current.map((payment) => (payment.method === "credito" ? { ...payment, method: "efectivo" } : payment)));
          }}
        />
      ) : (
        <p className="pos__hint">
          {phones > 0 ? "Para cobrar celulares hace falta «Ver clientes»: pídele a un administrador que te lo dé." : "Cliente: consumidor final."}
        </p>
      )}
      <NewCustomerButton
        onCreated={async (created) => {
          await onCustomerCreated?.();
          setCustomerId(String(created.id));
          setPlan(emptyPlan());
        }}
      />

      <h3 className="pos__section-title">Pago</h3>
      {creditOnly && customer ? (
        <CreditPanel
          customer={customer}
          overLimit={overLimit}
          credit={credit}
          down={down}
          onDownChange={setDown}
          plan={plan}
          onPlanChange={setPlan}
          methodControl={
            <MethodPicker options={methods} value="credito" onChange={(method) => updatePayment(payments[0].key, { method, received: "", reference: "" })} />
          }
        />
      ) : finance ? (
        <FinancePanel
          payment={payments[0]}
          total={total}
          plan={finance}
          down={down}
          onDownChange={setDown}
          onChange={(changes) => updatePayment(payments[0].key, changes)}
          methodControl={
            <MethodPicker options={methods} value={payments[0].method} onChange={(method) => updatePayment(payments[0].key, { method, received: "", reference: "", surcharge: undefined })} />
          }
        />
      ) : (
      <ul className="pos__payments">
        {effectivePayments.map((payment) => (
          <li className={`pos__payment ${multi?.rows.has(payment.key) ? "pos__payment--fin" : ""}`.trim()} key={payment.key}>
            <MethodPicker label="Medio" options={methods} value={payment.method} onChange={(method) => updatePayment(payment.key, { method, received: "", reference: "", custom: undefined })} />
            {multi?.rows.has(payment.key) ? (
              <Field
                label={`Cupo que usa ${paymentLabel(payment.method)}`}
                prefix="$"
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                placeholder="0"
                hint="Con su parte del recargo y el cobro de la tienda"
                onInput={sanitizeDecimal}
                value={payment.amount}
                onChange={(event) => updatePayment(payment.key, { amount: event.target.value })}
              />
            ) : (
              <PaymentAmountField payment={payment} readOnly={singlePayment && !takesSurcharge(payment.method)} onChange={(changes) => updatePayment(payment.key, changes)} />
            )}
            {payment.method === "efectivo" ? (
              <Field
                label="Recibido"
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                placeholder="Con cuánto paga"
                onInput={sanitizeDecimal}
                value={payment.received}
                onChange={(event) => updatePayment(payment.key, { received: event.target.value })}
              />
            ) : payment.method !== "credito" && !multi?.rows.has(payment.key) ? (
              <Field
                label="Referencia"
                autoComplete="off"
                maxLength={100}
                placeholder="Nº de la transacción"
                value={payment.reference}
                onChange={(event) => updatePayment(payment.key, { reference: event.target.value })}
              />
            ) : payment.method === "credito" ? (
              <p className="pos__hint">
                Queda fiado a {customer?.name}.{overLimit && " Sin cupo: con tu permiso «Fiar sin cupo»."}
              </p>
            ) : null}
            {/* Fase 87.5: plazo, cuotas, % y cobro de la tienda de esa financiera */}
            {multi?.rows.has(payment.key) && <FinancierRow payment={payment} row={multi.rows.get(payment.key)} onChange={(changes) => updatePayment(payment.key, changes)} />}

            {!singlePayment && (
              <button type="button" className="pos__remove" aria-label="Quitar este pago" onClick={() => removePayment(payment.key)}>
                <Icon name="x" />
              </button>
            )}
          </li>
        ))}
      </ul>
      )}
      {multi && <MultiFinanceSummary info={multi} value={multiPercent} onChange={setMultiPercent} />}
      {credit > 0 && customer && !creditOnly && (
        <CreditPanel customer={customer} overLimit={overLimit} credit={credit} showDown={false} plan={plan} onPlanChange={setPlan} />
      )}
      <div className="pos__pay-actions">
        <Button variant="outline" icon="plus" onClick={addPayment} disabled={payments.length >= 6}>
          Otro medio de pago
        </Button>
        {change > 0 && (
          <p className="pos__change" role="status">
            Cambios: <strong>{formatCurrency(pesos(change))}</strong>
          </p>
        )}
        {!finance && !multi && <RealSurchargeNote info={surchargeInfo} total={total} />}
        {!singlePayment && pending !== 0 && (
          <p className={`pos__pending ${pending < 0 ? "pos__pending--over" : ""}`.trim()}>
            {pending > 0 ? `Falta ${formatCurrency(pesos(pending))}` : `Sobra ${formatCurrency(pesos(-pending))}`}
          </p>
        )}
      </div>

      <Field label="Notas" multiline maxLength={255} placeholder="Opcional" value={notes} onChange={(event) => setNotes(event.target.value)} />

      {error && (
        <p className="pos__error" role="alert">
          {error}
        </p>
      )}
      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Volver
        </Button>
        <Button icon="check" onClick={submit} disabled={busy || branchSessions.length === 0}>
          {busy ? "Cobrando…" : `Cobrar ${formatCurrency(pesos(saleTotal + surchargeTotal))}`}
        </Button>
      </FormActions>

      {/* El IMEI del regalo (cuando el regalo es un celular) */}
      <UnitPickerModal
        line={picking}
        branchId={order.branchId}
        verb="Regalar"
        onClose={() => setPicking(null)}
        onConfirm={(units) => {
          setGiftChoices((current) => ({ ...current, [picking.giftOffer]: { productId: picking.productId, units } }));
          setPicking(null);
        }}
      />
    </div>
  );
};

/**
 * Cobrar un pedido a caja tal como lo armó el vendedor (con su descuento, Fase 43): la caja, el cliente y la forma de pago.
 * order: el pedido o null (cerrado). onCharge(payload, change) async; lanza el error del servidor.
 */
const ChargeOrderModal = ({ order, onClose, ...props }) => (
  <Modal icon="wallet" open={Boolean(order)} title="Cobrar pedido" onClose={onClose}>
    {order && <ChargeForm key={order.id} order={order} onCancel={onClose} {...props} />}
  </Modal>
);

export default ChargeOrderModal;
