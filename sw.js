/* sommerie – offline podpora. Pri každej novej verzii appky zvýš číslo verzie. */
const VERSION = 'sommerie-v2';
const MAPC = 'sommerie-map';   // štýl mapy, písma a ikony mapy
const IMGC = 'sommerie-img';   // fotky miest z Wikipédie
const KEEP = [VERSION, MAPC, IMGC];
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './maskable-512.png'];
const CDN = /^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => !KEEP.includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const put = (name, req, res) => caches.open(name).then(c => c.put(req, res)).catch(() => {});

// Fotky: drž najviac 400, staré mazať
async function trim(name, max) {
  try { const c = await caches.open(name); const k = await c.keys(); for (let i = 0; i < k.length - max; i++) await c.delete(k[i]); } catch (e) {}
}

// Najprv uložená kópia, na pozadí stiahni novú
function swr(name, req) {
  return caches.open(name).then(c => c.match(req).then(m => {
    const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => m);
    return m || net;
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Stránka appky: najprv internet (aby prišli novinky), bez internetu uložená verzia
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { if (res.ok) put(VERSION, './index.html', res.clone()); return res; })
      .catch(() => caches.match('./index.html').then(m => m || caches.match('./'))));
    return;
  }

  // Mapa: štýl, písma a ikony ukladať; dlaždice (.pbf) nie – je ich príliš veľa
  if (url.hostname === 'tiles.openfreemap.org') {
    if (/\.pbf$/.test(url.pathname) || /^\/planet\//.test(url.pathname)) return;
    e.respondWith(swr(MAPC, req));
    return;
  }

  // Fotky miest z Wikipédie
  if (url.hostname === 'upload.wikimedia.org') {
    e.respondWith(caches.open(IMGC).then(c => c.match(req).then(m => m || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { c.put(req, res.clone()).then(() => trim(IMGC, 400)); }
      return res;
    }))));
    return;
  }

  // Súbory appky a knižnice z CDN: najprv uložená kópia, inak internet a uložiť
  if (url.origin === location.origin || CDN.test(url.hostname)) {
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') put(VERSION, req, res.clone());
      return res;
    })));
  }
});
