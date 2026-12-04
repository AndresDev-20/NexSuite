import { Link } from "react-router-dom";
import Icon from "../../components/ui/Icon/Icon";
import { chatLink } from "./chatRequestHandoff";
import "./chatRequestHandoff.css";

/** Aviso arriba de la pantalla: de quién es la solicitud y lo que el vendedor debe revisar. */
const ChatRequestBanner = ({ request, notes = [], extra = null, onDismiss }) => {
  if (!request) return null;
  const units = request.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <aside className="chat-handoff-banner" aria-label="Solicitud del chat">
      <span className="chat-handoff-banner__icon" aria-hidden="true">
        <Icon name="mail" />
      </span>
      <div className="chat-handoff-banner__body">
        <strong>
          Solicitud de {request.type === "apartado" ? "apartado" : "compra"} del chat{request.who && ` · ${request.who}`}
        </strong>
        <span>
          {units} {units === 1 ? "unidad" : "unidades"} de {request.items.length} {request.items.length === 1 ? "producto" : "productos"}
          {request.branch && ` · pidió en ${request.branch.name}`}. Revisa y crea como siempre: los precios y ofertas se calculan de nuevo.
        </span>
        {extra}
        {notes.length > 0 && (
          <ul className="chat-handoff-banner__notes">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="chat-handoff-banner__actions">
        <Link className="chat-handoff-banner__link" to={chatLink(request.idconversation)}>
          Volver al chat
        </Link>
        <button type="button" className="chat-handoff-banner__link" onClick={onDismiss}>
          No usar
        </button>
      </div>
    </aside>
  );
};

export default ChatRequestBanner;
