// 늘봄 서비스워커 — 인터넷이 약하거나 끊겨도 기본 화면이 열리도록
// - 페이지(HTML): 항상 서버 먼저 (배포하면 바로 새 화면), 실패할 때만 저장본
// - /assets/*(파일명에 버전 포함): 저장본 먼저
// - 아이콘·매니페스트·글꼴·Tailwind: 저장본을 바로 보여 주고 뒤에서 새로 받아 둠
// - Firebase·뉴스 서버 등 데이터 요청은 건드리지 않음
const VERSION = 'neulbom-v2';
const PAGE_CACHE = `${VERSION}-pages`;
const ASSET_CACHE = `${VERSION}-assets`;
const STATIC_CACHE = `${VERSION}-static`;
const STATIC_HOSTS = ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(PAGE_CACHE).then(c => c.add(new Request('/', { cache: 'reload' }))).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const putInCache = (cacheName, req, res) => {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(cacheName).then(c => c.put(req, copy)).catch(() => {});
  }
  return res;
};

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  // 1) 페이지 이동: 서버 먼저, 안 되면 저장해 둔 첫 화면
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => putInCache(PAGE_CACHE, '/', res))
        .catch(() => caches.match('/', { cacheName: PAGE_CACHE }).then(r => r || Response.error()))
    );
    return;
  }

  // 2) 빌드 파일: 저장본 먼저
  if (sameOrigin && url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req, { cacheName: ASSET_CACHE }).then(hit => hit || fetch(req).then(res => putInCache(ASSET_CACHE, req, res)))
    );
    return;
  }

  // 3) 아이콘·매니페스트·글꼴·Tailwind: 저장본 바로 + 뒤에서 갱신
  const isStatic = (sameOrigin && /\.(svg|png|ico|webmanifest|json|woff2?)$/.test(url.pathname) && url.pathname !== '/service-worker.js')
    || STATIC_HOSTS.includes(url.hostname);
  if (isStatic) {
    event.respondWith(
      caches.match(req, { cacheName: STATIC_CACHE }).then(hit => {
        const net = fetch(req).then(res => putInCache(STATIC_CACHE, req, res)).catch(() => hit);
        return hit || net;
      })
    );
  }
  // 그 밖의 요청(Firebase, 뉴스, 날씨 등)은 브라우저 기본 동작
});
