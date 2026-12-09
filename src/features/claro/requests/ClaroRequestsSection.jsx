import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import usePermissions from "../../auth/usePermissions";
import useActiveBranch from "../../branches/useActiveBranch";
import { claroApi } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { DoneCheck, PrintButtons } from "../inventory/shared";
import { formatDateTime, unitCodes } from "../inventory/format";
import "./claroRequests.css";

const STATUS = {
  pendiente: ["Pendiente", "claro-badge--warn"],
  enviado: ["Enviado", "claro-badge--ok"],
  rechazado: ["Rechazado", "claro-badge--loss"],
  cancelado: ["Cancelado", "claro-badge--off"],
};
const FILTERS = [
  { value: "abiertos", label: "Pendientes" },
  { value: "todos", label: "Todos" },
];

/** Pedido ya lleno desde Vender: se revisa la cantidad, se deja una nota y se envía. */
const NewRequestForm = ({ initial, branchName, onClose, onCreated }) => {
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const max = initial.source.quantity ?? 50;

  const submit = async (event) => {
    event.preventDefault();
    const amount = Number(quantity);
    if (!(amount >= 1)) return setError("Escribe cuántas pides.");
    if (amount > max) return setError(`${initial.source.name} tiene ${max}: no pidas más.`);
    setBusy(true);
    setError("");
    try {
      const record = await claroApi.createRequest({
        idbranch: initial.idbranch,
        idsource: initial.source.id,
        idproduct: initial.product.id,
        quantity: amount,
        ...(notes.trim() && { notes: notes.trim() }),
        idempotencykey: key,
      });
      onCreated(record);
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo enviar el pedido."));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <div className="claro-req__route">
        <span>
          <small>Pide</small>
          <strong>{branchName ?? "Tu sucursal"}</strong>
        </span>
        <span className="claro-req__arrow" aria-hidden="true">
          ←
        </span>
        <span>
          <small>Le pide a</small>
          <strong>{initial.source.name}</strong>
          <em>{initial.source.quantity === 1 ? "1 disponible" : `${initial.source.quantity} disponibles`}</em>
        </span>
      </div>
      <div className="claro-req__product">
        <span className="claro-req__seal" aria-hidden="true">
          C
        </span>
        <span className="claro-cell">
          <strong>{initial.product.name}</strong>
          <small>
            {initial.product.brand} · {initial.product.reference} · {formatCurrency(initial.product.saleprice)}
          </small>
        </span>
      </div>
      <div className="claro-form__grid">
        <Field label="Cantidad" type="number" min="1" max={max} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        <Field label="Nota (opcional)" placeholder="Ej: cliente esperando en la tienda" value={notes} onChange={(event) => setNotes(event.target.value)} />
      </div>
      {error && <p className="claro-form__error">{error}</p>}
      <div className="claro-form__actions">
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Enviando…" : "Enviar pedido"}
        </Button>
      </div>
    </form>
  );
};

/** La sucursal que lo tiene elige los IMEI que envía (crea el traslado). */
const DispatchForm = ({ request, onClose, onDone }) => {
  const { data, loading, error: loadError } = useLoad(() => claroApi.requestDispatchOptions(request.id), [request.id], "No se pudieron cargar las unidades.");
  const [chosen, setChosen] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = (id) =>
    setChosen((current) => (current.includes(id) ? current.filter((item) => item !== id) : current.length >= request.quantity ? current : [...current, id]));

  const submit = async () => {
    if (chosen.length === 0) return setError("Elige las unidades que envías.");
    setBusy(true);
    setError("");
    try {
      onDone(await claroApi.dispatchRequest(request.id, { unitIds: chosen }));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo despachar."));
      setBusy(false);
    }
    return undefined;
  };

  if (loading || loadError) return <SectionState loading={loading} error={loadError} label="unidades" />;
  return (
    <div className="claro-form">
      <p className="claro-form__note">
        {request.branch?.nameBranch} pide {request.quantity === 1 ? "1 unidad" : `${request.quantity} unidades`} de <strong>{request.product?.name}</strong>. Elige
        cuáles envías: se registra el traslado y quedan en {request.branch?.nameBranch}.
      </p>
      {data.units.length === 0 ? (
        <p className="claro-form__error">Ya no hay unidades disponibles de este producto aquí: rechaza el pedido.</p>
      ) : (
        <ul className="claro-req__units">
          {data.units.map((unit) => (
            <li key={unit.id}>
              <label className={`claro-req__unit ${chosen.includes(unit.id) ? "is-chosen" : ""}`.trim()}>
                <input type="checkbox" checked={chosen.includes(unit.id)} onChange={() => toggle(unit.id)} />
                <span>{unitCodes(unit)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <p className="claro-form__note">
        Elegidas: {chosen.length} de {request.quantity}.
      </p>
      {error && <p className="claro-form__error">{error}</p>}
      <div className="claro-form__actions">
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button icon="check" disabled={busy || chosen.length === 0} onClick={submit}>
          {busy ? "Enviando…" : "Enviar y registrar traslado"}
        </Button>
      </div>
    </div>
  );
};

const RejectForm = ({ request, onClose, onDone }) => {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (reason.trim().length < 3) return setError("Escribe por qué no lo envías.");
    setBusy(true);
    try {
      onDone(await claroApi.rejectRequest(request.id, { reason: reason.trim() }));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo rechazar."));
      setBusy(false);
    }
    return undefined;
  };
  return (
    <form className="claro-form" onSubmit={submit}>
      <Field label="Motivo" required placeholder="Ej: está apartado para otro cliente" value={reason} onChange={(event) => setReason(event.target.value)} />
      {error && <p className="claro-form__error">{error}</p>}
      <div className="claro-form__actions">
        <Button variant="outline" onClick={onClose}>
          Volver
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Guardando…" : "Rechazar pedido"}
        </Button>
      </div>
    </form>
  );
};

/**
 * Claro → Pedidos entre sucursales (Fase 68). «Me piden»: despachar con los IMEI o rechazar. «Pedí»: lo que mi
 * sucursal pidió (cancelar si sigue pendiente). Los pedidos nuevos salen de Vender → modo Claro → «Pedir».
 */
const ClaroRequestsSection = ({ canStock }) => {
  const toast = useToast();
  const { can } = usePermissions();
  const location = useLocation();
  const navigate = useNavigate();
  const { branches, activeBranchId } = useActiveBranch();
  const [box, setBox] = useState(canStock ? "incoming" : "mine");
  const [status, setStatus] = useState("abiertos");
  const [creating, setCreating] = useState(() => location.state?.claroRequest ?? null);
  const [dispatching, setDispatching] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [done, setDone] = useState(null);

  // El pedido lleno llega una sola vez: se limpia del historial para que no vuelva a abrirse
  useEffect(() => {
    if (location.state?.claroRequest) navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const { data, loading, error, reload } = useLoad(() => claroApi.requests({ box, status, ...(activeBranchId && { idbranch: activeBranchId }) }), [box, status, activeBranchId], "No se pudieron cargar los pedidos.");
  const { data: summary, reload: reloadSummary } = useLoad(() => claroApi.requestsSummary(), [], "");
  const refresh = () => {
    reload({ silent: true });
    reloadSummary({ silent: true });
  };

  const cancel = async (request) => {
    try {
      await claroApi.cancelRequest(request.id);
      toast.success(`Pedido ${request.number} cancelado.`);
      refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo cancelar."));
    }
  };

  const branchName = (id) => branches.find((branch) => branch.id === Number(id))?.name;

  const renderList = () => {
    if ((loading && !data) || error) return <SectionState loading={loading && !data} error={error} onRetry={reload} label="pedidos" />;
    if (data.length === 0) {
      return (
        <StateMessage
          icon="inbox"
          title={box === "incoming" ? "Nadie te ha pedido equipos" : "No has pedido equipos"}
          text={box === "incoming" ? "Aquí llegan los equipos Claro que otra sucursal te pide." : "Para pedir, en Ventas → Vender toca «Claro», busca el equipo y toca «Pedir» en la sucursal que lo tiene."}
        />
      );
    }
    return (
      <ul className="claro-req__list">
        {data.map((request, index) => {
          const [label, tone] = STATUS[request.status];
          return (
            <li key={request.id} className={`claro-req__card claro-req__card--${request.status}`} style={{ "--i": Math.min(index, 8) }}>
              <div className="claro-req__card-main">
                <span className="claro-req__seal" aria-hidden="true">
                  C
                </span>
                <span className="claro-cell">
                  <strong>
                    {request.number} · {request.product?.name}
                  </strong>
                  <small>
                    {request.branch?.nameBranch} le pide a {request.source?.nameBranch} · {request.quantity === 1 ? "1 unidad" : `${request.quantity} unidades`} ·{" "}
                    {formatDateTime(request.createdat)} · {request.requester}
                  </small>
                  {request.notes && <small className="claro-req__note">«{request.notes}»</small>}
                  {request.status === "rechazado" && request.reason && <small className="claro-req__reason">Motivo: {request.reason}</small>}
                  {request.transfer && <small>Traslado {request.transfer.number}</small>}
                </span>
              </div>
              <div className="claro-req__card-side">
                <span className={`claro-badge ${tone}`}>{label}</span>
                {request.status === "pendiente" && box === "incoming" && canStock && (
                  <span className="claro-req__actions">
                    <Button variant="outline" onClick={() => setRejecting(request)}>
                      Rechazar
                    </Button>
                    <Button icon="truck" onClick={() => setDispatching(request)}>
                      Despachar
                    </Button>
                  </span>
                )}
                {request.status === "pendiente" && box === "mine" && can("claro.sell") && (
                  <Button variant="outline" onClick={() => cancel(request)}>
                    Cancelar
                  </Button>
                )}
                {request.transfer && <PrintButtons kind="transfers" id={request.transfer.id} />}
              </div>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="claro-stack">
      <p className="claro-intro">
        Pide equipos Claro a otra sucursal desde Vender (modo Claro → «Pedir»). La sucursal que los tiene los despacha eligiendo los IMEI: queda registrado el
        traslado.
      </p>
      <div className="claro-req__bar">
        <div className="claro-req__tabs" role="tablist">
          <button type="button" role="tab" aria-selected={box === "incoming"} className={box === "incoming" ? "is-active" : ""} onClick={() => setBox("incoming")}>
            Me piden {summary?.toDispatch > 0 && <span className="claro-req__count">{summary.toDispatch}</span>}
          </button>
          <button type="button" role="tab" aria-selected={box === "mine"} className={box === "mine" ? "is-active" : ""} onClick={() => setBox("mine")}>
            Pedí {summary?.waiting > 0 && <span className="claro-req__count">{summary.waiting}</span>}
          </button>
        </div>
        <div className="claro-req__filters">
          {FILTERS.map((filter) => (
            <button key={filter.value} type="button" className={status === filter.value ? "is-active" : ""} onClick={() => setStatus(filter.value)}>
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {renderList()}

      <Modal open={Boolean(creating)} title="Pedir a otra sucursal" subtitle="Equipo Claro" icon="truck" onClose={() => setCreating(null)}>
        {creating && (
          <NewRequestForm
            initial={creating}
            branchName={branchName(creating.idbranch)}
            onClose={() => setCreating(null)}
            onCreated={(record) => {
              setCreating(null);
              setBox("mine");
              setStatus("abiertos");
              setDone({ title: `Pedido ${record.number} enviado`, text: `${record.source?.nameBranch} lo ve en Claro → Pedidos y lo despacha con los IMEI.` });
              refresh();
            }}
          />
        )}
      </Modal>
      <Modal open={Boolean(dispatching)} title={`Despachar ${dispatching?.number ?? ""}`} subtitle="Elige los IMEI que envías" icon="truck" onClose={() => setDispatching(null)}>
        {dispatching && (
          <DispatchForm
            request={dispatching}
            onClose={() => setDispatching(null)}
            onDone={(record) => {
              setDispatching(null);
              setDone({ title: `Pedido ${record.number} enviado`, text: `Se registró el traslado ${record.transfer?.number}. Imprime el comprobante para que viaje con los equipos.`, transfer: record.transfer });
              refresh();
            }}
          />
        )}
      </Modal>
      <Modal open={Boolean(rejecting)} title={`Rechazar ${rejecting?.number ?? ""}`} icon="x" onClose={() => setRejecting(null)}>
        {rejecting && (
          <RejectForm
            request={rejecting}
            onClose={() => setRejecting(null)}
            onDone={() => {
              setRejecting(null);
              toast.success("Pedido rechazado.");
              refresh();
            }}
          />
        )}
      </Modal>
      <Modal open={Boolean(done)} title={done?.title ?? ""} icon="check" onClose={() => setDone(null)}>
        {done && (
          <div className="claro-done">
            <DoneCheck />
            <p className="claro-form__note">{done.text}</p>
            {done.transfer && <PrintButtons kind="transfers" id={done.transfer.id} />}
            <div className="claro-form__actions">
              <Button onClick={() => setDone(null)}>Listo</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ClaroRequestsSection;
