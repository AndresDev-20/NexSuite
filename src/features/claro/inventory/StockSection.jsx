import { useEffect, useState } from "react";
import Select from "../../../components/forms/Select/Select";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import DataTable from "../../../components/tables/DataTable/DataTable";
import Pagination from "../../../components/tables/Pagination/Pagination";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import { formatCurrency } from "../../../utils/money";
import useActiveBranch from "../../branches/useActiveBranch";
import { claroApi, KIND_LABELS, MODALITY_LABELS, MOVEMENT_LABELS, UNIT_STATUS_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { formatDateTime, formatDay, unitCodes } from "./format";

const PAGE_SIZE = 25;
const STATUS_OPTIONS = Object.entries(UNIT_STATUS_LABELS).map(([value, label]) => ({ value, label }));
const STATUS_TONE = { disponible: "ok", vendido: "info", en_camino: "warn", devuelto_distribuidor: "off", baja: "loss" };

const StatusBadge = ({ status }) => <span className={`claro-badge claro-badge--${STATUS_TONE[status] ?? "off"}`}>{UNIT_STATUS_LABELS[status] ?? status}</span>;

/** Historia (kardex) de una unidad: cada entrada, traslado, venta, devolución o baja. */
const UnitHistory = ({ code, canSeeCosts }) => {
  const { data, loading, error, reload } = useLoad(() => claroApi.unitHistory(code), [code], "No se pudo cargar la historia.");
  if (loading || error) return <SectionState loading={loading} error={error} onRetry={reload} label="historia de la unidad" />;
  return (
    <div className="claro-form">
      <dl className="claro-facts">
        <div>
          <dt>Producto</dt>
          <dd>
            {data.product?.name} <small>({data.product?.code})</small>
          </dd>
        </div>
        <div>
          <dt>Identificación</dt>
          <dd>{unitCodes(data)}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <StatusBadge status={data.status} />
          </dd>
        </div>
        <div>
          <dt>Dónde está</dt>
          <dd>{data.branch?.nameBranch}</dd>
        </div>
        <div>
          <dt>Modalidad</dt>
          <dd>{MODALITY_LABELS[data.modality]}</dd>
        </div>
        {canSeeCosts && data.cost !== undefined && (
          <div>
            <dt>Costo</dt>
            <dd>{formatCurrency(data.cost)}</dd>
          </div>
        )}
      </dl>
      <ol className="claro-timeline" aria-label="Movimientos">
        {data.movements.map((row) => (
          <li key={row.id}>
            <strong>
              {MOVEMENT_LABELS[row.type] ?? row.type}
              {row.number && ` · ${row.number}`}
            </strong>
            <small>
              {formatDateTime(row.createdat)}
              {row.branch && ` · ${row.branch.nameBranch}`}
              {row.branchTo && ` → ${row.branchTo.nameBranch}`}
              {row.userName && ` · ${row.userName}`}
            </small>
            {row.note && <small>{row.note}</small>}
          </li>
        ))}
      </ol>
    </div>
  );
};

const StockSection = ({ canSeeCosts }) => {
  const { activeBranchId } = useActiveBranch();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("disponible");
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const branchParam = activeBranchId ? { idbranch: activeBranchId } : {};
  const stock = useLoad(() => claroApi.stock(branchParam), [activeBranchId], "No se pudo cargar el resumen.");
  const units = useLoad(
    () => claroApi.units({ ...branchParam, ...(query && { search: query }), ...(status && { status }), page, limit: PAGE_SIZE }),
    [activeBranchId, query, status, page],
    "No se pudieron cargar las unidades."
  );

  const summary = stock.data;
  const stockColumns = [
    {
      key: "product",
      header: "Producto",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.product?.name}</strong>
          <small>
            {row.product?.code} · {KIND_LABELS[row.product?.kind]}
          </small>
        </span>
      ),
    },
    { key: "branch", header: "Sucursal", render: (row) => row.branch?.nameBranch },
    { key: "modality", header: "Modalidad", render: (row) => MODALITY_LABELS[row.modality] },
    { key: "units", header: "Disponibles", align: "end", render: (row) => row.units },
    ...(canSeeCosts ? [{ key: "cost", header: "Valor al costo", align: "end", render: (row) => formatCurrency(row.cost) }] : []),
  ];
  const unitColumns = [
    {
      key: "code",
      header: "Unidad",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.product?.name}</strong>
          <small>{unitCodes(row)}</small>
        </span>
      ),
    },
    { key: "branch", header: "Sucursal", render: (row) => row.branch?.nameBranch },
    { key: "status", header: "Estado", render: (row) => <StatusBadge status={row.status} /> },
    { key: "received", header: "Llegó", render: (row) => formatDay(row.receivedat) },
    ...(canSeeCosts ? [{ key: "cost", header: "Costo", align: "end", render: (row) => formatCurrency(row.cost) }] : []),
  ];

  const renderSummary = () => {
    if ((stock.loading && !summary) || stock.error) return <SectionState loading={stock.loading} error={stock.error} onRetry={stock.reload} label="existencia Claro" />;
    if (summary.items.length === 0) {
      return <StateMessage icon="box" title="No hay unidades Claro disponibles" text="Registra una entrada con la mercancía que llega del distribuidor." />;
    }
    return <DataTable caption="Existencia Claro por producto" columns={stockColumns} rows={summary.items} getRowKey={(row) => `${row.idproduct}-${row.idbranch}-${row.modality}`} />;
  };

  const renderUnits = () => {
    const data = units.data;
    if ((units.loading && !data) || units.error) return <SectionState loading={units.loading && !data} error={units.error} onRetry={units.reload} label="lista de unidades" />;
    if (data.items.length === 0) return <StateMessage icon="search" title="Sin resultados" text="No hay unidades con esos filtros." />;
    return (
      <div className={units.loading ? "claro-loading" : undefined} aria-busy={units.loading}>
        <DataTable
          caption="Unidades Claro"
          columns={unitColumns}
          rows={data.items}
          getRowKey={(row) => row.id}
          renderActions={(row) => (
            <RowActions>
              <RowAction icon="eye" label={`Ver la historia de ${row.imei ?? row.iccid}`} onClick={() => setHistory(String(row.id))} />
            </RowActions>
          )}
        />
        <Pagination page={data.page} pages={data.pages} total={data.total} label="unidades" disabled={units.loading} onChange={setPage} />
      </div>
    );
  };

  return (
    <div className="claro-stack">
      {summary && (
        <dl className="claro-kpis">
          <div>
            <dt>Unidades disponibles</dt>
            <dd>{summary.totals.units}</dd>
          </div>
          {canSeeCosts && summary.totals.cost !== undefined && (
            <>
              <div>
                <dt>Valor al costo</dt>
                <dd>{formatCurrency(summary.totals.cost)}</dd>
              </div>
              <div>
                <dt>En consignación (del distribuidor)</dt>
                <dd>{formatCurrency(summary.totals.consignment)}</dd>
              </div>
            </>
          )}
        </dl>
      )}
      {renderSummary()}

      <h2 className="claro-subtitle">Buscar una unidad</h2>
      <div className="claro-toolbar claro-toolbar--end">
        <SearchInput label="IMEI o ICCID" placeholder="Escanea o escribe parte del número" value={search} onChange={setSearch} />
        <Select
          label="Estado"
          placeholder="Todos"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        />
      </div>
      {renderUnits()}

      <Modal open={Boolean(history)} title="Historia de la unidad" subtitle="Cada movimiento con su documento." icon="eye" size="wide" onClose={() => setHistory(null)}>
        {history && <UnitHistory code={history} canSeeCosts={canSeeCosts} />}
      </Modal>
    </div>
  );
};

export default StockSection;
