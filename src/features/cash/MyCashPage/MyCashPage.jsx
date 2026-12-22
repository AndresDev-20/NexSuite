import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import Button from "../../../components/ui/Button/Button";
import PrintClosingButton from "../PrintClosingButton";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { FormLayout } from "../../../components/forms/FormLayout/FormLayout";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import NoBranchesMessage from "../../../features/branches/NoBranchesMessage";
import useActiveBranch from "../../../features/branches/useActiveBranch";
import CashMovementModal from "../../../features/cash/sessions/CashMovementModal";
import CloseSessionModal from "../../../features/cash/sessions/CloseSessionModal";
import ResumeSalesDialog from "../../../features/cash/sessions/ResumeSalesDialog";
import StaleShiftNotice, { isStaleShift } from "../sessions/StaleShiftNotice";
import { formatDateTime } from "../../administration/audit/auditOptions";
import { openedToday, useCashRegisters, useMyCash, useTodayCash } from "../../../features/cash/useCash";
import usePermissions from "../../../features/auth/usePermissions";
import { getUser } from "../../../utils/session";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { sanitizeDecimal } from "../../../utils/validators";
import "../../../styles/listPage.css";
import "../cash.css";
import CashRegisterArt from "../CashRegisterArt";

const nowInColombia = () => new Intl.DateTimeFormat("en-GB", { timeZone: "America/Bogota", hour: "2-digit", minute: "2-digit" }).format(new Date());
const timeOf = (iso) => new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

