/*
 * Sonido de las alertas (Fase 80): un «din-don» corto hecho por el navegador (Web Audio), sin archivos. Los navegadores
 * solo dejan sonar después de un toque en la página: armAlertSound() lo deja listo con el primero.
 */
let context = null;

const getContext = () => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  context ??= new Audio();
  return context;
};

/** Deja el sonido listo con el primer toque o tecla. Devuelve la función para quitarlo. */
export const armAlertSound = () => {
  const arm = () => {
    getContext()?.resume?.();
    remove();
  };
  const remove = () => ["pointerdown", "keydown"].forEach((name) => window.removeEventListener(name, arm, true));
  ["pointerdown", "keydown"].forEach((name) => window.addEventListener(name, arm, true));
  return remove;
};

const note = (ctx, frequency, at, length, volume) => {
  [1, 2.01].forEach((harmonic, index) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency * harmonic, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(index === 0 ? volume : volume / 4, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  });
};

/** urgent: se agotó algo (tres notas, más fuerte). Devuelve false si este navegador no pudo sonar. */
export const playAlertSound = async ({ urgent = false } = {}) => {
  const ctx = getContext();
  if (!ctx) return false;
  // Sin un toque previo, resume() puede quedarse esperando: no se espera más de un momento
  if (ctx.state !== "running") await Promise.race([ctx.resume().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 300))]);
  if (ctx.state !== "running") return false;
  const start = ctx.currentTime + 0.02;
  const notes = urgent ? [988, 784, 988] : [784, 1047];
  notes.forEach((frequency, index) => note(ctx, frequency, start + index * 0.18, 0.55, urgent ? 0.4 : 0.28));
  if (urgent) navigator.vibrate?.([200, 100, 200]);
  return true;
};
