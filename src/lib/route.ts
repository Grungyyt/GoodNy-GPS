import type {
  WazeTrafficInfo,
  LatLng,
  LngLat,
  ManeuverCueKey,
  ManeuverIcon,
  Place,
  RouteOption,
  RouteStep,
  RouteTags,
  TrafficLevel,
  TrafficSpan,
  TravelMode,
} from '../types';
import {
  bearingBetween,
  clamp,
  cleanCoords,
  cumulativeAlong,
  haversineMeters,
  lngLatToLatLng,
} from './geo';

export interface OsrmStep {
  name?: string;
  distance: number;
  duration: number;
  geometry: { coordinates: LngLat[] };
  maneuver: { type: string; modifier?: string; exit?: number };
}

export interface OsrmRoute {
  distance: number;
  duration: number;
  geometry: { coordinates: LngLat[] };
  legs: Array<{
    steps?: OsrmStep[];
    annotation?: { distance?: number[]; duration?: number[] };
  }>;
}

export interface IgnInstruction {
  type?: string;
  modifier?: string;
  exit?: number;
  roundaboutExit?: number;
}

export interface IgnStep {
  distance?: number;
  duration?: number;
  geometry?: { coordinates?: LngLat[]; type?: string };
  attributes?: {
    name?: string;
    nom_1_droite?: string;
    nom_1_gauche?: string;
    cpx_toponyme_route_nommee?: string;
  };
  instruction?: IgnInstruction;
}

export interface IgnRoute {
  distance?: number;
  duration?: number;
  geometry?: { coordinates?: LngLat[]; type?: string };
  portions?: Array<{ steps?: IgnStep[] }>;
}

interface ManeuverCopy {
  instruction: string;
  road: string;
  icon: ManeuverIcon;
  maneuverCue?: ManeuverCueKey;
}

function withRoad(
  instruction: string,
  roadName: string | undefined,
  icon: ManeuverIcon,
  maneuverCue?: ManeuverCueKey,
): ManeuverCopy {
  return {
    instruction,
    road: roadName ? `sur ${roadName}` : '',
    icon,
    ...(maneuverCue ? { maneuverCue } : {}),
  };
}

const ROUNDABOUT_CUES: Record<number, ManeuverCueKey> = {
  1: 'maneuver_roundabout_1',
  2: 'maneuver_roundabout_2',
  3: 'maneuver_roundabout_3',
  4: 'maneuver_roundabout_4',
  5: 'maneuver_roundabout_5',
  6: 'maneuver_roundabout_6',
};

function roundaboutCue(exit: number | undefined): ManeuverCueKey {
  if (exit && ROUNDABOUT_CUES[exit]) return ROUNDABOUT_CUES[exit];
  if (exit && exit > 6) return 'maneuver_exit';
  return 'maneuver_straight';
}

