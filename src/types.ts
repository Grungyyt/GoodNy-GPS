export type LngLat = [number, number];

/** Mode de déplacement pour le calcul d'itinéraire. */
export type TravelMode = 'car' | 'pedestrian';

/** Filtres appliqués au calcul d'itinéraire en voiture. */
export interface RouteFilters {
  /** Éviter les autoroutes (contrainte Géoplateforme). */
  avoidHighway: boolean;
  /** Éviter les péages (évite les autoroutes, principales routes à péage). */
  avoidToll: boolean;
  /** Privilégier un itinéraire extérieur (contournement hors axe direct). */
  preferExterior: boolean;
  /** Éviter les routes non goudronnées (chemins, pistes). */
  avoidUnpaved: boolean;
}

/** Types de voie détectés sur un itinéraire. */
export interface RouteTags {
  /** L’itinéraire emprunte une autoroute ou un boulevard périphérique. */
  highway: boolean;
  /** L’itinéraire emprunte un axe à péage. */
  toll: boolean;
  /** L’itinéraire passe par des axes extérieurs (autoroute, nationale, départementale). */
  exterior: boolean;
  /** L’itinéraire emprunte un chemin ou une piste non goudronnée. */
  unpaved: boolean;
}

/** Écart entre le meilleur trajet filtré et le trajet le plus rapide sans filtre. */
export interface RouteFilterSummary {
  timeDelta: number;
  distanceDelta: number;
  label: string;
}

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
  /** Date d'expiration serveur (24 h après la création), au format ISO. */
  expiresAt?: string;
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

export type ManeuverCueKey =
  | 'maneuver_right'
  | 'maneuver_left'
  | 'maneuver_slight_right'
  | 'maneuver_slight_left'
  | 'maneuver_straight'
  | 'maneuver_uturn'
  | 'maneuver_exit'
  | 'maneuver_roundabout_1'
  | 'maneuver_roundabout_2'
  | 'maneuver_roundabout_3'
  | 'maneuver_roundabout_4'
  | 'maneuver_roundabout_5'
  | 'maneuver_roundabout_6';

export type DistanceCueKey =
  | 'distance_50'
  | 'distance_100'
  | 'distance_200'
  | 'distance_300'
  | 'distance_500'
  | 'distance_1000'
  | 'distance_2000'
  | 'distance_5000';

export type AlertCueKey =
  | 'alert_traffic'
  | 'alert_accident'
  | 'alert_danger'
  | 'alert_police'
  | 'alert_road_closed'
  | 'alert_speeding';

export type TripCueKey = 'trip_start' | 'trip_reroute' | 'trip_arrived';

export type VoiceCueKey = ManeuverCueKey | DistanceCueKey | AlertCueKey | TripCueKey;

export interface VoiceManifestEntry {
  file: string;
  text: string;
}

export type VoiceManifest = Record<string, VoiceManifestEntry>;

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
  /** Phrase WAV de l'annonce vocale ; absente pour le départ et l'arrivée. */
  maneuverCue?: ManeuverCueKey;
  distance: number;
  duration: number;
  startDistance: number;
  endDistance: number;
}

export interface TrafficBand {
  /** Fraction de la distance du trajet Google (0 à 1) où le ralentissement commence. */
  from: number;
  /** Fraction de la distance du trajet Google (0 à 1) où le ralentissement finit. */
  to: number;
  level: 'slow' | 'heavy';
}

export interface WazeTrafficInfo {
  source: 'waze';
  distanceMeters: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  delaySeconds: number;
  delayRatio: number;
  averageSpeedKmh: number;
  slowdown: boolean;
  slowShare: number;
  jamShare: number;
  bands: TrafficBand[];
  /** Alertes Waze actives à moins de 50 m du trajet. */
  alertCount: number;
}

/** Type d’alerte Waze affichable sur la carte (mêmes icônes que les signalements). */
export type WazeMapAlertType =
  | 'accident'
  | 'police'
  | 'hazard'
  | 'jam'
  | 'construction'
  | 'closure'
  | 'pothole';

export interface WazeMapAlert {
  id: string;
  type: WazeMapAlertType;
  subtype: string;
  lat: number;
  lng: number;
  street?: string;
  /** Origine de l'alerte : Waze en direct ou prévision horaire GoodNy. */
  source?: 'waze' | 'forecast';
  /** Tracé de l’embouteillage (absent pour les alertes ponctuelles). */
  line?: LatLng[];
  level?: number;
  delaySeconds?: number;
  lengthMeters?: number;
}

export interface WazeAlertBbox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface RouteOption {
  id: string;
  label: string;
  via: string;
  distance: number;
  /** Durée estimée avec le trafic, en secondes. */
  duration: number;
  /** Durée de référence du calcul d'itinéraire, en secondes. */
  baseDuration: number;
  delay: number;
  coords: LngLat[];
  cumulative: number[];
  steps: RouteStep[];
  trafficSpans: TrafficSpan[];
  trafficMix: Record<TrafficLevel, number>;
  fluidShare: number;
  /** Trafic en direct Waze for Cities (absent : estimation OSRM). */
  trafficInfo?: WazeTrafficInfo;
  /** Types de voie de l’itinéraire (badges). */
  tags?: RouteTags;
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

export type MoodId =
  | 'happy'
  | 'chill'
  | 'speedy'
  | 'star'
  | 'fox'
  | 'cat'
  | 'robot'
  | 'panda'
  | 'astro'
  | 'dragon';

/** Personne visible à proximité (présence éphémère, position précise à environ 10 cm). */
export interface NearbyUser {
  id: string;
  mood: MoodId;
  lat: number;
  lng: number;
  distanceMeters: number;
  updatedAt?: string;
}

export interface ToastMessage {
  id: number;
  message: string;
}
