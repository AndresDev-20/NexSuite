import ClaroMark from "../ClaroMark";
import "./claroSellButton.css";

/**
 * «Venta por Claro» en Vender y en Pedido a caja (Fase 68). Rojo con el logo blanco; prendido (modo Claro), blanco con
 * el logo rojo. Mientras el acceso para vender está cerrado (Claro → Ajustes) lleva la etiqueta «Pronto».
 * waiting: la otra venta que quedó en espera (lo de Claro va aparte).
 */
const ClaroSellButton = ({ on = false, soon = false, waiting = 0, waitingTitle, title, label, onClick }) => (
  <button
    type="button"
    className={`claro-sell ${on ? "claro-sell--on" : ""}`.trim()}
    aria-pressed={on}
    aria-label={label}
    title={title}
    onClick={onClick}
  >
    <span className="claro-sell__shine" aria-hidden="true" />
    <span className="claro-sell__text">Venta por</span>
    <ClaroMark size="sm" tone={on ? "white" : "red"} className="claro-sell__logo" />
    {soon && <span className="claro-sell__soon">Pronto</span>}
    {waiting > 0 && (
      <span className="claro-sell__badge" title={waitingTitle}>
        {waiting}
      </span>
    )}
  </button>
);

export default ClaroSellButton;