export function describeManeuver(step: OsrmStep): ManeuverCopy {
  const name = step.name?.trim() || '';
  const { type, modifier, exit } = step.maneuver;

  switch (type) {
    case 'depart':
      return { instruction: 'C’est parti !', road: name ? `Suivez ${name}` : 'Suivez l’itinéraire', icon: 'depart' };
    case 'arrive':
      return { instruction: 'Vous arrivez à destination', road: name ? `Près de ${name}` : '', icon: 'arrive' };
    case 'roundabout':
    case 'rotary': {
      let instruction = 'Au rond-point, continuez';
      if (exit === 1) instruction = 'Au rond-point, prenez la 1re sortie';
      else if (exit && exit > 1) instruction = `Au rond-point, prenez la ${exit}e sortie`;
      return withRoad(instruction, name, 'roundabout', roundaboutCue(exit));
    }
    case 'exit roundabout':
    case 'exit rotary':
      return withRoad(
        'Sortez du rond-point',
        name,
        modifier?.includes('left') ? 'slight-left' : 'slight-right',
        'maneuver_exit',
      );
    case 'merge': {
      const cue: ManeuverCueKey = modifier?.includes('left')
        ? 'maneuver_slight_left'
        : modifier?.includes('right')
          ? 'maneuver_slight_right'
          : 'maneuver_straight';
      return withRoad('Insérez-vous', name, 'merge', cue);
    }
    case 'fork':
      if (modifier === 'left') return withRoad('Restez à gauche', name, 'fork-left', 'maneuver_slight_left');
      if (modifier === 'right') return withRoad('Restez à droite', name, 'fork-right', 'maneuver_slight_right');
      return withRoad('Prenez la bifurcation', name, 'straight', 'maneuver_exit');
    case 'end of road':
      if (modifier?.includes('left')) {
        return withRoad('Au bout de la rue, tournez à gauche', name, 'left', 'maneuver_left');
      }
      if (modifier?.includes('right')) {
        return withRoad('Au bout de la rue, tournez à droite', name, 'right', 'maneuver_right');
      }
      return withRoad('Au bout de la rue, continuez', name, 'straight', 'maneuver_straight');
    case 'new name':
    case 'continue':
      return withRoad('Continuez tout droit', name, 'straight', 'maneuver_straight');
    case 'turn':
    default:
      switch (modifier) {
        case 'left':
          return withRoad('Tournez à gauche', name, 'left', 'maneuver_left');
        case 'right':
          return withRoad('Tournez à droite', name, 'right', 'maneuver_right');
        case 'slight left':
          return withRoad('Serrez à gauche', name, 'slight-left', 'maneuver_slight_left');
        case 'slight right':
          return withRoad('Serrez à droite', name, 'slight-right', 'maneuver_slight_right');
        case 'sharp left':
          return withRoad('Tournez fort à gauche', name, 'sharp-left', 'maneuver_left');
        case 'sharp right':
          return withRoad('Tournez fort à droite', name, 'sharp-right', 'maneuver_right');
        case 'uturn':
          return withRoad('Faites demi-tour', name, 'uturn', 'maneuver_uturn');
        case 'straight':
          return withRoad('Continuez tout droit', name, 'straight', 'maneuver_straight');
        default:
          return withRoad('Continuez', name, 'straight', 'maneuver_straight');
      }
  }
}

function buildSteps(rawSteps: OsrmStep[], totalDistance: number, totalDuration: number): RouteStep[] {
  const rows = rawSteps
    .filter((s) => s && s.maneuver)
    .map((s, index) => ({ s, index }));

  if (rows.length === 0) {
    return [
      {
        id: 'step-0',
        instruction: 'C’est parti !',
        road: 'Suivez l’itinéraire',
        icon: 'depart',
        distance: totalDistance,
        duration: totalDuration,
        startDistance: 0,
        endDistance: totalDistance,
      },
      {
        id: 'step-1',
        instruction: 'Vous arrivez à destination',
        road: '',
        icon: 'arrive',
        distance: 0,
        duration: 0,
        startDistance: totalDistance,
        endDistance: totalDistance,
      },
    ];
  }

  const rawTotal = rows.reduce((sum, { s }) => sum + Math.max(0, s.distance || 0), 0);
  const scale = rawTotal > 0 ? totalDistance / rawTotal : 1;
  let cursor = 0;

  const steps = rows.map(({ s, index }) => {
    const copy = describeManeuver(s);
    const distance = Math.max(0, s.distance || 0) * scale;
    const startDistance = cursor;
    cursor += distance;
    return {
      id: `step-${index}`,
      ...copy,
      distance,
      duration: Math.max(0, s.duration || 0) * scale,
      startDistance,
      endDistance: cursor,
    } satisfies RouteStep;
  });

  const hasActiveStep = steps.some((s) => s.endDistance - s.startDistance > 0.5);
  if (!hasActiveStep) {
    steps.unshift({
      id: 'step-synthetic',
      instruction: 'C’est parti !',
      road: 'Suivez l’itinéraire',
      icon: 'depart',
      distance: totalDistance,
      duration: totalDuration,
      startDistance: 0,
      endDistance: totalDistance,
    });
  }

  return steps;
}

const HIGHWAY_NAME_RE =
  /autoroute|\bA\d{1,3}\b|boulevard p[ée]riph[ée]rique|voie rapide|l['’]arverne|la m[ée]ridienne|l['’]occitane|la proven[çc]ale|la languedocienne|la catalane|les deux mers|la pyr[ée]n[ée]enne|le bocage|la vend[ée]enne|le val de sa[oô]ne|la comt[ée]|le jura|les titans|autoroute blanche|les anglais|la picarde/i;
