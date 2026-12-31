import type { Category, LatLng, Place, RouteFilters, RouteOption, TravelMode } from '../types';
import { haversineMeters, normalizeText, pointToPolylineMeters } from './geo';
import {
  buildFallbackRoute,
  buildIgnRouteTags,
  buildRouteFromGeometry,
  buildRouteFromIgn,
  type IgnRoute,
} from './route';

/** API publique de calcul d'itinéraire de la Géoplateforme (IGN, BD TOPO). */
const IGN_BASE = 'https://data.geopf.fr/navigation/itineraire';
const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';
const LOCAL_RESULT_RADIUS_METERS = 250_000;
const MAX_ROUTE_PROPOSALS = 3;

interface IgnCandidate {
  key: string;
  optimization: 'fastest' | 'shortest';
  resource?: 'bdtopo-osrm' | 'bdtopo-pgr';
  constraints?: string;
  intermediates?: string;
  /** Demande les noms de voies PGR pour détecter les péages. */
  includeSteps?: boolean;
}

interface BuiltCandidate {
  key: string;
  route: RouteOption;
}

interface RoutesResult {
  routes: RouteOption[];
  usedFallback: boolean;
}

export interface FetchRoutesOptions {
  /** Ne calcule que l’itinéraire de référence (plus rapide, sans filtre). */
  baselineOnly?: boolean;
  /** Appelé dès qu’une nouvelle proposition d’itinéraire est prête. */
  onPartialRoutes?: (routes: RouteOption[]) => void;
}

const ROUTE_CACHE_PREFIX = 'goodny:route-cache:v4:';
const ROUTE_CACHE_TTL_MS = 30 * 60 * 1000;
const ROUTE_CACHE_MAX_ENTRIES = 6;
const ROUTE_CACHE_MAX_BYTES = 3_000_000;
const routeCacheMemory = new Map<string, { ts: number; data: RoutesResult }>();

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function buildRouteCacheKey(
  origin: LatLng,
  destination: LatLng,
  mode: TravelMode,
  filters: RouteFilters | undefined,
  waypoints: Place[],
  baselineOnly: boolean,
): string {
  return JSON.stringify({
    o: [origin.lat.toFixed(5), origin.lng.toFixed(5)],
    d: [destination.lat.toFixed(5), destination.lng.toFixed(5)],
    mode,
    f: filters
      ? [
          Boolean(filters.avoidHighway),
          Boolean(filters.avoidToll),
          Boolean(filters.preferExterior),
          Boolean(filters.avoidUnpaved),
        ]
      : null,
    w: waypoints.map((place) => [place.lat.toFixed(5), place.lng.toFixed(5)]),
    baselineOnly,
  });
}

function readRouteCache(key: string): RoutesResult | null {
  const fullKey = ROUTE_CACHE_PREFIX + key;
  const cached = routeCacheMemory.get(fullKey);
  if (cached) {
    if (Date.now() - cached.ts <= ROUTE_CACHE_TTL_MS) return cached.data;
    routeCacheMemory.delete(fullKey);
  }
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: RoutesResult };
    if (
      !parsed.ts ||
      !parsed.data ||
      !Array.isArray(parsed.data.routes) ||
      Date.now() - parsed.ts > ROUTE_CACHE_TTL_MS
    ) {
      localStorage.removeItem(fullKey);
      return null;
    }
    routeCacheMemory.set(fullKey, { ts: parsed.ts, data: parsed.data });
    return parsed.data;
  } catch {
    return null;
  }
}

