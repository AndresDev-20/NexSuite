import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../../components/ui/Icon/Icon";
import { formatCurrency } from "../../../utils/money";
import { financierRulesOf, surchargeOf } from "./paymentMethods";
import "./methodPicker.css";

/**
 * Fase 86: el medio de pago de Vender. En vez de la lista del navegador, un botón que abre un panel con los pagos
 * directos (efectivo, transferencias, tarjeta, fiado) y, aparte, las financieras en tarjetas con sus plazos.
 * options: [{ value, label, kind }] (kind: efectivo, transferencia, tarjeta, financiado, credito).
 * onChange recibe el código elegido. El panel va en un portal con posición fija: así no lo corta ningún contenedor.
 */
const ICONS = { efectivo: "wallet", transferencia: "phone", tarjeta: "ticket", credito: "users", financiado: "sparkles" };

const iconOf = (option) => ICONS[option?.kind] ?? "wallet";

/** «3 a 12 cuotas · + $120.000 tienda» */
const financierNote = (code) => {
  const rules = financierRulesOf(code);
  if (!rules) return "";
  const parts = [];
  if (rules.rates.length > 0) {
    const first = rules.rates[0].installments;
    const last = rules.rates[rules.rates.length - 1].installments;
    parts.push(first === last ? `${first} cuotas` : `${first} a ${last} cuotas`);
  } else if (surchargeOf(code) > 0) {
    parts.push(`Recargo ${surchargeOf(code)} %`);
  } else {
    parts.push("Cualquier plazo");
  }
  if (rules.storefee > 0) parts.push(`+ ${formatCurrency(rules.storefee)} tienda`);
  return parts.join(" · ");
};

export default function MethodPicker({ label = "Medio de pago", value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const [place, setPlace] = useState(null);
  const id = useId();
  const current = options.find((option) => option.value === value) ?? options[0];
  const direct = options.filter((option) => option.kind !== "financiado");
  const financiers = options.filter((option) => option.kind === "financiado");
  const financed = current?.kind === "financiado";

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      const inside = rootRef.current?.contains(event.target) || panelRef.current?.contains(event.target);
      if (event.type === "keydown" ? event.key === "Escape" : !inside) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  // Dónde va el panel: debajo del botón, o encima si abajo no cabe
  useLayoutEffect(() => {
    if (!open) return undefined;
    const measure = () => {
      const rect = rootRef.current?.querySelector(".mpick__trigger")?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(Math.max(rect.width, 340), window.innerWidth - 16);
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
      const height = panelRef.current?.offsetHeight ?? 360;
      const below = window.innerHeight - rect.bottom - 8;
      const up = below < height && rect.top > below;
      setPlace({ left, width, top: up ? Math.max(8, rect.top - height - 6) : rect.bottom + 6, up });
    };
    measure();
    const frame = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open]);

  const pick = (code) => {
    setOpen(false);
    if (code !== value) onChange(code);
  };

  return (
    <div className={`mpick${open ? " is-open" : ""}`} ref={rootRef}>
      <span className="field__label" id={`${id}-label`}>
        {label}
      </span>
      <button
        type="button"
        className={`mpick__trigger${financed ? " is-financed" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen((state) => !state)}
      >
        <span className="mpick__trigger-icon" key={current?.value}>
          <Icon name={iconOf(current)} />
        </span>
        <span className="mpick__trigger-text" id={`${id}-value`}>
          {current?.label}
          {financed && <small>Financiera</small>}
        </span>
        <Icon name="chevron" className="mpick__chevron" />
      </button>

      {open &&
        createPortal(
        <div
          ref={panelRef}
          className={`mpick__panel${place?.up ? " is-up" : ""}`}
          role="dialog"
          aria-label="Elige el medio de pago"
          style={place ? { left: place.left, top: place.top, width: place.width } : { visibility: "hidden" }}
        >
          <p className="mpick__group">Pago directo</p>
          <div className="mpick__direct">
            {direct.map((option, index) => (
              <button
                type="button"
                key={option.value}
                className={`mpick__chip${option.value === value ? " is-selected" : ""}`}
                style={{ "--d": `${index * 30}ms` }}
                onClick={() => pick(option.value)}
              >
                <Icon name={iconOf(option)} />
                <span>{option.label}</span>
                {option.value === value && <Icon name="check" className="mpick__tick" />}
              </button>
            ))}
          </div>

          {financiers.length > 0 && (
            <>
              <p className="mpick__group mpick__group--fin">
                <Icon name="sparkles" /> Financieras · a cuotas
              </p>
              <div className="mpick__financiers">
                {financiers.map((option, index) => (
                  <button
                    type="button"
                    key={option.value}
                    className={`mpick__fin${option.value === value ? " is-selected" : ""}`}
                    style={{ "--d": `${(direct.length + index) * 30}ms`, "--h": `${(index * 47) % 360}deg` }}
                    onClick={() => pick(option.value)}
                  >
                    <span className="mpick__fin-badge">{option.label.slice(0, 1).toUpperCase()}</span>
                    <span className="mpick__fin-text">
                      <strong>{option.label}</strong>
                      <small>{financierNote(option.value)}</small>
                    </span>
                    {option.value === value ? <Icon name="check" className="mpick__tick" /> : <Icon name="chevron" className="mpick__go" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>,
          document.body
        )}
    </div>
  );
}
