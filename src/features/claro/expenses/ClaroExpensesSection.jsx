import { useEffect, useMemo, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import SearchInput from "../../../components/forms/SearchInput/SearchInput";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import DataTable from "../../../components/tables/DataTable/DataTable";
import Pagination from "../../../components/tables/Pagination/Pagination";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import usePermissions from "../../auth/usePermissions";
import useActiveBranch from "../../branches/useActiveBranch";
import { formatDay } from "../../purchases/orders/orderOptions";
import { PERIODS, periodRange } from "../../sales/reports/useSalesReport";
import { todayInColombia } from "../../../utils/dates";
import { formatCurrency } from "../../../utils/money";
import ExpenseDetailModal from "../../expenses/ExpenseDetailModal";
import ExpenseFormModal from "../../expenses/ExpenseFormModal";
import { EXPENSE_METHODS, getExpenseMethodLabel, useExpenseCategories, useExpenses } from "../../expenses/useExpenses";
import ClaroLoader from "../ClaroLoader";
import "../../../styles/sheet.css";
import "../../expenses/expenses.css";

const PATH = "/claro/expenses";
const PAGE_SIZE = 25;
const STATUS_OPTIONS = [
  { value: "vigente", label: "Vigentes" },
  { value: "anulado", label: "Anulados" },
];
const methodLabel = (value) => (value === "efectivo_caja" ? "Caja Claro" : getExpenseMethodLabel(value));

const columns = [
  {
    key: "expense",
    header: "Gasto",
    primary: true,
    render: (expense) => (
      <div className="expense-cell">
        <strong className={expense.status === "anulado" ? "expense-cell--cancelled" : undefined}>{expense.description}</strong>
        <span>
          <span className="sheet__mono">{expense.number}</span> · {formatDay(expense.date)}
          {expense.status === "anulado" && <span className="expense-status expense-status--anulado">Anulado</span>}
        </span>
      </div>
    ),
  },
  {
    key: "category",
    header: "Categoría",
    render: (expense) => (
      <div className="expense-cell">
        <span>{expense.categoryName}</span>
        <span>{expense.branchName}</span>
      </div>
    ),
  },
  {
    key: "method",
    header: "Pago",
    render: (expense) => (
      <div className="expense-cell">
        <span>{methodLabel(expense.method)}</span>
        <span>{expense.registerName || expense.payee || " "}</span>
      </div>
    ),
  },
  {
    key: "amount",
    header: "Valor",
    render: (expense) => <span className={`expense-money ${expense.status === "anulado" ? "expense-cell--cancelled" : ""}`.trim()}>{formatCurrency(expense.amount)}</span>,
  },
];

/**
 * Gastos Claro (Fase 68): lo que sale por Claro (volantes, domicilios de equipos, recargas de prueba…). Número GC-,
 * aparte de los Gastos de la tienda; sale de la Caja Claro o por fuera, se anula con motivo (el efectivo vuelve a la
 * Caja Claro) y resta en la ganancia Claro. Solo con el permiso «Gastos Claro».
 */
const ClaroExpensesSection = () => {
  const { items, total, page, pages, summary, loading, error, getExpenses, getExpense, createExpense, cancelExpense } = useExpenses(PATH);
  const { categories, getCategories } = useExpenseCategories(`${PATH}/categories`);
  const { status: branchStatus, branches, activeBranchId, activeBranch } = useActiveBranch();
  const { can } = usePermissions();
  const toast = useToast();
  const today = todayInColombia();
  const canGeneral = can("branches.all-access");

  const [range, setRange] = useState(() => periodRange("mes", today));
  const [filters, setFilters] = useState({ idcategory: "", method: "", status: "vigente" });
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState(null);
  // El gasto recién registrado se abre con su comprobante (tirilla y carta)
  const [justCreated, setJustCreated] = useState(null);

  useEffect(() => {
    getCategories();
  }, [getCategories]);

  // La búsqueda espera a que se deje de escribir
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const params = useMemo(
    () => ({
      from: range.from,
      to: range.to,
      ...(activeBranchId && { idbranch: activeBranchId }),
      ...(filters.idcategory && { idcategory: filters.idcategory }),
      ...(filters.method && { method: filters.method }),
      ...(filters.status && { status: filters.status }),
      ...(search && { search }),
      page: currentPage,
      limit: PAGE_SIZE,
    }),
    [range, filters, activeBranchId, search, currentPage]
  );

  useEffect(() => {
    if (branchStatus === "ready") getExpenses(params);
  }, [params, getExpenses, branchStatus]);

  const setFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setCurrentPage(1);
  };
  const changeRange = (next) => {
    setRange(next);
    setCurrentPage(1);
  };
  const period = PERIODS.find((item) => {
    const candidate = periodRange(item.value, today);
    return candidate.from === range.from && candidate.to === range.to;
  })?.value;

  const handleCreate = async (payload) => {
    const { expense, message } = await createExpense(payload);
    setCreating(false);
    toast.success(message ?? "Gasto Claro registrado.");
    setJustCreated(expense);
    setViewing(expense.id);
  };

  const renderBody = () => {
    if (loading && items.length === 0) return <ClaroLoader text="Cargando los gastos Claro…" />;
    if (error) {
      return (
        <StateMessage tone="error" icon="alert" title="No pudimos cargar los gastos Claro" text={error}>
          <Button variant="outline" icon="refresh" onClick={() => getExpenses(params)}>
            Reintentar
          </Button>
        </StateMessage>
      );
    }
    if (items.length === 0) {
      return (
        <StateMessage icon="wallet" title="No hay gastos Claro" text="No hay gastos Claro con esos filtros en el periodo.">
          <Button icon="plus" onClick={() => setCreating(true)}>
            Registrar gasto Claro
          </Button>
        </StateMessage>
      );
    }
    return (
      <div className={loading ? "claro-loading" : undefined}>
        <DataTable
          caption="Gastos Claro"
          columns={columns}
          rows={items}
          getRowKey={(expense) => expense.id}
          renderActions={(expense) => (
            <RowActions>
              <RowAction icon="eye" label={`Ver ${expense.number}`} onClick={() => setViewing(expense.id)} />
            </RowActions>
          )}
        />
        <Pagination page={page} pages={pages} total={total} label="gastos" disabled={loading} onChange={setCurrentPage} />
      </div>
    );
  };

  return (
    <>
      <div className="claro-expenses__head">
        <dl className="claro-kpis claro-expenses__kpi">
          <div>
            <dt>{filters.status === "anulado" ? "Anulados" : "Gastado por Claro"}</dt>
            <dd>{formatCurrency(summary.amount)}</dd>
            <span className="claro-expenses__count">
              {summary.count} {summary.count === 1 ? "gasto" : "gastos"}
              {activeBranch ? ` de ${activeBranch.name}` : ""} · restan en la ganancia Claro
            </span>
          </div>
        </dl>
        <Button className="claro-toolbar__add" icon="plus" onClick={() => setCreating(true)}>
          Registrar gasto
        </Button>
      </div>

      <div className="claro-expenses__filters">
        <div className="sheet__chips" role="group" aria-label="Periodo">
          {PERIODS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`sheet__chip ${period === item.value ? "sheet__chip--on" : ""}`.trim()}
              aria-pressed={period === item.value}
              onClick={() => changeRange(periodRange(item.value, today))}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="expenses-filters__grid">
          <SearchInput value={query} onChange={setQuery} placeholder="GC-…, descripción, a quién, factura…" />
          <Select
            label="Categoría"
            placeholder="Todas"
            options={categories.map((category) => ({ value: String(category.id), label: category.name }))}
            value={filters.idcategory}
            onChange={(event) => setFilter("idcategory", event.target.value)}
          />
          <Select
            label="Medio"
            placeholder="Todos"
            options={EXPENSE_METHODS.map((method) => ({ value: method.value, label: methodLabel(method.value) }))}
            value={filters.method}
            onChange={(event) => setFilter("method", event.target.value)}
          />
          <Select label="Estado" placeholder="Todos" options={STATUS_OPTIONS} value={filters.status} onChange={(event) => setFilter("status", event.target.value)} />
          <Field label="Desde" type="date" max={range.to} value={range.from} onChange={(event) => event.target.value && changeRange({ from: event.target.value, to: range.to })} />
          <Field label="Hasta" type="date" min={range.from} max={today} value={range.to} onChange={(event) => event.target.value && changeRange({ from: range.from, to: event.target.value })} />
        </div>
      </div>

      {renderBody()}

      <ExpenseFormModal
        open={creating}
        claro
        branches={branches}
        defaultBranchId={activeBranchId}
        canGeneral={canGeneral}
        categories={categories}
        thirdParties={[]}
        onClose={() => setCreating(false)}
        onSubmit={handleCreate}
      />
      <ExpenseDetailModal
        id={viewing}
        initial={justCreated?.id === viewing ? justCreated : null}
        getExpense={getExpense}
        canCancel
        onCancelExpense={cancelExpense}
        onClose={() => {
          setViewing(null);
          setJustCreated(null);
        }}
      />
    </>
  );
};

export default ClaroExpensesSection;
