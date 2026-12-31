import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Megaphone, Moon, Search, Star, Sun, User } from 'lucide-react';
import type {
  CommunityReport,
  LatLng,
  LngLat,
  Mode,
  MoodId,
  NavGpsStatus,
  NavigationState,
  NearbyUser,
  Place,
  QuickPlace,
  QuickSlot,
  ReportType,
  RouteFilterSummary,
  RouteFilters,
  RouteOption,
  Theme,
  ToastMessage,
  TravelMode,
  VoiceCueKey,
  WazeAlertBbox,
  WazeMapAlert,
} from './types';
import { MOOD_MAP, MOODS, parseMood, type MoodConfig } from './brand/moods';
import { REPORT_TYPE_MAP } from './data/reports';
import { getForecastAlerts } from './data/trafficForecast';
import { fetchRoutes } from './lib/api';
import {
  fetchWazeAlerts,
  fetchWazeTrafficRoutes,
  manualFetchWazeAlerts,
} from './lib/trafficApi';
import {
  confirmReport,
  createReport,
  deleteReport,
  fetchReports,
  ReportsApiError,
} from './lib/reportsApi';
import { getPresenceId, removePresence } from './lib/nearbyApi';
import {
  authErrorMessage,
  clearAuthToken,
  consumeAuthRedirect,
  fetchMe,
  getAuthToken,
  logout,
  setAuthToken,
  type Account,
} from './lib/authApi';
import {
  buyCharacter,
  earnPoints,
  equipCharacter,
  fetchCharacters,
  type PointAction,
} from './lib/pointsApi';
import {
  connectNearby,
  type NearbyHandle,
  type NearbyStatus,
} from './lib/nearbyRealtime';
import { connectReports } from './lib/reportsRealtime';
import {
  clearUserWatch,
  geoInlineMessage,
  geoToastMessage,
  isGeolocationSupported,
  navGeoMessage,
  toGeoError,
  watchUserPosition,
  type GeoStatus,
  type UserLocation,
} from './lib/geolocation';
import {
  formatDistance,
  formatDuration,
  haversineMeters,
  offsetLatLng,
} from './lib/geo';
import { createNavigationState, updateNavigationFromFix } from './lib/navigation';
import { createLocationFilter } from './lib/locationFilter';
import { getGpsQuality } from './lib/gpsQuality';
import { initialStepAnnouncement, nextReportAlert, reminderAnnouncement } from './lib/navVoice';
import {
  clearTripFromUrl,
  extractTripIdFromPath,
  generateTripId,
  putTripInUrl,
} from './lib/tripId';
import { resolveSiteRoute } from './lib/siteRoutes';
import { preloadVoiceManifest, voiceGuide } from './lib/voice';
import {
  fetchWazePacks,
  loadWazeVoicePack,
  type WazePackInfo,
  type WazePacksStatus,
} from './lib/wazeVoice';
import { applyTrafficInfo, buildFallbackRoute } from './lib/route';
import {
  loadConfirmedIds,
  loadFavorites,
  loadMood,
  loadNearbyEnabled,
  loadQuickPlace,
  loadRecents,
  loadReportPromptSnoozes,
  loadSavedVoicePack,
  loadTheme,
  MAX_FAVORITES,
  MAX_RECENTS,
  saveConfirmedIds,
  saveFavorites,
  saveMood,
  saveNearbyEnabled,
  saveQuickPlace,
  saveRecents,
  saveReportPromptSnoozes,
  saveSavedVoicePack,
  saveTheme,
  type SavedVoicePack,
} from './lib/storage';
import { MoodAvatar } from './components/MoodAvatar';
import { Logo } from './components/Logo';
import { MapView } from './components/MapView';
import { ExplorePanel } from './components/ExplorePanel';
import { RoutePanel } from './components/RoutePanel';
import { SearchOverlay } from './components/SearchOverlay';
import { ReportSheet } from './components/ReportSheet';
import { AuthModal } from './components/AuthModal';
import { ReportDetail } from './components/ReportDetail';
import { ReportPrompt } from './components/ReportPrompt';
import { NavigationHUD } from './components/NavigationHUD';
import { ArrivalOverlay } from './components/ArrivalOverlay';

type RouteStatus = 'idle' | 'loading' | 'ready';

/** Distance à laquelle on demande « Toujours là ? » en passant près d'un signalement. */
const REPORT_PROMPT_RADIUS_METERS = 120;
/** Distance au-delà de laquelle la question se ferme si la personne s'éloigne. */
const REPORT_PROMPT_RELEASE_RADIUS_METERS = 220;
/** Après une réponse, on ne redemande pas le même signalement pendant 24 h. */
const REPORT_PROMPT_ANSWER_SNOOZE_MS = 24 * 60 * 60 * 1000;
/** Après « Plus tard », on laisse passer 30 minutes. */
const REPORT_PROMPT_LATER_SNOOZE_MS = 30 * 60 * 1000;
/** Rafraîchissement des signalements depuis le serveur. */
const REPORTS_REFRESH_MS = 60 * 1000;
/** Rafraîchissement des alertes Waze for Cities (le flux Waze change toutes les 2 min). */
const WAZE_ALERTS_REFRESH_MS = 2 * 60 * 1000;
/** Rayon de recherche des personnes autour de vous, en mètres. */
const NEARBY_RADIUS_METERS = 5000;

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/** Zone de carte autour d'un trajet (marge d'environ 2 km). */
function wazeBoundsFromCoords(coords: LngLat[]): WazeAlertBbox {
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  for (const [lng, lat] of coords) {
    south = Math.min(south, lat);
    north = Math.max(north, lat);
    west = Math.min(west, lng);
    east = Math.max(east, lng);
  }
  const padLat = 0.02;
  const padLng = 0.03;
  return {
    south: Math.max(-90, south - padLat),
    north: Math.min(90, north + padLat),
    west: Math.max(-180, west - padLng),
    east: Math.min(180, east + padLng),
  };
}

/** Zone de carte autour de la position (environ 20 km). */
function activeRouteFilterLabels(filters: RouteFilters): string[] {
  const labels: string[] = [];
  if (filters.avoidHighway) labels.push('Sans autoroute');
  if (filters.avoidToll) labels.push('Sans péage');
  if (filters.preferExterior) labels.push('Extérieur');
  if (filters.avoidUnpaved) labels.push('Sans route non goudronnée');
  return labels;
}

function wazeBoundsAround(lat: number, lng: number): WazeAlertBbox {
  const dLat = 0.18;
  const dLng = Math.min(0.55, dLat / Math.max(0.25, Math.cos((lat * Math.PI) / 180)));
  return {
    south: Math.max(-90, lat - dLat),
    north: Math.min(90, lat + dLat),
    west: Math.max(-180, lng - dLng),
    east: Math.min(180, lng + dLng),
  };
}

