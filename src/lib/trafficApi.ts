import type {
  LatLng,
  LngLat,
  TrafficBand,
  WazeAlertBbox,
  WazeMapAlert,
  WazeMapAlertType,
  WazeTrafficInfo,
} from '../types';
import { apiUrl, ReportsApiError } from './reportsApi';

/** Le serveur n'a pas de flux Waze configuré : on n'appelle plus /traffic jusqu'au rechargement. */
let trafficUnavailable = false;
/** Même repli pour les alertes de la carte. */
let alertsUnavailable = false;
const WAZE_ALERT_TYPES: ReadonlySet<string> = new Set([
  'accident',
  'police',
  'hazard',
  'jam',
  'construction',
  'closure',
  'pothole',
]);

function isBand(value: unknown): value is TrafficBand {
  if (!value || typeof value !== 'object') return false;
  const band = value as Record<string, unknown>;
  return (
    typeof band.from === 'number' &&
    Number.isFinite(band.from) &&
    typeof band.to === 'number' &&
    Number.isFinite(band.to) &&
    band.from >= 0 &&
    band.to <= 1 &&
    band.to > band.from &&
    (band.level === 'slow' || band.level === 'heavy')
  );
}

function parseTraffic(raw: unknown): WazeTrafficInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.source !== 'waze') return null;
  const numberFields = [
    'distanceMeters',
    'durationSeconds',
    'staticDurationSeconds',
    'delaySeconds',
    'delayRatio',
    'averageSpeedKmh',
    'slowShare',
    'jamShare',
    'alertCount',
  ] as const;
  for (const field of numberFields) {
    if (typeof data[field] !== 'number' || !Number.isFinite(data[field])) return null;
  }
  const bands = Array.isArray(data.bands) ? data.bands.filter(isBand) : [];
  return {
    source: 'waze',
    distanceMeters: data.distanceMeters as number,
    durationSeconds: data.durationSeconds as number,
    staticDurationSeconds: data.staticDurationSeconds as number,
    delaySeconds: data.delaySeconds as number,
    delayRatio: data.delayRatio as number,
    averageSpeedKmh: data.averageSpeedKmh as number,
    slowdown: data.slowdown === true,
    slowShare: data.slowShare as number,
    jamShare: data.jamShare as number,
    bands,
    alertCount: data.alertCount as number,
  };
}

