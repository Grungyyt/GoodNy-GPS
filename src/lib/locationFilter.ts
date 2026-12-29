import { clamp, haversineMeters } from './geo';

export interface RawFix {
  lat: number;
  lng: number;
  /** Précision annoncée par le navigateur, en mètres. */
  accuracy?: number;
  /** Vitesse GPS en m/s, ou null si inconnue. */
  speedMps: number | null;
  /** Horodatage de la mesure, en millisecondes. */
  timestamp: number;
}

export interface LocationFilter {
  /** Renvoie la position filtrée, ou null si la mesure est rejetée. */
  push(fix: RawFix): RawFix | null;
  reset(): void;
}

/** Vitesse au-delà de laquelle un saut de position est jugé improbable (~235 km/h). */
const MAX_SPEED_MPS = 65;
/** Après une longue coupure, on repart directement de la nouvelle mesure. */
const RESET_GAP_MS = 15_000;
/** En dessous de cette vitesse, la position est considérée comme stable. */
const STATIONARY_SPEED_MPS = 1.2;
/** Au-delà de cette précision (mètres), la mesure est inutilisable. */
const MAX_ACCURACY_METERS = 1000;

/**
 * Filtre la position GPS comme le fait un téléphone :
 * - rejette les mesures aberrantes (saut trop rapide, précision très mauvaise) ;
 * - lisse le bruit en tenant compte de la précision annoncée ;
 * - moyenne davantage lorsque l'utilisateur est à l'arrêt ;
 * - accepte un déplacement soudain s'il est confirmé par deux mesures de suite.
 */
export function createLocationFilter(): LocationFilter {
  let lastAccepted: RawFix | null = null;
  let outlierCandidate: RawFix | null = null;
  let outlierCount = 0;

  const reset = () => {
    lastAccepted = null;
    outlierCandidate = null;
    outlierCount = 0;
  };

  return {
    push(fix) {
      if (
        !Number.isFinite(fix.lat) ||
        !Number.isFinite(fix.lng) ||
        Math.abs(fix.lat) > 90 ||
        Math.abs(fix.lng) > 180
      ) {
        return null;
      }

      const accuracy =
        Number.isFinite(fix.accuracy) && (fix.accuracy ?? 0) > 0 ? fix.accuracy : undefined;
      if (accuracy !== undefined && accuracy > MAX_ACCURACY_METERS) return null;
      const clean: RawFix = { ...fix, accuracy };

      if (!lastAccepted) {
        lastAccepted = clean;
        outlierCandidate = null;
        outlierCount = 0;
        return lastAccepted;
      }

      const dtMs = clean.timestamp - lastAccepted.timestamp;
      // Même mesure ou mesure plus ancienne : on ne la traite pas deux fois.
      if (dtMs <= 0) return null;
      if (dtMs > RESET_GAP_MS) {
        lastAccepted = clean;
        outlierCandidate = null;
        outlierCount = 0;
        return lastAccepted;
      }

      const dt = dtMs / 1000;
      const distance = haversineMeters(lastAccepted, clean);
      const allowed =
        MAX_SPEED_MPS * dt + (lastAccepted.accuracy ?? 0) + (accuracy ?? 0);

      if (distance > allowed) {
        // Saut improbable : on l'ignore, sauf si la mesure suivante le confirme.
        const sameCandidate =
          outlierCandidate !== null &&
          haversineMeters(outlierCandidate, clean) <=
            Math.max(30, (outlierCandidate.accuracy ?? 0) + (accuracy ?? 0));
        if (sameCandidate) {
          outlierCount += 1;
        } else {
          outlierCandidate = clean;
          outlierCount = 1;
        }
        if (outlierCount < 2) return null;
        lastAccepted = clean;
        outlierCandidate = null;
        outlierCount = 0;
        return lastAccepted;
      }

      outlierCandidate = null;
      outlierCount = 0;

      const speed = distance / dt;
      const stationary = speed < STATIONARY_SPEED_MPS;

      let alpha: number;
      if (stationary) {
        // À l'arrêt : moyenne pondérée par la précision pour réduire le bruit.
        if (accuracy !== undefined && lastAccepted.accuracy !== undefined) {
          const oldWeight = lastAccepted.accuracy ** 2;
          const newWeight = accuracy ** 2;
          alpha = clamp(oldWeight / (oldWeight + newWeight), 0.08, 0.5);
        } else {
          alpha = 0.25;
        }
      } else if (accuracy === undefined) {
        alpha = 0.65;
      } else if (accuracy <= 10) {
        alpha = 0.85;
      } else if (accuracy <= 25) {
        alpha = 0.65;
      } else if (accuracy <= 60) {
        alpha = 0.4;
      } else {
        alpha = 0.2;
      }
      // Une mesure moins bonne que la précédente est encore plus lissée.
      if (
        accuracy !== undefined &&
        lastAccepted.accuracy !== undefined &&
        accuracy > lastAccepted.accuracy
      ) {
        alpha *= 0.75;
      }

      const lat = lastAccepted.lat + (clean.lat - lastAccepted.lat) * alpha;
      const lng = lastAccepted.lng + (clean.lng - lastAccepted.lng) * alpha;
      lastAccepted = { ...clean, lat, lng };
      return lastAccepted;
    },
    reset,
  };
}
