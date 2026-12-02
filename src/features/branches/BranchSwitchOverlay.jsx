import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./branchSwitch.css";

// Tiempos de la pantalla (ms): carga → «Estás en…» → se va
const LOADING_MS = 950;
const READY_MS = 1900;
const LEAVE_MS = 380;
const SPARKS = 10;

const reducedMotion = () =>
  document.documentElement.dataset.motion === "reduced" || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** La tiendita: se dibuja mientras carga; al llegar baja el toldo, se prenden las ventanas y cae el pin. */
const StoreArt = () => (
  <svg className="branch-switch__art" viewBox="0 0 160 150" aria-hidden="true">
    <defs>
      <linearGradient id="branch-switch-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--branch-switch-wall-top)" />
        <stop offset="1" stopColor="var(--branch-switch-wall-bottom)" />
      </linearGradient>
      <linearGradient id="branch-switch-pin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f87171" />
        <stop offset="1" stopColor="#b91c1c" />
      </linearGradient>
    </defs>
    <ellipse className="branch-switch__shadow" cx="80" cy="138" rx="58" ry="6" />
    {/* La fachada */}
    <g className="branch-switch__building">
      <rect x="30" y="58" width="100" height="78" rx="6" fill="url(#branch-switch-wall)" />
      <rect className="branch-switch__outline" x="30" y="58" width="100" height="78" rx="6" pathLength="1" />
      <rect className="branch-switch__window" x="42" y="82" width="26" height="22" rx="4" />
      <rect className="branch-switch__window branch-switch__window--late" x="92" y="82" width="26" height="22" rx="4" />
      <path className="branch-switch__door" d="M70 136V108a10 10 0 0 1 20 0v28z" />
      <circle className="branch-switch__knob" cx="85" cy="122" r="1.6" />
    </g>
    {/* El toldo de rayas rojas y blancas, con su borde de ondas */}
    <clipPath id="branch-switch-awning-clip">
      <path d="M22 48h116l-8 16H30z" />
    </clipPath>
    <g className="branch-switch__awning">
      <g clipPath="url(#branch-switch-awning-clip)">
        {Array.from({ length: 8 }, (_, index) => (
          <rect key={index} x={22 + index * 14.5} y="48" width="14.5" height="16" className={index % 2 === 0 ? "branch-switch__stripe" : "branch-switch__stripe branch-switch__stripe--light"} />
        ))}
      </g>
      {Array.from({ length: 7 }, (_, index) => (
        <path key={index} className={index % 2 === 0 ? "branch-switch__stripe" : "branch-switch__stripe branch-switch__stripe--light"} d={`M${30 + index * 14.3} 63.5q7.15 9 14.3 0z`} />
      ))}
      <path d="M22 48h116" className="branch-switch__awning-edge" />
    </g>
    {/* El pin de «aquí estás» */}
    <g className="branch-switch__pin">
      <path d="M80 4c-11 0-19 8.2-19 18.6C61 36 80 50 80 50s19-14 19-27.4C99 12.2 91 4 80 4z" fill="url(#branch-switch-pin)" />
      <circle cx="80" cy="22" r="7" fill="#fff" />
    </g>
  </svg>
);

/**
 * Al cambiar de sucursal en el encabezado: una pantalla que carga y luego dice «Estás en [sucursal]».
 * name: nombre de la sucursal (null = todas). stay: en Productos (no se cambia de pantalla, solo se filtra).
 * Se va sola; un toque o Esc la cierra antes.
 */
const BranchSwitchOverlay = ({ name, stay, onDone }) => {
  const quick = useRef(reducedMotion()).current;
  const [phase, setPhase] = useState(quick ? "ready" : "loading");
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const start = quick ? 0 : LOADING_MS;
    if (!quick) at(LOADING_MS, () => setPhase("ready"));
    at(start + READY_MS, () => setPhase("leaving"));
    at(start + READY_MS + LEAVE_MS, () => done.current());
    return () => timers.forEach(clearTimeout);
  }, [quick]);

  const close = () => {
    setPhase("leaving");
    setTimeout(() => done.current(), quick ? 0 : LEAVE_MS);
  };

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const all = name == null;
  const loadingText = stay ? (all ? "Juntando los productos de todas tus sucursales…" : `Filtrando los productos de ${name}…`) : "Llevándote al inicio…";
  const hint = all
    ? stay
      ? "Ves los productos de todas juntas."
      : "Ves la información de todas juntas."
    : stay
      ? "Ya ves solo los productos de esta sucursal."
      : "Lo que hagas ahora queda en esta sucursal.";

  return createPortal(
    <div className={`branch-switch branch-switch--${phase}`} role="status" aria-live="polite" onClick={close}>
      <span className="branch-switch__glow" aria-hidden="true" />
      <div className="branch-switch__card">
        <span className="branch-switch__ring" aria-hidden="true" />
        <span className="branch-switch__sparks" aria-hidden="true">
          {Array.from({ length: SPARKS }, (_, index) => (
            <span key={index} style={{ "--angle": `${(360 / SPARKS) * index}deg`, "--i": index }} />
          ))}
        </span>
        <StoreArt />
        <div className="branch-switch__loading">
          <span>{loadingText}</span>
          <span className="branch-switch__bar" aria-hidden="true">
            <span />
          </span>
        </div>
        <div className="branch-switch__ready">
          <span className="branch-switch__eyebrow">Estás en</span>
          <strong className="branch-switch__name">{all ? "Todas tus sucursales" : name}</strong>
          <span className="branch-switch__hint">{hint}</span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default BranchSwitchOverlay;
