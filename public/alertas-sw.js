/*
 * Avisos de NexSuite en este equipo (Fase 80). Solo recibe los avisos y los muestra, aunque NexSuite esté cerrado: no
 * guarda páginas ni datos. Si hay una pantalla de NexSuite a la vista, ella suena y el aviso del sistema no sale.
 */
const REPLY_MS = 600;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/** ¿Alguna pantalla abierta y a la vista se encarga del aviso? */
const handledByPage = async () => {
  const windows = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).filter((client) => client.visibilityState === "visible");
  if (windows.length === 0) return false;
  const answers = windows.map(
    (client) =>
      new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = (event) => resolve(event.data === "ok");
        client.postMessage({ type: "nexsuite-alert" }, [channel.port2]);
        setTimeout(() => resolve(false), REPLY_MS);
      })
  );
  return (await Promise.all(answers)).some(Boolean);
};

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Un aviso sin texto legible: sale el general
  }
  event.waitUntil(
    handledByPage().then((handled) =>
      handled
        ? undefined
        : self.registration.showNotification(message.title || "NexSuite", {
            body: message.body || "Hay avisos nuevos.",
            icon: "/nexsuite-logo-icono.png",
            tag: message.tag,
            vibrate: [200, 100, 200],
            data: { url: message.url || "/" },
          })
    )
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin);
  // Solo páginas de NexSuite
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      if (windows.length === 0) return self.clients.openWindow(url.href);
      const client = await windows[0].focus();
      client.postMessage({ type: "nexsuite-open", hash: url.hash });
      return undefined;
    })
  );
});
