import { useMemo, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { claroApi, SETTLEMENT_REASONS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { DoneView, PrintButtons } from "../inventory/shared";
import { formatDateTime, personName } from "../inventory/format";
import { MonthField } from "../closing/closingShared";
import { monthName, thisMonth } from "../closing/month";
import { AddSaleForm, ConfirmForm, ExcelForm, NewSettlementForm } from "./SettlementForms";

const REASON_OPTIONS = Object.entries(SETTLEMENT_REASONS);
const toCents = (value) => Math.round(Number(value) * 100);

/** El valor escrito en el campo «Pagado»: "" (sin llenar) o un número con signo. */
const parsePaid = (text) => {
  const clean = String(text).replace(/[$\s.]/g, "").replace(",", ".");
  if (clean === "") return null;
  const number = Number(clean);
  return Number.isFinite(number) ? number : NaN;
};
const paidText = (value) => (value === null || value === undefined ? "" : String(value));

/** Motivo sugerido mientras la persona no elige uno (igual que el servidor al confirmar). */
const suggested = (row, paid) => {
  if (paid === null || Number.isNaN(paid) || toCents(paid) === toCents(row.expected)) return null;
  if (!row.item) return "no_encontrada";
  if (paid < 0) return "reverso";
  if (paid === 0 && row.item.legalization !== "legalizada") return "no_legalizada";
  return paid === 0 ? "otro" : "tabla_distinta";
};

const StatusBadge = ({ status }) =>
  status === "confirmada" ? <span className="claro-badge claro-badge--ok">Confirmada</span> : <span className="claro-badge claro-badge--warn">Borrador</span>;

/** El borrador: lo pagado de cada venta, cargado a mano o con el Excel; o la liquidación confirmada, solo para ver. */
const SettlementEditor = ({ initial, onBack, onChanged }) => {
  const toast = useToast();
  const [record, setRecord] = useState(initial);
  const [edits, setEdits] = useState({}); // id → { paid (texto), reason }
  const [modal, setModal] = useState(null); // excel | add | confirm | done | delete
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("todas");
  const draft = record.status === "borrador";

  const rows = useMemo(
    () =>
      record.rows.map((row) => {
        const edit = edits[row.id];
        const paid = edit ? parsePaid(edit.paid) : row.paid;
        const reason = edit && "reason" in edit ? edit.reason : row.reason;
        const difference = paid === null || Number.isNaN(paid) ? null : (toCents(paid) - toCents(row.expected)) / 100;
        return { ...row, paid, paidInput: edit ? edit.paid : paidText(row.paid), reason, shownReason: reason ?? suggested(row, paid), difference };
      }),
    [record.rows, edits]
  );
  const dirty = Object.keys(edits).length > 0;
  const invalid = rows.some((row) => Number.isNaN(row.paid));
  const totals = useMemo(() => {
    const filled = rows.filter((row) => row.paid !== null && !Number.isNaN(row.paid));
    const paid = filled.reduce((sum, row) => sum + toCents(row.paid), 0);
    return {
      expected: rows.reduce((sum, row) => sum + toCents(row.expected), 0) / 100,
      paid: paid / 100,
      difference: (paid - filled.reduce((sum, row) => sum + toCents(row.expected), 0)) / 100,
      empty: rows.length - filled.length,
    };
  }, [rows]);
  const shown = rows.filter((row) =>
    filter === "vacias" ? row.paid === null : filter === "diferencias" ? row.difference !== null && row.difference !== 0 : true
  );

  const edit = (row, changes) =>
    setEdits((current) => ({ ...current, [row.id]: { paid: current[row.id]?.paid ?? paidText(row.paid), ...(current[row.id]?.reason !== undefined && { reason: current[row.id].reason }), ...changes } }));
  const fill = (mode) =>
    setEdits((current) => {
      const next = { ...current };
      for (const row of rows) if (row.paid === null) next[row.id] = { ...next[row.id], paid: mode === "expected" ? String(row.expected).replace(".", ",") : "0" };
      return next;
    });

  const replace = (data, message) => {
    setRecord(data);
    setEdits({});
    onChanged();
    if (message) toast.success(message);
  };

  const save = async () => {
    if (invalid) {
      toast.error("Hay valores que no son números. Revísalos.");
      return false;
    }
    if (!dirty) return true;
    setBusy(true);
    try {
      const lines = Object.entries(edits).map(([id, change]) => ({
        id: Number(id),
        paid: parsePaid(change.paid),
        ...("reason" in change && { reason: change.reason || null }),
      }));
      replace(await claroApi.saveSettlementLines(record.id, { lines }), "Cambios guardados.");
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudieron guardar los cambios."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    setBusy(true);
    try {
      replace(await claroApi.saveSettlementLines(record.id, { remove: [row.id] }), "Línea quitada.");
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo quitar la línea."));
    } finally {
      setBusy(false);
    }
  };

  const add = async (idsaleitem) => {
    if (!(await save())) return;
    try {
      replace(await claroApi.saveSettlementLines(record.id, { add: [idsaleitem] }), "Venta agregada.");
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo agregar la venta."));
    }
  };

  const destroy = async () => {
    setBusy(true);
    try {
      await claroApi.deleteSettlement(record.id);
      toast.success(`Borrador ${record.number} eliminado.`);
      onChanged();
      onBack();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo eliminar el borrador."));
      setBusy(false);
    }
  };

  return (
    <div className="claro-stack">
      <div className="claro-toolbar">
        <Button variant="outline" icon="arrowLeft" onClick={onBack}>
          Volver a las liquidaciones
        </Button>
        <PrintButtons kind="settlements" id={record.id} />
      </div>

      <section className={`claro-panel claro-settlement ${draft ? "" : "is-confirmed"}`.trim()} aria-label="Liquidación">
        <div className="claro-panel__header">
          <div>
            <h3 className="claro-panel__title">
              {record.number} · ventas de {monthName(record.month)} <StatusBadge status={record.status} />
            </h3>
            <p className="claro-panel__text">
              {record.distributor}
              {record.reference ? ` · ${record.reference}` : ""}
              {record.receivedat ? ` · ${record.receivedat}` : ""}
              {draft
                ? ` · creada por ${personName(record.creator) || "—"}`
                : ` · confirmada por ${personName(record.confirmer) || "—"} el ${formatDateTime(record.confirmedat)} · ${record.destination === "caja" ? `entró a la caja${record.branch ? ` de ${record.branch.nameBranch}` : ""}` : "por fuera de la caja"}`}
            </p>
          </div>
        </div>
        <dl className="claro-kpis">
          <div>
            <dt>Esperado</dt>
            <dd>{formatCurrency(totals.expected)}</dd>
          </div>
          <div>
            <dt>Pagó el distribuidor</dt>
            <dd>{formatCurrency(totals.paid)}</dd>
          </div>
          <div>
            <dt>Diferencia</dt>
            <dd className={totals.difference < 0 ? "claro-negative" : totals.difference > 0 ? "claro-positive" : undefined}>{formatCurrency(totals.difference)}</dd>
          </div>
          {draft && (
            <div>
              <dt>Sin llenar</dt>
              <dd>
                {totals.empty} <small className="claro-kpis__unit">de {rows.length}</small>
              </dd>
            </div>
          )}
        </dl>
        {!record.monthClosed && (
          <p className="claro-warning">{monthName(record.month)} no está cerrado: lo esperado todavía tiene el acelerador y el extra de marca provisionales, así que puede salir diferencia. Ciérralo en «Metas y cierre».</p>
        )}
        {draft && (
          <div className="claro-panel__actions claro-settlement__tools">
            <Button icon="download" onClick={async () => (await save()) && setModal("excel")} disabled={busy}>
              Cargar el Excel
            </Button>
            <Button variant="outline" icon="check" onClick={() => fill("expected")} disabled={busy || totals.empty === 0}>
              Lo que falta = lo esperado
            </Button>
            <Button variant="outline" icon="x" onClick={() => fill("zero")} disabled={busy || totals.empty === 0}>
              Lo que falta = $0
            </Button>
            <Button variant="outline" icon="plus" onClick={() => setModal("add")} disabled={busy}>
              Agregar una venta
            </Button>
          </div>
        )}
      </section>

      <div className="claro-toolbar">
        <div className="claro-chips" role="tablist" aria-label="Qué líneas ver">
          {[
            ["todas", `Todas (${rows.length})`],
            ["diferencias", `Con diferencia (${rows.filter((row) => row.difference).length})`],
            ...(draft ? [["vacias", `Sin llenar (${totals.empty})`]] : []),
          ].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={filter === key} className={`claro-chip ${filter === key ? "is-on" : ""}`.trim()} onClick={() => setFilter(key)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <StateMessage icon="inbox" title="Sin líneas" text="No hay ventas de ese mes por liquidar. Carga el Excel del distribuidor o agrega una venta." />
      ) : (
        <ul className="claro-settlement__lines">
          {shown.map((row) => (
            <li key={row.id} className={`claro-settlement__line ${row.difference ? (row.difference < 0 ? "is-short" : "is-over") : ""} ${row.paid === null ? "is-empty" : ""}`.trim()}>
              <span className="claro-cell">
                <strong>{[row.item?.sale, row.description].filter(Boolean).join(" · ")}</strong>
                <small>
                  {row.item ? `${row.item.codes || "—"} · ${row.item.branch} · ${row.item.seller || "sin asesor"}` : `${row.code ?? "—"} · no está en NexSuite`}
                  {row.item && row.item.status !== "vendida" ? ` · ${row.item.status === "devuelta" ? "devuelta por el cliente" : "venta anulada"}` : ""}
                </small>
              </span>
              <span className="claro-cell claro-cell--end">
                <small>Esperado</small>
                <strong>{formatCurrency(row.expected)}</strong>
              </span>
              {draft ? (
                <label className="claro-settlement__paid">
                  <small>Pagado</small>
                  <input
                    inputMode="decimal"
                    aria-label={`Pagado por ${row.item?.sale ?? row.code ?? "la línea"}`}
                    placeholder="—"
                    value={row.paidInput}
                    aria-invalid={Number.isNaN(row.paid) || undefined}
                    onChange={(event) => edit(row, { paid: event.target.value })}
                  />
                </label>
              ) : (
                <span className="claro-cell claro-cell--end">
                  <small>Pagado</small>
                  <strong>{formatCurrency(row.paid)}</strong>
                </span>
              )}
              <span className="claro-cell claro-cell--end claro-settlement__diff">
                <small>Diferencia</small>
                <strong>{row.difference === null ? "—" : formatCurrency(row.difference)}</strong>
              </span>
              <span className="claro-settlement__reason">
                {row.difference ? (
                  draft ? (
                    <select aria-label="Motivo de la diferencia" value={row.reason ?? ""} onChange={(event) => edit(row, { reason: event.target.value || null })}>
                      <option value="">{row.shownReason ? `${SETTLEMENT_REASONS[row.shownReason]} (sugerido)` : "Motivo"}</option>
                      {REASON_OPTIONS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`claro-badge ${row.difference < 0 ? "claro-badge--loss" : "claro-badge--info"}`}>{SETTLEMENT_REASONS[row.shownReason] ?? "Diferencia"}</span>
                  )
                ) : row.paid !== null ? (
                  <span className="claro-badge claro-badge--ok">Cuadra</span>
                ) : null}
                {row.note && <small className="claro-settlement__note">{row.note}</small>}
              </span>
              {draft && (
                <button type="button" className="claro-icon-button" aria-label="Quitar la línea" title="Quitar la línea" onClick={() => remove(row)} disabled={busy}>
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <div className="claro-settlement__bar">
          <Button variant="outline" icon="trash" onClick={() => setModal("delete")} disabled={busy}>
            Eliminar borrador
          </Button>
          <span className="claro-settlement__bar-spacer" />
          <Button variant="outline" onClick={save} disabled={busy || !dirty}>
            {busy ? "Guardando…" : dirty ? "Guardar cambios" : "Todo guardado"}
          </Button>
          <Button icon="lock" onClick={async () => (await save()) && setModal("confirm")} disabled={busy || totals.empty > 0 || rows.length === 0}>
            Confirmar
          </Button>
        </div>
      )}

      <Modal open={modal === "excel"} title="Cargar el Excel del distribuidor" subtitle={record.number} icon="download" size="wide" onClose={() => setModal(null)}>
        {modal === "excel" && (
          <ExcelForm
            settlement={record}
            onClose={() => setModal(null)}
            onImported={(data) => {
              setModal(null);
              const { matched, missing, skipped } = data.imported;
              replace(data, `Se cargaron ${matched} ${matched === 1 ? "venta" : "ventas"}${missing ? `; ${missing} no ${missing === 1 ? "está" : "están"} en NexSuite` : ""}${skipped ? `; ${skipped} ${skipped === 1 ? "fila" : "filas"} sin código o valor` : ""}.`);
            }}
          />
        )}
      </Modal>
      <Modal open={modal === "add"} title="Agregar una venta Claro" subtitle="De este mes o de otro (por ejemplo, un reverso)" icon="plus" size="wide" onClose={() => setModal(null)}>
        {modal === "add" && <AddSaleForm taken={new Set(record.rows.map((row) => row.idsaleitem).filter(Boolean))} onAdd={add} onClose={() => setModal(null)} />}
      </Modal>
      <Modal open={modal === "confirm"} title={`Confirmar ${record.number}`} subtitle={`Ventas de ${monthName(record.month)}`} icon="lock" size="wide" onClose={() => setModal(null)}>
        {modal === "confirm" && (
          <ConfirmForm
            settlement={record}
            onClose={() => setModal(null)}
            onConfirmed={(data) => {
              replace(data, `Liquidación ${data.number} confirmada.`);
              setModal("done");
            }}
          />
        )}
      </Modal>
      <Modal open={modal === "done"} title="Liquidación confirmada" icon="check" onClose={() => setModal(null)}>
        {modal === "done" && (
          <DoneView
            title="Liquidación Claro"
            number={record.number}
            lines={[
              `Pagó ${formatCurrency(record.totals.paid)} de ${formatCurrency(record.totals.expected)} esperados`,
              record.totals.difference ? `Diferencia ${formatCurrency(record.totals.difference)}` : "Cuadra con lo esperado",
              record.destination === "caja" ? "Entró a la caja como ingreso del turno." : "Por fuera de la caja.",
            ]}
            kind="settlements"
            id={record.id}
            onClose={() => setModal(null)}
          />
        )}
      </Modal>
      <Modal open={modal === "delete"} title={`Eliminar ${record.number}`} icon="trash" onClose={() => setModal(null)}>
        {modal === "delete" && (
          <div className="claro-form">
            <p>Se borra el borrador con sus {record.rows.length} líneas. Las ventas no cambian.</p>
            <div className="claro-form__actions">
              <Button variant="outline" onClick={() => setModal(null)} disabled={busy}>
                Cancelar
              </Button>
              <Button variant="danger" icon="trash" onClick={destroy} disabled={busy}>
                {busy ? "Eliminando…" : "Eliminar borrador"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

/**
 * Claro → Liquidaciones (C5): lo que el distribuidor dice que paga por las ventas de un mes, contra lo esperado.
 * Borrador → se llena a mano o con su Excel → se confirma (el dinero entra a una caja o por fuera).
 */
const SettlementsSection = () => {
  const toast = useToast();
  const [month, setMonth] = useState(thisMonth);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState(null); // la liquidación abierta
  const [opening, setOpening] = useState(0);
  const list = useLoad(() => claroApi.settlements({ month }), [month], "No se pudieron cargar las liquidaciones.");

  const show = async (id) => {
    setOpening(id);
    try {
      setOpen(await claroApi.settlement(id));
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo abrir la liquidación."));
    } finally {
      setOpening(0);
    }
  };

  if (open) return <SettlementEditor key={open.id} initial={open} onBack={() => setOpen(null)} onChanged={() => list.reload({ silent: true })} />;

  const renderList = () => {
    const state = <SectionState loading={list.loading && !list.data} error={list.error} onRetry={list.reload} label="lista de liquidaciones" />;
    if ((list.loading && !list.data) || list.error) return state;
    if (list.data.length === 0) {
      return <StateMessage icon="inbox" title={`Sin liquidaciones de ${monthName(month)}`} text="Cuando el distribuidor mande lo que paga por las ventas de ese mes, crea la liquidación." />;
    }
    return (
      <ul className="claro-payouts claro-settlements" key={month}>
        {list.data.map((row) => {
          const difference = (toCents(row.paid) - toCents(row.expected)) / 100;
          return (
            <li key={row.id}>
              <span className="claro-cell">
                <strong>
                  {row.number} · {row.distributor} <StatusBadge status={row.status} />
                </strong>
                <small>
                  {row.lines} {Number(row.lines) === 1 ? "línea" : "líneas"}
                  {row.reference ? ` · ${row.reference}` : ""} · {row.status === "confirmada" ? `confirmada el ${formatDateTime(row.confirmedat)}` : `creada el ${formatDateTime(row.createdat)}`}
                </small>
              </span>
              <span className="claro-cell claro-cell--end">
                <strong>{formatCurrency(row.paid)}</strong>
                <small className={row.status === "confirmada" && difference < 0 ? "claro-negative" : undefined}>
                  de {formatCurrency(row.expected)}
                  {row.status === "confirmada" && difference ? ` · ${formatCurrency(difference)}` : ""}
                </small>
              </span>
              <Button variant={row.status === "borrador" ? "primary" : "outline"} icon={row.status === "borrador" ? "edit" : "eye"} onClick={() => show(row.id)} disabled={Boolean(opening)}>
                {opening === row.id ? "Abriendo…" : row.status === "borrador" ? "Seguir" : "Ver"}
              </Button>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="claro-stack">
      <div className="claro-toolbar">
        <MonthField label="Mes de las ventas" value={month} onChange={setMonth} />
        <Button icon="plus" onClick={() => setCreating(true)}>
          Nueva liquidación
        </Button>
      </div>
      <p className="claro-intro">
        Aquí se compara lo que <strong>esperabas</strong> que pagara el distribuidor por cada venta Claro con lo que <strong>pagó de verdad</strong>. Lo pagado reemplaza a lo esperado en la ganancia
        Claro y cada diferencia queda con su motivo.
      </p>
      {renderList()}
      <Modal open={creating} title="Nueva liquidación del distribuidor" icon="wallet" size="wide" onClose={() => setCreating(false)}>
        {creating && (
          <NewSettlementForm
            month={month}
            onClose={() => setCreating(false)}
            onCreated={(record) => {
              setCreating(false);
              toast.success(`Liquidación ${record.number} creada.`);
              if (record.month !== month) setMonth(record.month);
              else list.reload({ silent: true });
              setOpen(record);
            }}
          />
        )}
      </Modal>
    </div>
  );
};

export default SettlementsSection;
