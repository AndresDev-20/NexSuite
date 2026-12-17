import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import getErrorMessage from "../../../utils/getErrorMessage";
import { createHolder } from "./holdersApi";
import "./credit.css";

const NEW = "nuevo";

/**
 * «A nombre de quién llegó»: elige uno o agrega un nombre ahí mismo. value: id en texto ("" = sin titular).
 * holders y reload vienen de useHolders (en la pantalla que lo usa, para pedirlos una sola vez).
 */
const HolderSelect = ({ holders, reload, value, onChange, canAdd = true, label = "A nombre de quién llegó" }) => {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (name.trim().length < 2) return setError("Escribe el nombre.");
    setBusy(true);
    setError("");
    try {
      const holder = await createHolder(name.trim());
      await reload();
      onChange(String(holder.id));
      setAdding(false);
      setName("");
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo agregar el nombre."));
    } finally {
      setBusy(false);
    }
  };

  if (adding) {
    return (
      <div className="holder-new">
        <Field
          label="Nombre nuevo"
          maxLength={80}
          placeholder="Ej: Juliana"
          autoFocus
          value={name}
          error={error}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            // Enter agrega el nombre; no guarda la compra
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
        />
        <div className="holder-new__actions">
          <Button variant="outline" onClick={() => setAdding(false)} disabled={busy}>
            Volver
          </Button>
          <Button icon="plus" onClick={add} disabled={busy}>
            {busy ? "Agregando…" : "Agregar"}
          </Button>
        </div>
      </div>
    );
  }

  const options = holders.filter((holder) => holder.isactive || String(holder.id) === value).map((holder) => ({ value: String(holder.id), label: holder.name }));
  return (
    <Select
      label={label}
      placeholder="Sin nombre"
      options={canAdd ? [...options, { value: NEW, label: "+ Agregar un nombre…" }] : options}
      value={value}
      onChange={(event) => (event.target.value === NEW ? setAdding(true) : onChange(event.target.value))}
    />
  );
};

export default HolderSelect;
