import {
  ArrowUp,
  Clock,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  LoaderCircle,
  LocateFixed,
  Merge,
  RotateCcw,
  RotateCw,
  Route as RouteIcon,
  Square,
  TriangleAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ManeuverIcon,
  NavGpsStatus,
  NavigationState,
  Place,
  RouteOption,
} from '../types';
import { formatDistance, formatDuration, formatEta } from '../lib/geo';
import { getGpsQuality } from '../lib/gpsQuality';
import { turnDistanceForDisplay } from '../lib/navVoice';

interface ManeuverGlyphProps {
  icon: ManeuverIcon;
  size?: number;
}

function ManeuverGlyph({ icon, size = 32 }: ManeuverGlyphProps) {
  switch (icon) {
    case 'left':
    case 'sharp-left':
    case 'fork-left':
      return <CornerUpLeft size={size} strokeWidth={2.5} aria-hidden="true" />;
    case 'right':
    case 'sharp-right':
    case 'fork-right':
      return <CornerUpRight size={size} strokeWidth={2.5} aria-hidden="true" />;
    case 'slight-left':
      return (
        <ArrowUp
          size={size}
          strokeWidth={2.6}
          style={{ transform: 'rotate(-36deg)' }}
          aria-hidden="true"
        />
      );
    case 'slight-right':
      return (
        <ArrowUp
          size={size}
          strokeWidth={2.6}
          style={{ transform: 'rotate(36deg)' }}
          aria-hidden="true"
        />
      );
    case 'uturn':
      return <RotateCcw size={size} strokeWidth={2.5} aria-hidden="true" />;
    case 'roundabout':
      return <RotateCw size={size} strokeWidth={2.5} aria-hidden="true" />;
    case 'merge':
      return <Merge size={size} strokeWidth={2.5} aria-hidden="true" />;
    case 'arrive':
      return <Flag size={size} strokeWidth={2.4} aria-hidden="true" />;
    case 'depart':
    case 'straight':
    default:
      return <ArrowUp size={size} strokeWidth={2.6} aria-hidden="true" />;
  }
}

interface NavigationHUDProps {
  nav: NavigationState;
  route: RouteOption;
  destination: Place;
  voiceEnabled: boolean;
  gpsStatus: NavGpsStatus;
  gpsMessage: string | null;
  gpsAccuracy?: number;
  onRetryGps: () => void;
  onToggleVoice: () => void;
  onStop: () => void;
}

