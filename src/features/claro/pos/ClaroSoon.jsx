import { useEffect, useRef } from "react";
import "./claroSoon.css";

/** Cambiar a true cuando la venta Claro quede activa en el punto de venta. */
export const CLARO_SALES_READY = false;

const SECONDS = 5;

/** Aviso de 5 segundos al tocar «Claro» en Vender mientras se activa la venta Claro. */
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
        <span className="claro-soon__seal" aria-hidden="true">
          C
        </span>
        <strong className="claro-soon__title">Muy pronto</strong>
        <p className="claro-soon__text">Muy pronto estará activado el módulo de Claro para las ventas. Por favor, espera.</p>
        <span className="claro-soon__bar" style={{ "--seconds": `${SECONDS}s` }} aria-hidden="true" />
        <button type="button" className="claro-soon__close" onClick={onDone}>
          Entendido
        </button>
      </div>
    </div>
  );
};

export default ClaroSoon;
