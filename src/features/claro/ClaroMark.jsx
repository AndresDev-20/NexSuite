import "./claroTheme.css";
import "./claroMark.css";

/*
 * La marca de Claro en todo el módulo (Fase 68): el logo oficial de claro.com.co (vector, en public/marca).
 * Sobre rojo va el logo blanco; sobre blanco, el rojo.
 */
const LOGOS = {
  red: "/marca/claro-logo-blanco.svg",
  white: "/marca/claro-logo-rojo.svg",
};

/** size: xs | sm | md | lg · tone: red (ficha roja, logo blanco) | white (ficha blanca, logo rojo) */
const ClaroMark = ({ size = "sm", tone = "red", className = "" }) => (
  <span className={`claro-mark claro-mark--${size} claro-mark--${tone} ${className}`.trim()} aria-hidden="true">
    <img src={LOGOS[tone] ?? LOGOS.red} alt="" draggable="false" />
  </span>
);

export default ClaroMark;
