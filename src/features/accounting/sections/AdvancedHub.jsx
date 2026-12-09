import { Link } from "react-router-dom";
import Icon from "../../../components/ui/Icon/Icon";
import { ADVANCED } from "../advancedSections";

/** Centro de ajustes (Fase 67): lo técnico en tarjetas, en vez de una fila larga de pestañas. */
const AdvancedHub = () => (
  <div className="acc-stack">
    <div className="acc-hub">
      {ADVANCED.map((item) => (
        <Link key={item.key} to={`/contabilidad/${item.key}`} className="acc-hub__card">
          <span className="acc-hub__icon" aria-hidden="true">
            <Icon name={item.icon} />
          </span>
          <span className="acc-hub__body">
            <strong className="acc-hub__title">{item.label}</strong>
            <span className="acc-hub__text">{item.description}</span>
          </span>
          <Icon name="chevron" className="acc-hub__arrow" />
        </Link>
      ))}
    </div>
    <p className="acc-hub__foot">
      <Icon name="shield" className="acc-hub__foot-icon" />
      Todo lo que se cambia aquí queda en Auditoría y rige desde la fecha que se diga; lo anterior no se toca.
    </p>
  </div>
);

export default AdvancedHub;
