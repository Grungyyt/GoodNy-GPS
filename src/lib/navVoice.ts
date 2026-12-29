import type {
  AlertCueKey,
  CommunityReport,
  DistanceCueKey,
  RouteOption,
  RouteStep,
  VoiceCueKey,
} from '../types';
import { haversineMeters, projectPointOnRoute } from './geo';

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

/** Distance devant le véhicule à partir de laquelle un signalement est annoncé. */
export const REPORT_ALERT_LOOKAHEAD_METERS = 500;
/** Écart maximal entre le signalement et l'itinéraire pour qu'il soit annoncé. */
export const REPORT_ALERT_LATERAL_METERS = 120;
/** Un signalement dépassé de plus de 30 m n'est plus annoncé. */
export const REPORT_ALERT_PASSED_METERS = 30;

/** Phrase WAV pour chaque type de signalement. */
const REPORT_ALERT_CUES: Record<CommunityReport['type'], AlertCueKey> = {
  jam: 'alert_traffic',
  accident: 'alert_accident',
  hazard: 'alert_danger',
  police: 'alert_police',
  closure: 'alert_road_closed',
  construction: 'alert_danger',
  pothole: 'alert_danger',
  fuel: 'alert_danger',
};

export function reportAlertCue(type: CommunityReport['type']): AlertCueKey {
  return REPORT_ALERT_CUES[type] ?? 'alert_danger';
}

export interface ReportAlert {
  id: string;
  cue: AlertCueKey;
  aheadMeters: number;
}

/**
 * Choisit le prochain signalement à annoncer pendant la navigation : actif,
 * pas encore annoncé, à moins de 500 m devant sur le trajet (ou dépassé de
 * moins de 30 m) et à moins de 120 m de la route. Renvoie le plus proche.
 */
export function nextReportAlert(
  reports: readonly CommunityReport[],
  route: RouteOption,
  traveledMeters: number,
  announcedIds: ReadonlySet<string>,
): ReportAlert | null {
  let best: ReportAlert | null = null;
  for (const report of reports) {
    if (announcedIds.has(report.id)) continue;
    const projection = projectPointOnRoute(report, route.coords, route.cumulative);
    if (projection.distanceFromRoute > REPORT_ALERT_LATERAL_METERS) continue;
    // Un point situé avant le départ est projeté à 0 : on ne l'annonce pas,
    // sauf s'il est vraiment sur le point de départ (30 m ou moins).
    if (projection.traveled === 0 && traveledMeters <= REPORT_ALERT_PASSED_METERS) {
      const start = route.coords[0];
      if (start && haversineMeters(report, { lat: start[1], lng: start[0] }) > REPORT_ALERT_PASSED_METERS) {
        continue;
      }
    }
    const ahead = projection.traveled - traveledMeters;
    if (ahead < -REPORT_ALERT_PASSED_METERS || ahead > REPORT_ALERT_LOOKAHEAD_METERS) continue;
    if (!best || Math.abs(ahead) < Math.abs(best.aheadMeters)) {
      best = { id: report.id, cue: reportAlertCue(report.type), aheadMeters: ahead };
    }
  }
  return best;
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
