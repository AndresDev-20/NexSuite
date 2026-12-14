import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import usePermissions from "../../auth/usePermissions";
import useActiveBranch from "../../branches/useActiveBranch";
import { formatDateTime } from "../../administration/audit/auditOptions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getUser } from "../../../utils/session";
import useChats, { CHAT_FILTERS, CHAT_STATUS, formatWaid } from "../useChats";
import "../../../styles/listPage.css";
import "../../../styles/sheet.css";
import ChatRequestCard from "./ChatRequestCard";
import ChatSettingsModal from "./ChatSettingsModal";
import ChatTrainingModal from "./ChatTrainingModal";
import "./chatsPage.css";

const LIST_REFRESH_MS = 15000;
const DETAIL_REFRESH_MS = 8000;
const SENDER_LABEL = { cliente: "Cliente", bot: "Asistente", vendedor: "Vendedor", sistema: "Sistema" };
const ZONE = "America/Bogota";

const timeFormatter = new Intl.DateTimeFormat("es-CO", { timeZone: ZONE, hour: "numeric", minute: "2-digit" });
const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const longDayFormatter = new Intl.DateTimeFormat("es-CO", { timeZone: ZONE, weekday: "long", day: "numeric", month: "long" });
const shortDayFormatter = new Intl.DateTimeFormat("es-CO", { timeZone: ZONE, day: "numeric", month: "short" });

const timeOf = (value) => (value ? timeFormatter.format(new Date(value)) : "");
const dayKey = (value) => dayKeyFormatter.format(new Date(value));
const todayKey = () => dayKey(Date.now());
const yesterdayKey = () => dayKey(Date.now() - 86400000);

/** En la lista: la hora si fue hoy, «Ayer» o la fecha corta. */
const whenOf = (value) => {
  if (!value) return "";
  const key = dayKey(value);
  if (key === todayKey()) return timeOf(value);
  if (key === yesterdayKey()) return "Ayer";
  return shortDayFormatter.format(new Date(value));
};

