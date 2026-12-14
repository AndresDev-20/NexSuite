import { useEffect, useState } from "react";
import Modal from "../../../components/feadback/Modal/Modal";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Switch from "../../../components/forms/Switch/Switch";
import { FormActions, FormLayout } from "../../../components/forms/FormLayout/FormLayout";
import { formatDateTime } from "../../administration/audit/auditOptions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getChatSettings, updateChatSettings } from "../useChats";

const MAX_TEXT = 300;
const FIELDS = ["enabled", "opensat", "closesat", "closedmessage", "greeting", "allowstatus", "allowrequests", "autoclosemin", "goodbyemessage"];
const MIN_CLOSE = 5;
const MAX_CLOSE = 240;

/** «19:00» → «7:00 p. m.» (como lo dice el asistente). */
const hourText = (value) => {
  const [hours, minutes] = String(value || "00:00").split(":").map(Number);
  if (hours === 12 && minutes === 0) return "12:00 m.";
  const suffix = hours < 12 ? "a. m." : "p. m.";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
};

/** Lo que verá el cliente, como lo arma el servidor (mismo reemplazo de {apertura} y {cierre}). */
const previewOf = (values, fallback) =>
  (values.closedmessage.trim() || fallback || "")
    .replaceAll("{apertura}", hourText(values.opensat))
    .replaceAll("{cierre}", hourText(values.closesat))
    .replace(/(m\.)\./g, "$1");

// Los minutos van como texto en el campo y como número al servidor
const formOf = (settings) => Object.fromEntries(FIELDS.map((field) => [field, field === "autoclosemin" ? String(settings[field] ?? "") : settings[field] ?? ""]));
const valueOf = (field, value) => (field === "autoclosemin" ? Number(value) : value);

