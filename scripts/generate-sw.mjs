import { createHash } from 'node:crypto';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Génère dist/sw.js après le build : le service worker précache l'application
// (HTML, JS, CSS, polices, audio, icônes) pour qu'elle reste utilisable hors
// ligne. Le nom du cache change à chaque build grâce au hachage des fichiers.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

const SKIP_FILES = new Set(['sw.js', 'CNAME', '.nojekyll']);

function listFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

const files = listFiles(dist)
  .map((full) => ({
    full,
    url: `/${relative(dist, full).split(sep).join('/')}`,
  }))
  .filter((file) => !SKIP_FILES.has(file.url.slice(1)))
  .sort((a, b) => a.url.localeCompare(b.url));

if (!files.some((file) => file.url === '/index.html')) {
  console.error('dist/index.html introuvable : lancez « npm run build » d’abord.');
  process.exit(1);
}

const hash = createHash('sha256');
for (const file of files) {
  hash.update(file.url);
  hash.update(String(statSync(file.full).size));
}
const version = hash.digest('hex').slice(0, 10);
const urls = ['/', ...files.map((file) => file.url)];

const source = `/* Généré par scripts/generate-sw.mjs — ne pas modifier à la main. */
const CACHE = 'goodny-${version}';
const TILE_CACHE = 'goodny-tiles-${version}';
const TILE_HOST = 'server.arcgisonline.com';
const TILE_LIMIT = 400;
const PRECACHE = ${JSON.stringify(urls)};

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
`;

writeFileSync(join(dist, 'sw.js'), source, 'utf8');
console.log(`GoodNy · dist/sw.js généré (${files.length} fichiers précachés, version ${version}).`);