function writeRouteCache(key: string, data: RoutesResult): void {
  if (data.usedFallback) return;
  const fullKey = ROUTE_CACHE_PREFIX + key;
  const entry = { ts: Date.now(), data };
  routeCacheMemory.set(fullKey, entry);
  while (routeCacheMemory.size > 8) {
    const oldest = routeCacheMemory.keys().next().value;
    if (!oldest) break;
    routeCacheMemory.delete(oldest);
  }
  try {
    if (typeof localStorage === 'undefined') return;
    const value = JSON.stringify(entry);
    localStorage.setItem(fullKey, value);
    const items: Array<{ key: string; ts: number; size: number }> = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const itemKey = localStorage.key(i);
      if (!itemKey || !itemKey.startsWith(ROUTE_CACHE_PREFIX)) continue;
      const raw = localStorage.getItem(itemKey) ?? '';
      let ts = 0;
      try {
        ts = Number((JSON.parse(raw) as { ts?: number }).ts) || 0;
      } catch {
        ts = 0;
      }
      items.push({ key: itemKey, ts, size: itemKey.length + raw.length });
    }
    items.sort((a, b) => a.ts - b.ts);
    let totalSize = items.reduce((sum, item) => sum + item.size, 0);
    while (
      (items.length > ROUTE_CACHE_MAX_ENTRIES || totalSize > ROUTE_CACHE_MAX_BYTES) &&
      items.length > 0
    ) {
      const oldest = items.shift()!;
      if (oldest.key === fullKey) continue;
      localStorage.removeItem(oldest.key);
      totalSize -= oldest.size;
    }
  } catch {
    try {
      localStorage.removeItem(fullKey);
    } catch {
      // Stockage indisponible ou plein : le cache mémoire reste actif.
    }
  }
}

function detourPoint(origin: LatLng, destination: LatLng, km: number, side: 1 | -1): string {
  const midLat = (origin.lat + destination.lat) / 2;
  const midLng = (origin.lng + destination.lng) / 2;
  const cosLat = Math.max(0.1, Math.cos((midLat * Math.PI) / 180));
  const dx = (destination.lng - origin.lng) * cosLat;
  const dy = destination.lat - origin.lat;
  const length = Math.hypot(dx, dy) || 1;
  const px = (-dy / length) * side;
  const py = (dx / length) * side;
  const lng = midLng + (px * km) / (111.32 * cosLat);
  const lat = midLat + (py * km) / 111.32;
  return `${lng.toFixed(6)},${lat.toFixed(6)}`;
}

function routeSignature(route: RouteOption): string {
  if (route.coords.length === 0) return '';
  const picks = new Set<number>();
  for (let i = 0; i <= 20; i += 1) {
    picks.add(Math.round((i * (route.coords.length - 1)) / 20));
  }
  return [...picks]
    .sort((a, b) => a - b)
    .map((index) => {
      const point = route.coords[index]!;
      return `${point[0].toFixed(4)},${point[1].toFixed(4)}`;
    })
    .join('|');
}

