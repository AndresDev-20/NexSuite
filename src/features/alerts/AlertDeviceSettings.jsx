import { useState } from "react";
import Button from "../../components/ui/Button/Button";
import Switch from "../../components/forms/Switch/Switch";
import useToast from "../../components/feadback/Toast/useToast";
import getErrorMessage from "../../utils/getErrorMessage";
import { savePreferences, usePreferences } from "../settings/preferences";
import { playAlertSound } from "./alertSound";
import { disablePush, enablePush, pushState } from "./pushDevice";
import "./alertSettings.css";

const NOTES = {
  blocked: "El navegador tiene bloqueados los avisos de NexSuite. Tócale al candado de la barra de direcciones, entra a Notificaciones y elige «Permitir».",
  install: "En el iPhone: en Safari toca Compartir → «Agregar a pantalla de inicio», abre NexSuite desde ese ícono y vuelve aquí.",
  unsupported: "Este navegador no deja avisar con NexSuite cerrado. Usa Chrome, Edge o Firefox.",
};

/** Sonido y avisos en este equipo (Fase 80). */
const AlertDeviceSettings = () => {
  const toast = useToast();
  const { preferences } = usePreferences();
  const [state, setState] = useState(pushState);
  const [busy, setBusy] = useState(false);

  const changePush = async (on) => {
    setBusy(true);
    try {
      const next = on ? await enablePush() : await disablePush();
      setState(next);
      if (next === "on") toast.success("Listo: este equipo te avisa aunque NexSuite esté cerrado.");
      else if (!on) toast.success("Este equipo ya no recibe avisos con NexSuite cerrado.");
    } catch (error) {
      toast.error(getErrorMessage(error, "Este navegador no pudo activar los avisos."));
    } finally {
      setBusy(false);
    }
  };
  const test = async () => {
    if (!(await playAlertSound({ urgent: true }))) toast.error("Este navegador no dejó sonar. Revisa el volumen y que la pestaña no esté en silencio.");
  };

  return (
    <div className="alert-settings">
      <Switch label="Sonido" description="Suena al llegar una alerta con NexSuite abierto." checked={preferences.alertsound !== "off"} onChange={(on) => savePreferences({ alertsound: on ? "on" : "off" })} />
      <Switch
        label="Avisar aunque NexSuite esté cerrado"
        description="Llega como un aviso del teléfono o del computador, con el sonido de sus notificaciones."
        checked={state === "on"}
        disabled={busy || !["on", "off"].includes(state)}
        onChange={changePush}
      />
      {NOTES[state] && <p className="alert-settings__note">{NOTES[state]}</p>}
      <div>
        <Button variant="outline" icon="bell" onClick={test}>
          Probar el sonido
        </Button>
      </div>
    </div>
  );
};

export default AlertDeviceSettings;
