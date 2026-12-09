import Button from "../../../components/ui/Button/Button";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import ClaroLoader from "../ClaroLoader";

/** Cargando o error de una sección de Claro. Devuelve null cuando ya hay datos. */
const SectionState = ({ loading, error, onRetry, label = "información" }) => {
  if (error) {
    return (
      <StateMessage tone="error" icon="alert" title={`No pudimos cargar la ${label}`} text={error}>
        <Button variant="outline" icon="refresh" onClick={() => onRetry()}>
          Reintentar
        </Button>
      </StateMessage>
    );
  }
  if (loading) return <ClaroLoader text={`Cargando la ${label}…`} />;
  return null;
};

export default SectionState;
