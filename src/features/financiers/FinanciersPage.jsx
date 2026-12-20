import { useCallback, useEffect, useState } from "react";
import Button from "../../components/ui/Button/Button";
import Icon from "../../components/ui/Icon/Icon";
import Field from "../../components/forms/Field/Field";
import SearchInput from "../../components/forms/SearchInput/SearchInput";
import Select from "../../components/forms/Select/Select";
import Modal from "../../components/feadback/Modal/Modal";
import StateMessage from "../../components/feadback/StateMessage/StateMessage";
import useToast from "../../components/feadback/Toast/useToast";
import { FormActions, FormLayout } from "../../components/forms/FormLayout/FormLayout";
import getErrorMessage from "../../utils/getErrorMessage";
import { formatCurrency } from "../../utils/money";
import { todayInColombia } from "../../utils/dates";
import FinancierFormModal from "./FinancierFormModal";
import { listFinancierPayments, listFinanciers, rulesText, saleDay, saveFinancier, settlePayments, shortDay, unsettlePayment } from "./financiersApi";
import "../../styles/listPage.css";
import "./financiers.css";

const SEARCH_DELAY_MS = 300;
const STATUSES = [
  { value: "pendiente", label: "Por recibir" },
  { value: "vencido", label: "Vencidos" },
  { value: "consignado", label: "Consignados" },
];

/** Tarjeta de una financiera: sus reglas, lo del mes y lo que debe. */
const FinancierCard = ({ financier, index, onEdit, onToggle, onPending }) => {
  const rules = rulesText(financier);
  const overdue = Number(financier.pending.overdue) > 0;
  return (
    <article className={`financier-card ${financier.isactive ? "" : "financier-card--off"}`.trim()} style={{ "--i": Math.min(index, 12) }}>
      <header className="financier-card__head">
        <span className="financier-card__icon" aria-hidden="true">
          <Icon name="wallet" />
        </span>
        <span className="financier-card__titles">
          <strong>{financier.name}</strong>
          <small>{[financier.nit && `NIT ${financier.nit}`, financier.contact, financier.phone].filter(Boolean).join(" · ") || "Sin datos de contacto"}</small>
        </span>
        <span className={`financier-card__state ${financier.isactive ? "is-on" : ""}`.trim()}>{financier.isactive ? "Activa" : "Inactiva"}</span>
      </header>

      <dl className="financier-card__rules">
        <div>
          <dt>Recargo al cliente</dt>
          <dd>{rules.surcharge}</dd>
        </div>
        <div>
          <dt>Cuota inicial mínima</dt>
          <dd>{rules.down}</dd>
        </div>
        <div>
          <dt>Comisión a la tienda</dt>
          <dd>{rules.fee}</dd>
        </div>
        <div>
          <dt>Consigna en</dt>
          <dd>{rules.paydays}</dd>
        </div>
        {rules.storefee && (
          <div className="financier-card__gain">
            <dt>Cobro de la tienda</dt>
            <dd>{rules.storefee} · ganancia</dd>
          </div>
        )}
      </dl>

      <div className="financier-card__numbers">
        <span>
          <small>Ventas del mes</small>
          <strong>{financier.month.sales}</strong>
        </span>
        <span>
          <small>Prestó este mes</small>
          <strong>{formatCurrency(Number(financier.month.lent))}</strong>
        </span>
        <span>
          <small>Comisión del mes</small>
          <strong>{formatCurrency(Number(financier.month.fee))}</strong>
        </span>
      </div>

      <button type="button" className={`financier-card__pending ${overdue ? "is-late" : ""}`.trim()} onClick={() => onPending(financier)} disabled={financier.pending.payments === 0}>
        <span>
          <small>Por recibir</small>
          <strong>{formatCurrency(Number(financier.pending.net))}</strong>
        </span>
        <span className="financier-card__pending-detail">
          {financier.pending.payments === 0 ? "Todo consignado" : overdue ? `${formatCurrency(Number(financier.pending.overdue))} vencido` : `${financier.pending.payments} ${financier.pending.payments === 1 ? "venta" : "ventas"}`}
          {financier.pending.payments > 0 && <Icon name="chevron" />}
        </span>
      </button>

      {financier.notes && <p className="financier-card__notes">{financier.notes}</p>}

      <footer className="financier-card__actions">
        <Button variant="outline" icon="edit" onClick={() => onEdit(financier)}>
          Editar
        </Button>
        <Button variant="outline" icon={financier.isactive ? "lock" : "check"} onClick={() => onToggle(financier)}>
          {financier.isactive ? "Desactivar" : "Activar"}
        </Button>
      </footer>
    </article>
  );
};

