import { useMemo, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Switch from "../../../components/forms/Switch/Switch";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { createAccount, getAccounts, updateAccount } from "../accountingApi";
import { NATURE_LABELS } from "../accountingFormat";
import useLoad from "../useLoad";

const FILTERS = [
  { value: "todas", label: "Todas" },
  { value: "auxiliares", label: "Solo auxiliares" },
  { value: "inactivas", label: "Inactivas" },
];

const EMPTY = { code: "", name: "", nature: "", ispostable: false, requiresthirdparty: false, requirescostcenter: false, niifgroup: "", notes: "", isactive: true };

/** Crear o editar una cuenta. El código manda la jerarquía (el servidor busca su cuenta mayor). */
const AccountModal = ({ account, onClose, onSaved }) => {
  const toast = useToast();
  const editing = Boolean(account?.id);
  const [form, setForm] = useState(() => (editing ? { ...EMPTY, ...account, niifgroup: account.niifgroup ?? "", notes: account.notes ?? "" } : EMPTY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));
  const longCode = form.code.length >= 8;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      code: form.code.trim(),
      name: form.name.trim(),
      ...(form.nature && { nature: form.nature }),
      ispostable: editing ? form.ispostable : longCode || form.ispostable,
      requiresthirdparty: form.requiresthirdparty,
      requirescostcenter: form.requirescostcenter,
      niifgroup: form.niifgroup.trim() || null,
      notes: form.notes.trim() || null,
      ...(editing && { isactive: form.isactive }),
    };
    if (editing) {
      Object.keys(body).forEach((key) => body[key] === account[key] && delete body[key]);
      if (Object.keys(body).length === 0) return onClose();
    }
    try {
      const { message } = editing ? await updateAccount(account.id, body) : await createAccount(body);
      toast.success(message ?? "Cuenta guardada.");
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "No se pudo guardar la cuenta."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={editing ? `Cuenta ${account.code}` : "Nueva cuenta"} subtitle="1 dígito clase, 2 grupo, 4 cuenta, 6 subcuenta, 8 o más auxiliar." icon="box" busy={busy} onClose={onClose}>
      <form className="acc-form" onSubmit={submit}>
        <div className="acc-form__grid">
          <Field label="Código" required inputMode="numeric" maxLength={20} value={form.code} disabled={editing && account.lines > 0} hint={editing && account.lines > 0 ? "Tiene movimientos: no cambia." : undefined} onChange={(event) => set("code")(event.target.value.replace(/\D/g, ""))} data-autofocus />
          <Field label="Nombre" required maxLength={150} value={form.name} onChange={(event) => set("name")(event.target.value)} />
          <Select
            label="Naturaleza"
            value={form.nature}
            placeholder="La de su cuenta mayor"
            options={Object.entries(NATURE_LABELS).map(([value, label]) => ({ value, label }))}
            disabled={editing && account.lines > 0}
            onChange={(event) => set("nature")(event.target.value)}
          />
          <Field label="Grupo NIIF (opcional)" maxLength={60} value={form.niifgroup} onChange={(event) => set("niifgroup")(event.target.value)} />
        </div>
        <div className="acc-form__switches">
          <Switch label="Auxiliar (recibe movimientos)" description={longCode && !editing ? "Los códigos de 8 o más dígitos son auxiliares." : undefined} checked={editing ? form.ispostable : longCode || form.ispostable} disabled={(!editing && longCode) || (editing && account.lines > 0)} onChange={set("ispostable")} />
          <Switch label="Pide tercero" checked={form.requiresthirdparty} onChange={set("requiresthirdparty")} />
          <Switch label="Pide centro de costo" checked={form.requirescostcenter} onChange={set("requirescostcenter")} />
          {editing && <Switch label={form.isactive ? "Activa" : "Inactiva"} checked={form.isactive} onChange={set("isactive")} />}
        </div>
        <Field label="Notas" multiline maxLength={255} value={form.notes} onChange={(event) => set("notes")(event.target.value)} />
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

/** Plan de cuentas (Fase 66): búsqueda, filtros, crear y editar. */
const ChartOfAccounts = ({ can }) => {
  const { data, status, error, reload } = useLoad(() => getAccounts(), []);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("todas");
  const [editing, setEditing] = useState(null);
  const canConfigure = can("accounting.configure");

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data ?? []).filter((account) => {
      if (filter === "auxiliares" && !account.ispostable) return false;
      if (filter === "inactivas" && account.isactive) return false;
      return !needle || account.code.startsWith(needle) || account.name.toLowerCase().includes(needle);
    });
  }, [data, query, filter]);

  if (status === "loading") return <StateMessage icon="box" title="Cargando el plan de cuentas…" />;
  if (status === "error") return <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />;

  return (
    <div className="acc-stack">
      <div className="acc-toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="Código o nombre…" />
        <Select label="Mostrar" value={filter} options={FILTERS} onChange={(event) => setFilter(event.target.value)} />
        {canConfigure && (
          <Button icon="plus" onClick={() => setEditing({})}>
            Nueva cuenta
          </Button>
        )}
      </div>
      <p className="acc-note">El PUC del Decreto 2650 con los auxiliares que usa NexSuite. Ya está listo: solo cámbialo si sabes lo que haces.</p>
      <ul className="acc-tree" aria-label="Plan de cuentas">
        {rows.map((account) => (
          <li key={account.id} className={`acc-tree__row acc-tree__row--level${account.level} ${account.isactive ? "" : "acc-tree__row--off"}`.trim()}>
            <span className="acc-tree__code">{account.code}</span>
            <span className="acc-tree__name">
              {account.name}
              <span className="acc-tree__tags">
                <span className="acc-badge">{account.levelname}</span>
                {account.ispostable && <span className="acc-badge acc-badge--ok">Auxiliar</span>}
                {account.requiresthirdparty && <span className="acc-badge">Pide tercero</span>}
                {account.requirescostcenter && <span className="acc-badge">Pide centro</span>}
                {!account.isactive && <span className="acc-badge acc-badge--off">Inactiva</span>}
              </span>
            </span>
            <span className="acc-tree__meta">
              {NATURE_LABELS[account.nature]}
              {account.lines > 0 && ` · ${account.lines} mov.`}
            </span>
            {canConfigure && (
              <RowActions>
                <RowAction icon="edit" label={`Editar ${account.code}`} onClick={() => setEditing(account)} />
              </RowActions>
            )}
          </li>
        ))}
      </ul>
      {rows.length === 0 && <StateMessage icon="search" title="No hay cuentas con ese filtro." />}
      {editing && (
        <AccountModal
          account={editing}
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

export default ChartOfAccounts;
