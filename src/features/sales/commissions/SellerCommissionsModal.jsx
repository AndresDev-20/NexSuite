import { useEffect, useState } from "react";
import Modal from "../../../components/feadback/Modal/Modal";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import useOpenRegisters, { rememberedSession, sessionOptions } from "../sales/useOpenRegisters";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { formatDateTime } from "../../administration/audit/auditOptions";
import PrintButtons from "./PrintButtons";
import { STATUS_LABELS, getCommissions, getPayouts, payCommissions, payoutReceiptPath, statementPath, voidPayout } from "./useCommissions";

// Fase 56.1: el tramo que le tocó («$10.000 de $400.001 a $1.000.000»)
const ruleText = (rule) =>
  // Fase 56.10: por medio de pago (la línea ya dice «Pagado con Addi» y cuánto se pagó con él, sin recargo)
  rule.method
    ? rule.kind === "porcentaje"
      ? `${rule.value.toLocaleString("es-CO")} % de lo pagado con ese medio`
      : `${formatCurrency(rule.value)} por venta`
    : rule.perUnit && rule.kind === "fijo"
    ? `${formatCurrency(rule.value)} por unidad`
    : `${rule.kind === "porcentaje" ? `${rule.value.toLocaleString("es-CO")} %` : formatCurrency(rule.value)} ${
    rule.maxAmount != null ? `de ${formatCurrency(rule.minAmount)} a ${formatCurrency(rule.maxAmount)}` : `desde ${formatCurrency(rule.minAmount)}`
  }`;

/**
 * Comisiones de un vendedor en el periodo (Fase 56): cada venta, los ajustes, sus pagos; imprimir su estado (tirilla
 * o carta) y, con «Pagar comisiones», pagar las pendientes. Después de pagar salen los botones del comprobante.
 * seller: { iduser, name, cc, pending, paid, sales } · filters: { from, to, idbranch, periodLabel }.
 */
