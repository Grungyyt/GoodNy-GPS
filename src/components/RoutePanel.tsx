import {
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  CircleCheck,
  Clock,
  Footprints,
  Info,
  LoaderCircle,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Route as RouteIcon,
  Share2,
  Trash2,
} from 'lucide-react';
import type {
  CommunityReport,
  Place,
  RouteFilterSummary,
  RouteFilters,
  RouteOption,
  TrafficLevel,
  TravelMode,
  WazeMapAlert,
} from '../types';
import { REPORT_TYPE_MAP } from '../data/reports';
import {
  formatDelay,
  formatDistance,
  formatDuration,
  formatEta,
  formatReportAge,
  pluralize,
  pointToPolylineMeters,
} from '../lib/geo';
import { ReportIcon } from './ReportIcon';

interface RoutePanelProps {
  originName: string;
  destination: Place;
  loading: boolean;
  trafficNotice?: string | null;
  routes: RouteOption[];
  selectedRouteId: string | null;
  selectedRoute: RouteOption | null;
  reports: CommunityReport[];
  forecastAlerts: WazeMapAlert[];
  waypoints: Place[];
  filterSummary: RouteFilterSummary | null;
  travelMode: TravelMode;
  routeFilters: RouteFilters;
  onTravelModeChange: (mode: TravelMode) => void;
  onRouteFiltersChange: (filters: RouteFilters) => void;
  onAddStop: () => void;
  onRemoveStop: (index: number) => void;
  onSelectRoute: (id: string) => void;
  onStartNavigation: () => void;
  onBack: () => void;
  onEditDestination: () => void;
  onShare: () => void;
}

type TrafficTone = 'fluid' | 'moderate' | 'heavy';

const TRAFFIC_LEVELS: TrafficLevel[] = ['fluid', 'moderate', 'slow', 'heavy'];

/** Types de signalements qui expliquent un ralentissement de la circulation. */
const SLOWDOWN_REPORT_TYPES = new Set(['jam', 'accident', 'hazard', 'construction', 'closure']);

function slowdownReportsOnRoute(route: RouteOption, reports: CommunityReport[]): number {
  let count = 0;
  for (const report of reports) {
    if (!SLOWDOWN_REPORT_TYPES.has(report.type)) continue;
    if (pointToPolylineMeters({ lat: report.lat, lng: report.lng }, route.coords) <= 480) {
      count += 1;
    }
  }
  return count;
}

function forecastAlertDistance(alert: WazeMapAlert, coords: RouteOption['coords']): number {
  let best = pointToPolylineMeters({ lat: alert.lat, lng: alert.lng }, coords);
  for (const point of alert.line ?? []) {
    best = Math.min(best, pointToPolylineMeters(point, coords));
  }
  return best;
}

function forecastAlertsOnRoute(route: RouteOption, forecastAlerts: WazeMapAlert[]): number {
  let count = 0;
  for (const alert of forecastAlerts) {
    if (forecastAlertDistance(alert, route.coords) <= 480) count += 1;
  }
  return count;
}

/**
 * Statut du trafic. Avec Waze for Cities : un ralentissement est confirmé si
 * Waze voit des véhicules ralentis ET qu'un signalement (Waze ou communauté)
 * est sur le trajet. Sans flux Waze : estimation OSRM.
 */
function trafficStatus(
  route: RouteOption,
  relevantReports = 0,
  forecastAlerts = 0,
): { label: string; tone: TrafficTone } {
  const info = route.trafficInfo;
  if (info) {
    const confirmed = info.slowdown && (relevantReports > 0 || forecastAlerts > 0);
    if (confirmed || info.delayRatio >= 0.12 || info.jamShare >= 0.05) {
      return { label: 'Ralentissements', tone: 'heavy' };
    }
    if (info.slowdown || info.delayRatio >= 0.045) {
      return { label: 'Trafic dense', tone: 'moderate' };
    }
    return { label: 'Trafic fluide', tone: 'fluid' };
  }
  if (forecastAlerts > 0) return { label: 'Ralentissements prévus', tone: 'heavy' };
  const delayShare = route.baseDuration > 0 ? route.delay / route.baseDuration : 0;
  if (delayShare >= 0.12) return { label: 'Ralentissements', tone: 'heavy' };
  if (delayShare >= 0.045) return { label: 'Trafic dense', tone: 'moderate' };
  return { label: 'Trafic fluide', tone: 'fluid' };
}

