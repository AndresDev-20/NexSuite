import { useCallback, useEffect, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import PrintButtons from "../../sales/commissions/PrintButtons";
import { getSummary, payCommissions, payoutReceiptPath } from "../../sales/commissions/useCommissions";
import "./handoverCommissions.css";

/**
 * Fase 56.3 (docs/PLAN-COMISIONES-ENTREGA.md): al recibir la entrega de un turno contado, el administrador paga las
 * comisiones pendientes de los vendedores de esa sucursal con esa plata. Cada pago queda con su comprobante para que
 * el vendedor firme; lo que se recibe es la entrega menos lo pagado. left: lo que queda de la entrega (pesos).
 * onPaid({ id, number, amount, seller }) avisa del pago.
 */
const HandoverCommissions = ({ session, left, paid, onPaid }) => {
  const toast = useToast();
  const [state, setState] = useState({ sellers: [], loading: true, error: "" });
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      // Todo lo pendiente de la sucursal hasta hoy
      const data = await getSummary({ idbranch: session.branchId });
      setState({ sellers: data.sellers.filter((seller) => seller.pending > 0), loading: false, error: "" });
    } catch (err) {
      setState({ sellers: [], loading: false, error: getErrorMessage(err, "No se pudieron cargar las comisiones.") });
    }
  }, [session.branchId]);

  useEffect(() => {
    load();
  }, [load]);

  const pay = async (seller) => {
    setBusy(seller.iduser);
    try {
      const { payout, message } = await payCommissions({ iduser: seller.iduser, idbranch: session.branchId, source: "entrega", idsession: session.id });
      toast.success(message);
      onPaid({ id: payout.id, number: payout.number, amount: payout.amount, seller: seller.name });
      load();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudieron pagar las comisiones."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="handover-commissions" aria-label="Pagar comisiones con esta entrega">
      <p className="handover-commissions__title">Pagar comisiones con esta entrega</p>
      {state.loading ? (
        <p className="handover-commissions__hint">Cargando las comisiones pendientes…</p>
      ) : state.error ? (
        <p className="handover-commissions__hint">{state.error}</p>
      ) : state.sellers.length === 0 ? (
        <p className="handover-commissions__hint">No hay comisiones pendientes en {session.branchName || "esta sucursal"}.</p>
      ) : (
        <ul className="handover-commissions__list">
          {state.sellers.map((seller) => (
            <li key={seller.iduser}>
              <span>
                <strong>{seller.name}</strong>
                <small>
                  {seller.sales} {seller.sales === 1 ? "venta" : "ventas"} con comisión
                </small>
              </span>
              <strong>{formatCurrency(seller.pending)}</strong>
              <Button variant="outline" icon="wallet" disabled={busy !== null || seller.pending > left} onClick={() => pay(seller)}>
                {busy === seller.iduser ? "Pagando…" : seller.pending > left ? "No alcanza" : "Pagar"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {paid.length > 0 && (
        <ul className="handover-commissions__paid">
          {paid.map((payout) => (
            <li key={payout.id}>
              <span>
                <strong>{payout.number}</strong> · {payout.seller} · {formatCurrency(payout.amount)}
              </span>
              {payout.id && <PrintButtons path={payoutReceiptPath(payout.id)} tirillaLabel="Tirilla" cartaLabel="Carta" />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default HandoverCommissions;
