import { useEffect, useRef } from "react";
import "./claroSoon.css";

const SECONDS = 5;

// Lo que ya está listo y lo que se está programando
const STEPS = [
  { label: "Inventario Claro", done: true },
  { label: "Caja Claro", done: true },
  { label: "Venta por Claro", done: false },
];

// Líneas de código que se van escribiendo en la pantalla: [sangría, [ancho, color]…]
const CODE = [
  [0, [18, "kw"], [34, "fn"], [10, "tx"]],
  [8, [22, "st"], [40, "tx"]],
  [8, [14, "kw"], [30, "nu"], [24, "tx"]],
  [16, [46, "fn"], [18, "st"]],
  [8, [28, "tx"], [26, "kw"]],
  [0, [10, "tx"]],
];

/** La escena: una persona programando el módulo de Claro en su escritorio (dibujo propio, sin imágenes de afuera). */
const Scene = () => (
  <svg className="claro-soon__scene" viewBox="0 0 360 196" role="img" aria-label="Una persona programando el módulo de ventas de Claro">
    {/* Fichas que flotan: el código y el logo de Claro */}
    <g className="claro-soon__float claro-soon__float--a">
      <rect x="146" y="6" width="36" height="18" rx="9" className="cs-chip" />
      <text x="164" y="18.5" className="cs-chip__code" textAnchor="middle">
        {"</>"}
      </text>
    </g>
    <g className="claro-soon__float claro-soon__float--b">
      <rect x="262" y="4" width="72" height="24" rx="12" className="cs-chip" />
      <image href="/marca/claro-logo-rojo.svg" x="271" y="6.5" width="54" height="19.5" />
    </g>

    {/* Escritorio */}
    <rect x="128" y="140" width="214" height="7" rx="3.5" className="cs-desk" />
    <rect x="144" y="147" width="6" height="40" rx="2" className="cs-desk" />
    <rect x="320" y="147" width="6" height="40" rx="2" className="cs-desk" />
    <rect x="20" y="187" width="320" height="2" rx="1" className="cs-floor" />

    {/* Pantalla con el editor */}
    <rect x="170" y="32" width="150" height="92" rx="8" className="cs-monitor" />
    <rect x="176" y="38" width="138" height="80" rx="4" className="cs-editor" />
    <circle cx="183" cy="44" r="2" fill="#ff5f57" />
    <circle cx="190" cy="44" r="2" fill="#febc2e" />
    <circle cx="197" cy="44" r="2" fill="#28c840" />
    <text x="206" y="46.3" className="cs-tab">
      claro-ventas.js
    </text>
    {CODE.map(([indent, ...tokens], row) => {
      let x = 182 + indent;
      return (
        <g key={row} className="cs-line" style={{ "--row": row }}>
          {tokens.map(([width, kind], index) => {
            const rect = <rect key={index} x={x} y={54 + row * 9} width={width} height="4" rx="2" className={`cs-tok cs-tok--${kind}`} />;
            x += width + 3;
            return rect;
          })}
        </g>
      );
    })}
    <rect x="195" y="98" width="2" height="6" className="cs-cursor" />
    <rect x="236" y="124" width="18" height="10" className="cs-stand" />
    <rect x="226" y="134" width="38" height="6" rx="3" className="cs-stand" />
    <rect x="160" y="135" width="50" height="5" rx="2" className="cs-keyboard" />

    {/* Taza de café */}
    <g className="cs-mug">
      <path className="cs-steam" d="M297 120 q-4 -5 0 -10 q4 -5 0 -10" />
      <path className="cs-steam cs-steam--late" d="M303 121 q-4 -5 0 -10 q4 -5 0 -10" />
      <rect x="292" y="125" width="15" height="15" rx="3" className="cs-mug__body" />
      <path d="M307 129 h3 a4 4 0 0 1 0 8 h-3" className="cs-mug__handle" />
    </g>

    {/* Silla */}
    <rect x="60" y="100" width="9" height="56" rx="4.5" className="cs-chair" />
    <rect x="60" y="148" width="60" height="8" rx="4" className="cs-chair" />
    <rect x="88" y="156" width="5" height="24" className="cs-chair" />
    <rect x="72" y="180" width="38" height="5" rx="2.5" className="cs-chair" />

    {/* Persona */}
    <rect x="96" y="136" width="58" height="14" rx="7" className="cs-pants" />
    <rect x="140" y="140" width="13" height="44" rx="6.5" className="cs-pants" />
    <rect x="138" y="180" width="26" height="8" rx="4" className="cs-shoe" />
    <rect x="72" y="96" width="36" height="56" rx="15" className="cs-shirt" />
    <rect x="87" y="82" width="11" height="16" rx="3" className="cs-skin" />
    <circle cx="94" cy="70" r="17" className="cs-skin" />
    <path d="M77 71 C76 55 88 49 98 51 C109 53 113 61 111 69 C105 63 97 63 91 67 C86 70 81 73 77 71 Z" className="cs-hair" />
    <circle cx="89" cy="73" r="3.2" className="cs-ear" />
    <rect x="101" y="66" width="10" height="7" rx="2.5" className="cs-glasses" />
    <g className="cs-arm">
      <path d="M100 106 L121 125 L158 132" className="cs-sleeve" />
      <circle cx="160" cy="132" r="5" className="cs-skin cs-hand" />
    </g>
  </svg>
);

/** Aviso de 5 segundos al tocar «Venta por Claro» mientras el acceso para vender está cerrado (Claro → Ajustes). */
const ClaroSoon = ({ onDone }) => {
  // El punto de venta se vuelve a dibujar seguido: el reloj arranca una sola vez
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="claro-soon" role="status" aria-live="polite" onClick={onDone}>
      <div className="claro-soon__card" onClick={(event) => event.stopPropagation()}>
        <div className="claro-soon__stage">
          <Scene />
        </div>
        <ul className="claro-soon__steps">
          {STEPS.map((step, index) => (
            <li key={step.label} className={`claro-soon__step ${step.done ? "claro-soon__step--done" : ""}`.trim()} style={{ "--i": index }}>
              <span className="claro-soon__step-icon" aria-hidden="true" />
              {step.label}
              <span className="claro-soon__step-state">{step.done ? "Listo" : "Programando…"}</span>
            </li>
          ))}
        </ul>
        <strong className="claro-soon__title">Muy pronto</strong>
        <p className="claro-soon__text">Muy pronto estará activado el módulo de Claro para las ventas. Por favor, espera.</p>
        <button type="button" className="claro-soon__close" onClick={onDone}>
          Entendido
        </button>
        <span className="claro-soon__bar" style={{ "--seconds": `${SECONDS}s` }} aria-hidden="true" />
      </div>
    </div>
  );
};

export default ClaroSoon;
