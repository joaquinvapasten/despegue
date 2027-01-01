// Guarda solo la app (nunca los datos) para que abra aunque la conexión sea mala.
// Primero pregunta a la red, así que una versión nueva se ve en la siguiente visita.
const CAJA = 'despegue-app';
const ARCHIVOS = ['./', 'estilo.css', 'manifest.webmanifest', 'recursos/archivo.woff', 'recursos/icono-192.png',
  ...['app', 'almacen', 'cv', 'demo', 'dom', 'github', 'llave', 'nucleo', 'ofertas'].map(x => `js/${x}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CAJA).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CAJA).then(c => c.put(e.request, copia))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
