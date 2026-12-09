import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Switch from "../../../components/forms/Switch/Switch";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import DataTable from "../../../components/tables/DataTable/DataTable";
import Pagination from "../../../components/tables/Pagination/Pagination";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { createThirdParty, getThirdParties, syncThirdParties, updateThirdParty } from "../accountingApi";
import useLoad from "../useLoad";

const PAGE_SIZE = 25;
const ID_TYPES = ["CC", "NIT", "CE", "PASAPORTE", "TI", "PPT"].map((value) => ({ value, label: value === "PASAPORTE" ? "Pasaporte" : value }));
const ORGANIZATIONS = [
  { value: "natural", label: "Persona natural" },
  { value: "juridica", label: "Persona jurídica" },
];
const SOURCE_LABELS = { customer: "Cliente", supplier: "Proveedor", thirdparty: "Tercero de gastos", relatedparty: "Relacionado", user: "Usuario", paymentmethod: "Medio de pago" };
const EMPTY = { typeorganization: "natural", typeidentification: "CC", document: "", digitoverification: "", name: "", address: "", city: "", email: "", phone: "", isactive: true };

const ThirdPartyModal = ({ third, onClose, onSaved }) => {
  const toast = useToast();
  const editing = Boolean(third?.id);
  const [form, setForm] = useState(() => (editing ? Object.fromEntries(Object.keys(EMPTY).map((key) => [key, third[key] ?? EMPTY[key]])) : EMPTY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const text = (value) => String(value ?? "").trim() || null;
    const body = {
      typeorganization: form.typeorganization,
      typeidentification: form.typeidentification,
      document: form.document.trim(),
      digitoverification: form.digitoverification === "" || form.digitoverification === null ? null : Number(form.digitoverification),
      name: form.name.trim(),
      address: text(form.address),
      city: text(form.city),
      email: text(form.email),
      phone: text(form.phone),
      ...(editing && { isactive: form.isactive }),
    };
    try {
      const { message } = editing ? await updateThirdParty(third.id, body) : await createThirdParty(body);
      toast.success(message ?? "Tercero guardado.");
      onSaved();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "No se pudo guardar el tercero."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={editing ? third.name : "Nuevo tercero"} subtitle="El mismo documento no se repite: si ya existe, se usa ese." icon="users" busy={busy} onClose={onClose}>
      <form className="acc-form" onSubmit={submit}>
        <div className="acc-form__grid">
          <Select label="Tipo de persona" value={form.typeorganization} options={ORGANIZATIONS} onChange={set("typeorganization")} />
          <Select label="Tipo de identificación" value={form.typeidentification} options={ID_TYPES} onChange={set("typeidentification")} />
          <Field label="Número" required minLength={3} maxLength={30} value={form.document} onChange={set("document")} data-autofocus />
          {form.typeidentification === "NIT" && <Field label="Dígito de verificación" inputMode="numeric" maxLength={1} value={form.digitoverification ?? ""} onChange={(event) => setForm((current) => ({ ...current, digitoverification: event.target.value.replace(/\D/g, "") }))} />}
          <Field label="Nombre o razón social" required minLength={2} maxLength={150} value={form.name} onChange={set("name")} />
          <Field label="Dirección" maxLength={150} value={form.address ?? ""} onChange={set("address")} />
          <Field label="Ciudad" maxLength={100} value={form.city ?? ""} onChange={set("city")} />
          <Field label="Correo" type="email" maxLength={100} value={form.email ?? ""} onChange={set("email")} />
          <Field label="Teléfono" maxLength={30} value={form.phone ?? ""} onChange={set("phone")} />
        </div>
        {editing && <Switch label={form.isactive ? "Activo" : "Inactivo"} checked={form.isactive} onChange={(value) => setForm((current) => ({ ...current, isactive: value }))} />}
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

/** Terceros (Fase 66): los de los módulos se crean solos al sincronizar (o al generar el asiento en la Fase B). */
const ThirdParties = ({ can }) => {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const canConfigure = can("accounting.configure");
  const { data, status, error, reload } = useLoad(() => getThirdParties({ search: search.trim() || undefined, page, pageSize: PAGE_SIZE }), [search, page]);

  const sync = async () => {
    setSyncing(true);
    try {
      const { message } = await syncThirdParties();
      toast.success(message ?? "Terceros sincronizados.");
      reload();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, "No se pudo sincronizar."));
    } finally {
      setSyncing(false);
    }
  };

  const columns = [
    {
      key: "name",
      header: "Tercero",
      primary: true,
      render: (third) => (
        <span className="acc-entry">
          <strong>{third.name}</strong>
          {third.isgeneric && <span className="acc-badge">Genérico</span>}
          {!third.isactive && <span className="acc-badge acc-badge--off">Inactivo</span>}
        </span>
      ),
    },
    { key: "document", header: "Identificación", render: (third) => `${third.typeidentification} ${third.document}${third.digitoverification !== null && third.digitoverification !== undefined ? `-${third.digitoverification}` : ""}` },
    { key: "links", header: "Ligado a", render: (third) => [...new Set((third.links ?? []).map((link) => SOURCE_LABELS[link.source] ?? link.source))].join(", ") || "—" },
    { key: "phone", header: "Teléfono", render: (third) => third.phone ?? "—" },
  ];

  return (
    <div className="acc-stack">
      <div className="acc-toolbar">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Nombre o documento…"
        />
        {canConfigure && (
          <>
            <Button variant="outline" icon="refresh" disabled={syncing} onClick={sync}>
              {syncing ? "Sincronizando…" : "Traer de los módulos"}
            </Button>
            <Button icon="plus" onClick={() => setEditing({})}>
              Nuevo tercero
            </Button>
          </>
        )}
      </div>
      <p className="acc-note">«Traer de los módulos» crea o liga un tercero por cada cliente, proveedor, tercero de gastos y vendedor con documento. Quien no tenga documento queda como «Consumidor final».</p>
      {status === "loading" && <StateMessage icon="users" title="Cargando terceros…" />}
      {status === "error" && <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />}
      {status === "ready" && data.items.length === 0 && <StateMessage icon="users" title="No hay terceros con esa búsqueda." />}
      {status === "ready" && data.items.length > 0 && (
        <>
          <DataTable
            caption="Terceros contables"
            columns={columns}
            rows={data.items}
            getRowKey={(third) => third.id}
            renderActions={canConfigure ? (third) => (
              <RowActions>
                <RowAction icon="edit" label={`Editar ${third.name}`} onClick={() => setEditing(third)} />
              </RowActions>
            ) : undefined}
          />
          <Pagination page={page} pages={Math.max(1, Math.ceil(data.total / PAGE_SIZE))} total={data.total} label="terceros" onChange={setPage} />
        </>
      )}
      {editing && (
        <ThirdPartyModal
          third={editing}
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

export default ThirdParties;
