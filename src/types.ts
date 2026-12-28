export type LngLat = [number, number];

export interface LatLng {
  lat: number;
  lng: number;
}

export type Category =
  | 'landmark'
  | 'restaurant'
  | 'cafe'
  | 'shop'
  | 'fuel'
  | 'parking'
  | 'hotel'
  | 'transport'
  | 'leisure'
  | 'home'
  | 'work';

export interface Place {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: Category;
  keywords?: string;
  popular?: boolean;
  source?: 'curated' | 'online';
}

/** Emplacement personnel : domicile ou travail. */
export type QuickSlot = 'home' | 'work';

export interface QuickPlace extends Place {
  /** Nom court affiché sous la tuile (nom du lieu choisi). */
  shortLabel: string;
}

export type ReportType =
  | 'jam'
  | 'police'
  | 'accident'
  | 'hazard'
  | 'construction'
  | 'fuel'
  | 'pothole'
  | 'closure';

export interface CommunityReport {
  id: string;
  type: ReportType;
  lat: number;
  lng: number;
  area: string;
  confirmations: number;
  minutesAgo: number;
  createdAt?: number;
  userAdded?: boolean;
}

export type ManeuverIcon =
  | 'straight'
  | 'left'
  | 'right'
  | 'slight-left'
  | 'slight-right'
  | 'sharp-left'
  | 'sharp-right'
  | 'uturn'
  | 'roundabout'
  | 'merge'
  | 'fork-left'
  | 'fork-right'
  | 'arrive'
  | 'depart';

export type TrafficLevel = 'fluid' | 'moderate' | 'slow' | 'heavy';

export interface TrafficSpan {
  level: Exclude<TrafficLevel, 'fluid'>;
  coords: LngLat[];
}

export interface RouteStep {
  id: string;
  instruction: string;
  road: string;
  icon: ManeuverIcon;
  distance: number;
  duration: number;
  startDistance: number;
  endDistance: number;
}

export interface RouteOption {
  id: string;
  label: string;
  via: string;
  distance: number;
  /** Durée estimée avec le trafic simulé, en secondes. */
  duration: number;
  /** Durée de référence sans ralentissement, en secondes. */
  baseDuration: number;
  delay: number;
  coords: LngLat[];
  cumulative: number[];
  steps: RouteStep[];
  trafficSpans: TrafficSpan[];
  trafficMix: Record<TrafficLevel, number>;
  fluidShare: number;
  isFallback?: boolean;
}

export interface NavigationState {
  traveled: number;
  position: LatLng;
  bearing: number;
  speedKmh: number;
  /** Index de la prochaine manœuvre à annoncer (l’étape suivante de l’itinéraire). */
  stepIndex: number;
  /** Distance restante avant la prochaine manœuvre, en mètres. */
  distanceToTurn: number;
  remainingDistance: number;
  remainingDuration: number;
  progress: number;
}

export type Mode = 'explore' | 'planning' | 'navigating' | 'arrived';

/** État du suivi GPS pendant la navigation. */
export type NavGpsStatus = 'waiting' | 'tracking' | 'off-route' | 'error';

/** Thème visuel de l'app. */
export type Theme = 'light' | 'dark';

export type MoodId = 'happy' | 'chill' | 'speedy' | 'star';

export interface ToastMessage {
  id: number;
  message: string;
}
