import type { Category, LatLng, Place, RouteOption } from '../types';
import { haversineMeters, normalizeText } from './geo';
import {
  buildFallbackRoute,
  buildRouteFromOsrm,
  labelRoutes,
  type OsrmRoute,
} from './route';

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving';
const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';
/** Point de recherche par défaut (Paris) quand l'appelant n'en fournit pas. */
const PARIS_CENTER: LatLng = { lat: 48.8566, lng: 2.3522 };
const LOCAL_RESULT_RADIUS_METERS = 250_000;

interface OsrmResponse {
  code?: string;
  routes?: OsrmRoute[];
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Récupère jusqu'à 3 itinéraires voiture via OSRM.
 * En cas d'échec réseau, renvoie un itinéraire estimé afin que l'app reste utilisable.
 */
export async function fetchRoutes(
  origin: LatLng,
  destination: Place,
  signal?: AbortSignal,
): Promise<{ routes: RouteOption[]; usedFallback: boolean }> {
  const url =
    `${OSRM_BASE}/${origin.lng.toFixed(6)},${origin.lat.toFixed(6)};` +
    `${destination.lng.toFixed(6)},${destination.lat.toFixed(6)}` +
    '?overview=full&geometries=geojson&steps=true&alternatives=2&annotations=distance,duration';

  try {
    const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`OSRM ${response.status}`);
    const data = (await response.json()) as OsrmResponse;
    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      throw new Error('OSRM: aucun itinéraire');
    }

    const built = data.routes
      .slice(0, 3)
      .map((raw, index) => buildRouteFromOsrm(raw, `route-${index}`))
      .filter((route) => route.coords.length >= 2 && route.distance > 0);

    if (built.length === 0) throw new Error('OSRM: géométrie vide');
    return { routes: labelRoutes(built), usedFallback: false };
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw error;
    return { routes: [buildFallbackRoute(origin, destination)], usedFallback: true };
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
 * `near` est la position utilisée pour privilégier les lieux proches
 * (position réelle de l'utilisateur, ou Trocadéro en démo).
 */
export async function searchOnlinePlaces(
  query: string,
  near: LatLng = PARIS_CENTER,
  signal?: AbortSignal,
): Promise<Place[]> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
    'accept-language': 'fr',
    dedupe: '1',
    // Biais doux autour du point de recherche : les résultats proches passent
    // devant les homonymes lointains, sans interdire une recherche ailleurs.
    viewbox: nominatimViewbox(near),
    bounded: '0',
    q: query,
  });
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
