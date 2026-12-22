import { useCallback, useRef, useState } from "react";
import api from "../../api/client";
import { toList, unwrap } from "../../utils/apiResponse";
import getErrorMessage from "../../utils/getErrorMessage";
import { toNumber } from "../../utils/money";
import { getFullName } from "../../utils/userDisplay";

const REGISTERS_PATH = "/cash-registers";
const SESSIONS_PATH = "/cash-sessions";
const CLOSURES_PATH = `${REGISTERS_PATH}/closures`;

/** Quién tiene el turno: la persona o, si la caja abrió sola, la caja. */
export const AUTO_LABEL = "Abrió sola";
const money = (value) => (value != null ? toNumber(value) : null);

export const normalizeRegister = (register) => ({
  id: register.id,
  name: register.name,
  isActive: register.isactive !== false,
  branchId: register.idbranch,
  branchName: register.branch?.nameBranch ?? "",
  hasHistory: Boolean(register.hasHistory),
  // Caja automática: abre sola a openTime con openingBase y deja de vender a closeTime
  autoOpen: register.autoopen !== false,
  openTime: register.opentime ?? "08:00",
  closeTime: register.closetime ?? "19:00",
  openingBase: toNumber(register.openingbase ?? 550000),
  openSession: register.openSession
    ? {
        id: register.openSession.id,
        openedAt: register.openSession.openedat,
        auto: Boolean(register.openSession.auto),
        userName: register.openSession.user ? getFullName(register.openSession.user) : AUTO_LABEL,
      }
    : null,
  pendingSessions: (register.pendingSessions ?? []).map((session) => ({ id: session.id, openedAt: session.openedat, salesClosedAt: session.salesclosedat })),
  // Fase 88: la Caja Claro de la sede (se abre con esta caja, mismo cajón)
  claroPair: register.claroPair
    ? { id: register.claroPair.id, name: register.claroPair.name, openingBase: toNumber(register.claroPair.openingbase ?? 0), open: Boolean(register.claroPair.open) }
    : null,
});

/** Fase 88: la Caja Claro del mismo cajón de un turno (null si no hay). Vivo: lo esperado (null a ciegas); contado: el reparto. */
const normalizeClaroDrawer = (drawer) => {
  if (!drawer) return null;
  if (drawer.sharedWith) return { sharedWith: { id: drawer.sharedWith.id, registerName: drawer.sharedWith.registerName } };
  const amount = (value) => (value == null ? null : toNumber(value));
  return {
    id: drawer.id,
    registerName: drawer.registerName ?? "Caja Claro",
    status: drawer.status,
    base: toNumber(drawer.base ?? 0),
    expected: amount(drawer.expected),
    counted: amount(drawer.counted),
    kept: amount(drawer.kept),
    handover: amount(drawer.handover),
  };
};

const normalizeTotals = (totals = {}) => ({
  opening: toNumber(totals.opening),
  income: toNumber(totals.income),
  // Efectivo de las ventas del turno (Fase 10), ya descontadas las vueltas
  sales: toNumber(totals.sales ?? 0),
  withdrawals: toNumber(totals.withdrawals),
  expected: toNumber(totals.expected),
});

/** ¿El turno abrió hoy (hora de Colombia)? Solo esos vuelven a vender (Fase 37; el servidor también lo revisa). */
export const colombiaDay = (value) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(value));
export const openedToday = (session) => Boolean(session?.openedAt) && colombiaDay(session.openedAt) === colombiaDay(new Date());