/** Separador de día dentro de la conversación. */
const dayLabel = (value) => {
  const key = dayKey(value);
  if (key === todayKey()) return "Hoy";
  if (key === yesterdayKey()) return "Ayer";
  const text = longDayFormatter.format(new Date(value));
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const nameOf = (chat) => chat.name || formatWaid(chat.waid, chat.username);
const initials = (text) => {
  const words = String(text ?? "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "?";
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
};
// Cada cliente con su color (siempre el mismo para la misma conversación)
const HUES = [352, 18, 38, 152, 188, 212, 262, 300];
const hueOf = (id) => HUES[Math.abs(Number(id) || 0) % HUES.length];

const StatusTag = ({ status }) => (
  <span className={`chat-tag chat-tag--${status}`}>
    <span className="chat-tag__dot" aria-hidden="true" />
    {CHAT_STATUS[status]?.label ?? status}
  </span>
);

const VerifiedTag = () => (
  <span className="chat-tag chat-tag--verified" title="Confirmó los últimos 4 dígitos de su cédula (vale 24 horas)">
    <Icon name="shield" /> Verificado
  </span>
);

/** Avatar con las iniciales y un punto con el estado de la conversación. */
const Avatar = ({ chat, size = "md" }) => (
  <span className={`chat-avatar chat-avatar--${size}`} style={{ "--hue": hueOf(chat.id) }} aria-hidden="true">
    {initials(chat.name || chat.username || "")}
    <span className={`chat-avatar__status chat-avatar__status--${chat.status}`} />
  </span>
);

const SendIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" fill="currentColor" />
  </svg>
);

/** Una fila de la lista: avatar, nombre, hace cuánto, estado y el último mensaje. */
const ChatRow = ({ chat, selected, onSelect, index }) => {
  const last = chat.lastMessage;
  return (
    <li className="chat-row-wrap" style={{ "--i": Math.min(index, 14) }}>
      <button type="button" className={`chat-row ${selected ? "chat-row--on" : ""} ${chat.status === "esperando" ? "chat-row--waiting" : ""}`.trim()} aria-current={selected ? "true" : undefined} onClick={() => onSelect(chat.id)}>
        <Avatar chat={chat} />
        <span className="chat-row__body">
          <span className="chat-row__top">
            <strong className="chat-row__name">{nameOf(chat)}</strong>
            <span className="chat-row__time">{whenOf(last?.createdat ?? chat.updatedAt)}</span>
          </span>
          {last && (
            <span className="chat-row__last">
              {last.sender !== "cliente" && <span className={`chat-row__sender chat-row__sender--${last.sender}`}>{SENDER_LABEL[last.sender]}: </span>}
              {last.body}
            </span>
          )}
          <span className="chat-row__middle">
            <StatusTag status={chat.status} />
            {/* Fase 16.7: el asistente dejó una solicitud por convertir; el cliente se verificó con su cédula */}
            {chat.openRequest && <span className="chat-tag chat-tag--request">Solicitud</span>}
            {chat.verified && <VerifiedTag />}
            {(chat.agent || chat.branch) && <span className="chat-row__branch">{[chat.agent?.name, chat.branch?.name].filter(Boolean).join(" · ")}</span>}
          </span>
        </span>
      </button>
    </li>
  );
};

/** Los mensajes como en WhatsApp: el cliente a la izquierda; el asistente y el vendedor a la derecha; un separador por día. */
const Messages = ({ messages }) => {
  const scroller = useRef(null);
  const seen = useRef(0);
  const [showJump, setShowJump] = useState(false);

  const nearBottom = () => {
    const box = scroller.current;
    return !box || box.scrollHeight - box.scrollTop - box.clientHeight < 140;
  };

  // Al abrir, al fondo de una; con un mensaje nuevo, baja suave si ya estaba abajo (si no, muestra el botón)
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const first = seen.current === 0;
    if (first || nearBottom()) {
      box.scrollTo({ top: box.scrollHeight, behavior: first ? "auto" : "smooth" });
    } else if (messages.length > seen.current) {
      setShowJump(true);
    }
    seen.current = messages.length;
  }, [messages.length]);

  const jump = () => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
    setShowJump(false);
  };

  const rows = [];
  let lastDay = null;
  messages.forEach((message, index) => {
    const key = dayKey(message.createdAt);
    if (key !== lastDay) {
      rows.push(
        <li key={`day-${key}`} className="chat-day">
          <span>{dayLabel(message.createdAt)}</span>
        </li>
      );
      lastDay = key;
    }
    const previous = messages[index - 1];
    const grouped = previous && previous.sender === message.sender && dayKey(previous.createdAt) === key && message.sender !== "sistema";
    rows.push(
      message.sender === "sistema" ? (
        <li key={message.id} className="chat-note">
          <Icon name="clock" />
          <span>
            {message.body} · {timeOf(message.createdAt)}
          </span>
        </li>
      ) : (
        <li key={message.id} className={`chat-bubble chat-bubble--${message.sender} ${grouped ? "chat-bubble--grouped" : ""} ${message.failed ? "chat-bubble--failed" : ""}`.trim()}>
          {message.sender !== "cliente" && !grouped && (
            <span className="chat-bubble__who">
              {message.sender === "bot" && <Icon name="sparkles" />}
              {message.sender === "vendedor" ? message.user || "Vendedor" : "Asistente"}
            </span>
          )}
          <span className="chat-bubble__body">{message.body}</span>
          <span className="chat-bubble__meta">
            {timeOf(message.createdAt)}
            {message.failed ? (
              <span className="chat-bubble__failed">
                <Icon name="alert" /> No se pudo enviar
              </span>
            ) : (
              message.sender !== "cliente" && (
                <svg className="chat-bubble__check" viewBox="0 0 18 12" width="16" height="11" aria-hidden="true">
                  <path d="M1 6.5 4.6 10 11 2M7 10l.6.6L17 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )
            )}
          </span>
        </li>
      )
    );
  });

  return (
    <div className="chat-thread">
      <ol className="chat-messages" ref={scroller} aria-label="Mensajes de la conversación" onScroll={() => nearBottom() && setShowJump(false)}>
        {messages.length === 0 && <li className="chat-note">Todavía no hay mensajes.</li>}
        {rows}
      </ol>
      {showJump && (
        <button type="button" className="chat-jump" onClick={jump}>
          <Icon name="chevron" /> Mensajes nuevos
        </button>
      )}
    </div>
  );
};

