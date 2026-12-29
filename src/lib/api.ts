import type { Category, LatLng, Place, RouteFilters, RouteOption, TravelMode } from '../types';
import { haversineMeters, normalizeText } from './geo';
import {
  buildFallbackRoute,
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
  constraints?: string;
  intermediates?: string;
}

interface BuiltCandidate {
  key: string;
  route: RouteOption;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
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
  url.searchParams.set('resource', 'bdtopo-osrm');
  url.searchParams.set('start', `${origin.lng.toFixed(6)},${origin.lat.toFixed(6)}`);
  url.searchParams.set('end', `${destination.lng.toFixed(6)},${destination.lat.toFixed(6)}`);
  url.searchParams.set('profile', mode);
  url.searchParams.set('optimization', candidate.optimization);
  url.searchParams.set('geometryFormat', 'geojson');
  url.searchParams.set('getSteps', 'true');
  url.searchParams.set('getBbox', 'false');
  url.searchParams.set('waysAttributes', 'name');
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
): Promise<{ routes: RouteOption[]; usedFallback: boolean }> {
  const destLatLng: LatLng = { lat: destination.lat, lng: destination.lng };
  const straightKm = haversineMeters(origin, destLatLng) / 1000;
  const detourKm = Math.min(8, Math.max(0.4, straightKm * 0.05));
  const noHighway = JSON.stringify({
    constraintType: 'banned',
    key: 'waytype',
    operator: '=',
    value: 'autoroute',
  });
  const carFilters = mode === 'car' ? filters : undefined;
  const avoidHighway = Boolean(carFilters?.avoidHighway || carFilters?.avoidToll);
  const exterior = Boolean(carFilters?.preferExterior);
  const carConstraint = avoidHighway ? noHighway : undefined;
  const withCarConstraint = (candidate: IgnCandidate): IgnCandidate =>
    mode === 'car' && carConstraint ? { ...candidate, constraints: carConstraint } : candidate;

  const baseCandidates: IgnCandidate[] =
    mode === 'car'
      ? exterior
        ? [
            withCarConstraint({
              key: 'exterior-left',
              optimization: 'fastest',
              intermediates: detourPoint(origin, destLatLng, detourKm, 1),
            }),
            withCarConstraint({
              key: 'exterior-right',
              optimization: 'fastest',
              intermediates: detourPoint(origin, destLatLng, detourKm, -1),
            }),
            withCarConstraint({
              key: 'exterior-far',
              optimization: 'fastest',
              intermediates: detourPoint(origin, destLatLng, detourKm * 2.2, 1),
            }),
          ]
        : [
            withCarConstraint({ key: 'fastest', optimization: 'fastest' }),
            withCarConstraint({ key: 'shortest', optimization: 'shortest' }),
            withCarConstraint({ key: 'no-highway', optimization: 'fastest', constraints: noHighway }),
          ]
      : [
          { key: 'fastest', optimization: 'fastest' },
          { key: 'shortest', optimization: 'shortest' },
          {
            key: 'detour-left',
            optimization: 'fastest',
            intermediates: detourPoint(origin, destLatLng, detourKm, 1),
          },
        ];
  const extraBase: IgnCandidate[] =
    mode === 'car' && exterior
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
        ];
  const extraCandidates: IgnCandidate[] = extraBase.map(withCarConstraint);

  try {
    const allBuilt: BuiltCandidate[] = [];
    const unique: BuiltCandidate[] = [];
    const seen = new Set<string>();
    const addBuilt = (key: string, raw: IgnRoute) => {
      const route = buildRouteFromIgn(raw, `route-${mode}-${key}`);
      if (route.coords.length < 2 || route.distance <= 0) return;
      const built = { key, route };
      allBuilt.push(built);
      const signature = routeSignature(route);
      if (!signature || seen.has(signature)) return;
      seen.add(signature);
      unique.push(built);
    };

    const settled = await Promise.allSettled(
      baseCandidates.map((candidate) =>
        fetchIgnCandidate(origin, destination, mode, candidate, signal),
      ),
    );
    settled.forEach((result, index) => {
      if (result.status === 'fulfilled') addBuilt(baseCandidates[index]!.key, result.value);
    });

    for (const candidate of extraCandidates) {
      if (unique.length >= MAX_ROUTE_PROPOSALS) break;
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      try {
        const raw = await fetchIgnCandidate(origin, destination, mode, candidate, signal);
        addBuilt(candidate.key, raw);
      } catch (error) {
        if (signal?.aborted || isAbortError(error)) throw error;
      }
    }

    if (allBuilt.length === 0) throw new Error('Géoplateforme : aucun itinéraire');
    const uniqueKeys = new Set(unique.map((item) => item.key));
    const sameGeometry = allBuilt.filter((item) => !uniqueKeys.has(item.key));
    const selected = [...unique, ...sameGeometry].slice(0, MAX_ROUTE_PROPOSALS);
    return { routes: labelIgnRoutes(selected), usedFallback: false };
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
