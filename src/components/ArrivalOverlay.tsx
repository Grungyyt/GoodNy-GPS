import type { CSSProperties } from 'react';
import { Clock, Route as RouteIcon } from 'lucide-react';
import type { Place, RouteOption } from '../types';
import { formatDistance, formatDuration } from '../lib/geo';

interface ArrivalOverlayProps {
  route: RouteOption;
  destination: Place;
  onFinish: () => void;
}

const CONFETTI = [
  { x: '-86px', y: '-34px', r: '-80deg', c: '#FFC83D', d: '60ms' },
  { x: '-70px', y: '26px', r: '40deg', c: '#22C7E8', d: '120ms' },
  { x: '-38px', y: '-64px', r: '-30deg', c: '#FF8A34', d: '20ms' },
  { x: '-6px', y: '52px', r: '100deg', c: '#6C4DFF', d: '160ms' },
  { x: '32px', y: '-62px', r: '50deg', c: '#12C98A', d: '90ms' },
  { x: '62px', y: '34px', r: '-60deg', c: '#FFC83D', d: '140ms' },
  { x: '84px', y: '-26px', r: '70deg', c: '#8B6BFF', d: '40ms' },
  { x: '50px', y: '-46px', r: '20deg', c: '#FF8A34', d: '180ms' },
];

export function ArrivalOverlay({ route, destination, onFinish }: ArrivalOverlayProps) {
  return (
    <div className="arrival-layer" role="dialog" aria-modal="true" aria-labelledby="arrival-title">
      <div className="arrival-card">
        <div className="arrival-card__art" aria-hidden="true">
          <div className="confetti">
            {CONFETTI.map((piece, index) => (
              <span
                key={index}
                className="confetti__piece"
                style={
                  {
                    '--x': piece.x,
                    '--y': piece.y,
                    '--r': piece.r,
                    '--c': piece.c,
                    '--d': piece.d,
                  } as CSSProperties
                }
              />
            ))}
          </div>
          <div className="arrival-check">
            <svg viewBox="0 0 56 56" width="62" height="62" aria-hidden="true">
              <path
                className="arrival-check__path"
                d="M16.5 29.5 24.5 37.5 39.5 21.5"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <span className="eyebrow">Trajet terminé</span>
        <h1 id="arrival-title">Vous êtes arrivé !</h1>
        <p className="arrival-card__dest">
          {destination.name}
          <span>{destination.address}</span>
        </p>

        <div className="arrival-stats">
          <div className="arrival-stat">
            <span>
              <Clock size={14} aria-hidden="true" /> Durée
            </span>
            <strong>{formatDuration(route.duration)}</strong>
          </div>
          <div className="arrival-stat">
            <span>
              <RouteIcon size={14} aria-hidden="true" /> Distance
            </span>
            <strong>{formatDistance(route.distance)}</strong>
          </div>
        </div>

        <button type="button" className="btn btn--primary btn--lg" onClick={onFinish} autoFocus>
          Terminer
        </button>
        <p className="arrival-card__note">Merci d’avoir roulé avec GoodNy. À bientôt sur la route !</p>
      </div>
    </div>
  );
}