/** Explication affichée sous le trafic Waze : vitesse et signalements Waze / communauté. */
function trafficBasis(
  route: RouteOption,
  communityReports: number,
  wazeAlerts: number,
  forecastAlerts = 0,
): string | null {
  const info = route.trafficInfo;
  const parts: string[] = [];
  if (info) {
    parts.push(
      'Waze',
      `${info.averageSpeedKmh} km/h`,
      wazeAlerts > 0
        ? `${pluralize(wazeAlerts, 'signalement')} Waze sur le trajet`
        : 'aucun signalement Waze sur le trajet',
    );
  }
  if (communityReports > 0) {
    parts.push(`${pluralize(communityReports, 'signalement')} de la communauté`);
  }
  if (forecastAlerts > 0) {
    parts.push(
      `${forecastAlerts} ${forecastAlerts > 1 ? 'prévisions' : 'prévision'} horaire${forecastAlerts > 1 ? 's' : ''}`,
    );
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

function formatSignedDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes === 0) return '±0 min';
  return `${minutes > 0 ? '+' : '−'}${Math.abs(minutes)} min`;
}

function formatSignedDistance(meters: number): string {
  const sign = meters >= 0 ? '+' : '−';
  const absolute = Math.abs(meters);
  if (absolute < 1000) return `${sign}${Math.round(absolute)} m`;
  const km = absolute / 1000;
  return `${sign}${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`;
}

/** Badges des types de voie empruntés par un itinéraire. */
function RouteTypeBadges({ route }: { route: RouteOption }) {
  const tags = route.tags;
  if (!tags) return null;
  const items: Array<{ key: string; label: string }> = [];
  if (tags.highway) items.push({ key: 'highway', label: 'Autoroute' });
  if (tags.toll) items.push({ key: 'toll', label: 'Péage' });
  if (tags.exterior) items.push({ key: 'exterior', label: 'Extérieur' });
  if (items.length === 0) return null;
  return (
    <span className="route-type-badges" aria-label="Types de voie">
      {items.map((item) => (
        <span key={item.key} className={`route-type-badge route-type-badge--${item.key}`}>
          {item.label}
        </span>
      ))}
    </span>
  );
}

function optionTagTone(route: RouteOption): 'fast' | 'calm' | 'warn' | 'neutral' {
  if (route.isFallback) return 'warn';
  if (route.label === 'Le plus rapide') return 'fast';
  if (route.label === 'Moins de trafic') return 'calm';
  return 'neutral';
}

function RouteSkeleton() {
  return (
    <div className="route-loading" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Recherche du meilleur itinéraire…</span>
      <div className="route-skeleton-card" aria-hidden="true">
        <div className="route-skeleton-card__row">
          <span className="skeleton skeleton--line skeleton--h36 skeleton--w40" />
          <span className="skeleton skeleton--pill" />
        </div>
        <span className="skeleton skeleton--bar" />
        <span className="skeleton skeleton--line skeleton--w75" />
        <span className="skeleton skeleton--btn" />
      </div>
      {[0, 1].map((index) => (
        <div className="route-skeleton-row" key={index} aria-hidden="true">
          <span className="skeleton skeleton--circle" />
          <span className="skeleton-lines">
            <span className="skeleton skeleton--line skeleton--w45" />
            <span className="skeleton skeleton--line skeleton--w80" />
          </span>
        </div>
      ))}
      <p className="route-loading__note">
        <LoaderCircle size={16} className="spin" aria-hidden="true" />
        On cherche le trajet le plus malin…
      </p>
    </div>
  );
}

