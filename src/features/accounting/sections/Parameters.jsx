import { useMemo, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { getAccounts, getParameters, saveParameter } from "../accountingApi";
import { formatDay, todayInColombia } from "../accountingFormat";
import useLoad from "../useLoad";

const SCOPE_LABELS = { global: "General", branch: "Sucursal", register: "Caja", paymentmethod: "Medio de pago", expensecategory: "Categoría de gasto" };

/** Cambiar el auxiliar general de una cuenta del sistema, desde una fecha (lo anterior sigue rigiendo para atrás). */
const ParameterModal = ({ item, accounts, onClose, onSaved }) => {
  const toast = useToast();
  const [idaccount, setIdaccount] = useState(item.current ? String(item.current.account.id) : "");
  const [validfrom, setValidfrom] = useState(todayInColombia());
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { message } = await saveParameter({ systemkey: item.key, idaccount: Number(idaccount), validfrom, ...(notes.trim() && { notes: notes.trim() }) });
      toast.success(message ?? "Parámetro guardado.");
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "No se pudo guardar el parámetro."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={item.label} subtitle={`Cuenta del sistema ${item.key}`} icon="settings" busy={busy} onClose={onClose}>
      <form className="acc-form" onSubmit={submit}>
        <Select label="Auxiliar" required value={idaccount} placeholder="Elige el auxiliar" options={accounts.map((account) => ({ value: String(account.id), label: `${account.code} ${account.name}` }))} onChange={(event) => setIdaccount(event.target.value)} />
        <Field label="Vigente desde" type="date" required value={validfrom} hint="Los asientos con fecha anterior siguen usando la cuenta que regía entonces." onChange={(event) => setValidfrom(event.target.value)} />
        <Field label="Nota (opcional)" maxLength={255} value={notes} onChange={(event) => setNotes(event.target.value)} />
        {error && (
          <p className="acc-error" role="alert">
            {error}
          </p>
        )}
        <FormActions>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" icon="check" disabled={busy || !idaccount}>
            Guardar
          </Button>
        </FormActions>
      </form>
    </Modal>
  );
};

/** Parámetros (Fase 66): qué auxiliar usa el sistema para cada cosa, con vigencia. Los específicos por caja o medio de pago llegan en la Fase B. */
const Parameters = ({ can }) => {
  const { data, status, error, reload } = useLoad(async () => {
    const [parameters, accounts] = await Promise.all([getParameters(), getAccounts({ postable: true, active: true })]);
    return { parameters, accounts };
  }, []);
  const [editing, setEditing] = useState(null);
  const canConfigure = can("accounting.configure");

  const groups = useMemo(() => {
    const map = new Map();
    (data?.parameters ?? []).forEach((item) => {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group).push(item);
    });
    return [...map.entries()];
  }, [data]);

  if (status === "loading") return <StateMessage icon="settings" title="Cargando parámetros…" />;
  if (status === "error") return <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />;

  return (
    <div className="acc-stack">
      <p className="acc-note">
        El sistema nunca usa un código fijo: pide «Ventas» o «Cajas registradoras» y aquí se dice qué auxiliar es. Si se cambia el auxiliar, rige desde la fecha que se diga.
      </p>
      {groups.map(([group, items]) => (
        <div key={group} className="acc-card">
          <h2 className="acc-card__title">{group}</h2>
          <ul className="acc-params">
            {items.map((item) => (
              <li key={item.key} className="acc-params__row">
                <span className="acc-params__label">
                  <strong>{item.label}</strong>
                  <span className="acc-mono acc-muted">{item.key}</span>
                </span>
                <span className="acc-params__value">
                  {item.current ? (
                    <>
                      <span>
                        <span className="acc-mono">{item.current.account.code}</span> {item.current.account.name}
                      </span>
                      <span className="acc-muted">Desde {formatDay(item.current.validfrom)}</span>
                    </>
                  ) : (
                    <span className="acc-badge acc-badge--warn">Sin cuenta</span>
                  )}
                  {item.overrides.length > 0 && (
                    <span className="acc-muted">
                      {item.overrides.length} específicos ({[...new Set(item.overrides.map((override) => SCOPE_LABELS[override.scopetype]))].join(", ")})
                    </span>
                  )}
                  {item.history.length > 1 && <span className="acc-muted">{item.history.length} versiones</span>}
                </span>
                {canConfigure && (
                  <RowActions>
                    <RowAction icon="edit" label={`Cambiar la cuenta de ${item.label}`} onClick={() => setEditing(item)} />
                  </RowActions>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {editing && (
        <ParameterModal
          item={editing}
          accounts={data.accounts}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
};

export default Parameters;
