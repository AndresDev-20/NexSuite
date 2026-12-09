import { useEffect } from "react";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { thisMonth } from "./month";
import useOpenRegisters, { rememberedSession, sessionOptions } from "../../sales/sales/useOpenRegisters";

/** Elegir el mes (no se puede elegir uno que todavía no empieza). */
export const MonthField = ({ value, onChange, label = "Mes" }) => (
  <Field label={label} type="month" max={thisMonth()} value={value} onChange={(event) => event.target.value && onChange(event.target.value)} />
);

/**
 * De dónde sale el dinero: una caja abierta (queda como retiro del turno) o, si se permite, por fuera de la caja.
 * value: { source, idsession }. idbranch: solo cajas de esa sucursal.
 */
// C8: la plata de Claro entra y sale por la Caja Claro
const OUT = [
  ["caja", "De la Caja Claro", "Sale el efectivo de la Caja Claro y queda como retiro de su turno."],
  ["fuera", "Por fuera de la caja", "Transferencia o efectivo de la oficina: no toca ninguna caja."],
];
const IN = [
  ["caja", "A la Caja Claro", "Llegó en efectivo: entra a la Caja Claro como ingreso de su turno."],
  ["fuera", "Por fuera de la caja", "Llegó por transferencia al banco: no toca ninguna caja."],
];

export const CashSource = ({ value, onChange, idbranch, allowOutside = true, amountLabel, incoming = false }) => {
  const { sessions, loading, error, getRegisters } = useOpenRegisters();
  useEffect(() => {
    getRegisters({ idbranch, claro: true });
  }, [getRegisters, idbranch]);

  const chosen = value.idsession || String(sessions.find((item) => item.id === rememberedSession(true))?.id ?? (sessions.length === 1 ? sessions[0].id : ""));
  useEffect(() => {
    if (value.source === "caja" && !value.idsession && chosen) onChange({ ...value, idsession: chosen });
  }, [chosen, value, onChange]);

  return (
    <div className="claro-stack claro-stack--tight">
      {allowOutside && (
        <div className="claro-source" role="radiogroup" aria-label={incoming ? "A dónde entra el dinero" : "De dónde sale el dinero"}>
          {(incoming ? IN : OUT).map(([source, label, hint]) => (
            <button
              key={source}
              type="button"
              role="radio"
              aria-checked={value.source === source}
              className={`claro-source__option ${value.source === source ? "is-on" : ""}`.trim()}
              onClick={() => onChange({ ...value, source })}
            >
              <strong>{label}</strong>
              <small>{hint}</small>
            </button>
          ))}
        </div>
      )}
      {value.source === "caja" &&
        (loading && sessions.length === 0 ? (
          <p className="claro-form__note">Cargando las cajas abiertas…</p>
        ) : error ? (
          <p className="claro-form__error">{error}</p>
        ) : sessions.length === 0 ? (
          <p className="claro-warning">
            No hay Caja Claro abierta{idbranch ? " en esa sucursal" : ""}: abre su turno en Claro → Caja{allowOutside ? (incoming ? " o regístralo por fuera de la caja" : " o paga por fuera de la caja") : ""}.
          </p>
        ) : (
          <Select
            label={amountLabel ?? (incoming ? "Caja Claro a la que entra el efectivo" : "Caja Claro de donde sale el efectivo")}
            required
            placeholder="Elige la caja"
            options={sessionOptions(sessions)}
            value={chosen}
            onChange={(event) => onChange({ ...value, idsession: event.target.value })}
          />
        ))}
    </div>
  );
};
