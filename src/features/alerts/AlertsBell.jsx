import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Icon from "../../components/ui/Icon/Icon";
import useToast from "../../components/feadback/Toast/useToast";
import getErrorMessage from "../../utils/getErrorMessage";
import { getUser } from "../../utils/session";
import usePermissions from "../auth/usePermissions";
import { savePreferences, usePreferences } from "../settings/preferences";
import { LEVELS, agoText, alertTitle, leftText, othersText, useAlertFeed } from "./alertsApi";
import { armAlertSound, playAlertSound } from "./alertSound";
import useBellNotices from "./useBellNotices";
import { enablePush, pushState, syncPush } from "./pushDevice";
import "./alertsBell.css";

const POP_MS = 9000;
const RUNG_KEY = "nexsuite.alerts.rung";

/** Lo último que ya sonó en este equipo para este usuario: no vuelve a sonar al recargar ni en otra pestaña. */
const rungOf = (userId) => {
  try {
    return Number(JSON.parse(localStorage.getItem(RUNG_KEY) ?? "{}")[userId] ?? 0);
  } catch {
    return 0;
  }
};
const saveRung = (userId, id) => {
  try {
    localStorage.setItem(RUNG_KEY, JSON.stringify({ [userId]: id }));
  } catch {
    // Sin almacenamiento: puede volver a sonar al recargar
  }
};

export const AlertText = ({ alert }) => {
  const title = alertTitle(alert);
  return (
    <>
      {title.before}
      <strong>{title.name}</strong>
      {title.after}
    </>
  );
};

/**
 * Campana del encabezado (Fase 80): todo lo que espera atención, cada cosa con su enlace, y las alertas de existencias
 * de las sucursales. Suena cuando llega una nueva (se apaga por equipo).
 */
