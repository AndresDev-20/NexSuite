import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import { FormActions, FormLayout } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import getErrorMessage from "../../../utils/getErrorMessage";
import HolderSelect from "./HolderSelect";
import { createHolder, updateHolder } from "./holdersApi";
import "./credit.css";

/* ---------- A nombre de quién está una compra ya confirmada ---------- */
const OrderHolderForm = ({ order, holders, reload, onCancel, onSubmit }) => {
  const [value, setValue] = useState(order.holderId ? String(order.holderId) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit(value ? Number(value) : null);
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar."));
      setBusy(false);
    }
  };

  return (
    <FormLayout onSubmit={submit} error={error}>
      <HolderSelect holders={holders} reload={reload} value={value} onChange={setValue} />
      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Volver
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : "Guardar"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

export const OrderHolderModal = ({ order, holders, reload, onClose, onSubmit }) => (
  <Modal icon="users" open={Boolean(order)} title="A nombre de quién llegó" subtitle={order ? `${order.number} · ${order.supplierName}` : undefined} onClose={onClose}>
    {order && <OrderHolderForm key={order.id} order={order} holders={holders} reload={reload} onCancel={onClose} onSubmit={onSubmit} />}
  </Modal>
);

/* ---------- La lista de nombres ---------- */
const HolderRow = ({ holder, onSaved }) => {
  const [name, setName] = useState(holder.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (changes) => {
    setBusy(true);
    setError("");
    try {
      await updateHolder(holder.id, changes);
      await onSaved();
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar."));
    } finally {
      setBusy(false);
    }
  };
  const changed = name.trim() !== holder.name && name.trim().length >= 2;

  return (
    <li className={`holders-list__row ${holder.isactive ? "" : "holders-list__row--off"}`.trim()}>
      <Field label={holder.isactive ? "Nombre" : "Nombre (inactivo)"} maxLength={80} value={name} error={error} onChange={(event) => setName(event.target.value)} />
      {changed ? (
        <Button icon="check" disabled={busy} onClick={() => save({ name: name.trim() })}>
          Guardar
        </Button>
      ) : (
        <Button variant="outline" icon={holder.isactive ? "lock" : "check"} disabled={busy} onClick={() => save({ isactive: !holder.isactive })}>
          {holder.isactive ? "Desactivar" : "Activar"}
        </Button>
      )}
    </li>
  );
};

const HoldersList = ({ holders, reload }) => {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = async (event) => {
    event.preventDefault();
    if (name.trim().length < 2) return setError("Escribe el nombre.");
    setBusy(true);
    setError("");
    try {
      await createHolder(name.trim());
      setName("");
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo agregar el nombre."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormLayout onSubmit={add}>
      <div className="holders-list__row">
        <Field label="Agregar un nombre" maxLength={80} placeholder="Ej: Juliana" value={name} error={error} onChange={(event) => setName(event.target.value)} />
        <Button type="submit" icon="plus" disabled={busy}>
          Agregar
        </Button>
      </div>
      {holders.length > 0 && (
        <ul className="holders-list">
          {holders.map((holder) => (
            <HolderRow key={`${holder.id}-${holder.name}`} holder={holder} onSaved={reload} />
          ))}
        </ul>
      )}
    </FormLayout>
  );
};

export const HoldersModal = ({ open, holders, reload, onClose }) => (
  <Modal icon="users" open={open} title="A nombre de quién compran" subtitle="Cada persona tiene su cuenta aparte con los proveedores. Un nombre inactivo deja de salir al comprar." onClose={onClose}>
    {open && <HoldersList holders={holders} reload={reload} />}
  </Modal>
);
