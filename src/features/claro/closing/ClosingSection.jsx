import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import usePermissions from "../../auth/usePermissions";
import { claroApi, RESULT_LABELS } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { DoneCheck } from "../inventory/shared";
import { formatDateTime } from "../inventory/format";
import { MonthField } from "./closingShared";
import { monthName, thisMonth } from "./month";

const SCOPES = [
  { value: "asesor", label: "Un asesor" },
  { value: "sucursal", label: "Una sucursal" },
  { value: "general", label: "Todo el negocio" },
];
const RESULT_OPTIONS = [
  { value: "cumple", label: "Cumple" },
  { value: "no_cumple", label: "No cumple" },
];
const TONE = { cumple: "ok", no_cumple: "loss", pendiente: "warn" };

/** Nueva meta o cambiar la cantidad de una. */
const GoalForm = ({ month, goal, sellers, branches, onSaved, onClose }) => {
  const [form, setForm] = useState({ scope: goal?.scope ?? "asesor", iduser: "", idbranch: "", target: goal ? String(goal.target) : "", notes: goal?.notes ?? "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (changes) => setForm((current) => ({ ...current, ...changes }));

  const submit = async (event) => {
    event.preventDefault();
    const target = Number(form.target);
    if (!Number.isInteger(target) || target < 1) return setError("La meta es cuántos equipos de contado: un número desde 1.");
    if (!goal && form.scope === "asesor" && !form.iduser) return setError("Elige el asesor.");
    if (!goal && form.scope === "sucursal" && !form.idbranch) return setError("Elige la sucursal.");
    setBusy(true);
    setError("");
    try {
      const notes = form.notes.trim() || null;
      onSaved(
        goal
          ? await claroApi.updateGoal(goal.id, { target, notes })
          : await claroApi.createGoal({
              month,
              target,
              notes,
              ...(form.scope === "asesor" && { iduser: Number(form.iduser) }),
              ...(form.scope === "sucursal" && { idbranch: Number(form.idbranch) }),
            })
      );
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar la meta."));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      {goal ? (
        <p className="claro-cell">
          <strong>{goal.scopeName}</strong>
          <small>Meta de {monthName(month)}</small>
        </p>
      ) : (
        <div className="claro-form__grid claro-form__grid--two">
          <Select label="La meta es de" options={SCOPES} value={form.scope} onChange={(event) => change({ scope: event.target.value })} />
          {form.scope === "asesor" && (
            <Select label="Asesor" required placeholder="Elige el asesor" options={sellers.map((seller) => ({ value: String(seller.id), label: seller.name }))} value={form.iduser} onChange={(event) => change({ iduser: event.target.value })} />
          )}
          {form.scope === "sucursal" && (
            <Select label="Sucursal" required placeholder="Elige la sucursal" options={branches.map((branch) => ({ value: String(branch.id), label: branch.nameBranch }))} value={form.idbranch} onChange={(event) => change({ idbranch: event.target.value })} />
          )}
        </div>
      )}
      <div className="claro-form__grid claro-form__grid--two">
        <Field
          label="Equipos de contado"
          required
          inputMode="numeric"
          maxLength={6}
          hint="Equipos y kits vendidos de contado en el mes."
          value={form.target}
          onChange={(event) => change({ target: event.target.value.replace(/\D/g, "") })}
        />
        <Field label="Notas" maxLength={255} placeholder="Ej.: la que mandó Recarga Móvil" value={form.notes} onChange={(event) => change({ notes: event.target.value })} />
      </div>
      <p className="claro-form__note">
        A cada venta le aplica la meta de su asesor; si él no tiene, la de su sucursal; si tampoco, la de todo el negocio. Sin meta, el acelerador queda en «no cumple».
      </p>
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
          {busy ? "Guardando…" : "Guardar meta"}
        </Button>
      </FormActions>
    </form>
  );
};

/** Barra de avance de una meta (se llena con animación). */
const Progress = ({ value, target }) => {
  const percent = target > 0 ? Math.min(Math.round((value / target) * 100), 100) : 0;
  return (
    <span className="claro-progress" role="img" aria-label={`${value} de ${target} (${percent} %)`}>
      <span className={`claro-progress__bar ${percent >= 100 ? "is-done" : ""}`.trim()} style={{ "--claro-progress": `${percent}%` }} />
    </span>
  );
};

/** Cerrar el mes: el resultado de cada meta (sugerido por el avance) y de cada target de marca. */
const CloseForm = ({ month, preview, onClosed, onClose }) => {
  const [goals, setGoals] = useState(() => Object.fromEntries(preview.goals.map((goal) => [goal.id, goal.suggested])));
  const [brands, setBrands] = useState(() => Object.fromEntries(preview.brands.map((brand) => [brand.brand, "no_cumple"])));
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onClosed(
        await claroApi.closeMonth(month, {
          goals: Object.entries(goals).map(([id, result]) => ({ id: Number(id), result })),
          brands: Object.entries(brands).map(([brand, result]) => ({ brand, result })),
          notes: notes.trim() || null,
        })
      );
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo cerrar el mes."));
      setBusy(false);
    }
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      {preview.isCurrent && <p className="claro-warning">{monthName(month)} todavía no termina. Ciérralo cuando Recarga Móvil confirme las metas; lo que se venda después ya queda con este resultado.</p>}
      <div className="claro-panel">
        <h3 className="claro-panel__title">Metas de contado</h3>
        {preview.goals.length === 0 ? (
          <p className="claro-panel__text">No hay metas en este mes: todas las ventas de contado quedan con el acelerador «no cumple».</p>
        ) : (
          <div className="claro-rows">
            {preview.goals.map((goal) => (
              <div key={goal.id} className="claro-rows__row claro-close-row">
                <span className="claro-cell">
                  <strong>{goal.scopeName}</strong>
                  <small>
                    {goal.progress} de {goal.target} equipos de contado
                  </small>
                </span>
                <Select label={`Resultado de ${goal.scopeName}`} options={RESULT_OPTIONS} value={goals[goal.id]} onChange={(event) => setGoals((current) => ({ ...current, [goal.id]: event.target.value }))} />
              </div>
            ))}
          </div>
        )}
      </div>
      {preview.brands.length > 0 && (
        <div className="claro-panel">
          <h3 className="claro-panel__title">Target de las marcas</h3>
          <p className="claro-panel__text">El extra de la marca (por ejemplo HONOR) solo se paga si se cumplió su target del mes.</p>
          <div className="claro-rows">
            {preview.brands.map((brand) => (
              <div key={brand.brand} className="claro-rows__row claro-close-row">
                <span className="claro-cell">
                  <strong>{brand.brand}</strong>
                  <small>
                    {brand.units} equipos · extra en juego {formatCurrency(brand.extra)}
                  </small>
                </span>
                <Select label={`Target de ${brand.brand}`} options={RESULT_OPTIONS} value={brands[brand.brand]} onChange={(event) => setBrands((current) => ({ ...current, [brand.brand]: event.target.value }))} />
              </div>
            ))}
          </div>
        </div>
      )}
      <Field label="Notas" maxLength={500} placeholder="Ej.: según el correo de Recarga Móvil del 5 de enero" value={notes} onChange={(event) => setNotes(event.target.value)} />
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="lock" disabled={busy}>
          {busy ? "Cerrando…" : `Cerrar ${monthName(month)}`}
        </Button>
      </FormActions>
    </form>
  );
};