/** Lo que se ve sin conversación abierta: burbujas que flotan y una ayuda. */
const EmptyDetail = () => (
  <div className="chat-welcome">
    <div className="chat-welcome__art" aria-hidden="true">
      <span className="chat-welcome__bubble chat-welcome__bubble--a">¿Tienen el A16?</span>
      <span className="chat-welcome__bubble chat-welcome__bubble--b">
        <Icon name="sparkles" /> Sí, en 3 sucursales
      </span>
      <span className="chat-welcome__bubble chat-welcome__bubble--c">¡Te lo aparto! 🙌</span>
    </div>
    <h2 className="chat-welcome__title">Elige una conversación</h2>
    <p className="chat-welcome__text">Aquí ves todo lo que habló el cliente con el asistente y le respondes por WhatsApp.</p>
  </div>
);

const DetailSkeleton = () => (
  <div className="chat-skeleton" role="status" aria-live="polite">
    <span className="chats-sr">Abriendo la conversación…</span>
    <div className="chat-skeleton__head" />
    {[60, 45, 70, 35, 55].map((width, index) => (
      <div key={index} className={`chat-skeleton__bubble ${index % 2 ? "chat-skeleton__bubble--right" : ""}`.trim()} style={{ "--w": `${width}%`, "--i": index }} />
    ))}
  </div>
);

/**
 * Bandeja «Chats» (Fase 16.2; diseño nuevo 2026-12-14): las conversaciones de WhatsApp. El asistente atiende hasta
 * que el cliente quiere comprar o pide una persona; entonces quedan «esperando» y un vendedor las toma y responde
 * por el mismo WhatsApp. La sucursal activa filtra. En celular se ve la lista o la conversación, una a la vez.
 */
