import { formatDateTime } from "../../administration/audit/auditOptions";
import { formatCurrency } from "../../../utils/money";
// Nombres de todos los medios de una venta (incluye Sistecrédito, Addi y Alocrédito, Fase 34)
import { getMethodLabel } from "../../sales/sales/useSales";
import StaleShiftNotice from "./StaleShiftNotice";
import "../cash.css";

/** Sobrante (+), faltante (−) o "Cuadró". */
const differenceLabel = (difference) =>
  difference === 0 ? "Cuadró" : `${difference > 0 ? "Sobraron" : "Faltaron"} ${formatCurrency(Math.abs(difference))}`;

/** Cifras del turno y sus movimientos (se usa en Mi caja y en el detalle de un turno). */
const SessionView = ({ session, actions }) => (
  <div className="my-cash">
    <header className="my-cash__head">
      <div>
        <p className="my-cash__register">
          {session.registerName} · {session.branchName}
        </p>
        <p className="my-cash__since">
          {session.userName} · abierta el {formatDateTime(session.openedAt)}
          {session.salesClosedAt && ` · dejó de vender el ${formatDateTime(session.salesClosedAt)}`}
          {session.openingNotes && ` · ${session.openingNotes}`}
        </p>
      </div>
      {session.status === "por_contar" && <span className="cash-tag cash-tag--pending">Por contar</span>}
      {session.status === "abierta" && <span className="cash-tag cash-tag--open">Vendiendo</span>}
    </header>

    <StaleShiftNotice session={session} />

    <div className="my-cash__cards">
      <div className="my-cash__card">
        <span className="my-cash__label">Base</span>
        <span className="my-cash__value">{formatCurrency(session.totals.opening)}</span>
      </div>
      <div className="my-cash__card">
        <span className="my-cash__label">Ingresos</span>
        <span className="my-cash__value">{formatCurrency(session.totals.income)}</span>
      </div>
      <div className="my-cash__card">
        <span className="my-cash__label">Ventas en efectivo</span>
        <span className="my-cash__value">{formatCurrency(session.totals.sales)}</span>
      </div>
      <div className="my-cash__card">
        <span className="my-cash__label">Retiros</span>
        <span className="my-cash__value">{formatCurrency(session.totals.withdrawals)}</span>
      </div>
      <div className="my-cash__card my-cash__card--main">
        <span className="my-cash__label">Efectivo esperado</span>
        <span className="my-cash__value">{formatCurrency(session.totals.expected)}</span>
      </div>
    </div>

    {session.outsideCash.length > 0 && (
      <section aria-labelledby="cash-outside-title" className="my-cash">
        <h2 className="cash-section-title" id="cash-outside-title">
          Fuera de la caja
        </h2>
        <p className="my-cash__since">Pagos de las ventas del turno que no son efectivo: no están en la caja.</p>
        <ul className="outside-cash">
          {session.outsideCash.map((row) => (
            <li key={row.method}>
              <span className="my-cash__label">{row.method === "credito" ? "Fiado" : getMethodLabel(row.method)}</span>
              <span className="my-cash__value">{formatCurrency(row.amount)}</span>
              <span className="cash-cell__secondary">
                {row.count} {row.count === 1 ? "pago" : "pagos"}
              </span>
            </li>
          ))}
        </ul>
      </section>
    )}

    {session.status === "cerrada" && (
      <section aria-labelledby="cash-close-title" className="my-cash">
        <h2 className="cash-section-title" id="cash-close-title">
          Cierre
        </h2>
        <div className="my-cash__cards">
          <div className="my-cash__card">
            <span className="my-cash__label">Contado</span>
            <span className="my-cash__value">{formatCurrency(session.countedAmount)}</span>
          </div>
          <div className="my-cash__card">
            <span className="my-cash__label">Diferencia</span>
            <span
              className={`my-cash__value ${session.difference ? `cash-movements__amount--${session.difference > 0 ? "in" : "out"}` : ""}`.trim()}
            >
              {differenceLabel(session.difference)}
            </span>
          </div>
        </div>
        {/* Fase 88: la Caja Claro se contó en el mismo cajón: lo de Claro se entrega aparte */}
        {session.claroDrawer?.handover != null && (
          <p className="cash-drawer__note" role="note">
            <strong>Mismo cajón que la {session.claroDrawer.registerName}.</strong> Se contaron juntas: de Claro había{" "}
            {formatCurrency(session.claroDrawer.counted)}, quedó su base de {formatCurrency(session.claroDrawer.kept)} en el cajón y se le entregan a Claro{" "}
            <strong>{formatCurrency(session.claroDrawer.handover)}</strong>. Lo de abajo es solo de la tienda.
          </p>
        )}
        {session.handoverAmount !== null && (
          <div className="my-cash__cards">
            <div className="my-cash__card">
              <span className="my-cash__label">Quedó en la caja</span>
              <span className="my-cash__value">{formatCurrency(session.keptAmount)}</span>
            </div>
            <div className="my-cash__card my-cash__card--main">
              <span className="my-cash__label">Para entregar</span>
              <span className="my-cash__value">{formatCurrency(session.handoverAmount)}</span>
            </div>
            {session.receivedAt && (
              <div className="my-cash__card">
                <span className="my-cash__label">Recibido</span>
                <span className="my-cash__value">{formatCurrency(session.receivedAmount)}</span>
              </div>
            )}
          </div>
        )}
        {session.countDenominations.length > 0 && (
          <dl className="cash-split cash-denominations">
            {session.countDenominations.map((row) => (
              <div key={row.value}>
                <dt>
                  {row.count} × {formatCurrency(row.value)} {row.value >= 2000 ? "(billete)" : "(moneda)"}
                </dt>
                <dd>{formatCurrency(row.value * row.count)}</dd>
              </div>
            ))}
            <div className="cash-split__main">
              {/* Fase 88: con la Caja Claro en el cajón, los billetes son de todo el cajón */}
              <dt>{session.claroDrawer?.counted != null ? "Contado en todo el cajón (tienda y Claro)" : "Contado por billetes y monedas"}</dt>
              <dd>{formatCurrency(session.countedAmount + (session.claroDrawer?.counted ?? 0))}</dd>
            </div>
          </dl>
        )}
        {session.keptDenominations && session.countDenominations.length > 0 && (
          <div className="kept-bills kept-bills--view">
            <header className="kept-bills__head">
              <strong>Qué se dejó en la caja (base) y qué se entregó</strong>
            </header>
            <dl className="cash-split cash-denominations">
              {session.countDenominations.map((row) => {
                const kept = session.keptDenominations.find((item) => item.value === row.value)?.count ?? 0;
                return (
                  <div key={row.value}>
                    <dt>{formatCurrency(row.value)}</dt>
                    <dd>
                      Deja {kept} · entrega {row.count - kept}
                    </dd>
                  </div>
                );
              })}
              <div className="cash-split__main">
                <dt>
                  {session.claroDrawer?.handover != null
                    ? `Base ${formatCurrency(session.keptAmount + session.claroDrawer.kept)} (tienda y Claro) · entrega ${formatCurrency(session.handoverAmount)} de la tienda y ${formatCurrency(session.claroDrawer.handover)} a Claro`
                    : `Base ${formatCurrency(session.keptAmount)} · entrega ${formatCurrency(session.handoverAmount)}`}
                </dt>
                <dd />
              </div>
            </dl>
          </div>
        )}
        <p className="my-cash__since">
          Contado el {formatDateTime(session.closedAt)}
          {session.closedByName && ` por ${session.closedByName}`}
          {session.closingNotes && ` · ${session.closingNotes}`}
        </p>
        {session.receivedAt ? (
          <p className="my-cash__since">
            Recibido el {formatDateTime(session.receivedAt)}
            {session.receivedByName && ` por ${session.receivedByName}`}
            {session.receivedNotes && ` · ${session.receivedNotes}`}
          </p>
        ) : (
          session.handoverAmount > 0 && <p className="my-cash__since">El administrador aún no confirma que recibió el dinero.</p>
        )}
      </section>
    )}

    {session.reopenedAt && (
      <p className="my-cash__since cash-reopened" role="note">
        {session.status === "cerrada" ? "Se reabrió" : "Reabierto"} el {formatDateTime(session.reopenedAt)}
        {session.reopenedByName && ` por ${session.reopenedByName}`}
        {session.reopenReason && ` · ${session.reopenReason}`}
        {session.reopenCount > 1 && ` (${session.reopenCount} veces)`}. El conteo anterior quedó en la auditoría.
      </p>
    )}

    {actions}

    <section aria-labelledby="cash-movements-title" className="my-cash">
      <h2 className="cash-section-title" id="cash-movements-title">
        Movimientos del turno
      </h2>
      {session.movements.length === 0 ? (
        <p className="my-cash__since">Aún no hay ingresos ni retiros.</p>
      ) : (
        <ul className="cash-movements">
          {[...session.movements].reverse().map((movement) => (
            <li key={movement.id} className="cash-movements__row">
              <div className="cash-movements__info">
                <strong>{movement.reason}</strong>
                <span className="cash-cell__secondary">
                  {movement.type === "ingreso" ? "Ingreso" : "Retiro"} · {formatDateTime(movement.createdAt)}
                  {movement.userName && ` · ${movement.userName}`}
                </span>
              </div>
              <span className={`cash-movements__amount cash-movements__amount--${movement.type === "ingreso" ? "in" : "out"}`}>
                {movement.type === "ingreso" ? "+" : "−"}
                {formatCurrency(movement.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  </div>
);

export default SessionView;
