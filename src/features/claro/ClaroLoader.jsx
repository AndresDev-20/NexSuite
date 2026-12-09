import "./claroLoader.css";
import ClaroMark from "./ClaroMark";

/**
 * Pantalla de carga del módulo Claro: el sello rojo con ondas de señal que se expanden y tres barras de
 * cobertura que se llenan. overlay: cubre su contenedor (al guardar). Respeta «menos animación».
 */
const ClaroLoader = ({ text = "Cargando Claro…", overlay = false, compact = false }) => (
  <div className={`claro-loader ${overlay ? "claro-loader--overlay" : ""} ${compact ? "claro-loader--compact" : ""}`.trim()} role="status" aria-live="polite">
    <div className="claro-loader__mark" aria-hidden="true">
      <span className="claro-loader__wave" />
      <span className="claro-loader__wave claro-loader__wave--2" />
      <span className="claro-loader__wave claro-loader__wave--3" />
      <ClaroMark size="lg" />
    </div>
    <div className="claro-loader__bars" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </div>
    <p className="claro-loader__text">{text}</p>
  </div>
);

export default ClaroLoader;