function validPoint(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

function parseWazeAlerts(raw: unknown): WazeMapAlert[] {
  if (!Array.isArray(raw)) return [];
  const alerts: WazeMapAlert[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const data = item as Record<string, unknown>;
    if (
      typeof data.id !== 'string' ||
      data.id.length === 0 ||
      typeof data.type !== 'string' ||
      !WAZE_ALERT_TYPES.has(data.type) ||
      typeof data.subtype !== 'string' ||
      !validPoint(data.lat, data.lng)
    ) {
      continue;
    }
    let line: LatLng[] | undefined;
    if (Array.isArray(data.line)) {
      const points: LatLng[] = [];
      for (const entry of data.line) {
        if (!entry || typeof entry !== 'object') continue;
        const point = entry as Record<string, unknown>;
        if (validPoint(point.lat, point.lng)) {
          points.push({ lat: point.lat as number, lng: point.lng as number });
        }
      }
      if (points.length >= 2) line = points;
    }
    const alert: WazeMapAlert = {
      id: data.id,
      type: data.type as WazeMapAlertType,
      subtype: data.subtype,
      lat: data.lat as number,
      lng: data.lng as number,
    };
    if (typeof data.street === 'string' && data.street.trim()) alert.street = data.street;
    if (line) alert.line = line;
    for (const field of ['level', 'delaySeconds', 'lengthMeters'] as const) {
      const value = data[field];
      if (typeof value === 'number' && Number.isFinite(value)) alert[field] = value;
    }
    alerts.push(alert);
  }
  return alerts;
}

/**
 * Demande à l'API GoodNy les alertes Waze for Cities dans une zone de la carte.
 * Renvoie null si le flux n'est pas configuré ou ne répond pas : la carte garde
 * alors les seuls signalements de la communauté.
 */
export async function fetchWazeAlerts(
  bbox: WazeAlertBbox,
  signal?: AbortSignal,
): Promise<WazeMapAlert[] | null> {
  if (alertsUnavailable) return null;
  try {
    const params = new URLSearchParams({
      bbox: [bbox.south, bbox.west, bbox.north, bbox.east]
        .map((value) => value.toFixed(6))
        .join(','),
      limit: '200',
    });
    const response = await fetch(apiUrl(`/traffic/alerts?${params.toString()}`), {
      signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (response.status === 503) {
      alertsUnavailable = true;
      return null;
    }
    if (!response.ok) return null;
    const data = (await response.json()) as { alerts?: unknown };
    return parseWazeAlerts(data.alerts);
  } catch {
    return null;
  }
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
  } catch {
    // Réponse non JSON : message générique ci-dessous.
  }
  return `Erreur du serveur (${response.status}).`;
}

export interface ManualFetchResult {
  alerts: WazeMapAlert[];
  /** Nombre total d'alertes Waze récupérées sur toute la France. */
  franceCount: number;
}

/**
 * Fetch manuel Waze (bouton des paramètres, rôle VTH « Access »).
 * Le serveur récupère toute la France et renvoie les alertes de la zone demandée.
 */
export async function manualFetchWazeAlerts(
  bbox: WazeAlertBbox,
  token: string,
  signal?: AbortSignal,
): Promise<ManualFetchResult> {
  const params = new URLSearchParams({
    bbox: [bbox.south, bbox.west, bbox.north, bbox.east]
      .map((value) => value.toFixed(6))
      .join(','),
    limit: '200',
  });
  const response = await fetch(apiUrl(`/traffic/fetch?${params.toString()}`), {
    method: 'POST',
    signal,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as { alerts?: unknown; franceCount?: unknown };
  alertsUnavailable = false;
  return {
    alerts: parseWazeAlerts(data.alerts),
    franceCount:
      typeof data.franceCount === 'number' && Number.isFinite(data.franceCount)
        ? data.franceCount
        : 0,
  };
}

export interface TrafficRouteGeometry {
  coords: LngLat[];
  distance: number;
  baseDuration: number;
}

/**
 * Demande à l'API GoodNy le trafic Waze for Cities pour un trajet OSRM.
 * Renvoie null si le flux n'est pas configuré ou ne répond pas : le site
 * garde alors l'estimation OSRM.
 */
export async function fetchWazeTraffic(
  route: TrafficRouteGeometry,
  origin: LatLng,
  destination: LatLng,
  signal?: AbortSignal,
): Promise<WazeTrafficInfo | null> {
  if (trafficUnavailable) return null;
  try {
    const response = await fetch(apiUrl('/traffic'), {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        route: {
          points: route.coords.map(([lng, lat]) => ({ lat, lng })),
          distanceMeters: Math.max(1, Math.round(route.distance)),
          durationSeconds: Math.max(1, Math.round(route.baseDuration)),
        },
      }),
    });
    if (response.status === 503) {
      trafficUnavailable = true;
      return null;
    }
    if (!response.ok) return null;
    const data = (await response.json()) as { traffic?: unknown };
    return parseTraffic(data.traffic);
  } catch {
    // Réseau coupé ou requête annulée : repli silencieux sur OSRM.
    return null;
  }
}

export interface TrafficRouteWithId extends TrafficRouteGeometry {
  id: string;
}

export type WazeTrafficUnavailableReason = 'unconfigured' | 'unavailable' | 'network';

export interface WazeTrafficRoutesResult {
  traffic: Record<string, WazeTrafficInfo> | null;
  unavailable: WazeTrafficUnavailableReason | null;
}

/** Limite le nombre de points envoyé à l'API (validation serveur : 5000 max). */
function simplifyRouteCoords(coords: LngLat[], maxPoints = 1800): LngLat[] {
  if (coords.length <= maxPoints) return coords;
  const step = (coords.length - 1) / (maxPoints - 1);
  const out: LngLat[] = [];
  for (let i = 0; i < maxPoints; i += 1) {
    out.push(coords[Math.round(i * step)]!);
  }
  return out;
}

/**
 * Demande le trafic Waze pour plusieurs itinéraires en un seul appel API
 * (un seul flux Waze et un seul budget horaire). Renvoie null en cas d'échec.
 */
export async function fetchWazeTrafficRoutes(
  routes: TrafficRouteWithId[],
  origin: LatLng,
  destination: LatLng,
  signal?: AbortSignal,
): Promise<WazeTrafficRoutesResult> {
  if (trafficUnavailable) return { traffic: null, unavailable: 'unconfigured' };
  if (routes.length === 0) return { traffic: null, unavailable: null };
  try {
    const response = await fetch(apiUrl('/traffic'), {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        routes: routes.map((route) => ({
          id: route.id,
          points: simplifyRouteCoords(route.coords).map(([lng, lat]) => ({ lat, lng })),
          distanceMeters: Math.max(1, Math.round(route.distance)),
          durationSeconds: Math.max(1, Math.round(route.baseDuration)),
        })),
      }),
    });
    if (response.status === 503) {
      trafficUnavailable = true;
      return { traffic: null, unavailable: 'unconfigured' };
    }
    if (!response.ok) return { traffic: null, unavailable: 'unavailable' };
    const data = (await response.json()) as { routes?: Array<{ id?: unknown; traffic?: unknown }> };
    if (!Array.isArray(data.routes)) return { traffic: null, unavailable: 'unavailable' };
    const result: Record<string, WazeTrafficInfo> = {};
    for (const item of data.routes) {
      if (typeof item?.id !== 'string') continue;
      const traffic = parseTraffic(item.traffic);
      if (traffic) result[item.id] = traffic;
    }
    return Object.keys(result).length > 0
      ? { traffic: result, unavailable: null }
      : { traffic: null, unavailable: 'unavailable' };
  } catch {
    return { traffic: null, unavailable: 'network' };
  }
}
