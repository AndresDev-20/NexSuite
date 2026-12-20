import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import Field from "../../../components/forms/Field/Field";
import Switch from "../../../components/forms/Switch/Switch";
import Modal from "../../../components/feadback/Modal/Modal";
import DataTable from "../../../components/tables/DataTable/DataTable";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import CashMovementModal from "../../cash/sessions/CashMovementModal";
import CloseSessionModal from "../../cash/sessions/CloseSessionModal";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import usePermissions from "../../auth/usePermissions";
import { claroApi } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "../sections/SectionState";
import { DoneView, PrintButtons } from "../inventory/shared";
import { formatDateTime, personName, useMyBranches } from "../inventory/format";
import "./claroCash.css";
import ClaroMark from "../ClaroMark";

/**
 * Inventarios Claro · C8 (Fase 68): la Caja Claro. Una por sucursal, con su turno: lo de Claro se cobra aquí, aparte de
 * las cajas de la tienda. Se abre con una base, recibe las ventas Claro, los abonos del fiado Claro, las devoluciones,
 * los pagos a asesores y las liquidaciones, y se cierra contando el efectivo (tirilla o carta).
 * Sin «Liquidar y conciliar Claro» ni «Ver informes y ganancia Claro» se cuenta a ciegas (sin ver lo esperado).
 */
const KIND = "cash/sessions";
const STATUS = { abierta: "Abierto", por_contar: "Por contar", cerrada: "Cerrado" };

/** Lo que necesitan los modales de la caja normal. */
const forModal = (session) => ({
  ...session,
  registerName: session.register?.name ?? "Caja Claro",
  branchName: session.branch?.nameBranch ?? "",
  userName: personName(session.user),
});

