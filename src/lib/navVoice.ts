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

/** En dessous de cette distance, seule la phrase de manœuvre est jouée. */
const IMMEDIATE_METERS = 20;

/**
 * Choisit la phrase de distance pour une distance restante donnée.
 * On arrondit au palier inférieur disponible ; sous 20 m, la manœuvre est imminente.
 */
export function distanceCueFor(distanceMeters: number): DistanceCue | null {
  if (!Number.isFinite(distanceMeters) || distanceMeters < IMMEDIATE_METERS) return null;
  return (
    DISTANCE_CUES.find((cue) => distanceMeters >= cue.meters) ??
    DISTANCE_CUES[DISTANCE_CUES.length - 1]
  );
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
  const distanceCue = distanceCueByMeters(nextMeters);
  if (!distanceCue) return null;
  return {
    cues: [distanceCue.key, maneuverCue],
    thresholdMeters: nextMeters,
  };
}