const ChatsPage = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canReply = can("chats.reply");
  const canConfigure = can("chats.settings");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [trainingOpen, setTrainingOpen] = useState(false);
  // «Volver al chat» desde Pedido a caja o Vender abre la conversación: /ventas/chats?chat=ID
  const [searchParams, setSearchParams] = useSearchParams();
  const me = getUser()?.id;
  const { activeBranchId } = useActiveBranch();
  const { items, total, loading, error, getChats, getChat, takeChat, replyChat, closeChat, returnToBot } = useChats();
  const [filter, setFilter] = useState("abiertas");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(() => Number(searchParams.get("chat")) || null);
  const [detail, setDetail] = useState({ chat: null, loading: false, error: "" });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  const params = useMemo(() => {
    const term = search.trim();
    return { ...CHAT_FILTERS.find((item) => item.value === filter).params, ...(activeBranchId && { idbranch: activeBranchId }), ...(term && { search: term }) };
  }, [filter, activeBranchId, search]);

  useEffect(() => {
    getChats(params);
    const timer = setInterval(() => getChats(params, { silent: true }), LIST_REFRESH_MS);
    return () => clearInterval(timer);
  }, [params, getChats]);

  const loadDetail = useCallback(
    async (id, { silent = false } = {}) => {
      if (!silent) setDetail({ chat: null, loading: true, error: "" });
      try {
        const chat = await getChat(id);
        setDetail({ chat, loading: false, error: "" });
      } catch (err) {
        if (!silent) setDetail({ chat: null, loading: false, error: getErrorMessage(err, "No se pudo abrir la conversación.") });
      }
    },
    [getChat]
  );

  useEffect(() => {
    if (!selectedId) return undefined;
    loadDetail(selectedId);
    const timer = setInterval(() => loadDetail(selectedId, { silent: true }), DETAIL_REFRESH_MS);
    return () => clearInterval(timer);
  }, [selectedId, loadDetail]);

  // El cuadro de texto crece con lo que se escribe (hasta 6 líneas)
  useLayoutEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 150)}px`;
  }, [text]);

  const select = (id) => {
    setSelectedId(id);
    setText("");
    if (searchParams.has("chat")) setSearchParams({}, { replace: true });
  };

  /** Ejecuta una acción sobre la conversación abierta y refresca la lista. */
  const act = async (action, success) => {
    setBusy(true);
    try {
      const chat = await action();
      setDetail({ chat, loading: false, error: "" });
      if (success) toast.success(success);
      getChats(params, { silent: true });
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo completar la acción."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const chat = detail.chat;
  const mine = chat?.status === "atendida" && chat.agent?.id === me;
  const otherAgent = chat?.status === "atendida" && chat.agent && chat.agent.id !== me;
  const canWrite = canReply && chat && chat.status !== "cerrada" && chat.window.open && !otherAgent;

  const send = async (event) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || !chat) return;
    if (await act(() => replyChat(chat.id, body))) {
      setText("");
      input.current?.focus();
    }
  };

  const renderList = () => {
    if (loading && items.length === 0) {
      return (
        <ul className="chats-list" aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <li key={index} className="chat-row-skeleton" style={{ "--i": index }}>
              <span className="chat-row-skeleton__avatar" />
              <span className="chat-row-skeleton__lines">
                <span />
                <span />
              </span>
            </li>
          ))}
        </ul>
      );
    }
    if (error) {
      return (
        <StateMessage tone="error" icon="alert" title="No pudimos cargar los chats" text={error}>
          <Button variant="outline" icon="refresh" onClick={() => getChats(params)}>
            Reintentar
          </Button>
        </StateMessage>
      );
    }
    if (items.length === 0) {
      return (
        <div className="chats-empty">
          <span className="chats-empty__icon" aria-hidden="true">
            <Icon name={filter === "esperando" ? "check" : "inbox"} />
          </span>
          <strong>{filter === "esperando" ? "Nadie está esperando vendedor" : search.trim() ? "Nada coincide con la búsqueda" : "No hay conversaciones aquí"}</strong>
          <span>{filter === "esperando" ? "Todos los clientes están atendidos. 🎉" : "Prueba con otro filtro."}</span>
        </div>
      );
    }
    return (
      <ul className="chats-list" aria-label="Conversaciones" key={`${filter}-${activeBranchId ?? "all"}`}>
        {items.map((item, index) => (
          <ChatRow key={item.id} chat={item} index={index} selected={item.id === selectedId} onSelect={select} />
        ))}
      </ul>
    );
  };

  const renderDetail = () => {
    if (!selectedId) return <EmptyDetail />;
    if (detail.loading) return <DetailSkeleton />;
    if (detail.error) return <StateMessage tone="error" icon="alert" title="No pudimos abrir la conversación" text={detail.error} />;
    if (!chat) return null;
    const actions = canReply && chat.status !== "cerrada";
    return (
      <div className="chat-pane" key={chat.id}>
        <header className="chat-head">
          <button type="button" className="chat-head__back" onClick={() => setSelectedId(null)} aria-label="Volver a la lista">
            <Icon name="chevron" />
          </button>
          <Avatar chat={chat} size="lg" />
          <div className="chat-head__who">
            <strong>{nameOf(chat)}</strong>
            <span>
              {formatWaid(chat.waid, chat.username)}
              {chat.customer && ` · cliente registrado: ${chat.customer.name}`}
            </span>
          </div>
          <div className="chat-head__tags">
            {chat.verified && <VerifiedTag />}
            <StatusTag status={chat.status} />
          </div>
        </header>

        {actions && (
          <div className="chat-actions">
            {(chat.status === "esperando" || chat.status === "bot") && (
              <Button icon="check" disabled={busy} onClick={() => act(() => takeChat(chat.id), "Tomaste la conversación.")}>
                Tomar
              </Button>
            )}
            {(chat.status === "esperando" || mine) && (
              <Button variant="outline" icon="sparkles" disabled={busy} onClick={() => act(() => returnToBot(chat.id), "El asistente vuelve a atenderla.")}>
                Devolver al asistente
              </Button>
            )}
            <Button variant="outline" icon="x" disabled={busy} onClick={() => act(() => closeChat(chat.id), "Conversación cerrada.")}>
              Cerrar
            </Button>
          </div>
        )}

        {chat.handoffReason && chat.status !== "bot" && (
          <p className="chat-handoff">
            <Icon name="bell" />
            <span>
              <strong>Motivo:</strong> {chat.handoffReason}
              {chat.branch && ` · ${chat.branch.name}`}
              {chat.agent && ` · la atiende ${chat.agent.id === me ? "tú" : chat.agent.name}`}
            </span>
          </p>
        )}

        <ChatRequestCard chat={chat} onChanged={() => loadDetail(chat.id, { silent: true }).then(() => getChats(params, { silent: true }))} />

        <Messages messages={chat.messages} />

        {actions && (
          <form className="chat-reply" onSubmit={send}>
            {!chat.window.open ? (
              <p className="chat-reply__note">
                <Icon name="clock" /> Pasaron más de 24 horas desde el último mensaje del cliente: WhatsApp no deja escribirle hasta que vuelva a escribir.
              </p>
            ) : otherAgent ? (
              <p className="chat-reply__note">
                <Icon name="users" /> La atiende {chat.agent.name}.
              </p>
            ) : (
              <>
                <div className="chat-reply__box">
                  <label className="chats-sr" htmlFor="chat-reply-text">
                    Mensaje para el cliente
                  </label>
                  <textarea
                    id="chat-reply-text"
                    ref={input}
                    className="chat-reply__input"
                    rows={1}
                    maxLength={4000}
                    placeholder={chat.status === "atendida" ? "Escribe un mensaje" : "Escribe un mensaje (al enviarlo tomas la conversación)"}
                    value={text}
                    disabled={!canWrite || busy}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) send(event);
                    }}
                  />
                  <button type="submit" className={`chat-reply__send ${text.trim() ? "chat-reply__send--ready" : ""}`.trim()} disabled={!canWrite || busy || !text.trim()} aria-label="Enviar">
                    {busy ? <span className="chat-reply__spinner" aria-hidden="true" /> : <SendIcon />}
                  </button>
                </div>
                {chat.window.closesAt && <p className="chat-reply__hint">{`Puedes escribirle hasta el ${formatDateTime(chat.window.closesAt)}.`.replace(/(m\.)\.$/, "$1")} Enter envía; Mayús + Enter, otra línea.</p>}
              </>
            )}
          </form>
        )}
      </div>
    );
  };

  return (
    <section className="list-page chats-page">
      <header className="chats-hero">
        <div className="chats-hero__text">
          <h1 className="list-page__title">Chats</h1>
          <p className="list-page__subtitle">
            <span className="chats-hero__live" aria-hidden="true" />
            WhatsApp del negocio: el asistente responde y, cuando el cliente quiere comprar, lo atiende un vendedor.
          </p>
        </div>
        {canConfigure && (
          <div className="chats-page__actions">
            <Button variant="outline" icon="sparkles" onClick={() => setTrainingOpen(true)}>
              Entrenar al asistente
            </Button>
            <Button variant="outline" icon="settings" onClick={() => setSettingsOpen(true)}>
              Ajustes
            </Button>
          </div>
        )}
      </header>

      <div className={`chats ${selectedId ? "chats--detail" : ""}`.trim()}>
        <aside className="chats__list">
          <div className="chats__filters">
            <div className="chats__search">
              <Icon name="search" />
              <input
                type="search"
                placeholder="Buscar por nombre o número"
                aria-label="Buscar por nombre o número"
                value={search}
                maxLength={60}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="chats__tabs" role="group" aria-label="Filtrar conversaciones">
              {CHAT_FILTERS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`chats__tab ${filter === item.value ? "chats__tab--on" : ""} chats__tab--${item.value}`.trim()}
                  aria-pressed={filter === item.value}
                  onClick={() => setFilter(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="chats__count">
              {total} {total === 1 ? "conversación" : "conversaciones"}
            </span>
          </div>
          {renderList()}
        </aside>
        <section className="chats__detail" aria-label="Conversación">
          {renderDetail()}
        </section>
      </div>

      <ChatSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => {
          setSettingsOpen(false);
          toast.success("Ajustes del chat guardados.");
        }}
      />
      <ChatTrainingModal
        open={trainingOpen}
        onClose={() => setTrainingOpen(false)}
        onSaved={() => {
          setTrainingOpen(false);
          toast.success("Listo: el asistente ya usa lo que le enseñaste.");
        }}
      />
    </section>
  );
};

export default ChatsPage;