/** Autoroutes françaises sans péage (ou gratuites sur la majorité du trajet). */
const FREE_AUTOROUTE_NAME_RE =
  /autoroute de l['’]arbre|autoroute des c[ée]vennes|autoroute de bretagne|autoroute des estuaires|autoroute du pi[ée]mont|la pyr[ée]n[ée]enne|autoroute de la c[oô]te d['’]opale|l['’]arverne|la m[ée]ridienne|l['’]occitane/i;
const TOLL_STRUCTURE_RE =
  /viaduc de millau|pont de normandie|pont de tancarville|tunnel du mont-blanc|tunnel du fr[ée]jus|tunnel du mont cenis|pont d['’]ol[ée]ron|pont de l['’][iî]le de r[ée]/i;
const EXTERIOR_NAME_RE =
  /(?:^|[^a-z])(?:A|N|D)\d{1,4}\b|autoroute|route nationale|route d[ée]partementale/i;
/** Classe les noms de voies d’un itinéraire en autoroute, péage, extérieur. */
function buildRouteTags(rawSteps: OsrmStep[]): RouteTags {
  let total = 0;
  let highway = 0;
  let toll = 0;
  let exterior = 0;
  for (const step of rawSteps) {
    const name = step.name?.trim() ?? '';
    const distance = Math.max(0, step.distance || 0);
    if (!name || distance <= 0) continue;
    total += distance;
    const isHighway = HIGHWAY_NAME_RE.test(name);
    if (isHighway) highway += distance;
    if (TOLL_STRUCTURE_RE.test(name) || (isHighway && !FREE_AUTOROUTE_NAME_RE.test(name))) {
      toll += distance;
    }
    if (EXTERIOR_NAME_RE.test(name)) exterior += distance;
  }
  if (total <= 0) return { highway: false, toll: false, exterior: false };
  return {
    highway: highway / total >= 0.2,
    toll: toll / total >= 0.2,
    exterior: exterior / total >= 0.2,
  };
}

/** Classe les noms de voies d’un itinéraire PGR (autoroute, péage, extérieur). */
export function buildIgnRouteTags(raw: IgnRoute): RouteTags {
  const rawSteps: OsrmStep[] = (raw.portions ?? [])
    .flatMap((portion) => portion.steps ?? [])
    .map((step) => ({
      name:
        step.attributes?.name ||
        step.attributes?.nom_1_droite ||
        step.attributes?.nom_1_gauche ||
        step.attributes?.cpx_toponyme_route_nommee ||
        '',
      distance: Math.max(0, step.distance ?? 0),
      duration: Math.max(0, step.duration ?? 0),
      geometry: { coordinates: [] },
      maneuver: { type: 'continue' },
    }));
  return buildRouteTags(rawSteps);
}

function buildVia(rawSteps: OsrmStep[]): string {
  const totals = new Map<string, number>();
  for (const step of rawSteps) {
    const name = step.name?.trim();
    if (!name || name.length < 3 || step.maneuver.type === 'arrive') continue;
    totals.set(name, (totals.get(name) ?? 0) + Math.max(0, step.distance || 0));
  }
  const best = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name]) => name);
  return best.length > 0 ? `via ${best.join(', ')}` : 'Itinéraire direct';
}

const LEVEL_WEIGHT: Record<TrafficLevel, number> = {
  fluid: 0,
  moderate: 0.18,
  slow: 0.55,
  heavy: 1,
};

/**
 * Trafic estimé à partir des temps OSRM : chaque tronçon est comparé à la
 * vitesse médiane du trajet pour repérer les ralentissements.
 */
