import type { LatLng, WazeMapAlert } from '../types';

/** Créneau horaire récurrent, en heures décimales (17.5 = 17 h 30), heure de Paris. */
export interface ForecastWindow {
  /** Jours JavaScript : 0 = dimanche, 1 = lundi … 6 = samedi. */
  days: readonly number[];
  start: number;
  end: number;
  level: 3 | 4;
}

export interface TrafficForecastZone {
  id: string;
  city: string;
  area: string;
  lat: number;
  lng: number;
  line?: LatLng[];
  windows: readonly ForecastWindow[];
}

const WEEKDAYS = [1, 2, 3, 4, 5] as const;
const FRIDAY = [5] as const;
const SATURDAY = [6] as const;
const SUNDAY = [0] as const;
const WEEKEND = [6, 0] as const;

const RUSH_WEEKDAYS: readonly ForecastWindow[] = [
  { days: WEEKDAYS, start: 7.5, end: 9.5, level: 4 },
  { days: WEEKDAYS, start: 17, end: 19.5, level: 4 },
];

const PARIS_RING_LINE: LatLng[] = [
  { lat: 48.87, lng: 2.32 },
  { lat: 48.878, lng: 2.355 },
  { lat: 48.87, lng: 2.392 },
  { lat: 48.848, lng: 2.404 },
  { lat: 48.828, lng: 2.382 },
  { lat: 48.822, lng: 2.35 },
  { lat: 48.828, lng: 2.318 },
  { lat: 48.845, lng: 2.294 },
  { lat: 48.865, lng: 2.3 },
  { lat: 48.87, lng: 2.32 },
];

/**
 * Points noirs de circulation connus selon la ville et l'horaire.
 * Ces prévisions sont locales à GoodNy : elles complètent les alertes Waze
 * quand le flux temps réel est indisponible ou silencieux.
 */
