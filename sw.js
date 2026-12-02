/* 세이프웨이 오프라인 캐시: 앱 화면은 먼저 캐시, 지도 타일·글꼴은 캐시 후 갱신 */
const VER = 'sw-1.9.15';
const SHELL = ['./', 'index.html', 'places-seoul.json', 'app.css', 'app.js', 'plan.js', 'icon.svg', 'manifest.webmanifest', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER && k !== 'sw-tiles').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    // 앱 파일: 네트워크 우선(새 버전 반영), 안 되면 캐시
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }
  if (/tiles\.openfreemap\.org|pretendard/.test(u.href)) {
    e.respondWith(caches.open('sw-tiles').then(c => c.match(r).then(m => {
      const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => m);
      return m || net;
    })));
  }
});
