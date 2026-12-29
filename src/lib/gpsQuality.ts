export type GpsQualityLevel = 'precise' | 'medium' | 'poor';

export interface GpsQuality {
  level: GpsQualityLevel;
  /** Libellé court : « Précis », « Moyen » ou « Imprécis ». */
  label: string;
  /** Précision arrondie, en mètres. */
  accuracyMeters: number;
  /** Précision affichable, par exemple « ±8 m ». */
  detail: string;
  /** Message d'aide quand la position est mauvaise, sinon null. */
  message: string | null;
}

/**
 * Classe la précision GPS annoncée par le navigateur :
 * précis jusqu'à 15 m, moyen jusqu'à 50 m, imprécis au-delà.
 */
export function getGpsQuality(accuracy?: number): GpsQuality | null {
  if (accuracy === undefined || !Number.isFinite(accuracy) || accuracy <= 0) return null;
  const accuracyMeters = Math.max(1, Math.round(accuracy));
  const detail = `±${accuracyMeters} m`;

  if (accuracy <= 15) {
    return { level: 'precise', label: 'Précis', accuracyMeters, detail, message: null };
  }
  if (accuracy <= 50) {
    return { level: 'medium', label: 'Moyen', accuracyMeters, detail, message: null };
  }
  return {
    level: 'poor',
    label: 'Imprécis',
    accuracyMeters,
    detail,
    message: `Position imprécise (±${accuracyMeters} m). Activez la localisation précise de l’appareil ou rapprochez-vous d’une fenêtre, puis actualisez.`,
  };
}

/** Couleurs du cercle de précision sur la carte, proches de Google Maps. */
export const GPS_QUALITY_COLORS: Record<GpsQualityLevel, string> = {
  precise: '#1A73E8',
  medium: '#F59E0B',
  poor: '#E53935',
};