function buildTraffic(
  coords: LngLat[],
  cumulative: number[],
  annotation?: { distance?: number[]; duration?: number[] },
): { spans: TrafficSpan[]; mix: Record<TrafficLevel, number>; delayRatio: number } {
  const segmentCount = Math.max(0, coords.length - 1);
  const total = cumulative[cumulative.length - 1] ?? 0;
  const levels: TrafficLevel[] = new Array(segmentCount).fill('fluid');

  if (segmentCount === 0 || total <= 0) {
    return { spans: [], mix: { fluid: 1, moderate: 0, slow: 0, heavy: 0 }, delayRatio: 0 };
  }

  // 1. Niveaux issus des annotations OSRM (vitesse relative à la médiane).
  const dist = annotation?.distance;
  const dur = annotation?.duration;
  if (dist && dur && dist.length === segmentCount && dur.length === segmentCount) {
    const speeds: number[] = [];
    for (let i = 0; i < segmentCount; i += 1) {
      if (dist[i] > 0.6 && dur[i] > 0.05) speeds.push(dist[i] / dur[i]);
    }
    if (speeds.length >= 4) {
      const sorted = [...speeds].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)] || 1;
      for (let i = 0; i < segmentCount; i += 1) {
        if (dist[i] <= 0.6 || dur[i] <= 0.05) continue;
        const ratio = dist[i] / dur[i] / median;
        if (ratio < 0.52) levels[i] = 'heavy';
        else if (ratio < 0.7) levels[i] = 'slow';
        else if (ratio < 0.84) levels[i] = 'moderate';
      }
    }
  }

  // 2. Regroupe les tronçons en spans lisibles ; ignore les micro-variations.
  const spans: TrafficSpan[] = [];
  const finalLevels: TrafficLevel[] = new Array(segmentCount).fill('fluid');
  let i = 0;
  while (i < segmentCount) {
    const level = levels[i];
    let j = i;
    while (j + 1 < segmentCount && levels[j + 1] === level) j += 1;
    const runLength = j - i + 1;
    const runDistance = cumulative[j + 1] - cumulative[i];
    if (level !== 'fluid' && (runLength >= 2 || runDistance >= 45)) {
      for (let k = i; k <= j; k += 1) finalLevels[k] = level;
      spans.push({ level, coords: coords.slice(i, j + 2) });
    }
    i = j + 1;
  }

  // 3. Répartition et retard estimé.
  const meters: Record<TrafficLevel, number> = { fluid: 0, moderate: 0, slow: 0, heavy: 0 };
  let extra = 0;
  for (let k = 0; k < segmentCount; k += 1) {
    const length = cumulative[k + 1] - cumulative[k];
    const level = finalLevels[k];
    meters[level] += length;
    extra += length * LEVEL_WEIGHT[level];
  }
  const mix: Record<TrafficLevel, number> = {
    fluid: meters.fluid / total,
    moderate: meters.moderate / total,
    slow: meters.slow / total,
    heavy: meters.heavy / total,
  };
  const delayRatio = clamp(extra / total, 0, 0.32);
  return { spans, mix, delayRatio };
}

function mapIgnManeuver(instruction: IgnInstruction | undefined): OsrmStep['maneuver'] {
  const type = (instruction?.type ?? 'turn').toString().trim().toLowerCase();
  const modifier = instruction?.modifier?.toString().trim().toLowerCase() || undefined;
  if (type === 'depart') return { type: 'depart' };
  if (type === 'arrive') return { type: 'arrive' };
  if (type.includes('roundabout') || type === 'rotary') {
    const exit = instruction?.exit ?? instruction?.roundaboutExit;
    return {
      type: 'roundabout',
      ...(modifier ? { modifier } : {}),
      ...(typeof exit === 'number' && Number.isFinite(exit) ? { exit } : {}),
    };
  }
  return modifier ? { type, modifier } : { type };
}

/** Convertit un itinéraire Géoplateforme (BD TOPO / OSRM) au format interne. */
export function buildRouteFromIgn(raw: IgnRoute, id: string): RouteOption {
  const steps: OsrmStep[] = [];
  for (const portion of raw.portions ?? []) {
    for (const step of portion.steps ?? []) {
      steps.push({
        ...(step.attributes?.name ? { name: step.attributes.name } : {}),
        distance: Math.max(0, step.distance ?? 0),
        duration: Math.max(0, step.duration ?? 0),
        geometry: { coordinates: step.geometry?.coordinates ?? [] },
        maneuver: mapIgnManeuver(step.instruction),
      });
    }
  }
  return buildRouteFromOsrm(
    {
      distance: Math.max(0, raw.distance ?? 0),
      duration: Math.max(1, raw.duration ?? 0),
      geometry: { coordinates: raw.geometry?.coordinates ?? [] },
      legs: [{ steps }],
    },
    id,
  );
}

