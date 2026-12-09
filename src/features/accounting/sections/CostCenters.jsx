import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Switch from "../../../components/forms/Switch/Switch";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import DataTable from "../../../components/tables/DataTable/DataTable";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { createCostCenter, getCostCenters, updateCostCenter } from "../accountingApi";
import useLoad from "../useLoad";

const CenterModal = ({ center, onClose, onSaved }) => {
  const toast = useToast();
  const editing = Boolean(center?.id);
  const [code, setCode] = useState(center?.code ?? "");
  const [name, setName] = useState(center?.name ?? "");
  const [isactive, setIsactive] = useState(center?.isactive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { message } = editing ? await updateCostCenter(center.id, { name: name.trim(), isactive }) : await createCostCenter({ code: code.trim().toUpperCase(), name: name.trim() });
      toast.success(message ?? "Centro de costo guardado.");
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "No se pudo guardar el centro de costo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={editing ? `Centro ${center.code}` : "Nuevo centro de costo"} icon="store" busy={busy} onClose={onClose}>
      <form className="acc-form" onSubmit={submit}>
        <div className="acc-form__grid">
          <Field label="Código" required maxLength={20} pattern="[A-Za-z0-9\-]+" value={code} disabled={editing} onChange={(event) => setCode(event.target.value)} data-autofocus />
          <Field label="Nombre" required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        {editing && <Switch label={isactive ? "Activo" : "Inactivo"} checked={isactive} onChange={setIsactive} />}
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

/** Centros de costo (Fase 66): uno por sucursal (se crean solos) y «Administración» para los gastos generales. */
const CostCenters = ({ can }) => {
  const { data, status, error, reload } = useLoad(() => getCostCenters(), []);
  const [editing, setEditing] = useState(null);
  const canConfigure = can("accounting.configure");

  if (status === "loading") return <StateMessage icon="store" title="Cargando centros de costo…" />;
  if (status === "error") return <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />;

  const columns = [
    { key: "code", header: "Código", primary: true, render: (center) => <strong className="acc-mono">{center.code}</strong> },
    { key: "name", header: "Nombre", render: (center) => center.name },
    { key: "branch", header: "Origen", render: (center) => (center.idbranch ? "Sucursal" : "Propio") },
    { key: "status", header: "Estado", render: (center) => (center.isactive ? <span className="acc-badge acc-badge--ok">Activo</span> : <span className="acc-badge acc-badge--off">Inactivo</span>) },
  ];

  return (
    <div className="acc-stack">
      {canConfigure && (
        <div className="acc-toolbar">
          <Button icon="plus" onClick={() => setEditing({})}>
            Nuevo centro
          </Button>
        </div>
      )}
      <DataTable
        caption="Centros de costo"
        columns={columns}
        rows={data}
        getRowKey={(center) => center.id}
        renderActions={canConfigure ? (center) => (
          <RowActions>
            <RowAction icon="edit" label={`Editar ${center.code}`} onClick={() => setEditing(center)} />
          </RowActions>
        ) : undefined}
      />
      {editing && (
        <CenterModal
          center={editing}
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

export default CostCenters;
