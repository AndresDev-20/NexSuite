import Icon from "../../../components/ui/Icon/Icon";
import { formatDay } from "../../purchases/orders/orderOptions";
import { colombiaDay, openedToday } from "../useCash";
import "../cash.css";

/** Turno vivo (vendiendo o por contar) que abrió otro día. */
export const isStaleShift = (session) => ["abierta", "por_contar"].includes(session?.status) && Boolean(session.openedAt) && !openedToday(session);

/**
 * Fase 92: aviso de un turno que viene de otro día. Vendiendo: lo de hoy se le está sumando y hay que pararlo.
 * Por contar: falta contar su efectivo, aparte del de hoy. Si el turno es de hoy no muestra nada.
 */
const StaleShiftNotice = ({ session }) => {
  if (!isStaleShift(session)) return null;
  const day = formatDay(colombiaDay(session.openedAt));
  return (
    <div className="stale-shift" role="alert">
      <Icon name="alert" className="stale-shift__icon" />
      <div>
        <strong>
          {session.status === "abierta" ? `Este turno está abierto desde el ${day}` : `Falta contar el turno del ${day}`}
        </strong>
        <p>
          {session.status === "abierta"
            ? "Todo lo que se vende hoy se le está sumando a ese turno. Un administrador debe entrar a Caja → Turnos, tocar «Dejar de vender» y contarlo, para que la caja de hoy arranque con su base."
            : "Cuenta su efectivo aparte del de hoy: lo que muestra es lo de ese turno, no lo de la caja de hoy."}
        </p>
      </div>
    </div>
  );
};

export default StaleShiftNotice;