export function buildRouteFromOsrm(raw: OsrmRoute, id: string): RouteOption {
  const clean = cleanCoords(raw.geometry?.coordinates ?? []);
  const coords = clean.length >= 2 ? clean : [];
  const rawDistance = Math.max(0, raw.distance || 0);
  const baseDuration = Math.max(30, Math.round(raw.duration || 0));
  const rawCum = cumulativeAlong(coords);
  const geoTotal = rawCum[rawCum.length - 1] ?? 0;
  const distance = rawDistance > 0 ? rawDistance : geoTotal;
  const scale = geoTotal > 0 ? distance / geoTotal : 1;
  const cumulative = rawCum.map((d) => d * scale);

  const rawSteps = raw.legs?.[0]?.steps ?? [];
  const traffic = buildTraffic(coords, cumulative, raw.legs?.[0]?.annotation);
  const duration = Math.round(baseDuration * (1 + traffic.delayRatio));
  const steps = buildSteps(rawSteps, distance, duration);
  const tags = buildRouteTags(rawSteps);

  return {
    id,
    label: 'Itinéraire',
    via: buildVia(rawSteps),
    tags,
    distance,
    duration,
    baseDuration,
    delay: Math.max(0, duration - baseDuration),
    coords,
    cumulative,
    steps,
    trafficSpans: traffic.spans,
    trafficMix: traffic.mix,
    fluidShare: traffic.mix.fluid,
  };
}

/** Construit des manœuvres simples à partir du tracé (itinéraire PGR sans étapes). */
function buildGeometrySteps(
  coords: LngLat[],
  cumulative: number[],
  totalDistance: number,
  totalDuration: number,
): RouteStep[] {
  const boundaries: Array<{ index: number; delta: number }> = [];
  let previousBearing: number | null = null;
  let lastTurnIndex = 0;
  for (let i = 1; i < coords.length; i += 1) {
    const distance = haversineMeters(
      lngLatToLatLng(coords[i - 1]!),
      lngLatToLatLng(coords[i]!),
    );
    if (distance < 2) continue;
    const bearing = bearingBetween(coords[i - 1]!, coords[i]!);
    if (previousBearing !== null) {
      const delta = ((bearing - previousBearing + 540) % 360) - 180;
      if (
        Math.abs(delta) >= 35 &&
        i > lastTurnIndex + 1 &&
        cumulative[i]! - cumulative[lastTurnIndex]! >= 40
      ) {
        boundaries.push({ index: i, delta });
        lastTurnIndex = i;
      }
    }
    previousBearing = bearing;
  }

  const steps: RouteStep[] = [];
  let startDistance = 0;
  const pushStep = (
    endDistance: number,
    turnDelta: number | null,
    isDepart: boolean,
  ) => {
    if (!isDepart && endDistance - startDistance < 0.5) return;
    const distance = Math.max(0, endDistance - startDistance);
    const duration =
      totalDistance > 0 ? Math.round(totalDuration * (distance / totalDistance)) : 0;
    let copy: ManeuverCopy;
    if (isDepart) {
      copy = {
        instruction: 'C’est parti !',
        road: 'Suivez l’itinéraire',
        icon: 'depart',
      };
    } else {
      const delta = turnDelta ?? 0;
      const sharp = Math.abs(delta) >= 105;
      const slight = Math.abs(delta) < 60;
      const modifier =
        delta > 0
          ? sharp
            ? 'sharp right'
            : slight
              ? 'slight right'
              : 'right'
          : sharp
            ? 'sharp left'
            : slight
              ? 'slight left'
              : 'left';
      copy = describeManeuver({
        distance,
        duration,
        geometry: { coordinates: [] },
        maneuver: { type: 'turn', modifier },
      });
    }
    steps.push({
      id: `step-${steps.length}`,
      ...copy,
      distance,
      duration,
      startDistance,
      endDistance,
    });
    startDistance = endDistance;
  };

  if (boundaries.length === 0) {
    pushStep(totalDistance, null, true);
  } else {
    pushStep(cumulative[boundaries[0]!.index]!, null, true);
    for (let i = 0; i < boundaries.length; i += 1) {
      const next = boundaries[i + 1];
      const endDistance = next ? cumulative[next.index]! : totalDistance;
      pushStep(endDistance, boundaries[i]!.delta, false);
    }
  }
  steps.push({
    id: `step-${steps.length}`,
    instruction: 'Vous arrivez à destination',
    road: '',
    icon: 'arrive',
    distance: 0,
    duration: 0,
    startDistance: totalDistance,
    endDistance: totalDistance,
  });
  return steps;
}

