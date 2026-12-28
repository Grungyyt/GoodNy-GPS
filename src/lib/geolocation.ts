import type { LatLng } from '../types';
import { DEMO_ORIGIN } from '../data/places';
import { haversineMeters } from './geo';

export type GeoErrorCode = 'denied' | 'timeout' | 'unavailable' | 'unsupported';
export type GeoStatus = 'idle' | 'requesting' | 'granted' | GeoErrorCode;

export interface UserLocation extends LatLng {
  /** true quand la position vient du navigateur ; false = point de démo Trocadéro. */
  isReal: boolean;
  /** Précision annoncée par le navigateur, en mètres. */
  accuracy?: number;
}

export interface UserCoords extends LatLng {
  accuracy?: number;
}

/** Au-delà de cette distance de Paris, la sélection parisienne n'est plus « à proximité ». */
export const FAR_FROM_PARIS_METERS = 40_000;

/** Vrai si la position réelle est trop loin de Paris pour les adresses de démo. */
export function isFarFromParis(location: UserLocation): boolean {
  return location.isReal && haversineMeters(location, DEMO_ORIGIN) > FAR_FROM_PARIS_METERS;
}

export class GeoError extends Error {
  readonly code: GeoErrorCode;

  constructor(code: GeoErrorCode, message: string) {
    super(message);
    this.name = 'GeoError';
    this.code = code;
  }
}

const INLINE_MESSAGES: Record<GeoErrorCode, string> = {
  denied: 'Localisation refusée. GoodNy utilise Trocadéro (démo).',
  timeout: 'La localisation a expiré. GoodNy utilise Trocadéro (démo).',
  unavailable: 'Position introuvable. GoodNy utilise Trocadéro (démo).',
  unsupported: 'Géolocalisation non disponible. GoodNy utilise Trocadéro (démo).',
};

const TOAST_MESSAGES: Record<GeoErrorCode, string> = {
  denied: 'Localisation refusée. Autorisez-la dans les réglages du navigateur.',
  timeout: 'La localisation a expiré. Réessayez.',
  unavailable: 'Position introuvable. Vérifiez que la localisation est activée.',
  unsupported: 'La géolocalisation n’est pas disponible sur cet appareil.',
};

export function geoInlineMessage(code: GeoErrorCode): string {
  return INLINE_MESSAGES[code];
}

export function geoToastMessage(code: GeoErrorCode): string {
  return TOAST_MESSAGES[code];
}

export function isGeolocationSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'geolocation' in navigator &&
    Boolean(navigator.geolocation)
  );
}

export function toGeoError(error: unknown): GeoError {
  if (error instanceof GeoError) return error;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? Number((error as { code: unknown }).code)
      : 0;
  if (code === 1) return new GeoError('denied', TOAST_MESSAGES.denied);
  if (code === 2) return new GeoError('unavailable', TOAST_MESSAGES.unavailable);
  if (code === 3) return new GeoError('timeout', TOAST_MESSAGES.timeout);
  return new GeoError('unavailable', TOAST_MESSAGES.unavailable);
}

/**
 * Demande la position réelle au navigateur (GPS ou réseau).
 * Rejette avec une GeoError dont le code indique la cause.
 */
export function requestUserPosition(): Promise<UserCoords> {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject(new GeoError('unsupported', TOAST_MESSAGES.unsupported));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy)
            ? position.coords.accuracy
            : undefined,
        });
      },
      (error) => {
        const code: GeoErrorCode =
          error.code === 1 ? 'denied' : error.code === 3 ? 'timeout' : 'unavailable';
        reject(new GeoError(code, TOAST_MESSAGES[code]));
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  });
}
