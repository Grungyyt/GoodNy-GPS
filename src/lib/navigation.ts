import type { NavigationState, RouteOption, RouteStep } from '../types';
import { clamp, pointAlongRoute, projectPointOnRoute } from './geo';

/** Distance à l'arrivée en dessous de laquelle on considère le trajet terminé. */
const ARRIVAL_SNAP_METERS = 20;

/** Écart minimal toléré entre la position GPS et l'itinéraire avant de signaler « hors itinéraire ». */
const MIN_OFF_ROUTE_METERS = 75;

export interface GpsFix {
  lat: number;
  lng: number;
  /** Précision annoncée par le navigateur, en mètres. */
  accuracy?: number;
  /** Vitesse issue du GPS ou calculée entre deux positions, en km/h. */
  speedKmh?: number | null;
}

export interface NavigationUpdate {
  state: NavigationState;
  arrived: boolean;
  offRoute: boolean;
  /** Distance entre la position GPS et l'itinéraire, en mètres. */
  distanceFromRoute: number;
}

/**
 * OSRM attache la manœuvre d'une étape au DÉBUT de celle-ci : l'étape i décrit
 * la manœuvre à exécuter à `startDistance`, puis la route à suivre jusqu'à
 * `endDistance`. Pendant qu'on parcourt la route d'une étape, la prochaine
 * manœuvre à annoncer est donc l'étape suivante (i + 1).
 *
 * Renvoie l'index de la prochaine manœuvre à afficher (ou la dernière étape,
 * l'arrivée, une fois toutes les manœuvres passées).
 */
export function findUpcomingStepIndex(steps: RouteStep[], traveled: number): number {
  if (steps.length <= 1) return 0;
  for (let j = 1; j < steps.length; j += 1) {
    const step = steps[j];
    const isArrival = j === steps.length - 1;
    // Ignore les étapes intermédiaires vides ; l'arrivée reste toujours affichée.
    if (!isArrival && step.endDistance - step.startDistance <= 0.5) continue;
    // Tout juste après le point de manœuvre, on laisse 0,5 m de tolérance
    // pour que « Maintenant » reste lisible le temps d'un tick.
    if (traveled < step.startDistance + 0.5) return j;
  }
  return Math.max(0, steps.length - 1);
}

function computeNavigationState(
  route: RouteOption,
  traveledRaw: number,
  speedKmhRaw: number,
): NavigationState {
  const traveled = clamp(traveledRaw, 0, route.distance);
  const progress = route.distance > 0 ? traveled / route.distance : 1;
  const { position, bearing } = pointAlongRoute(route.coords, route.cumulative, traveled);

  const stepIndex = findUpcomingStepIndex(route.steps, traveled);
  const step = route.steps[stepIndex];
  const distanceToTurn = step ? Math.max(0, step.startDistance - traveled) : 0;
  const remainingDistance = Math.max(0, route.distance - traveled);
  const remainingDuration = Math.max(0, Math.round(route.duration * (1 - progress)));
  const speedKmh = progress >= 1 ? 0 : Math.round(clamp(speedKmhRaw, 0, 160));

  return {
    traveled,
    position,
    bearing,
    speedKmh,
    stepIndex,
    distanceToTurn,
    remainingDistance,
    remainingDuration,
    progress,
  };
}

/** État initial de navigation : départ de l'itinéraire, en attente de la position GPS. */
export function createNavigationState(route: RouteOption): NavigationState {
  return computeNavigationState(route, 0, 0);
}

/**
 * Fait avancer la navigation à partir d'une position GPS réelle.
 * Aucun déplacement n'est inventé : sans nouvelle position, l'état ne change pas.
 */
export function updateNavigationFromFix(
  route: RouteOption,
  previous: NavigationState,
  fix: GpsFix,
): NavigationUpdate {
  const projection = projectPointOnRoute(
    { lat: fix.lat, lng: fix.lng },
    route.coords,
    route.cumulative,
  );
  const tolerance = Math.max(MIN_OFF_ROUTE_METERS, (fix.accuracy ?? 0) * 2.5);

  if (projection.distanceFromRoute > tolerance) {
    return {
      state: { ...previous, speedKmh: 0 },
      arrived: previous.progress >= 1,
      offRoute: true,
      distanceFromRoute: projection.distanceFromRoute,
    };
  }

  // On ne revient pas en arrière sur le trajet à cause du bruit GPS.
  let traveled = Math.max(previous.traveled, projection.traveled);
  if (route.distance - traveled <= ARRIVAL_SNAP_METERS) traveled = route.distance;

  const state = computeNavigationState(route, traveled, fix.speedKmh ?? 0);
  return {
    state,
    arrived: state.progress >= 1,
    offRoute: false,
    distanceFromRoute: projection.distanceFromRoute,
  };
}
