import { useEffect, useRef, useState } from "react";
import Modal from "../../../components/feadback/Modal/Modal";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import { FormActions, FormLayout } from "../../../components/forms/FormLayout/FormLayout";
import { formatDateTime } from "../../administration/audit/auditOptions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getChatSettings, testChatAssistant, updateChatSettings } from "../useChats";

// Los mismos límites del servidor (chats.schemas.js)
const MAX_RULES = 4000;
const MAX_FAQS = 40;
const MAX_QUESTION = 200;
const MAX_ANSWER = 1000;
const MAX_TEST_MESSAGES = 20;

const RULES_PLACEHOLDER = `Escribe cómo quieres que atienda. Por ejemplo:
- El cliente recoge el producto en la sucursal donde está; no hacemos traslados.
- Los domicilios solo en el centro y los coordina un asesor.
- Si preguntan por reparaciones, diles que pasen por la tienda para revisarlo.`;

const emptyFaq = () => ({ key: crypto.randomUUID(), question: "", answer: "" });
const withKeys = (faqs) => faqs.map((faq) => ({ ...faq, key: crypto.randomUUID() }));
/** Las preguntas completas, sin la llave de la pantalla. */
const cleanFaqs = (faqs) => faqs.map(({ question, answer }) => ({ question: question.trim(), answer: answer.trim() })).filter((faq) => faq.question && faq.answer);

