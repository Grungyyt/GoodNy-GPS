import type { NavigationState, RouteOption, RouteStep } from '../types';
import { clamp, pointAlongRoute } from './geo';

/** Durée réelle visée pour la démo de navigation (en secondes). */
const DEMO_TARGET_SECONDS = 55;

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
  factor: number,
): NavigationState {
  const traveled = clamp(traveledRaw, 0, route.distance);
  const progress = route.distance > 0 ? traveled / route.distance : 1;
  const { position, bearing } = pointAlongRoute(route.coords, route.cumulative, traveled);

  const stepIndex = findUpcomingStepIndex(route.steps, traveled);
  const step = route.steps[stepIndex];
  const distanceToTurn = step ? Math.max(0, step.startDistance - traveled) : 0;
  const remainingDistance = Math.max(0, route.distance - traveled);
  const remainingDuration = Math.max(0, Math.round(route.duration * (1 - progress)));

  const avgKmh = route.duration > 0 ? (route.distance / route.duration) * 3.6 : 0;
  let speed = avgKmh * (1.06 + 0.15 * Math.sin(progress * Math.PI * 7 + route.distance * 0.011));
  if (progress > 0.95) {
    speed *= clamp((1 - progress) / 0.05, 0, 1);
  }
  const speedKmh = progress >= 1 ? 0 : Math.round(clamp(speed, 12, 90));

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
    factor,
  };
}

export function createNavigationState(route: RouteOption): NavigationState {
  const factor = clamp(route.duration / DEMO_TARGET_SECONDS, 5, 24);
  return computeNavigationState(route, 0, factor);
}

export function advanceNavigation(
  route: RouteOption,
  previous: NavigationState,
  deltaRealSeconds: number,
): NavigationState {
  const safeDelta = clamp(deltaRealSeconds, 0, 0.8);
  const avgSpeed = route.distance / Math.max(1, route.duration);
  let traveled = Math.min(
    route.distance,
    previous.traveled + safeDelta * previous.factor * avgSpeed,
  );
  if (route.distance - traveled < 0.75) traveled = route.distance;
  return computeNavigationState(route, traveled, previous.factor);
}
