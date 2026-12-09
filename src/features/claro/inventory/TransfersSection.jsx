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
import { todayInColombia } from "../../../utils/dates";
import useActiveBranch from "../../branches/useActiveBranch";
import { claroApi } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { BranchSelect, DoneView, PrintButtons, UnitScanner } from "./shared";
import { formatDay, personName, useMyBranches } from "./format";

const PAGE_SIZE = 25;

const TransferForm = ({ onSaved, onClose }) => {
  const { options: branchOptions, defaultId } = useMyBranches();
  const [from, setFrom] = useState(defaultId);
  const [to, setTo] = useState("");
  const [date, setDate] = useState(todayInColombia());
  const [notes, setNotes] = useState("");
  const [units, setUnits] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: allBranches } = useLoad(() => claroApi.branches(), [], "");
  const destinations = (allBranches ?? []).filter((branch) => String(branch.id) !== from).map((branch) => ({ value: String(branch.id), label: branch.nameBranch }));

  const submit = async (event) => {
    event.preventDefault();
    if (!to) return setError("Elige la sucursal de destino.");
    if (units.length === 0) return setError("Agrega al menos una unidad.");
    setBusy(true);
    setError("");
    try {
      onSaved(await claroApi.createTransfer({ idbranchfrom: Number(from), idbranchto: Number(to), transferdate: date, notes, unitIds: units.map((unit) => unit.id) }));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo registrar el traslado."));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <div className="claro-form__grid claro-form__grid--two">
        <BranchSelect
          label="Sale de"
          value={from}
          onChange={(value) => {
            setFrom(value);
            setUnits([]);
          }}
          options={branchOptions}
          hint={units.length ? "Si cambias el origen se vacía la lista." : undefined}
        />
        <Select label="Llega a" required placeholder="Elige el destino" options={destinations} value={to} onChange={(event) => setTo(event.target.value)} />
        <Field label="Fecha" type="date" required value={date} max={todayInColombia()} onChange={(event) => setDate(event.target.value)} />
        <Field label="Notas" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Quién lo lleva, por ejemplo" />
      </div>
      <fieldset className="claro-entry">
        <legend>Unidades que se trasladan</legend>
        <UnitScanner idbranch={from} units={units} onChange={setUnits} />
      </fieldset>
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="claro-form__actions">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy || units.length === 0}>
          {busy ? "Guardando…" : `Trasladar${units.length ? ` (${units.length})` : ""}`}
        </Button>
      </div>
    </form>
  );
};

const TransfersSection = ({ canStock }) => {
  const toast = useToast();
  const { activeBranchId } = useActiveBranch();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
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
    () => claroApi.transfers({ ...(query && { search: query }), ...(activeBranchId && { idbranch: activeBranchId }), page, limit: PAGE_SIZE }),
    [query, page, activeBranchId],
    "No se pudieron cargar los traslados."
  );

  const saved = (record) => {
    toast.success(`Traslado ${record.number} registrado.`);
    setModal({ done: record });
    reload({ silent: true });
  };

  const columns = [
    {
      key: "number",
      header: "Traslado",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.number}</strong>
          <small>{formatDay(row.transferdate)}</small>
        </span>
      ),
    },
    { key: "from", header: "Sale de", render: (row) => row.from?.nameBranch },
    { key: "to", header: "Llega a", render: (row) => row.to?.nameBranch },
    { key: "units", header: "Unidades", align: "end", render: (row) => row.unitCount },
    { key: "user", header: "Registró", render: (row) => personName(row.user) },
  ];

  const renderBody = () => {
    const state = <SectionState loading={loading && !data} error={error} onRetry={reload} label="lista de traslados" />;
    if ((loading && !data) || error) return state;
    if (data.items.length === 0) {
      return query ? (
        <StateMessage icon="search" title="Sin resultados" text="No hay traslados con ese número." />
      ) : (
        <StateMessage icon="store" title="Aún no hay traslados Claro" text="Pasa equipos o SIM de una sucursal a otra escaneando su IMEI o ICCID.">
          {canStock && (
            <Button icon="plus" onClick={() => setModal("new")}>
              Nuevo traslado
            </Button>
          )}
        </StateMessage>
      );
    }
    return (
      <div className={loading ? "claro-loading" : undefined} aria-busy={loading}>
        <DataTable caption="Traslados Claro" columns={columns} rows={data.items} getRowKey={(row) => row.id} renderActions={(row) => (
          <RowActions>
            <PrintButtons compact kind="transfers" id={row.id} />
          </RowActions>
        )} />
        <Pagination page={data.page} pages={data.pages} total={data.total} label="traslados" disabled={loading} onChange={setPage} />
      </div>
    );
  };

  const done = modal?.done;
  return (
    <>
      <div className="claro-toolbar">
        <SearchInput label="Buscar" placeholder="Número (CT-…)" value={search} onChange={setSearch} />
        <span />
        {canStock && (
          <Button className="claro-toolbar__add" icon="plus" onClick={() => setModal("new")}>
            Nuevo traslado
          </Button>
        )}
      </div>
      {renderBody()}
      <Modal
        open={Boolean(modal)}
        title={done ? "Traslado registrado" : "Nuevo traslado Claro"}
        subtitle={done ? undefined : "Las unidades salen del origen y entran al destino en el mismo momento."}
        icon="store"
        size="wide"
        onClose={() => setModal(null)}
      >
        {modal === "new" && <TransferForm onSaved={saved} onClose={() => setModal(null)} />}
        {done && (
          <DoneView
            title="Traslado"
            number={done.number}
            kind="transfers"
            id={done.id}
            lines={[`${done.units.length} ${done.units.length === 1 ? "unidad" : "unidades"}`, `De ${done.from?.nameBranch} a ${done.to?.nameBranch}`]}
            onClose={() => setModal(null)}
            onAnother={() => setModal("new")}
            anotherLabel="Otro traslado"
          />
        )}
      </Modal>
    </>
  );
};

export default TransfersSection;