/** Probar el asistente: la conversación vive solo en la pantalla; usa las reglas tal como están escritas. */
const TestPanel = ({ draft }) => {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy]);

  const full = messages.filter((message) => message.role !== "nota").length >= MAX_TEST_MESSAGES - 1;

  const send = async (event) => {
    event.preventDefault();
    const value = text.trim();
    if (!value || busy || full) return;
    const next = [...messages, { role: "cliente", text: value }];
    setMessages(next);
    setText("");
    setBusy(true);
    setError("");
    try {
      const result = await testChatAssistant({
        messages: next.filter((message) => message.role !== "nota").map(({ role, text: body }) => ({ role, text: body })),
        storerules: draft.storerules,
        faqs: draft.faqs,
      });
      setMessages((current) => [
        ...current,
        ...(result.reply ? [{ role: "asistente", text: result.reply }] : []),
        ...(result.handoff ? [{ role: "nota", text: `Con un cliente real pasaría a un vendedor: ${result.handoff}` }] : []),
      ]);
    } catch (err) {
      // 502/503 de esta ruta traen un aviso propio (sin llave o sin saldo de Anthropic): se muestra tal cual
      const own = [502, 503].includes(err?.response?.status) ? err.response.data?.message : null;
      setError(own || getErrorMessage(err, "El asistente no respondió. Intenta de nuevo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="chat-training__test" aria-label="Probar el asistente">
      <div className="chat-training__test-head">
        <div>
          <h3 className="chat-training__title">Probar</h3>
          <p className="chat-settings__note">Escribe como si fueras un cliente. Usa lo que está escrito aquí, aunque no lo hayas guardado. No se envía nada por WhatsApp.</p>
        </div>
        <Button variant="outline" icon="refresh" onClick={() => { setMessages([]); setError(""); }} disabled={busy || messages.length === 0}>
          Nueva prueba
        </Button>
      </div>

      <ol className="chat-training__messages" ref={listRef} aria-live="polite">
        {messages.length === 0 && <li className="chat-settings__note chat-training__empty">Ej: «¿Tienen el Redmi Note 13?» o «¿Hacen domicilios?»</li>}
        {messages.map((message, index) =>
          message.role === "nota" ? (
            <li key={index} className="chat-training__notice">{message.text}</li>
          ) : (
            <li key={index} className={`chat-bubble ${message.role === "cliente" ? "chat-bubble--cliente" : "chat-bubble--bot"}`}>
              <span className="chat-bubble__who">{message.role === "cliente" ? "Cliente (tú)" : "Asistente"}</span>
              <span className="chat-training__text">{message.text}</span>
            </li>
          )
        )}
        {busy && <li className="chat-settings__note chat-training__empty">El asistente está escribiendo…</li>}
      </ol>

      {error && <p className="chat-error" role="alert">{error}</p>}
      {full && <p className="chat-settings__note">Esta prueba llegó al límite de mensajes: dale «Nueva prueba».</p>}

      <form className="chat-training__compose" onSubmit={send}>
        <Field label="Mensaje del cliente" value={text} maxLength={1000} disabled={busy || full} onChange={(event) => setText(event.target.value)} placeholder="Escribe aquí…" />
        <Button type="submit" icon="check" disabled={busy || full || !text.trim()}>
          Enviar
        </Button>
      </form>
      <p className="chat-settings__note">Cada mensaje de prueba usa saldo de la IA (lo mismo que un cliente: muy poco).</p>
    </section>
  );
};

/** El formulario (se monta al abrir: carga lo guardado). */
const TrainingForm = ({ onClose, onSaved }) => {
  const [state, setState] = useState({ settings: null, loading: true, error: "" });
  const [rules, setRules] = useState("");
  const [faqs, setFaqs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getChatSettings()
      .then((settings) => {
        if (!active) return;
        setState({ settings, loading: false, error: "" });
        setRules(settings.storerules ?? "");
        setFaqs(withKeys(settings.faqs ?? []));
      })
      .catch((err) => active && setState({ settings: null, loading: false, error: getErrorMessage(err, "No se pudo cargar lo que sabe el asistente.") }));
    return () => {
      active = false;
    };
  }, []);

  if (state.loading) return <p className="chats-empty">Cargando…</p>;
  if (state.error) return <p className="chat-error" role="alert">{state.error}</p>;

  const { settings } = state;
  const draft = { storerules: rules, faqs: cleanFaqs(faqs) };
  const changes = {
    ...(rules !== (settings.storerules ?? "") && { storerules: rules }),
    ...(JSON.stringify(draft.faqs) !== JSON.stringify(settings.faqs ?? []) && { faqs: draft.faqs }),
  };
  const setFaq = (key, values) => setFaqs((current) => current.map((faq) => (faq.key === key ? { ...faq, ...values } : faq)));

  const submit = async (event) => {
    event.preventDefault();
    const incomplete = faqs.find((faq) => Boolean(faq.question.trim()) !== Boolean(faq.answer.trim()));
    if (incomplete) return setError("Hay una pregunta sin respuesta (o una respuesta sin pregunta): complétala o quítala.");
    if (Object.keys(changes).length === 0) return onClose();
    setBusy(true);
    setError("");
    try {
      onSaved(await updateChatSettings(changes));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="chat-training">
      <FormLayout onSubmit={submit} error={error}>
        <p className="chat-settings__note">
          El asistente lee esto cada vez que responde: lo que guardes sirve desde el siguiente mensaje. Sus reglas de siempre siguen mandando (pide los 4 dígitos de la cédula, no inventa precios ni existencias, no habla de otros clientes).
        </p>

        <Field
          label="Reglas de la tienda"
          multiline
          rows={7}
          maxLength={MAX_RULES}
          placeholder={RULES_PLACEHOLDER}
          hint={`Una regla por línea, como se la explicarías a un vendedor nuevo. ${rules.length}/${MAX_RULES}`}
          value={rules}
          onChange={(event) => setRules(event.target.value)}
        />

        <fieldset className="chat-settings__group">
          <legend>Preguntas frecuentes ({cleanFaqs(faqs).length}/{MAX_FAQS})</legend>
          {faqs.length === 0 && <p className="chat-settings__note">Ej: «¿Reciben Nequi?» → «Sí, Nequi, Daviplata y tarjeta.»</p>}
          {faqs.map((faq, index) => (
            <div key={faq.key} className="chat-training__faq">
              <Field label={`Pregunta ${index + 1}`} maxLength={MAX_QUESTION} value={faq.question} onChange={(event) => setFaq(faq.key, { question: event.target.value })} />
              <Field label="Respuesta" multiline rows={2} maxLength={MAX_ANSWER} value={faq.answer} onChange={(event) => setFaq(faq.key, { answer: event.target.value })} />
              <Button variant="outline" icon="trash" aria-label={`Quitar la pregunta ${index + 1}`} onClick={() => setFaqs((current) => current.filter((item) => item.key !== faq.key))}>
                Quitar
              </Button>
            </div>
          ))}
          <Button variant="outline" icon="plus" onClick={() => setFaqs((current) => [...current, emptyFaq()])} disabled={faqs.length >= MAX_FAQS}>
            Agregar pregunta
          </Button>
        </fieldset>

        {settings.editor && (
          <p className="chat-settings__note">
            Último cambio de los ajustes del chat: {settings.editor.name} · {formatDateTime(settings.updatedat)}
          </p>
        )}

        <FormActions>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" icon="check" disabled={busy}>
            {busy ? "Guardando…" : "Guardar"}
          </Button>
        </FormActions>
      </FormLayout>

      <TestPanel draft={draft} />
    </div>
  );
};

/** Ventas → Chats → Entrenar al asistente (Fase 16.9): solo con «Configurar el chat» (el servidor también lo exige). */
const ChatTrainingModal = ({ open, onClose, onSaved }) => (
  <Modal open={open} size="wide" icon="sparkles" title="Entrenar al asistente" subtitle="Reglas de la tienda y preguntas frecuentes que el asistente de WhatsApp usa al responder." onClose={onClose}>
    {open && <TrainingForm onClose={onClose} onSaved={onSaved} />}
  </Modal>
);

export default ChatTrainingModal;
