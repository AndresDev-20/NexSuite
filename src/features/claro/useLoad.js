import { useCallback, useEffect, useRef, useState } from "react";
import getErrorMessage from "../../utils/getErrorMessage";

/** Carga datos con estado { data, loading, error } y reload(); descarta respuestas viejas. */
const useLoad = (loader, deps = [], fallback = "No se pudo cargar la información.") => {
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const last = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps);

  const reload = useCallback(
    async ({ silent = false } = {}) => {
      const request = ++last.current;
      if (!silent) setState((current) => ({ ...current, loading: true, error: "" }));
      try {
        const data = await load();
        if (request === last.current) setState({ data, loading: false, error: "" });
      } catch (err) {
        if (request === last.current) setState((current) => ({ ...current, loading: false, error: getErrorMessage(err, fallback) }));
      }
    },
    [load, fallback]
  );

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
};

export default useLoad;