/** El formulario (se monta al abrir: carga los ajustes de la empresa). */
const SettingsForm = ({ onClose, onSaved }) => {
  const [state, setState] = useState({ settings: null, loading: true, error: "" });
  const [values, setValues] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (changes) => setValues((current) => ({ ...current, ...changes }));

  useEffect(() => {
    let active = true;
    getChatSettings()
      .then((settings) => {
        if (!active) return;
        setState({ settings, loading: false, error: "" });
        setValues(formOf(settings));
      })
      .catch((err) => active && setState({ settings: null, loading: false, error: getErrorMessage(err, "No se pudieron cargar los ajustes del chat.") }));
    return () => {
      active = false;
    };
  }, []);

  if (state.loading) return <p className="chats-empty">Cargando los ajustes…</p>;
  if (state.error) return <p className="chat-error" role="alert">{state.error}</p>;

  const { settings } = state;
  // Solo lo que cambió: el servidor guarda quién y cuándo
  const changes = Object.fromEntries(FIELDS.filter((field) => values[field] !== formOf(settings)[field]).map((field) => [field, valueOf(field, values[field])]));
  const alwaysOpen = values.opensat === values.closesat;

  const submit = async (event) => {
    event.preventDefault();
    if (Object.keys(changes).length === 0) return onClose();
    if (!/^\d{2}:\d{2}$/.test(values.opensat) || !/^\d{2}:\d{2}$/.test(values.closesat)) return setError("Escribe la hora de abrir y la de cerrar.");
    const minutes = Number(values.autoclosemin);
    if (!Number.isInteger(minutes) || minutes < MIN_CLOSE || minutes > MAX_CLOSE) return setError(`Los minutos para cerrar van de ${MIN_CLOSE} a ${MAX_CLOSE}.`);
    setBusy(true);
    setError("");
    try {
      onSaved(await updateChatSettings(changes));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudieron guardar los ajustes."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormLayout onSubmit={submit} error={error}>
      <Switch
        label="Asistente encendido"
        description={values.enabled ? "Responde por WhatsApp a toda hora; fuera del horario no pasa a vendedor hasta que abran." : "Apagado: todos los mensajes llegan a esta bandeja y los responde un vendedor."}
        checked={values.enabled}
        onChange={(enabled) => set({ enabled })}
      />

      <fieldset className="chat-settings__group">
        <legend>Horario de atención (todos los días, hora de Colombia)</legend>
        <div className="form-layout__row">
          <Field label="Abre" type="time" required value={values.opensat} onChange={(event) => set({ opensat: event.target.value })} />
          <Field label="Cierra" type="time" required value={values.closesat} onChange={(event) => set({ closesat: event.target.value })} />
        </div>
        <p className="chat-settings__note">
          {alwaysOpen ? "Misma hora de abrir y de cerrar: se atiende las 24 horas." : `Atienden de ${hourText(values.opensat)} a ${hourText(values.closesat)}.`.replace(/(m\.)\.$/, "$1")}
        </p>
      </fieldset>

      <Field
        label="Mensaje de fuera de servicio"
        multiline
        rows={3}
        maxLength={MAX_TEXT}
        placeholder={settings.defaultClosedMessage}
        hint={`Vacío: el mensaje de siempre. Puedes usar {apertura} y {cierre}. ${values.closedmessage.length}/${MAX_TEXT}`}
        value={values.closedmessage}
        onChange={(event) => set({ closedmessage: event.target.value })}
      />
      <div className="chat-settings__preview" aria-live="polite">
        <span className="chat-settings__preview-label">Así le llega al cliente</span>
        <p className="chat-bubble chat-bubble--bot">{previewOf(values, settings.defaultClosedMessage)}</p>
      </div>

      <Field
        label="Saludo"
        multiline
        rows={2}
        maxLength={MAX_TEXT}
        placeholder="Opcional. Ej: ¡Hola! Bienvenido a nuestra tienda 👋"
        hint={`Va antes del aviso de datos personales en el primer mensaje. ${values.greeting.length}/${MAX_TEXT}`}
        value={values.greeting}
        onChange={(event) => set({ greeting: event.target.value })}
      />

      <fieldset className="chat-settings__group">
        <legend>Qué puede hacer el asistente</legend>
        <Switch
          label="Consultar apartados, crédito y garantías"
          description="Solo después de verificar al cliente con los últimos 4 dígitos de su cédula."
          checked={values.allowstatus}
          onChange={(allowstatus) => set({ allowstatus })}
        />
        <Switch
          label="Tomar solicitudes de compra o apartado"
          description="Deja la solicitud en el chat para que un vendedor la convierta en pedido a caja o apartado."
          checked={values.allowrequests}
          onChange={(allowrequests) => set({ allowrequests })}
        />
      </fieldset>

      <fieldset className="chat-settings__group">
        <legend>Cierre automático</legend>
        <Field
          label="Minutos sin que el cliente escriba"
          type="number"
          inputMode="numeric"
          min={MIN_CLOSE}
          max={MAX_CLOSE}
          required
          value={values.autoclosemin}
          onChange={(event) => set({ autoclosemin: event.target.value })}
          hint={`Con el asistente: de ${MIN_CLOSE} a ${MAX_CLOSE} minutos y se despide. Las que esperan o atiende un vendedor se cierran solas a las 24 horas, sin mensaje (WhatsApp ya no deja escribirle).`}
        />
        <Field
          label="Despedida al cerrar"
          multiline
          rows={3}
          maxLength={MAX_TEXT}
          placeholder={settings.defaultGoodbyeMessage}
          hint={`Vacío: la de siempre. Puedes usar {negocio}. ${values.goodbyemessage.length}/${MAX_TEXT}`}
          value={values.goodbyemessage}
          onChange={(event) => set({ goodbyemessage: event.target.value })}
        />
        <div className="chat-settings__preview" aria-live="polite">
          <span className="chat-settings__preview-label">Así le llega al cliente</span>
          <p className="chat-bubble chat-bubble--bot">{(values.goodbyemessage.trim() || settings.defaultGoodbyeMessage).replaceAll("{negocio}", settings.businessName)}</p>
        </div>
        <p className="chat-settings__note">Si el cliente vuelve a escribir, empieza una conversación nueva.</p>
      </fieldset>

      {settings.editor && (
        <p className="chat-settings__note">
          Último cambio: {settings.editor.name} · {formatDateTime(settings.updatedat)}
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
  );
};

/** Ventas → Chats → Ajustes (Fase 16.7): solo con «Configurar el chat» (el servidor también lo exige). */
const ChatSettingsModal = ({ open, onClose, onSaved }) => (
  <Modal open={open} size="wide" icon="settings" title="Ajustes del chat" subtitle="Lo que dice y hace el asistente de WhatsApp en todas las sucursales." onClose={onClose}>
    {open && <SettingsForm onClose={onClose} onSaved={onSaved} />}
  </Modal>
);

export default ChatSettingsModal;
