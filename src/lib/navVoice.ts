import type { DistanceCueKey, RouteStep, VoiceCueKey } from '../types';

export interface DistanceCue {
  meters: number;
  key: DistanceCueKey;
}

/** Paliers disponibles dans audio/, du plus loin au plus proche. */
export const DISTANCE_CUES: readonly DistanceCue[] = [
  { meters: 5000, key: 'distance_5000' },
  { meters: 2000, key: 'distance_2000' },
  { meters: 1000, key: 'distance_1000' },
  { meters: 500, key: 'distance_500' },
  { meters: 300, key: 'distance_300' },
  { meters: 200, key: 'distance_200' },
  { meters: 100, key: 'distance_100' },
  { meters: 50, key: 'distance_50' },
];

/** Paliers de rappel intermédiaires pendant l'approche d'une manœuvre. */
export const REMINDER_METERS: readonly number[] = [2000, 500, 200, 50];

/** En dessous de cette distance, seule la phrase de manœuvre est jouée (pas de distance). */
const IMMEDIATE_METERS = 50;

/**
 * Choisit la phrase de distance pour une distance restante donnée.
 * On arrondit au palier inférieur disponible ; sous 50 m, la manœuvre est imminente.
 */
export function distanceCueFor(distanceMeters: number): DistanceCue | null {
  if (!Number.isFinite(distanceMeters) || distanceMeters < IMMEDIATE_METERS) return null;
  return (
    DISTANCE_CUES.find((cue) => distanceMeters >= cue.meters) ??
    DISTANCE_CUES[DISTANCE_CUES.length - 1]
  );
}

/**
 * Distance affichée dans le bandeau de navigation.
 * Au-dessus de 50 m, elle reprend le palier annoncé par la voix pour que
 * l'écrit et la phrase prononcée donnent toujours le même nombre.
 * En dessous de 50 m, la distance reste précise (arrondie à 10 m par formatDistance).
 */
export function turnDistanceForDisplay(distanceMeters: number): number {
  if (!Number.isFinite(distanceMeters)) return 0;
  if (distanceMeters >= IMMEDIATE_METERS) {
    const cue = distanceCueFor(distanceMeters);
    if (cue) return cue.meters;
  }
  return distanceMeters;
}

export function distanceCueByMeters(meters: number): DistanceCue | undefined {
  return DISTANCE_CUES.find((cue) => cue.meters === meters);
}

export interface StepAnnouncement {
  stepKey: string;
  cues: VoiceCueKey[];
  thresholdMeters: number | null;
}

/** Annonce initiale d'une manœuvre : phrase de distance puis phrase de manœuvre. */
export function initialStepAnnouncement(
  routeId: string,
  step: RouteStep | undefined,
  stepIndex: number,
  distanceToTurn: number,
): StepAnnouncement | null {
  const maneuverCue = step?.maneuverCue;
  if (!maneuverCue) return null;
  const distanceCue = distanceCueFor(distanceToTurn);
  return {
    stepKey: `${routeId}:${stepIndex}`,
    cues: distanceCue ? [distanceCue.key, maneuverCue] : [maneuverCue],
    thresholdMeters: distanceCue ? distanceCue.meters : null,
  };
}

export interface ReminderAnnouncement {
  cues: VoiceCueKey[];
  thresholdMeters: number;
}

/**
 * Rappel quand la distance passe sous un palier de rappel inférieur au dernier annoncé.
 * Si plusieurs paliers sont franchis d'un coup (GPS espacé), on garde le plus proche.
 */
export function reminderAnnouncement(
  step: RouteStep | undefined,
  lastThresholdMeters: number | null,
  distanceToTurn: number,
): ReminderAnnouncement | null {
  const maneuverCue = step?.maneuverCue;
  if (!maneuverCue || lastThresholdMeters === null) return null;
  const crossed = REMINDER_METERS.filter(
    (meters) => meters < lastThresholdMeters && distanceToTurn <= meters,
  );
  const nextMeters = crossed[crossed.length - 1];
  if (nextMeters === undefined) return null;
  // Le palier 50 m ne s'annonce que si le bandeau affiche encore 50 m (≥ 45 m).
  // Plus près, la voix dit seulement la manœuvre et le bandeau garde 40, 30 ou 20 m.
  const distanceCue =
    nextMeters === 50 && distanceToTurn < 45
      ? null
      : distanceCueFor(distanceToTurn) ?? distanceCueByMeters(nextMeters);
  if (!distanceCue) {
    return { cues: [maneuverCue], thresholdMeters: nextMeters };
  }
  return {
    cues: [distanceCue.key, maneuverCue],
    thresholdMeters: nextMeters,
  };
}