export function RoutePanel({
  originName,
  destination,
  loading,
  trafficNotice,
  routes,
  selectedRouteId,
  selectedRoute,
  reports,
  forecastAlerts,
  waypoints,
  filterSummary,
  travelMode,
  routeFilters,
  onTravelModeChange,
  onRouteFiltersChange,
  onAddStop,
  onRemoveStop,
  onSelectRoute,
  onStartNavigation,
  onBack,
  onEditDestination,
  onShare,
}: RoutePanelProps) {
  const ready = !loading && selectedRoute !== null;
  const hasRoute = selectedRoute !== null;
  const arrival = selectedRoute ? new Date(Date.now() + selectedRoute.duration * 1000) : null;
  const slowdownReports = selectedRoute ? slowdownReportsOnRoute(selectedRoute, reports) : 0;
  const wazeAlerts = selectedRoute?.trafficInfo?.alertCount ?? 0;
  const forecastOnRoute = selectedRoute ? forecastAlertsOnRoute(selectedRoute, forecastAlerts) : 0;
  const status = selectedRoute
    ? trafficStatus(selectedRoute, slowdownReports + wazeAlerts, forecastOnRoute)
    : null;
  const basis = selectedRoute
    ? trafficBasis(selectedRoute, slowdownReports, wazeAlerts, forecastOnRoute)
    : null;

  const alerts: Array<
    | { kind: 'report'; id: string; distance: number; report: CommunityReport }
    | { kind: 'forecast'; id: string; distance: number; alert: WazeMapAlert }
  > = selectedRoute
    ? [
        ...reports.map((report) => ({
          kind: 'report' as const,
          id: `report-${report.id}`,
          report,
          distance: pointToPolylineMeters(
            { lat: report.lat, lng: report.lng },
            selectedRoute.coords,
          ),
        })),
        ...forecastAlerts.map((alert) => ({
          kind: 'forecast' as const,
          id: alert.id,
          alert,
          distance: forecastAlertDistance(alert, selectedRoute.coords),
        })),
      ]
        .filter((item) => item.distance <= 480)
        .sort((a, b) => a.distance - b.distance)
    : [];

  return (
    <div className="route-panel">
      <div className="route-head">
        <button
          type="button"
          className="icon-btn icon-btn--soft"
          onClick={onBack}
          aria-label="Retour à l’accueil"
          title="Retour"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="route-head__titles">
          <span className="eyebrow">Votre trajet</span>
          <h1>{destination.name}</h1>
          <p>{destination.address}</p>
        </div>
        <div className="route-head__actions">
          <button
            type="button"
            className="icon-btn icon-btn--soft"
            onClick={onShare}
            aria-label="Partager l’itinéraire"
            title="Partager l’itinéraire"
            disabled={!ready}
          >
            <Share2 size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--soft"
            onClick={onEditDestination}
            aria-label="Modifier la destination"
            title="Modifier la destination"
          >
            <Pencil size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      <section className="route-stops" aria-label="Étapes du trajet">
        <div className="route-stops__list">
          <div className="route-stop route-stop--start">
            <span className="route-stop__dot" aria-hidden="true" />
            <span className="route-stop__text">
              <strong>Départ</strong>
              <small>{originName}</small>
            </span>
          </div>
          {waypoints.map((stop, index) => (
            <div className="route-stop" key={`${stop.id}-${index}`}>
              <span className="route-stop__num" aria-hidden="true">
                {index + 1}
              </span>
              <span className="route-stop__text">
                <strong>{stop.name}</strong>
                <small>{stop.address}</small>
              </span>
              <button
                type="button"
                className="route-stop__remove"
                onClick={() => onRemoveStop(index)}
                aria-label={`Retirer l’étape ${stop.name}`}
                title="Retirer l’étape"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
          <div className="route-stop route-stop--end">
            <MapPin size={15} aria-hidden="true" />
            <span className="route-stop__text">
              <strong>{destination.name}</strong>
              <small>{destination.address}</small>
            </span>
          </div>
        </div>
        <button type="button" className="route-stops__add" onClick={onAddStop}>
          <Plus size={15} aria-hidden="true" />
          Ajouter une étape
        </button>
      </section>

      <div className="travel-mode" role="radiogroup" aria-label="Mode de déplacement">
        <button
          type="button"
          role="radio"
          aria-checked={travelMode === 'car'}
          className={`travel-mode__btn${travelMode === 'car' ? ' is-active' : ''}`}
          onClick={() => onTravelModeChange('car')}
        >
          <Car size={16} aria-hidden="true" />
          En voiture
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={travelMode === 'pedestrian'}
          className={`travel-mode__btn${travelMode === 'pedestrian' ? ' is-active' : ''}`}
          onClick={() => onTravelModeChange('pedestrian')}
        >
          <Footprints size={16} aria-hidden="true" />
          À pied
        </button>
      </div>

      {travelMode === 'car' && (
        <div className="route-filters" role="group" aria-label="Filtres d’itinéraire">
          <span className="route-filters__label">Filtres</span>
          <div className="route-filters__chips">
            <button
              type="button"
              className={`filter-chip${routeFilters.avoidHighway ? ' is-active' : ''}`}
              aria-pressed={routeFilters.avoidHighway}
              title="Éviter les autoroutes"
              onClick={() =>
                onRouteFiltersChange({
                  ...routeFilters,
                  avoidHighway: !routeFilters.avoidHighway,
                })
              }
            >
              Sans autoroute
            </button>
            <button
              type="button"
              className={`filter-chip${routeFilters.avoidToll ? ' is-active' : ''}`}
              aria-pressed={routeFilters.avoidToll}
              title="Éviter les péages : contourne les autoroutes, principales routes à péage"
              onClick={() =>
                onRouteFiltersChange({ ...routeFilters, avoidToll: !routeFilters.avoidToll })
              }
            >
              Sans péage
            </button>
            <button
              type="button"
              className={`filter-chip${routeFilters.preferExterior ? ' is-active' : ''}`}
              aria-pressed={routeFilters.preferExterior}
              title="Privilégier un itinéraire extérieur, hors de l’axe direct"
              onClick={() =>
                onRouteFiltersChange({
                  ...routeFilters,
                  preferExterior: !routeFilters.preferExterior,
                })
              }
            >
              Extérieur
            </button>
            <button
              type="button"
              className={`filter-chip${routeFilters.avoidUnpaved ? ' is-active' : ''}`}
              aria-pressed={routeFilters.avoidUnpaved}
              title="Interdire les chemins et routes empierrées (contrainte bdtopo-pgr)"
              onClick={() =>
                onRouteFiltersChange({
                  ...routeFilters,
                  avoidUnpaved: !routeFilters.avoidUnpaved,
                })
              }
            >
              Sans route non goudronnée
            </button>
          </div>
        </div>
      )}

      {travelMode === 'car' && filterSummary && (
        <p className="route-filter-summary" role="status">
          <Info size={14} aria-hidden="true" />
          <span>
            Filtre {filterSummary.label} :{' '}
            <strong>{formatSignedDuration(filterSummary.timeDelta)}</strong> et{' '}
            <strong>{formatSignedDistance(filterSummary.distanceDelta)}</strong> par rapport au
            trajet le plus rapide sans filtre.
          </span>
        </p>
      )}

      {!hasRoute || !selectedRoute || !status || !arrival ? (
        <RouteSkeleton />
      ) : (
        <>
          {selectedRoute.isFallback && (
            <div className="notice notice--info" role="status">
              <Info size={17} aria-hidden="true" />
              <span>
                Le service d’itinéraire ne répond pas : voici une estimation directe. Réessayez
                plus tard pour un tracé précis.
              </span>
            </div>
          )}

          <section className="route-hero" aria-label="Résumé de l’itinéraire">
            <div className="route-hero__top">
              <div className="route-hero__eta">
                <span className="route-hero__time">{formatDuration(selectedRoute.duration)}</span>
                <span className="route-hero__dist">{formatDistance(selectedRoute.distance)}</span>
              </div>
              <div className="route-hero__arrival">
                <span className="route-hero__arrival-icon" aria-hidden="true">
                  <Clock size={15} />
                </span>
                <span className="route-hero__arrival-text">
                  <span>Arrivée</span>
                  <strong>{formatEta(arrival)}</strong>
                </span>
              </div>
            </div>

            {travelMode === 'car' && (
            <div className="traffic-block">
              <div className="traffic-bar" aria-hidden="true">
                {TRAFFIC_LEVELS.map((level) =>
                  selectedRoute.trafficMix[level] > 0.004 ? (
                    <span
                      key={level}
                      className={`traffic-bar__seg traffic-bar__seg--${level}`}
                      style={{ width: `${selectedRoute.trafficMix[level] * 100}%` }}
                    />
                  ) : null,
                )}
              </div>
              <div className="traffic-line">
                <span className={`traffic-status traffic-status--${status.tone}`}>
                  <span className="traffic-status__dot" aria-hidden="true" />
                  {status.label}
                </span>
                <span className="traffic-caption">
                  Trafic fluide sur {Math.round(selectedRoute.fluidShare * 100)} % du trajet
                </span>
                {selectedRoute.delay >= 45 && (
                  <span className="delay-chip">{formatDelay(selectedRoute.delay)}</span>
                )}
                {basis && <span className="traffic-caption traffic-caption--basis">{basis}</span>}
              </div>
              {trafficNotice && (
                <p className="route-traffic-notice" role="status">
                  <Info size={14} aria-hidden="true" />
                  <span>{trafficNotice}</span>
                </p>
              )}
            </div>
            )}

            <p className="route-hero__via">
              <RouteIcon size={16} aria-hidden="true" />
              <span>{selectedRoute.via}</span>
            </p>

            <RouteTypeBadges route={selectedRoute} />

            <button
              type="button"
              className="btn btn--primary btn--go"
              onClick={onStartNavigation}
              disabled={!ready}
            >
              <span className="btn__lead" aria-hidden="true">
                <Navigation size={19} />
              </span>
              <span className="btn__label">Lancer la navigation</span>
              <ArrowRight size={19} aria-hidden="true" />
            </button>

            <p className="route-hero__from">
              <MapPin size={13} aria-hidden="true" />
              Depuis {originName} · Départ maintenant
            </p>
          </section>

          {loading && (
            <p className="route-loading__note route-loading__note--inline" role="status">
              <LoaderCircle size={16} className="spin" aria-hidden="true" />
              Recherche des autres itinéraires…
            </p>
          )}

          {routes.length > 1 && (
            <section className="route-options" aria-labelledby="route-options-title">
              <div className="section-head">
                <h2 id="route-options-title">Choisissez votre itinéraire</h2>
                <span className="section-count">{pluralize(routes.length, 'option')}</span>
              </div>
              <div
                className="route-options__list"
                role="radiogroup"
                aria-label="Itinéraires disponibles"
              >
                {routes.map((route) => {
                  const active = route.id === selectedRouteId;
                  const routeForecast = forecastAlertsOnRoute(route, forecastAlerts);
                  const routeStatusInfo = trafficStatus(
                    route,
                    slowdownReportsOnRoute(route, reports) + (route.trafficInfo?.alertCount ?? 0),
                    routeForecast,
                  );
                  return (
                    <button
                      key={route.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`route-option${active ? ' is-active' : ''}`}
                      onClick={() => onSelectRoute(route.id)}
                    >
                      <span className="route-option__radio" aria-hidden="true">
                        {active && <Check size={13} strokeWidth={3.2} />}
                      </span>
                      <span className="route-option__body">
                        <span className="route-option__top">
                          <strong>{formatDuration(route.duration)}</strong>
                          <span className="route-option__dist">{formatDistance(route.distance)}</span>
                          <span className={`route-option__tag route-option__tag--${optionTagTone(route)}`}>
                            {route.label}
                          </span>
                        </span>
                        <span className="route-option__via">{route.via}</span>
                        <RouteTypeBadges route={route} />
                        {travelMode === 'car' ? (
                          <span className="route-option__traffic">
                            <span
                              className={`traffic-status traffic-status--${routeStatusInfo.tone}`}
                            >
                              <span className="traffic-status__dot" aria-hidden="true" />
                              {routeStatusInfo.label}
                            </span>
                            {route.delay >= 45 && (
                              <span className="route-option__delay">{formatDelay(route.delay)}</span>
                            )}
                          </span>
                        ) : (
                          <span className="route-option__traffic">
                            <span className="traffic-status traffic-status--fluid">
                              <span className="traffic-status__dot" aria-hidden="true" />
                              Trajet à pied
                            </span>
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="route-alerts" aria-labelledby="route-alerts-title">
            <div className="section-head">
              <h2 id="route-alerts-title">Sur votre route</h2>
              {alerts.length > 0 && (
                <span className="section-count">{pluralize(alerts.length, 'alerte')}</span>
              )}
            </div>
            {alerts.length > 0 ? (
              <ul className="route-alerts__list">
                {alerts.slice(0, 3).map((item) => {
                  if (item.kind === 'forecast') {
                    const config = REPORT_TYPE_MAP[item.alert.type];
                    return (
                      <li key={item.id} className="route-alert">
                        <span
                          className="route-alert__icon"
                          style={{ background: config.soft, color: config.ink }}
                          aria-hidden="true"
                        >
                          <Clock size={16} />
                        </span>
                        <span className="route-alert__text">
                          <strong>Ralentissement prévu</strong>
                          <small>{item.alert.street} · prévision horaire</small>
                        </span>
                      </li>
                    );
                  }
                  const { report } = item;
                  const config = REPORT_TYPE_MAP[report.type];
                  return (
                    <li key={item.id} className="route-alert">
                      <span
                        className="route-alert__icon"
                        style={{ background: config.soft, color: config.ink }}
                        aria-hidden="true"
                      >
                        <ReportIcon type={report.type} size={16} />
                      </span>
                      <span className="route-alert__text">
                        <strong>{config.markerLabel}</strong>
                        <small>
                          {report.area} · {formatReportAge(report.minutesAgo, report.createdAt)}
                        </small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="route-alerts__empty">
                <CircleCheck size={18} aria-hidden="true" />
                Aucune alerte signalée sur ce trajet.
              </p>
            )}
          </section>

          <p className="panel-footnote">
            {selectedRoute.isFallback
              ? 'Estimation directe · Géoplateforme indisponible'
              : travelMode === 'pedestrian'
                ? 'Itinéraire à pied · Géoplateforme'
                : selectedRoute.trafficInfo
                  ? 'Itinéraire Géoplateforme · trafic Waze'
                  : 'Itinéraire et trafic estimés par Géoplateforme'}
          </p>
        </>
      )}
    </div>
  );
}