const AlertsBell = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { pathname } = useLocation();
  const { can } = usePermissions();
  const { preferences } = usePreferences();
  const userId = getUser()?.id ?? 0;
  const seesStock = can("stock-alerts.read");
  const sound = preferences.alertsound !== "off";

  const [open, setOpen] = useState(false);
  const [pop, setPop] = useState(null); // la última alerta, al lado de la campana unos segundos
  const [fresh, setFresh] = useState(0); // cuántas eran nuevas al abrir (se resaltan)
  const [device, setDevice] = useState(pushState);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef(null);
  const popTimer = useRef(null);

  const ring = useCallback(
    (urgent) => {
      // Con la pestaña oculta y los avisos del equipo prendidos, suena el aviso del equipo (no los dos)
      if (sound && (document.visibilityState === "visible" || pushState() !== "on")) playAlertSound({ urgent });
    },
    [sound]
  );

  const onNew = useCallback(
    (feed) => {
      const last = rungOf(userId);
      if (feed.newest <= last) return;
      saveRung(userId, feed.newest);
      const news = feed.items.filter((item) => !item.mine && item.id > last);
      ring(news.some((item) => item.level === "agotado"));
      if (news.length === 0) return;
      setPop({ alert: news[0], more: feed.unread - 1 });
      clearTimeout(popTimer.current);
      popTimer.current = setTimeout(() => setPop(null), POP_MS);
    },
    [ring, userId]
  );
  const { feed, markSeen } = useAlertFeed(seesStock, onNew);
  const notices = useBellNotices({ can, ring, userId });

  const pending = notices.reduce((sum, notice) => sum + notice.count, 0);
  const total = pending + feed.unread;

  useEffect(armAlertSound, []);
  useEffect(() => {
    syncPush();
    return () => clearTimeout(popTimer.current);
  }, []);

  // Tocar un aviso del sistema abre su página en esta pantalla
  useEffect(() => {
    const onMessage = (event) => {
      // Esta pantalla se encarga del aviso: el del sistema no sale
      if (event.data?.type === "nexsuite-alert") event.ports[0]?.postMessage("ok");
      if (event.data?.type === "nexsuite-open" && String(event.data.hash).startsWith("#/")) navigate(event.data.hash.slice(1));
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    navigator.serviceWorker?.startMessages?.();
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, [navigate]);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    const onClick = (event) => !rootRef.current?.contains(event.target) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const toggle = () => {
    setPop(null);
    if (!open) {
      setFresh(feed.unread);
      setDevice(pushState());
      markSeen();
    }
    setOpen(!open);
  };
  const go = (to) => {
    setOpen(false);
    navigate(to);
  };

  const toggleSound = () => {
    savePreferences({ alertsound: sound ? "off" : "on" });
    if (!sound) playAlertSound();
  };
  const turnOnDevice = async () => {
    setBusy(true);
    try {
      const state = await enablePush();
      setDevice(state);
      if (state === "on") toast.success("Listo: este equipo te avisa aunque NexSuite esté cerrado.");
      else if (state === "blocked") toast.error("El navegador tiene bloqueados los avisos de NexSuite. Permítelos en el candado de la barra de direcciones.");
    } catch (error) {
      toast.error(getErrorMessage(error, "Este navegador no pudo activar los avisos."));
    } finally {
      setBusy(false);
    }
  };

  // Las nuevas de los demás, en orden: se resaltan las primeras «fresh»
  const freshIds = new Set(feed.items.filter((item) => !item.mine).slice(0, fresh).map((item) => item.id));

  return (
    <div className="alerts-bell" ref={rootRef}>
      <button
        type="button"
        className={`icon-button ${feed.unread > 0 ? "icon-button--ringing" : ""}`.trim()}
        aria-label={total > 0 ? `Avisos: ${total}` : "Avisos"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
      >
        <Icon name="bell" className="icon-button__icon" />
        {total > 0 && <span className="icon-button__badge">{total > 9 ? "9+" : total}</span>}
      </button>

      <div role="status" aria-live="polite">
        {pop && !open && (
          <button type="button" className={`alerts-pop alerts-pop--${LEVELS[pop.alert.level].tone}`} onClick={toggle}>
            <span className={`alerts-item__icon alerts-item__icon--${LEVELS[pop.alert.level].tone}`}>
              <Icon name={LEVELS[pop.alert.level].icon} />
            </span>
            <span className="alerts-item__body">
              <span>
                <AlertText alert={pop.alert} />
              </span>
              <small>
                {leftText(pop.alert.left)}
                {pop.more > 0 && ` · y ${pop.more} más`}
              </small>
            </span>
          </button>
        )}
      </div>

      {open && (
        <section className="alerts-panel" role="dialog" aria-label="Avisos">
          <header className="alerts-panel__head">
            <h2>Avisos</h2>
            <button type="button" className="alerts-panel__sound" aria-pressed={sound} onClick={toggleSound}>
              {sound ? "🔔 Con sonido" : "🔕 Sin sonido"}
            </button>
          </header>

          <div className="alerts-panel__scroll">
            {notices.length > 0 && (
              <>
                <h3 className="alerts-panel__title">Por atender</h3>
                <ul className="alerts-list">
                  {notices.map((notice) => (
                    <li key={notice.key}>
                      <button type="button" className="alerts-item" onClick={() => go(notice.to)}>
                        <span className={`alerts-item__icon alerts-item__icon--${notice.tone}`}>
                          <Icon name={notice.icon} />
                        </span>
                        <span className="alerts-item__body">
                          <span>
                            <strong>{notice.count}</strong> {notice.text}
                          </span>
                          {notice.detail && <small>{notice.detail}</small>}
                        </span>
                        <Icon name="chevron" className="alerts-item__go" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {seesStock && (
              <>
                <h3 className="alerts-panel__title">Existencias en las sucursales</h3>
                {feed.items.length === 0 ? (
                  <p className="alerts-panel__empty">Aquí sale cada celular que se venda y cada producto que se esté agotando.</p>
                ) : (
                  <ul className="alerts-list">
                    {feed.items.map((alert) => (
                      <li key={alert.id}>
                        <button type="button" className={`alerts-item ${freshIds.has(alert.id) ? "alerts-item--new" : ""}`.trim()} onClick={() => go("/inventario/alertas")}>
                          <span className={`alerts-item__icon alerts-item__icon--${LEVELS[alert.level].tone}`}>
                            <Icon name={LEVELS[alert.level].icon} />
                          </span>
                          <span className="alerts-item__body">
                            <span>
                              <AlertText alert={alert} />
                            </span>
                            <small className={`alerts-item__left alerts-item__left--${LEVELS[alert.level].tone}`}>{leftText(alert.left)}</small>
                            {alert.level !== "normal" && <small>{othersText(alert.others)}</small>}
                            <small>{agoText(alert.createdat)}</small>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}

            {!seesStock && notices.length === 0 && <p className="alerts-panel__empty">Estás al día: no hay nada por atender.</p>}
          </div>

          <footer className="alerts-panel__foot">
            {device === "off" && (
              <button type="button" className="alerts-panel__device" disabled={busy} onClick={turnOnDevice}>
                <Icon name="phone" />
                <span>
                  <strong>{busy ? "Activando…" : "Que me avise en este equipo"}</strong>
                  <small>Suena aunque NexSuite esté cerrado.</small>
                </span>
              </button>
            )}
            {seesStock && (
              <button type="button" className="alerts-panel__all" onClick={() => go("/inventario/alertas")}>
                Ver todas las alertas
              </button>
            )}
          </footer>
        </section>
      )}
    </div>
  );
};

export default AlertsBell;
