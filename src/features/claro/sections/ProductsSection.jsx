import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Select from "../../../components/forms/Select/Select";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import DataTable from "../../../components/tables/DataTable/DataTable";
import Pagination from "../../../components/tables/Pagination/Pagination";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import { formatCurrency } from "../../../utils/money";
import { claroApi, KIND_LABELS, MODALITY_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "./SectionState";
import ClaroProductWizard from "../products/ClaroProductWizard";
import ClaroProductImport from "../products/ClaroProductImport";
import { DoneCheck, PrintButtons } from "../inventory/shared";

const PAGE_SIZE = 25;
const KIND_OPTIONS = Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }));

const ProductsSection = ({ canManage, canStock, canSeeCosts }) => {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, loading, error, reload } = useLoad(
    () => claroApi.products({ ...(query && { search: query }), ...(kind && { kind }), page, limit: PAGE_SIZE }),
    [query, kind, page],
    "No se pudieron cargar los productos Claro."
  );
  const { data: brands } = useLoad(() => claroApi.brands(), [], "");

  const [created, setCreated] = useState(null); // producto nuevo con sus entradas, para imprimir

  const save = async (body) => {
    const saved = editing.id ? await claroApi.updateProduct(editing.id, body) : await claroApi.createProduct(body);
    toast.success(editing.id ? "Producto Claro actualizado." : `Producto Claro ${saved.code} creado.`);
    setEditing(null);
    if (saved.receipts?.length) setCreated(saved);
    reload({ silent: true });
  };

  const columns = [
    {
      key: "name",
      header: "Producto",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.name}</strong>
          <small>
            {row.code} · {row.brand} · {row.reference}
          </small>
        </span>
      ),
    },
    { key: "kind", header: "Tipo", render: (row) => KIND_LABELS[row.kind] },
    { key: "price", header: "Precio", align: "end", render: (row) => formatCurrency(row.saleprice) },
    ...(canSeeCosts ? [{ key: "cost", header: "Costo", align: "end", render: (row) => formatCurrency(row.cost) }] : []),
    { key: "modality", header: "Modalidad", render: (row) => MODALITY_LABELS[row.modality] },
    { key: "available", header: "Disponibles", align: "end", render: (row) => row.available },
    {
      key: "status",
      header: "Estado",
      render: (row) => <span className={`claro-badge ${row.isactive ? "claro-badge--ok" : "claro-badge--off"}`}>{row.isactive ? "Activo" : "Inactivo"}</span>,
    },
  ];

  const renderBody = () => {
    const state = <SectionState loading={loading && !data} error={error} onRetry={reload} label="lista de productos" />;
    if ((loading && !data) || error) return state;
    if (data.items.length === 0) {
      return query || kind ? (
        <StateMessage icon="search" title="Sin resultados" text="No hay productos Claro con esos filtros." />
      ) : (
        <StateMessage icon="phone" title="Aún no hay productos Claro" text="Registra aquí los equipos, SIM y kits que te entrega el distribuidor. No se mezclan con el inventario normal.">
          {canManage && (
            <div className="claro-toolbar__buttons">
              <Button variant="outline" icon="upload" onClick={() => setImporting(true)}>
                Importar desde Excel
              </Button>
              <Button icon="plus" onClick={() => setEditing({})}>
                Nuevo producto Claro
              </Button>
            </div>
          )}
        </StateMessage>
      );
    }
    return (
      <div className={loading ? "claro-loading" : undefined} aria-busy={loading}>
        <DataTable
          caption="Productos Claro"
          columns={columns}
          rows={data.items}
          getRowKey={(row) => row.id}
          renderActions={
            canManage
              ? (row) => (
                  <RowActions>
                    <RowAction icon="edit" label={`Editar ${row.name}`} onClick={() => setEditing(row)} />
                  </RowActions>
                )
              : undefined
          }
        />
        <Pagination page={data.page} pages={data.pages} total={data.total} label="productos" disabled={loading} onChange={setPage} />
      </div>
    );
  };

  return (
    <>
      <div className="claro-toolbar">
        <SearchInput label="Buscar" placeholder="Nombre, referencia, marca o código (CLA-…)" value={search} onChange={setSearch} />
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
        {canManage && (
          <div className="claro-toolbar__buttons">
            <Button variant="outline" icon="upload" onClick={() => setImporting(true)}>
              Importar productos
            </Button>
            <Button className="claro-toolbar__add" icon="plus" onClick={() => setEditing({})}>
              Nuevo producto
            </Button>
          </div>
        )}
      </div>

      {renderBody()}

      <Modal
        open={importing}
        title="Importar productos Claro"
        subtitle="Desde la plantilla de Excel del sistema"
        icon="upload"
        size="wide"
        onClose={() => setImporting(false)}
      >
        {importing && (
          <ClaroProductImport
            onClose={() => setImporting(false)}
            onDone={(result) => {
              toast.success(result.message ?? "Productos importados.");
              reload({ silent: true });
            }}
          />
        )}
      </Modal>

      <ClaroProductWizard
        open={Boolean(editing)}
        product={editing?.id ? editing : null}
        canSeeCosts={canSeeCosts}
        canStock={canStock}
        brands={brands ?? []}
        onClose={() => setEditing(null)}
        onSubmit={save}
      />

      <Modal open={Boolean(created)} title="Producto creado con sus unidades" icon="phone" onClose={() => setCreated(null)}>
        {created && (
          <div className="claro-done">
            <DoneCheck />
            <p className="claro-done__title">
              <strong>{created.name}</strong> ({created.code})
            </p>
            <p className="claro-form__note">Se registró una entrada por sucursal. Imprime cada comprobante para firmarlo:</p>
            <ul className="claro-done__receipts">
              {created.receipts.map((receipt) => (
                <li key={receipt.id}>
                  <span className="claro-cell">
                    <strong>Entrada {receipt.number}</strong>
                    <small>{receipt.units === 1 ? "1 unidad" : `${receipt.units} unidades`}</small>
                  </span>
                  <PrintButtons kind="receipts" id={receipt.id} />
                </li>
              ))}
            </ul>
            <div className="claro-form__actions">
              <Button onClick={() => setCreated(null)}>Listo</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};

export default ProductsSection;
