import "../../../styles/resultsScroll.css";

// Desde cuántos resultados ya no caben todos a la vista y se invita a deslizar
const SCROLL_HINT_FROM = 6;

/** «24 productos · desliza para ver todos», encima de la lista de un buscador de productos. */
const ResultsCount = ({ total, noun = ["producto", "productos"] }) => (
  <p className="results-scroll__count" aria-live="polite">
    <strong>{total}</strong>
    {total === 1 ? noun[0] : noun[1]}
    {total > SCROLL_HINT_FROM && " · desliza para ver todos"}
  </p>
);

export default ResultsCount;
