/* eekBeek service worker: offline cache + calendar (.ics) responder.
   Bump CACHE when you change any app file so phones pick up the update. */
const CACHE = 'eekbeek-v1.2.0';
const SHELL = ['./', './index.html', './officecrypto.js', './manifest.webmanifest', './icons/spine-mark.png', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function b64urlDecode(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s); const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Calendar events: the app links to ics/<name>.ics?d=<base64>; answer with a real text/calendar file
  if (url.origin === location.origin && /\/ics\/[^/]+\.ics$/.test(url.pathname) && url.searchParams.has('d')) {
    try {
      const text = b64urlDecode(url.searchParams.get('d'));
      e.respondWith(new Response(text, {headers: {'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="' + url.pathname.split('/').pop() + '"'}}));
    } catch (err) { e.respondWith(new Response('Bad calendar data', {status: 400})); }
    return;
  }

  // App shell: network first (so updates arrive), falling back to cache when offline
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('./index.html'))));
    return;
  }

  // Scanner library from the CDN: cache after first use so scanning works offline later
  if (/unpkg\.com|cdn\.jsdelivr\.net/.test(url.hostname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    })));
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(list => list.length ? list[0].focus() : self.clients.openWindow('./#/inject')));
});