/** Marcar consignado: la fecha y la referencia de la consignación. */
const SettleModal = ({ open, rows, onClose, onDone }) => {
  const toast = useToast();
  const [day, setDay] = useState(todayInColombia());
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const net = rows.reduce((sum, row) => sum + Math.round(Number(row.net) * 100), 0);

  useEffect(() => {
    if (!open) return;
    setDay(todayInColombia());
    setReference("");
    setError("");
  }, [open]);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await settlePayments({ ids: rows.map((row) => row.id), settledat: day, ...(reference.trim() && { reference: reference.trim() }) });
      toast.success(result.message);
      onDone();
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo marcar."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} icon="check" title="Marcar como consignado" subtitle={`${rows.length} ${rows.length === 1 ? "venta" : "ventas"} · ${formatCurrency(net / 100)}`} onClose={onClose} busy={busy}>
      <FormLayout onSubmit={submit} error={error}>
        <p className="financier-settle__lead">La financiera ya le pagó a la tienda. Queda quién lo marcó y cuándo; si fue un error, se deshace en «Consignados».</p>
        <div className="form-layout__row">
          <Field label="Fecha de la consignación" type="date" required max={todayInColombia()} value={day} onChange={(event) => setDay(event.target.value)} />
          <Field label="Referencia" maxLength={100} placeholder="Opcional" value={reference} onChange={(event) => setReference(event.target.value)} />
        </div>
        <FormActions>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" icon="check" disabled={busy || !day}>
            {busy ? "Guardando…" : "Marcar consignado"}
          </Button>
        </FormActions>
      </FormLayout>
    </Modal>
  );
};

