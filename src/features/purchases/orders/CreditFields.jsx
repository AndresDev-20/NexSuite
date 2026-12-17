import { useState } from "react";
import Field from "../../../components/forms/Field/Field";
import { stripNonDigits } from "../../../utils/validators";
import HolderSelect from "./HolderSelect";
import "./credit.css";

const DAY_MS = 86400000;
const MAX_DAYS = 365;
const QUICK = [8, 15, 30, 45, 60];

const addDays = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const validDays = (days) => Number(days) >= 1 && Number(days) <= MAX_DAYS;

/** Vencimiento «AAAA-MM-DD» de una compra a crédito, o "" si faltan la fecha o los días. */
export const dueDateOf = (orderDate, days) => (orderDate && validDays(days) ? addDays(orderDate, Number(days)) : "");

/**
 * Compra a crédito (Fase 82): a nombre de quién llegó y cuándo se vence, escribiendo los días o escogiendo la fecha (una
 * cosa llena la otra; se guardan los días). value: { creditdays, idholder }; onChange recibe solo lo que cambió.
 */
const CreditFields = ({ orderDate, value, error, holders, reloadHolders, canAddHolder, onChange }) => {
  // Mientras se escribe la fecha se respeta lo escrito (un año a medias no es una fecha válida)
  const [typed, setTyped] = useState(null);
  const due = dueDateOf(orderDate, value.creditdays);

  const changeDate = (date) => {
    setTyped(date);
    const days = date && orderDate ? Math.round((Date.parse(date) - Date.parse(orderDate)) / DAY_MS) : 0;
    onChange({ creditdays: validDays(days) ? String(days) : "" });
  };

  return (
    <div className="credit-fields">
      <HolderSelect holders={holders} reload={reloadHolders} canAdd={canAddHolder} value={value.idholder} onChange={(idholder) => onChange({ idholder })} />
      <div className="credit-fields__quick" role="group" aria-label="Plazo">
        {QUICK.map((days) => (
          <button key={days} type="button" className={Number(value.creditdays) === days ? "is-on" : ""} aria-pressed={Number(value.creditdays) === days} onClick={() => onChange({ creditdays: String(days) })}>
            {days} días
          </button>
        ))}
      </div>
      <div className="credit-fields__row">
        <Field
          label="Días de crédito"
          required
          inputMode="numeric"
          maxLength={3}
          placeholder="30"
          value={value.creditdays}
          error={error}
          onInput={stripNonDigits}
          onChange={(event) => onChange({ creditdays: event.target.value })}
        />
        <Field
          label="Vence el"
          type="date"
          min={orderDate ? addDays(orderDate, 1) : undefined}
          max={orderDate ? addDays(orderDate, MAX_DAYS) : undefined}
          value={typed ?? due}
          onChange={(event) => changeDate(event.target.value)}
          onBlur={() => setTyped(null)}
        />
      </div>
    </div>
  );
};

export default CreditFields;
