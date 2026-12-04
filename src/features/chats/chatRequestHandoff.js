import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { convertChatRequest } from "./useChats";

/**
 * La solicitud del asistente viaja del chat a la pantalla de siempre (Fase 16.7): «Pedido a caja» para un
 * pedido y «Vender → Apartar» para un apartado. La pantalla se llena con esto, el vendedor revisa y crea
 * como siempre, y al crearse se marca la solicitud como convertida (el servidor vuelve a validar todo).
 */
const STATE_KEY = "chatRequest";

/** El estado de navegación que lleva la solicitud a la otra pantalla. */
export const handoffState = (chat, request) => ({
  [STATE_KEY]: {
    idconversation: chat.id,
    id: request.id,
    type: request.type,
    branch: request.branch,
    // El cliente registrado por su número, o el que coincide con la cédula que dio
    customer: request.customer ?? request.matchedCustomer ?? null,
    given: request.given,
    who: request.customer?.name ?? request.matchedCustomer?.name ?? request.given?.name ?? chat.name ?? "",
    items: request.items.map((item) => ({ idproduct: item.idproduct, name: item.name, quantity: item.quantity })),
  },
});

export const chatLink = (idconversation) => `/ventas/chats?chat=${idconversation}`;

/**
 * Arma las líneas de la pantalla con los productos de la solicitud. makeLine(product, quantity) crea la
 * línea como la pantalla la usa. Devuelve { lines, notes } (notes: lo que no se pudo poner tal cual).
 */
export const linesFromRequest = (request, products, freeOf, makeLine) => {
  const lines = [];
  const notes = [];
  for (const item of request.items) {
    const product = products.find((candidate) => candidate.id === item.idproduct);
    if (!product) {
      notes.push(`${item.name}: ya no está activo en esta sucursal.`);
      continue;
    }
    const free = freeOf(product);
    if (product.hasSerial) {
      lines.push(makeLine(product, item.quantity));
      notes.push(`${product.name}: elige ${item.quantity === 1 ? "el IMEI" : `los ${item.quantity} IMEI`}.`);
    } else if (free <= 0) {
      notes.push(`${product.name}: no hay libres en esta sucursal.`);
    } else {
      const quantity = Math.min(item.quantity, free);
      lines.push(makeLine(product, quantity));
      if (quantity < item.quantity) notes.push(`${product.name}: pidió ${item.quantity} y solo hay ${free} libres.`);
    }
  }
  return { lines, notes };
};

/** La solicitud que llegó del chat (o null) y cómo marcarla como convertida. */
export const useChatRequestHandoff = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const request = location.state?.[STATE_KEY] ?? null;

  /** Quita la solicitud de la pantalla (para que no se vuelva a llenar al recargar). */
  const clear = useCallback(() => navigate(`${location.pathname}${location.search}`, { replace: true, state: null }), [navigate, location.pathname, location.search]);

  /** Después de crear el pedido o el apartado: la marca como convertida. Devuelve el mensaje o lanza el error. */
  const convert = useCallback(
    async (kind, id) => {
      if (!request) return null;
      await convertChatRequest(request.idconversation, kind, id);
      clear();
      return kind === "pedido" ? `La solicitud del chat quedó como el pedido #${id}.` : "La solicitud del chat quedó como apartado.";
    },
    [request, clear]
  );

  return useMemo(() => ({ request, convert, clear }), [request, convert, clear]);
};
