import { useCallback, useEffect, useState } from "react";
import api from "../../../api/client";
import { toList, unwrap } from "../../../utils/apiResponse";
import { normalizeOrder } from "./useOrders";

/* Titulares (Fase 82): a nombre de quién llegan las compras a crédito. Cada uno tiene su cuenta aparte. */
const PATH = "/payables/holders";

export const createHolder = async (name) => unwrap(await api.post(PATH, { name }));
export const updateHolder = async (id, changes) => unwrap(await api.put(`${PATH}/${id}`, changes));
export const setOrderHolder = async (orderId, idholder) => normalizeOrder(unwrap(await api.put(`/payables/${orderId}/holder`, { idholder })));

/** La lista de titulares. Sin permiso o sin conexión queda vacía (el campo es opcional). */
export const useHolders = (enabled = true) => {
  const [holders, setHolders] = useState([]);
  const reload = useCallback(async () => {
    try {
      setHolders(toList(await api.get(PATH)));
    } catch {
      // Se puede guardar la compra sin titular
    }
  }, []);
  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);
  return { holders, reload };
};
