import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Icon from "../../../components/ui/Icon/Icon";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import { unitCodes } from "./claroCart";
import "./claroPos.css";

/**
 * Las líneas Claro en el carrito del punto de venta, marcadas en rojo. Equipos y kits: contado o financiado (cambia lo
 * que paga Claro); el precio se puede cambiar (más barato solo con «Dar descuentos», lo revisa el servidor).
 */
const ClaroCartLines = ({ lines, startIndex = 0, leaving = [], onChange, onRemove }) => {
  if (lines.length === 0) return null;
  return (
    <ul className="pos__lines claro-cart">
      {lines.map((line, index) => (
        <li className={`pos__line claro-cart__line ${leaving.includes(line.key) ? "pos__line--leaving" : ""}`.trim()} key={line.key}>
          <div className="pos__line-head">
            <span className="pos__line-index claro-cart__index" aria-hidden="true">
              {startIndex + index + 1}
            </span>
            <span className="pos__result-name">
              <span className="claro-cart__badge">Claro</span> {line.name}
            </span>
            <button type="button" className="pos__remove" aria-label={`Quitar ${line.name}`} onClick={() => onRemove(line.key)}>
              <Icon name="x" />
            </button>
          </div>
          <p className="claro-cart__codes">
            {line.concept === "unidad"
              ? unitCodes(line.unit)
              : [line.phonenumber && `Línea ${line.phonenumber}`, line.planname && (/^plan\b/i.test(line.planname) ? line.planname : `Plan ${line.planname}`), line.iccid && `ICCID ${line.iccid}`].filter(Boolean).join(" · ") ||
                "Número y plan: se pueden completar después en Claro → Ventas."}
          </p>
          {line.concept === "unidad" && (
            <div className="pos__line-body">
              {line.unit.product.kind !== "sim" && (
                <Select
                  label="Forma de pago del equipo"
                  options={[
                    { value: "contado", label: "De contado" },
                    { value: "financiado", label: "Financiado" },
                  ]}
                  value={line.payment}
                  hint="Cambia lo que paga Claro."
                  onChange={(event) => onChange(line.key, { payment: event.target.value })}
                />
              )}
              <Field
                label="Precio"
                prefix="$"
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                onInput={sanitizeDecimal}
                value={line.price}
                onChange={(event) => onChange(line.key, { price: event.target.value })}
              />
            </div>
          )}
          <p className="pos__line-total">
            <span>{line.concept === "unidad" && Number(line.price) !== line.listPrice ? `Lista ${formatCurrency(line.listPrice)}` : "1 ×"}</span>
            <strong key={line.price}>{formatCurrency(Number(line.price || 0))}</strong>
          </p>
        </li>
      ))}
    </ul>
  );
};

export default ClaroCartLines;
