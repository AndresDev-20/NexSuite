import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import DataTable from "../../../components/tables/DataTable/DataTable";
import Pagination from "../../../components/tables/Pagination/Pagination";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import useActiveBranch from "../../branches/useActiveBranch";
import usePermissions from "../../auth/usePermissions";
import { claroApi, CONCEPT_LABELS, LEGALIZATION_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "./SectionState";
import { formatDateTime, personName } from "../inventory/format";
import { DoneView } from "../inventory/shared";
import { CashSource } from "../closing/closingShared";

const PAGE_SIZE = 25;
const TONES = { pendiente: "warn", legalizada: "ok", rechazada: "loss" };
const ACCELERATOR = { provisional: "provisional", cumple: "cumple meta", no_cumple: "no cumple meta" };

const codesOf = (row) =>
  [row.unit?.imei && `IMEI ${row.unit.imei}`, (row.unit?.iccid || row.iccid) && `ICCID ${row.unit?.iccid ?? row.iccid}`, row.phonenumber && `Línea ${row.phonenumber}`]
    .filter(Boolean)
    .join(" · ");
const nameOf = (row) => (row.concept === "linea" ? row.linelabel : row.concept === "recarga" ? "Recarga" : `${CONCEPT_LABELS[row.concept]} ${row.product?.name ?? ""}`.trim());

/** Completar el número, el plan y el ICCID, y legalizar ante Claro. */
const LegalizeForm = ({ row, onSaved, onClose }) => {
  const [form, setForm] = useState({
    legalization: row.legalization,
    legalizationnumber: row.legalizationnumber ?? "",
    phonenumber: row.phonenumber ?? "",
    planname: row.planname ?? "",
    iccid: row.iccid ?? "",
    notes: row.notes ?? "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (changes) => setForm((current) => ({ ...current, ...changes }));

  const submit = async (event) => {
    event.preventDefault();
    if (form.legalization === "legalizada" && !form.legalizationnumber.trim()) return setError("Para marcarla legalizada escribe el número de legalización u orden de Claro.");
    setBusy(true);
    setError("");
    try {
      onSaved(
        await claroApi.updateSale(row.id, {
          legalization: form.legalization,
          legalizationnumber: form.legalizationnumber.trim() || null,
          phonenumber: form.phonenumber || null,
          planname: form.planname.trim() || null,
          iccid: form.iccid || null,
          notes: form.notes.trim() || null,
        })
      );
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar."));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <p className="claro-cell">
        <strong>{nameOf(row)}</strong>
        <small>
          Venta {row.sale?.number} · {row.sale?.customer?.name ?? "Sin cliente"} · {codesOf(row) || "sin número todavía"}
        </small>
      </p>
      <div className="claro-form__grid claro-form__grid--two">
        <Select
          label="Legalización"
          options={Object.entries(LEGALIZATION_LABELS).map(([value, label]) => ({ value, label }))}
          value={form.legalization}
          onChange={(event) => change({ legalization: event.target.value })}
        />
        <Field
          label="Número de legalización u orden"
          maxLength={60}
          required={form.legalization === "legalizada"}
          value={form.legalizationnumber}
          onChange={(event) => change({ legalizationnumber: event.target.value })}
        />
        {row.concept !== "recarga" && (
          <>
            <Field label="Número de la línea" inputMode="numeric" maxLength={15} value={form.phonenumber} onChange={(event) => change({ phonenumber: event.target.value.replace(/\D/g, "") })} />
            <Field label="Plan" maxLength={120} value={form.planname} onChange={(event) => change({ planname: event.target.value })} />
            {!row.unit?.iccid && <Field label="ICCID de la SIM" inputMode="numeric" maxLength={22} value={form.iccid} onChange={(event) => change({ iccid: event.target.value.replace(/\D/g, "") })} />}
          </>
        )}
        <Field label="Notas" maxLength={255} value={form.notes} onChange={(event) => change({ notes: event.target.value })} />
      </div>
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : "Guardar"}
        </Button>
      </FormActions>
    </form>
  );
};

/** El cliente devuelve un equipo, una SIM o un kit (C4): la unidad vuelve y el dinero sale de una caja de la sucursal. */
const ReturnForm = ({ row, onDone, onClose }) => {
  const [reason, setReason] = useState("");
  const [refund, setRefund] = useState(String(Math.round(Number(row.price))));
  const [cash, setCash] = useState({ source: "caja", idsession: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const amount = Number(refund || 0);

  const submit = async (event) => {
    event.preventDefault();
    if (reason.trim().length < 5) return setError("Escribe el motivo de la devolución (mínimo 5 letras).");
    if (amount > Number(row.price)) return setError(`Se cobró ${formatCurrency(row.price)}: no se puede devolver más.`);
    if (amount > 0 && !cash.idsession) return setError("Elige la caja de donde sale el dinero.");
    setBusy(true);
    setError("");
    try {
      onDone(await claroApi.returnSale(row.id, { reason: reason.trim(), refund: amount, ...(amount > 0 && { idsession: Number(cash.idsession) }) }));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo registrar la devolución."));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <p className="claro-cell">
        <strong>{nameOf(row)}</strong>
        <small>
          Venta {row.sale?.number} · {row.sale?.customer?.name ?? "Sin cliente"} · {codesOf(row)} · cobrado {formatCurrency(row.price)}
        </small>
      </p>
      <Field label="Motivo" required maxLength={500} placeholder="Ej.: el cliente se arrepintió; llegó con la pantalla rota" value={reason} onChange={(event) => setReason(event.target.value)} />
      <Field
        label="Se le devuelve al cliente"
        prefix="$"
        inputMode="numeric"
        maxLength={12}
        hint="0 si no se le devuelve dinero (por ejemplo, un cambio)."
        value={refund}
        onChange={(event) => setRefund(event.target.value.replace(/\D/g, ""))}
      />
      {amount > 0 && <CashSource value={cash} onChange={setCash} idbranch={row.idbranch} allowOutside={false} />}
      <p className="claro-form__note">La unidad vuelve al inventario Claro de {row.branch?.nameBranch ?? "la sucursal"}. Si llegó dañada, luego se da de baja o se devuelve al distribuidor.</p>
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Registrando…" : amount > 0 ? `Devolver ${formatCurrency(amount)}` : "Registrar la devolución"}
        </Button>
      </FormActions>
    </form>
  );
};

/**
 * Claro → Ventas (C3): cada equipo, SIM, línea o recarga vendido en el punto de venta, con su legalización.
 * Lo que se espera ganar sale solo con «Ver informes y ganancia Claro».
 */
const SalesSection = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const { activeBranchId } = useActiveBranch();
  const canSell = can("claro.sell");
  const seesEarnings = can("claro.reports");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [legalization, setLegalization] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [returning, setReturning] = useState(null);
  const [returned, setReturned] = useState(null);
  const canReturn = can("sales.return");

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, loading, error, reload } = useLoad(
    () => claroApi.sales({ ...(query && { search: query }), ...(legalization && { legalization }), ...(activeBranchId && { idbranch: activeBranchId }), page, limit: PAGE_SIZE }),
    [query, legalization, page, activeBranchId],
    "No se pudieron cargar las ventas Claro."
  );

  const columns = [
    {
      key: "name",
      header: "Qué se vendió",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{nameOf(row)}</strong>
          <small>{codesOf(row) || "Sin número todavía"}</small>
        </span>
      ),
    },
    {
      key: "sale",
      header: "Venta",
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.sale?.number}</strong>
          <small>{formatDateTime(row.createdat)}</small>
        </span>
      ),
    },
    { key: "customer", header: "Cliente", render: (row) => row.sale?.customer?.name ?? "—" },
    { key: "seller", header: "Vendedor", render: (row) => personName(row.seller) },
    { key: "price", header: "Cobrado", align: "end", render: (row) => formatCurrency(row.price) },
    ...(seesEarnings
      ? [
          {
            key: "expected",
            header: "Claro pagaría",
            align: "end",
            render: (row) => (
              <span className="claro-cell">
                <strong className={row.status !== "vendida" ? "claro-struck" : undefined}>{formatCurrency(row.expectedincome)}</strong>
                {row.status !== "vendida" ? (
                  <small>No cuenta</small>
                ) : (
                  <>
                    {Number(row.accelerator) > 0 && <small>Acelerador {ACCELERATOR[row.acceleratorstatus]}</small>}
                    {row.extrastatus === "provisional" && Number(row.brandextra) > 0 && <small>Extra de marca pendiente {formatCurrency(row.brandextra)}</small>}
                    {row.settledat && row.realincome !== undefined && (
                      <small className={Number(row.realincome) < Number(row.expectedincome) ? "claro-negative" : undefined}>Pagó el distribuidor {formatCurrency(row.realincome)}</small>
                    )}
                  </>
                )}
              </span>
            ),
          },
        ]
      : []),
    {
      key: "legalization",
      header: "Legalización",
      render: (row) =>
        row.status === "anulada" ? (
          <span className="claro-badge claro-badge--off">Venta anulada</span>
        ) : row.status === "devuelta" ? (
          <span className="claro-badge claro-badge--off">Devuelta por el cliente</span>
        ) : row.concept === "recarga" ? (
          <span className="claro-badge">No aplica</span>
        ) : (
          <span className="claro-cell">
            <span className={`claro-badge claro-badge--${TONES[row.legalization]}`}>{LEGALIZATION_LABELS[row.legalization]}</span>
            {row.legalizationnumber && <small>{row.legalizationnumber}</small>}
          </span>
        ),
    },
  ];

  const renderBody = () => {
    const state = <SectionState loading={loading && !data} error={error} onRetry={reload} label="lista de ventas Claro" />;
    if ((loading && !data) || error) return state;
    if (data.items.length === 0) {
      return query || legalization ? (
        <StateMessage icon="search" title="Sin resultados" text="No hay ventas Claro con ese filtro." />
      ) : (
        <StateMessage icon="cart" title="Aún no hay ventas Claro" text="Se venden en Ventas → Vender con el botón «Claro» o escaneando el IMEI o el ICCID." />
      );
    }
    return (
      <div className={loading ? "claro-loading" : undefined} aria-busy={loading}>
        <DataTable
          caption="Ventas Claro"
          columns={columns}
          rows={data.items}
          getRowKey={(row) => row.id}
          renderActions={(row) =>
            canSell && row.status === "vendida" ? (
              <RowActions>
                <RowAction
                  icon="edit"
                  tone="primary"
                  text={row.legalization === "pendiente" && row.concept !== "recarga" ? "Legalizar" : "Editar"}
                  label={row.legalization === "pendiente" && row.concept !== "recarga" ? `Legalizar ${row.sale?.number ?? ""}` : `Editar ${row.sale?.number ?? ""}`}
                  onClick={() => setEditing(row)}
                />
                {canReturn && row.unit && <RowAction icon="undo" text="Devolver" label={`Devolución de ${row.sale?.number ?? "esta venta"}`} onClick={() => setReturning(row)} />}
              </RowActions>
            ) : null
          }
        />
        <Pagination page={data.page} pages={data.pages} total={data.total} label="ventas" disabled={loading} onChange={setPage} />
      </div>
    );
  };

  return (
    <>
      <div className="claro-toolbar">
        <SearchInput label="Buscar" placeholder="IMEI, ICCID, línea, venta o cliente" value={search} onChange={setSearch} />
        <Select
          label="Legalización"
          placeholder="Todas"
          options={Object.entries(LEGALIZATION_LABELS).map(([value, label]) => ({ value, label }))}
          value={legalization}
          onChange={(event) => {
            setLegalization(event.target.value);
            setPage(1);
          }}
        />
      </div>
      {renderBody()}
      <Modal open={Boolean(editing)} title="Datos y legalización" subtitle="Lo que falte de la venta Claro y su legalización ante Claro." icon="edit" size="wide" onClose={() => setEditing(null)}>
        {editing && (
          <LegalizeForm
            row={editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              toast.success("Venta Claro actualizada.");
              setEditing(null);
              reload({ silent: true });
            }}
          />
        )}
      </Modal>
      <Modal open={Boolean(returning)} title="Devolución del cliente" subtitle="El cliente devuelve un producto Claro." icon="arrowLeft" size="wide" onClose={() => setReturning(null)}>
        {returning && (
          <ReturnForm
            row={returning}
            onClose={() => setReturning(null)}
            onDone={(record) => {
              setReturning(null);
              setReturned(record);
              toast.success(`Devolución ${record.number} registrada.`);
              if (record.commissionPaid) toast.error("Ojo: la comisión del asesor por esta venta ya se había pagado.");
              reload({ silent: true });
            }}
          />
        )}
      </Modal>
      <Modal open={Boolean(returned)} title="Devolución registrada" icon="check" onClose={() => setReturned(null)}>
        {returned && (
          <DoneView
            title="Devolución del cliente"
            number={returned.number}
            lines={[`Venta ${returned.sale?.number ?? ""}`, `Se le devolvió ${formatCurrency(returned.refund)}.`, "La unidad volvió al inventario Claro."]}
            kind="returns"
            id={returned.id}
            onClose={() => setReturned(null)}
          />
        )}
      </Modal>
    </>
  );
};

export default SalesSection;