const ReopenForm = ({ month, onDone, onClose }) => {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (reason.trim().length < 5) return setError("Escribe el motivo (mínimo 5 letras).");
    setBusy(true);
    setError("");
    try {
      onDone(await claroApi.reopenMonth(month, reason.trim()));
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo reabrir el mes."));
      setBusy(false);
    }
    return undefined;
  };
  return (
    <form className="claro-form" onSubmit={submit}>
      <p className="claro-form__note">Las ventas de {monthName(month)} vuelven a quedar provisionales. Si ya se pagaron comisiones de ese mes, no se puede reabrir.</p>
      <Field label="Motivo" required maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} />
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <FormActions>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="key" disabled={busy}>
          {busy ? "Reabriendo…" : "Reabrir el mes"}
        </Button>
      </FormActions>
    </form>
  );
};

/**
 * Claro → Metas y cierre (C4): las metas de contado del mes con su avance y el cierre del mes, que ajusta el
 * acelerador y el extra de la marca de cada venta. Mientras el mes está abierto todo eso es provisional.
 */
const ClosingSection = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canSettle = can("claro.settle");
  const [month, setMonth] = useState(thisMonth);
  const [modal, setModal] = useState(null); // { kind: 'goal' | 'close' | 'reopen' | 'closed', goal?, result? }

  const goals = useLoad(() => claroApi.goals(month), [month], "No se pudieron cargar las metas.");
  const preview = useLoad(() => (canSettle ? claroApi.closing(month) : Promise.resolve(null)), [month, canSettle], "No se pudo cargar el cierre del mes.");
  const options = useLoad(
    () => (canSettle ? Promise.all([claroApi.sellers(), claroApi.branches()]).then(([sellers, branches]) => ({ sellers, branches })) : Promise.resolve({ sellers: [], branches: [] })),
    [canSettle],
    "No se pudieron cargar los asesores."
  );
  const reloadAll = () => {
    goals.reload({ silent: true });
    preview.reload({ silent: true });
  };

  const remove = async (goal) => {
    if (!window.confirm(`¿Eliminar la meta de ${goal.scopeName}?`)) return;
    try {
      await claroApi.deleteGoal(goal.id);
      toast.success("Meta eliminada.");
      reloadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo eliminar la meta."));
    }
  };

  const closed = goals.data?.closed;
  const totals = preview.data?.totals;

  const renderGoals = () => {
    const state = <SectionState loading={goals.loading && !goals.data} error={goals.error} onRetry={goals.reload} label="lista de metas" />;
    if ((goals.loading && !goals.data) || goals.error) return state;
    if (goals.data.goals.length === 0) {
      return <StateMessage icon="sparkles" title={`Sin metas en ${monthName(month)}`} text="Sin meta, el acelerador de contado queda en «no cumple». Agrega la que te asigne Recarga Móvil." />;
    }
    return (
      <ul className="claro-goals">
        {goals.data.goals.map((goal) => (
          <li key={goal.id} className="claro-goal">
            <div className="claro-goal__head">
              <span className="claro-cell">
                <strong>{goal.scopeName}</strong>
                <small>{goal.scope === "asesor" ? "Meta del asesor" : goal.scope === "sucursal" ? "Meta de la sucursal" : "Meta de todo el negocio"}</small>
              </span>
              <span className={`claro-badge claro-badge--${TONE[closed ? goal.result : "pendiente"]}`}>{closed ? RESULT_LABELS[goal.result] : goal.missing === 0 ? "Va cumpliendo" : `Faltan ${goal.missing}`}</span>
            </div>
            <Progress value={goal.progress} target={goal.target} />
            <p className="claro-goal__numbers">
              <strong>{goal.progress}</strong> de {goal.target} equipos de contado{goal.notes ? ` · ${goal.notes}` : ""}
            </p>
            {canSettle && !closed && (
              <div className="claro-panel__actions">
                <Button variant="outline" icon="edit" onClick={() => setModal({ kind: "goal", goal })}>
                  Cambiar
                </Button>
                <Button variant="outline" icon="trash" onClick={() => remove(goal)}>
                  Eliminar
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="claro-stack">
      <div className="claro-toolbar">
        <MonthField value={month} onChange={setMonth} />
        {canSettle && !closed && (
          <Button icon="plus" onClick={() => setModal({ kind: "goal" })} disabled={!options.data}>
            Nueva meta
          </Button>
        )}
      </div>
      <p className="claro-intro">
        Mientras el mes está abierto, el acelerador de contado se cuenta como «no cumple» y el extra de la marca no se cuenta: son <strong>provisionales</strong>. Al cerrar el mes se ajusta cada venta.
      </p>
      {renderGoals()}

      {canSettle && preview.data && (
        <section className={`claro-panel claro-closing ${closed ? "is-closed" : ""}`.trim()} aria-label="Cierre del mes">
          <div className="claro-panel__header">
            <div>
              <h3 className="claro-panel__title">{closed ? `${monthName(month)} está cerrado` : `Cierre de ${monthName(month)}`}</h3>
              <p className="claro-panel__text">
                {closed
                  ? `Lo cerró ${preview.data.closedBy || "—"} el ${formatDateTime(preview.data.closedAt)}${preview.data.notes ? ` · ${preview.data.notes}` : ""}`
                  : "Cuando Recarga Móvil confirme qué metas y qué targets de marca se cumplieron, cierra el mes."}
              </p>
            </div>
            <div className="claro-panel__actions">
              {closed ? (
                <Button variant="outline" icon="key" onClick={() => setModal({ kind: "reopen" })}>
                  Reabrir
                </Button>
              ) : (
                <Button icon="lock" onClick={() => setModal({ kind: "close" })}>
                  Cerrar el mes
                </Button>
              )}
            </div>
          </div>
          <dl className="claro-kpis">
            <div>
              <dt>Líneas Claro vendidas</dt>
              <dd>{totals.lines}</dd>
            </div>
            <div>
              <dt>Claro pagaría ({closed ? "con el cierre" : "provisional"})</dt>
              <dd>{formatCurrency(totals.expectedIncome)}</dd>
            </div>
            <div>
              <dt>Acelerador si se cumple / si no</dt>
              <dd className="claro-kpis__pair">
                {formatCurrency(totals.acceleratorIfMet)} <small>/ {formatCurrency(totals.acceleratorIfNotMet)}</small>
              </dd>
            </div>
            <div>
              <dt>Comisiones de asesores</dt>
              <dd>{formatCurrency(totals.sellerCommissions)}</dd>
            </div>
          </dl>
          {closed && preview.data.brands.length > 0 && (
            <p className="claro-panel__meta">
              Targets de marca: {preview.data.brands.map((brand) => `${brand.brand} ${RESULT_LABELS[brand.result ?? "no_cumple"].toLowerCase()}`).join(" · ")}
            </p>
          )}
        </section>
      )}

      <Modal
        open={modal?.kind === "goal"}
        title={modal?.goal ? "Cambiar la meta" : "Nueva meta de contado"}
        subtitle={monthName(month)}
        icon="sparkles"
        size="wide"
        onClose={() => setModal(null)}
      >
        {modal?.kind === "goal" && (
          <GoalForm
            month={month}
            goal={modal.goal}
            sellers={options.data?.sellers ?? []}
            branches={options.data?.branches ?? []}
            onClose={() => setModal(null)}
            onSaved={() => {
              toast.success(modal.goal ? "Meta actualizada." : "Meta creada.");
              setModal(null);
              reloadAll();
            }}
          />
        )}
      </Modal>
      <Modal open={modal?.kind === "close"} title={`Cerrar ${monthName(month)}`} subtitle="Qué se cumplió en el mes" icon="lock" size="wide" onClose={() => setModal(null)}>
        {modal?.kind === "close" && preview.data && (
          <CloseForm
            month={month}
            preview={preview.data}
            onClose={() => setModal(null)}
            onClosed={(result) => {
              setModal({ kind: "closed", result });
              reloadAll();
            }}
          />
        )}
      </Modal>
      <Modal open={modal?.kind === "closed"} title="Mes cerrado" icon="check" onClose={() => setModal(null)}>
        {modal?.kind === "closed" && (
          <div className="claro-done">
            <DoneCheck />
            <p className="claro-done__title">
              {monthName(month)} <strong>cerrado</strong>
            </p>
            <ul className="claro-done__lines">
              <li>{modal.result.summary.lines} ventas Claro ajustadas.</li>
              <li>
                Claro pagaría {formatCurrency(modal.result.summary.expectedBefore)} → <strong>{formatCurrency(modal.result.summary.expectedAfter)}</strong>
              </li>
              <li>Ya se pueden pagar las comisiones de los asesores de este mes.</li>
            </ul>
            <div className="claro-form__actions">
              <Button onClick={() => setModal(null)}>Listo</Button>
            </div>
          </div>
        )}
      </Modal>
      <Modal open={modal?.kind === "reopen"} title={`Reabrir ${monthName(month)}`} icon="key" onClose={() => setModal(null)}>
        {modal?.kind === "reopen" && (
          <ReopenForm
            month={month}
            onClose={() => setModal(null)}
            onDone={() => {
              toast.success("Mes reabierto: lo del mes vuelve a provisional.");
              setModal(null);
              reloadAll();
            }}
          />
        )}
      </Modal>
    </div>
  );
};

export default ClosingSection;
