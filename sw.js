// Keeps a copy of the app so it opens and runs without a connection once installed.
// The app's own files come from the network first (so an update shows on the next launch) and from the stored copy
// when the network does not answer. Icons, the drums and the piano never change, so they come from the stored copy first.
// Raise CACHE when a file is added to or removed from the list.
const CACHE = 'hits-v1';
const ASSETS = [
  './index.html', './styles.css', './app.js', './listen.js', './attacks.js', './pitch.js', './usb.js', './samples.js', './songbook.js', './chart.js', './rhythms.js', './grade.js', './notation.js', './band.js', './manifest.webmanifest',
  ...['Fs2', 'A2', 'C3', 'Ds3', 'Fs3', 'A3', 'C4', 'Ds4', 'Fs4', 'A4', 'C5', 'Ds5', 'Fs5'].map((n) => './piano/' + n + '.mp3'),
  ...['ballad-4-4-60bpm', 'ballad-4-4-80bpm', 'medium-4-4-100bpm', 'medium-4-4-120bpm', 'medium-4-4-140bpm', 'up-4-4-180bpm'].map((n) => './drums/' + n + '.mp3'),
  './icon-192.png', './icon-512.png', './apple-touch-icon.png',
];
const keyOf = (url) => { const u = new URL(url); u.search = ''; u.hash = ''; if (u.pathname.endsWith('/')) u.pathname += 'index.html'; return u.href; };

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('hits-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = keyOf(req.url);
  const store = (r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); } return r; };
  if (/\.(png|mp3)$/.test(url.pathname)) {
    event.respondWith(caches.match(key).then((hit) => hit || fetch(req).then(store)));
    return;
  }
  event.respondWith(fetch(req, { cache: 'no-cache' }).then(store).catch(() => caches.match(key).then((hit) => hit || Response.error())));
});
