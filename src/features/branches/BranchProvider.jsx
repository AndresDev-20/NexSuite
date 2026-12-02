import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../api/client";
import { unwrap } from "../../utils/apiResponse";
import { getUser } from "../../utils/session";
import BranchContext from "./BranchContext";
import BranchSwitchOverlay from "./BranchSwitchOverlay";

// Al cambiar de sucursal (2026-12-02): en Productos se queda y filtra; en las demás pantallas vuelve al inicio
const STAY_PATHS = ["/inventario/productos"];
const HOME = "/welcome";

const ALL = "all";

/** Se recuerda por usuario y por navegador: al volver a entrar sigue en la misma sucursal. */
const storageKey = () => `nexsuite.activeBranch.${getUser()?.id ?? "anon"}`;

const readStored = () => {
  try {
    return localStorage.getItem(storageKey());
  } catch {
    return null;
  }
};

const store = (value) => {
  try {
    localStorage.setItem(storageKey(), value);
  } catch {
    // Sin almacenamiento (modo privado): la elección dura lo que dure la pestaña
  }
};

/**
 * Elige la sucursal inicial: la guardada si sigue siendo del usuario; con una sola, esa;
 * con varias, "Todas mis sucursales".
 */
const initialActive = (branches) => {
  const stored = readStored();
  if (stored === ALL && branches.length > 1) return null;
  const storedId = Number(stored);
  if (branches.some((branch) => branch.id === storedId)) return storedId;
  return branches.length === 1 ? branches[0].id : null;
};

/**
 * Sucursales con las que trabaja el usuario (GET /users/me) y la sucursal activa.
 * Es comodidad de la interfaz: el backend solo deja ver y operar en las sucursales del usuario.
 */
const BranchProvider = ({ children }) => {
  const [state, setState] = useState({ status: "loading", branches: [], allBranches: false, activeId: null });
  const [announce, setAnnounce] = useState(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const load = useCallback(async () => {
    try {
      const me = unwrap(await api.get("/users/me"));
      const branches = (me?.branches ?? []).map((branch) => ({ id: Number(branch.id), name: branch.nameBranch }));
      setState({ status: "ready", branches, allBranches: Boolean(me?.allBranches), activeId: initialActive(branches) });
    } catch {
      setState((current) => ({ ...current, status: "error" }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** id de sucursal, o null para "Todas mis sucursales". */
  const setActiveBranch = useCallback((id) => {
    store(id === null ? ALL : String(id));
    setState((current) => ({ ...current, activeId: id }));
  }, []);

  /**
   * Cambio desde el selector del encabezado: cambia la sucursal, muestra «Estás en…» y, fuera de Productos,
   * lleva al inicio (así nadie se queda viendo datos de la sucursal anterior).
   */
  const switchBranch = useCallback(
    (id) => {
      if (id === state.activeId) return;
      const stay = STAY_PATHS.some((path) => pathname.startsWith(path));
      setActiveBranch(id);
      setAnnounce({ key: Date.now(), name: state.branches.find((branch) => branch.id === id)?.name ?? null, stay });
      if (!stay && pathname !== HOME) navigate(HOME);
    },
    [state.activeId, state.branches, pathname, setActiveBranch, navigate]
  );

  const value = useMemo(() => {
    const activeBranch = state.branches.find((branch) => branch.id === state.activeId) ?? null;
    return {
      status: state.status,
      branches: state.branches,
      allBranches: state.allBranches,
      hasBranches: state.branches.length > 0,
      activeBranchId: activeBranch?.id ?? null,
      activeBranch,
      setActiveBranch,
      switchBranch,
      reload: load,
    };
  }, [state, setActiveBranch, switchBranch, load]);

  return (
    <BranchContext.Provider value={value}>
      {children}
      {announce && <BranchSwitchOverlay key={announce.key} name={announce.name} stay={announce.stay} onDone={() => setAnnounce(null)} />}
    </BranchContext.Provider>
  );
};

export default BranchProvider;