export default function App() {
  const [mode, setMode] = useState<Mode>('explore');
  const [destination, setDestination] = useState<Place | null>(null);
  // Étapes intermédiaires, dans l’ordre, avant la destination finale.
  const [waypoints, setWaypoints] = useState<Place[]>([]);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [routeStatus, setRouteStatus] = useState<RouteStatus>('idle');
  const [routeTrafficNotice, setRouteTrafficNotice] = useState<string | null>(null);
  const [travelMode, setTravelMode] = useState<TravelMode>('car');
  const [routeFilters, setRouteFilters] = useState<RouteFilters>({
    avoidHighway: false,
    avoidToll: false,
    preferExterior: false,
    avoidUnpaved: false,
  });
  const [routeFilterSummary, setRouteFilterSummary] = useState<RouteFilterSummary | null>(null);
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = loadTheme();
    if (saved) return saved;
    return typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  const [nav, setNav] = useState<NavigationState | null>(null);
  const [navGpsStatus, setNavGpsStatus] = useState<NavGpsStatus>('waiting');
  const [navGpsMessage, setNavGpsMessage] = useState<string | null>(null);
  const [navGpsAccuracy, setNavGpsAccuracy] = useState<number | undefined>(undefined);
  const [geoWatchRetry, setGeoWatchRetry] = useState(0);
  const [mood, setMood] = useState<MoodId>(() => loadMood() ?? 'happy');
  const [moodOpen, setMoodOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // Choix d’une adresse pour le domicile ou le travail (réutilise la recherche).
  const [quickPicker, setQuickPicker] = useState<QuickSlot | null>(null);
  const [stopPicker, setStopPicker] = useState(false);
  const [recents, setRecents] = useState<Place[]>(() => loadRecents());
  const [homePlace, setHomePlace] = useState<QuickPlace>(() => loadQuickPlace('home'));
  const [workPlace, setWorkPlace] = useState<QuickPlace>(() => loadQuickPlace('work'));
  const [favorites, setFavorites] = useState<Place[]>(() => loadFavorites());
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [wazeAlerts, setWazeAlerts] = useState<WazeMapAlert[]>([]);
  const [forecastNow, setForecastNow] = useState(() => new Date());
  const [wazeFetching, setWazeFetching] = useState(false);
  const [reportsError, setReportsError] = useState(false);
  // Signalements reçus en direct par le WebSocket /ws/reports.
  const [reportsLive, setReportsLive] = useState(false);
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(() => loadConfirmedIds());
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [promptReportId, setPromptReportId] = useState<string | null>(null);
  const [promptBusy, setPromptBusy] = useState<'still' | 'gone' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  // Voix Waze choisie (null : voix GoodNy) et liste des voix du dépôt waze-voicepack-links.
  const [voicePack, setVoicePack] = useState<SavedVoicePack | null>(() => loadSavedVoicePack());
  const [wazePacks, setWazePacks] = useState<WazePackInfo[]>([]);
  const [wazePacksStatus, setWazePacksStatus] = useState<WazePacksStatus>('loading');
  const [voicePackBusy, setVoicePackBusy] = useState<string | null>(null);
  const [nearbyEnabled, setNearbyEnabled] = useState<boolean>(() => loadNearbyEnabled());
  const [nearbyUsers, setNearbyUsers] = useState<NearbyUser[]>([]);
  const [nearbyError, setNearbyError] = useState(false);
  const [nearbyStatus, setNearbyStatus] = useState<NearbyStatus>('connecting');
  // Compte connecté (VTH ou Google) et fenêtre de connexion.
  const [account, setAccount] = useState<Account | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  // Points communauté du compte connecté ; null tant que le serveur n'a pas répondu.
  const [points, setPoints] = useState<number | null>(null);
  // Personnages achetés avec les points du compte.
  const [purchasedCharacters, setPurchasedCharacters] = useState<string[]>([]);
  // Personnage en cours d'achat ou d'équipement (bouton occupé).
  const [characterBusy, setCharacterBusy] = useState<string | null>(null);
  // Position réelle du navigateur ; null tant qu'elle n'est pas disponible.
  const [userOrigin, setUserOrigin] = useState<UserLocation | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle');
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  // Route du site (/traffic, /gps/start, etc.) lue au chargement.
  const siteRoute = useMemo(
    () => resolveSiteRoute(typeof window === 'undefined' ? '/' : window.location.pathname),
    [],
  );
  const routeActionDoneRef = useRef(false);
  const pendingRouteReportRef = useRef(false);

  const routeAbortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const navRef = useRef<NavigationState | null>(null);
  const announcedStepRef = useRef<string | null>(null);
  const announcedThresholdRef = useRef<number | null>(null);
  const announcedReportIdsRef = useRef<Set<string>>(new Set());
  const announcedReportsRouteRef = useRef<string | null>(null);
  const arrivalSpokenRef = useRef(false);
  const moodBtnRef = useRef<HTMLButtonElement>(null);
  const moodPopoverRef = useRef<HTMLDivElement>(null);
  const moodWasOpenRef = useRef(false);
  const userOriginRef = useRef<UserLocation | null>(userOrigin);
  const geoAnnounceRef = useRef(false);
  const latestFixRef = useRef<{
    lat: number;
    lng: number;
    accuracy?: number;
    timestamp: number;
  } | null>(null);
  const locationFilterRef = useRef<ReturnType<typeof createLocationFilter> | null>(null);
  const lastNavFixTimeRef = useRef<number | null>(null);
  const modeRef = useRef<Mode>(mode);
  const selectedRouteRef = useRef<RouteOption | null>(null);
  const routeOriginRef = useRef<LatLng | null>(null);
  const reportsRequestRef = useRef(0);
  const voicePackRequestRef = useRef(0);
  const promptSnoozeRef = useRef<Record<string, number>>(loadReportPromptSnoozes());
  const moodRef = useRef<MoodId>(mood);
  moodRef.current = mood;
  const nearbyHandleRef = useRef<NearbyHandle | null>(null);
  const gpsQuality = getGpsQuality(userOrigin?.accuracy);

  const selectedRoute = useMemo(
    () => routes.find((route) => route.id === selectedRouteId) ?? null,
    [routes, selectedRouteId],
  );
  // Toujours disponibles pour le callback du watchPosition continu.
  modeRef.current = mode;
  selectedRouteRef.current = selectedRoute;
  const selectedReport = useMemo(
    () => reports.find((report) => report.id === selectedReportId) ?? null,
    [reports, selectedReportId],
  );
  const promptPosition = useMemo(
    () =>
      mode === 'navigating' && nav
        ? nav.position
        : mode === 'arrived'
          ? null
          : userOrigin,
    [mode, nav, userOrigin],
  );
  const promptReport = useMemo(
    () => (promptReportId ? reports.find((report) => report.id === promptReportId) ?? null : null),
    [reports, promptReportId],
  );
  const promptDistance =
    promptReport && promptPosition ? haversineMeters(promptPosition, promptReport) : 0;
  const panelHidden = mode === 'navigating' || mode === 'arrived';
  const hasReportDetail =
    selectedReport !== null && (mode === 'explore' || mode === 'planning');
  // Zone des alertes Waze : le trajet en préparation/navigation, sinon autour de
  // la position (arrondie à ~1 km pour ne pas rappeler l'API à chaque position GPS).
  const originCell = userOrigin ? `${userOrigin.lat.toFixed(2)},${userOrigin.lng.toFixed(2)}` : '';
  const wazeAlertBounds = useMemo(() => {
    if (mode !== 'explore' && selectedRoute && selectedRoute.coords.length >= 2) {
      return wazeBoundsFromCoords(selectedRoute.coords);
    }
    if (!originCell) return null;
    const [lat, lng] = originCell.split(',').map(Number) as [number, number];
    return wazeBoundsAround(lat, lng);
  }, [mode, selectedRoute, originCell]);
  const wazeAlertBoundsKey = wazeAlertBounds
    ? [
        wazeAlertBounds.south,
        wazeAlertBounds.west,
        wazeAlertBounds.north,
        wazeAlertBounds.east,
      ]
        .map((value) => value.toFixed(5))
        .join(',')
    : '';
  // Prévisions horaires locales (ex. Périphérique de Paris 17 h–19 h 30).
  const forecastAlerts = useMemo(() => getForecastAlerts(forecastNow), [forecastNow]);
  const mapWazeAlerts = useMemo(
    () => [...wazeAlerts, ...forecastAlerts],
    [wazeAlerts, forecastAlerts],
  );

  useEffect(() => {
    const timer = window.setInterval(() => setForecastNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  /** Fetch manuel Waze depuis les paramètres (rôle VTH « Access » uniquement). */
  const handleFetchWaze = useCallback(async () => {
    const token = getAuthToken();
    if (!account?.canFetch || !token) {
      showToast('Rôle VTH « Access » requis pour lancer Fetch.');
      return;
    }
    if (!wazeAlertBounds) {
      showToast('Activez la localisation pour lancer Fetch.');
      return;
    }
    setWazeFetching(true);
    try {
      const result = await manualFetchWazeAlerts(wazeAlertBounds, token);
      setWazeAlerts(result.alerts);
      showToast(
        `Fetch France terminé : ${result.alerts.length} ${result.alerts.length > 1 ? 'alertes' : 'alerte'} dans la zone, ${result.franceCount} en France.`,
      );
    } catch (error) {
      if (error instanceof ReportsApiError && error.status === 401) {
        clearAuthToken();
        setAccount(null);
        setPoints(null);
        setPurchasedCharacters([]);
        showToast('Session expirée. Reconnectez-vous.');
      } else {
        showToast(error instanceof Error ? error.message : 'Fetch Waze impossible.');
      }
    } finally {
      setWazeFetching(false);
    }
  }, [account, wazeAlertBounds, showToast]);

  /** Crédite les points d'une action pour le compte connecté ; 0 si déconnecté ou indisponible. */
  const awardCommunityPoints = useCallback(async (action: PointAction): Promise<number> => {
    const token = getAuthToken();
    if (!token) return 0;
    try {
      const result = await earnPoints(token, action);
      setPoints(result.points);
      return result.awarded;
    } catch (error) {
      if (error instanceof ReportsApiError && error.status === 401) {
        clearAuthToken();
        setAccount(null);
        setPoints(null);
        setPurchasedCharacters([]);
      }
      return 0;
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    const token = getAuthToken();
    clearAuthToken();
    setAccount(null);
    setPoints(null);
    setPurchasedCharacters([]);
    setCharacterBusy(null);
    // Un personnage acheté n'est pas gardé sans compte : retour au personnage gratuit.
    if (MOOD_MAP[moodRef.current].price > 0) {
      setMood('happy');
      saveMood('happy');
    }
    if (token) {
      try {
        await logout(token);
      } catch {
        // Déconnexion locale déjà faite : le jeton expirera côté serveur.
      }
    }
    showToast('Vous êtes déconnecté. Vos points restent sur votre compte.');
  }, [showToast]);

  /** Coupe la voix, remet à zéro les annonces et retire l'identifiant de trajet de l'URL. */
  const resetNavigationVoice = useCallback(() => {
    voiceGuide.stop();
    announcedStepRef.current = null;
    announcedThresholdRef.current = null;
    announcedReportIdsRef.current.clear();
    announcedReportsRouteRef.current = null;
    arrivalSpokenRef.current = false;
    clearTripFromUrl();
  }, []);

  /** Ferme tous les calques transitoires : un seul overlay à la fois. */
  const closeTransientOverlays = useCallback(() => {
    setReportSheetOpen(false);
    setSearchOpen(false);
    setQuickPicker(null);
    setStopPicker(false);
    setMoodOpen(false);
    setSelectedReportId(null);
    setAuthOpen(false);
  }, []);

  // --- Géolocalisation réelle continue (aucun repli : sans position, pas d'itinéraire) ---
  const locateUser = useCallback(
    (announce = false) => {
      if (!isGeolocationSupported()) {
        setGeoStatus('unsupported');
        setGeoNotice(geoInlineMessage('unsupported'));
        if (announce) showToast(geoToastMessage('unsupported'));
        return;
      }
      geoAnnounceRef.current = announce;
      setGeoStatus((previous) => (previous === 'granted' ? previous : 'requesting'));
      setGeoWatchRetry((value) => value + 1);
    },
    [showToast],
  );

  // Un seul watchPosition continu suit la position réelle pendant toute la session
  // (exploration, préparation, navigation). Aucun minuteur ne déplace le trajet :
  // chaque nouvelle position met à jour la carte et, en navigation, l'avancement.
  useEffect(() => {
    if (!isGeolocationSupported()) {
      setGeoStatus('unsupported');
      setGeoNotice(geoInlineMessage('unsupported'));
      if (modeRef.current === 'navigating') {
        setNavGpsStatus('error');
        setNavGpsMessage(navGeoMessage('unsupported'));
      }
      return;
    }

    let cancelled = false;
    let gotFix = false;
    let lastFixForSpeed: { lat: number; lng: number; time: number } | null = null;
    locationFilterRef.current?.reset();
    // Sans réponse du navigateur (permission en attente, service Windows coupé),
    // on arrête le sablier infini et on explique quoi faire.
    const pendingTimer = window.setTimeout(() => {
      if (cancelled || gotFix || userOriginRef.current) return;
      setGeoStatus('timeout');
      setGeoNotice(geoInlineMessage('timeout'));
      if (modeRef.current === 'navigating') {
        setNavGpsStatus('error');
        setNavGpsMessage(navGeoMessage('timeout'));
      }
    }, 20_000);
    if (!userOriginRef.current) setGeoStatus('requesting');
    if (modeRef.current === 'navigating') {
      setNavGpsStatus('waiting');
      setNavGpsMessage(null);
      setNavGpsAccuracy(undefined);
    }

    const watchId = watchUserPosition(
      (fix) => {
        if (cancelled) return;

        const filter =
          locationFilterRef.current ?? (locationFilterRef.current = createLocationFilter());
        const filtered = filter.push({
          lat: fix.lat,
          lng: fix.lng,
          accuracy: fix.accuracy,
          speedMps: fix.speed,
          timestamp: fix.timestamp,
        });
        // Mesure aberrante : on garde la dernière position valide.
        if (!filtered) return;
        gotFix = true;
        window.clearTimeout(pendingTimer);

        const next: UserLocation = {
          lat: filtered.lat,
          lng: filtered.lng,
          accuracy: filtered.accuracy,
        };
        latestFixRef.current = {
          lat: filtered.lat,
          lng: filtered.lng,
          accuracy: filtered.accuracy,
          timestamp: filtered.timestamp,
        };
        userOriginRef.current = next;
        setUserOrigin(next);
        setGeoStatus('granted');
        setGeoNotice(null);
        if (geoAnnounceRef.current) {
          geoAnnounceRef.current = false;
          showToast('Localisation activée : GoodNy part de votre position.');
        }

        let speedKmh: number | null = null;
        if (
          typeof filtered.speedMps === 'number' &&
          Number.isFinite(filtered.speedMps) &&
          filtered.speedMps >= 0
        ) {
          speedKmh = filtered.speedMps * 3.6;
        } else if (lastFixForSpeed && filtered.timestamp > lastFixForSpeed.time) {
          const seconds = (filtered.timestamp - lastFixForSpeed.time) / 1000;
          if (seconds >= 0.2) {
            const meters = haversineMeters(
              { lat: lastFixForSpeed.lat, lng: lastFixForSpeed.lng },
              { lat: filtered.lat, lng: filtered.lng },
            );
            speedKmh = (meters / seconds) * 3.6;
          }
        }
        if (speedKmh !== null && speedKmh < 1.5) speedKmh = 0;
        lastFixForSpeed = { lat: filtered.lat, lng: filtered.lng, time: filtered.timestamp };

        if (modeRef.current !== 'navigating') return;
        const route = selectedRouteRef.current;
        const current = navRef.current;
        if (!route || !current) return;

        // Une position plus ancienne ou déjà traitée ne fait pas avancer le trajet.
        if (
          lastNavFixTimeRef.current !== null &&
          filtered.timestamp <= lastNavFixTimeRef.current
        ) {
          return;
        }
        lastNavFixTimeRef.current = filtered.timestamp;
        if (filtered.accuracy !== undefined) setNavGpsAccuracy(Math.round(filtered.accuracy));

        const update = updateNavigationFromFix(route, current, {
          lat: filtered.lat,
          lng: filtered.lng,
          accuracy: filtered.accuracy,
          speedKmh,
        });

        if (update.offRoute) {
          setNavGpsStatus('off-route');
          setNavGpsMessage(
            `Vous êtes à ${formatDistance(update.distanceFromRoute)} de l’itinéraire. Rejoignez-le pour que la navigation continue.`,
          );
        } else {
          setNavGpsStatus('tracking');
          setNavGpsMessage(null);
        }

        navRef.current = update.state;
        setNav(update.state);
        if (update.arrived) setMode('arrived');
      },
      (error) => {
        if (cancelled) return;
        window.clearTimeout(pendingTimer);
        const failure = toGeoError(error);
        const notice = geoInlineMessage(failure.code);
        if (userOriginRef.current) {
          // On garde la dernière position connue pour la carte.
          setGeoStatus('granted');
          setGeoNotice(notice);
        } else {
          setGeoStatus(failure.code);
          setGeoNotice(notice);
        }
        if (modeRef.current === 'navigating') {
          setNavGpsStatus('error');
          setNavGpsMessage(navGeoMessage(failure.code));
        }
        if (geoAnnounceRef.current) {
          geoAnnounceRef.current = false;
          showToast(geoToastMessage(failure.code));
        }
      },
    );

    return () => {
      cancelled = true;
      window.clearTimeout(pendingTimer);
      clearUserWatch(watchId);
    };
  }, [geoWatchRetry, showToast]);

  // Restaure la session et les points du compte au démarrage (ou au retour de Google).
  useEffect(() => {
    let cancelled = false;
    const redirect = consumeAuthRedirect();
    if (redirect?.token) setAuthToken(redirect.token);
    if (redirect?.error) showToast(authErrorMessage(redirect.error));
    const token = redirect?.token ?? getAuthToken();
    if (!token) {
      return () => {
        cancelled = true;
      };
    }
    void (async () => {
      try {
        const me = await fetchMe(token);
        if (cancelled) return;
        setAccount(me);
        try {
          const data = await fetchCharacters(token);
          if (!cancelled) {
            setPoints(data.points);
            setPurchasedCharacters(data.purchased);
            const equipped = parseMood(data.equipped);
            if (equipped) {
              setMood(equipped);
              saveMood(equipped);
            }
          }
        } catch (error) {
          if (!cancelled && error instanceof ReportsApiError && error.status === 401) {
            clearAuthToken();
            setAccount(null);
            setPoints(null);
            setPurchasedCharacters([]);
          }
        }
      } catch (error) {
        if (error instanceof ReportsApiError && error.status === 401) {
          clearAuthToken();
          if (!cancelled) {
            setAccount(null);
            setPoints(null);
            setPurchasedCharacters([]);
            if (redirect?.token) showToast('Connexion expirée. Reconnectez-vous.');
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  // Précharge le manifeste des annonces WAV et coupe la voix au démontage.
  // Au chargement, un ancien /<id>/ (navigation non conservée) est ramené à la racine.
  useEffect(() => {
    if (typeof window !== 'undefined' && extractTripIdFromPath(window.location.pathname)) {
      clearTripFromUrl();
    }
    preloadVoiceManifest();
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      routeAbortRef.current?.abort();
      voiceGuide.stop();
    };
  }, []);

  // Applique le thème choisi à la racine du document (les styles suivent data-theme).
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0C0A1F' : '#F1EEFC');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    saveTheme(next);
  }, [theme]);

  const toggleNearby = useCallback(() => {
    const next = !nearbyEnabled;
    setNearbyEnabled(next);
    saveNearbyEnabled(next);
    if (next) {
      showToast('Personnes à proximité activé : votre personnage est visible autour de vous.');
    } else {
      setNearbyUsers([]);
      showToast('Personnes à proximité désactivé : vous n’êtes plus visible.');
    }
  }, [nearbyEnabled, showToast]);

  // Focus : le popover d'humeur prend le focus à l'ouverture et le rend au bouton à la fermeture.
  useEffect(() => {
    if (moodOpen) {
      moodWasOpenRef.current = true;
      const popover = moodPopoverRef.current;
      const target =
        popover?.querySelector<HTMLButtonElement>('.mood-option.is-active') ??
        popover?.querySelector<HTMLButtonElement>('.mood-option');
      target?.focus({ preventScroll: true });
    } else if (moodWasOpenRef.current) {
      moodWasOpenRef.current = false;
      moodBtnRef.current?.focus({ preventScroll: true });
    }
  }, [moodOpen]);

  // À l'arrivée, on ferme tous les calques transitoires pour laisser place au récapitulatif.
  useEffect(() => {
    if (mode !== 'arrived') return;
    closeTransientOverlays();
  }, [mode, closeTransientOverlays]);

  // --- Choix d'une destination et calcul de l'itinéraire ---
  const computeRoute = useCallback(
    async (
      place: Place,
      origin: LatLng,
      mode: TravelMode = travelMode,
      filters: RouteFilters = routeFilters,
      stops: Place[] = waypoints,
    ) => {
      routeAbortRef.current?.abort();
      const controller = new AbortController();
      routeAbortRef.current = controller;
      routeOriginRef.current = { lat: origin.lat, lng: origin.lng };

      setDestination(place);
      setWaypoints(stops);
      setMode('planning');
      setRouteStatus('loading');
      setRouteTrafficNotice(null);
      setRoutes([]);
      setSelectedRouteId(null);
      navRef.current = null;
      setNav(null);
      resetNavigationVoice();

      try {
        const activeFilterLabels = mode === 'car' ? activeRouteFilterLabels(filters) : [];
        const applyPartialRoutes = (partial: RouteOption[]) => {
          if (controller.signal.aborted) return;
          setRoutes(partial);
          setSelectedRouteId((current) =>
            current && partial.some((route) => route.id === current)
              ? current
              : (partial[0]?.id ?? null),
          );
        };
        const baselinePromise =
          activeFilterLabels.length > 0
            ? fetchRoutes(origin, place, controller.signal, mode, undefined, stops, {
                baselineOnly: true,
              })
            : Promise.resolve(null);
        const [result, baselineResult] = await Promise.all([
          fetchRoutes(origin, place, controller.signal, mode, filters, stops, {
            onPartialRoutes: applyPartialRoutes,
          }),
          baselinePromise,
        ]);
        if (controller.signal.aborted) return;
        setRoutes(result.routes);
        setSelectedRouteId((current) =>
          current && result.routes.some((route) => route.id === current)
            ? current
            : (result.routes[0]?.id ?? null),
        );
        setRouteStatus('ready');
        if (
          activeFilterLabels.length > 0 &&
          result.routes[0] &&
          baselineResult &&
          !baselineResult.usedFallback &&
          baselineResult.routes[0]
        ) {
          setRouteFilterSummary({
            timeDelta: result.routes[0].duration - baselineResult.routes[0].duration,
            distanceDelta: result.routes[0].distance - baselineResult.routes[0].distance,
            label: activeFilterLabels.join(' · '),
          });
        } else {
          setRouteFilterSummary(null);
        }
        if (result.usedFallback) {
          showToast('Itinéraire estimé : le service en ligne ne répond pas.');
        } else if (mode === 'car') {
          // Trafic Waze sur les 3 itinéraires voiture en un seul appel API
          // (un seul flux Waze et un seul budget horaire). Sans flux configuré
          // ou sans réponse, l'estimation Géoplateforme reste affichée.
          const ids = result.routes.map((route) => route.id);
          const trafficResult = await fetchWazeTrafficRoutes(
            result.routes.map((route) => ({
              id: route.id,
              coords: route.coords,
              distance: route.distance,
              baseDuration: route.baseDuration,
            })),
            { lat: origin.lat, lng: origin.lng },
            { lat: place.lat, lng: place.lng },
            controller.signal,
          );
          if (controller.signal.aborted) return;
          if (trafficResult.traffic) {
            const trafficByRoute = trafficResult.traffic;
            setRouteTrafficNotice(null);
            setRoutes((current) =>
              current.length > 0 && current.every((route, index) => route.id === ids[index])
                ? current.map((route) => {
                    const traffic = trafficByRoute[route.id];
                    return traffic ? applyTrafficInfo(route, traffic) : route;
                  })
                : current,
            );
          } else if (
            trafficResult.unavailable === 'unavailable' ||
            trafficResult.unavailable === 'network'
          ) {
            setRouteTrafficNotice(
              'Trafic Waze indisponible pour le moment : estimation Géoplateforme affichée.',
            );
          }
        }
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) return;
        const fallback = buildFallbackRoute(origin, place, mode);
        setRoutes([fallback]);
        setSelectedRouteId(fallback.id);
        setRouteFilterSummary(null);
        setRouteTrafficNotice(null);
        setRouteStatus('ready');
        showToast('Itinéraire estimé : le service en ligne ne répond pas.');
      }
    },
    [resetNavigationVoice, showToast, travelMode, routeFilters, waypoints],
  );

  const handleTravelModeChange = useCallback(
    (nextMode: TravelMode) => {
      if (nextMode === travelMode) return;
      setTravelMode(nextMode);
      const origin = routeOriginRef.current;
      if (destination && origin) {
        void computeRoute(destination, origin, nextMode);
      }
    },
    [computeRoute, destination, travelMode],
  );

  const handleRouteFiltersChange = useCallback(
    (nextFilters: RouteFilters) => {
      setRouteFilters(nextFilters);
      const origin = routeOriginRef.current;
      if (destination && origin) {
        void computeRoute(destination, origin, travelMode, nextFilters);
      }
    },
    [computeRoute, destination, travelMode],
  );

  // --- Étapes multiples ---
  const openStopPicker = useCallback(() => {
    if (waypoints.length >= 8) {
      showToast('8 étapes maximum avant la destination finale.');
      return;
    }
    closeTransientOverlays();
    setStopPicker(true);
  }, [closeTransientOverlays, showToast, waypoints.length]);

  const closeStopPicker = useCallback(() => setStopPicker(false), []);

  const handlePickStop = useCallback(
    (place: Place) => {
      setStopPicker(false);
      if (!destination) return;
      const origin = routeOriginRef.current;
      if (!origin) {
        showToast('Activez la localisation pour calculer un itinéraire.');
        return;
      }
      if (waypoints.length >= 8) {
        showToast('8 étapes maximum avant la destination finale.');
        return;
      }
      setRecents((previous) => {
        const next = [place, ...previous.filter((item) => item.id !== place.id)].slice(
          0,
          MAX_RECENTS,
        );
        saveRecents(next);
        return next;
      });
      void computeRoute(destination, origin, travelMode, routeFilters, [...waypoints, place]);
    },
    [computeRoute, destination, routeFilters, showToast, travelMode, waypoints],
  );

  const handleRemoveStop = useCallback(
    (index: number) => {
      if (!destination) return;
      const next = waypoints.filter((_, itemIndex) => itemIndex !== index);
      const origin = routeOriginRef.current;
      if (origin) {
        void computeRoute(destination, origin, travelMode, routeFilters, next);
      } else {
        setWaypoints(next);
      }
    },
    [computeRoute, destination, routeFilters, travelMode, waypoints],
  );

  // Si la position réelle change pendant la préparation d'un trajet, on recalcule
  // l'itinéraire depuis cette position.
  useEffect(() => {
    if (mode !== 'planning' || !destination || !userOrigin) return;
    const used = routeOriginRef.current;
    // Le suivi GPS est continu : on ne relance le calcul que si le départ a
    // réellement bougé (20 m), pour ne pas recalculer à chaque bruit GPS.
    if (used && haversineMeters(used, userOrigin) < 20) return;
    void computeRoute(destination, userOrigin);
  }, [mode, destination, userOrigin, computeRoute]);

  const chooseDestination = useCallback(
    (place: Place) => {
      closeTransientOverlays();
      resetNavigationVoice();

      setRecents((previous) => {
        const next = [place, ...previous.filter((item) => item.id !== place.id)].slice(
          0,
          MAX_RECENTS,
        );
        saveRecents(next);
        return next;
      });

      const origin = userOriginRef.current;
      if (!origin) {
        showToast('Activez la localisation pour calculer un itinéraire.');
        void locateUser(true);
        return;
      }
      // Modifier la destination finale garde les étapes ; une nouvelle recherche
      // depuis l’exploration repart sans étape.
      const keepStops = mode === 'planning' && destination ? waypoints : [];
      void computeRoute(place, origin, travelMode, routeFilters, keepStops);
    },
    [
      closeTransientOverlays,
      computeRoute,
      destination,
      locateUser,
      mode,
      resetNavigationVoice,
      routeFilters,
      showToast,
      travelMode,
      waypoints,
    ],
  );

  const refreshLocation = useCallback(() => {
    void locateUser(true);
  }, [locateUser]);

  const backToExplore = useCallback(() => {
    routeAbortRef.current?.abort();
    routeAbortRef.current = null;
    routeOriginRef.current = null;
    resetNavigationVoice();
    setMode('explore');
    setDestination(null);
    setWaypoints([]);
    setRouteFilterSummary(null);
    setRoutes([]);
    setSelectedRouteId(null);
    setRouteStatus('idle');
    navRef.current = null;
    setNav(null);
    closeTransientOverlays();
  }, [closeTransientOverlays, resetNavigationVoice]);

  const openSearch = useCallback(() => {
    closeTransientOverlays();
    setSearchOpen(true);
  }, [closeTransientOverlays]);

  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const clearRecents = useCallback(() => {
    setRecents([]);
    saveRecents([]);
  }, []);

  const focusQuickEditButton = useCallback((slot: QuickSlot) => {
    window.requestAnimationFrame(() => {
      const label = slot === 'home' ? 'Modifier le domicile' : 'Modifier le travail';
      document
        .querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
        ?.focus();
    });
  }, []);

  const openQuickPicker = useCallback(
    (slot: QuickSlot) => {
      closeTransientOverlays();
      setQuickPicker(slot);
    },
    [closeTransientOverlays],
  );

  const closeQuickPicker = useCallback(() => {
    if (!quickPicker) return;
    const slot = quickPicker;
    setQuickPicker(null);
    focusQuickEditButton(slot);
  }, [quickPicker, focusQuickEditButton]);

  const handlePickQuickPlace = useCallback(
    (place: Place) => {
      if (!quickPicker) return;
      const slot = quickPicker;
      const { place: saved, persisted } = saveQuickPlace(slot, place);
      if (slot === 'home') setHomePlace(saved);
      else setWorkPlace(saved);
      // Si le lieu était déjà dans les récents ou les favoris, on met son adresse à jour.
      setRecents((previous) => {
        if (!previous.some((item) => item.id === slot)) return previous;
        const next = previous.map((item) => (item.id === slot ? saved : item));
        saveRecents(next);
        return next;
      });
      if (favorites.some((item) => item.id === slot)) {
        const nextFavorites = favorites.map((item) => (item.id === slot ? saved : item));
        setFavorites(nextFavorites);
        saveFavorites(nextFavorites);
      }
      setQuickPicker(null);
      focusQuickEditButton(slot);
      showToast(
        persisted
          ? `${saved.name} enregistré sur cet appareil : ${place.name}.`
          : `${saved.name} modifié pour cette session : enregistrement local impossible.`,
      );
    },
    [favorites, focusQuickEditButton, quickPicker, showToast],
  );

  const toggleFavorite = useCallback(
    (place: Place) => {
      const exists = favorites.some((item) => item.id === place.id);
      if (exists) {
        const next = favorites.filter((item) => item.id !== place.id);
        setFavorites(next);
        const persisted = saveFavorites(next);
        showToast(
          persisted
            ? `« ${place.name} » retiré des favoris.`
            : `« ${place.name} » retiré pour cette session : enregistrement local impossible.`,
        );
        return;
      }
      if (favorites.length >= MAX_FAVORITES) {
        showToast(`Limite de ${MAX_FAVORITES} favoris atteinte.`);
        return;
      }
      const next = [place, ...favorites];
      setFavorites(next);
      const persisted = saveFavorites(next);
      showToast(
        persisted
          ? `« ${place.name} » ajouté aux favoris sur cet appareil.`
          : `« ${place.name} » ajouté pour cette session : enregistrement local impossible.`,
      );
    },
    [favorites, showToast],
  );

  const toggleMood = useCallback(() => {
    if (moodOpen) {
      setMoodOpen(false);
      return;
    }
    closeTransientOverlays();
    setMoodOpen(true);
  }, [closeTransientOverlays, moodOpen]);

  const applyMood = useCallback((nextMood: MoodId) => {
    setMood(nextMood);
    saveMood(nextMood);
  }, []);

  /** Pour un compte connecté, une erreur 401 ferme la session locale. */
  const resetSessionOnUnauthorized = useCallback((error: unknown) => {
    if (error instanceof ReportsApiError && error.status === 401) {
      clearAuthToken();
      setAccount(null);
      setPoints(null);
      setPurchasedCharacters([]);
    }
  }, []);

  /**
   * Clic sur un personnage : gratuit ou acheté → équipé ; sinon acheté avec
   * les points du compte (connexion demandée si nécessaire).
   */
  const handleCharacterClick = useCallback(
    async (item: MoodConfig) => {
      if (characterBusy) return;
      const token = getAuthToken();
      const owned = item.price === 0 || purchasedCharacters.includes(item.id);
      if (!owned) {
        if (!token || !account) {
          setMoodOpen(false);
          setAuthOpen(true);
          showToast('Connectez-vous pour acheter des personnages avec vos points.');
          return;
        }
        if (points !== null && points < item.price) {
          const missing = item.price - points;
          showToast(`Il vous manque ${missing} ${missing > 1 ? 'points' : 'point'} pour « ${item.label} ».`);
          return;
        }
        setCharacterBusy(item.id);
        try {
          const state = await buyCharacter(token, item.id);
          setPoints(state.points);
          setPurchasedCharacters(state.purchased);
          applyMood(item.id);
          setMoodOpen(false);
          showToast(`« ${item.label} » débloqué et équipé !`);
        } catch (error) {
          resetSessionOnUnauthorized(error);
          showToast(
            error instanceof ReportsApiError && error.status !== 0
              ? error.message
              : `Impossible d’acheter « ${item.label} ». Réessayez.`,
          );
        } finally {
          setCharacterBusy(null);
        }
        return;
      }
      if (!token || !account) {
        applyMood(item.id);
        setMoodOpen(false);
        showToast(`Personnage « ${item.label} » équipé.`);
        return;
      }
      setCharacterBusy(item.id);
      try {
        const state = await equipCharacter(token, item.id);
        setPoints(state.points);
        setPurchasedCharacters(state.purchased);
        applyMood(item.id);
        setMoodOpen(false);
        showToast(`Personnage « ${item.label} » équipé.`);
      } catch (error) {
        resetSessionOnUnauthorized(error);
        showToast(
          error instanceof ReportsApiError && error.status !== 0
            ? error.message
            : `Impossible d’équiper « ${item.label} ». Réessayez.`,
        );
      } finally {
        setCharacterBusy(null);
      }
    },
    [
      account,
      applyMood,
      characterBusy,
      points,
      purchasedCharacters,
      resetSessionOnUnauthorized,
      showToast,
    ],
  );

  const openCharacters = useCallback(() => {
    closeTransientOverlays();
    setMoodOpen(true);
  }, [closeTransientOverlays]);

  const handleSelectRoute = useCallback((id: string) => {
    setSelectedRouteId(id);
  }, []);

  // --- Navigation pilotée par la position réelle (GPS) ---
  const startNavigation = useCallback(() => {
    if (!selectedRoute || !destination) return;
    resetNavigationVoice();
    const initial = createNavigationState(selectedRoute);
    const firstAnnouncement = initialStepAnnouncement(
      selectedRoute.id,
      selectedRoute.steps[initial.stepIndex],
      initial.stepIndex,
      initial.distanceToTurn,
    );
    // Identifiant de trajet dans l'URL : /<20 caractères>/ (préfixé par la base en production).
    putTripInUrl(generateTripId());
    // Le clic « Lancer la navigation » déclenche la lecture : « C'est parti. » puis la première manœuvre.
    const cues: VoiceCueKey[] = ['trip_start'];
    if (firstAnnouncement) cues.push(...firstAnnouncement.cues);
    announcedStepRef.current = firstAnnouncement?.stepKey ?? null;
    announcedThresholdRef.current = firstAnnouncement?.thresholdMeters ?? null;
    if (voiceEnabled) voiceGuide.playSequence(cues);
    navRef.current = initial;
    setNav(initial);
    const latest = latestFixRef.current;
    // Seules les positions plus récentes que la dernière position connue
    // pourront faire avancer le trajet.
    lastNavFixTimeRef.current = latest?.timestamp ?? null;
    setNavGpsStatus(latest ? 'tracking' : 'waiting');
    setNavGpsMessage(null);
    setNavGpsAccuracy(latest?.accuracy !== undefined ? Math.round(latest.accuracy) : undefined);
    setMode('navigating');
    closeTransientOverlays();
  }, [selectedRoute, destination, resetNavigationVoice, voiceEnabled, closeTransientOverlays]);

  // La navigation est alimentée par le watchPosition continu ci-dessus :
  // sans nouvelle position réelle, la progression ne change jamais.
  const retryNavigationGps = useCallback(() => {
    setNavGpsStatus('waiting');
    setNavGpsMessage(null);
    locateUser(false);
  }, [locateUser]);

  // Annonce vocale des manœuvres : WAV de distance + WAV de manœuvre, puis rappels à l'approche.
  useEffect(() => {
    if (mode !== 'navigating' || !nav || !selectedRoute) return;
    const step = selectedRoute.steps[nav.stepIndex];
    if (!step?.maneuverCue) return;
    const key = `${selectedRoute.id}:${nav.stepIndex}`;

    if (announcedStepRef.current !== key) {
      const announcement = initialStepAnnouncement(
        selectedRoute.id,
        step,
        nav.stepIndex,
        nav.distanceToTurn,
      );
      if (!announcement) return;
      announcedStepRef.current = announcement.stepKey;
      announcedThresholdRef.current = announcement.thresholdMeters;
      if (voiceEnabled) voiceGuide.playSequence(announcement.cues);
      return;
    }

    const reminder = reminderAnnouncement(
      step,
      announcedThresholdRef.current,
      nav.distanceToTurn,
    );
    if (!reminder) return;
    announcedThresholdRef.current = reminder.thresholdMeters;
    if (voiceEnabled) voiceGuide.playSequence(reminder.cues);
  }, [mode, nav, selectedRoute, voiceEnabled]);

  // Annonce vocale des signalements : dès qu'un signalement actif est à moins de
  // 500 m devant sur le trajet (et à moins de 120 m de la route), la voix le dit.
  // Chaque signalement n'est annoncé qu'une fois par trajet, y compris s'il arrive
  // en direct pendant la navigation. L'annonce s'ajoute après la consigne en cours.
  useEffect(() => {
    if (mode !== 'navigating' || !nav || !selectedRoute) return;
    if (announcedReportsRouteRef.current !== selectedRoute.id) {
      announcedReportsRouteRef.current = selectedRoute.id;
      announcedReportIdsRef.current = new Set<string>();
    }
    // Une consigne de manœuvre proche passe d'abord : on réessaie à la position suivante.
    if (nav.distanceToTurn <= 120) return;
    const alert = nextReportAlert(
      reports,
      selectedRoute,
      nav.traveled,
      announcedReportIdsRef.current,
    );
    if (!alert) return;
    announcedReportIdsRef.current.add(alert.id);
    if (voiceEnabled) voiceGuide.enqueue([alert.cue]);
  }, [mode, nav, selectedRoute, reports, voiceEnabled]);

  useEffect(() => {
    if (mode === 'arrived') {
      if (arrivalSpokenRef.current) return;
      arrivalSpokenRef.current = true;
      if (voiceEnabled) voiceGuide.playSequence(['trip_arrived']);
    } else {
      arrivalSpokenRef.current = false;
    }
  }, [mode, voiceEnabled]);

  // Liste des voix Waze du dépôt communautaire (chargée une fois).
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setWazePacksStatus('loading');
    fetchWazePacks(controller.signal)
      .then((list) => {
        if (cancelled) return;
        setWazePacks(list);
        setWazePacksStatus('ready');
      })
      .catch((error) => {
        if (cancelled || isAbortError(error)) return;
        setWazePacksStatus('error');
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  // Restaure la voix Waze mémorisée ; en cas d'échec, revient à la voix GoodNy.
  useEffect(() => {
    const saved = loadSavedVoicePack();
    if (!saved) return;
    let cancelled = false;
    const controller = new AbortController();
    setVoicePackBusy(saved.id);
    loadWazeVoicePack(saved, controller.signal)
      .then((pack) => {
        if (cancelled) {
          pack.dispose();
          return;
        }
        voiceGuide.setVoicePack(pack);
      })
      .catch((error) => {
        if (cancelled || isAbortError(error)) return;
        saveSavedVoicePack(null);
        setVoicePack(null);
        voiceGuide.setVoicePack(null);
        showToast('Voix Waze indisponible : voix GoodNy utilisée.');
      })
      .finally(() => {
        if (!cancelled) setVoicePackBusy(null);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [showToast]);

  const handleSelectVoicePack = useCallback(
    async (id: string) => {
      const requestId = voicePackRequestRef.current + 1;
      voicePackRequestRef.current = requestId;
      if (!id) {
        setVoicePack(null);
        saveSavedVoicePack(null);
        voiceGuide.setVoicePack(null);
        setVoicePackBusy(null);
        announcedStepRef.current = null;
        announcedThresholdRef.current = null;
        showToast('Voix GoodNy activée.');
        return;
      }
      const info = wazePacks.find((pack) => pack.id === id);
      if (!info) return;
      setVoicePackBusy(id);
      try {
        const pack = await loadWazeVoicePack(info);
        if (voicePackRequestRef.current !== requestId) {
          pack.dispose();
          return;
        }
        voiceGuide.setVoicePack(pack);
        const saved: SavedVoicePack = { id: info.id, name: info.name, language: info.language };
        setVoicePack(saved);
        saveSavedVoicePack(saved);
        // La prochaine manœuvre sera réannoncée avec la nouvelle voix.
        announcedStepRef.current = null;
        announcedThresholdRef.current = null;
        showToast(`Voix Waze : ${info.name}.`);
      } catch (error) {
        if (voicePackRequestRef.current !== requestId) return;
        showToast(error instanceof Error ? error.message : 'Voix Waze indisponible. Réessayez.');
      } finally {
        if (voicePackRequestRef.current === requestId) setVoicePackBusy(null);
      }
    },
    [wazePacks, showToast],
  );

  const toggleVoice = useCallback(() => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (!next) {
      voiceGuide.stop();
      return;
    }
    // Réactiver la voix réannonce la manœuvre en cours.
    announcedStepRef.current = null;
    announcedThresholdRef.current = null;
  }, [voiceEnabled]);

  const stopNavigation = useCallback(() => {
    resetNavigationVoice();
    setMode('planning');
    navRef.current = null;
    setNav(null);
    closeTransientOverlays();
  }, [closeTransientOverlays, resetNavigationVoice]);

  const finishArrival = useCallback(() => {
    resetNavigationVoice();
    routeOriginRef.current = null;
    setMode('explore');
    setDestination(null);
    setWaypoints([]);
    setRouteFilterSummary(null);
    setRoutes([]);
    setSelectedRouteId(null);
    setRouteStatus('idle');
    navRef.current = null;
    setNav(null);
    closeTransientOverlays();
  }, [closeTransientOverlays, resetNavigationVoice]);

  const shareRoute = useCallback(async () => {
    if (!selectedRoute || !destination) return;
    const stopsText =
      waypoints.length > 0 ? ` (via ${waypoints.map((stop) => stop.name).join(', ')})` : '';
    const summary = `GoodNy — Ma position → ${destination.name}${stopsText} : ${formatDuration(
      selectedRoute.duration,
    )} · ${formatDistance(selectedRoute.distance)} (${selectedRoute.via}).`;
    const shareText = `${summary} ${window.location.origin}`;

    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: 'Mon itinéraire GoodNy', text: shareText });
        return;
      }
    } catch (error) {
      if (isAbortError(error)) return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        showToast('Itinéraire copié dans le presse-papiers.');
        return;
      }
    } catch {
      // Le presse-papiers est indisponible : on affiche un message simple.
    }
    showToast('Le partage n’est pas disponible sur cet appareil.');
  }, [selectedRoute, destination, waypoints, showToast]);

  // --- Signalements communautaires (serveur, expiration après 24 h) ---
  const refreshReports = useCallback(
    async (announceError = false) => {
      const requestId = ++reportsRequestRef.current;
      try {
        const list = await fetchReports();
        if (requestId !== reportsRequestRef.current) return;
        setReports(list);
        setReportsError(false);
      } catch {
        if (requestId !== reportsRequestRef.current) return;
        setReportsError(true);
        if (announceError) {
          showToast('Signalements indisponibles : le serveur ne répond pas.');
        }
      }
    },
    [showToast],
  );

  // WebSocket des signalements : le serveur pousse la liste dès qu'elle change.
  // Un rafraîchissement HTTP lent reste un filet de sécurité si le socket tombe.
  useEffect(() => {
    void refreshReports(true);
    const handle = connectReports({
      onReports: (list) => {
        reportsRequestRef.current += 1;
        setReports(list);
        setReportsError(false);
        setReportsLive(true);
      },
      onStatus: (status) => {
        setReportsLive(status === 'live');
      },
    });
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void refreshReports(false);
    }, REPORTS_REFRESH_MS);
    return () => {
      handle.close();
      window.clearInterval(timer);
    };
  }, [refreshReports]);

  // --- Alertes Waze for Cities sur la carte (même flux que le trafic) ---
  // Flux absent (503) ou en erreur : liste vide, seuls les signalements de la
  // communauté restent affichés, sans message d'erreur.
  useEffect(() => {
    if (!wazeAlertBoundsKey) {
      setWazeAlerts([]);
      return;
    }
    const [south, west, north, east] = wazeAlertBoundsKey
      .split(',')
      .map(Number) as [number, number, number, number];
    const controller = new AbortController();
    let active = true;
    const load = async () => {
      const list = await fetchWazeAlerts({ south, west, north, east }, controller.signal);
      if (!active || controller.signal.aborted) return;
      setWazeAlerts(list ?? []);
    };
    void load();
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void load();
    }, WAZE_ALERTS_REFRESH_MS);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [wazeAlertBoundsKey]);

  // --- Personnes à proximité : WebSocket en direct ---
  const hasUserOrigin = userOrigin !== null;

  // Le socket envoie la position et l'humeur chaque seconde et reçoit aussitôt
  // les personnes autour. La désactivation ou la sortie retire la présence.
  useEffect(() => {
    const id = getPresenceId();
    if (!nearbyEnabled) {
      setNearbyUsers([]);
      setNearbyError(false);
      void removePresence(id).catch(() => undefined);
      return;
    }
    const handle = connectNearby({
      id,
      radius: NEARBY_RADIUS_METERS,
      getState: () => {
        const position = userOriginRef.current;
        return position
          ? {
              mood: moodRef.current,
              lat: position.lat,
              lng: position.lng,
              accuracy: position.accuracy,
            }
          : null;
      },
      onNearby: (users) => {
        setNearbyUsers(users);
        setNearbyError(false);
        setNearbyStatus('live');
      },
      onStatus: (status) => {
        setNearbyStatus(status);
        setNearbyError(status === 'offline');
      },
    });
    nearbyHandleRef.current = handle;
    // À la fermeture de la page, retire aussitôt la présence du serveur.
    const handlePageHide = () => {
      void removePresence(id).catch(() => undefined);
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      handle.close();
      if (nearbyHandleRef.current === handle) nearbyHandleRef.current = null;
      void removePresence(id).catch(() => undefined);
    };
  }, [nearbyEnabled]);

  // Envoi immédiat dès que la position arrive ou que l'humeur change.
  useEffect(() => {
    if (!nearbyEnabled || !hasUserOrigin) return;
    nearbyHandleRef.current?.sendNow();
  }, [nearbyEnabled, hasUserOrigin, mood]);

  const rememberReportAnswer = useCallback((id: string, snoozeMs: number) => {
    const now = Date.now();
    const next: Record<string, number> = {};
    for (const [key, until] of Object.entries(promptSnoozeRef.current)) {
      if (until > now) next[key] = until;
    }
    next[id] = now + snoozeMs;
    promptSnoozeRef.current = next;
    saveReportPromptSnoozes(next);
  }, []);

  const markReportConfirmed = useCallback((id: string) => {
    setConfirmedIds((previous) => {
      if (previous.has(id)) return previous;
      const next = new Set(previous);
      next.add(id);
      saveConfirmedIds(next);
      return next;
    });
  }, []);

  const openReportSheet = useCallback(() => {
    if (mode !== 'navigating' && !userOriginRef.current) {
      showToast('Activez la localisation pour signaler un événement près de vous.');
      void locateUser(true);
      return;
    }
    closeTransientOverlays();
    setReportSheetOpen(true);
  }, [closeTransientOverlays, locateUser, mode, showToast]);

  const closeReportSheet = useCallback(() => setReportSheetOpen(false), []);

  const handleAddReport = useCallback(
    async (type: ReportType) => {
      const config = REPORT_TYPE_MAP[type];
      const currentPosition = mode === 'navigating' && nav ? nav.position : userOrigin;
      if (!currentPosition) {
        setReportSheetOpen(false);
        showToast('Activez la localisation pour signaler un événement près de vous.');
        void locateUser(true);
        return;
      }
      let base = { lat: currentPosition.lat, lng: currentPosition.lng };
      let area = 'Près de vous';

      if (mode === 'navigating' && nav) {
        base = nav.position;
        // nav.stepIndex pointe la prochaine manœuvre : la route actuelle est l'étape précédente.
        const step = selectedRoute?.steps[Math.max(0, nav.stepIndex - 1)];
        const road = step?.road
          .replace(/^sur\s+/i, '')
          .replace(/^Suivez\s+/i, '')
          .replace(/^Direction\s+/i, '')
          .trim();
        area = road || 'Sur votre trajet';
      }

      const nearbyCount = reports.filter((report) => haversineMeters(base, report) < 120).length;
      const bearing = (nearbyCount * 137 + 40) % 360;
      const offset = offsetLatLng(base, 22 + (nearbyCount % 3) * 12, bearing);
      setReportSheetOpen(false);

      try {
        const newReport = await createReport({
          type,
          lat: offset.lat,
          lng: offset.lng,
          area,
        });
        setReports((previous) => [
          newReport,
          ...previous.filter((report) => report.id !== newReport.id),
        ]);
        setReportsError(false);
        rememberReportAnswer(newReport.id, REPORT_PROMPT_ANSWER_SNOOZE_MS);
        markReportConfirmed(newReport.id);
        const awarded = await awardCommunityPoints('report_created');
        showToast(
          awarded > 0
            ? `${config.markerLabel} signalé pour 24 h. +${awarded} points gagnés !`
            : account
              ? `${config.markerLabel} signalé pour 24 h. Merci de faire rouler la communauté !`
              : `${config.markerLabel} signalé pour 24 h. Créez un compte pour gagner des points.`,
        );
      } catch (error) {
        showToast(
          error instanceof ReportsApiError && error.status === 0
            ? 'Signalements indisponibles : serveur non configuré.'
            : 'Impossible d’envoyer le signalement. Réessayez.',
        );
      }
    },
    [
      mode,
      nav,
      selectedRoute,
      reports,
      showToast,
      userOrigin,
      locateUser,
      rememberReportAnswer,
      markReportConfirmed,
      awardCommunityPoints,
      account,
    ],
  );

  const handleConfirmReport = useCallback(
    async (id: string) => {
      if (confirmedIds.has(id)) return;
      try {
        const updated = await confirmReport(id);
        setReports((previous) =>
          previous.map((report) =>
            report.id === id
              ? {
                  ...report,
                  confirmations: updated.confirmations,
                  createdAt: updated.createdAt,
                  expiresAt: updated.expiresAt,
                }
              : report,
          ),
        );
        markReportConfirmed(id);
        const awarded = await awardCommunityPoints('report_confirmed');
        showToast(
          awarded > 0
            ? `Merci ! Votre confirmation aide les autres conducteurs. +${awarded} points gagnés !`
            : account
              ? 'Merci ! Votre confirmation aide les autres conducteurs.'
              : 'Merci ! Votre confirmation aide les autres conducteurs. Créez un compte pour gagner des points.',
        );
      } catch (error) {
        if (error instanceof ReportsApiError && error.status === 404) {
          setReports((previous) => previous.filter((report) => report.id !== id));
          showToast('Ce signalement a expiré ou a été retiré.');
        } else if (error instanceof ReportsApiError && error.status === 0) {
          showToast('Signalements indisponibles : serveur non configuré.');
        } else {
          showToast('Impossible de confirmer ce signalement. Réessayez.');
        }
      }
    },
    [confirmedIds, markReportConfirmed, showToast, awardCommunityPoints, account],
  );

  const handlePromptStillThere = useCallback(async () => {
    const id = promptReportId;
    if (!id || promptBusy) return;
    setPromptBusy('still');
    try {
      const updated = await confirmReport(id);
      setReports((previous) =>
        previous.map((report) =>
          report.id === id
            ? {
                ...report,
                confirmations: updated.confirmations,
                createdAt: updated.createdAt,
                expiresAt: updated.expiresAt,
              }
            : report,
        ),
      );
      markReportConfirmed(id);
      rememberReportAnswer(id, REPORT_PROMPT_ANSWER_SNOOZE_MS);
      setPromptReportId(null);
      const awarded = await awardCommunityPoints('report_confirmed');
      showToast(
        awarded > 0
          ? `Merci ! Signalement confirmé comme toujours là. +${awarded} points gagnés !`
          : account
            ? 'Merci ! Signalement confirmé comme toujours là.'
            : 'Merci ! Signalement confirmé comme toujours là. Créez un compte pour gagner des points.',
      );
    } catch (error) {
      if (error instanceof ReportsApiError && error.status === 404) {
        setReports((previous) => previous.filter((report) => report.id !== id));
        rememberReportAnswer(id, REPORT_PROMPT_ANSWER_SNOOZE_MS);
        setPromptReportId(null);
        showToast('Ce signalement a expiré ou a été retiré.');
      } else if (error instanceof ReportsApiError && error.status === 0) {
        showToast('Signalements indisponibles : serveur non configuré.');
      } else {
        showToast('Impossible de confirmer ce signalement. Réessayez.');
      }
    } finally {
      setPromptBusy(null);
    }
  }, [promptReportId, promptBusy, markReportConfirmed, rememberReportAnswer, showToast, awardCommunityPoints, account]);

  const handlePromptGone = useCallback(async () => {
    const id = promptReportId;
    if (!id || promptBusy) return;
    setPromptBusy('gone');
    try {
      await deleteReport(id);
      setReports((previous) => previous.filter((report) => report.id !== id));
      if (selectedReportId === id) setSelectedReportId(null);
      rememberReportAnswer(id, REPORT_PROMPT_ANSWER_SNOOZE_MS);
      setPromptReportId(null);
      showToast('Signalement retiré. Merci !');
    } catch (error) {
      if (error instanceof ReportsApiError && error.status === 0) {
        showToast('Signalements indisponibles : serveur non configuré.');
      } else {
        showToast('Impossible de retirer ce signalement. Réessayez.');
      }
    } finally {
      setPromptBusy(null);
    }
  }, [promptReportId, promptBusy, selectedReportId, rememberReportAnswer, showToast]);

  const handlePromptLater = useCallback(() => {
    if (!promptReportId) return;
    rememberReportAnswer(promptReportId, REPORT_PROMPT_LATER_SNOOZE_MS);
    setPromptReportId(null);
  }, [promptReportId, rememberReportAnswer]);

  // Demande « Toujours là ? » dès qu'une position réelle passe à proximité d'un
  // signalement actif. On ne redemande pas si la personne a déjà répondu.
  useEffect(() => {
    const now = Date.now();
    const activeReports = reports.filter(
      (report) => !report.expiresAt || Date.parse(report.expiresAt) > now,
    );
    if (!promptPosition) {
      setPromptReportId(null);
      return;
    }
    if (promptReportId) {
      const open = activeReports.find((report) => report.id === promptReportId);
      if (!open) {
        setPromptReportId(null);
        return;
      }
      if (haversineMeters(promptPosition, open) > REPORT_PROMPT_RELEASE_RADIUS_METERS) {
        setPromptReportId(null);
      }
      return;
    }
    const snoozes = promptSnoozeRef.current;
    let candidate: { id: string; distance: number } | null = null;
    for (const report of activeReports) {
      // Déjà confirmé sur cet appareil (et déjà crédité) : on ne redemande pas.
      if (confirmedIds.has(report.id)) continue;
      if ((snoozes[report.id] ?? 0) > now) continue;
      const distance = haversineMeters(promptPosition, report);
      if (
        distance <= REPORT_PROMPT_RADIUS_METERS &&
        (!candidate || distance < candidate.distance)
      ) {
        candidate = { id: report.id, distance };
      }
    }
    if (candidate) setPromptReportId(candidate.id);
  }, [promptPosition, reports, promptReportId, confirmedIds]);

  // --- Carte ---
  const handleSelectReport = useCallback((id: string | null) => {
    setSelectedReportId(id);
    if (id) {
      setSearchOpen(false);
      setQuickPicker(null);
      setMoodOpen(false);
      setReportSheetOpen(false);
    }
  }, []);

  const handleMapClick = useCallback(() => {
    setSelectedReportId(null);
    setSearchOpen(false);
    setQuickPicker(null);
  }, []);

  // --- Routes du site : titre d'onglet et action de deep link ---
  useEffect(() => {
    document.title = siteRoute.title;
  }, [siteRoute.title]);

  useEffect(() => {
    if (routeActionDoneRef.current) return;
    const action = siteRoute.action;
    if (action === 'home' || action === 'traffic' || action === 'gps') {
      routeActionDoneRef.current = true;
      return;
    }
    if (action === 'search') {
      routeActionDoneRef.current = true;
      openSearch();
      return;
    }
    if (action === 'characters') {
      routeActionDoneRef.current = true;
      openCharacters();
      return;
    }
    if (action === 'auth') {
      routeActionDoneRef.current = true;
      if (!getAuthToken()) setAuthOpen(true);
      return;
    }
    if (action === 'reports') {
      routeActionDoneRef.current = true;
      pendingRouteReportRef.current = true;
      if (userOriginRef.current || !isGeolocationSupported()) {
        pendingRouteReportRef.current = false;
        openReportSheet();
      }
      return;
    }
    // Réglages, voix, favoris et proximité : la section existe dans le panneau
    // d'exploration, on l'amène au centre après le premier rendu.
    const selector =
      action === 'favorites'
        ? '.explore-section[aria-labelledby="favorites-title"]'
        : action === 'nearby'
          ? '.nearby-people'
          : '.voice-pack';
    const timer = window.setTimeout(() => {
      routeActionDoneRef.current = true;
      document.querySelector(selector)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [siteRoute, openSearch, openCharacters, openReportSheet]);

  // Un deep link /signaler attend la première position avant d'ouvrir la fiche.
  useEffect(() => {
    if (!pendingRouteReportRef.current) return;
    if (userOrigin) {
      pendingRouteReportRef.current = false;
      openReportSheet();
      return;
    }
    if (geoStatus === 'denied' || geoStatus === 'timeout' || geoStatus === 'unsupported') {
      pendingRouteReportRef.current = false;
      openReportSheet();
    }
  }, [userOrigin, geoStatus, openReportSheet]);

  // --- Raccourcis clavier ---
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (event.key === 'Escape') {
        if (reportSheetOpen) {
          setReportSheetOpen(false);
          return;
        }
        if (searchOpen) {
          setSearchOpen(false);
          return;
        }
        if (quickPicker) {
          closeQuickPicker();
          return;
        }
        if (moodOpen) {
          setMoodOpen(false);
          return;
        }
        if (selectedReportId) {
          setSelectedReportId(null);
        }
        return;
      }

      if (
        event.key === '/' &&
        !typing &&
        mode === 'explore' &&
        !searchOpen &&
        !quickPicker &&
        !reportSheetOpen &&
        !moodOpen
      ) {
        event.preventDefault();
        // openSearch ferme aussi la fiche de détail ouverte, pour garder un seul overlay.
        openSearch();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    reportSheetOpen,
    searchOpen,
    quickPicker,
    closeQuickPicker,
    moodOpen,
    selectedReportId,
    mode,
    openSearch,
  ]);

  const appClassName = [
    'app',
    `mode-${mode}`,
    hasReportDetail ? 'has-report-detail' : '',
    moodOpen ? 'is-mood-open' : '',
    searchOpen || quickPicker || stopPicker ? 'is-searching' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={appClassName}>
      <aside
        className={`panel${panelHidden ? ' is-hidden' : ''}`}
        aria-label="GoodNy"
        aria-hidden={panelHidden || undefined}
        inert={panelHidden ? true : undefined}
      >
        <div className="panel__top">
          <div className="brand-row">
            <Logo size={34} />
            <div className="brand-row__right">
              {account ? (
                <div
                  className="points-chip"
                  role="status"
                  title={`${account.email} · points gagnés en aidant la communauté`}
                  aria-label={
                    points === null
                      ? `Connecté avec ${account.email}, points communauté indisponibles`
                      : `Connecté avec ${account.email}, ${points} points communauté`
                  }
                >
                  <Star size={14} aria-hidden="true" />
                  <span>{points === null ? '—' : points}</span>
                  <small>pts</small>
                </div>
              ) : (
                <button
                  type="button"
                  className="account-btn"
                  onClick={() => setAuthOpen(true)}
                  aria-label="Se connecter ou créer un compte pour gagner des points"
                  title="Se connecter pour gagner des points"
                >
                  <User size={15} aria-hidden="true" />
                  <span>Se connecter</span>
                </button>
              )}
              <button
                type="button"
                className="icon-btn icon-btn--soft theme-toggle"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode nuit'}
                title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode nuit'}
              >
                {theme === 'dark' ? (
                  <Sun size={18} aria-hidden="true" />
                ) : (
                  <Moon size={18} aria-hidden="true" />
                )}
              </button>
              <button
                ref={moodBtnRef}
                type="button"
                className="mood-btn"
                onClick={toggleMood}
                aria-label={`Changer de personnage (actuellement ${MOOD_MAP[mood].label})`}
                aria-haspopup="dialog"
                aria-expanded={moodOpen}
                title="Changer de personnage"
              >
                <MoodAvatar mood={mood} size={36} />
              </button>
            </div>
          </div>

          {mode === 'explore' && (
            <button
              type="button"
              className="search-trigger"
              onClick={openSearch}
              aria-label="Rechercher une destination"
            >
              <span className="search-trigger__icon" aria-hidden="true">
                <Search size={19} />
              </span>
              <span className="search-trigger__label">Où allez-vous ?</span>
              <kbd className="search-trigger__kbd" aria-hidden="true">
                /
              </kbd>
            </button>
          )}
        </div>

        {!panelHidden && (
          <div className={`panel__body panel__body--${mode}`} key={mode}>
            {mode === 'planning' && destination ? (
              <RoutePanel
                originName="votre position"
                destination={destination}
                loading={routeStatus === 'loading'}
                trafficNotice={routeTrafficNotice}
                routes={routes}
                selectedRouteId={selectedRouteId}
                selectedRoute={selectedRoute}
                reports={reports}
                forecastAlerts={forecastAlerts}
                waypoints={waypoints}
                filterSummary={routeFilterSummary}
                travelMode={travelMode}
                routeFilters={routeFilters}
                onTravelModeChange={handleTravelModeChange}
                onRouteFiltersChange={handleRouteFiltersChange}
                onAddStop={openStopPicker}
                onRemoveStop={handleRemoveStop}
                onSelectRoute={handleSelectRoute}
                onStartNavigation={startNavigation}
                onBack={backToExplore}
                onEditDestination={openSearch}
                onShare={shareRoute}
              />
            ) : (
              <ExplorePanel
                reportsCount={reports.length}
                reportsError={reportsError}
                reportsLive={reportsLive}
                points={points}
                nearbyEnabled={nearbyEnabled}
                nearbyUsers={nearbyUsers}
                nearbyError={nearbyError}
                nearbyStatus={nearbyStatus}
                onToggleNearby={toggleNearby}
                userLocation={userOrigin}
                geoStatus={geoStatus}
                geoNotice={geoNotice}
                homePlace={homePlace}
                workPlace={workPlace}
                favorites={favorites}
                onLocate={locateUser}
                onOpenSearch={openSearch}
                onEditQuickPlace={openQuickPicker}
                onToggleFavorite={toggleFavorite}
                onSelectDestination={chooseDestination}
                accountEmail={account?.email ?? null}
                accountCanFetch={account?.canFetch === true}
                wazeFetchBusy={wazeFetching}
                onFetchWaze={() => void handleFetchWaze()}
                onOpenAuth={() => setAuthOpen(true)}
                onSignOut={() => void handleSignOut()}
                onOpenCharacters={openCharacters}
                voicePack={voicePack}
                wazePacks={wazePacks}
                wazePacksStatus={wazePacksStatus}
                voicePackBusy={voicePackBusy}
                onSelectVoicePack={(id) => void handleSelectVoicePack(id)}
              />
            )}
          </div>
        )}

        {moodOpen && !panelHidden && (
          <>
            <button
              type="button"
              className="mood-scrim"
              aria-label="Fermer le choix de personnage"
              tabIndex={-1}
              onClick={() => setMoodOpen(false)}
            />
            <div
              ref={moodPopoverRef}
              className="mood-popover"
              role="dialog"
              aria-label="Choisir votre personnage"
            >
              <div className="mood-popover__head">
                <div className="mood-popover__top">
                  <span className="eyebrow">Vos personnages</span>
                  {account && (
                    <span className="mood-popover__points" title="Vos points communauté">
                      <Star size={12} aria-hidden="true" />
                      {points === null ? '—' : points} pts
                    </span>
                  )}
                </div>
                <h2>Choisissez votre personnage</h2>
                <p>
                  {account
                    ? 'Équipez un personnage gratuit ou achetez-en un avec vos points.'
                    : 'Les personnages avec un prix s’achètent avec les points du compte.'}
                </p>
              </div>
              <div className="mood-grid">
                {MOODS.map((item) => {
                  const owned = item.price === 0 || purchasedCharacters.includes(item.id);
                  const active = item.id === mood;
                  const busy = characterBusy === item.id;
                  const affordable = points === null || points >= item.price;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`mood-option${active ? ' is-active' : ''}${
                        owned ? '' : ' is-locked'
                      }`}
                      onClick={() => void handleCharacterClick(item)}
                      aria-pressed={active}
                      aria-label={
                        owned
                          ? `Équiper ${item.label}`
                          : `Acheter ${item.label} pour ${item.price} points`
                      }
                      disabled={characterBusy !== null}
                    >
                      <MoodAvatar mood={item.id} size={42} />
                      <strong>{item.label}</strong>
                      <small>{item.tagline}</small>
                      {owned ? (
                        <span className={`mood-option__state${active ? ' is-on' : ''}`}>
                          {active ? 'Équipé' : item.price === 0 ? 'Gratuit' : 'Possédé'}
                        </span>
                      ) : (
                        <span className={`mood-option__price${affordable ? '' : ' is-short'}`}>
                          <Star size={11} aria-hidden="true" />
                          {busy ? 'Achat…' : `${item.price} pts`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {(searchOpen || quickPicker || stopPicker) && !panelHidden && (
          <SearchOverlay
            recents={recents}
            userLocation={userOrigin}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            pickerFor={quickPicker}
            pickerLabel={stopPicker ? 'l’étape' : null}
            onSelect={quickPicker ? handlePickQuickPlace : stopPicker ? handlePickStop : chooseDestination}
            onClose={quickPicker ? closeQuickPicker : stopPicker ? closeStopPicker : closeSearch}
            onClearRecents={clearRecents}
          />
        )}
      </aside>

      <main id="contenu" tabIndex={-1} className="map-stage" aria-label="Carte et navigation GoodNy">
        <MapView
          mode={mode}
          mood={mood}
          userLocation={userOrigin}
          nav={nav}
          routes={routes}
          selectedRouteId={selectedRouteId}
          destination={destination}
          waypoints={waypoints}
          reports={reports}
          wazeAlerts={mapWazeAlerts}
          nearbyUsers={nearbyEnabled ? nearbyUsers : []}
          selectedReportId={selectedReportId}
          onSelectRoute={handleSelectRoute}
          onSelectReport={handleSelectReport}
          onMapClick={handleMapClick}
          onLocate={refreshLocation}
        />

        {(mode === 'explore' || mode === 'planning') && (
          <div className="map-live" role="status">
            <span className="live-dot" aria-hidden="true" />
            <span>{reportsLive ? 'Signalements en direct' : 'Signalements'}</span>
            <span className="map-live__sep" aria-hidden="true">
              ·
            </span>
            <span>
              {reportsError
                ? 'Serveur injoignable'
                : `${reports.length} ${reports.length > 1 ? 'alertes' : 'alerte'}`}
            </span>
            {forecastAlerts.length > 0 && (
              <>
                <span className="map-live__sep" aria-hidden="true">
                  ·
                </span>
                <span>
                  {forecastAlerts.length}{' '}
                  {forecastAlerts.length > 1 ? 'prévisions' : 'prévision'} horaire
                  {forecastAlerts.length > 1 ? 's' : ''}
                </span>
              </>
            )}
          </div>
        )}

        {(mode === 'explore' || mode === 'planning') && userOrigin && gpsQuality && (
          <div className={`map-gps is-${gpsQuality.level}`} role="status" aria-live="polite">
            <span className="map-gps__dot" aria-hidden="true" />
            <span className="map-gps__label">
              GPS {gpsQuality.label.toLowerCase()} · {gpsQuality.detail}
            </span>
            {gpsQuality.level === 'poor' && (
              <span className="map-gps__msg">
                Position imprécise : sortez ou rapprochez-vous d’une fenêtre.
              </span>
            )}
          </div>
        )}

        {hasReportDetail && selectedReport && (
          <ReportDetail
            key={selectedReport.id}
            report={selectedReport}
            confirmed={confirmedIds.has(selectedReport.id)}
            onConfirm={() => handleConfirmReport(selectedReport.id)}
            onClose={() => setSelectedReportId(null)}
          />
        )}

        {mode !== 'arrived' && (
          <button
            type="button"
            className={`report-fab${reportSheetOpen ? ' is-open' : ''}`}
            onClick={openReportSheet}
            aria-label="Signaler un événement sur la route"
            aria-haspopup="dialog"
            aria-expanded={reportSheetOpen}
          >
            <span className="report-fab__icon" aria-hidden="true">
              <Megaphone size={20} />
            </span>
            <span className="report-fab__label">Signaler</span>
          </button>
        )}

        {mode === 'navigating' && nav && selectedRoute && destination && (
          <NavigationHUD
            nav={nav}
            route={selectedRoute}
            destination={destination}
            voiceEnabled={voiceEnabled}
            gpsStatus={navGpsStatus}
            gpsMessage={navGpsMessage}
            gpsAccuracy={navGpsAccuracy}
            onRetryGps={retryNavigationGps}
            onToggleVoice={toggleVoice}
            onStop={stopNavigation}
          />
        )}

        {mode === 'arrived' && selectedRoute && destination && (
          <ArrivalOverlay
            route={selectedRoute}
            destination={destination}
            onFinish={finishArrival}
          />
        )}
      </main>

      {promptReport && !reportSheetOpen && !searchOpen && !quickPicker && !moodOpen && !authOpen && (
        <ReportPrompt
          report={promptReport}
          distanceMeters={promptDistance}
          busy={promptBusy}
          onStillThere={handlePromptStillThere}
          onGone={handlePromptGone}
          onLater={handlePromptLater}
        />
      )}

      {reportSheetOpen && (
        <ReportSheet onClose={closeReportSheet} onPick={handleAddReport} />
      )}

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}

      {toast && (
        <div key={toast.id} className="toast" role="status" aria-live="polite">
          <span className="toast__icon" aria-hidden="true">
            <Check size={14} strokeWidth={3} />
          </span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
