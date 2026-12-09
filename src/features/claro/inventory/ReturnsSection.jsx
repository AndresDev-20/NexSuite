import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import DataTable from "../../../components/tables/DataTable/DataTable";
import { RowActions } from "../../../components/tables/RowActions/RowActions";
import Pagination from "../../../components/tables/Pagination/Pagination";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { todayInColombia } from "../../../utils/dates";
import useActiveBranch from "../../branches/useActiveBranch";
import { claroApi, RETURN_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { BranchSelect, DoneView, PrintButtons, UnitScanner } from "./shared";
import { formatDay, personName, useMyBranches } from "./format";

const PAGE_SIZE = 25;
const KIND_OPTIONS = Object.entries(RETURN_LABELS).map(([value, label]) => ({ value, label }));
// Las devoluciones de clientes (C4) se registran desde Ventas Claro
const CREATE_OPTIONS = KIND_OPTIONS.filter((option) => option.value !== "de_cliente");
const HELP = {
  a_distribuidor: "Equipos o SIM que vuelven a Recarga Móvil (falla, cambio, fin de consignación). Salen del inventario Claro.",
  baja: "Unidades perdidas, robadas o dañadas sin cambio. Salen del inventario y cuentan como pérdida en la ganancia Claro.",
};

const ReturnForm = ({ onSaved, onClose }) => {
  const { options: branchOptions, defaultId } = useMyBranches();
  const [kind, setKind] = useState("a_distribuidor");
  const [idbranch, setIdbranch] = useState(defaultId);
  const [date, setDate] = useState(todayInColombia());
  const [reason, setReason] = useState("");
  const [units, setUnits] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (reason.trim().length < 3) return setError("Escribe el motivo.");
    if (units.length === 0) return setError("Agrega al menos una unidad.");
    setBusy(true);
    setError("");
    try {
      onSaved(await claroApi.createReturn({ kind, idbranch: Number(idbranch), returndate: date, reason: reason.trim(), unitIds: units.map((unit) => unit.id) }));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo registrar."));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <div className="claro-form__grid claro-form__grid--two">
        <Select label="Qué es" required options={CREATE_OPTIONS} value={kind} onChange={(event) => setKind(event.target.value)} hint={HELP[kind]} />
        <BranchSelect
          value={idbranch}
          onChange={(value) => {
            setIdbranch(value);
            setUnits([]);
          }}
          options={branchOptions}
        />
        <Field label="Fecha" type="date" required value={date} max={todayInColombia()} onChange={(event) => setDate(event.target.value)} />
        <Field label="Motivo" required value={reason} onChange={(event) => setReason(event.target.value)} placeholder={kind === "baja" ? "Robo, daño, pérdida…" : "Falla de fábrica, cambio…"} />
      </div>
      <fieldset className="claro-entry">
        <legend>Unidades</legend>
        <UnitScanner idbranch={idbranch} units={units} onChange={setUnits} />
      </fieldset>
      {kind === "baja" && units.length > 0 && <p className="claro-warning">La baja no se puede deshacer: las unidades quedan como pérdida.</p>}
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="claro-form__actions">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" variant={kind === "baja" ? "danger" : "primary"} icon="check" disabled={busy || units.length === 0}>
          {busy ? "Guardando…" : `${kind === "baja" ? "Dar de baja" : "Devolver"}${units.length ? ` (${units.length})` : ""}`}
        </Button>
      </div>
    </form>
  );
};

const ReturnsSection = ({ canStock, canSeeCosts }) => {
  const toast = useToast();
  const { activeBranchId } = useActiveBranch();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, loading, error, reload } = useLoad(
    () => claroApi.returns({ ...(query && { search: query }), ...(kind && { kind }), ...(activeBranchId && { idbranch: activeBranchId }), page, limit: PAGE_SIZE }),
    [query, kind, page, activeBranchId],
    "No se pudieron cargar las devoluciones y bajas."
  );

  const saved = (record) => {
    toast.success(`${record.kind === "baja" ? "Baja" : "Devolución"} ${record.number} registrada.`);
    setModal({ done: record });
    reload({ silent: true });
  };

  const columns = [
    {
      key: "number",
      header: "Documento",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.number}</strong>
          <small>{formatDay(row.returndate)}</small>
        </span>
      ),
    },
    {
      key: "kind",
      header: "Tipo",
      render: (row) => <span className={`claro-badge ${row.kind === "baja" ? "claro-badge--loss" : row.kind === "de_cliente" ? "claro-badge--info" : "claro-badge--off"}`}>{RETURN_LABELS[row.kind]}</span>,
    },
    { key: "branch", header: "Sucursal", render: (row) => row.branch?.nameBranch },
    { key: "reason", header: "Motivo", render: (row) => row.reason },
    { key: "units", header: "Unidades", align: "end", render: (row) => row.unitCount },
    { key: "user", header: "Registró", render: (row) => personName(row.user) },
  ];

  const renderBody = () => {
    const state = <SectionState loading={loading && !data} error={error} onRetry={reload} label="lista de devoluciones y bajas" />;
    if ((loading && !data) || error) return state;
    if (data.items.length === 0) {
      return query || kind ? (
        <StateMessage icon="search" title="Sin resultados" text="No hay documentos con esos filtros." />
      ) : (
        <StateMessage icon="refresh" title="Aún no hay devoluciones ni bajas" text="Aquí quedan los equipos que vuelven al distribuidor y los que se pierden o dañan.">
          {canStock && (
            <Button icon="plus" onClick={() => setModal("new")}>
              Nueva devolución o baja
            </Button>
          )}
        </StateMessage>
      );
    }
    return (
      <div className={loading ? "claro-loading" : undefined} aria-busy={loading}>
        <DataTable caption="Devoluciones y bajas Claro" columns={columns} rows={data.items} getRowKey={(row) => row.id} renderActions={(row) => (
          <RowActions>
            <PrintButtons compact kind="returns" id={row.id} />
          </RowActions>
        )} />
        <Pagination page={data.page} pages={data.pages} total={data.total} label="documentos" disabled={loading} onChange={setPage} />
      </div>
    );
  };

  const done = modal?.done;
  return (
    <>
      <div className="claro-toolbar">
        <SearchInput label="Buscar" placeholder="Número (CD-… o CB-…)" value={search} onChange={setSearch} />
        <Select
          label="Tipo"
          placeholder="Todos"
          options={KIND_OPTIONS}
          value={kind}
          onChange={(event) => {
            setKind(event.target.value);
            setPage(1);
          }}
        />
        {canStock && (
          <Button className="claro-toolbar__add" icon="plus" onClick={() => setModal("new")}>
            Nueva devolución o baja
          </Button>
        )}
      </div>
      {renderBody()}
      <Modal
        open={Boolean(modal)}
        title={done ? (done.kind === "baja" ? "Baja registrada" : "Devolución registrada") : "Devolución al distribuidor o baja"}
        subtitle={done ? undefined : "Las unidades salen del inventario Claro. No se borra nada: queda en la historia de cada unidad."}
        icon="refresh"
        size="wide"
        onClose={() => setModal(null)}
      >
        {modal === "new" && <ReturnForm onSaved={saved} onClose={() => setModal(null)} />}
        {done && (
          <DoneView
            title={done.kind === "baja" ? "Baja" : "Devolución"}
            number={done.number}
            kind="returns"
            id={done.id}
            lines={[
              `${done.lines.length} ${done.lines.length === 1 ? "unidad" : "unidades"} · ${done.branch?.nameBranch ?? ""}`,
              `Motivo: ${done.reason}`,
              canSeeCosts && done.total !== undefined && `${done.kind === "baja" ? "Pérdida" : "Valor devuelto"} al costo: ${formatCurrency(done.total)}`,
            ]}
            onClose={() => setModal(null)}
            onAnother={() => setModal("new")}
            anotherLabel="Otra más"
          />
        )}
      </Modal>
    </>
  );
};

export default ReturnsSection;