const OpenForm = ({ register, onOpen }) => {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (amount === "" || !Number.isFinite(Number(amount))) return setError("Escribe la base: el efectivo con el que empieza la caja (puede ser 0).");
    setBusy(true);
    setError("");
    try {
      await onOpen({ idregister: register.id, openingamount: Number(amount) });
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo abrir el turno."));
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  return (
    <form className="claro-cash__open" onSubmit={submit}>
      <Field label="Base (efectivo con que empieza)" inputMode="decimal" value={amount} onInput={sanitizeDecimal} onChange={(event) => setAmount(event.target.value)} placeholder="0" />
      <Button type="submit" icon="wallet" disabled={busy}>
        {busy ? "Abriendo…" : "Abrir turno"}
      </Button>
      {error && <p className="claro-form__error">{error}</p>}
    </form>
  );
};

/** Horario de la Caja Claro: a qué hora abre y cierra, con cuánto arranca, si abre sola y si se puede volver a abrir. */
const ScheduleForm = ({ register, onSave, onCancel }) => {
  const [values, setValues] = useState(() => ({
    autoopen: register?.autoopen ?? true,
    opentime: register?.opentime ?? "08:00",
    closetime: register?.closetime ?? "19:00",
    openingbase: register ? String(Number(register.openingbase ?? 0)) : "0",
    reopenable: register?.reopenable ?? true,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (value) => setValues((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    if (values.opentime >= values.closetime) return setError("La hora de cierre debe ser después de la de apertura.");
    if (values.openingbase === "" || !Number.isFinite(Number(values.openingbase))) return setError("Escribe la base con la que arranca (puede ser 0).");
    setBusy(true);
    setError("");
    try {
      await onSave({ ...values, openingbase: Number(values.openingbase) });
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar la Caja Claro."));
      setBusy(false);
    }
    return undefined;
  };
  return (
    <form className="claro-form claro-cash__schedule" onSubmit={submit}>
      <div className="claro-form__grid">
        <Field label="Abre a las" type="time" required value={values.opentime} onChange={(event) => set("opentime")(event.target.value)} />
        <Field label="Cierra a las" type="time" required value={values.closetime} onChange={(event) => set("closetime")(event.target.value)} />
        <Field label="Arranca con (base)" inputMode="decimal" value={values.openingbase} onInput={sanitizeDecimal} onChange={(event) => set("openingbase")(event.target.value)} placeholder="0" />
      </div>
      <Switch
        label="Abrir sola"
        description="Cada día a la hora de apertura se abre sola con la base, y a la hora de cierre deja de vender y queda para contar."
        checked={values.autoopen}
        onChange={set("autoopen")}
      />
      <Switch
        label="Se puede volver a abrir"
        description="Si la cierran antes de la hora, quien vende la puede abrir otra vez el mismo día con su base."
        checked={values.reopenable}
        disabled={!values.autoopen}
        onChange={set("reopenable")}
      />
      {error && <p className="claro-form__error">{error}</p>}
      <div className="claro-form__actions">
        <Button variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : register ? "Guardar" : "Crear Caja Claro"}
        </Button>
      </div>
    </form>
  );
};

const scheduleText = (register) =>
  register.autoopen
    ? `Abre sola de ${register.opentime} a ${register.closetime} con ${formatCurrency(register.openingbase)}${register.reopenable ? " · se puede volver a abrir" : ""}`
    : `Se abre a mano · cierra a las ${register.closetime}`;

/** Lo recibido en el turno por medio de pago (efectivo, Nequi, Addi, Sistecrédito, fiado…): ventas y abonos del fiado Claro */
const MethodBreakdown = ({ rows }) => {
  if (rows.length === 0) return null;
  const total = rows.reduce((sum, row) => sum + Number(row.amount), 0);
  return (
    <section className="claro-cash__methods" aria-label="Ventas y abonos por medio de pago">
      <header className="claro-cash__methods-head">
        <h3>Ventas y abonos por medio de pago</h3>
        <span>
          Total <strong>{formatCurrency(total)}</strong>
        </span>
      </header>
      <ul>
        {rows.map((row) => {
          const share = total > 0 ? Math.round((Number(row.amount) / total) * 100) : 0;
          return (
            <li key={row.method} className={`claro-cash__method claro-cash__method--${row.method === "efectivo" ? "cash" : row.method === "credito" ? "credit" : "other"}`}>
              <div className="claro-cash__method-top">
                <span className="claro-cash__method-name">{row.name}</span>
                <span className="claro-cash__method-count">{row.count === 1 ? "1 pago" : `${row.count} pagos`}</span>
              </div>
              <strong className="claro-cash__method-amount">{formatCurrency(row.amount)}</strong>
              <span className="claro-cash__method-bar" aria-hidden="true">
                <span style={{ width: `${share}%` }} />
              </span>
              <small>
                {Number(row.abonos) > 0
                  ? `Ventas ${formatCurrency(row.sales)} · abonos ${formatCurrency(row.abonos)}`
                  : `${share}% del total`}
              </small>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const MySession = ({ session, onMove, onClose }) => {
  const totals = session.totals;
  const sales = session.sales ?? [];
  const sold = sales.filter((sale) => sale.status === "completada");
  // Fase 88: mismo cajón que una caja de la tienda: se cuenta con ella (un solo conteo), no aquí
  const sharedWith = session.claroDrawer?.sharedWith ?? null;
  const columns = [
    {
      key: "number",
      header: "Venta",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.number}</strong>
          <small>
            {formatDateTime(row.createdat)}
            {row.status !== "completada" && " · anulada"}
          </small>
        </span>
      ),
    },
    { key: "customer", header: "Cliente", render: (row) => row.customer ?? "—" },
    { key: "seller", header: "Asesor", render: (row) => row.seller || "—" },
    { key: "methods", header: "Medio de pago", render: (row) => (row.methods ?? []).join(" + ") || "—" },
    { key: "total", header: "Total", render: (row) => formatCurrency(row.total) },
    {
      key: "cash",
      header: "En efectivo",
      render: (row) => (
        <span className="claro-cell">
          <strong>{formatCurrency(row.cash)}</strong>
          {Number(row.credit) > 0 && <small>fiado {formatCurrency(row.credit)}</small>}
        </span>
      ),
    },
  ];
  return (
    <section className="claro-panel claro-cash__mine">
      <header className="claro-panel__header">
        <div>
          <h2 className="claro-panel__title">
            Tu turno en {session.register?.name ?? "la Caja Claro"} · {session.branch?.nameBranch}
          </h2>
          <p className="claro-panel__text">
            Abierto el {formatDateTime(session.openedat)}. {sold.length === 1 ? "1 venta Claro" : `${sold.length} ventas Claro`} en este turno.
          </p>
        </div>
        <div className="claro-panel__actions">
          <Button variant="outline" icon="plus" onClick={() => onMove("ingreso")}>
            Ingreso
          </Button>
          <Button variant="outline" icon="wallet" onClick={() => onMove("retiro")}>
            Retiro
          </Button>
          {!sharedWith && (
            <Button icon="lock" onClick={onClose}>
              Cerrar turno
            </Button>
          )}
        </div>
      </header>
      {sharedWith && (
        <p className="cash-drawer__note" role="note">
          <strong>Mismo cajón que {sharedWith.registerName}.</strong> Esta caja se cuenta junto con ella, en un solo conteo de todo el cajón: al contarla, el sistema dice cuánto se le entrega a Claro y deja la base de Claro en el cajón.
        </p>
      )}

      {totals ? (
        <dl className="claro-kpis claro-cash__kpis">
          <div>
            <dt>Base</dt>
            <dd>{formatCurrency(totals.opening)}</dd>
          </div>
          <div>
            <dt>Ventas en efectivo</dt>
            <dd>{formatCurrency(totals.sales)}</dd>
          </div>
          <div>
            <dt>Ingresos / retiros</dt>
            <dd className="claro-cash__flow">
              <span className="is-in">+{formatCurrency(totals.income)}</span>
              <span className="is-out">−{formatCurrency(totals.withdrawals)}</span>
            </dd>
          </div>
          <div className="claro-cash__expected">
            <dt>Debe haber en la caja</dt>
            <dd>{formatCurrency(totals.expected)}</dd>
          </div>
        </dl>
      ) : (
        <p className="claro-form__note">Al cerrar cuentas el efectivo sin ver cuánto debería haber.</p>
      )}

      <MethodBreakdown rows={session.byMethod ?? []} />

      {sales.length === 0 ? (
        <p className="claro-form__note">Aún no hay ventas Claro en este turno: se venden en Ventas → Vender, con el botón «Claro».</p>
      ) : (
        <DataTable caption="Ventas Claro del turno" columns={columns} rows={sales} getRowKey={(row) => row.id} />
      )}

      {(session.abonos ?? []).length > 0 && (
        <div className="claro-cash__abonos">
          <h3 className="claro-cash__subtitle">Abonos del fiado Claro</h3>
          <DataTable
            caption="Abonos del fiado Claro en el turno"
            columns={[
              {
                key: "id",
                header: "Abono",
                primary: true,
                render: (row) => (
                  <span className="claro-cell">
                    <strong>Abono #{row.id}</strong>
                    <small>{formatDateTime(row.createdat)}</small>
                  </span>
                ),
              },
              { key: "customer", header: "Cliente", render: (row) => row.customer ?? "—" },
              { key: "methodName", header: "Medio de pago", render: (row) => row.methodName },
              { key: "amount", header: "Valor", render: (row) => <strong>{formatCurrency(row.amount)}</strong> },
            ]}
            rows={session.abonos}
            getRowKey={(row) => row.id}
          />
        </div>
      )}

      {(session.movements ?? []).length > 0 && (
        <ul className="claro-cash__movements" aria-label="Ingresos y retiros del turno">
          {session.movements.map((movement) => (
            <li key={movement.id} className={movement.type === "ingreso" ? "is-in" : "is-out"}>
              <span>
                <strong>{movement.type === "ingreso" ? "Ingreso" : "Retiro"}</strong> · {movement.reason}
              </span>
              <span>{`${movement.type === "ingreso" ? "+" : "−"}${formatCurrency(movement.amount)}`}</span>
            </li>
          ))}
        </ul>
      )}
      <PrintButtons kind={KIND} id={session.id} />
    </section>
  );
};

const ClaroCashSection = () => {
  const { can } = usePermissions();
  const toast = useToast();
  const canSell = can("claro.sell");
  const canSettle = can("claro.settle");
  const branches = useMyBranches();
  // La sucursal activa (si hay una elegida): sus Cajas Claro; sin ella, las de todas sus sucursales
  const idbranch = branches.defaultId;
  const registers = useLoad(() => claroApi.cashRegisters(idbranch ? { idbranch } : {}), [idbranch], "No se pudieron cargar las Cajas Claro.");
  const mine = useLoad(() => (canSell ? claroApi.myCash() : Promise.resolve(null)), [canSell]);
  const history = useLoad(() => claroApi.cashSessions({ limit: 15, ...(idbranch && { idbranch }) }), [idbranch]);
  const [moving, setMoving] = useState("");
  const [closing, setClosing] = useState(null);
  const [closed, setClosed] = useState(null);
  const [creating, setCreating] = useState("");
  // Formulario del horario: { idbranch, label } para crear o { register } para editar
  const [scheduling, setScheduling] = useState(null);

  const reloadAll = () => {
    registers.reload({ silent: true });
    mine.reload({ silent: true });
    history.reload({ silent: true });
  };

  const state = registers.loading || registers.error ? registers : mine;
  if (state.loading || state.error) return <SectionState loading={state.loading} error={state.error} onRetry={state.reload} label="Caja Claro" />;

  const list = registers.data ?? [];
  const withoutRegister = branches.options.filter((option) => (!idbranch || option.value === idbranch) && !list.some((register) => String(register.idbranch) === option.value));
  // Sin turno el servidor responde vacío
  const session = mine.data?.id ? mine.data : null;

  const saveSchedule = async (values) => {
    if (scheduling.register) {
      await claroApi.updateCashRegister(scheduling.register.id, values);
      toast.success("Caja Claro guardada.");
    } else {
      setCreating(scheduling.idbranch);
      try {
        await claroApi.createCashRegister({ idbranch: Number(scheduling.idbranch), ...values });
      } finally {
        setCreating("");
      }
      toast.success("Caja Claro creada.");
    }
    setScheduling(null);
    reloadAll();
  };
  const open = async (body) => {
    await claroApi.openCash(body);
    toast.success("Turno de la Caja Claro abierto.");
    reloadAll();
  };
  const move = async (body) => {
    await claroApi.cashMovement(session.id, body);
    toast.success(body.type === "ingreso" ? "Ingreso registrado." : "Retiro registrado.");
    setMoving("");
    reloadAll();
  };
  const close = async (body) => {
    const result = await claroApi.closeCash(closing.id, body);
    setClosing(null);
    setClosed(result);
    reloadAll();
  };

  if (closed) {
    return (
      <DoneView
        title="Turno cerrado de la"
        number={closed.register?.name ?? "Caja Claro"}
        lines={[
          `Contado: ${formatCurrency(closed.countedamount)}`,
          closed.difference !== null && closed.difference !== undefined && (Number(closed.difference) === 0 ? "Cuadra: no hay diferencia." : `Diferencia: ${formatCurrency(closed.difference)}`),
        ]}
        kind={KIND}
        id={closed.id}
        onClose={() => setClosed(null)}
      />
    );
  }

  const historyColumns = [
    {
      key: "register",
      header: "Turno",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>
            {row.register?.name} #{row.id}
          </strong>
          <small>
            {row.branch?.nameBranch} · {personName(row.user)}
          </small>
        </span>
      ),
    },
    {
      key: "dates",
      header: "Abrió / cerró",
      render: (row) => (
        <span className="claro-cell">
          <span>{formatDateTime(row.openedat)}</span>
          <small>{row.closedat ? formatDateTime(row.closedat) : STATUS[row.status]}</small>
        </span>
      ),
    },
    {
      key: "counted",
      header: "Contado",
      render: (row) =>
        row.countedamount === null || row.countedamount === undefined ? (
          "—"
        ) : (
          <span className="claro-cell">
            <strong>{formatCurrency(row.countedamount)}</strong>
            {row.difference !== null && row.difference !== undefined && Number(row.difference) !== 0 && <small>diferencia {formatCurrency(row.difference)}</small>}
          </span>
        ),
    },
  ];

  return (
    <div className="claro-stack">
      <header className="claro-panel__header">
        <div>
          <h2 className="claro-panel__title">Caja Claro</h2>
          <p className="claro-panel__text">Lo de Claro se cobra aquí, aparte de las cajas de la tienda: ventas, abonos del fiado Claro, devoluciones, pagos a asesores y liquidaciones.</p>
        </div>
      </header>

      {canSettle && withoutRegister.length > 0 && (
        <div className="claro-cash__create">
          {withoutRegister.map((option) => (
            <Button key={option.value} variant="outline" icon="plus" disabled={Boolean(creating)} onClick={() => setScheduling({ idbranch: option.value, label: option.label })}>
              {creating === option.value ? "Creando…" : `Crear la Caja Claro de ${option.label}`}
            </Button>
          ))}
        </div>
      )}

      {session ? (
        <MySession session={session} onMove={setMoving} onClose={() => setClosing(forModal(session))} />
      ) : list.length === 0 ? (
        <StateMessage icon="wallet" title="Aún no hay Caja Claro" text={canSettle ? "Crea la Caja Claro de la sucursal para empezar a cobrar lo de Claro." : "Pídele al administrador que cree la Caja Claro de tu sucursal."} />
      ) : (
        <div className="claro-cash__registers">
          {list.map((register) => (
            <article key={register.id} className="claro-panel claro-cash__register">
              <ClaroMark size="sm" tone="red" />
              <div className="claro-cash__register-body">
                <strong>{register.name}</strong>
                <small>{register.branch?.nameBranch}</small>
                <span className="claro-cash__hours">
                  <Icon name="clock" /> {scheduleText(register)}
                  {canSettle && (
                    <button type="button" className="claro-cash__hours-edit" onClick={() => setScheduling({ register })}>
                      Configurar
                    </button>
                  )}
                </span>
                {register.openSession ? (
                  <p className="claro-form__note">
                    Turno abierto por {personName(register.openSession.user) || "otra persona"} desde {formatDateTime(register.openSession.openedat)}: ya se puede vender Claro en esta sucursal.
                  </p>
                ) : canSell ? (
                  <OpenForm register={register} onOpen={open} />
                ) : (
                  <p className="claro-form__note">Sin turno abierto.</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <section className="claro-panel">
        <h3 className="claro-panel__title">Turnos recientes</h3>
        {history.loading || history.error ? (
          <SectionState loading={history.loading} error={history.error} onRetry={history.reload} label="lista de turnos" />
        ) : (history.data?.items ?? []).length === 0 ? (
          <p className="claro-form__note">Todavía no hay turnos de la Caja Claro.</p>
        ) : (
          <DataTable
            caption="Turnos de la Caja Claro"
            columns={historyColumns}
            rows={history.data.items}
            getRowKey={(row) => row.id}
            renderActions={(row) => (
              <RowActions>
                {canSettle && row.status !== "cerrada" && row.id !== session?.id && (
                  <RowAction icon="lock" tone="primary" text="Cerrar" label="Cerrar este turno" onClick={() => setClosing(forModal(row))} />
                )}
                <PrintButtons compact kind={KIND} id={row.id} />
              </RowActions>
            )}
          />
        )}
      </section>

      <CashMovementModal type={moving || null} expected={session?.totals?.expected ?? null} onClose={() => setMoving("")} onSubmit={move} />
      <CloseSessionModal session={closing} onClose={() => setClosing(null)} onSubmit={close} />
      <Modal
        open={Boolean(scheduling)}
        title={scheduling?.register ? `Configurar ${scheduling.register.name}` : "Crear Caja Claro"}
        subtitle={scheduling?.register ? scheduling.register.branch?.nameBranch : scheduling?.label}
        icon="clock"
        onClose={() => setScheduling(null)}
      >
        {scheduling && <ScheduleForm register={scheduling.register ?? null} onSave={saveSchedule} onCancel={() => setScheduling(null)} />}
      </Modal>
    </div>
  );
};

export default ClaroCashSection;
