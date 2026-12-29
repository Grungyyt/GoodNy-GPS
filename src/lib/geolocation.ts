import type { LatLng } from '../types';
import { haversineMeters } from './geo';

export type GeoErrorCode = 'denied' | 'timeout' | 'unavailable' | 'unsupported';
export type GeoStatus = 'idle' | 'requesting' | 'granted' | GeoErrorCode;

export interface UserLocation extends LatLng {
  /** Précision annoncée par le navigateur, en mètres. */
  accuracy?: number;
}

export interface UserCoords extends LatLng {
  accuracy?: number;
}

/** Au-delà de cette distance de Paris, le répertoire parisien n'est plus « à proximité ». */
export const FAR_FROM_PARIS_METERS = 40_000;

/** Centre de référence du répertoire de lieux parisiens intégré. */
const PARIS_DIRECTORY_CENTER: LatLng = { lat: 48.8626, lng: 2.2872 };

/** Vrai si la position connue est trop loin de Paris pour le répertoire intégré. */
export function isFarFromParis(location: LatLng | null): boolean {
  return (
    location !== null &&
    haversineMeters(location, PARIS_DIRECTORY_CENTER) > FAR_FROM_PARIS_METERS
  );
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
  denied: 'Localisation refusée. Autorisez-la dans les réglages du navigateur.',
  timeout:
    'La localisation a expiré. Sur PC, autorisez la localisation dans le navigateur (icône dans la barre d’adresse) et activez les services de localisation de Windows.',
  unavailable:
    'Position introuvable. Vérifiez que la localisation est activée (Windows : Paramètres > Confidentialité et sécurité > Localisation).',
  unsupported: 'Géolocalisation non disponible. GoodNy a besoin de votre position pour calculer un itinéraire.',
};

const TOAST_MESSAGES: Record<GeoErrorCode, string> = {
  denied: 'Localisation refusée. Autorisez-la dans les réglages du navigateur.',
  timeout: 'La localisation a expiré. Sur PC, autorisez la localisation dans le navigateur et activez les services de localisation de Windows.',
  unavailable: 'Position introuvable. Vérifiez que la localisation est activée sur l’appareil.',
  unsupported: 'La géolocalisation n’est pas disponible sur cet appareil.',
};

export function geoInlineMessage(code: GeoErrorCode): string {
  return INLINE_MESSAGES[code];
}

export function geoToastMessage(code: GeoErrorCode): string {
  return TOAST_MESSAGES[code];
}

/** Message d'attente pendant la navigation quand la position n'arrive pas. */
export function navGeoMessage(code: GeoErrorCode): string {
  switch (code) {
    case 'denied':
      return 'Localisation refusée. Autorisez-la dans le navigateur pour que la navigation avance.';
    case 'unsupported':
      return 'La géolocalisation n’est pas disponible sur cet appareil : la navigation ne peut pas avancer.';
    case 'timeout':
      return 'La position GPS tarde à répondre. Vérifiez que la localisation est activée.';
    default:
      return 'Position introuvable. Vérifiez que la localisation est activée.';
  }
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

export interface WatchedFix extends LatLng {
  accuracy?: number;
  speed: number | null;
  timestamp: number;
}

/**
 * Suit la position réelle du navigateur pendant la navigation.
 * Renvoie l'identifiant du suivi à passer à `clearWatch`, ou null si indisponible.
 */
export function watchUserPosition(
  onFix: (fix: WatchedFix) => void,
  onError: (error: GeoError) => void,
): number | null {
  if (!isGeolocationSupported()) {
    onError(new GeoError('unsupported', navGeoMessage('unsupported')));
    return null;
  }
  return navigator.geolocation.watchPosition(
    (position) => {
      onFix({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: Number.isFinite(position.coords.accuracy)
          ? position.coords.accuracy
          : undefined,
        speed: Number.isFinite(position.coords.speed) ? position.coords.speed : null,
        timestamp: Number.isFinite(position.timestamp) ? position.timestamp : Date.now(),
      });
    },
    (error) => onError(toGeoError(error)),
    // maximumAge: 0 impose une position fraîche : la navigation ne doit jamais
    // avancer sur une ancienne position mise en cache par le navigateur.
    { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 },
  );
}

export function clearUserWatch(watchId: number | null): void {
  if (watchId === null || !isGeolocationSupported()) return;
  navigator.geolocation.clearWatch(watchId);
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
      // Position fraîche et haute précision : jamais de coordonnées en cache.
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}
