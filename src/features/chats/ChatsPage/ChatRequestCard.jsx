import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Modal from "../../../components/feadback/Modal/Modal";
import { FormActions, FormLayout } from "../../../components/forms/FormLayout/FormLayout";
import useToast from "../../../components/feadback/Toast/useToast";
import usePermissions from "../../auth/usePermissions";
import { formatDateTime } from "../../administration/audit/auditOptions";
import { fetchPdf, printPdf } from "../../sales/sales/receipt";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { chatRequestDocumentPath, discardChatRequest } from "../useChats";
import { handoffState } from "../chatRequestHandoff";

const STATUS_LABEL = { abierta: "Abierta", convertida: "Convertida", descartada: "Descartada" };

/** Imprimir la solicitud en tirilla (80 mm) o carta: el PDF lo arma el servidor. */
const PrintRequest = ({ idconversation }) => {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const print = async (format) => {
    setBusy(format);
    try {
      printPdf(await fetchPdf(chatRequestDocumentPath(idconversation), { format }));
    } catch (error) {
      toast.error(getErrorMessage(error, "No se pudo preparar la solicitud para imprimir."));
    } finally {
      setBusy("");
    }
  };
  return (
    <>
      <Button variant="outline" icon="printer" disabled={Boolean(busy)} onClick={() => print("tirilla")}>
        {busy === "tirilla" ? "Preparando…" : "Tirilla"}
      </Button>
      <Button variant="outline" icon="printer" disabled={Boolean(busy)} onClick={() => print("carta")}>
        {busy === "carta" ? "Preparando…" : "Carta"}
      </Button>
    </>
  );
};

/** Quién es el cliente de la solicitud: el registrado, el que coincide con la cédula o lo que dio por el chat. */
const CustomerLine = ({ request, open }) => {
  if (request.customer) return <span>Cliente registrado: <strong>{request.customer.name}</strong>{request.customer.document && ` · CC ${request.customer.document}`}{request.customer.phone && ` · Tel. ${request.customer.phone}`}</span>;
  if (request.matchedCustomer) {
    return (
      <span>
        Dio: {request.given?.name} · CC {request.given?.document}{request.given?.phone && ` · Tel. ${request.given.phone}`} — <strong>ya está registrado como {request.matchedCustomer.name}</strong>
      </span>
    );
  }
  if (request.given) {
    return (
      <span>
        Dio: <strong>{request.given.name}</strong> · CC {request.given.document}{request.given.phone && ` · Tel. ${request.given.phone}`}
        {open && <em> — no está registrado: regístralo al convertir</em>}
      </span>
    );
  }
  return <span>Sin datos del cliente</span>;
};

/**
 * La solicitud de compra o de apartado que dejó el asistente (Fase 16.7): productos, cantidades, lo que hay
 * hoy en la sucursal, el cliente; convertirla en pedido a caja o apartado (abre la pantalla de siempre ya
 * llena), descartarla e imprimirla.
 */
const ChatRequestCard = ({ chat, onChanged }) => {
  const request = chat.request;
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = usePermissions();
  const [discarding, setDiscarding] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!request) return null;

  const open = request.status === "abierta";
  const canReply = can("chats.reply");
  const canOrder = can("sale-orders.create");
  // El apartado se hace desde Vender (necesita una caja abierta para el abono)
  const canLayaway = can("layaways.create") && can("sales.create");
  const go = (path) => navigate(path, { state: handoffState(chat, request) });

  const discard = async () => {
    setBusy(true);
    try {
      await discardChatRequest(chat.id, reason);
      toast.success("Solicitud descartada.");
      setDiscarding(false);
      setReason("");
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, "No se pudo descartar la solicitud."));
    } finally {
      setBusy(false);
    }
  };

  return (
    // Abierta: desplegada; la ya resuelta queda plegada para que se lea la conversación
    <details className={`chat-request chat-request--${request.status}`} open={open} aria-label="Solicitud del asistente">
      <summary className="chat-request__head">
        <strong>{request.typeLabel}</strong>
        <span className={`chat-tag chat-tag--request-${request.status}`}>{STATUS_LABEL[request.status]}</span>
        <span className="chat-request__when">
          {formatCurrency(request.total)} · {formatDateTime(request.createdat)}
        </span>
      </summary>

      <ul className="chat-request__items">
        {request.items.map((item) => {
          const short = item.available !== null && item.available < item.quantity;
          return (
            <li key={item.idproduct}>
              <span className="chat-request__qty">{item.quantity} ×</span>
              <span className="chat-request__name">
                {item.name}
                {item.offer && <span className="chat-request__offer">Oferta: {item.offer}</span>}
              </span>
              <span className="chat-request__price">{formatCurrency(item.price * item.quantity)}</span>
              {item.available !== null && (
                <span className={`chat-request__stock ${short ? "chat-request__stock--short" : ""}`.trim()}>
                  {short ? `Solo hay ${item.available}` : `Hay ${item.available}`}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="chat-request__total">
        <span>Total informativo (se recalcula al convertir)</span>
        <strong>{formatCurrency(request.total)}</strong>
      </p>

      <p className="chat-request__meta">
        <CustomerLine request={request} open={open} />
        <span>{request.branch ? `Sucursal: ${request.branch.name}` : "Sin sucursal elegida"}</span>
        {!open && request.resolution && (
          <span>
            {STATUS_LABEL[request.status]}: {request.resolution}
            {request.idsaleorder && ` #${request.idsaleorder}`}
            {request.resolver && ` · ${request.resolver.name}`}
            {request.resolvedat && ` · ${formatDateTime(request.resolvedat)}`}
          </span>
        )}
      </p>

      <div className="chat-request__actions">
        {open && canReply && canOrder && (
          <Button icon="cart" onClick={() => go("/ventas/pedido")}>
            Convertir en pedido a caja
          </Button>
        )}
        {open && canReply && canLayaway && (
          <Button variant={canOrder ? "outline" : undefined} icon="lock" onClick={() => go("/ventas/vender")}>
            Convertir en apartado
          </Button>
        )}
        {open && canReply && (
          <Button variant="outline" icon="x" onClick={() => setDiscarding(true)}>
            Descartar
          </Button>
        )}
        <PrintRequest idconversation={chat.id} />
      </div>

      <Modal open={discarding} icon="x" title="¿Descartar la solicitud?" subtitle="Queda en el historial con el motivo. El asistente puede tomar otra si el cliente la pide." busy={busy} onClose={() => setDiscarding(false)}>
        {discarding && (
          <FormLayout
            onSubmit={(event) => {
              event.preventDefault();
              discard();
            }}
          >
            <Field label="Motivo" maxLength={255} placeholder="Opcional. Ej: el cliente ya no lo quiere" data-autofocus value={reason} onChange={(event) => setReason(event.target.value)} />
            <FormActions>
              <Button variant="outline" onClick={() => setDiscarding(false)} disabled={busy}>
                Volver
              </Button>
              <Button type="submit" variant="danger" icon="x" disabled={busy}>
                {busy ? "Descartando…" : "Descartar"}
              </Button>
            </FormActions>
          </FormLayout>
        )}
      </Modal>
    </details>
  );
};

export default ChatRequestCard;