export const normalizeSession = (session) => ({
  id: session.id,
  status: session.status,
  registerId: session.idregister,
  registerName: session.register?.name ?? "",
  registerBase: session.register?.openingbase != null ? toNumber(session.register.openingbase) : null,
  registerCloseTime: session.register?.closetime ?? null,
  branchId: session.idbranch,
  branchName: session.branch?.nameBranch ?? "",
  userId: session.iduser ?? null,
  auto: Boolean(session.auto),
  userName: session.user ? getFullName(session.user) : session.auto ? AUTO_LABEL : "",
  openingNotes: session.openingnotes ?? "",
  openedAt: session.openedat,
  closedAt: session.closedat ?? null,
  salesClosedAt: session.salesclosedat ?? null,
  // Fase 37: volvió a vender después de quedar por contar (se cierra a mano)
  salesResumedAt: session.salesresumedat ?? null,
  // Cierre (null mientras está abierto): esperado, contado, diferencia (+ sobrante, − faltante)
  expectedAmount: session.expectedamount != null ? toNumber(session.expectedamount) : null,
  countedAmount: session.countedamount != null ? toNumber(session.countedamount) : null,
  // Fase 38: el conteo billete por billete, si se contó así ([{ value, count }])
  countDenominations: Array.isArray(session.countdenominations) ? session.countdenominations : [],
  // Fase 56: qué billetes quedaron en la caja para la base (null si no se contó por billetes)
  keptDenominations: Array.isArray(session.keptdenominations) ? session.keptdenominations : null,
  difference: session.difference != null ? toNumber(session.difference) : null,
  closingNotes: session.closingnotes ?? "",
  closedByName: session.closer ? getFullName(session.closer) : "",
  // Al contar: lo que queda como base del día siguiente y lo que se entrega al administrador
  keptAmount: money(session.keptamount),
  handoverAmount: money(session.handoveramount),
  receivedAmount: money(session.receivedamount),
  // Fase 56.3: comisiones pagadas con la entrega y lo que queda por recibir
  handoverCommissions: (session.handoverCommissions ?? []).map((payout) => ({ ...payout, amount: toNumber(payout.amount) })),
  handoverToReceive: money(session.handoverToReceive ?? session.handoveramount),
  receivedAt: session.receivedat ?? null,
  receivedNotes: session.receivednotes ?? "",
  receivedByName: session.receiver ? getFullName(session.receiver) : "",
  // Reabierto para contarlo otra vez (12.2): la última vez y cuántas veces
  reopenedAt: session.reopenedat ?? null,
  reopenedByName: session.reopener ? getFullName(session.reopener) : "",
  reopenReason: session.reopenreason ?? "",
  reopenCount: session.reopencount ?? 0,
  // null en la caja de hoy del vendedor: cuenta sin saber cuánto debería haber
  totals: session.totals === null ? null : normalizeTotals(session.totals),
  openingAmount: toNumber(session.openingamount),
  claroDrawer: normalizeClaroDrawer(session.claroDrawer),
  // Lo que entró fuera de la caja (tarjeta, Nequi, Daviplata, transferencia, financieras y lo fiado)
  outsideCash: (session.outsideCash ?? []).map((row) => ({ method: row.method, count: row.count, amount: toNumber(row.amount) })),
  movements: (session.movements ?? []).map((movement) => ({
    id: movement.id,
    type: movement.type,
    amount: toNumber(movement.amount),
    reason: movement.reason,
    createdAt: movement.createdat,
    userName: movement.user ? getFullName(movement.user) : "",
  })),
});

/** Cajas de las sucursales del usuario y sus acciones (crear, editar, eliminar). */
export const useCashRegisters = () => {
  const [registers, setRegisters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getRegisters = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      setRegisters(toList(await api.get(REGISTERS_PATH)).map(normalizeRegister));
    } catch (err) {
      if (!silent) setError(getErrorMessage(err, "No se pudieron cargar las cajas."));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const run = useCallback(
    async (request) => {
      const response = await request();
      await getRegisters({ silent: true });
      return unwrap(response);
    },
    [getRegisters]
  );

  const createRegister = useCallback((payload) => run(() => api.post(REGISTERS_PATH, payload)), [run]);
  const updateRegister = useCallback((id, payload) => run(() => api.put(`${REGISTERS_PATH}/${id}`, payload)), [run]);
  const deleteRegister = useCallback((id) => run(() => api.delete(`${REGISTERS_PATH}/${id}`)), [run]);

  return { registers, loading, error, getRegisters, createRegister, updateRegister, deleteRegister };
};

/** Días sin abrir de sus sucursales (desde hoy): sus cajas no abren solas ese día. */
export const useBranchClosures = () => {
  const [closures, setClosures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getClosures = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setClosures(
        toList(await api.get(CLOSURES_PATH)).map((closure) => ({
          id: closure.id,
          date: closure.date,
          reason: closure.reason ?? "",
          branchId: closure.idbranch,
          branchName: closure.branch?.nameBranch ?? "",
          createdByName: closure.creator ? getFullName(closure.creator) : "",
        }))
      );
    } catch (err) {
      setError(getErrorMessage(err, "No se pudieron cargar los días sin abrir."));
    } finally {
      setLoading(false);
    }
  }, []);

  const addClosure = useCallback(
    async (payload) => {
      await api.post(CLOSURES_PATH, payload);
      await getClosures();
    },
    [getClosures]
  );
  const removeClosure = useCallback(
    async (id) => {
      await api.delete(`${CLOSURES_PATH}/${id}`);
      await getClosures();
    },
    [getClosures]
  );

  return { closures, loading, error, getClosures, addClosure, removeClosure };
};

/**
 * Caja de hoy: los turnos abiertos o por contar de sus sucursales. Sin "Ver turnos" no trae el
 * esperado (totals null): el vendedor cuenta sin saber cuánto debería haber.
 */
