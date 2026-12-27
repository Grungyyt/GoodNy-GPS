import type { CommunityReport, ReportType } from '../types';

export interface ReportTypeConfig {
  type: ReportType;
  label: string;
  description: string;
  markerLabel: string;
  color: string;
  soft: string;
  ink: string;
  markerIcon: string;
}

/** Icônes SVG (trait blanc) utilisées dans les bulles de la carte. */
const MARKER_ICONS = {
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  shield:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  triangle:
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  alert:
    '<circle cx="12" cy="12" r="9"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  cone: '<path d="M9.2 3.5 5 20"/><path d="M14.8 3.5 19 20"/><path d="M7.3 11h9.4"/><path d="M6 15.5h12"/><path d="M4 20h16"/>',
  fuel: '<path d="M3 22h12"/><path d="M4 9h10"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  pothole:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2" fill="white" stroke="none"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
} as const;

export const REPORT_TYPES: ReportTypeConfig[] = [
  {
    type: 'jam',
    label: 'Trafic',
    description: 'Ralentissement ou bouchon',
    markerLabel: 'Ralentissement',
    color: '#F59E0B',
    soft: '#FFF2D6',
    ink: '#8A4B00',
    markerIcon: MARKER_ICONS.car,
  },
  {
    type: 'police',
    label: 'Police',
    description: 'Contrôle en cours',
    markerLabel: 'Contrôle de police',
    color: '#2563EB',
    soft: '#E5EDFF',
    ink: '#1740A8',
    markerIcon: MARKER_ICONS.shield,
  },
  {
    type: 'accident',
    label: 'Accident',
    description: 'Collision ou panne',
    markerLabel: 'Accident',
    color: '#EF4444',
    soft: '#FFE7E5',
    ink: '#B42318',
    markerIcon: MARKER_ICONS.triangle,
  },
  {
    type: 'hazard',
    label: 'Danger',
    description: 'Obstacle sur la route',
    markerLabel: 'Danger sur la route',
    color: '#FF7A1A',
    soft: '#FFEBD9',
    ink: '#9A3D00',
    markerIcon: MARKER_ICONS.alert,
  },
  {
    type: 'construction',
    label: 'Travaux',
    description: 'Route en travaux',
    markerLabel: 'Travaux',
    color: '#D99A00',
    soft: '#FFF4C7',
    ink: '#7A5600',
    markerIcon: MARKER_ICONS.cone,
  },
  {
    type: 'closure',
    label: 'Route barrée',
    description: 'Fermeture ou incident',
    markerLabel: 'Route barrée',
    color: '#475569',
    soft: '#E8EDF4',
    ink: '#283446',
    markerIcon: MARKER_ICONS.ban,
  },
  {
    type: 'pothole',
    label: 'Nid-de-poule',
    description: 'Chaussée dégradée',
    markerLabel: 'Nid-de-poule',
    color: '#7C5CFF',
    soft: '#EEE9FF',
    ink: '#4B32B8',
    markerIcon: MARKER_ICONS.pothole,
  },
  {
    type: 'fuel',
    label: 'Carburant',
    description: 'Station moins chère',
    markerLabel: 'Carburant moins cher',
    color: '#0EA5A5',
    soft: '#DDF7F5',
    ink: '#065E5E',
    markerIcon: MARKER_ICONS.fuel,
  },
];

export const REPORT_TYPE_MAP: Record<ReportType, ReportTypeConfig> = REPORT_TYPES.reduce(
  (acc, config) => {
    acc[config.type] = config;
    return acc;
  },
  {} as Record<ReportType, ReportTypeConfig>,
);

/** Signalements de démonstration autour de Paris. */
export const SEED_REPORTS: CommunityReport[] = [
  {
    id: 'seed-jam-concorde',
    type: 'jam',
    lat: 48.8656,
    lng: 2.3212,
    area: 'Champs-Élysées · Concorde',
    confirmations: 18,
    minutesAgo: 4,
  },
  {
    id: 'seed-police-rivoli',
    type: 'police',
    lat: 48.8592,
    lng: 2.329,
    area: 'Rue de Rivoli · Louvre',
    confirmations: 26,
    minutesAgo: 8,
  },
  {
    id: 'seed-hazard-kleber',
    type: 'hazard',
    lat: 48.8638,
    lng: 2.2932,
    area: 'Avenue Kléber',
    confirmations: 7,
    minutesAgo: 12,
  },
  {
    id: 'seed-accident-sevres',
    type: 'accident',
    lat: 48.8501,
    lng: 2.3215,
    area: 'Rue de Sèvres · Saint-Germain',
    confirmations: 5,
    minutesAgo: 2,
  },
  {
    id: 'seed-works-opera',
    type: 'construction',
    lat: 48.8712,
    lng: 2.3335,
    area: 'Opéra · Boulevard Haussmann',
    confirmations: 12,
    minutesAgo: 26,
  },
  {
    id: 'seed-fuel-alma',
    type: 'fuel',
    lat: 48.8629,
    lng: 2.3022,
    area: 'Avenue Montaigne · Alma',
    confirmations: 9,
    minutesAgo: 34,
  },
  {
    id: 'seed-pothole-republique',
    type: 'pothole',
    lat: 48.8674,
    lng: 2.3633,
    area: 'Place de la République',
    confirmations: 4,
    minutesAgo: 17,
  },
];

export function reportMarkerSvg(config: ReportTypeConfig): string {
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${config.markerIcon}</svg>`;
}
