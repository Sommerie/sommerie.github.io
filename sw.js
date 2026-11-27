/* sommerie – offline podpora. Pri každej novej verzii appky zvýš číslo verzie. */
const VERSION = 'sommerie-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/maskable-512.png'];
const CDN = /^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const put = (req, res) => caches.open(VERSION).then(c => c.put(req, res)).catch(() => {});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Stránka appky: najprv internet (aby prišli novinky), bez internetu uložená verzia
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { if (res.ok) put('./index.html', res.clone()); return res; })
      .catch(() => caches.match('./index.html').then(m => m || caches.match('./'))));
    return;
  }

  // Súbory appky a mapa / písma z CDN: najprv uložená kópia, inak internet a uložiť
  if (url.origin === location.origin || CDN.test(url.hostname)) {
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') put(req, res.clone());
      return res;
    })));
  }
});
