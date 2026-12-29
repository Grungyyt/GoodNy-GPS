import type { LatLng, LngLat, TrafficBand, WazeTrafficInfo } from '../types';
import { apiUrl } from './reportsApi';

/** Le serveur n'a pas de flux Waze configuré : on n'appelle plus /traffic jusqu'au rechargement. */
let trafficUnavailable = false;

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