/** Lo que tienen por consignar las financieras (y lo ya consignado). */
const PaymentsPanel = ({ financiers, method, setMethod, onChanged }) => {
  const toast = useToast();
  const [status, setStatus] = useState("pendiente");
  const [query, setQuery] = useState("");
  const [data, setData] = useState({ items: [], totals: { lent: 0, fee: 0, net: 0 }, total: 0, loading: true, error: "" });
  const [chosen, setChosen] = useState([]);
  const [settling, setSettling] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setChosen([]);
    const timer = setTimeout(async () => {
      try {
        const result = await listFinancierPayments({ status, ...(method && { method }), ...(query.trim() && { search: query.trim() }) });
        if (active) setData({ ...result, loading: false, error: "" });
      } catch (err) {
        if (active) setData((current) => ({ ...current, loading: false, error: getErrorMessage(err, "No se pudo cargar.") }));
      }
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [status, method, query, reload]);

  const refresh = () => {
    setReload((value) => value + 1);
    onChanged();
  };
  const undo = async (row) => {
    try {
      toast.success((await unsettlePayment(row.id)).message);
      refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo deshacer."));
    }
  };
  const open = status !== "consignado";
  const allChosen = data.items.length > 0 && chosen.length === data.items.length;
  const chosenRows = data.items.filter((row) => chosen.includes(row.id));

  return (
    <div className="list-page__card">
      <div className="financier-tabs" role="tablist" aria-label="Estado">
        {STATUSES.map((item) => (
          <button key={item.value} type="button" role="tab" aria-selected={status === item.value} className={`financier-tab ${status === item.value ? "is-on" : ""}`.trim()} onClick={() => setStatus(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="list-page__bar">
        <div className="list-page__search">
          <SearchInput label="Buscar" placeholder="Venta, cliente o referencia" value={query} onChange={setQuery} />
        </div>
        <Select
          className="list-page__filter"
          label="Financiera"
          value={method}
          onChange={(event) => setMethod(event.target.value)}
          options={[{ value: "", label: "Todas" }, ...financiers.map((item) => ({ value: item.code, label: item.name }))]}
        />
      </div>

      <div className="financier-totals">
        <span>
          <small>{open ? "Prestado" : "Prestó"}</small>
          <strong>{formatCurrency(Number(data.totals.lent))}</strong>
        </span>
        <span>
          <small>Comisión</small>
          <strong>− {formatCurrency(Number(data.totals.fee))}</strong>
        </span>
        <span className="financier-totals__net">
          <small>{open ? "Le deben a la tienda" : "Consignado"}</small>
          <strong>{formatCurrency(Number(data.totals.net))}</strong>
        </span>
        {open && (
          <Button icon="check" disabled={chosen.length === 0} onClick={() => setSettling(true)}>
            Marcar consignado{chosen.length > 0 ? ` (${chosen.length})` : ""}
          </Button>
        )}
      </div>

      {data.loading ? (
        <p className="list-page__subtitle" role="status">
          Cargando…
        </p>
      ) : data.error ? (
        <StateMessage tone="error" icon="alert" title="No pudimos cargar" text={data.error} />
      ) : data.items.length === 0 ? (
        <StateMessage icon="check" title={status === "consignado" ? "Nada consignado aquí" : status === "vencido" ? "Nada vencido" : "Nada por recibir"} text="Las ventas por financiera aparecen aquí hasta que se marquen como consignadas." />
      ) : (
        <div className="financier-table__wrap">
          <table className="financier-table">
            <thead>
              <tr>
                {open && (
                  <th>
                    <input type="checkbox" aria-label="Elegir todas" checked={allChosen} onChange={() => setChosen(allChosen ? [] : data.items.map((row) => row.id))} />
                  </th>
                )}
                <th>Venta</th>
                <th>Financiera</th>
                <th>Cliente</th>
                <th className="is-number">Prestó</th>
                <th className="is-number">Comisión</th>
                <th className="is-number">Llega</th>
                <th>{open ? "Consigna hasta" : "Consignado"}</th>
                {!open && <th />}
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id} className={row.overdue ? "is-late" : ""}>
                  {open && (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Elegir ${row.sale.number}`}
                        checked={chosen.includes(row.id)}
                        onChange={() => setChosen(chosen.includes(row.id) ? chosen.filter((id) => id !== row.id) : [...chosen, row.id])}
                      />
                    </td>
                  )}
                  <td>
                    <strong>{row.sale.number}</strong>
                    {/* Fase 87.4: la plata de una venta Claro es de Claro */}
                    {row.sale.claro && <span className="financier-claro-tag">Claro</span>}
                    <small>
                      {saleDay(row.sale.createdat)} · {row.sale.branch}
                    </small>
                  </td>
                  <td>
                    {row.financier}
                    {row.reference && <small>Ref. {row.reference}</small>}
                  </td>
                  <td>{row.customer?.name ?? "—"}</td>
                  <td className="is-number">{formatCurrency(Number(row.amount))}</td>
                  <td className="is-number">− {formatCurrency(Number(row.fee))}</td>
                  <td className="is-number">
                    <strong>{formatCurrency(Number(row.net))}</strong>
                  </td>
                  <td>
                    {open ? (
                      <span className={row.overdue ? "financier-due is-late" : "financier-due"}>
                        {row.overdue && <Icon name="alert" />}
                        {shortDay(row.due)}
                      </span>
                    ) : (
                      <>
                        {shortDay(row.settledat)}
                        <small>{[row.settledref && `Ref. ${row.settledref}`, row.settledby].filter(Boolean).join(" · ")}</small>
                      </>
                    )}
                  </td>
                  {!open && (
                    <td>
                      <Button variant="outline" icon="undo" onClick={() => undo(row)}>
                        Deshacer
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {data.total > data.items.length && <p className="list-page__subtitle">Se muestran {data.items.length} de {data.total}: busca o filtra por financiera para ver el resto.</p>}
        </div>
      )}

      <SettleModal
        open={settling}
        rows={chosenRows}
        onClose={() => setSettling(false)}
        onDone={() => {
          setSettling(false);
          refresh();
        }}
      />
    </div>
  );
};

/**
 * Ventas → Financieras (Fase 85): Addi, Sistecrédito… se crean aquí con sus reglas (recargo según cuotas, cuota inicial
 * mínima, comisión a la tienda y días para consignar). Al vender se aplican solas. Abajo, lo que tienen por consignar.
 */
const FinanciersPage = () => {
  const toast = useToast();
  const [data, setData] = useState({ items: [], loading: true, error: "" });
  const [form, setForm] = useState({ open: false, financier: null });
  const [tab, setTab] = useState("financieras");
  const [method, setMethod] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await listFinanciers();
      // Las activas primero
      setData({ items: [...result.items].sort((x, y) => Number(y.isactive) - Number(x.isactive)), loading: false, error: "" });
    } catch (err) {
      setData((current) => ({ ...current, loading: false, error: getErrorMessage(err, "No se pudieron cargar las financieras.") }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (financier) => {
    try {
      const result = await saveFinancier(financier.id, { isactive: !financier.isactive });
      toast.success(financier.isactive ? `${financier.name} ya no sale para vender.` : result.message);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo cambiar."));
    }
  };

  const owed = data.items.reduce((sum, item) => sum + Math.round(Number(item.pending.net) * 100), 0);
  const late = data.items.reduce((sum, item) => sum + Math.round(Number(item.pending.overdue) * 100), 0);

  return (
    <section className="list-page financiers-page">
      <header className="list-page__header">
        <div>
          <h1 className="list-page__title">Financieras</h1>
          <p className="list-page__subtitle">Addi, Sistecrédito y las demás: lo que paga el cliente, lo que cobran a la tienda y lo que falta que consignen.</p>
        </div>
        <Button className="list-page__add" icon="plus" onClick={() => setForm({ open: true, financier: null })}>
          Nueva financiera
        </Button>
      </header>

      <div className="financier-tabs financier-tabs--page" role="tablist" aria-label="Secciones">
        <button type="button" role="tab" aria-selected={tab === "financieras"} className={`financier-tab ${tab === "financieras" ? "is-on" : ""}`.trim()} onClick={() => setTab("financieras")}>
          <Icon name="wallet" /> Financieras <strong>{data.items.length}</strong>
        </button>
        <button type="button" role="tab" aria-selected={tab === "por-recibir"} className={`financier-tab ${tab === "por-recibir" ? "is-on" : ""} ${late > 0 ? "is-late" : ""}`.trim()} onClick={() => setTab("por-recibir")}>
          <Icon name="clock" /> Por recibir <strong>{formatCurrency(owed / 100)}</strong>
        </button>
      </div>

      {tab === "financieras" ? (
        data.loading ? (
          <p className="list-page__subtitle" role="status">
            Cargando financieras…
          </p>
        ) : data.error ? (
          <StateMessage tone="error" icon="alert" title="No pudimos cargar las financieras" text={data.error}>
            <Button variant="outline" icon="refresh" onClick={load}>
              Reintentar
            </Button>
          </StateMessage>
        ) : data.items.length === 0 ? (
          <StateMessage icon="wallet" title="Todavía no hay financieras" text="Crea la primera: por ejemplo Addi, con su recargo, la cuota inicial y la comisión que cobra.">
            <Button icon="plus" onClick={() => setForm({ open: true, financier: null })}>
              Nueva financiera
            </Button>
          </StateMessage>
        ) : (
          <div className="financier-grid">
            {data.items.map((financier, index) => (
              <FinancierCard
                key={financier.id}
                financier={financier}
                index={index}
                onEdit={(item) => setForm({ open: true, financier: item })}
                onToggle={toggle}
                onPending={(item) => {
                  setMethod(item.code);
                  setTab("por-recibir");
                }}
              />
            ))}
          </div>
        )
      ) : (
        <PaymentsPanel financiers={data.items} method={method} setMethod={setMethod} onChanged={load} />
      )}

      <FinancierFormModal
        open={form.open}
        financier={form.financier}
        onClose={() => setForm({ open: false, financier: null })}
        onSaved={(result) => {
          toast.success(result.message);
          setForm({ open: false, financier: null });
          load();
        }}
      />
    </section>
  );
};

export default FinanciersPage;
