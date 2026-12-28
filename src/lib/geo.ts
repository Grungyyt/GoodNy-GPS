import type { LatLng, LngLat } from '../types';

const EARTH_RADIUS_M = 6_371_000;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lngLatToLatLng([lng, lat]: LngLat): LatLng {
  return { lat, lng };
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Supprime les points consécutifs identiques d'une géométrie. */
export function cleanCoords(coords: LngLat[]): LngLat[] {
  const out: LngLat[] = [];
  for (const c of coords) {
    if (!Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue;
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev[0] - c[0]) < 1e-9 && Math.abs(prev[1] - c[1]) < 1e-9) continue;
    out.push(c);
  }
  return out;
}

/** Distances cumulées (en mètres) le long d'une polyligne. */
export function cumulativeAlong(coords: LngLat[]): number[] {
  const result: number[] = [];
  let total = 0;
  for (let i = 0; i < coords.length; i += 1) {
    if (i > 0) {
      total += haversineMeters(lngLatToLatLng(coords[i - 1]), lngLatToLatLng(coords[i]));
    }
    result.push(total);
  }
  return result;
}

export interface RoutePoint {
  position: LatLng;
  bearing: number;
}

/** Position et cap (0° = nord) à une distance donnée le long d'un itinéraire. */
export function pointAlongRoute(
  coords: LngLat[],
  cumulative: number[],
  distance: number,
): RoutePoint {
  if (coords.length === 0) return { position: { lat: 0, lng: 0 }, bearing: 0 };
  if (coords.length === 1) return { position: lngLatToLatLng(coords[0]), bearing: 0 };

  const total = cumulative[cumulative.length - 1] ?? 0;
  const d = clamp(distance, 0, total);

  let lo = 0;
  let hi = coords.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] <= d) lo = mid;
    else hi = mid;
  }
  const i = Math.min(lo, coords.length - 2);
  const a = coords[i];
  const b = coords[i + 1];
  const segLen = cumulative[i + 1] - cumulative[i];
  const t = segLen > 1e-6 ? clamp((d - cumulative[i]) / segLen, 0, 1) : 0;

  const lng = a[0] + (b[0] - a[0]) * t;
  const lat = a[1] + (b[1] - a[1]) * t;

  let from = a;
  let to = b;
  if (segLen < 0.05 && i > 0) {
    from = coords[i - 1];
    to = a;
  }
  const bearing = bearingBetween(from, to);

  return { position: { lat, lng }, bearing };
}

export function bearingBetween(a: LngLat, b: LngLat): number {
  const latRad = toRad((a[1] + b[1]) / 2);
  const dLat = b[1] - a[1];
  const dLng = (b[0] - a[0]) * Math.cos(latRad);
  if (Math.abs(dLat) < 1e-12 && Math.abs(dLng) < 1e-12) return 0;
  const angle = (Math.atan2(dLng, dLat) * 180) / Math.PI;
  return (angle + 360) % 360;
}

/** Déplace un point d'une distance (m) dans un azimut donné. */
export function offsetLatLng(point: LatLng, meters: number, bearingDeg: number): LatLng {
  const bearing = toRad(bearingDeg);
  const lat = point.lat + (meters * Math.cos(bearing)) / 111_320;
  const lng =
    point.lng + (meters * Math.sin(bearing)) / (111_320 * Math.max(0.2, Math.cos(toRad(point.lat))));
  return { lat, lng };
}

/** Distance minimale (m) entre un point et une polyligne, projection locale. */
export function pointToPolylineMeters(point: LatLng, coords: LngLat[]): number {
  if (coords.length === 0) return Infinity;
  const cosLat = Math.cos(toRad(point.lat));
  const project = (c: LngLat) => ({
    x: (c[0] - point.lng) * 111_320 * cosLat,
    y: (c[1] - point.lat) * 110_540,
  });
  if (coords.length === 1) {
    const p = project(coords[0]);
    return Math.hypot(p.x, p.y);
  }
  let best = Infinity;
  let prev = project(coords[0]);
  for (let i = 1; i < coords.length; i += 1) {
    const cur = project(coords[i]);
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? clamp(-(prev.x * dx + prev.y * dy) / len2, 0, 1) : 0;
    const cx = prev.x + dx * t;
    const cy = prev.y + dy * t;
    best = Math.min(best, Math.hypot(cx, cy));
    prev = cur;
  }
  return best;
}

