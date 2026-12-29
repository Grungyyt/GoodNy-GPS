import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import type {
  CommunityReport,
  LatLng,
  LngLat,
  Mode,
  MoodId,
  NavigationState,
  NearbyUser,
  Place,
  RouteOption,
  TrafficLevel,
  WazeMapAlert,
} from '../types';
import { MOOD_MAP } from '../brand/moods';
import { REPORT_TYPE_MAP, reportMarkerSvg } from '../data/reports';
import { formatDistance } from '../lib/geo';
import { getGpsQuality, GPS_QUALITY_COLORS } from '../lib/gpsQuality';
import type { UserLocation } from '../lib/geolocation';

const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const TILE_SIZE = 256;
/** Limite du monde Web Mercator : la carte reste dans une seule copie du monde. */
const WORLD_BOUNDS = L.latLngBounds([[-85, -180], [85, 180]]);

/**
 * Zoom minimal pour que le monde (256 px × 2^zoom) couvre toute la carte.
 * Évite les bandes vides et les continents dupliqués aux faibles zooms.
 */
function minZoomForSize(width: number, height: number): number {
  const largestSide = Math.max(width, height, TILE_SIZE);
  return Math.max(2, Math.ceil(Math.log2(largestSide / TILE_SIZE)));
}
const TILE_SOURCES_TITLE =
  'Sources : Esri, HERE, Garmin, USGS, Intermap, INCREMENT P, NRCan, Esri Japan, METI, Esri China (Hong Kong), Esri Korea, Esri (Thailand), NGCC, © OpenStreetMap contributors, and the GIS User Community';

const TRAFFIC_COLORS: Record<Exclude<TrafficLevel, 'fluid'>, string> = {
  moderate: '#FFC83D',
  slow: '#FF8A34',
  heavy: '#FF4D67',
};

