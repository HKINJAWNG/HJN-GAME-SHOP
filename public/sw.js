const CACHE_NAME = 'hjn-game-shop-shell-v3';
const PRECACHE_ASSETS = [
  '/manifest.webmanifest',
  '/assets/aistudio/HJN_GAME_SHOP_-_LOGO__F8BBD5D__23836bfb.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(PRECACHE_ASSETS.map((url) => cache.add(url)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function shouldBypassRequest(url) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  if (url.origin !== self.location.origin) return true;
  // Never cache or intercept API routes, Admin Dashboard routes, or Vite dev internals
  if (url.pathname.startsWith('/api/')) return true;
  if (
    url.pathname === '/admin' ||
    url.pathname === '/admin/' ||
    url.pathname === '/admin.html' ||
    url.pathname.startsWith('/admin/') ||
    url.pathname === '/admin.webmanifest'
  ) {
    return true;
  }
  if (url.pathname.startsWith('/@vite') || url.pathname.startsWith('/__vite')) return true;
  if (url.pathname.includes('hot-update')) return true;
  return false;
}

function isStaticAsset(pathname) {
  return /\.(?:js|css|png|jpg|jpeg|webp|svg|ico|woff2|woff|webmanifest|mp4)$/i.test(pathname);
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (shouldBypassRequest(url)) return;

  // Network-first for customer HTML page navigations, falling back to cached shell when offline
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match('/');
          if (cached) return cached;
          return new Response(
            '<!doctype html><html lang="my"><body style="background:#050608;color:#F8FAFC;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px;"><div><h2 style="color:#FACC15;">HJN GAME SHOP</h2><p>အင်တာနက် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်။ Connection ပြန်ရရှိပါက Refresh ပြုလုပ်ပါ။</p></div></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  // Stale-while-revalidate for static local assets
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        const networkPromise = fetch(event.request)
          .then((res) => {
            if (res && res.ok && res.type === 'basic') {
              cache.put(event.request, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
  }
});