export function NavigationHUD({
  nav,
  route,
  destination,
  voiceEnabled,
  gpsStatus,
  gpsMessage,
  gpsAccuracy,
  onRetryGps,
  onToggleVoice,
  onStop,
}: NavigationHUDProps) {
  const step = route.steps[nav.stepIndex] ?? route.steps[route.steps.length - 1];
  if (!step) return null;

  const spokenInstruction = `${step.instruction}${step.road ? `, ${step.road}` : ''}`;
  const arrivalTime = new Date(Date.now() + nav.remainingDuration * 1000);
  const gpsQuality = getGpsQuality(gpsAccuracy);
  const gpsLabel =
    gpsStatus === 'tracking'
      ? gpsQuality
        ? `GPS ${gpsQuality.label.toLowerCase()} · ${gpsQuality.detail}`
        : 'GPS en direct'
      : gpsStatus === 'off-route'
        ? 'Hors itinéraire'
        : gpsStatus === 'error'
          ? 'GPS indisponible'
          : 'Recherche GPS…';
  const gpsTone =
    gpsStatus === 'tracking'
      ? gpsQuality
        ? gpsQuality.level === 'poor'
          ? 'imprecise'
          : gpsQuality.level
        : 'tracking'
      : gpsStatus;
  const gpsAriaLabel =
    gpsStatus === 'tracking'
      ? gpsQuality
        ? `Position GPS ${gpsQuality.label.toLowerCase()}, précision ${gpsQuality.accuracyMeters} mètres`
        : 'Position GPS en direct'
      : gpsLabel;
  const showGpsAlert =
    gpsStatus === 'waiting' ||
    ((gpsStatus === 'error' || gpsStatus === 'off-route') && Boolean(gpsMessage));

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {spokenInstruction}
      </p>

      <div className="nav-instruction-wrap">
        <div className="nav-instruction" key={`${step.id}-${nav.stepIndex}`}>
          <span className="nav-instruction__icon" aria-hidden="true">
            <ManeuverGlyph icon={step.icon} size={32} />
          </span>
          <div className="nav-instruction__body">
            <span className="nav-instruction__distance">
              {nav.distanceToTurn <= 12
                ? 'Maintenant'
                : `Dans ${formatDistance(turnDistanceForDisplay(nav.distanceToTurn))}`}
            </span>
            <h1 className="nav-instruction__title">{step.instruction}</h1>
            {step.road && <p className="nav-instruction__road">{step.road}</p>}
          </div>
        </div>

        {gpsStatus === 'tracking' && gpsQuality?.level === 'poor' && (
          <div className="nav-gps-alert is-poor" role="status">
            <TriangleAlert size={18} aria-hidden="true" />
            <div className="nav-gps-alert__text">
              <strong>Signal GPS faible</strong> <span>{gpsQuality.message}</span>
            </div>
            <button type="button" className="btn btn--soft btn--sm" onClick={onRetryGps}>
              Réessayer
            </button>
          </div>
        )}

        {showGpsAlert && (
          <div className={`nav-gps-alert is-${gpsStatus}`} role="status">
            {gpsStatus === 'waiting' ? (
              <LoaderCircle size={18} className="spin" aria-hidden="true" />
            ) : gpsStatus === 'error' ? (
              <TriangleAlert size={18} aria-hidden="true" />
            ) : (
              <LocateFixed size={18} aria-hidden="true" />
            )}
            <div className="nav-gps-alert__text">
              <strong>
                {gpsStatus === 'waiting'
                  ? 'Recherche de votre position…'
                  : gpsStatus === 'error'
                    ? 'La navigation attend votre position'
                    : 'Vous êtes hors de l’itinéraire'}
              </strong>{' '}
              <span>
                {gpsStatus === 'waiting'
                  ? 'La navigation avancera dès que le GPS vous localisera.'
                  : gpsMessage}
              </span>
            </div>
            {gpsStatus === 'error' && (
              <button type="button" className="btn btn--soft btn--sm" onClick={onRetryGps}>
                Réessayer
              </button>
            )}
          </div>
        )}
      </div>

      <div className="nav-trip" role="group" aria-label={`Navigation vers ${destination.name}`}>
        <div className="nav-trip__eta">
          <span>Arrivée</span>
          <strong>{formatEta(arrivalTime)}</strong>
        </div>
        <span className="nav-trip__divider" aria-hidden="true" />
        <div className="nav-trip__stats">
          <span>
            <Clock size={14} aria-hidden="true" />
            {formatDuration(nav.remainingDuration)}
          </span>
          <span>
            <RouteIcon size={14} aria-hidden="true" />
            {formatDistance(nav.remainingDistance)}
          </span>
        </div>
        <div className="nav-trip__actions">
          <button
            type="button"
            className="icon-btn nav-trip__voice"
            onClick={onToggleVoice}
            aria-pressed={voiceEnabled}
            aria-label={voiceEnabled ? 'Couper la voix' : 'Activer la voix'}
            title={voiceEnabled ? 'Couper la voix' : 'Activer la voix'}
          >
            {voiceEnabled ? (
              <Volume2 size={19} aria-hidden="true" />
            ) : (
              <VolumeX size={19} aria-hidden="true" />
            )}
          </button>
          <button type="button" className="btn btn--stop" onClick={onStop}>
            <Square size={12} fill="currentColor" aria-hidden="true" />
            Arrêter
          </button>
        </div>
        <div
          className="nav-trip__progress"
          role="progressbar"
          aria-label="Progression du trajet"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(nav.progress * 100)}
        >
          <span style={{ width: `${Math.min(100, Math.max(0, nav.progress * 100))}%` }} />
        </div>
      </div>

      <div
        className="nav-speed"
        role="group"
        aria-label={`Vitesse ${nav.speedKmh} kilomètres par heure, limite 50`}
      >
        <div className="nav-speed__pill" aria-hidden="true">
          <span className="nav-speed__value">
            <strong>{nav.speedKmh}</strong>
            <span>km/h</span>
          </span>
          <span className="speed-limit">
            <span>50</span>
          </span>
        </div>
        <span
          className={`nav-speed__gps is-${gpsTone}`}
          aria-live="polite"
          aria-label={gpsAriaLabel}
          title={gpsAriaLabel}
        >
          {gpsLabel}
        </span>
      </div>
    </>
  );
}