interface MapViewProps {
  mode: Mode;
  mood: MoodId;
  /** Position réelle de l'utilisateur ; null tant qu'elle n'est pas disponible. */
  userLocation: UserLocation | null;
  nav: NavigationState | null;
  routes: RouteOption[];
  selectedRouteId: string | null;
  destination: Place | null;
  waypoints?: Place[];
  reports: CommunityReport[];
  /** Alertes Waze for Cities (lecture seule, flux absent : liste vide). */
  wazeAlerts: WazeMapAlert[];
  /** Personnes visibles à proximité (vide si l'option est désactivée). */
  nearbyUsers: NearbyUser[];
  selectedReportId: string | null;
  onSelectRoute: (id: string) => void;
  onSelectReport: (id: string | null) => void;
  onMapClick: () => void;
  /** En exploration : redemande la position réelle avant de recentrer. */
  onLocate?: () => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function reportPinHtml(report: CommunityReport, active: boolean): string {
  const config = REPORT_TYPE_MAP[report.type];
  return (
    `<div class="report-pin${active ? ' is-active' : ''}" style="--pin:${config.color}" aria-hidden="true">` +
    `<span class="report-pin__icon">${reportMarkerSvg(config)}</span>` +
    `<span class="report-pin__count">${report.confirmations}</span>` +
    `</div>`
  );
}

function wazePinHtml(alert: WazeMapAlert): string {
  const config = REPORT_TYPE_MAP[alert.type];
  const forecast = alert.source === 'forecast';
  return (
    `<div class="waze-pin${forecast ? ' waze-pin--forecast' : ''}" style="--pin:${config.color}" aria-hidden="true">` +
    `<span class="waze-pin__icon">${reportMarkerSvg(config)}</span>` +
    (forecast ? `<span class="waze-pin__tag">Prévu</span>` : '') +
    `</div>`
  );
}

function userPuckHtml(mood: MoodId): string {
  return (
    `<div class="user-puck" aria-hidden="true">` +
    `<span class="user-puck__halo"></span>` +
    `<span class="user-puck__body">${MOOD_MAP[mood].svg}</span>` +
    `</div>`
  );
}

function nearbyUserPinHtml(mood: MoodId): string {
  return (
    `<div class="nearby-user-pin" aria-hidden="true">` +
    `<span class="nearby-user-pin__body">${MOOD_MAP[mood].svg}</span>` +
    `</div>`
  );
}

function navPuckHtml(): string {
  return (
    `<div class="nav-puck" aria-hidden="true">` +
    `<span class="nav-puck__glow"></span>` +
    `<span class="nav-puck__arrow">` +
    `<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true"><path d="M12 2.4 20.4 21l-8.4-4.8L3.6 21 12 2.4Z" fill="#FFFFFF"/></svg>` +
    `</span>` +
    `</div>`
  );
}

function destMarkerHtml(name: string): string {
  return (
    `<div class="dest-marker" aria-hidden="true">` +
    `<span class="dest-marker__label">${escapeHtml(name)}</span>` +
    `<svg class="dest-marker__pin" width="38" height="48" viewBox="0 0 38 48">` +
    `<path d="M19 2C9.6 2 2 9.4 2 18.6 2 29.3 13.7 40 19 46c5.3-6 17-16.7 17-27.4C36 9.4 28.4 2 19 2Z" fill="#FF8A34" stroke="#FFFFFF" stroke-width="3"/>` +
    `<path d="M19 12v13" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M19 12.5h7.2l-2.3 3.1 2.3 3.1H19" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>` +
    `</div>`
  );
}

function toLatLngTuples(coords: LngLat[]): [number, number][] {
  return coords.map(([lng, lat]) => [lat, lng] as [number, number]);
}

/** Téléphone en paysage : la fiche passe à droite et la carte garde la gauche. */
function isCompactLandscape(): boolean {
  return window.innerWidth < 960 && window.innerHeight <= 560 && window.innerWidth > window.innerHeight;
}

/** Largeur de la fiche latérale en paysage compact (doit suivre responsive.css). */
function compactLandscapeSheetWidth(): number {
  return Math.min(Math.round(window.innerWidth * 0.46), 370);
}

function fitRouteOnMap(map: L.Map, route: RouteOption, narrow: boolean, reduce: boolean): void {
  if (route.coords.length < 2) return;
  const bounds = L.latLngBounds(toLatLngTuples(route.coords));
  if (!bounds.isValid()) return;

  if (isCompactLandscape()) {
    map.fitBounds(bounds, {
      paddingTopLeft: [20, 100],
      paddingBottomRight: [compactLandscapeSheetWidth() + 24, 84],
      maxZoom: 15,
      animate: !reduce,
    });
    return;
  }

  map.fitBounds(bounds, {
    paddingTopLeft: narrow ? [24, 86] : [64, 64],
    paddingBottomRight: narrow
      ? [80, Math.round(window.innerHeight * 0.62)]
      : [64, 86],
    // Sur mobile, on réserve la colonne des contrôles à droite et on garde
    // l'épingle de destination et l'avatar bien dans le cadre.
    maxZoom: narrow ? 15 : 15.4,
    animate: !reduce,
  });
}

/**
 * Centre la carte sur la position utilisateur, en tenant compte de la fiche
 * latérale en paysage compact.
 */
function userViewTarget(map: L.Map, location: LatLng, zoom: number): [number, number] {
  if (!isCompactLandscape()) return [location.lat, location.lng];
  const offsetX = (compactLandscapeSheetWidth() + 8) / 2;
  const center = map.project([location.lat, location.lng], zoom);
  center.x += offsetX;
  const shifted = map.unproject(center, zoom);
  return [shifted.lat, shifted.lng];
}

/**
 * Garde l'étiquette de destination visible : elle glisse vers la gauche ou la
 * droite quand l'épingle approche d'un bord ou des contrôles de la carte.
 */
function clampDestLabel(map: L.Map, marker: L.Marker | null): void {
  if (!marker) return;
  const element = marker.getElement();
  const label = element?.querySelector<HTMLElement>('.dest-marker__label');
  if (!element || !label) return;
  const point = map.latLngToContainerPoint(marker.getLatLng());
  const size = map.getSize();
  const narrow = window.innerWidth < 960;
  const half = label.offsetWidth / 2;
  const maxRight = isCompactLandscape()
    ? size.x - compactLandscapeSheetWidth() - 22
    : size.x - (narrow ? 60 : 82);
  const minLeft = 10;
  let shift = 0;
  if (point.x + half > maxRight) shift = maxRight - (point.x + half);
  else if (point.x - half < minLeft) shift = minLeft - (point.x - half);
  label.style.transform = shift ? `translateX(${Math.round(shift)}px)` : '';
}

/**
 * Carte Leaflet : fond Esri World Street Map (OpenStreetMap contributors),
 * signalements, itinéraire et trafic, marqueurs utilisateur / destination, contrôles.
 */
export function MapView({
  mode,
  mood,
  userLocation,
  nav,
  routes,
  selectedRouteId,
  destination,
  waypoints = [],
  reports,
  wazeAlerts,
  nearbyUsers,
  selectedReportId,
  onSelectRoute,
  onSelectReport,
  onMapClick,
  onLocate,
}: MapViewProps) {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const wazeLayerRef = useRef<L.LayerGroup | null>(null);
  const reportLayerRef = useRef<L.LayerGroup | null>(null);
  const nearbyLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const stopLayerRef = useRef<L.LayerGroup | null>(null);
  const accuracyRef = useRef<L.Circle | null>(null);
  const accuracyLevelRef = useRef<string | null>(null);
  const arrowAngleRef = useRef<number | null>(null);
  const panCooldownUntilRef = useRef(0);
  const explorePanUntilRef = useRef(0);
  const smoothFromRef = useRef(0);
  const zoomingRef = useRef(false);
  const [ready, setReady] = useState(false);
  const userKey = userLocation
    ? `${userLocation.lat.toFixed(6)},${userLocation.lng.toFixed(6)}`
    : '';
  const lastUserKeyRef = useRef('');
  const hasUserPosition = Boolean(
    userLocation || ((mode === 'navigating' || mode === 'arrived') && nav?.position),
  );

  const callbacksRef = useRef({ onSelectReport, onSelectRoute, onMapClick });
  callbacksRef.current = { onSelectReport, onSelectRoute, onMapClick };

  // Initialisation de la carte (une seule fois).
  useEffect(() => {
    const container = mapElRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: [48.8605, 2.307],
      zoom: 13.4,
      zoomControl: false,
      attributionControl: false,
      // Dézoom jusqu'à la vue monde (niveau 2), ou plus haut si l'écran est plus grand
      // que le monde à ce niveau : la carte reste toujours entièrement couverte.
      minZoom: minZoomForSize(container.clientWidth, container.clientHeight),
      maxZoom: 18,
      maxBounds: WORLD_BOUNDS,
      maxBoundsViscosity: 1,
      zoomSnap: 0.25,
      zoomDelta: 0.75,
      wheelPxPerZoomLevel: 100,
      preferCanvas: true,
    });

    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      className: 'gn-tiles',
    }).addTo(map);

    nearbyLayerRef.current = L.layerGroup().addTo(map);
    wazeLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    reportLayerRef.current = L.layerGroup().addTo(map);
    stopLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', () => {
      callbacksRef.current.onMapClick();
    });
    map.on('zoomstart', () => {
      zoomingRef.current = true;
    });
    map.on('zoomend', () => {
      zoomingRef.current = false;
    });
    map.on('movestart', () => {
      // Pendant un déplacement de la carte, le marqueur reste solidaire du
      // fond : on coupe sa transition CSS le temps du mouvement.
      smoothFromRef.current = performance.now() + 1000;
      const element = userMarkerRef.current?.getElement();
      if (element) element.style.transition = '';
    });
    map.on('moveend zoomend resize', () => {
      clampDestLabel(map, destMarkerRef.current);
    });

    const observer = new ResizeObserver(() => {
      const instance = mapRef.current;
      if (!instance) return;
      const size = instance.getSize();
      instance.setMinZoom(minZoomForSize(size.x, size.y));
      instance.invalidateSize({ animate: false, pan: false });
    });
    observer.observe(container);

    mapRef.current = map;
    setReady(true);

    return () => {
      observer.disconnect();
      map.off();
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      wazeLayerRef.current = null;
      reportLayerRef.current = null;
      nearbyLayerRef.current = null;
      userMarkerRef.current = null;
      destMarkerRef.current = null;
      accuracyRef.current = null;
      arrowAngleRef.current = null;
      zoomingRef.current = false;
      smoothFromRef.current = 0;
      explorePanUntilRef.current = 0;
      lastUserKeyRef.current = '';
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Marqueur utilisateur : avatar d'humeur, ou flèche de navigation.
  // Recréé uniquement au changement de mode ou d'humeur : les positions GPS
  // suivantes déplacent le même marqueur avec une transition douce.
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    const position =
      mode === 'navigating' || mode === 'arrived'
        ? nav?.position ?? userLocation
        : userLocation;
    if (!position) return;

    if (mode === 'navigating') {
      arrowAngleRef.current = null;
      const marker = L.marker([position.lat, position.lng], {
        icon: L.divIcon({
          className: 'gn-marker nav-marker',
          html: navPuckHtml(),
          iconSize: [52, 52],
          iconAnchor: [26, 26],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 1200,
      });
      marker.addTo(map);
      userMarkerRef.current = marker;
    } else {
      const marker = L.marker([position.lat, position.lng], {
        icon: L.divIcon({
          className: 'gn-marker user-marker',
          html: userPuckHtml(mood),
          iconSize: [48, 48],
          iconAnchor: [24, 24],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 1000,
      });
      marker.addTo(map);
      userMarkerRef.current = marker;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, mode, mood, hasUserPosition]);

  // Mise à jour fluide de la position et du cap à chaque nouvelle position.
  useEffect(() => {
    if (!ready) return;
    const marker = userMarkerRef.current;
    if (!marker) return;
    const position =
      mode === 'navigating' || mode === 'arrived'
        ? nav?.position ?? userLocation
        : userLocation;
    if (!position) return;
    marker.setLatLng([position.lat, position.lng]);

    const element = marker.getElement();
    if (element) {
      const smooth =
        !prefersReducedMotion() &&
        !zoomingRef.current &&
        performance.now() >= smoothFromRef.current;
      if (mode === 'arrived') {
        element.style.transition = '';
      } else if (smooth) {
        element.style.transition =
          mode === 'navigating'
            ? 'transform 0.34s cubic-bezier(0.22, 0.61, 0.36, 1)'
            : 'transform 0.3s ease-out';
      } else {
        element.style.transition = '';
      }
    }

    if (mode === 'navigating' && nav) {
      const arrow = element?.querySelector<HTMLElement>('.nav-puck__arrow');
      if (arrow) {
        // Angle continu : la flèche tourne par le chemin le plus court.
        const previousAngle = arrowAngleRef.current;
        let angle = nav.bearing;
        if (previousAngle !== null) {
          const delta = ((nav.bearing - previousAngle + 540) % 360) - 180;
          angle = previousAngle + delta;
        }
        arrowAngleRef.current = angle;
        arrow.style.transform = `rotate(${angle}deg)`;
      }
    }
  }, [ready, mode, nav, userLocation]);

  // Cercle de précision GPS : rend visible la marge d'erreur autour du marqueur.
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    if (!map) return;
    const accuracy = userLocation?.accuracy;
    const position =
      mode === 'navigating' || mode === 'arrived'
        ? nav?.position ?? userLocation
        : userLocation;
    const quality = getGpsQuality(accuracy);
    if (!position || !quality || accuracy === undefined || accuracy < 3 || accuracy > 1000) {
      if (accuracyRef.current) {
        accuracyRef.current.remove();
        accuracyRef.current = null;
      }
      accuracyLevelRef.current = null;
      return;
    }

    const level = quality.level;
    if (!accuracyRef.current || accuracyLevelRef.current !== level) {
      if (accuracyRef.current) {
        accuracyRef.current.remove();
        accuracyRef.current = null;
      }
      accuracyRef.current = L.circle([position.lat, position.lng], {
        radius: accuracy,
        className: `user-accuracy is-${level}`,
        // Rendu SVG dédié : le fond de carte utilise Canvas, qui ignore les
        // classes CSS ; le cercle garde ainsi son style clair/nuit.
        renderer: L.svg({ padding: 0.5 }),
        color: GPS_QUALITY_COLORS[level],
        weight: 1.5,
        opacity: 0.5,
        fillColor: GPS_QUALITY_COLORS[level],
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(map);
      accuracyLevelRef.current = level;
      accuracyRef.current.bringToBack();
    } else {
      accuracyRef.current.setLatLng([position.lat, position.lng]);
      accuracyRef.current.setRadius(accuracy);
    }
  }, [ready, mode, nav, userLocation]);

  // Marqueur de destination.
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    if (!map) return;

    if (destMarkerRef.current) {
      destMarkerRef.current.remove();
      destMarkerRef.current = null;
    }
    if (!destination) return;

    const marker = L.marker([destination.lat, destination.lng], {
      icon: L.divIcon({
        className: 'gn-marker dest-marker-marker',
        html: destMarkerHtml(destination.name),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
      interactive: false,
      keyboard: false,
      zIndexOffset: 850,
    });
    marker.addTo(map);
    destMarkerRef.current = marker;
    window.requestAnimationFrame(() => clampDestLabel(map, marker));
  }, [ready, destination]);

  // Marqueurs numérotés des étapes intermédiaires.
  useEffect(() => {
    if (!ready) return;
    const layer = stopLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    waypoints.forEach((stop, index) => {
      const marker = L.marker([stop.lat, stop.lng], {
        icon: L.divIcon({
          className: 'gn-marker stop-marker-marker',
          html: `<div class="stop-marker" aria-hidden="true"><span>${index + 1}</span></div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 820,
      });
      marker.addTo(layer);
    });
  }, [ready, waypoints]);

  // Alertes Waze for Cities : tracés d'embouteillages et bulles en lecture seule.
  useEffect(() => {
    if (!ready) return;
    const layer = wazeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const alert of wazeAlerts) {
      if (alert.line && alert.line.length >= 2) {
        const latlngs = alert.line.map((point) => [point.lat, point.lng] as [number, number]);
        const heavy = alert.type === 'jam' && (alert.level ?? 0) >= 3;
        L.polyline(latlngs, {
          color: '#FFFFFF',
          weight: 9,
          opacity: 0.88,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: false,
        }).addTo(layer);
        L.polyline(latlngs, {
          color: heavy ? TRAFFIC_COLORS.heavy : TRAFFIC_COLORS.slow,
          weight: 5.5,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: false,
        }).addTo(layer);
      }
      const config = REPORT_TYPE_MAP[alert.type];
      const marker = L.marker([alert.lat, alert.lng], {
        icon: L.divIcon({
          className: 'gn-marker waze-alert-marker',
          html: wazePinHtml(alert),
          iconSize: [42, 50],
          iconAnchor: [21, 47],
        }),
        interactive: false,
        keyboard: false,
        bubblingMouseEvents: false,
        zIndexOffset: 420,
        title:
          alert.source === 'forecast'
            ? `Prévision horaire · ${alert.street ?? config.markerLabel}`
            : `${config.markerLabel} · Waze${alert.street ? ` · ${alert.street}` : ''}`,
      });
      marker.addTo(layer);
    }
  }, [ready, wazeAlerts]);

  // Bulles de signalement (cliquables en exploration et en préparation).
  useEffect(() => {
    if (!ready) return;
    const layer = reportLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const interactive = mode === 'explore' || mode === 'planning';
    for (const report of reports) {
      const config = REPORT_TYPE_MAP[report.type];
      const active = report.id === selectedReportId;
      const marker = L.marker([report.lat, report.lng], {
        icon: L.divIcon({
          className: `gn-marker report-marker${active ? ' is-active' : ''}`,
          html: reportPinHtml(report, active),
          iconSize: [46, 54],
          iconAnchor: [23, 50],
        }),
        interactive,
        keyboard: interactive,
        bubblingMouseEvents: false,
        zIndexOffset: active ? 900 : 500 + Math.min(150, report.confirmations),
        title: interactive ? `${config.markerLabel} — ${report.area}` : undefined,
      });
      if (interactive) {
        marker.on('click', () => {
          callbacksRef.current.onSelectReport(report.id);
        });
      }
      marker.addTo(layer);
    }
  }, [ready, reports, selectedReportId, mode]);

  // Avatars des personnes à proximité (lecture seule, sous les signalements).
  useEffect(() => {
    if (!ready) return;
    const layer = nearbyLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const user of nearbyUsers) {
      const marker = L.marker([user.lat, user.lng], {
        icon: L.divIcon({
          className: 'gn-marker nearby-user-marker',
          html: nearbyUserPinHtml(user.mood),
          iconSize: [38, 38],
          iconAnchor: [19, 19],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 300,
        title: `${MOOD_MAP[user.mood].label} · ${formatDistance(user.distanceMeters)}`,
      });
      marker.addTo(layer);
    }
  }, [ready, nearbyUsers]);

  // Tracé des itinéraires : alternatifs en exploration de route, trafic sur le trajet choisi.
  useEffect(() => {
    if (!ready) return;
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!routes.length || !selectedRouteId || mode === 'explore') return;

    if (mode === 'planning') {
      for (const route of routes) {
        if (route.id === selectedRouteId || route.coords.length < 2) continue;
        const latlngs = toLatLngTuples(route.coords);
        L.polyline(latlngs, {
          color: '#FFFFFF',
          weight: 9,
          opacity: 0.9,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: false,
        }).addTo(layer);
        const line = L.polyline(latlngs, {
          color: '#B9A8FF',
          weight: 5.5,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: true,
          bubblingMouseEvents: false,
        });
        line.on('click', () => {
          callbacksRef.current.onSelectRoute(route.id);
        });
        line.addTo(layer);
      }
    }

    const selected = routes.find((route) => route.id === selectedRouteId);
    if (!selected || selected.coords.length < 2) return;
    const latlngs = toLatLngTuples(selected.coords);

    L.polyline(latlngs, {
      color: '#FFFFFF',
      weight: 12,
      opacity: 0.96,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(layer);

    L.polyline(latlngs, {
      color: '#6C4DFF',
      weight: 7.5,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(layer);

    for (const span of selected.trafficSpans) {
      if (span.coords.length < 2) continue;
      L.polyline(toLatLngTuples(span.coords), {
        color: TRAFFIC_COLORS[span.level],
        weight: 7.5,
        opacity: 1,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(layer);
    }
  }, [ready, routes, selectedRouteId, mode]);

  // Cadrage automatique : itinéraire en préparation, destination à l'arrivée.
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    if (!map) return;

    const reduce = prefersReducedMotion();
    const narrow = window.innerWidth < 960;

    if (mode === 'planning') {
      const selected = routes.find((route) => route.id === selectedRouteId);
      if (selected) fitRouteOnMap(map, selected, narrow, reduce);
      return;
    }

    if (mode === 'arrived' && destination) {
      map.flyTo([destination.lat, destination.lng], narrow ? 15.2 : 15.6, {
        animate: !reduce,
        duration: reduce ? 0 : 0.8,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, mode, selectedRouteId, routes, destination]);

  // Suivi GPS en exploration : la carte ne bouge qu'à la première position,
  // puis seulement quand l'utilisateur sort de la zone confortable. Les autres
  // positions déplacent uniquement le marqueur, sans secousses de carte.
  useEffect(() => {
    if (!ready) return;
    if (mode !== 'explore') {
      lastUserKeyRef.current = '';
      return;
    }
    if (!userLocation) return;
    if (lastUserKeyRef.current === userKey) return;
    const map = mapRef.current;
    if (!map) return;

    const firstFix = !lastUserKeyRef.current;
    lastUserKeyRef.current = userKey;
    const reduce = prefersReducedMotion();
    const narrow = window.innerWidth < 960;
    const zoom = narrow ? 14.8 : 15.2;

    if (firstFix) {
      explorePanUntilRef.current = performance.now() + 1300;
      map.flyTo(userViewTarget(map, userLocation, zoom), zoom, {
        animate: !reduce,
        duration: reduce ? 0 : 0.75,
        easeLinearity: 0.4,
      });
      return;
    }

    const now = performance.now();
    if (now < explorePanUntilRef.current) return;

    const point = map.latLngToContainerPoint([userLocation.lat, userLocation.lng]);
    const size = map.getSize();
    const thresholdX = Math.min(170, Math.max(70, size.x * 0.24));
    const thresholdY = Math.min(150, Math.max(65, size.y * 0.22));
    if (
      Math.abs(point.x - size.x / 2) <= thresholdX &&
      Math.abs(point.y - size.y / 2) <= thresholdY
    ) {
      return;
    }

    explorePanUntilRef.current = now + (reduce ? 200 : 1400);
    smoothFromRef.current = now + (reduce ? 0 : 850);
    const currentZoom = map.getZoom();
    map.panTo(
      reduce
        ? [userLocation.lat, userLocation.lng]
        : userViewTarget(map, userLocation, currentZoom),
      {
        animate: !reduce,
        duration: reduce ? 0 : 0.6,
        easeLinearity: 0.25,
      },
    );
  }, [ready, mode, userKey, userLocation]);

  // Début de navigation : on zoome sur le véhicule après la fermeture du panneau.
  useEffect(() => {
    if (!ready || mode !== 'navigating') return;
    const target = nav?.position ?? userLocation;
    if (!target) return;
    const reduce = prefersReducedMotion();
    const delay = window.innerWidth < 960 ? 100 : 360;
    panCooldownUntilRef.current = performance.now() + delay + 1250;
    smoothFromRef.current = performance.now() + delay + 1000;

    const timer = window.setTimeout(() => {
      const map = mapRef.current;
      if (!map) return;
      map.invalidateSize({ animate: false, pan: false });
      if (reduce) {
        map.setView([target.lat, target.lng], 16.2, { animate: false });
      } else {
        map.flyTo([target.lat, target.lng], 16.2, { duration: 0.8, easeLinearity: 0.4 });
      }
    }, delay);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, mode]);

  // Suivi du véhicule : la carte se recentre par à-coups doux quand le marqueur s'éloigne.
  useEffect(() => {
    if (!ready || mode !== 'navigating' || !nav) return;
    const map = mapRef.current;
    if (!map) return;

    const now = performance.now();
    if (now < panCooldownUntilRef.current) return;

    const point = map.latLngToContainerPoint([nav.position.lat, nav.position.lng]);
    const size = map.getSize();
    const thresholdX = Math.min(150, Math.max(64, size.x * 0.16));
    const thresholdY = Math.min(120, Math.max(60, size.y * 0.14));
    const dx = point.x - size.x / 2;
    const dy = point.y - size.y / 2;

    if (Math.abs(dx) > thresholdX || Math.abs(dy) > thresholdY) {
      const reduce = prefersReducedMotion();
      // Un seul pan à la fois : on laisse l'animation se terminer avant de
      // pouvoir recentrer à nouveau, pour éviter les à-coups.
      panCooldownUntilRef.current = now + (reduce ? 250 : 1500);
      smoothFromRef.current = now + (reduce ? 0 : 1000);
      map.panTo([nav.position.lat, nav.position.lng], {
        animate: !reduce,
        duration: reduce ? 0 : 0.75,
        easeLinearity: 0.25,
      });
    }
  }, [ready, mode, nav]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const reduce = prefersReducedMotion();
    const narrow = window.innerWidth < 960;

    if (mode === 'planning') {
      const selected = routes.find((route) => route.id === selectedRouteId);
      if (selected) fitRouteOnMap(map, selected, narrow, reduce);
      return;
    }
    if (mode === 'navigating' && nav) {
      panCooldownUntilRef.current = performance.now() + 1500;
      smoothFromRef.current = performance.now() + 1000;
      map.flyTo([nav.position.lat, nav.position.lng], 16.2, {
        animate: !reduce,
        duration: reduce ? 0 : 0.65,
        easeLinearity: 0.4,
      });
      return;
    }
    // En exploration, le bouton recentre et redemande la position réelle.
    onLocate?.();
    if (!userLocation) return;
    const targetZoom = narrow ? 14.8 : 15.2;
    map.flyTo(userViewTarget(map, userLocation, targetZoom), targetZoom, {
      animate: !reduce,
      duration: reduce ? 0 : 0.7,
    });
  };

  const recenterLabel =
    mode === 'planning'
      ? 'Centrer sur l’itinéraire'
      : mode === 'navigating'
        ? 'Recentrer sur ma position'
        : 'Recentrer sur ma position';

  return (
    <>
      <div ref={mapElRef} className="map-canvas" />

      {mode !== 'arrived' && (
        <div className="map-controls" role="group" aria-label="Contrôles de la carte">
          {(mode === 'explore' || mode === 'planning') && (
            <>
              <button
                type="button"
                className="map-control-btn"
                onClick={() => mapRef.current?.zoomIn(0.75)}
                aria-label="Zoomer"
                title="Zoomer"
              >
                <Plus size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="map-control-btn"
                onClick={() => mapRef.current?.zoomOut(0.75)}
                aria-label="Dézoomer"
                title="Dézoomer"
              >
                <Minus size={20} aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            className="map-control-btn"
            onClick={handleRecenter}
            aria-label={recenterLabel}
            title={recenterLabel}
          >
            <LocateFixed size={19} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="map-attribution" title={TILE_SOURCES_TITLE} aria-label={TILE_SOURCES_TITLE}>
        <a href="https://www.esri.com/" target="_blank" rel="noreferrer">
          Esri
        </a>
        <span>, HERE, Garmin</span>
        <span aria-hidden="true"> · </span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>
        <span aria-hidden="true"> · </span>
        <a
          href="https://www.data.gouv.fr/dataservices/api-geoplateforme-calcul-ditineraire"
          target="_blank"
          rel="noreferrer"
        >
          Géoplateforme
        </a>
      </div>
    </>
  );
}