/** Convertit un itinéraire PGR sans étapes en itinéraire interne (manœuvres du tracé). */
export function buildRouteFromGeometry(
  raw: IgnRoute,
  id: string,
  via = 'Itinéraire sans route non goudronnée',
): RouteOption {
  const clean = cleanCoords(raw.geometry?.coordinates ?? []);
  const coords = clean.length >= 2 ? clean : [];
  const rawDistance = Math.max(0, raw.distance ?? 0);
  const baseDuration = Math.max(30, Math.round(raw.duration ?? 0));
  const rawCum = cumulativeAlong(coords);
  const geoTotal = rawCum[rawCum.length - 1] ?? 0;
  const distance = rawDistance > 0 ? rawDistance : geoTotal;
  const scale = geoTotal > 0 ? distance / geoTotal : 1;
  const cumulative = rawCum.map((value) => value * scale);
  const traffic = buildTraffic(coords, cumulative);
  const duration = Math.round(baseDuration * (1 + traffic.delayRatio));
  const steps = buildGeometrySteps(coords, cumulative, distance, duration);

  return {
    id,
    label: 'Itinéraire',
    via,
    distance,
    duration,
    baseDuration,
    delay: Math.max(0, duration - baseDuration),
    coords,
    cumulative,
    steps,
    trafficSpans: traffic.spans,
    trafficMix: traffic.mix,
    fluidShare: traffic.mix.fluid,
    tags: { highway: false, toll: false, exterior: false },
  };
}

/**
 * Applique le trafic en direct Waze for Cities au trajet OSRM : les bandes
 * d'embouteillage sont reportées sur la géométrie OSRM par fraction de distance,
 * la durée ajoute le retard Waze et la répartition du trafic vient des tronçons
 * colorés.
 */
export function applyTrafficInfo(
  route: RouteOption,
  info: WazeTrafficInfo,
): RouteOption {
  const segmentCount = Math.max(0, route.coords.length - 1);
  const total = route.cumulative[route.cumulative.length - 1] ?? 0;
  const levels: TrafficLevel[] = new Array(segmentCount).fill('fluid');
  const spans: TrafficSpan[] = [];

  if (total > 0 && segmentCount > 0 && info.bands.length > 0) {
    for (let i = 0; i < segmentCount; i += 1) {
      const mid = ((route.cumulative[i]! + route.cumulative[i + 1]!) / 2) / total;
      for (const band of info.bands) {
        if (mid >= band.from && (mid < band.to || (band.to >= 1 && mid <= 1))) {
          levels[i] = band.level;
          break;
        }
      }
    }
    let i = 0;
    while (i < segmentCount) {
      const level = levels[i]!;
      let j = i;
      while (j + 1 < segmentCount && levels[j + 1] === level) j += 1;
      const runLength = j - i + 1;
      const runDistance = route.cumulative[j + 1]! - route.cumulative[i]!;
      if (level !== 'fluid' && (runLength >= 2 || runDistance >= 45)) {
        spans.push({
          level: level as Exclude<TrafficLevel, 'fluid'>,
          coords: route.coords.slice(i, j + 2),
        });
      } else if (level !== 'fluid') {
        for (let k = i; k <= j; k += 1) levels[k] = 'fluid';
      }
      i = j + 1;
    }
  }

  const meters: Record<TrafficLevel, number> = { fluid: 0, moderate: 0, slow: 0, heavy: 0 };
  if (total > 0 && segmentCount > 0) {
    for (let i = 0; i < segmentCount; i += 1) {
      const length = route.cumulative[i + 1]! - route.cumulative[i]!;
      meters[levels[i]!] += length;
    }
  } else {
    meters.fluid = clamp(1 - info.slowShare - info.jamShare, 0, 1);
    meters.slow = clamp(info.slowShare, 0, 1);
    meters.heavy = clamp(info.jamShare, 0, 1);
  }
  const mixTotal = meters.fluid + meters.moderate + meters.slow + meters.heavy || 1;
  const trafficMix: Record<TrafficLevel, number> = {
    fluid: meters.fluid / mixTotal,
    moderate: meters.moderate / mixTotal,
    slow: meters.slow / mixTotal,
    heavy: meters.heavy / mixTotal,
  };
  const delay = Math.max(0, Math.round(info.delaySeconds));
  return {
    ...route,
    duration: route.baseDuration + delay,
    delay,
    trafficSpans: spans,
    trafficMix,
    fluidShare: trafficMix.fluid,
    trafficInfo: info,
  };
}

