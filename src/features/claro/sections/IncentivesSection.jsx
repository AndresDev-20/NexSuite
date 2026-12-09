import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import Modal from "../../../components/feadback/Modal/Modal";
import ConfirmDialog from "../../../components/feadback/ConfirmDialog/ConfirmDialog";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import DataTable from "../../../components/tables/DataTable/DataTable";
import { RowAction, RowActions } from "../../../components/tables/RowActions/RowActions";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency, toNumber } from "../../../utils/money";
import { todayInColombia } from "../../../utils/dates";
import { claroApi } from "../claroApi";
import useLoad from "../useLoad";
import SectionState from "./SectionState";

const MONTH_NAMES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const monthLabel = (month) => {
  const [year, number] = month.split("-");
  return `${MONTH_NAMES[Number(number) - 1]} de ${year}`;
};
const nextMonth = (month) => {
  const [year, number] = month.split("-").map(Number);
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, "0")}`;
};

const IncentiveForm = ({ initial, onSubmit, onClose }) => {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const autoTotal = toNumber(form.base) + toNumber(form.extra);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit({
        month: form.month,
        brand: form.brand,
        series: form.series || null,
        reference: form.reference,
        base: toNumber(form.base),
        extra: toNumber(form.extra),
        total: form.total === "" ? null : toNumber(form.total),
        promoter: toNumber(form.promoter),
        notes: form.notes || null,
      });
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar el incentivo."));
      setBusy(false);
    }
  };

  return (
    <form className="claro-form" onSubmit={submit}>
      <div className="claro-form__grid">
        <Field label="Mes" type="month" required value={form.month} onChange={set("month")} />
        <Field label="Marca" required value={form.brand} onChange={set("brand")} data-autofocus />
        <Field label="Serie" value={form.series} onChange={set("series")} />
        <Field className="claro-form__wide" label="Referencia exacta" required value={form.reference} onChange={set("reference")} hint="Debe escribirse igual que en el producto Claro." />
        <Field label="Incentivo base" prefix="$" inputMode="decimal" value={form.base} onChange={set("base")} />
        <Field label="Extra por target" prefix="$" inputMode="decimal" value={form.extra} onChange={set("extra")} />
        <Field label="Total que se cuenta" prefix="$" inputMode="decimal" value={form.total} onChange={set("total")} hint={`Vacío: base + extra = ${formatCurrency(autoTotal)}.`} />
        <Field label="Incentivo promotor" prefix="$" inputMode="decimal" value={form.promoter} onChange={set("promoter")} hint="Lo que la marca da para el vendedor." />
        <Field className="claro-form__wide" label="Notas" value={form.notes} onChange={set("notes")} />
      </div>
      {error && (
        <p className="claro-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="claro-form__actions">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
};

const IncentivesSection = ({ canManage }) => {
  const toast = useToast();
  const thisMonth = todayInColombia().slice(0, 7);
  const months = useLoad(() => claroApi.incentiveMonths(), [], "No se pudieron cargar los meses.");
  const [chosenMonth, setMonth] = useState("");
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [copying, setCopying] = useState(false);

  // Sin elegir: el mes actual si tiene incentivos; si no, el más reciente
  const month = chosenMonth || (months.data ? (months.data.includes(thisMonth) ? thisMonth : months.data[0] ?? thisMonth) : "");

  const list = useLoad(() => (month ? claroApi.incentives({ month }) : Promise.resolve([])), [month], "No se pudieron cargar los incentivos.");

  if (!months.data) return <SectionState loading={months.loading} error={months.error} onRetry={months.reload} label="lista de incentivos" />;

  const monthOptions = [...new Set([thisMonth, ...months.data])].sort().reverse().map((value) => ({ value, label: monthLabel(value) }));
  const refresh = () => {
    months.reload({ silent: true });
    list.reload({ silent: true });
  };

  const save = async (body) => {
    if (editing.id) await claroApi.updateIncentive(editing.id, body);
    else await claroApi.createIncentive(body);
    toast.success("Incentivo guardado.");
    setEditing(null);
    setMonth(body.month);
    refresh();
  };

  const copy = async () => {
    try {
      const result = await claroApi.copyIncentives({ from: month, to: nextMonth(month) });
      toast.success(`${result.count} incentivos copiados a ${monthLabel(result.month)}.`);
      setMonth(result.month);
      refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudieron copiar."));
    } finally {
      setCopying(false);
    }
  };

  const brands = [...new Set((list.data ?? []).map((row) => row.brand))];
  const columns = [
    {
      key: "reference",
      header: "Referencia",
      primary: true,
      render: (row) => (
        <span className="claro-cell">
          <strong>{row.reference}</strong>
          {row.series && <small>{row.series}</small>}
        </span>
      ),
    },
    { key: "base", header: "Base", align: "end", render: (row) => formatCurrency(row.base) },
    { key: "extra", header: "Extra por target", align: "end", render: (row) => (toNumber(row.extra) ? formatCurrency(row.extra) : "—") },
    { key: "total", header: "Total", align: "end", render: (row) => <strong>{formatCurrency(row.total)}</strong> },
    { key: "promoter", header: "Promotor", align: "end", render: (row) => (toNumber(row.promoter) ? formatCurrency(row.promoter) : "—") },
  ];

  const blank = { month: month || thisMonth, brand: "", series: "", reference: "", base: "", extra: "", total: "", promoter: "", notes: "" };
  const toForm = (row) => ({
    ...row,
    series: row.series ?? "",
    base: String(toNumber(row.base)),
    extra: String(toNumber(row.extra)),
    total: String(toNumber(row.total)),
    promoter: String(toNumber(row.promoter)),
    notes: row.notes ?? "",
  });

  return (
    <div className="claro-stack">
      <p className="claro-intro">
        Lo que paga cada <strong>marca</strong> por equipo vendido, aparte de Claro. Se busca por la <strong>referencia exacta</strong> y vale solo para su mes.
        En HONOR el <strong>total</strong> ya incluye el extra por target.
      </p>
      <div className="claro-toolbar">
        <Select label="Mes" options={monthOptions} value={month} onChange={(event) => setMonth(event.target.value)} />
        {canManage && (
          <>
            <Button variant="outline" icon="refresh" disabled={!list.data?.length} onClick={() => setCopying(true)}>
              Copiar a {month ? monthLabel(nextMonth(month)) : "el mes siguiente"}
            </Button>
            <Button className="claro-toolbar__add" icon="plus" onClick={() => setEditing(blank)}>
              Nuevo incentivo
            </Button>
          </>
        )}
      </div>

      {!list.data ? (
        <SectionState loading={list.loading} error={list.error} onRetry={list.reload} label="lista de incentivos" />
      ) : list.data.length === 0 ? (
        <StateMessage icon="sparkles" title={`Sin incentivos en ${month ? monthLabel(month) : "este mes"}`} text="Cuando la marca mande su tabla del mes, cárgala aquí o copia la del mes anterior si sigue igual." />
      ) : (
        brands.map((brand) => (
          <article className="claro-panel" key={brand}>
            <h2 className="claro-panel__title">{brand}</h2>
            <DataTable
              caption={`Incentivos ${brand}`}
              columns={columns}
              rows={list.data.filter((row) => row.brand === brand)}
              getRowKey={(row) => row.id}
              renderActions={
                canManage
                  ? (row) => (
                      <RowActions>
                        <RowAction icon="edit" label={`Editar ${row.reference}`} onClick={() => setEditing(toForm(row))} />
                        <RowAction icon="trash" tone="danger" label={`Eliminar ${row.reference}`} onClick={() => setRemoving(row)} />
                      </RowActions>
                    )
                  : undefined
              }
            />
          </article>
        ))
      )}

      <Modal open={Boolean(editing)} title={editing?.id ? "Editar incentivo" : "Nuevo incentivo de marca"} icon="sparkles" size="wide" onClose={() => setEditing(null)}>
        {editing && <IncentiveForm initial={editing} onSubmit={save} onClose={() => setEditing(null)} />}
      </Modal>

      <ConfirmDialog
        open={Boolean(removing)}
        title="Eliminar incentivo"
        message={removing ? `¿Eliminar el incentivo de ${removing.reference} (${monthLabel(removing.month)})?` : ""}
        detail="Las ventas ya hechas conservan lo que se calculó."
        onConfirm={async () => {
          await claroApi.deleteIncentive(removing.id);
          toast.success("Incentivo eliminado.");
          setRemoving(null);
          refresh();
        }}
        onClose={() => setRemoving(null)}
      />

      <ConfirmDialog
        open={copying}
        title="Copiar incentivos"
        message={month ? `¿Copiar los ${list.data?.length ?? 0} incentivos de ${monthLabel(month)} a ${monthLabel(nextMonth(month))}?` : ""}
        detail="Úsalo solo si la marca confirmó que siguen iguales. Después puedes editarlos."
        confirmLabel="Copiar"
        confirmIcon="check"
        confirmVariant="primary"
        onConfirm={copy}
        onClose={() => setCopying(false)}
      />
    </div>
  );
};

export default IncentivesSection;
