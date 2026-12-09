import { useSyncExternalStore } from "react";
import "./claroTheme.css";
import "./claroMark.css";

/*
 * La marca de Claro en todo el módulo (Fase 68). Mientras no esté el logo oficial muestra «Claro» con los colores de
 * la marca; para usar el logo, pon el archivo que entrega Claro en public/marca/claro-logo.png (fondo transparente)
 * y aparece solo en el banner, el buscador, la caja, los pedidos y Vender.
 */
const LOGO = "/marca/claro-logo.png";
let logoState = null; // null = probando, true = hay logo, false = no hay
const listeners = new Set();

const probe = () => {
  if (logoState !== null || typeof Image === "undefined") return;
  logoState = "loading";
  const image = new Image();
  image.onload = () => {
    logoState = true;
    listeners.forEach((listener) => listener());
  };
  image.onerror = () => {
    logoState = false;
    listeners.forEach((listener) => listener());
  };
  image.src = LOGO;
};

const useLogo = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      probe();
      return () => listeners.delete(listener);
    },
    () => logoState === true
  );

/** size: xs | sm | md | lg · tone: red (fondo rojo) | white (fondo blanco, para encima del rojo) */
const ClaroMark = ({ size = "sm", tone = "red", className = "" }) => {
  const hasLogo = useLogo();
  return (
    <span className={`claro-mark claro-mark--${size} claro-mark--${tone} ${hasLogo ? "claro-mark--logo" : ""} ${className}`.trim()} aria-hidden="true">
      {hasLogo ? <img src={LOGO} alt="" /> : <span className="claro-mark__word">Claro</span>}
    </span>
  );
};

export default ClaroMark;
