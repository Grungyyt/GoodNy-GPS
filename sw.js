/* Généré par scripts/generate-sw.mjs — ne pas modifier à la main. */
const CACHE = 'goodny-7230c12502';
const TILE_CACHE = 'goodny-tiles-7230c12502';
const TILE_HOST = 'server.arcgisonline.com';
const TILE_LIMIT = 400;
const PRECACHE = ["/","/404.html","/assets/index-blOzglXa.js","/assets/index-dJ9H07qv.css","/assets/nunito-cyrillic-ext-wght-normal-BEWlk8EW.woff2","/assets/nunito-cyrillic-wght-normal-DJDsJNs-.woff2","/assets/nunito-extra-wght-normal-DbLYSSmU.woff2","/assets/nunito-latin-ext-wght-normal-wlO0L6iO.woff2","/assets/nunito-latin-wght-normal-DSmfDcam.woff2","/assets/nunito-vietnamese-wght-normal-B-BmfDEL.woff2","/audio/alert_accident.wav","/audio/alert_danger.wav","/audio/alert_police.wav","/audio/alert_road_closed.wav","/audio/alert_speeding.wav","/audio/alert_traffic.wav","/audio/distance_100.wav","/audio/distance_1000.wav","/audio/distance_200.wav","/audio/distance_2000.wav","/audio/distance_300.wav","/audio/distance_50.wav","/audio/distance_500.wav","/audio/distance_5000.wav","/audio/maneuver_exit.wav","/audio/maneuver_left.wav","/audio/maneuver_right.wav","/audio/maneuver_roundabout_1.wav","/audio/maneuver_roundabout_2.wav","/audio/maneuver_roundabout_3.wav","/audio/maneuver_roundabout_4.wav","/audio/maneuver_roundabout_5.wav","/audio/maneuver_roundabout_6.wav","/audio/maneuver_slight_left.wav","/audio/maneuver_slight_right.wav","/audio/maneuver_straight.wav","/audio/maneuver_uturn.wav","/audio/manifest.json","/audio/trip_arrived.wav","/audio/trip_reroute.wav","/audio/trip_start.wav","/auth/google/callback/index.html","/auth/vth/callback/index.html","/brand/index.html","/brand/logos/goodny/horizontal/full-color.svg","/brand/logos/goodny/horizontal/mono-dark.svg","/brand/logos/goodny/horizontal/mono-light.svg","/brand/logos/goodny/icon/full-color.svg","/brand/logos/goodny/icon/mono-dark.svg","/brand/logos/goodny/icon/mono-light.svg","/brand/logos/goodny/round/full-color.svg","/brand/logos/goodny/round/mono-dark.svg","/brand/logos/goodny/round/mono-light.svg","/brand/logos/goodny/vertical/full-color.svg","/brand/logos/goodny/vertical/mono-dark.svg","/brand/logos/goodny/vertical/mono-light.svg","/brand/logos/goodny/wordmark/full-color.svg","/brand/logos/goodny/wordmark/mono-dark.svg","/brand/logos/goodny/wordmark/mono-light.svg","/brand/logos/manifest.json","/favicon.svg","/icons/icon-192.png","/icons/icon-512.png","/icons/icon-maskable-512.png","/index.html","/manifest.webmanifest"];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async (url) => {
      try {
        await cache.add(new Request(url, { cache: 'reload' }));
      } catch (error) {
        // Un fichier secondaire manquant ne doit pas bloquer l'installation.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => (name.startsWith('goodny-') && name !== CACHE && name !== TILE_CACHE))
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function trimTiles(cache) {
  const keys = await cache.keys();
  if (keys.length <= TILE_LIMIT) return;
  await Promise.all(keys.slice(0, keys.length - TILE_LIMIT).map((key) => cache.delete(key)));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Tuiles de carte : cache d'abord, mise à jour en arrière-plan, repli hors ligne.
  if (url.hostname === TILE_HOST) {
    event.respondWith((async () => {
      const cache = await caches.open(TILE_CACHE);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then(async (response) => {
          if (response && (response.ok || response.type === 'opaque')) {
            await cache.put(request, response.clone()).catch(() => undefined);
            await trimTiles(cache).catch(() => undefined);
          }
          return response;
        })
        .catch(() => null);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      const fresh = await network;
      return fresh || Response.error();
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws/')) return;
  if (request.headers.has('range')) return;

  // Navigation : réseau d'abord, puis index.html en cache (toutes les routes du site).
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put('/index.html', response.clone()).catch(() => undefined);
        }
        return response;
      } catch (error) {
        const cache = await caches.open(CACHE);
        const fallback =
          (await cache.match('/index.html')) ||
          (await cache.match('/404.html')) ||
          (await cache.match('/'));
        return fallback || Response.error();
      }
    })());
    return;
  }

  // Ressources statiques : cache d'abord, puis réseau et mise en cache.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        await cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    } catch (error) {
      const fallback = await cache.match('/index.html');
      return fallback || Response.error();
    }
  })());
});
