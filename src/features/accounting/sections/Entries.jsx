import { useMemo, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import DataTable from "../../../components/tables/DataTable/DataTable";
import Pagination from "../../../components/tables/Pagination/Pagination";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { createEntry, getAccounts, getCostCenters, getEntries, getEntry, getThirdParties, getVoucherTypes, reverseEntry } from "../accountingApi";
import { centsToText, firstOfMonth, formatAmount, formatDay, toCents, todayInColombia } from "../accountingFormat";
import useLoad from "../useLoad";

const PAGE_SIZE = 25;
const SOURCE_LABELS = { manual: "Manual", reversal: "Reverso" };

/** Detalle de un comprobante, con el botón de reversar (con motivo). */
const EntryDetail = ({ id, canReverse, onClose, onChanged }) => {
  const toast = useToast();
  const { data, status, error, reload } = useLoad(() => getEntry(id), [id]);
  const [reason, setReason] = useState("");
  const [reversing, setReversing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const reverse = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const { message } = await reverseEntry(id, { reason: reason.trim() });
      toast.success(message ?? "Reverso registrado.");
      setReversing(false);
      onChanged();
      reload();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, "No se pudo reversar."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open size="wide" title={data ? `Comprobante ${data.label}` : "Comprobante"} subtitle={data ? `${data.voucher.name} · ${formatDay(data.date)}` : undefined} icon="ticket" busy={busy} onClose={onClose}>
      {status === "loading" && <StateMessage icon="ticket" title="Cargando…" />}
      {status === "error" && <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />}
      {data && (
        <div className="acc-stack">
          <dl className="sheet__facts acc-facts">
            <div>
              <dt>Descripción</dt>
              <dd>{data.description}</dd>
            </div>
            <div>
              <dt>Origen</dt>
              <dd>{SOURCE_LABELS[data.source.type] ?? `${data.source.type} ${data.source.id ?? ""} · ${data.source.event}`}</dd>
            </div>
            <div>
              <dt>Registró</dt>
              <dd>{data.user ?? "—"}</dd>
            </div>
            {data.reverses && (
              <div>
                <dt>Reversa a</dt>
                <dd>{data.reverses.label}</dd>
              </div>
            )}
            {data.reversedby && (
              <div>
                <dt>Reversado por</dt>
                <dd>{data.reversedby.label}</dd>
              </div>
            )}
          </dl>
          <div className="acc-table-wrap">
            <table className="acc-table">
              <thead>
                <tr>
                  <th>Cuenta</th>
                  <th>Tercero</th>
                  <th>Centro</th>
                  <th>Detalle</th>
                  <th className="acc-num">Débito</th>
                  <th className="acc-num">Crédito</th>
                </tr>
              </thead>
              <tbody>
                {data.lines.map((line) => (
                  <tr key={line.line}>
                    <td>
                      <span className="acc-mono">{line.account.code}</span> {line.account.name}
                    </td>
                    <td>{line.thirdparty ? `${line.thirdparty.name} (${line.thirdparty.document})` : ""}</td>
                    <td>{line.costcenter?.code ?? ""}</td>
                    <td>{line.detail ?? ""}</td>
                    <td className="acc-num">{formatAmount(line.debit, { blankZero: true })}</td>
                    <td className="acc-num">{formatAmount(line.credit, { blankZero: true })}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>Total</td>
                  <td className="acc-num">{formatAmount(data.total)}</td>
                  <td className="acc-num">{formatAmount(data.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {canReverse && !data.reversedby && !data.reverses && !reversing && (
            <Button variant="outline" icon="refresh" onClick={() => setReversing(true)}>
              Reversar
            </Button>
          )}
          {reversing && (
            <form className="acc-card" onSubmit={reverse}>
              <p className="acc-card__text">El reverso registra las mismas líneas al revés, con la fecha de hoy. El comprobante original no se borra.</p>
              <Field label="Motivo" required minLength={5} maxLength={255} value={reason} error={formError} onChange={(event) => setReason(event.target.value)} data-autofocus />
              <FormActions>
                <Button variant="outline" disabled={busy} onClick={() => setReversing(false)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="danger" icon="refresh" disabled={busy || reason.trim().length < 5}>
                  Registrar reverso
                </Button>
              </FormActions>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
};

const newLine = () => ({ id: crypto.randomUUID(), idaccount: "", idthirdparty: "", idcostcenter: "", detail: "", debit: "", credit: "" });

/** Comprobante manual (CM): líneas con débito o crédito; se guarda solo si cuadra. */
const ManualEntryModal = ({ onClose, onSaved }) => {
  const toast = useToast();
  const { data, status, error } = useLoad(async () => {
    const [accounts, centers, thirds] = await Promise.all([getAccounts({ postable: true, active: true }), getCostCenters(), getThirdParties({ pageSize: 200 })]);
    return { accounts, centers: centers.filter((center) => center.isactive), thirds: thirds.items.filter((third) => third.isactive) };
  }, []);
  const [idempotencykey] = useState(() => crypto.randomUUID());
  const [date, setDate] = useState(todayInColombia());
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState(() => [newLine(), newLine()]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const accountsById = useMemo(() => new Map((data?.accounts ?? []).map((account) => [String(account.id), account])), [data]);
  const totals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    let invalid = false;
    lines.forEach((line) => {
      const d = toCents(line.debit);
      const c = toCents(line.credit);
      if (d === null || c === null) invalid = true;
      debit += d ?? 0;
      credit += c ?? 0;
    });
    return { debit, credit, invalid };
  }, [lines]);
  const balanced = !totals.invalid && totals.debit > 0 && totals.debit === totals.credit;

  const change = (id, field, value) => setLines((current) => current.map((line) => (line.id === id ? { ...line, [field]: value, ...(field === "debit" && value ? { credit: "" } : {}), ...(field === "credit" && value ? { debit: "" } : {}) } : line)));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const body = {
        idempotencykey,
        date,
        description: description.trim(),
        lines: lines
          .filter((line) => line.idaccount)
          .map((line) => ({
            idaccount: Number(line.idaccount),
            ...(line.idthirdparty && { idthirdparty: Number(line.idthirdparty) }),
            ...(line.idcostcenter && { idcostcenter: Number(line.idcostcenter) }),
            ...(line.detail.trim() && { detail: line.detail.trim() }),
            ...(toCents(line.debit) ? { debit: centsToText(toCents(line.debit)) } : {}),
            ...(toCents(line.credit) ? { credit: centsToText(toCents(line.credit)) } : {}),
          })),
      };
      const { message } = await createEntry(body);
      toast.success(message ?? "Comprobante registrado.");
      onSaved();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, "No se pudo registrar el comprobante."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open size="xl" title="Comprobante manual" subtitle="Solo auxiliares. Débitos y créditos deben ser iguales." icon="ticket" busy={busy} onClose={onClose}>
      {status === "loading" && <StateMessage icon="ticket" title="Cargando cuentas…" />}
      {status === "error" && <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />}
      {data && (
        <form className="acc-form" onSubmit={submit}>
          <div className="acc-form__grid">
            <Field label="Fecha" type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
            <Field label="Descripción" required minLength={3} maxLength={255} value={description} onChange={(event) => setDescription(event.target.value)} data-autofocus />
          </div>
          <div className="acc-lines">
            {lines.map((line, index) => {
              const account = accountsById.get(String(line.idaccount));
              return (
                <div key={line.id} className="acc-lines__row">
                  <span className="acc-lines__number">{index + 1}</span>
                  <Select
                    label="Cuenta"
                    value={line.idaccount}
                    placeholder="Elige el auxiliar"
                    options={data.accounts.map((item) => ({ value: String(item.id), label: `${item.code} ${item.name}` }))}
                    onChange={(event) => change(line.id, "idaccount", event.target.value)}
                  />
                  <Select
                    label={account?.requiresthirdparty ? "Tercero *" : "Tercero"}
                    value={line.idthirdparty}
                    placeholder="Sin tercero"
                    options={data.thirds.map((item) => ({ value: String(item.id), label: `${item.name} · ${item.typeidentification} ${item.document}` }))}
                    onChange={(event) => change(line.id, "idthirdparty", event.target.value)}
                  />
                  <Select
                    label={account?.requirescostcenter ? "Centro *" : "Centro"}
                    value={line.idcostcenter}
                    placeholder="Sin centro"
                    options={data.centers.map((item) => ({ value: String(item.id), label: `${item.code} · ${item.name}` }))}
                    onChange={(event) => change(line.id, "idcostcenter", event.target.value)}
                  />
                  <Field label="Detalle" maxLength={255} value={line.detail} onChange={(event) => change(line.id, "detail", event.target.value)} />
                  <Field label="Débito" inputMode="decimal" value={line.debit} error={toCents(line.debit) === null ? "Máx. 2 decimales" : undefined} onChange={(event) => change(line.id, "debit", event.target.value)} />
                  <Field label="Crédito" inputMode="decimal" value={line.credit} error={toCents(line.credit) === null ? "Máx. 2 decimales" : undefined} onChange={(event) => change(line.id, "credit", event.target.value)} />
                  <Button variant="outline" className="acc-lines__remove" icon="trash" aria-label={`Quitar la línea ${index + 1}`} disabled={lines.length <= 2} onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))} />
                </div>
              );
            })}
          </div>
          <div className="acc-lines__footer">
            <Button variant="outline" icon="plus" onClick={() => setLines((current) => [...current, newLine()])}>
              Agregar línea
            </Button>
            <span className={`acc-balance ${balanced ? "acc-balance--ok" : "acc-balance--off"}`}>
              Débitos {formatAmount(totals.debit / 100)} · Créditos {formatAmount(totals.credit / 100)}
              {!balanced && totals.debit !== totals.credit && ` · Diferencia ${formatAmount((totals.debit - totals.credit) / 100)}`}
            </span>
          </div>
          {formError && (
            <p className="acc-error" role="alert">
              {formError}
            </p>
          )}
          <FormActions>
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button type="submit" icon="check" disabled={busy || !balanced || description.trim().length < 3}>
              Registrar comprobante
            </Button>
          </FormActions>
        </form>
      )}
    </Modal>
  );
};

/** Comprobantes (Fase 66): lista con filtros, detalle, reverso y comprobante manual. */
const Entries = ({ can }) => {
  const today = todayInColombia();
  const [filters, setFilters] = useState({ from: firstOfMonth(today), to: today, type: "", search: "" });
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState(null);
  const [creating, setCreating] = useState(false);
  const types = useLoad(() => getVoucherTypes(), []);
  const { data, status, error, reload } = useLoad(
    () => getEntries({ from: filters.from || undefined, to: filters.to || undefined, type: filters.type || undefined, search: filters.search.trim() || undefined, page, pageSize: PAGE_SIZE }),
    [filters, page]
  );
  const setFilter = (field) => (value) => {
    setFilters((current) => ({ ...current, [field]: value }));
    setPage(1);
  };

  const columns = [
    {
      key: "label",
      header: "Comprobante",
      primary: true,
      render: (entry) => (
        <span className="acc-entry">
          <strong className="acc-mono">{entry.label}</strong>
          {entry.reversedby && <span className="acc-badge acc-badge--off">Reversado</span>}
          {entry.idreversed && <span className="acc-badge">Reverso</span>}
        </span>
      ),
    },
    { key: "date", header: "Fecha", render: (entry) => formatDay(entry.date) },
    { key: "description", header: "Descripción", render: (entry) => entry.description },
    { key: "source", header: "Origen", render: (entry) => SOURCE_LABELS[entry.source.type] ?? entry.source.type },
    { key: "total", header: "Valor", align: "end", render: (entry) => <span className="acc-num">{formatAmount(entry.total)}</span> },
  ];

  return (
    <div className="acc-stack">
      <div className="acc-toolbar">
        <Field label="Desde" type="date" value={filters.from} onChange={(event) => setFilter("from")(event.target.value)} />
        <Field label="Hasta" type="date" value={filters.to} onChange={(event) => setFilter("to")(event.target.value)} />
        <Select label="Tipo" value={filters.type} placeholder="Todos" options={(types.data ?? []).map((type) => ({ value: type.code, label: `${type.code} · ${type.name}` }))} onChange={(event) => setFilter("type")(event.target.value)} />
        <SearchInput value={filters.search} onChange={setFilter("search")} placeholder="Descripción o número…" />
        {can("accounting.post") && (
          <Button icon="plus" onClick={() => setCreating(true)}>
            Comprobante manual
          </Button>
        )}
      </div>
      {status === "loading" && <StateMessage icon="ticket" title="Cargando comprobantes…" />}
      {status === "error" && <StateMessage icon="alert" tone="error" title="No se pudo cargar" text={error} />}
      {status === "ready" && data.items.length === 0 && <StateMessage icon="ticket" title="No hay comprobantes en ese rango." text="Los módulos generarán sus asientos desde la Fase B; mientras tanto puedes registrar comprobantes manuales." />}
      {status === "ready" && data.items.length > 0 && (
        <>
          <DataTable
            caption="Comprobantes contables"
            columns={columns}
            rows={data.items}
            getRowKey={(entry) => entry.id}
            renderActions={(entry) => (
              <RowActions>
                <RowAction icon="eye" label={`Ver ${entry.label}`} onClick={() => setViewing(entry.id)} />
              </RowActions>
            )}
          />
          <Pagination page={page} pages={Math.max(1, Math.ceil(data.total / PAGE_SIZE))} total={data.total} label="comprobantes" onChange={setPage} />
        </>
      )}
      {viewing && <EntryDetail id={viewing} canReverse={can("accounting.reverse")} onClose={() => setViewing(null)} onChanged={reload} />}
      {creating && (
        <ManualEntryModal
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            reload();
          }}
        />
      )}
    </div>
  );
};

export default Entries;