const SellerCommissionsModal = ({ seller, filters, canPay, onClose, onPaid }) => {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [notes, setNotes] = useState("");
  // Fase 56.2: de dónde sale la plata: por fuera de la caja o de una caja abierta (queda como retiro del turno)
  const [source, setSource] = useState("caja"); // por defecto de una caja abierta (pedido del 2026-11-28)
  const [sessionId, setSessionId] = useState("");
  const { sessions, loading: registersLoading, error: registersError, getRegisters } = useOpenRegisters();
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(null); // el pago recién hecho: para imprimir su comprobante
  const [version, setVersion] = useState(0);
  // Fase 56.8: anular un pago hecho por error (con motivo)
  const [voiding, setVoiding] = useState(null); // el pago que se va a anular
  const [voidReason, setVoidReason] = useState("");

  const iduser = seller?.iduser;
  useEffect(() => {
    if (!iduser) return undefined;
    let current = true;
    setRows(null);
    Promise.all([getCommissions({ iduser, from: filters.from, to: filters.to, idbranch: filters.idbranch }), getPayouts({ iduser, from: filters.from, to: filters.to })])
      .then(([list, payments]) => current && (setRows(list), setPayouts(payments), setError("")))
      .catch((err) => current && (setRows([]), setError(getErrorMessage(err, "No se pudieron cargar las comisiones."))));
    return () => {
      current = false;
    };
  }, [iduser, filters.from, filters.to, filters.idbranch, version]);

  useEffect(() => {
    if (!iduser) (setPaying(false), setPaid(null), setNotes(""), setVoiding(null), setVoidReason(""));
  }, [iduser]);

  const pending = (rows ?? []).filter((row) => row.status === "pendiente").reduce((sum, row) => sum + row.amount, 0);
  const paidTotal = (rows ?? []).filter((row) => row.status === "pagada").reduce((sum, row) => sum + row.amount, 0);
  // 2026-11-28: el administrador elige cuáles comisiones paga (por defecto todas); los ajustes van siempre
  const [picked, setPicked] = useState(null); // null = todas las pendientes
  useEffect(() => setPicked(null), [rows]);
  const pendingIds = (rows ?? []).filter((row) => row.status === "pendiente" && row.kind === "comision").map((row) => row.id);
  const isPicked = (id) => (picked ? picked.has(id) : true);
  const togglePick = (id) => setPicked((current) => {
    const next = new Set(current ?? pendingIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const toPay = (rows ?? []).filter((row) => row.status === "pendiente" && (row.kind === "ajuste" || isPicked(row.id))).reduce((sum, row) => sum + row.amount, 0);
  const pickedCount = pendingIds.filter(isPicked).length;

  // Las cajas abiertas (de la sucursal elegida, si hay) solo cuando se va a pagar de la caja
  useEffect(() => {
    if (paying && source === "caja") getRegisters({ idbranch: filters.idbranch || undefined });
  }, [paying, source, filters.idbranch, getRegisters]);
  // La caja recordada en el equipo, o la única abierta
  const chosenSession = sessionId || String(sessions.find((item) => item.id === rememberedSession())?.id ?? (sessions.length === 1 ? sessions[0].id : ""));

  const pay = async (event) => {
    event.preventDefault();
    if (source === "caja" && !chosenSession) return toast.error("Elige la caja de donde sale el efectivo.");
    if (pickedCount === 0) return toast.error("Marca al menos una comisión para pagar.");
    if (toPay <= 0) return toast.error("Con los ajustes, lo marcado no da nada para pagar.");
    setBusy(true);
    try {
      const { payout, message } = await payCommissions({ iduser, from: filters.from, to: filters.to, idbranch: filters.idbranch, notes: notes.trim() || null, source, ...(source === "caja" && { idsession: Number(chosenSession) }), ...(picked && { ids: pendingIds.filter(isPicked) }) });
      toast.success(message);
      setPaid(payout);
      setPaying(false);
      setNotes("");
      setVersion((value) => value + 1);
      onPaid?.();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudieron pagar las comisiones."));
    } finally {
      setBusy(false);
    }
  };

  const cancelPayout = async (event) => {
    event.preventDefault();
    if (voidReason.trim().length < 3) return toast.error("Escribe por qué se anula el pago.");
    setBusy(true);
    try {
      const { message } = await voidPayout(voiding.id, voidReason.trim());
      toast.success(message);
      setVoiding(null);
      setVoidReason("");
      if (paid?.id === voiding.id) setPaid(null);
      setVersion((value) => value + 1);
      onPaid?.();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo anular el pago."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(seller)} icon="wallet" title={seller?.name ?? ""} subtitle={`Comisiones · ${filters.periodLabel}`} size="wide" busy={busy} onClose={onClose}>
      {seller && (
        <div className="sheet commission-detail">
          <div className="sheet__kpis">
            <div className="sheet__kpi sheet__kpi--money sheet__kpi--low">
              <span className="sheet__kpi-value">{formatCurrency(rows ? pending : seller.pending)}</span>
              <span className="sheet__kpi-label">Pendiente</span>
            </div>
            <div className="sheet__kpi sheet__kpi--money sheet__kpi--ok">
              <span className="sheet__kpi-value">{formatCurrency(rows ? paidTotal : seller.paid)}</span>
              <span className="sheet__kpi-label">Pagado</span>
            </div>
            <div className="sheet__kpi">
              <span className="sheet__kpi-value">{seller.sales}</span>
              <span className="sheet__kpi-label">Ventas con comisión</span>
            </div>
          </div>

          {paid && (
            <div className="commission-paid" role="status">
              <div>
                <strong>Pago {paid.number} registrado · {formatCurrency(paid.amount)}</strong>
                <span>Imprime el comprobante para que el vendedor lo firme.</span>
              </div>
              <PrintButtons path={payoutReceiptPath(paid.id)} tirillaLabel="Tirilla del pago" cartaLabel="Carta del pago" />
            </div>
          )}

          {paying ? (
            <form className="commission-pay" onSubmit={pay}>
              <p className="sale-seller__lead">
                Se pagan {pickedCount === pendingIds.length ? "todas las comisiones pendientes" : `${pickedCount} de ${pendingIds.length} comisiones (las marcadas abajo)`} de <strong>{seller.name}</strong> en {filters.periodLabel.toLowerCase()} por <strong>{formatCurrency(toPay)}</strong> (con los ajustes).
              </p>
              <div className="commission-source" role="radiogroup" aria-label="De dónde sale la plata">
                {[
                  ["fuera", "Por fuera de la caja", "Transferencia o efectivo de la oficina: no toca ninguna caja."],
                  ["caja", "De una caja abierta", "Sale el efectivo de la caja y queda como retiro de ese turno."],
                ].map(([value, label, hint]) => (
                  <button key={value} type="button" role="radio" aria-checked={source === value} className={`commission-source__option ${source === value ? "is-on" : ""}`.trim()} onClick={() => setSource(value)}>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </button>
                ))}
              </div>
              {source === "caja" &&
                (registersLoading && sessions.length === 0 ? (
                  <p className="commission-rules__empty">Cargando las cajas abiertas…</p>
                ) : registersError ? (
                  <p className="sale-seller__problem">{registersError}</p>
                ) : sessions.length === 0 ? (
                  <p className="sale-seller__problem">No hay cajas abiertas{filters.idbranch ? " en esta sucursal" : ""}: ábrela o paga por fuera de la caja.</p>
                ) : (
                  <Select label="Caja de donde sale el efectivo" placeholder="Elige la caja" options={sessionOptions(sessions)} value={chosenSession} onChange={(event) => setSessionId(event.target.value)} />
                ))}
              <Field label="Nota (opcional)" maxLength={255} value={notes} placeholder="Ej.: pago de la quincena" onChange={(event) => setNotes(event.target.value)} />
              <div className="sale-surcharge__actions">
                <Button type="submit" icon="check" disabled={busy}>
                  {busy ? "Pagando…" : `Pagar ${formatCurrency(toPay)}`}
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => setPaying(false)}>
                  Cancelar
                </Button>
              </div>
            </form>
          ) : (
            <div className="commission-detail__actions">
              {canPay && pending > 0 && (
                <Button icon="wallet" onClick={() => setPaying(true)}>
                  Pagar comisiones
                </Button>
              )}
              <PrintButtons path={statementPath} params={{ iduser, from: filters.from || undefined, to: filters.to || undefined, idbranch: filters.idbranch || undefined }} tirillaLabel="Estado en tirilla" cartaLabel="Estado en carta" />
            </div>
          )}

          <section className="sheet__section">
            <h3 className="sheet__section-title">
              Ventas y ajustes {rows && <span className="sheet__section-count">{rows.length}</span>}
            </h3>
            {rows === null ? (
              <p className="sheet__loading">Cargando…</p>
            ) : error ? (
              <p className="sheet__error">{error}</p>
            ) : rows.length === 0 ? (
              <p className="commission-rules__empty">No hay comisiones en este periodo.</p>
            ) : (
              <ul className="commission-sales">
                {rows.map((row, index) => (
                  <li
                    className={`commission-sale commission-sale--${row.status} ${row.amount < 0 ? "commission-sale--minus" : ""} ${canPay && row.status === "pendiente" && row.kind === "comision" && !isPicked(row.id) ? "commission-sale--skipped" : ""}`.trim()}
                    key={row.id}
                    style={{ "--i": Math.min(index, 12) }}
                  >
                    <header className="commission-sale__head">
                      {/* Solo quien paga (administradores) elige cuáles comisiones paga */}
                      {canPay && row.status === "pendiente" && row.kind === "comision" && (
                        <input type="checkbox" className="commission-row__pick" aria-label={`Pagar la comisión de ${row.saleNumber}`} checked={isPicked(row.id)} onChange={() => togglePick(row.id)} />
                      )}
                      <span className="commission-sale__number">{row.saleNumber}</span>
                      <span className={`commission-status commission-status--${row.status}`}>{STATUS_LABELS[row.status]}</span>
                      {row.kind === "ajuste" && <span className="commission-status commission-status--ajuste">Ajuste</span>}
                      <span className="commission-sale__amount" key={row.amount}>
                        {formatCurrency(row.amount)}
                      </span>
                    </header>
                    <p className="commission-sale__when">
                      {formatDateTime(row.createdAt)}
                      {row.branchName && ` · ${row.branchName}`}
                    </p>

                    {row.products.length > 0 && (
                      <ul className="commission-sale__products">
                        {row.products.map((product, position) => (
                          <li key={product.id} style={{ "--j": position }}>
                            <span className="commission-sale__icon" aria-hidden="true">
                              {product.serials.length > 0 ? "📱" : "📦"}
                            </span>
                            <span className="commission-sale__product">
                              <strong>{product.name}</strong>
                              <small>
                                {product.quantity > 1 ? `${product.quantity} unidades` : "1 unidad"}
                                {product.returned > 0 && <span className="commission-sale__returned"> · devuelto {product.returned}</span>}
                              </small>
                              {product.serials.length > 0 && (
                                <span className="commission-sale__imeis">
                                  {product.serials.map((serial) => (
                                    <span key={serial} className="commission-sale__imei">
                                      IMEI {serial}
                                    </span>
                                  ))}
                                </span>
                              )}
                            </span>
                            <span className="commission-sale__value">{formatCurrency(product.total)}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <footer className="commission-sale__foot">
                      {row.customer && (
                        <span className="commission-sale__tag">
                          <span aria-hidden="true">👤</span> {row.customer}
                        </span>
                      )}
                      {row.methods.map((method) => (
                        <span key={method} className="commission-sale__tag commission-sale__tag--method">
                          {method}
                        </span>
                      ))}
                      {row.kind === "comision" && (
                        <span className="commission-sale__rule">
                          {row.scope || "Venta"} {formatCurrency(row.base)} → {ruleText(row.rule)}
                        </span>
                      )}
                      {row.kind === "ajuste" && row.note && <span className="commission-sale__rule">{row.note}</span>}
                      {row.payout && <span className="commission-sale__paid">Pagada en {row.payout.number}</span>}
                    </footer>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {payouts.length > 0 && (
            <section className="sheet__section">
              <h3 className="sheet__section-title">
                Pagos <span className="sheet__section-count">{payouts.length}</span>
              </h3>
              <ul className="sheet__rows">
                {payouts.map((payout) => (
                  <li className={`sheet__row commission-payout${payout.voided ? " commission-payout--voided" : ""}`} key={payout.id}>
                    <div className="sheet__row-main">
                      <span className="sheet__row-title sheet__mono">
                        {payout.number}
                        {payout.voided && <span className="commission-payout__tag">Anulado</span>}
                      </span>
                      <span className="sheet__row-meta">
                        {formatDateTime(payout.createdAt)}
                        {payout.payer?.name && ` · pagó ${payout.payer.name}`}
                        {payout.notes && ` · ${payout.notes}`}
                        {` · ${payout.source.label}`}
                      </span>
                      {payout.voided && (
                        <span className="commission-payout__void-note">
                          Anulado {formatDateTime(payout.voided.at)}
                          {payout.voided.by && ` por ${payout.voided.by}`} · {payout.voided.reason}
                        </span>
                      )}
                      <div className="commission-payout__actions">
                        <PrintButtons path={payoutReceiptPath(payout.id)} />
                        {canPay && !payout.voided && voiding?.id !== payout.id && (
                          <Button variant="outline" icon="x" disabled={busy} onClick={() => (setVoiding(payout), setVoidReason(""))}>
                            Anular pago
                          </Button>
                        )}
                      </div>
                      {voiding?.id === payout.id && (
                        <form className="commission-void" onSubmit={cancelPayout}>
                          <p>
                            Las comisiones de <strong>{payout.number}</strong> vuelven a pendiente para pagarlas bien.
                            {payout.source.kind === "caja" && " La plata vuelve a la caja como ingreso (si el turno sigue abierto)."}
                            {payout.source.kind === "entrega" && " La entrega del cajero vuelve a quedar completa (si no se ha recibido)."}
                          </p>
                          <Field label="Motivo" value={voidReason} onChange={(event) => setVoidReason(event.target.value)} placeholder="Ej.: se pagó al vendedor equivocado" maxLength={255} autoFocus />
                          <div className="commission-void__actions">
                            <Button type="submit" variant="danger" icon="x" disabled={busy}>
                              Anular {formatCurrency(payout.amount)}
                            </Button>
                            <Button variant="outline" disabled={busy} onClick={() => setVoiding(null)}>
                              No anular
                            </Button>
                          </div>
                        </form>
                      )}
                    </div>
                    <div className="sheet__row-side">
                      <span className="sheet__number">{formatCurrency(payout.amount)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
};

export default SellerCommissionsModal;