export function labelRoutes(routes: RouteOption[]): RouteOption[] {
  const sorted = [...routes].sort((a, b) => a.duration - b.duration);
  const fastest = sorted[0];
  return sorted.map((route, index) => {
    if (index === 0) return { ...route, label: route.isFallback ? 'Itinéraire estimé' : 'Le plus rapide' };
    if (route.isFallback) return { ...route, label: 'Itinéraire estimé' };
    if (fastest && route.delay < fastest.delay - 25) return { ...route, label: 'Moins de trafic' };
    return { ...route, label: 'Autre itinéraire' };
  });
}

/** Itinéraire de secours si le service d'itinéraire en ligne ne répond pas. */
export function buildFallbackRoute(
  origin: LatLng,
  destination: Place,
  mode: TravelMode = 'car',
): RouteOption {
  const a: LatLng = origin;
  const b: LatLng = { lat: destination.lat, lng: destination.lng };
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const control = {
    lat: (a.lat + b.lat) / 2 - dx * 0.16,
    lng: (a.lng + b.lng) / 2 + dy * 0.16,
  };
  const coords: LngLat[] = [];
  const points = 26;
  for (let i = 0; i <= points; i += 1) {
    const t = i / points;
    const inv = 1 - t;
    const lng = inv * inv * a.lng + 2 * inv * t * control.lng + t * t * b.lng;
    const lat = inv * inv * a.lat + 2 * inv * t * control.lat + t * t * b.lat;
    coords.push([lng, lat]);
  }
  // Courbe quadratique approchée en longueur par la corde + un léger surplus.
  const chord = Math.max(80, haversineMeters(lngLatToLatLng(coords[0]), lngLatToLatLng(coords[coords.length - 1])));
  const distance = Math.round(chord * 1.18);
  const fallbackSpeed = mode === 'pedestrian' ? 1.35 : 8.2;
  const baseDuration = Math.max(90, Math.round(distance / fallbackSpeed));
  const cumulative = cumulativeAlong(coords);
  const geoTotal = cumulative[cumulative.length - 1] || 1;
  const scaled = cumulative.map((d) => (d / geoTotal) * distance);

  const steps: RouteStep[] = [
    {
      id: 'step-fallback-0',
      instruction: 'C’est parti !',
      road: `Direction ${destination.name}`,
      icon: 'depart',
      distance,
      duration: baseDuration,
      startDistance: 0,
      endDistance: distance,
    },
    {
      id: 'step-fallback-1',
      instruction: 'Vous arrivez à destination',
      road: '',
      icon: 'arrive',
      distance: 0,
      duration: 0,
      startDistance: distance,
      endDistance: distance,
    },
  ];

  return {
    id: 'route-fallback',
    label: 'Itinéraire estimé',
    via: `Direction ${destination.name}`,
    distance,
    duration: baseDuration,
    baseDuration,
    delay: 0,
    coords,
    cumulative: scaled,
    steps,
    trafficSpans: [],
    trafficMix: { fluid: 1, moderate: 0, slow: 0, heavy: 0 },
    fluidShare: 1,
    tags: { highway: false, toll: false, exterior: false },
    isFallback: true,
  };
}