/** Abrir a mano (un día especial, o una caja que no abre sola): la caja y la base contada. */
const OpenSessionForm = ({ registers, onOpen }) => {
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      idregister: registers.length === 1 ? String(registers[0].id) : "",
      openingamount: registers.length === 1 ? String(registers[0].openingBase) : "",
      claroopeningamount: registers.length === 1 && registers[0].claroPair ? String(registers[0].claroPair.openingBase) : "",
      openingnotes: "",
    },
  });
  // Fase 88: la Caja Claro de la sede se abre con esta caja (un solo cajón), con su propia base
  const chosenRegister = registers.find((item) => String(item.id) === watch("idregister"));
  const claroPair = chosenRegister?.claroPair ?? null;
  // Fase 92: abierta después de su hora de cierre, el reloj no la detiene hoy
  const afterClosing = Boolean(chosenRegister?.autoOpen && nowInColombia() >= chosenRegister.closeTime);
  const askClaro = Boolean(claroPair && !claroPair.open);

  const submit = handleSubmit(async (values) => {
    setServerError("");
    setBusy(true);
    try {
      await onOpen({
        idregister: Number(values.idregister),
        openingamount: Number(values.openingamount),
        ...(askClaro && { claroopeningamount: Number(values.claroopeningamount) }),
        openingnotes: values.openingnotes.trim() || null,
      });
    } catch (error) {
      setServerError(getErrorMessage(error, "No se pudo abrir el turno. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  });

  const registerField = register("idregister", { validate: (value) => value !== "" || "Elige la caja." });

  return (
    <div className="my-cash__open">
      <FormLayout onSubmit={submit} error={serverError}>
        <Select
          label="Caja"
          required
          placeholder="Selecciona la caja"
          options={registers.map((item) => ({ value: String(item.id), label: `${item.name} · ${item.branchName}` }))}
          error={errors.idregister?.message}
          {...registerField}
          onChange={(event) => {
            registerField.onChange(event);
            const chosen = registers.find((item) => String(item.id) === event.target.value);
            if (chosen) setValue("openingamount", String(chosen.openingBase));
            if (chosen?.claroPair) setValue("claroopeningamount", String(chosen.claroPair.openingBase));
          }}
        />
        <Field
          label="Base (efectivo con el que arranca)"
          required
          inputMode="decimal"
          autoComplete="off"
          maxLength={15}
          placeholder="0"
          onInput={sanitizeDecimal}
          error={errors.openingamount?.message}
          {...register("openingamount", { validate: (value) => (value !== "" && Number(value) >= 0) || "Escribe la base (puede ser 0)." })}
        />
        {askClaro && (
          <Field
            label={`Base de la ${claroPair.name}`}
            required
            inputMode="decimal"
            autoComplete="off"
            maxLength={15}
            placeholder="0"
            onInput={sanitizeDecimal}
            hint="Se abre junto con esta caja: es el mismo cajón. La plata de Claro va aparte en el sistema."
            error={errors.claroopeningamount?.message}
            {...register("claroopeningamount", { validate: (value) => !askClaro || (value !== "" && Number(value) >= 0) || "Escribe la base de Claro (puede ser 0)." })}
          />
        )}
        {claroPair?.open && <p className="my-cash__since">La {claroPair.name} ya está abierta: queda en el mismo cajón que esta caja.</p>}
        <Field label="Notas" maxLength={255} placeholder="Opcional. Ej: abre el domingo por temporada" {...register("openingnotes")} />
        {afterClosing && (
          <p className="cash-drawer__note" role="note">
            <strong>{chosenRegister.name} ya pasó su hora de cierre ({chosenRegister.closeTime}).</strong> Este turno no se detiene solo hoy: cuéntalo cuando terminen. Si se olvida, mañana al abrir la caja queda por contar.
          </p>
        )}
        <div>
          <Button type="submit" icon="wallet" disabled={busy}>
            {busy ? "Abriendo…" : "Abrir turno"}
          </Button>
        </div>
      </FormLayout>
    </div>
  );
};

/** Una caja de hoy: si está vendiendo o por contar, desde cuándo y (con permiso) cuánto debería haber. */
const TodayCard = ({ session, index = 0, canCount, canMove, canResume, onCount, onMovement, onResume }) => {
  const selling = session.status === "abierta";
  return (
    <article className={`today-cash ${selling ? "today-cash--open" : "today-cash--pending"}`} style={{ "--i": Math.min(index, 8) }}>
      <div className="today-cash__art">
        <CashRegisterArt state={selling ? "open" : "pending"} />
      </div>
      <div className="today-cash__body">
      <header className="today-cash__head">
        <div>
          <p className="my-cash__register">
            {session.registerName} · {session.branchName}
          </p>
          <p className="my-cash__since">
            {session.auto ? "Abrió sola" : `Turno de ${session.userName}`} {openedToday(session) ? `a las ${timeOf(session.openedAt)}` : `el ${formatDateTime(session.openedAt)}`} con {formatCurrency(session.openingAmount)}
          </p>
        </div>
        <span className={`cash-tag ${selling ? "cash-tag--open" : "cash-tag--pending"}`}>{selling ? "Vendiendo" : "Por contar"}</span>
      </header>
      <StaleShiftNotice session={session} />
      {/* Fase 88: un solo cajón con la Caja Claro de la sede; se cuentan juntas */}
      {session.claroDrawer && !session.claroDrawer.sharedWith && (
        <p className="today-cash__claro">
          Mismo cajón que la {session.claroDrawer.registerName}: al contar, cuenta también la plata de Claro.
          {session.claroDrawer.expected != null && ` De Claro debería haber ${formatCurrency(session.claroDrawer.expected)}.`}
        </p>
      )}

      {selling && isStaleShift(session) ? null : selling ? (
        <p className="today-cash__note">
          {/* Fase 37: un turno que volvió a vender ya no se detiene a su hora */}
          {session.salesResumedAt
            ? `Volvió a vender a las ${timeOf(session.salesResumedAt)}: ya no se detiene sola; cuando terminen, cuenta con «Contar y cerrar ya».`
            : `${session.registerCloseTime ? `A las ${session.registerCloseTime} deja de vender` : "Cuando deje de vender"}; después se cuenta el efectivo.`}
        </p>
      ) : (
        <p className="today-cash__note today-cash__note--pending">
          Dejó de vender{session.salesClosedAt ? (openedToday(session) ? ` a las ${timeOf(session.salesClosedAt)}` : ` el ${formatDateTime(session.salesClosedAt)}`) : ""}; cuenta el efectivo: quedan{" "}
          {formatCurrency(session.registerBase ?? session.openingAmount)} en la caja y el resto se le entrega al administrador.
        </p>
      )}

      {session.totals && (
        <dl className="today-cash__totals">
          <div>
            <dt>Ventas en efectivo</dt>
            <dd>{formatCurrency(session.totals.sales)}</dd>
          </div>
          <div>
            <dt>Ingresos − retiros</dt>
            <dd>{formatCurrency(session.totals.income - session.totals.withdrawals)}</dd>
          </div>
          <div className="today-cash__expected">
            <dt>Debería haber</dt>
            <dd>{formatCurrency(session.totals.expected)}</dd>
          </div>
        </dl>
      )}

      {(canCount || canMove || canResume) && (
        <div className="my-cash__actions">
          {/* Fase 37: un turno por contar de hoy vuelve a vender */}
          {canResume && (
            <Button variant="outline" icon="refresh" onClick={() => onResume(session)}>
              Volver a vender
            </Button>
          )}
          {canMove && (
            <>
              <Button variant="outline" icon="plus" onClick={() => onMovement(session, "ingreso")}>
                Ingreso
              </Button>
              <Button variant="outline" icon="wallet" onClick={() => onMovement(session, "retiro")}>
                Retiro
              </Button>
            </>
          )}
          {canCount && (
            <Button icon="lock" variant={selling ? "outline" : undefined} onClick={() => onCount(session)}>
              {selling ? "Contar y cerrar ya" : "Contar la caja"}
            </Button>
          )}
        </div>
      )}
      </div>
    </article>
  );
};

const MyCashPage = () => {
  const { sessions, loading, error, getToday, countSession, resumeSession } = useTodayCash();
  const { openSession, addMovement } = useMyCash();
  const { registers, getRegisters } = useCashRegisters();
  const { status: branchStatus, hasBranches, activeBranchId } = useActiveBranch();
  const toast = useToast();
  const { can } = usePermissions();
  const me = getUser()?.id;
  const canReadRegisters = can("cash-registers.read");
  const canCloseAny = can("cash-sessions.close-any");
  const [counting, setCounting] = useState(null);
  const [resuming, setResuming] = useState(null);
  const [movement, setMovement] = useState(null); // { session, type }
  const [lastCount, setLastCount] = useState(null);

  useEffect(() => {
    getToday();
    if (canReadRegisters) getRegisters();
  }, [getToday, getRegisters, canReadRegisters]);

  const visible = useMemo(
    () => sessions.filter((session) => activeBranchId === null || session.branchId === activeBranchId),
    [sessions, activeBranchId]
  );

  // Abrir a mano: las cajas que no abren solas (quien atiende caja) o cualquiera libre (administrador)
  const freeRegisters = useMemo(
    () =>
      registers.filter(
        (item) => item.isActive && !item.openSession && (!item.autoOpen || canCloseAny) && (activeBranchId === null || item.branchId === activeBranchId)
      ),
    [registers, activeBranchId, canCloseAny]
  );

  // El turno propio lo cuenta su dueño; el de la caja, quien atiende caja; cualquiera, el administrador
  const canCount = (session) => canCloseAny || session.userId === me || (session.userId === null && session.status === "por_contar");
  // A la mitad del día (aún vendiendo) solo cierra antes de hora su dueño o un administrador
  const canCountNow = (session) => (session.status === "abierta" ? canCloseAny || session.userId === me : canCount(session));
  // Fase 37: por contar, de hoy y con «Volver a vender un turno por contar»
  const canResume = (session) => session.status === "por_contar" && can("cash-sessions.resume") && openedToday(session);
  const canMove = (session) => session.status === "abierta" && (session.userId ? session.userId === me : canCloseAny);

  const refresh = () => {
    getToday({ silent: true });
    if (canReadRegisters) getRegisters();
  };

  const handleOpen = async (payload) => {
    const opened = await openSession(payload);
    toast.success(`Turno abierto en ${opened.registerName} con base de ${formatCurrency(opened.openingAmount ?? payload.openingamount)}.`);
    refresh();
  };

  const handleMovement = async (payload) => {
    const updated = await addMovement(movement.session.id, payload);
    // A ciegas (A8) no se dice cuánto debería haber
    const label = payload.type === "ingreso" ? "Ingreso" : "Retiro";
    toast.success(updated.totals ? `${label} registrado. Debería haber ${formatCurrency(updated.totals.expected)}.` : `${label} registrado.`);
    setMovement(null);
    refresh();
  };

  const handleCount = async (payload) => {
    const { session, message } = await countSession(counting.id, payload);
    setCounting(null);
    setLastCount(session);
    toast.success(message ?? "Caja contada.");
    if (canReadRegisters) getRegisters();
  };

  const renderToday = () => {
    if (loading) return <p className="my-cash__since">Cargando la caja de hoy…</p>;
    if (error) {
      return (
        <StateMessage tone="error" icon="alert" title="No pudimos cargar la caja de hoy" text={error}>
          <Button variant="outline" icon="refresh" onClick={() => getToday()}>
            Reintentar
          </Button>
        </StateMessage>
      );
    }
    if (visible.length === 0) {
      return (
        <StateMessage
          icon="wallet"
          title="No hay cajas abiertas"
          text="Las cajas abren solas a su hora (normalmente 8:00 a. m.). Si hoy es un día especial, un administrador puede abrirla a mano."
        />
      );
    }
    return (
      <div className="today-cash__grid">
        {visible.map((session, index) => (
          <TodayCard
            index={index}
            key={session.id}
            session={session}
            canCount={canCountNow(session)}
            canMove={canMove(session)}
            canResume={canResume(session)}
            onCount={setCounting}
            onResume={setResuming}
            onMovement={(target, type) => setMovement({ session: target, type })}
          />
        ))}
      </div>
    );
  };

  return (
    <section className="list-page">
      <header className="list-page__header">
        <div>
          <h1 className="list-page__title">Mi caja de hoy</h1>
          <p className="list-page__subtitle">Las cajas de tu sucursal: si están vendiendo o por contar, y el conteo al cierre.</p>
        </div>
      </header>

      {branchStatus === "ready" && !hasBranches ? (
        <div className="list-page__card">
          <NoBranchesMessage />
        </div>
      ) : (
        <>
          {lastCount && (
            <div className="list-page__card handover-card" role="status">
              <div>
                <p className="my-cash__register">{lastCount.registerName}: caja contada</p>
                <p className="my-cash__since">
                  {/* Fase 88: con la Caja Claro en el cajón, lo contado fue todo el cajón */}
                  {lastCount.claroDrawer?.handover != null
                    ? `Contaste ${formatCurrency(lastCount.countedAmount + lastCount.claroDrawer.counted)} en el cajón: ${formatCurrency(lastCount.claroDrawer.counted)} de Claro y ${formatCurrency(lastCount.countedAmount)} de la tienda`
                    : `Contaste ${formatCurrency(lastCount.countedAmount)}`}
                  {lastCount.difference !== null && lastCount.difference !== 0 && (lastCount.totals || canCloseAny)
                    ? ` (${lastCount.difference > 0 ? "sobraron" : "faltaron"} ${formatCurrency(Math.abs(lastCount.difference))})`
                    : ""}
                  . Quedan {formatCurrency(lastCount.keptAmount + (lastCount.claroDrawer?.kept ?? 0))} en la caja para mañana
                  {lastCount.claroDrawer?.handover != null ? ` (base de la tienda ${formatCurrency(lastCount.keptAmount)} y de Claro ${formatCurrency(lastCount.claroDrawer.kept)})` : ""}.
                </p>
              </div>
              {lastCount.claroDrawer?.handover != null && (
                <div className="handover-card__amount handover-card__amount--claro">
                  <span>Entregar a Claro</span>
                  <strong>{formatCurrency(lastCount.claroDrawer.handover)}</strong>
                </div>
              )}
              <div className="handover-card__amount">
                <span>Entrega al administrador</span>
                <strong>{formatCurrency(lastCount.handoverAmount)}</strong>
              </div>
              {/* Fase 35: la tirilla del cuadre, para entregar el dinero con ella */}
              <PrintClosingButton sessionId={lastCount.id} variant="primary" />
              <Button variant="outline" icon="check" onClick={() => setLastCount(null)}>
                Listo
              </Button>
            </div>
          )}

          <div className="list-page__card">{renderToday()}</div>

          {canReadRegisters && freeRegisters.length > 0 && (
            <div className="list-page__card">
              <h2 className="cash-section-title">Abrir una caja a mano</h2>
              <p className="my-cash__since">
                {canCloseAny ? "Para un día especial o si una caja no abrió sola." : "Las cajas que no abren solas se abren aquí, con la base contada."}
              </p>
              <OpenSessionForm registers={freeRegisters} onOpen={handleOpen} />
            </div>
          )}
        </>
      )}

      <CashMovementModal
        type={movement?.type ?? null}
        expected={movement?.session.totals ? movement.session.totals.expected : null}
        onClose={() => setMovement(null)}
        onSubmit={handleMovement}
      />

      <CloseSessionModal session={counting} base={counting?.registerBase ?? null} onClose={() => setCounting(null)} onSubmit={handleCount} />
      <ResumeSalesDialog
        session={resuming}
        onClose={() => setResuming(null)}
        onConfirm={async () => {
          const message = await resumeSession(resuming.id);
          setResuming(null);
          // La caja vuelve a estar ocupada: ya no se ofrece para abrir a mano
          if (canReadRegisters) getRegisters();
          toast.success(message ?? "La caja vuelve a vender.");
        }}
      />

    </section>
  );
};

export default MyCashPage;
