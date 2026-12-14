import { useCallback, useState } from "react";

const STEP = 30;
// Cuando faltan menos de estos píxeles para llegar al final de la lista, se pintan los siguientes
const NEAR_END_PX = 200;

/**
 * Lista completa de resultados sin pintarlos todos de una vez (2026-12-14: antes los buscadores mostraban solo
 * 8). Muestra los primeros 30 y suma otros 30 cada vez que el scroll se acerca al final. resetKey (lo buscado)
 * vuelve a empezar desde arriba.
 * Devuelve { visible, total, onScroll, delayOf }: onScroll va en el contenedor con scroll y delayOf(index) da el
 * escalón de la animación de entrada de cada fila (cada tanda entra escalonada desde la primera).
 */
const useProgressiveList = (items, resetKey, step = STEP) => {
  const [state, setState] = useState({ key: resetKey, count: step });
  const count = state.key === resetKey ? state.count : step;
  const total = items.length;

  const onScroll = useCallback(
    (event) => {
      const box = event.currentTarget;
      if (count >= total || box.scrollHeight - box.scrollTop - box.clientHeight > NEAR_END_PX) return;
      setState({ key: resetKey, count: count + step });
    },
    [count, total, resetKey, step]
  );

  const delayOf = useCallback((index) => Math.min(index % step, 10), [step]);

  return { visible: count >= total ? items : items.slice(0, count), total, onScroll, delayOf };
};

export default useProgressiveList;
