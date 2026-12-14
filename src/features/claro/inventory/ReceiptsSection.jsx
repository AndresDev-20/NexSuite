import { useEffect, useRef, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import DataTable from "../../../components/tables/DataTable/DataTable";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import Pagination from "../../../components/tables/Pagination/Pagination";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency, toNumber } from "../../../utils/money";
import { todayInColombia } from "../../../utils/dates";
import { isValidImei } from "../../../utils/serial";
import useActiveBranch from "../../branches/useActiveBranch";
import { claroApi, KIND_LABELS, MODALITY_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { BranchSelect, DoneView, PrintButtons } from "./shared";
import { formatDay, personName, unitCodes, useMyBranches } from "./format";

const PAGE_SIZE = 25;
const MODALITY_OPTIONS = Object.entries(MODALITY_LABELS).map(([value, label]) => ({ value, label }));
const clean = (value) => value.replace(/[\s-]/g, "").toUpperCase();

/**
 * Nueva entrada (remisión del distribuidor): se elige el producto y se escanean sus IMEI / ICCID.
 * Un kit lleva los dos: primero el IMEI y luego el ICCID.
 */
const ReceiptForm = ({ canSeeCosts, onSaved, onClose }) => {
  const { options: branchOptions, defaultId } = useMyBranches();
  const [head, setHead] = useState({ idbranch: defaultId, receiptdate: todayInColombia(), modality: "consignacion", document: "", distributor: "", notes: "" });
  const [idproduct, setIdproduct] = useState("");
  const [draft, setDraft] = useState({ imei: "", imei2: "", iccid: "", cost: "" });
  const [units, setUnits] = useState([]);
  const [lineError, setLineError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const firstCode = useRef(null);
  const { data: products } = useLoad(() => claroApi.products({ active: true, limit: 200 }), [], "");

  const product = products?.items.find((item) => String(item.id) === idproduct);
  const needsImei = product && product.kind !== "sim";
  const needsIccid = product && product.kind !== "equipo";
  const setHeadField = (key) => (event) => setHead((current) => ({ ...current, [key]: event.target.value }));
  const setDraftField = (key) => (event) => setDraft((current) => ({ ...current, [key]: event.target.value }));

  const addUnit = () => {
    if (!product) return setLineError("Elige el producto.");
    const line = {
      idproduct: product.id,
      imei: needsImei ? clean(draft.imei) : "",
      imei2: needsImei ? clean(draft.imei2) : "",
      iccid: needsIccid ? clean(draft.iccid) : "",
      cost: draft.cost,
    };
    if (needsImei && !isValidImei(line.imei)) return setLineError("IMEI no válido: son 15 números y el último es de control. Revisa que esté bien escrito.");
    if (line.imei2 && !isValidImei(line.imei2)) return setLineError("IMEI 2 no válido: son 15 números y el último es de control.");
    if (line.imei2 && line.imei2 === line.imei) return setLineError("El IMEI 2 no puede ser igual al IMEI.");
    if (needsIccid && !/^\d{16,19}[0-9F]$/.test(line.iccid)) return setLineError("El ICCID debe tener de 17 a 20 caracteres.");
    const codes = [line.imei, line.imei2, line.iccid].filter(Boolean);
    const repeated = codes.find((code) => units.some((unit) => [unit.imei, unit.imei2, unit.iccid].includes(code)));
    if (repeated) return setLineError(`${repeated} ya está en la lista.`);
    setUnits((current) => [...current, { ...line, key: `${Date.now()}-${current.length}`, product }]);
    setDraft((current) => ({ imei: "", imei2: "", iccid: "", cost: current.cost }));
    setLineError("");
    firstCode.current?.focus();
    return undefined;
  };

  const enterAdds = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    // En un kit, Enter en el IMEI pasa al ICCID (el lector suele mandar Enter al final)
    if (needsIccid && needsImei && event.currentTarget.name === "imei") {
      event.currentTarget.form?.querySelector('input[name="iccid"]')?.focus();
      return;
    }
    addUnit();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (units.length === 0) return setError("Agrega al menos una unidad.");
    setBusy(true);
    setError("");
    try {
      const saved = await claroApi.createReceipt({
        idbranch: Number(head.idbranch),
        receiptdate: head.receiptdate,
        modality: head.modality,
        document: head.document,
        distributor: head.distributor,
        notes: head.notes,
        units: units.map((unit) => ({
          idproduct: unit.idproduct,
          ...(unit.imei && { imei: unit.imei }),
          ...(unit.imei2 && { imei2: unit.imei2 }),
          ...(unit.iccid && { iccid: unit.iccid }),
          ...(canSeeCosts && unit.cost !== "" && { cost: unit.cost }),
        })),
      });
      onSaved(saved);
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo registrar la entrada."));
      setBusy(false);
    }
    return undefined;
  };

  const productOptions = (products?.items ?? []).map((item) => ({ value: String(item.id), label: `${item.name} · ${KIND_LABELS[item.kind]}` }));

  return (
    <form className="claro-form" onSubmit={submit}>
      <div className="claro-form__grid claro-form__grid--two">
        <BranchSelect value={head.idbranch} onChange={(value) => setHead((current) => ({ ...current, idbranch: value }))} options={branchOptions} />
        <Field label="Fecha de la entrada" type="date" required value={head.receiptdate} max={todayInColombia()} onChange={setHeadField("receiptdate")} />
        <Select label="Modalidad" required options={MODALITY_OPTIONS} value={head.modality} onChange={setHeadField("modality")} hint="Consignación: se paga cuando se vende. Crédito: se le debe al distribuidor." />
        <Field label="Remisión del distribuidor" value={head.document} onChange={setHeadField("document")} placeholder="Número del documento que llegó" />
        <Field label="Distribuidor" value={head.distributor} onChange={setHeadField("distributor")} placeholder="Recarga Móvil S.A.S. (si se deja vacío)" />
        <Field label="Notas" value={head.notes} onChange={setHeadField("notes")} />
      </div>

      <fieldset className="claro-entry">
        <legend>Unidades</legend>
        <div className="claro-form__grid claro-form__grid--two">
          <Select className="claro-form__wide" label="Producto Claro" placeholder="Elige el producto" options={productOptions} value={idproduct} onChange={(event) => setIdproduct(event.target.value)} />
          {needsImei && <Field ref={firstCode} name="imei" label="IMEI" inputMode="numeric" autoComplete="off" value={draft.imei} onChange={setDraftField("imei")} onKeyDown={enterAdds} placeholder="15 números" />}
          {needsImei && <Field label="IMEI 2 (doble SIM)" inputMode="numeric" autoComplete="off" value={draft.imei2} onChange={setDraftField("imei2")} onKeyDown={enterAdds} />}
          {needsIccid && (
            <Field
              ref={needsImei ? undefined : firstCode}
              name="iccid"
              label="ICCID de la SIM"
              autoComplete="off"
              value={draft.iccid}
              onChange={setDraftField("iccid")}
              onKeyDown={enterAdds}
              placeholder="19 o 20 caracteres"
            />
          )}
          {product && canSeeCosts && (
            <Field label="Costo de esta unidad" prefix="$" inputMode="decimal" value={draft.cost} onChange={setDraftField("cost")} hint={`Si se deja vacío: ${formatCurrency(product.cost)} (el del producto).`} />
          )}
        </div>
        {lineError && (
          <p className="claro-form__error" role="alert">
            {lineError}
          </p>
        )}
        {product && (
          <div className="claro-form__actions claro-form__actions--start">
            <Button variant="outline" icon="plus" onClick={addUnit}>
              Agregar unidad
            </Button>
          </div>
        )}
        {units.length > 0 && (
          <ol className="claro-unit-list" aria-label="Unidades de la entrada">
            {units.map((unit) => (
              <li key={unit.key}>
                <span className="claro-cell">
                  <strong>{unit.product.name}</strong>
                  <small>
                    {unitCodes(unit)}
                    {canSeeCosts && ` · ${formatCurrency(unit.cost !== "" ? unit.cost : unit.product.cost)}`}
                  </small>
                </span>
                <RowAction icon="trash" tone="danger" label={`Quitar ${unit.imei || unit.iccid}`} onClick={() => setUnits((current) => current.filter((item) => item.key !== unit.key))} />
              </li>
            ))}
          </ol>
        )}
        <p className="claro-form__note">
          {units.length === 1 ? "1 unidad" : `${units.length} unidades`}
          {canSeeCosts && units.length > 0 && ` · total ${formatCurrency(units.reduce((sum, unit) => sum + toNumber(unit.cost !== "" ? unit.cost : unit.product.cost), 0))}`}
        </p>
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
          {busy ? "Guardando…" : `Registrar entrada${units.length ? ` (${units.length})` : ""}`}
        </Button>
      </div>
    </form>
  );
};

const ReceiptsSection = ({ canStock, canSeeCosts }) => {
  const toast = useToast();
  const { activeBranchId } = useActiveBranch();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null); // 'new' | { done }

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, loading, error, reload } = useLoad(
    () => claroApi.receipts({ ...(query && { search: query }), ...(activeBranchId && { idbranch: activeBranchId }), page, limit: PAGE_SIZE }),
    [query, page, activeBranchId],
    "No se pudieron cargar las entradas."
  );

  const saved = (receipt) => {
    toast.success(`Entrada ${receipt.number} registrada.`);
    setModal({ done: receipt });
    reload({ silent: true });
  };

  const columns = [
    {
      key: "number",
      header: "Entrada",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.number}</strong>
          <small>
            {formatDay(row.receiptdate)}
            {row.document && ` · remisión ${row.document}`}
          </small>
        </span>
      ),
    },
    { key: "branch", header: "Sucursal", render: (row) => row.branch?.nameBranch },
    { key: "distributor", header: "Distribuidor", render: (row) => row.distributor },
    { key: "modality", header: "Modalidad", render: (row) => MODALITY_LABELS[row.modality] },
    { key: "units", header: "Unidades", align: "end", render: (row) => row.unitCount },
    ...(canSeeCosts ? [{ key: "total", header: "Total", align: "end", render: (row) => formatCurrency(row.total) }] : []),
    { key: "user", header: "Recibió", render: (row) => personName(row.user) },
  ];

  const renderBody = () => {
    const state = <SectionState loading={loading && !data} error={error} onRetry={reload} label="lista de entradas" />;
    if ((loading && !data) || error) return state;
    if (data.items.length === 0) {
      return query ? (
        <StateMessage icon="search" title="Sin resultados" text="No hay entradas con ese número o remisión." />
      ) : (
        <StateMessage icon="inbox" title="Aún no hay entradas Claro" text="Cuando llegue mercancía del distribuidor, regístrala aquí con el IMEI o ICCID de cada unidad.">
          {canStock && (
            <Button icon="plus" onClick={() => setModal("new")}>
              Nueva entrada
            </Button>
          )}
        </StateMessage>
      );
    }
    return (
      <div className={loading ? "claro-loading" : undefined} aria-busy={loading}>
        <DataTable caption="Entradas Claro" columns={columns} rows={data.items} getRowKey={(row) => row.id} renderActions={(row) => (
          <RowActions>
            <PrintButtons compact kind="receipts" id={row.id} />
          </RowActions>
        )} />
        <Pagination page={data.page} pages={data.pages} total={data.total} label="entradas" disabled={loading} onChange={setPage} />
      </div>
    );
  };

  const done = modal?.done;
  return (
    <>
      <div className="claro-toolbar">
        <SearchInput label="Buscar" placeholder="Número (CE-…) o remisión" value={search} onChange={setSearch} />
        <span />
        {canStock && (
          <Button className="claro-toolbar__add" icon="plus" onClick={() => setModal("new")}>
            Nueva entrada
          </Button>
        )}
      </div>
      {renderBody()}
      <Modal
        open={Boolean(modal)}
        title={done ? "Entrada registrada" : "Nueva entrada Claro"}
        subtitle={done ? undefined : "Mercancía que llega del distribuidor. Va al inventario Claro, no al normal."}
        icon="inbox"
        size="wide"
        onClose={() => setModal(null)}
      >
        {modal === "new" && <ReceiptForm canSeeCosts={canSeeCosts} onSaved={saved} onClose={() => setModal(null)} />}
        {done && (
          <DoneView
            title="Entrada"
            number={done.number}
            kind="receipts"
            id={done.id}
            lines={[
              `${done.units.length} ${done.units.length === 1 ? "unidad" : "unidades"} en ${done.branch?.nameBranch ?? "la sucursal"}`,
              `${MODALITY_LABELS[done.modality]} · ${done.distributor}`,
              canSeeCosts && done.total !== undefined && `Total al costo: ${formatCurrency(done.total)}`,
            ]}
            onClose={() => setModal(null)}
            onAnother={() => setModal("new")}
            anotherLabel="Otra entrada"
          />
        )}
      </Modal>
    </>
  );
};

export default ReceiptsSection;
