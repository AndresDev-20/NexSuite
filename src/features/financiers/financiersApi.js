import api from "../../api/client";
import { unwrap } from "../../utils/apiResponse";
import { loadPaymentMethods } from "../sales/sales/paymentMethods";

/*
 * Financieras (Fase 85): Addi, Sistecrédito… con sus reglas (recargo según cuotas, cuota inicial mínima, comisión a la
 * tienda y días para consignar) y lo que tienen por consignar. Por dentro siguen siendo medios de pago «financiado».
 */
const PATH = "/financiers";

export const listFinanciers = async () => unwrap(await api.get(PATH));

/** Crear o editar; después se recargan los medios de pago de Vender (para que tome las reglas nuevas). */
export const saveFinancier = async (id, body) => {
  const response = id ? await api.put(`${PATH}/${id}`, body) : await api.post(PATH, body);
  loadPaymentMethods({ force: true });
  return { data: unwrap(response), message: response.data?.message };
};

export const listFinancierPayments = async (params) => unwrap(await api.get(`${PATH}/payments`, { params }));

export const settlePayments = async (body) => {
  const response = await api.post(`${PATH}/payments/settle`, body);
  return { data: unwrap(response), message: response.data?.message };
};

export const unsettlePayment = async (id) => {
  const response = await api.post(`${PATH}/payments/${id}/unsettle`);
  return { message: response.data?.message };
};

const pct = (value) => `${Number(value).toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`;
const money = (value) => `$${Number(value).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`;

/** Las reglas en palabras, para las tarjetas y Vender. */
export const rulesText = (financier) => ({
  surcharge:
    financier.installmentrates?.length > 0
      ? financier.installmentrates.map((rate) => `${rate.installments} cuotas ${pct(rate.percent)}`).join(" · ")
      : `${pct(financier.surchargepercent ?? 0)} · cualquier número de cuotas`,
  down: [Number(financier.mindownpercent) > 0 && `${pct(financier.mindownpercent)} del precio`, Number(financier.mindownamount) > 0 && money(financier.mindownamount)].filter(Boolean).join(" o ") || "Sin mínimo",
  fee: [Number(financier.feepercent) > 0 && `${pct(financier.feepercent)} de lo que presta`, Number(financier.feefixed) > 0 && `${money(financier.feefixed)} por venta`].filter(Boolean).join(" + ") || "Sin comisión",
  storefee: Number(financier.storefee) > 0 ? money(financier.storefee) : "",
  paydays: Number(financier.paydays) > 0 ? `${financier.paydays} ${Number(financier.paydays) === 1 ? "día" : "días"}` : "El mismo día",
});

/** Día de una fecha y hora del servidor, en hora de Colombia. */
export const saleDay = (value) => (value ? new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", year: "numeric" }).format(new Date(value)) : "—");

/** «17 dic 2026» */
export const shortDay = (value) => (value ? new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00Z`)) : "—");
