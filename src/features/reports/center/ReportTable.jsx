import BalanceTable from "../../sales/BalancePage/BalanceTable";
import { formatValue, isNumeric } from "./reportFormat";

/** Tabla del formato único: búsqueda, orden, páginas y la fila de totales. */
/* Fase 66: también la usan los libros contables (features/accounting). */
const ReportTable = ({ table }) => {
  const [first] = table.columns;
  const columns = table.columns.map((column, index) => ({
    key: column.key,
    header: column.title,
    primary: index === 0,
    ...(isNumeric(column.format) && { align: "end" }),
    render: (row) => {
      const negative = column.format === "money" && Number(row[column.key]) < 0;
      return <span className={`report-cell ${isNumeric(column.format) ? "report-cell--number" : ""} ${negative ? "report-cell--negative" : ""}`.replace(/\s+/g, " ").trim()}>{formatValue(row[column.key], column.format)}</span>;
    },
    ...((isNumeric(column.format) || column.format === "date") && {
      sortValue: (row) => (column.format === "date" ? String(row[column.key] ?? "") : Number(row[column.key]) || 0),
    }),
  }));
  const textColumns = table.columns.filter((column) => column.format === "text");
  const rows = table.rows.map((row, index) => ({ ...row, __key: index }));

  // Totales: los del servidor con todas las filas; con una búsqueda, la suma de las que quedan
  const totals = (filtered) => {
    if (!table.totals) return [];
    const source =
      filtered.length === rows.length
        ? table.totals
        : Object.fromEntries(table.columns.map((column) => [column.key, ["money", "number"].includes(column.format) && table.totals[column.key] !== null ? filtered.reduce((sum, row) => sum + (Number(row[column.key]) || 0), 0) : null]));
    return table.columns
      .slice(1)
      .filter((column) => source[column.key] !== null && source[column.key] !== undefined)
      .map((column) => ({ label: column.title, value: formatValue(source[column.key], column.format) }));
  };

  return (
    <BalanceTable
      key={table.key}
      caption={table.title}
      label="filas"
      rows={rows}
      getRowKey={(row) => row.__key}
      keepOrderLabel="Como viene en el informe"
      searchText={textColumns.length > 0 ? (row) => textColumns.map((column) => row[column.key] ?? "").join(" ") : undefined}
      columns={columns}
      emptyText={first ? "No hay datos en este periodo." : ""}
      totals={table.totals ? totals : undefined}
    />
  );
};

export default ReportTable;