export interface RouteProjection {
  /** Distance parcourue le long de l'itinéraire jusqu'au point projeté, en mètres. */
  traveled: number;
  /** Distance entre le point et l'itinéraire, en mètres. */
  distanceFromRoute: number;
}

/**
 * Projette un point sur la polyligne d'un itinéraire (projection locale en mètres).
 * Renvoie la distance parcourue correspondante et l'écart à l'itinéraire.
 */
export function projectPointOnRoute(
  point: LatLng,
  coords: LngLat[],
  cumulative: number[],
): RouteProjection {
  if (coords.length === 0 || cumulative.length !== coords.length) {
    return { traveled: 0, distanceFromRoute: Infinity };
  }
  const cosLat = Math.cos(toRad(point.lat));
  const project = (c: LngLat) => ({
    x: (c[0] - point.lng) * 111_320 * cosLat,
    y: (c[1] - point.lat) * 110_540,
  });
  if (coords.length === 1) {
    const p = project(coords[0]);
    return { traveled: 0, distanceFromRoute: Math.hypot(p.x, p.y) };
  }

  let bestDistance = Infinity;
  let bestTraveled = 0;
  let prev = project(coords[0]);
  for (let i = 1; i < coords.length; i += 1) {
    const cur = project(coords[i]);
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? clamp(-(prev.x * dx + prev.y * dy) / len2, 0, 1) : 0;
    const cx = prev.x + dx * t;
    const cy = prev.y + dy * t;
    const distance = Math.hypot(cx, cy);
    if (distance < bestDistance) {
      const from = cumulative[i - 1] ?? 0;
      const segment = Math.max(0, (cumulative[i] ?? 0) - from);
      bestDistance = distance;
      bestTraveled = from + segment * t;
    }
    prev = cur;
  }
  return { traveled: bestTraveled, distanceFromRoute: bestDistance };
}

/** Hash déterministe et positif dérivé d'une géométrie. */
export function geometrySeed(coords: LngLat[]): number {
  let hash = 2166136261;
  const stride = Math.max(1, Math.floor(coords.length / 24));
  for (let i = 0; i < coords.length; i += stride) {
    hash ^= Math.round(coords[i][0] * 100_000);
    hash = Math.imul(hash, 16777619);
    hash ^= Math.round(coords[i][1] * 100_000);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const oneDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const zeroDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function formatDistance(meters: number): string {
  const safe = Math.max(0, meters);
  if (safe < 1000) {
    return `${Math.max(10, Math.round(safe / 10) * 10)} m`;
  }
  const km = safe / 1000;
  return `${km < 10 ? oneDecimal.format(km) : zeroDecimal.format(km)} km`;
}

export function formatDuration(seconds: number): string {
  const totalMinutes = Math.max(1, Math.round(Math.max(0, seconds) / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours} h ${String(minutes).padStart(2, '0')}` : `${hours} h`;
}

export function formatDelay(seconds: number): string {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) return `+${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `+${hours} h ${String(minutes).padStart(2, '0')}` : `+${hours} h`;
}

const timeFormatter = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
});

export function formatEta(date: Date): string {
  return timeFormatter.format(date);
}

export function formatReportAge(minutesAgo: number, createdAt?: number): string {
  const minutes = createdAt
    ? Math.max(0, Math.floor((Date.now() - createdAt) / 60_000))
    : Math.max(0, Math.round(minutesAgo));
  if (minutes < 1) return 'À l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} j`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count > 1 ? (plural ?? `${singular}s`) : singular}`;
}
