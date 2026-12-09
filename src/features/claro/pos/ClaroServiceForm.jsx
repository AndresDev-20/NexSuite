import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import { claroApi, LINE_LABELS } from "../claroApi";
import { serviceLine } from "./claroCart";

/**
 * Servicio Claro sin unidad física, dentro del buscador del punto de venta (modo Claro): una línea (pospago,
 * portabilidad, migración, activación) o una recarga. Se cobra en la misma venta con los medios de pago de siempre.
 */
const ClaroServiceForm = ({ kind, onAdd, onCancel }) => {
  const isRecharge = kind === "recarga";
  const [rates, setRates] = useState({ items: [], loading: !isRecharge });
  const [service, setService] = useState({ linekind: "linea_pospago", idlinerate: "", planname: "", phonenumber: "", price: "", iccid: "" });
  const [error, setError] = useState("");

  useEffect(() => {
    if (isRecharge) return undefined;
    let current = true;
    claroApi
      .sellLineRates()
      .then((data) => current && setRates({ items: data ?? [], loading: false }))
      .catch(() => current && setRates({ items: [], loading: false }));
    return () => {
      current = false;
    };
  }, [isRecharge]);

  const plans = rates.items.filter((rate) => rate.kind === service.linekind);
  const change = (changes) => {
    setService((current) => ({ ...current, ...changes }));
    setError("");
  };

  const add = (event) => {
    event.preventDefault();
    if (isRecharge && !(Number(service.price) > 0)) return setError("Escribe el valor de la recarga.");
    if (isRecharge && !/^\d{7,15}$/.test(service.phonenumber)) return setError("Escribe el número que se recarga (solo números).");
    if (!isRecharge && service.price === "") return setError("Escribe lo que se cobra (0 si no se cobra nada).");
    if (service.phonenumber && !/^\d{7,15}$/.test(service.phonenumber)) return setError("El número de línea son solo números (7 a 15).");
    if (service.iccid && !/^\d{18,22}$/.test(service.iccid)) return setError("El ICCID son solo números (18 a 22).");
    const plan = plans.find((rate) => String(rate.id) === service.idlinerate);
    onAdd(
      serviceLine({
        concept: kind,
        linekind: isRecharge ? null : service.linekind,
        idlinerate: isRecharge ? null : plan?.id ?? null,
        planname: isRecharge ? "" : service.planname || plan?.planname || "",
        phonenumber: service.phonenumber,
        iccid: isRecharge ? "" : service.iccid,
        price: service.price,
      })
    );
    return undefined;
  };

  return (
    <form className="claro-service" onSubmit={add}>
      <strong className="claro-service__title">{isRecharge ? "Recarga" : "Línea Claro"}</strong>
      <div className="claro-pos__grid">
        {!isRecharge && (
          <>
            <Select
              label="Tipo de servicio"
              options={Object.entries(LINE_LABELS).map(([value, label]) => ({ value, label }))}
              value={service.linekind}
              onChange={(event) => change({ linekind: event.target.value, idlinerate: "", planname: "" })}
            />
            {plans.length > 0 ? (
              <Select
                label="Plan"
                placeholder="Elige el plan"
                options={plans.map((rate) => ({ value: String(rate.id), label: rate.planname ? `${rate.planname}${rate.basiccharge ? ` · ${formatCurrency(rate.basiccharge)}/mes` : ""}` : "Sin plan" }))}
                value={service.idlinerate}
                hint="La comisión de Claro sale de esta tarifa."
                onChange={(event) => change({ idlinerate: event.target.value })}
              />
            ) : (
              <Field
                label="Plan"
                maxLength={120}
                placeholder="Opcional"
                hint={rates.loading ? "Cargando las tarifas…" : "No hay tarifas cargadas para este tipo: la comisión queda en $0."}
                value={service.planname}
                onChange={(event) => change({ planname: event.target.value })}
              />
            )}
          </>
        )}
        <Field
          label={isRecharge ? "Número que se recarga" : "Número de la línea"}
          required={isRecharge}
          inputMode="numeric"
          maxLength={15}
          placeholder={isRecharge ? "" : "Opcional; se completa en Claro → Ventas"}
          value={service.phonenumber}
          onChange={(event) => change({ phonenumber: event.target.value.replace(/\D/g, "") })}
        />
        {!isRecharge && (
          <Field
            label="ICCID de la SIM"
            inputMode="numeric"
            maxLength={22}
            placeholder="Opcional"
            value={service.iccid}
            onChange={(event) => change({ iccid: event.target.value.replace(/\D/g, "") })}
          />
        )}
        <Field
          label={isRecharge ? "Valor de la recarga" : "Se cobra"}
          required={isRecharge}
          prefix="$"
          inputMode="decimal"
          maxLength={12}
          placeholder="0"
          hint={isRecharge ? undefined : "Lo que paga el cliente aquí (0 si no se cobra nada)."}
          onInput={sanitizeDecimal}
          value={service.price}
          onChange={(event) => change({ price: event.target.value })}
        />
      </div>
      {error && (
        <p className="pos__error" role="alert">
          {error}
        </p>
      )}
      <div className="claro-service__actions">
        <Button variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" icon="plus">
          Agregar a la venta
        </Button>
      </div>
    </form>
  );
};

export default ClaroServiceForm;
