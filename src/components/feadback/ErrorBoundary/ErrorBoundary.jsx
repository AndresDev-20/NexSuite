import { Component } from "react";
import "./errorBoundary.css";

// 2026-12-20: si una pantalla falla, nunca más la pantalla en blanco: se muestra qué pasó y cómo seguir.
// Después de publicar una versión nueva, una pestaña vieja pide archivos que ya no existen: se recarga sola una vez.
const RELOAD_KEY = "nexsuite.reloadedForUpdate";
const isStaleChunk = (error) => /dynamically imported module|Importing a module script failed|error loading dynamically imported|ChunkLoadError/i.test(String(error?.message ?? error));

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[NexSuite] Falló una pantalla:", error, info?.componentStack);
    if (isStaleChunk(error)) {
      try {
        if (!sessionStorage.getItem(RELOAD_KEY)) {
          sessionStorage.setItem(RELOAD_KEY, "1");
          window.location.reload();
        }
      } catch {
        // Sin almacenamiento: se queda el aviso con el botón de recargar
      }
    }
  }

  componentDidUpdate(previous) {
    // Al ir a otra pantalla se vuelve a intentar
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const stale = isStaleChunk(error);
    return (
      <div className="error-boundary" role="alert">
        <strong className="error-boundary__title">{stale ? "Hay una versión nueva del sistema" : "Esta pantalla tuvo un error"}</strong>
        <p className="error-boundary__text">
          {stale ? "Recarga la página para usarla." : "No se perdió nada de lo guardado. Recarga la página; si vuelve a pasar, envía este mensaje a soporte:"}
        </p>
        {!stale && <code className="error-boundary__detail">{String(error?.message ?? error)}</code>}
        <button type="button" className="error-boundary__button" onClick={() => window.location.reload()}>
          Recargar la página
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