async function fetchIgnCandidate(
  origin: LatLng,
  destination: Place,
  mode: TravelMode,
  candidate: IgnCandidate,
  signal?: AbortSignal,
): Promise<IgnRoute> {
  const url = new URL(IGN_BASE);
  const isPgr = candidate.resource === 'bdtopo-pgr';
  url.searchParams.set('resource', candidate.resource ?? 'bdtopo-osrm');
  url.searchParams.set('start', `${origin.lng.toFixed(6)},${origin.lat.toFixed(6)}`);
  url.searchParams.set('end', `${destination.lng.toFixed(6)},${destination.lat.toFixed(6)}`);
  url.searchParams.set('profile', mode);
  url.searchParams.set('optimization', candidate.optimization);
  url.searchParams.set('geometryFormat', 'geojson');
  // PGR : getSteps=false par défaut pour la vitesse. Pour « Sans péage », on
  // demande les noms de voies afin d’écarter seulement les autoroutes à péage.
  const pgrWithSteps = isPgr && Boolean(candidate.includeSteps);
  url.searchParams.set('getSteps', isPgr ? (pgrWithSteps ? 'true' : 'false') : 'true');
  url.searchParams.set('getBbox', 'false');
  if (pgrWithSteps) {
    url.searchParams.set('waysAttributes', 'name|nom_1_droite|nom_1_gauche|cpx_toponyme_route_nommee');
  } else if (!isPgr) {
    url.searchParams.set('waysAttributes', 'name');
  }
  if (candidate.constraints) url.searchParams.set('constraints', candidate.constraints);
  if (candidate.intermediates) url.searchParams.set('intermediates', candidate.intermediates);

  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Géoplateforme ${response.status}`);
  const data = (await response.json()) as IgnRoute;
  const coords = data.geometry?.coordinates ?? [];
  if (coords.length < 2 || !(data.distance && data.distance > 0)) {
    throw new Error('Géoplateforme : aucun itinéraire');
  }
  return data;
}

function labelIgnRoutes(items: BuiltCandidate[]): RouteOption[] {
  const sorted = [...items].sort((a, b) => a.route.duration - b.route.duration);
  const fastest = sorted[0]?.route;
  const shortest = sorted.reduce<RouteOption | null>(
    (best, item) => (!best || item.route.distance < best.distance ? item.route : best),
    null,
  );
  let detourCount = 0;
  let exteriorCount = 0;
  return sorted.map((item, index) => {
    let label = 'Autre itinéraire';
    if (item.key.startsWith('exterior')) {
      exteriorCount += 1;
      label =
        exteriorCount === 1
          ? 'Extérieur'
          : exteriorCount === 2
            ? 'Extérieur bis'
            : 'Autre extérieur';
    } else if (index === 0) label = 'Le plus rapide';
    else if (item.key === 'no-highway') label = 'Sans autoroute';
    else if (item.key.startsWith('detour')) {
      detourCount += 1;
      label = detourCount === 1 ? 'Itinéraire bis' : 'Autre itinéraire';
    } else if (item.key === 'shortest') label = 'Le plus court';
    else if (
      shortest &&
      item.route.distance <= shortest.distance * 1.001 &&
      item.route.distance < (fastest?.distance ?? Infinity) * 0.995
    ) {
      label = 'Le plus court';
    }
    return { ...item.route, label };
  });
}

/**
 * Récupère au moins 3 itinéraires via l'API Géoplateforme (voiture ou piéton).
 * Les variantes combinent plus rapide, plus court, sans autoroute et détours.
 * En cas d'échec réseau, renvoie un itinéraire estimé afin que l'app reste utilisable.
 */
export async function fetchRoutes(
  origin: LatLng,
  destination: Place,
  signal?: AbortSignal,
  mode: TravelMode = 'car',
  filters?: RouteFilters,
  waypoints: Place[] = [],
  options?: FetchRoutesOptions,
): Promise<{ routes: RouteOption[]; usedFallback: boolean }> {
  const destLatLng: LatLng = { lat: destination.lat, lng: destination.lng };
  const straightKm = haversineMeters(origin, destLatLng) / 1000;
  // Assez large pour contourner un centre-ville, sans détour démesuré sur long trajet.
  const detourKm = Math.min(12, Math.max(0.9, straightKm * 0.1));
  const midpoint: LatLng = {
    lat: (origin.lat + destination.lat) / 2,
    lng: (origin.lng + destination.lng) / 2,
  };
  const noHighway = JSON.stringify({
    constraintType: 'banned',
    key: 'waytype',
    operator: '=',
    value: 'autoroute',
  });
  const carFilters = mode === 'car' ? filters : undefined;
  const avoidHighway = Boolean(carFilters?.avoidHighway);
  const avoidTollOnly = Boolean(carFilters?.avoidToll && !avoidHighway);
  const avoidUnpaved = Boolean(carFilters?.avoidUnpaved);
  const exterior = Boolean(carFilters?.preferExterior);
  const baselineOnly = Boolean(options?.baselineOnly);
  const cacheKey = buildRouteCacheKey(origin, destLatLng, mode, filters, waypoints, baselineOnly);
  const cached = readRouteCache(cacheKey);
  if (cached) return cached;
  // « Sans route non goudronnée » utilise bdtopo-pgr avec une vraie contrainte
  // sur la nature des voies (chemin, route empierrée), pas un tri sur les noms.
  const usePgr = mode === 'car' && !baselineOnly && avoidUnpaved;
  const pgrNatureConstraints = avoidUnpaved
    ? [
        { constraintType: 'banned', key: 'nature', operator: '=', value: 'chemin' },
        { constraintType: 'banned', key: 'nature', operator: '=', value: 'route_empierree' },
      ]
    : [];
  const pgrHighwayConstraint = {
    constraintType: 'banned',
    key: 'waytype',
    operator: '=',
    value: 'autoroute',
  };
  // « Sans péage » ne bannit pas les autoroutes : il garde les autoroutes
  // gratuites et écarte les trajets à péage après lecture des noms de voies.
  const pgrConstraint = [
    ...pgrNatureConstraints,
    ...(avoidHighway ? [pgrHighwayConstraint] : []),
  ]
    .map((constraint) => JSON.stringify(constraint))
    .join('|');
  const pgrNoHighwayConstraint = [...pgrNatureConstraints, pgrHighwayConstraint]
    .map((constraint) => JSON.stringify(constraint))
    .join('|');
  // Les détours PGR avec point intermédiaire coûtent ~16 s sur long trajet :
  // on les réserve aux trajets courts et on garde des variantes directes.
  const pgrAllowDetour = straightKm <= 100;
  // « Sans péage » garde les autoroutes gratuites : les trajets à péage sont
  // écartés après analyse des noms de voies, puis remplacés par un trajet sans autoroute.
  const carConstraint = avoidHighway || (avoidTollOnly && exterior) ? noHighway : undefined;
  const withCarConstraint = (candidate: IgnCandidate): IgnCandidate =>
    mode === 'car' && carConstraint ? { ...candidate, constraints: carConstraint } : candidate;
  const pgrCandidate = (
    key: string,
    optimization: 'fastest' | 'shortest',
    intermediates?: string,
    constraints = pgrConstraint,
    includeSteps = true,
  ): IgnCandidate => ({
    key,
    optimization,
    resource: 'bdtopo-pgr',
    constraints,
    ...(intermediates ? { intermediates } : {}),
    ...(includeSteps ? { includeSteps: true } : {}),
  });
  const stopsPath = waypoints
    .slice(0, 15)
    .map((place) => `${place.lng.toFixed(6)},${place.lat.toFixed(6)}`)
    .join('|');
  const withPath = (candidate: IgnCandidate): IgnCandidate => {
    const parts = [stopsPath, candidate.intermediates].filter(Boolean);
    return parts.length > 0 ? { ...candidate, intermediates: parts.join('|') } : candidate;
  };

  const baseRaw: IgnCandidate[] =
    mode !== 'car'
      ? [
          { key: 'fastest', optimization: 'fastest' },
          { key: 'shortest', optimization: 'shortest' },
          {
            key: 'detour-left',
            optimization: 'fastest',
            intermediates: detourPoint(origin, destLatLng, detourKm, 1),
          },
        ]
      : baselineOnly
        ? [{ key: 'baseline', optimization: 'fastest' }]
        : usePgr
          ? exterior
            ? [
                pgrCandidate('exterior-left', 'fastest', detourPoint(origin, destLatLng, detourKm, 1)),
                pgrCandidate('exterior-right', 'fastest', detourPoint(origin, destLatLng, detourKm, -1)),
                pgrCandidate('exterior-far', 'fastest', detourPoint(origin, destLatLng, detourKm * 2.2, 1)),
                ...(avoidTollOnly
                  ? [
                      pgrCandidate(
                        'exterior-left-no-highway',
                        'fastest',
                        detourPoint(origin, destLatLng, detourKm, 1),
                        pgrNoHighwayConstraint,
                        false,
                      ),
                    ]
                  : []),
              ]
            : [
                pgrCandidate('fastest', 'fastest'),
                pgrCandidate('shortest', 'shortest'),
                ...(avoidTollOnly
                  ? [
                      pgrCandidate(
                        'no-highway',
                        'fastest',
                        undefined,
                        pgrNoHighwayConstraint,
                        false,
                      ),
                      pgrCandidate(
                        'no-highway-shortest',
                        'shortest',
                        undefined,
                        pgrNoHighwayConstraint,
                        false,
                      ),
                      ...(pgrAllowDetour
                        ? [
                            pgrCandidate(
                              'detour-left',
                              'fastest',
                              detourPoint(origin, destLatLng, detourKm, 1),
                            ),
                          ]
                        : []),
                    ]
                  : avoidHighway
                    ? pgrAllowDetour
                      ? [
                          pgrCandidate(
                            'detour-left',
                            'fastest',
                            detourPoint(origin, destLatLng, detourKm, 1),
                          ),
                        ]
                      : []
                    : [
                        pgrCandidate(
                          'no-highway',
                          'fastest',
                          undefined,
                          pgrNoHighwayConstraint,
                          false,
                        ),
                      ]),
              ]
          : exterior
            ? [
                {
                  key: 'exterior-left',
                  optimization: 'fastest',
                  intermediates: detourPoint(origin, destLatLng, detourKm, 1),
                },
                {
                  key: 'exterior-right',
                  optimization: 'fastest',
                  intermediates: detourPoint(origin, destLatLng, detourKm, -1),
                },
                {
                  key: 'exterior-far',
                  optimization: 'fastest',
                  intermediates: detourPoint(origin, destLatLng, detourKm * 2.2, 1),
                },
              ]
            : [
                { key: 'fastest', optimization: 'fastest' },
                { key: 'shortest', optimization: 'shortest' },
                { key: 'no-highway', optimization: 'fastest', constraints: noHighway },
              ];
  const baseCandidates: IgnCandidate[] = baseRaw
    .map(withPath)
    .map((candidate) => (usePgr || baselineOnly ? candidate : withCarConstraint(candidate)));
  const extraRaw: IgnCandidate[] =
    baselineOnly
      ? []
      : mode === 'car' && usePgr
        ? exterior
          ? avoidTollOnly
            ? []
            : [
                pgrCandidate('exterior-far-right', 'fastest', detourPoint(origin, destLatLng, detourKm * 2.2, -1)),
                pgrCandidate('exterior-more', 'fastest', detourPoint(origin, destLatLng, detourKm * 3.5, 1)),
                pgrCandidate('exterior-more-right', 'fastest', detourPoint(origin, destLatLng, detourKm * 3.5, -1)),
              ]
          : pgrAllowDetour
            ? [
                pgrCandidate('detour-right', 'fastest', detourPoint(origin, destLatLng, detourKm, -1)),
                pgrCandidate('detour-far', 'fastest', detourPoint(origin, destLatLng, detourKm * 2.2, 1)),
                pgrCandidate(
                  'detour-far-right',
                  'fastest',
                  detourPoint(origin, destLatLng, detourKm * 2.2, -1),
                ),
              ]
            : []
        : mode === 'car' && exterior
          ? [
              {
                key: 'exterior-far-right',
                optimization: 'fastest',
                intermediates: detourPoint(origin, destLatLng, detourKm * 2.2, -1),
              },
              {
                key: 'exterior-more',
                optimization: 'fastest',
                intermediates: detourPoint(origin, destLatLng, detourKm * 3.5, 1),
              },
              {
                key: 'exterior-more-right',
                optimization: 'fastest',
                intermediates: detourPoint(origin, destLatLng, detourKm * 3.5, -1),
              },
            ]
          : [
              {
                key: 'detour-right',
                optimization: 'fastest',
                intermediates: detourPoint(origin, destLatLng, detourKm, -1),
              },
              {
                key: 'detour-far',
                optimization: 'fastest',
                intermediates: detourPoint(origin, destLatLng, detourKm * 2.2, 1),
              },
              {
                key: 'detour-far-right',
                optimization: 'fastest',
                intermediates: detourPoint(origin, destLatLng, detourKm * 2.2, -1),
              },
              ...(mode === 'car' && avoidTollOnly
                ? [
                    {
                      key: 'detour-right-no-highway',
                      optimization: 'fastest' as const,
                      constraints: noHighway,
                      intermediates: detourPoint(origin, destLatLng, detourKm * 1.8, -1),
                    },
                    {
                      key: 'detour-far-no-highway',
                      optimization: 'fastest' as const,
                      constraints: noHighway,
                      intermediates: detourPoint(origin, destLatLng, detourKm * 3.2, 1),
                    },
                  ]
                : []),
            ];
  const extraCandidates: IgnCandidate[] = extraRaw
    .map(withPath)
    .map((candidate) => (usePgr ? candidate : withCarConstraint(candidate)));
  const limit = baselineOnly ? 1 : MAX_ROUTE_PROPOSALS;

  try {
    const eligible: BuiltCandidate[] = [];
    // Variantes extérieures écartées par le filtre de centre-ville : on les garde
    // en réserve pour compléter à 3 trajets si les autres ne suffisent pas.
    const centerRejected: Array<{ candidate: BuiltCandidate; clearance: number }> = [];
    const unique: BuiltCandidate[] = [];
    const seen = new Set<string>();
    const clearanceThreshold = Math.max(250, detourKm * 350);
    const addBuilt = (candidate: IgnCandidate, raw: IgnRoute) => {
      const key = candidate.key;
      const isPgrRoute = candidate.resource === 'bdtopo-pgr';
      const builtRoute = isPgrRoute
        ? buildRouteFromGeometry(raw, `route-${mode}-${key}`)
        : buildRouteFromIgn(raw, `route-${mode}-${key}`);
      if (builtRoute.coords.length < 2 || builtRoute.distance <= 0) return;
      let tags = builtRoute.tags;
      if (usePgr) {
        const pgrNameTags = candidate.includeSteps ? buildIgnRouteTags(raw) : undefined;
        const noHighwayRoute = avoidHighway || key.includes('no-highway');
        if (pgrNameTags) {
          tags = {
            highway: noHighwayRoute ? false : pgrNameTags.highway,
            toll: noHighwayRoute ? false : pgrNameTags.toll,
            exterior: key.startsWith('exterior') || pgrNameTags.exterior,
          };
        } else {
          // Sans noms de voies PGR, on ne montre que les types garantis par les filtres.
          tags = {
            highway: false,
            toll: false,
            exterior: key.startsWith('exterior'),
          };
        }
      } else if (tags) {
        if (key.startsWith('exterior') || avoidHighway || key.includes('no-highway')) {
          tags = {
            ...tags,
            ...(key.startsWith('exterior') ? { exterior: true } : {}),
            ...(avoidHighway || key.includes('no-highway')
              ? { highway: false, toll: false }
              : {}),
          };
        }
      }
      const route: RouteOption = { ...builtRoute, tags };
      const built = { key, route };
      if (mode === 'car' && !baselineOnly) {
        if (avoidTollOnly && route.tags?.toll) return;
        if (key.startsWith('exterior') && straightKm >= 1.5 && straightKm <= 40) {
          const clearance = pointToPolylineMeters(midpoint, route.coords);
          if (clearance < clearanceThreshold) {
            centerRejected.push({ candidate: built, clearance });
            return;
          }
        }
      }
      eligible.push(built);
      const signature = routeSignature(route);
      if (!signature || seen.has(signature)) return;
      seen.add(signature);
      unique.push(built);
    };

    const emitPartial = () => {
      if (!options?.onPartialRoutes || signal?.aborted || unique.length === 0) return;
      options.onPartialRoutes(labelIgnRoutes(unique.slice(0, limit)));
    };

    await Promise.all(
      baseCandidates.map(async (candidate) => {
        try {
          const raw = await fetchIgnCandidate(origin, destination, mode, candidate, signal);
          addBuilt(candidate, raw);
          emitPartial();
        } catch (error) {
          if (signal?.aborted || isAbortError(error)) throw error;
        }
      }),
    );

    for (const candidate of extraCandidates) {
      if (unique.length >= limit) break;
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      try {
        const raw = await fetchIgnCandidate(origin, destination, mode, candidate, signal);
        addBuilt(candidate, raw);
        emitPartial();
      } catch (error) {
        if (signal?.aborted || isAbortError(error)) throw error;
      }
    }

    // Complète avec les variantes extérieures les plus éloignées du centre.
    if (unique.length < limit && centerRejected.length > 0) {
      centerRejected.sort((a, b) => b.clearance - a.clearance);
      for (const item of centerRejected) {
        if (unique.length >= limit) break;
        eligible.push(item.candidate);
        const signature = routeSignature(item.candidate.route);
        if (!signature || seen.has(signature)) continue;
        seen.add(signature);
        unique.push(item.candidate);
        emitPartial();
      }
    }

    if (eligible.length === 0) throw new Error('Géoplateforme : aucun itinéraire');
    const uniqueKeys = new Set(unique.map((item) => item.key));
    const sameGeometry = eligible.filter((item) => !uniqueKeys.has(item.key));
    const selected = [...unique, ...sameGeometry].slice(0, limit);
    const result: RoutesResult = { routes: labelIgnRoutes(selected), usedFallback: false };
    writeRouteCache(cacheKey, result);
    return result;
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw error;
    return {
      routes: [buildFallbackRoute(origin, destination, mode)],
      usedFallback: true,
    };
  }
}

interface NominatimResult {
  place_id: number | string;
  name?: string;
  display_name?: string;
  lat: string;
  lon: string;
  category?: string;
  type?: string;
  addresstype?: string;
  place_rank?: number;
}

/** Rangs Nominatim des villes, villages et limites administratives (les lieux précis sont ≥ 25). */
const FAR_PLACE_MAX_RANK = 20;

function inferCategory(raw: NominatimResult): Category {
  const kind = `${raw.category ?? ''} ${raw.type ?? ''}`.toLowerCase();
  if (/restaurant|food|fast_food|bistro/.test(kind)) return 'restaurant';
  if (/cafe|coffee|bakery|tea/.test(kind)) return 'cafe';
  if (/fuel|gas|petrol/.test(kind)) return 'fuel';
  if (/parking/.test(kind)) return 'parking';
  if (/hotel|hostel|guest_house|motel/.test(kind)) return 'hotel';
  if (/supermarket|shop|mall|convenience|marketplace/.test(kind)) return 'shop';
  if (/railway|station|aerodrome|airport|bus/.test(kind)) return 'transport';
  if (/park|garden|theatre|cinema|attraction|zoo/.test(kind)) return 'leisure';
  return 'landmark';
}

/** Cadre de recherche doux (environ 50 km) autour d'un point. */
function nominatimViewbox(center: LatLng): string {
  const dLat = 0.45;
  const dLng = 0.7;
  return [center.lng - dLng, center.lat - dLat, center.lng + dLng, center.lat + dLat]
    .map((value) => value.toFixed(3))
    .join(',');
}

/**
 * Recherche d'adresses via Nominatim (OpenStreetMap), limitée à 5 résultats.
 * `near` est la position réelle de l'utilisateur, utilisée pour privilégier les
 * lieux proches et écarter les homonymes lointains. Sans position, la recherche
 * reste possible dans le monde entier.
 */
export async function searchOnlinePlaces(
  query: string,
  near?: LatLng,
  signal?: AbortSignal,
): Promise<Place[]> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
    'accept-language': 'fr',
    dedupe: '1',
    q: query,
  });
  if (near) {
    // Biais doux autour du point de recherche : les résultats proches passent
    // devant les homonymes lointains, sans interdire une recherche ailleurs.
    params.set('viewbox', nominatimViewbox(near));
    params.set('bounded', '0');
  }
  const response = await fetch(`${NOMINATIM_BASE}?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Nominatim ${response.status}`);
  const data = (await response.json()) as NominatimResult[];
  if (!Array.isArray(data)) return [];

  const queryTokens = normalizeText(query)
    .split(/\s+/)
    .filter((token) => token.length >= 2);

  const relevant = data.filter((raw) => {
    const lat = Number.parseFloat(raw.lat);
    const lng = Number.parseFloat(raw.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    if (!near) return true;
    if (haversineMeters(near, { lat, lng }) <= LOCAL_RESULT_RADIUS_METERS) return true;
    // Au-delà de 250 km du point de recherche, on ne garde qu'un lieu de niveau
    // localité (ville, village, région…) dont le nom ou l'adresse contient la saisie.
    // Ex. « Lyon » reste trouvé, mais un café japonais nommé « ZZZZ » ou un héliport
    // brésilien sont écartés.
    const isLocality = (raw.place_rank ?? 30) <= FAR_PLACE_MAX_RANK;
    if (!isLocality) return false;
    const haystack = normalizeText(`${raw.name ?? ''} ${raw.display_name ?? ''}`);
    return queryTokens.some((token) => haystack.includes(token));
  });

  return relevant
    .map((raw): Place | null => {
      const lat = Number.parseFloat(raw.lat);
      const lng = Number.parseFloat(raw.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const display = (raw.display_name ?? '').trim();
      const first = raw.name?.trim() || display.split(',')[0]?.trim() || 'Lieu sans nom';
      const rest = display
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      const addressParts = raw.name && rest[0] === raw.name ? rest.slice(1) : rest;
      const address = addressParts.slice(0, 4).join(', ') || display || 'Adresse sur la carte';
      return {
        id: `online-${raw.place_id}`,
        name: first,
        address,
        lat,
        lng,
        category: inferCategory(raw),
        source: 'online',
      };
    })
    .filter((item): item is Place => item !== null);
}
