import { useCallback, useEffect, useState } from "react";
import getErrorMessage from "../../utils/getErrorMessage";

/**
 * Carga datos de la contabilidad: { data, status: loading | ready | error, error, reload }.
 * loader: función async sin argumentos (se vuelve a llamar cuando cambian deps).
 */
const useLoad = (loader, deps = [], fallback = "No se pudo cargar la información.") => {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps);

  const reload = useCallback(async () => {
    try {
      setData(await run());
      setStatus("ready");
      setError("");
    } catch (requestError) {
      setError(getErrorMessage(requestError, fallback));
      setStatus("error");
    }
  }, [run, fallback]);

  useEffect(() => {
    setStatus("loading");
    reload();
  }, [reload]);

  return { data, status, error, reload, setData };
};

export default useLoad;