export const TRAFFIC_FORECAST_ZONES: readonly TrafficForecastZone[] = [
  {
    id: 'paris-peripherique',
    city: 'Paris',
    area: 'Périphérique de Paris',
    lat: 48.848,
    lng: 2.3435,
    line: PARIS_RING_LINE,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 4 },
      { days: WEEKDAYS, start: 17, end: 19.5, level: 4 },
      { days: FRIDAY, start: 16.5, end: 20.5, level: 4 },
      { days: SATURDAY, start: 11, end: 13.5, level: 3 },
      { days: SATURDAY, start: 16, end: 19.5, level: 3 },
      { days: SUNDAY, start: 15, end: 19.5, level: 3 },
    ],
  },
  {
    id: 'paris-a4',
    city: 'Paris',
    area: 'A4 Paris-Est',
    lat: 48.843,
    lng: 2.405,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19.5, level: 4 },
    ],
  },
  {
    id: 'paris-a13',
    city: 'Paris',
    area: 'A13 Paris-Ouest',
    lat: 48.845,
    lng: 2.285,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 4 },
      { days: WEEKDAYS, start: 17, end: 19.5, level: 4 },
      { days: SATURDAY, start: 10, end: 13, level: 3 },
      { days: SUNDAY, start: 16, end: 20, level: 3 },
    ],
  },
  {
    id: 'paris-a6',
    city: 'Paris',
    area: 'A6a/A6b Paris-Sud',
    lat: 48.805,
    lng: 2.35,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 4 },
      { days: WEEKDAYS, start: 17, end: 19.5, level: 4 },
      { days: SUNDAY, start: 16, end: 20.5, level: 4 },
    ],
  },
  {
    id: 'lyon-traversee',
    city: 'Lyon',
    area: 'A6/A7 traversée de Lyon',
    lat: 45.755,
    lng: 4.84,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 4 },
      { days: WEEKDAYS, start: 17, end: 19.5, level: 4 },
      { days: FRIDAY, start: 16.5, end: 20, level: 4 },
    ],
  },
  {
    id: 'lyon-peripherique-nord',
    city: 'Lyon',
    area: 'Périphérique Nord de Lyon',
    lat: 45.79,
    lng: 4.86,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19, level: 4 },
    ],
  },
  {
    id: 'marseille-a7',
    city: 'Marseille',
    area: 'A7/A55 Marseille',
    lat: 43.315,
    lng: 5.39,
    windows: RUSH_WEEKDAYS,
  },
  {
    id: 'toulouse-axes',
    city: 'Toulouse',
    area: 'A61/A68 Toulouse',
    lat: 43.6,
    lng: 1.46,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19, level: 4 },
    ],
  },
  {
    id: 'bordeaux-rocade',
    city: 'Bordeaux',
    area: 'Rocade A630',
    lat: 44.84,
    lng: -0.56,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 4 },
      { days: WEEKDAYS, start: 17, end: 19.5, level: 4 },
      { days: SATURDAY, start: 11, end: 13, level: 3 },
    ],
  },
  {
    id: 'lille-a25',
    city: 'Lille',
    area: 'A25/A1 Lille',
    lat: 50.63,
    lng: 3.07,
    windows: RUSH_WEEKDAYS,
  },
  {
    id: 'nice-a8',
    city: 'Nice',
    area: 'A8 / Promenade des Anglais',
    lat: 43.69,
    lng: 7.25,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19, level: 3 },
      { days: WEEKEND, start: 11, end: 19, level: 3 },
    ],
  },
  {
    id: 'nantes-peripherique',
    city: 'Nantes',
    area: 'Périphérique de Nantes',
    lat: 47.22,
    lng: -1.57,
    windows: RUSH_WEEKDAYS,
  },
  {
    id: 'strasbourg-a35',
    city: 'Strasbourg',
    area: 'A35 Strasbourg',
    lat: 48.58,
    lng: 7.75,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19, level: 4 },
    ],
  },
  {
    id: 'rennes-rocade',
    city: 'Rennes',
    area: 'Rocade de Rennes',
    lat: 48.11,
    lng: -1.7,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19, level: 4 },
    ],
  },
  {
    id: 'montpellier-a9',
    city: 'Montpellier',
    area: 'A9 Montpellier',
    lat: 43.61,
    lng: 3.9,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19, level: 4 },
      { days: WEEKEND, start: 11, end: 19, level: 3 },
    ],
  },
  {
    id: 'grenoble-a48',
    city: 'Grenoble',
    area: 'A48/A480 Grenoble',
    lat: 45.18,
    lng: 5.73,
    windows: RUSH_WEEKDAYS,
  },
  {
    id: 'rouen-a13',
    city: 'Rouen',
    area: 'A13 Rouen',
    lat: 49.44,
    lng: 1.06,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19, level: 3 },
    ],
  },
  {
    id: 'toulon-a57',
    city: 'Toulon',
    area: 'A57 Toulon',
    lat: 43.12,
    lng: 5.95,
    windows: [
      { days: WEEKDAYS, start: 7.5, end: 9.5, level: 3 },
      { days: WEEKDAYS, start: 17, end: 19, level: 4 },
    ],
  },
  {
    id: 'idf-retours-weekend',
    city: 'Île-de-France',
    area: 'Retours week-end A10/A6',
    lat: 48.68,
    lng: 2.25,
    windows: [
      { days: SATURDAY, start: 10, end: 13, level: 3 },
      { days: SUNDAY, start: 15.5, end: 20.5, level: 4 },
    ],
  },
  {
    id: 'normandie-a13-weekend',
    city: 'Normandie',
    area: 'A13 axe Paris–Rouen',
    lat: 48.98,
    lng: 1.72,
    windows: [
      { days: FRIDAY, start: 15, end: 20, level: 4 },
      { days: SATURDAY, start: 10, end: 13, level: 3 },
      { days: SUNDAY, start: 15, end: 20, level: 4 },
    ],
  },
];

const PARIS_CLOCK = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const DAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Jour de la semaine et minutes écoulées depuis minuit, à Paris. */
export function parisClock(now: Date = new Date()): { day: number; minutes: number } {
  const parts = PARIS_CLOCK.formatToParts(now);
  const weekday = parts.find((part) => part.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '0');
  const day = DAY_INDEX[weekday] ?? 1;
  const safeHour = Number.isFinite(hour) ? hour % 24 : 0;
  const safeMinute = Number.isFinite(minute) ? minute : 0;
  return { day, minutes: safeHour * 60 + safeMinute };
}

function activeWindow(zone: TrafficForecastZone, now: Date): ForecastWindow | null {
  const { day, minutes } = parisClock(now);
  const hour = minutes / 60;
  for (const window of zone.windows) {
    if (window.days.includes(day) && hour >= window.start && hour < window.end) {
      return window;
    }
  }
  return null;
}

/** Alertes de circulation prévues à l'horaire actuel (heure de Paris). */
export function getForecastAlerts(now: Date = new Date()): WazeMapAlert[] {
  const alerts: WazeMapAlert[] = [];
  for (const zone of TRAFFIC_FORECAST_ZONES) {
    const window = activeWindow(zone, now);
    if (!window) continue;
    const heavy = window.level >= 4;
    alerts.push({
      id: `forecast-${zone.id}`,
      type: 'jam',
      subtype: 'Prévision horaire',
      source: 'forecast',
      lat: zone.lat,
      lng: zone.lng,
      street: `${zone.area} · ${zone.city}`,
      ...(zone.line ? { line: zone.line } : {}),
      level: window.level,
      delaySeconds: heavy ? 900 : 420,
      lengthMeters: heavy ? 2800 : 1300,
    });
  }
  return alerts;
}
