/* Rixalys Service Worker: menyimpan cadangan halaman & skrip aplikasi supaya Rixalys Music
   (dan lagu offline di penyimpanan aplikasi) tetap bisa dibuka walau tanpa internet.
   Strategi: jaringan dulu (selalu versi terbaru), cadangan dipakai saat offline / koneksi lambat. */
const CACHE = 'ryntax-shell-v221-rixalys';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  try { if (self.registration.navigationPreload) await self.registration.navigationPreload.enable(); } catch (err) { /* abaikan */ } /* halaman diminta ke jaringan sambil service worker bangun: buka aplikasi lebih cepat */
  for (const k of await caches.keys()) if (k.startsWith('ryntax-shell-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

async function store(cache, req, res) {
  try {
    if (!(res && (res.ok || res.type === 'opaque'))) return;
    if (res.type !== 'opaque' && (+res.headers.get('content-length') || 0) > 4e6) return; /* jangan simpan berkas besar */
    const url = new URL(req.url);
    if (url.origin === location.origin && url.search) { /* buang versi lama (?v=...) dari berkas yang sama */
      for (const k of await cache.keys()) { const u = new URL(k.url); if (u.origin === url.origin && u.pathname === url.pathname && u.search !== url.search) await cache.delete(k); }
    }
    await cache.put(req, res);
    if ((++puts % 12) === 0) { const ks = await cache.keys(); if (ks.length > 320) for (const k of ks.slice(0, ks.length - 300)) await cache.delete(k); } /* batasi ukuran cache (hemat penyimpanan) */
  } catch (e) { /* abaikan */ }
}
let puts = 0;

/* Berkas ber-versi (?v=...) & pustaka CDN: tampilkan cache seketika, perbarui diam-diam di belakang (URL berubah bila versi dinaikkan) */
async function swr(e, req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);
  const net = fetch(req).then(res => { store(cache, req, res.clone()); return res; }).catch(() => null);
  if (cached) { e.waitUntil(net); return cached; }
  return (await net) || Response.error();
}
const SWR_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.gstatic.com', 'fonts.googleapis.com', 'cdn.tailwindcss.com', 'esm.sh'];

async function netFirst(req, isNav, pre) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);
  try {
    const net = pre ? pre.then(r => r || fetch(req)) : fetch(req);
    const res = await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), cached ? 3000 : 30000))]);
    store(cache, req, res.clone());
    return res;
  } catch (err) {
    if (cached) return cached;
    if (isNav) { const f = (await cache.match('/index.html')) || (await cache.match('/')) || (await cache.match(location.origin + '/')); if (f) return f; }
    return Response.error();
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; /* audio/video (Range) tidak disentuh */
  const url = new URL(req.url);
  if (!/^https?:$/.test(url.protocol)) return;
  const same = url.origin === location.origin;
  if (same && (url.pathname.startsWith('/api/') || url.pathname === '/sw.js')) return;
  if (same && url.pathname.indexOf('/img/lobi/') >= 0) return; /* foto Fake Lobby tidak ikut disimpan di cache aplikasi (hemat penyimpanan) */
  if (req.mode === 'navigate') { if (same) e.respondWith(netFirst(req, true, e.preloadResponse)); return; }
  if (same && /\.(js|css)$/.test(url.pathname) && url.searchParams.has('v')) return e.respondWith(swr(e, req));
  if (!same && SWR_HOSTS.includes(url.hostname) && ['script', 'style', 'font'].includes(req.destination)) return e.respondWith(swr(e, req));
  if (same || ['script', 'style', 'font'].includes(req.destination)) e.respondWith(netFirst(req, false));
});

/* Halaman mengirim daftar berkas yang baru dimuat → langsung disimpan agar kunjungan pertama pun siap offline */
self.addEventListener('message', e => {
  const d = e.data; if (!d || d.type !== 'precache' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(d.urls.slice(0, 80).map(async u => {
      try {
        const url = new URL(u, location.href), same = url.origin === location.origin;
        if (!/^https?:$/.test(url.protocol) || (same && (url.pathname.startsWith('/api/') || url.pathname === '/sw.js'))) return;
        if (await cache.match(url.href)) return;
        const res = await fetch(url.href, same ? {} : { mode: 'no-cors' });
        await store(cache, new Request(url.href), res);
      } catch (err) { /* abaikan */ }
    }));
  })());
});

/* Tombol notifikasi "Sedang diputar" (Rixalys Music) diteruskan ke halaman yang terbuka */
self.addEventListener('notificationclick', e => {
  const n = e.notification; if (n.tag !== 'rx-music') return;
  n.close();
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), act = e.action || 'open';
    cs.forEach(c => c.postMessage({ type: 'rx-music-action', action: act }));
    if (act === 'open') { if (cs[0] && cs[0].focus) await cs[0].focus(); else await self.clients.openWindow('/#ryntax-music'); }
  })());
});
