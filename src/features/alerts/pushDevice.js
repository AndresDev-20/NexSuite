import api from "../../api/client";
import { DEMO_MODE } from "../../demo/demoMode";
import { getToken } from "../../utils/session";
import { unwrap } from "../../utils/apiResponse";

/*
 * Avisos en este equipo aunque NexSuite esté cerrado (Fase 80): el navegador lo registra y el servidor le envía los
 * avisos cifrados. Se prende y se apaga por equipo (Configuración o la campana).
 */
const STORAGE_KEY = "nexsuite.push";
const WORKER = "/alertas-sw.js";

const isApple = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const wanted = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    return false;
  }
};
const remember = (on) => {
  try {
    if (on) localStorage.setItem(STORAGE_KEY, "on");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sin almacenamiento (modo privado): habrá que prenderlo otra vez
  }
};

/** "on" | "off" | "blocked" (el usuario no dio permiso) | "install" (iPhone: falta ponerlo en la pantalla de inicio) | "unsupported" */
export const pushState = () => {
  if (DEMO_MODE) return "unsupported";
  if (!supported()) return isApple() ? "install" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return wanted() && Notification.permission === "granted" ? "on" : "off";
};

const toBytes = (key) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
const sameKey = (subscription, key) => {
  const current = new Uint8Array(subscription.options?.applicationServerKey ?? []);
  return current.length === key.length && current.every((byte, index) => byte === key[index]);
};

const register = async () => {
  const worker = await navigator.serviceWorker.register(WORKER);
  await navigator.serviceWorker.ready;
  const key = toBytes(unwrap(await api.get("/stock-alerts/push/key")).publicKey);
  let subscription = await worker.pushManager.getSubscription();
  if (subscription && !sameKey(subscription, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = subscription.toJSON();
  await api.post("/stock-alerts/push", { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });
};

/** Prende los avisos en este equipo (pide permiso al navegador). Devuelve el estado que quedó. */
export const enablePush = async () => {
  if (!supported()) return pushState();
  if ((await Notification.requestPermission()) !== "granted") return pushState();
  await register();
  remember(true);
  return "on";
};

const currentSubscription = async () => (supported() ? (await navigator.serviceWorker.getRegistration(WORKER))?.pushManager.getSubscription() : null);

export const disablePush = async () => {
  remember(false);
  const subscription = await currentSubscription();
  if (!subscription) return "off";
  await api.post("/stock-alerts/push/remove", { endpoint: subscription.endpoint }).catch(() => {});
  await subscription.unsubscribe();
  return "off";
};

/** Al entrar: si este equipo los tenía prendidos, quedan a nombre de quien entró. */
export const syncPush = async () => {
  if (pushState() !== "on") return;
  try {
    await register();
  } catch {
    // Sin conexión o sin servicio de avisos: se intenta al volver a entrar
  }
};

/** Al cerrar sesión, este equipo deja de recibir los avisos de ese usuario (vuelven cuando alguien entre). */
export const releasePush = async () => {
  if (pushState() !== "on") return;
  const token = getToken(); // se toma antes de que se borre la sesión
  try {
    const subscription = await currentSubscription();
    if (subscription) await api.post("/stock-alerts/push/remove", { endpoint: subscription.endpoint }, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    // Cerrar sesión no puede fallar por esto
  }
};
