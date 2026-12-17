import { useCallback, useEffect, useRef, useState } from "react";
import api from "../../api/client";
import { unwrap } from "../../utils/apiResponse";
import { todayInColombia } from "../../utils/dates";
import { formatCurrency } from "../../utils/money";

/* Alertas de existencias (Fase 80): las calcula el servidor con cada salida de mercancía. */
const PATH = "/stock-alerts";
const EMPTY = { items: [], unread: 0, newest: 0 };

export const listAlerts = async (params) => unwrap(await api.get(PATH, { params }));
export const listLowStock = async (params) => unwrap(await api.get(`${PATH}/low`, { params }));
export const listAlertBranches = async () => unwrap(await api.get(`${PATH}/branches`));
export const getAlertRules = async () => unwrap(await api.get("/settings/business"));
export const saveAlertRules = async (changes) => unwrap(await api.put("/settings/business", changes));

export const LEVELS = {
  agotado: { label: "Agotado", tone: "danger", icon: "alert" },
  bajo: { label: "Por agotarse", tone: "warning", icon: "bell" },
  normal: { label: "Vendido", tone: "info", icon: "phone" },
};

/** «Centro vendió Galaxy A17» / «Forro se agotó en Norte». */
export const alertTitle = (alert) => {
  const many = alert.moved > 1 ? `${alert.moved} × ` : "";
  if (alert.isSale) return { before: `${alert.branch.name} vendió `, name: `${many}${alert.product.name}`, after: "" };
  return { before: "", name: alert.product.name, after: alert.level === "agotado" ? ` se agotó en ${alert.branch.name}` : ` se está agotando en ${alert.branch.name}` };
};

export const leftText = (quantity) => (quantity === 0 ? "No queda ninguno" : quantity === 1 ? "Queda 1" : `Quedan ${quantity}`);

/** «Hay en: Norte 3 · Bodega 5» o «No hay en ninguna otra sucursal». */
export const othersText = (others) => (others.length === 0 ? "No hay en ninguna otra sucursal" : `Hay en: ${others.map((branch) => `${branch.name} ${branch.quantity}`).join(" · ")}`);

/** «Ahora», «Hace 5 min», «Hace 3 h», «Ayer» o la fecha. */
export const agoText = (value) => {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "Ahora";
  if (minutes < 60) return `Hace ${minutes} min`;
  if (minutes < 24 * 60) return `Hace ${Math.floor(minutes / 60)} h`;
  return new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(value));
};

/* ---------- Compras a crédito por vencer (Fase 82) ---------- */
const NO_DUE = { items: [], overdue: 0, soon: 0, days: 0 };
const DUE_RUNG_KEY = "nexsuite.alerts.due";

/** ¿Ya sonó hoy por las compras en este equipo, para este usuario? La primera vez del día dice que no y lo anota. */
const firstToday = (userId) => {
  const mark = `${userId}:${todayInColombia()}`;
  try {
    if (localStorage.getItem(DUE_RUNG_KEY) === mark) return false;
    localStorage.setItem(DUE_RUNG_KEY, mark);
    return true;
  } catch {
    return false;
  }
};

const dueText = ({ daysLeft }) => {
  if (daysLeft < 0) return `venció hace ${-daysLeft} ${daysLeft === -1 ? "día" : "días"}`;
  if (daysLeft === 0) return "vence hoy";
  return daysLeft === 1 ? "vence mañana" : `vence en ${daysLeft} días`;
};

/** { overdue, soon, detail(kind) }: detail es la más urgente, «Juliana · Claro · $500.000 · vence mañana». */
export const useDuePayables = (enabled, userId, ring, intervalMs = 300000) => {
  const [due, setDue] = useState(NO_DUE);
  const notify = useRef(ring);
  useEffect(() => {
    notify.current = ring;
  }, [ring]);
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    const load = async () => {
      try {
        const data = unwrap(await api.get("/payables/due"));
        if (!active) return;
        setDue(data);
        if (data.overdue + data.soon > 0 && firstToday(userId)) notify.current?.(data.overdue > 0);
      } catch {
        // Se intenta en la próxima vuelta
      }
    };
    load();
    const timer = setInterval(load, intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [enabled, userId, intervalMs]);

  const detail = (kind) => {
    const item = due.items.find((row) => (kind === "overdue" ? row.daysLeft < 0 : row.daysLeft >= 0));
    return item && [item.holder?.name, item.supplier?.name, formatCurrency(Number(item.balance)), dueText(item)].filter(Boolean).join(" · ");
  };
  return { overdue: enabled ? due.overdue : 0, soon: enabled ? due.soon : 0, detail };
};

/**
 * Las últimas alertas para la campana: cada 20 segundos, al volver a la pestaña y apenas el equipo recibe un aviso.
 * onNew(feed): hay alertas que este usuario no ha visto.
 */
export const useAlertFeed = (enabled, onNew, intervalMs = 20000) => {
  const [feed, setFeed] = useState(EMPTY);
  const notify = useRef(onNew);
  useEffect(() => {
    notify.current = onNew;
  }, [onNew]);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    const load = async () => {
      try {
        const data = unwrap(await api.get(`${PATH}/feed`));
        if (!active) return;
        setFeed(data);
        if (data.unread > 0) notify.current?.(data);
      } catch {
        // Un aviso que no carga no interrumpe nada: se intenta en la próxima vuelta
      }
    };
    const onVisible = () => document.visibilityState === "visible" && load();
    const onMessage = (event) => event.data?.type === "nexsuite-alert" && load();
    load();
    const timer = setInterval(load, intervalMs);
    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, [enabled, intervalMs]);

  const markSeen = useCallback(async () => {
    if (!feed.newest) return;
    setFeed((current) => ({ ...current, unread: 0 }));
    await api.post(`${PATH}/seen`, { id: feed.newest }).catch(() => {});
  }, [feed.newest]);

  return { feed: enabled ? feed : EMPTY, markSeen };
};
