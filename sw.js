// 캐릭터 서랍 오프라인 지원: 인터넷이 되면 항상 새 버전을, 끊기면 마지막으로 받은 화면을 보여 줘요.
const CACHE = 'character-drawer-v8';
const FILES = ['./', './index.html', './logs.js', './pub.js', './coach.js', './manifest.webmanifest', './icon-e-192.png', './icon-e-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // Firebase 등 바깥 요청은 건드리지 않아요
  e.respondWith(
    fetch(req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache' }) : new Request(req, { cache: 'no-cache' })).then(res => { // 브라우저 캐시(최대 10분)를 건너뛰고 늘 서버에 새 버전이 있는지 물어봐요
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