export const useTodayCash = () => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getToday = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      setSessions(toList(await api.get(`${SESSIONS_PATH}/today`)).map(normalizeSession));
    } catch (err) {
      if (!silent) setError(getErrorMessage(err, "No se pudo cargar la caja de hoy."));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  /** Cuenta el efectivo de un turno: { countedamount, closingnotes }. Devuelve { session, message }. */
  const countSession = useCallback(
    async (id, payload) => {
      const { data } = await api.post(`${SESSIONS_PATH}/${id}/close`, payload);
      await getToday({ silent: true });
      return { session: normalizeSession(data.data), message: data.message };
    },
    [getToday]
  );

  /** Volver a vender un turno por contar de hoy (Fase 37). Devuelve el mensaje del servidor. */
  const resumeSession = useCallback(
    async (id) => {
      const { data } = await api.post(`${SESSIONS_PATH}/${id}/resume`);
      await getToday({ silent: true });
      return data.message;
    },
    [getToday]
  );

  return { sessions, loading, error, getToday, countSession, resumeSession };
};

/** Mi turno abierto (null si no tengo) y sus acciones. */
export const useMyCash = () => {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getMySession = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // data es null cuando no hay turno abierto (unwrap lo confundiría con "sin envoltura")
      const { data } = (await api.get(`${SESSIONS_PATH}/mine`)).data;
      setSession(data ? normalizeSession(data) : null);
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo cargar tu caja."));
    } finally {
      setLoading(false);
    }
  }, []);

  const openSession = useCallback(async (payload) => {
    const opened = normalizeSession(unwrap(await api.post(SESSIONS_PATH, payload)));
    setSession(opened);
    return opened;
  }, []);

  /** Ingreso o retiro: { type, amount, concept, reason }. */
  const addMovement = useCallback(async (sessionId, payload) => {
    const updated = normalizeSession(unwrap(await api.post(`${SESSIONS_PATH}/${sessionId}/movements`, payload)));
    setSession(updated);
    return updated;
  }, []);

  /** Cierra mi turno contando el efectivo: { countedamount, closingnotes }. Devuelve el turno cerrado. */
  const closeSession = useCallback(async (sessionId, payload) => {
    const closed = normalizeSession(unwrap(await api.post(`${SESSIONS_PATH}/${sessionId}/close`, payload)));
    setSession(null);
    return closed;
  }, []);

  return { session, loading, error, getMySession, openSession, addMovement, closeSession };
};

const EMPTY = { items: [], total: 0, page: 1, pages: 1 };

/** Turnos de caja (lista paginada) y el detalle de uno. */
export const useCashSessions = () => {
  const [result, setResult] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const lastRequest = useRef(0);

  const getSessions = useCallback(async (params) => {
    const request = ++lastRequest.current;
    setLoading(true);
    setError("");
    try {
      const data = unwrap(await api.get(SESSIONS_PATH, { params }));
      if (request !== lastRequest.current) return;
      setResult({ items: data.items.map(normalizeSession), total: data.total, page: data.page, pages: data.pages });
    } catch (err) {
      if (request !== lastRequest.current) return;
      setResult(EMPTY);
      setError(getErrorMessage(err, "No se pudieron cargar los turnos."));
    } finally {
      if (request === lastRequest.current) setLoading(false);
    }
  }, []);

  const getSession = useCallback(async (id) => normalizeSession(unwrap(await api.get(`${SESSIONS_PATH}/${id}`))), []);

  /** Cierra un turno (el propio, o uno ajeno con "Cerrar turnos de otros"). Devuelve el turno cerrado. */
  const closeSession = useCallback(
    async (id, payload) => normalizeSession(unwrap(await api.post(`${SESSIONS_PATH}/${id}/close`, payload))),
    []
  );

  /** Deja de vender antes de hora: el turno queda "por contar". */
  const stopSales = useCallback(async (id) => normalizeSession(unwrap(await api.post(`${SESSIONS_PATH}/${id}/stop-sales`))), []);

  /** El administrador confirma el dinero que le entregaron: { receivedamount, receivednotes }. */
  const receiveHandover = useCallback(
    async (id, payload) => normalizeSession(unwrap(await api.post(`${SESSIONS_PATH}/${id}/receive`, payload))),
    []
  );

  /** Reabre un turno contado (12.2): { reason }. Vuelve a «por contar». */
  const reopenSession = useCallback(
    async (id, payload) => normalizeSession(unwrap(await api.post(`${SESSIONS_PATH}/${id}/reopen`, payload))),
    []
  );

  /** Volver a vender un turno por contar de hoy (Fase 37). Devuelve el turno. */
  const resumeSession = useCallback(async (id) => normalizeSession(unwrap(await api.post(`${SESSIONS_PATH}/${id}/resume`))), []);

  return { ...result, loading, error, getSessions, getSession, closeSession, stopSales, receiveHandover, reopenSession, resumeSession };
};
