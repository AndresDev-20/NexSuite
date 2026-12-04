import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import { formatCurrency } from "../../../utils/money";
import { formatDateTime } from "../../administration/audit/auditOptions";
import { formatDay } from "../../purchases/orders/orderOptions";
import { daysUntil, dueLabel } from "../../purchases/orders/paymentOptions";
import { getMethodLabel } from "./useReceivables";
import "../../../styles/sheet.css";
import "./receivables.css";
import "./customerAccount.css";

/*
 * Estado de cuenta del cliente (rediseño del 2026-12-04): de un vistazo lo que debe, cuánto lleva pagado, qué vence y
 * cuándo abonó por última vez; cada deuda con su avance, y la venta se abre con un clic para verla completa.
 */

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

const percent = (part, whole) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0);

/** Tono del vencimiento: vencida, por vencer (7 días) o al día. */
const dueTone = (dueDate, balance, overdue) => {
  if (balance <= 0) return "ok";
  if (overdue) return "late";
  if (dueDate && daysUntil(dueDate) <= 7) return "soon";
  return "ok";
};

/** Lo próximo que vence entre todas las deudas: la cuota pendiente más cercana o el vencimiento de la deuda. */
const nextDueOf = (debts) =>
  debts
    .flatMap((debt) => {
      const pending = debt.installments.length > 1 ? debt.installments.filter((installment) => installment.balance > 0) : [];
      if (pending.length) return pending.map((installment) => ({ dueDate: installment.dueDate, amount: installment.balance, label: `${debt.label} · cuota ${installment.number}` }));
      return debt.dueDate && debt.balance > 0 ? [{ dueDate: debt.dueDate, amount: debt.balance, label: debt.label }] : [];
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null;

/** Nombre de una venta que se abre con un clic (si se puede ver ventas). */
const SaleLink = ({ id, label, onOpenSale, className = "" }) =>
  onOpenSale ? (
    <button type="button" className={`acct-sale-link ${className}`.trim()} onClick={() => onOpenSale(id)} title="Ver la venta completa">
      {label}
      <Icon name="eye" />
    </button>
  ) : (
    <span className={className}>{label}</span>
  );

const Progress = ({ value, tone = "brand", label }) => (
  <div className={`acct-progress acct-progress--${tone}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
    <span style={{ width: `${value}%` }} />
  </div>
);

const DebtCard = ({ debt, onOpenSale }) => {
  const tone = dueTone(debt.dueDate, debt.balance, debt.overdue);
  const paidPct = percent(debt.paid, debt.amount);
  const due = dueLabel(debt.dueDate, debt.balance);
  const isSale = debt.kind === "venta";
  return (
    <li className={`acct-debt acct-debt--${tone}`}>
      <div className="acct-debt__head">
        <span className="acct-debt__icon" aria-hidden="true">
          <Icon name={isSale ? "cart" : "wallet"} />
        </span>
        <div className="acct-debt__title">
          {isSale ? <SaleLink id={debt.id} label={debt.label} onOpenSale={onOpenSale} className="acct-debt__name" /> : <span className="acct-debt__name">{debt.label}</span>}
          <span className="acct-debt__dates">
            Del {formatDay(debt.date)}
            {debt.dueDate && ` · vence ${formatDay(debt.dueDate)}`}
          </span>
        </div>
        <div className="acct-debt__balance">
          <span>Saldo</span>
          <strong>{formatCurrency(debt.balance)}</strong>
        </div>
      </div>

      <div className="acct-debt__progress">
        <Progress value={paidPct} tone={tone === "late" ? "late" : "brand"} label={`Pagado ${paidPct} %`} />
        <div className="acct-debt__progress-text">
          <span>
            Abonado <strong>{formatCurrency(debt.paid)}</strong> de {formatCurrency(debt.amount)}
          </span>
          {due && <span className={`acct-chip acct-chip--${tone}`}>{due}</span>}
        </div>
        {debt.overdueAmount > 0 && debt.overdueAmount < debt.balance && <span className="acct-debt__late">Vencido {formatCurrency(debt.overdueAmount)}</span>}
      </div>

      {debt.items.length > 0 && (
        <ul className="acct-products">
          {debt.items.map((item, index) => (
            <li key={`${item.productId}-${index}`}>
              <Icon name="box" />
              <span>
                {item.quantity > 1 && <strong>{item.quantity} × </strong>}
                {item.name}
                {item.serials.length > 0 && <small> · {item.serials.join(", ")}</small>}
              </span>
              <span className="acct-products__total">{formatCurrency(item.total)}</span>
            </li>
          ))}
        </ul>
      )}

      {debt.installments.length > 1 && (
        <ol className="acct-installments">
          {debt.installments.map((installment) => (
            <li key={installment.number} className={`acct-installment acct-installment--${installment.status}`}>
              <span className="acct-installment__dot" aria-hidden="true">
                {installment.status === "pagada" ? <Icon name="check" /> : installment.number}
              </span>
              <span className="acct-installment__date">{formatDay(installment.dueDate)}</span>
              <span className="acct-installment__amount">
                {installment.status === "pagada" ? "Pagada" : formatCurrency(installment.balance)}
                {installment.status === "vencida" && " · vencida"}
              </span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
};

const PaymentItem = ({ payment, canManage, onOpenSale, onPrintPayment, onCancelPayment }) => {
  const cancelled = payment.status === "anulado";
  return (
    <li className={`acct-payment ${cancelled ? "acct-payment--cancelled" : ""}`.trim()}>
      <span className="acct-payment__dot" aria-hidden="true">
        <Icon name={cancelled ? "x" : "check"} />
      </span>
      <div className="acct-payment__body">
        <div className="acct-payment__top">
          <span className="acct-payment__title">
            Abono N° {String(payment.id).padStart(6, "0")}
            <span className="acct-chip acct-chip--method">{getMethodLabel(payment.method)}</span>
            {cancelled && <span className="acct-chip acct-chip--late">Anulado</span>}
          </span>
          <strong className="acct-payment__amount">{formatCurrency(payment.amount)}</strong>
        </div>
        <span className="acct-payment__meta">
          {formatDateTime(payment.createdAt)}
          {payment.receivedBy && ` · recibió ${payment.receivedBy}`}
          {payment.reference && ` · ref. ${payment.reference}`}
        </span>
        {payment.applications.length > 0 && (
          <div className="acct-payment__applied">
            <span>Se aplicó a</span>
            {payment.applications.map((application) => (
              <span key={`${application.kind}-${application.id}`} className="acct-payment__application">
                {application.kind === "venta" ? (
                  <SaleLink id={application.id} label={application.label} onOpenSale={onOpenSale} />
                ) : (
                  `${application.label}${application.date ? ` del ${formatDay(application.date)}` : ""}`
                )}{" "}
                <strong>{formatCurrency(application.amount)}</strong>
              </span>
            ))}
          </div>
        )}
        {payment.notes && <span className="acct-payment__meta">Notas: {payment.notes}</span>}
        {cancelled && (
          <span className="acct-payment__meta">
            Anuló {payment.cancelledBy || "—"} · {payment.cancelReason}
          </span>
        )}
        <span className="acct-payment__links">
          <button type="button" className="acct-link" onClick={() => onPrintPayment(payment)}>
            <Icon name="printer" /> Imprimir comprobante
          </button>
          {canManage && !cancelled && (
            <button type="button" className="acct-link acct-link--danger" onClick={() => onCancelPayment(payment)}>
              Anular abono
            </button>
          )}
        </span>
      </div>
    </li>
  );
};

const AccountSheet = ({ account, canPay, canManage, onPay, onAddBalance, onCancelPayment, onCancelBalance, onPrintPayment, onPrintStatement, onOpenSale, onClose }) => {
  const { customer } = account;
  const activeBalances = account.balances.filter((balance) => balance.status === "vigente");
  const totalAmount = account.debts.reduce((sum, debt) => sum + debt.amount, 0);
  const totalPaid = account.debts.reduce((sum, debt) => sum + debt.paid, 0);
  const paidPct = percent(totalPaid, totalAmount);
  const nextDue = nextDueOf(account.debts);
  const lastPayment = account.payments.find((payment) => payment.status === "vigente") ?? null;
  const usedPct = customer.creditLimit > 0 ? percent(customer.creditLimit - account.available, customer.creditLimit) : 0;
  const clear = account.owed <= 0;

  return (
    <div className="sheet acct">
      <header className="acct-hero">
        <div className="acct-hero__who">
          <span className="acct-hero__avatar" aria-hidden="true">
            {initials(customer.name)}
          </span>
          <div>
            <p className="acct-hero__name">{customer.name}</p>
            <ul className="acct-hero__facts">
              {customer.document && (
                <li>
                  {customer.typeidentification} {customer.document}
                </li>
              )}
              {customer.phone && (
                <li>
                  <Icon name="phone" /> {customer.phone}
                </li>
              )}
              <li>{customer.creditLimit > 0 ? `Cupo ${formatCurrency(customer.creditLimit)} a ${customer.creditDays} días` : "Sin cupo de crédito"}</li>
              {!customer.isActive && <li className="acct-chip acct-chip--late">Inactivo</li>}
            </ul>
          </div>
        </div>

        <div className={`acct-owed ${clear ? "acct-owed--clear" : ""}`.trim()}>
          <span className="acct-owed__label">{clear ? "A paz y salvo" : "Debe hoy"}</span>
          <strong className="acct-owed__value">{formatCurrency(account.owed)}</strong>
          {totalAmount > 0 && (
            <>
              <Progress value={paidPct} tone="light" label={`Lleva pagado ${paidPct} %`} />
              <span className="acct-owed__sub">
                Lleva pagado {formatCurrency(totalPaid)} de {formatCurrency(totalAmount)} · {paidPct} %
              </span>
            </>
          )}
        </div>
      </header>

      <div className="acct-stats">
        <div className={`acct-stat ${account.overdue > 0 ? "acct-stat--late" : "acct-stat--ok"}`}>
          <span className="acct-stat__icon">
            <Icon name={account.overdue > 0 ? "alert" : "check"} />
          </span>
          <span className="acct-stat__label">Vencido</span>
          <strong className="acct-stat__value">{formatCurrency(account.overdue)}</strong>
          <span className="acct-stat__sub">{account.overdue > 0 ? "Hay que cobrarlo ya" : "Nada vencido"}</span>
        </div>
        <div className={`acct-stat acct-stat--${nextDue ? dueTone(nextDue.dueDate, nextDue.amount, daysUntil(nextDue.dueDate) < 0) : "ok"}`}>
          <span className="acct-stat__icon">
            <Icon name="bell" />
          </span>
          <span className="acct-stat__label">Próximo vencimiento</span>
          <strong className="acct-stat__value">{nextDue ? formatCurrency(nextDue.amount) : "—"}</strong>
          <span className="acct-stat__sub">{nextDue ? `${formatDay(nextDue.dueDate)} · ${dueLabel(nextDue.dueDate, nextDue.amount).toLowerCase()}` : "Sin fechas pendientes"}</span>
        </div>
        <div className="acct-stat">
          <span className="acct-stat__icon">
            <Icon name="wallet" />
          </span>
          <span className="acct-stat__label">Último abono</span>
          <strong className="acct-stat__value">{lastPayment ? formatCurrency(lastPayment.amount) : "—"}</strong>
          <span className="acct-stat__sub">{lastPayment ? `${formatDateTime(lastPayment.createdAt)} · ${getMethodLabel(lastPayment.method)}` : "Todavía no ha abonado"}</span>
        </div>
        {customer.creditLimit > 0 && (
          <div className="acct-stat">
            <span className="acct-stat__icon">
              <Icon name="key" />
            </span>
            <span className="acct-stat__label">Cupo disponible</span>
            <strong className="acct-stat__value">{formatCurrency(account.available)}</strong>
            <Progress value={usedPct} tone={usedPct >= 90 ? "late" : "brand"} label={`Cupo usado ${usedPct} %`} />
            <span className="acct-stat__sub">Usado {usedPct} %</span>
          </div>
        )}
      </div>

      {/* Fase 62: el estado de cuenta se imprime con solo ver la cartera */}
      <div className="receivables-actions">
        {canPay && account.owed > 0 && (
          <Button icon="wallet" onClick={onPay}>
            Registrar abono
          </Button>
        )}
        <Button variant="outline" icon="printer" onClick={onPrintStatement}>
          Imprimir estado de cuenta
        </Button>
        {canManage && (
          <Button variant="outline" icon="plus" onClick={onAddBalance}>
            Cargar saldo inicial
          </Button>
        )}
      </div>

      <section className="sheet__section">
        <h3 className="sheet__section-title">
          Deudas <span className="sheet__section-count">{account.debts.length}</span>
          {onOpenSale && account.debts.some((debt) => debt.kind === "venta") && <span className="acct-hint">Toca una venta para verla completa</span>}
        </h3>
        {account.debts.length === 0 ? (
          <p className="acct-empty">
            <Icon name="check" /> No debe nada. ¡Está a paz y salvo!
          </p>
        ) : (
          <ul className="acct-debts">
            {account.debts.map((debt) => (
              <DebtCard key={`${debt.kind}-${debt.id}`} debt={debt} onOpenSale={onOpenSale} />
            ))}
          </ul>
        )}
      </section>

      <section className="sheet__section">
        <h3 className="sheet__section-title">
          Abonos <span className="sheet__section-count">{account.payments.length}</span>
        </h3>
        {account.payments.length === 0 ? (
          <p className="sheet__empty">Todavía no ha abonado.</p>
        ) : (
          <ul className="acct-payments">
            {account.payments.map((payment) => (
              <PaymentItem key={payment.id} payment={payment} canManage={canManage} onOpenSale={onOpenSale} onPrintPayment={onPrintPayment} onCancelPayment={onCancelPayment} />
            ))}
          </ul>
        )}
      </section>

      {account.balances.length > 0 && (
        <section className="sheet__section">
          <h3 className="sheet__section-title">
            Saldos iniciales <span className="sheet__section-count">{activeBalances.length}</span>
          </h3>
          <ul className="sheet__rows">
            {account.balances.map((balance) => {
              const cancelled = balance.status === "anulado";
              return (
                <li className={`sheet__row ${cancelled ? "receivables-row--cancelled" : ""}`.trim()} key={balance.id}>
                  <div className="sheet__row-main">
                    <span className="sheet__row-title">
                      Del {formatDay(balance.issuedAt)} · vence {formatDay(balance.dueDate)}{" "}
                      {cancelled && <span className="sheet__badge">Anulado</span>}
                    </span>
                    <span className="sheet__row-meta">
                      {balance.paid > 0 ? `Abonado ${formatCurrency(balance.paid)}` : "Sin abonos"}
                      {balance.createdBy && ` · lo cargó ${balance.createdBy}`}
                    </span>
                    {balance.notes && <span className="sheet__row-meta">Notas: {balance.notes}</span>}
                    {cancelled && (
                      <span className="sheet__row-meta">
                        Anuló {balance.cancelledBy || "—"} · {balance.cancelReason}
                      </span>
                    )}
                    {canManage && !cancelled && balance.paid === 0 && (
                      <button type="button" className="sheet__link" onClick={() => onCancelBalance(balance)}>
                        Anular saldo
                      </button>
                    )}
                  </div>
                  <div className="sheet__row-side">
                    <span className="sheet__number">{formatCurrency(balance.amount)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <FormActions>
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      </FormActions>
    </div>
  );
};

/**
 * Estado de cuenta de un cliente: lo que debe (y lo vencido), sus deudas, sus abonos con cómo se
 * repartieron y sus saldos iniciales. state: { open, account, loading, error }.
 * canPay: registrar abonos · canManage: anular abonos y cargar o anular saldos iniciales.
 * onOpenSale(id): abre el detalle de la venta (solo si se pueden ver ventas).
 */
const CustomerAccountModal = ({ state, onRetry, onClose, ...actions }) => (
  <Modal icon="wallet" open={state.open} title="Estado de cuenta" size="wide" onClose={onClose}>
    {state.loading && <p className="sheet__loading">Cargando la cuenta…</p>}
    {!state.loading && state.error && (
      <div className="sheet">
        <p className="sheet__error">{state.error}</p>
        <FormActions>
          <Button variant="outline" icon="refresh" onClick={onRetry}>
            Reintentar
          </Button>
        </FormActions>
      </div>
    )}
    {!state.loading && state.account && <AccountSheet account={state.account} onClose={onClose} {...actions} />}
  </Modal>
);

export default CustomerAccountModal;
