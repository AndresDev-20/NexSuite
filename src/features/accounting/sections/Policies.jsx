import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Switch from "../../../components/forms/Switch/Switch";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getPolicies, savePolicy } from "../accountingApi";
import { formatDay } from "../accountingFormat";
import useLoad from "../useLoad";

const AUDIENCES = [
  { key: "contador", title: "Reglas contables" },
  { key: "negocio", title: "Reglas del negocio" },
];

/** Nombres en español de los campos de cada decisión (las claves se guardan en inglés). */
const FIELD_LABELS = {
  persontype: "Tipo de persona",
  ivaresponsible: "Responsable de IVA",
  obligedbooks: "Obligado a llevar contabilidad",
  group: "Grupo NIIF",
  firstdayofmonth: "Empezar el primer día de un mes",
  systemkey: "Cuenta del sistema",
  proposed: "Usar los auxiliares propuestos",
  permethod: "Una cuenta por medio de pago",
  receivable: "Por cobrar al datáfono",
  feesystemkey: "Cuenta de la comisión",
  treatment: "Tratamiento",
  gift: "Regalos",
  raffleprize: "Premios de rifas",
  accrue: "Causar",
  sellers: "Los vendedores son",
  shortage: "Faltante",
  chargeemployee: "Cobrar el faltante al trabajador",
  surplus: "Sobrante",
  perregister: "Un auxiliar por caja",
  generalcash: "Caja general",
  required: "Obligatorio",
  concepts: "Conceptos",
  generalcostcenter: "Centro de los gastos generales",
  accruefixed: "Causar los gastos fijos",
  asksource: "Preguntar de dónde sale la plata",
  exactbybranch: "Exacto por sucursal",
  loss: "Cuenta de pérdidas",
  gain: "Cuenta de sobrantes",
  supplierclaim: "Cobrar al proveedor",
  sameasnormal: "Igual que las normales",
  enabled: "Activo",
  agent: "Agente retenedor",
  selfwithholding: "Autorretenedor",
  scope: "Alcance",
  peryear: "Por año",
  frequency: "Frecuencia",
  inorder: "En orden",
  typeidentification: "Tipo de identificación",
  document: "Identificación",
  name: "Nombre",
  pdf: "PDF",
  excel: "Excel",
  both: "Los dos negocios",
  library: "Librería",
  strategy: "Estrategia",
  template: "Plantilla de rol",
  useraccount: "Usuario propio",
  outofscope: "Fuera de este módulo",
  days: "Días",
  consignments: "Consignaciones",
  settlements: "Liquidaciones",
};
const labelOf = (key) => FIELD_LABELS[key] ?? key;

const showValue = (value) => {
  if (value === null || value === undefined || value === "") return "Sin definir";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (Array.isArray(value)) return value.join(", ");
  return String(value).replace(/_/g, " ");
};

/** Texto del formulario → valor con el tipo del original (sí/no, número, lista, texto o vacío = sin definir). */
const parseValue = (original, input) => {
  if (typeof original === "boolean") return input;
  if (Array.isArray(original))
    return String(input)
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  const text = String(input ?? "").trim();
  if (text === "") return null;
  if (typeof original === "number") return Number(text);
  if (text === "true" || text === "false") return text === "true";
  return text;
};

/** Cambiar el valor de una regla (rige desde hoy; no hay contador que confirme: queda como decisión del sistema). */
const PolicyModal = ({ policy, onClose, onSaved }) => {
  const toast = useToast();
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(policy.value).map(([key, value]) => [key, typeof value === "boolean" ? value : Array.isArray(value) ? value.join(", ") : value ?? ""])));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const value = Object.fromEntries(Object.entries(policy.value).map(([key, original]) => [key, parseValue(original, form[key])]));
      const { message } = await savePolicy(policy.key, { value, ...(note.trim() && { note: note.trim() }), confirm: true });
      toast.success(message ?? "Decisión guardada.");
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "No se pudo guardar la decisión."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={`${policy.number}. ${policy.title}`} subtitle="Si cambias el valor un día distinto, rige desde hoy; lo anterior sigue para las fechas pasadas." icon="check" busy={busy} onClose={onClose}>
      <form className="acc-form" onSubmit={submit}>
        <p className="acc-card__text">
          <strong>Recomendación:</strong> {policy.recommendation}
        </p>
        <div className="acc-form__grid">
          {Object.entries(policy.value).map(([key, original]) =>
            typeof original === "boolean" ? (
              <Switch key={key} label={labelOf(key)} checked={Boolean(form[key])} onChange={(value) => setForm((current) => ({ ...current, [key]: value }))} />
            ) : (
              <Field
                key={key}
                label={labelOf(key)}
                type={typeof original === "number" ? "number" : "text"}
                hint={Array.isArray(original) ? "Separados por comas." : original === null ? "Vacío = sin definir." : undefined}
                maxLength={200}
                value={form[key]}
                onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
              />
            )
          )}
        </div>
        <Field label="Por qué se cambia (opcional)" maxLength={255} value={note} onChange={(event) => setNote(event.target.value)} />
        {error && (
          <p className="acc-error" role="alert">
            {error}
          </p>
        )}
        <FormActions>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" icon="check" disabled={busy}>
            Guardar
          </Button>
        </FormActions>
      </form>
    </Modal>
  );
};

/** Reglas (Fases 66 y 67): las 36 decisiones del plan, ya definidas por el sistema con su recomendación. */
const Policies = ({ can }) => {
  const { data, status, error, reload } = useLoad(() => getPolicies(), []);
  const [editing, setEditing] = useState(null);
  const canConfigure = can("accounting.configure");

  if (status === "loading") return <StateMessage icon="check" title="Cargando decisiones…" />;
  if (status === "error") return <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />;

  const done = () => {
    setEditing(null);
    reload();
  };

  return (
    <div className="acc-stack">
      <p className="acc-note">
        Son las reglas con las que NexSuite arma cada asiento. Ya vienen definidas; si cambias una, rige desde hoy y lo anterior sigue igual.
      </p>
      {AUDIENCES.map((audience) => (
        <div key={audience.key} className="acc-card">
          <h2 className="acc-card__title">{audience.title}</h2>
          <ul className="acc-policies">
            {data
              .filter((policy) => policy.audience === audience.key)
              .map((policy) => (
                <li key={policy.key} className="acc-policies__item">
                  <div className="acc-policies__head">
                    <strong>
                      {policy.number}. {policy.title}
                    </strong>
                  </div>
                  <p className="acc-card__text">{policy.recommendation}</p>
                  <dl className="acc-policies__values">
                    {Object.entries(policy.value).map(([key, value]) => (
                      <div key={key}>
                        <dt>{labelOf(key)}</dt>
                        <dd>{showValue(value)}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="acc-muted">
                    Vigente desde {formatDay(policy.validfrom)}
                    {policy.versions > 1 && ` · ${policy.versions} versiones`}
                    {policy.confirmnote && ` · «${policy.confirmnote}»`}
                  </p>
                  {canConfigure && (
                    <div className="acc-policies__actions">
                      <Button variant="outline" icon="edit" onClick={() => setEditing(policy)}>
                        Cambiar
                      </Button>
                    </div>
                  )}
                </li>
              ))}
          </ul>
        </div>
      ))}
      {editing && <PolicyModal policy={editing} onClose={() => setEditing(null)} onSaved={done} />}
    </div>
  );
};

export default Policies;
