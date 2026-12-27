// Recebe as notificações, mesmo com o Corre Aí fechado. Não guarda nada em cache.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const openWindows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

self.addEventListener('push', (event) => {
  let note = {};
  try {
    note = event.data.json();
  } catch {
    // Sem conteúdo legível: mostra o aviso genérico.
  }
  const url = note.url || '/amigos';
  event.waitUntil(Promise.all([
    self.registration.showNotification(note.title || 'Corre Aí', {
      body: note.body || 'Tem novidade para você.',
      icon: '/icone-192.png',
      tag: note.tag,
      renotify: Boolean(note.tag),
      lang: 'pt-BR',
      data: { url },
    }),
    openWindows().then((windows) => windows.forEach((w) => w.postMessage({ type: 'novidade' }))),
  ]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { url } = event.notification.data;
  event.waitUntil((async () => {
    const [open] = await openWindows();
    if (!open) return self.clients.openWindow(url);
    // Quem troca de tela é o app: recarregar a página interromperia uma gravação.
    open.postMessage({ type: 'abrir', url });
    return open.focus();
  })());
});
