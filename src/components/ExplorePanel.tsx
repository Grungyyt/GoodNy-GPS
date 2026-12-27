import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Home,
  Moon,
  Plane,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import type { Category, Place } from '../types';
import { NEARBY_FILTERS, PLACES, QUICK_PLACES } from '../data/places';
import { MoodAvatar } from './MoodAvatar';
import { PlaceRow, placeDistance } from './PlaceRow';

interface ExplorePanelProps {
  reportsCount: number;
  onSelectDestination: (place: Place) => void;
}

const QUICK_ICONS: Record<string, LucideIcon> = {
  home: Home,
  work: Briefcase,
  transport: Plane,
};

const communityFormatter = new Intl.NumberFormat('fr-FR');

export function ExplorePanel({ reportsCount, onSelectDestination }: ExplorePanelProps) {
  const [filter, setFilter] = useState<'all' | Category>('all');

  const hour = new Date().getHours();
  const isEvening = hour >= 18 || hour < 6;
  const greeting = isEvening ? 'Bonsoir' : 'Bonjour';
  const GreetingIcon = isEvening ? Moon : Sun;

  const nearby = useMemo(() => {
    const items = PLACES.filter(
      (place) => filter === 'all' || place.category === filter,
    ).map((place) => ({
      place,
      distance: placeDistance(place),
    }));

    if (filter === 'all') {
      items.sort(
        (a, b) =>
          Number(Boolean(b.place.popular)) - Number(Boolean(a.place.popular)) ||
          a.distance - b.distance,
      );
    } else {
      items.sort((a, b) => a.distance - b.distance);
    }
    return items.slice(0, 5);
  }, [filter]);

  return (
    <div className="explore-panel">
      <section className="welcome">
        <div className="welcome__title-row">
          <h1>
            {greeting}
            <span className="welcome__icon" aria-hidden="true">
              <GreetingIcon size={18} />
            </span>
          </h1>
        </div>
        <p>Prêt à prendre la route ? GoodNy veille sur votre trajet.</p>
      </section>

      <div className="community-strip">
        <div className="avatar-stack" aria-hidden="true">
          <MoodAvatar mood="happy" size={28} />
          <MoodAvatar mood="chill" size={28} />
          <MoodAvatar mood="star" size={28} />
        </div>
        <div className="community-strip__text">
          <strong>{communityFormatter.format(2148)} conducteurs en route</strong>
          <span>
            <span className="live-dot" aria-hidden="true" />
            {reportsCount} alertes autour de vous
          </span>
        </div>
      </div>

      <section className="explore-section" aria-labelledby="quick-title">
        <div className="section-head">
          <h2 id="quick-title">Vos raccourcis</h2>
        </div>
        <div className="quick-grid">
          {QUICK_PLACES.map((quickPlace) => {
            const Icon = QUICK_ICONS[quickPlace.category] ?? Plane;
            const place: Place = {
              id: quickPlace.id,
              name: quickPlace.name,
              address: quickPlace.address,
              lat: quickPlace.lat,
              lng: quickPlace.lng,
              category: quickPlace.category,
            };
            return (
              <button
                key={place.id}
                type="button"
                className="quick-tile"
                onClick={() => onSelectDestination(place)}
              >
                <span className={`quick-tile__icon quick-tile__icon--${place.category}`} aria-hidden="true">
                  <Icon size={19} />
                </span>
                <span className="quick-tile__name">{place.name}</span>
                <span className="quick-tile__sub">{quickPlace.shortLabel}</span>
                <ArrowUpRight className="quick-tile__arrow" size={15} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>

      <section className="explore-section" aria-labelledby="nearby-title">
        <div className="section-head">
          <h2 id="nearby-title">À proximité</h2>
          <span className="section-count">Autour de vous</span>
        </div>
        <div className="chip-row" role="group" aria-label="Filtrer les lieux à proximité">
          {NEARBY_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`filter-chip${filter === item.id ? ' is-active' : ''}`}
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="nearby-card">
          {nearby.map(({ place, distance }) => (
            <PlaceRow
              key={place.id}
              place={place}
              distanceMeters={distance}
              onClick={onSelectDestination}
            />
          ))}
        </div>
      </section>

      <p className="panel-footnote">
        Trafic et signalements de démonstration · Itinéraires OSRM
      </p>
    </div>
  );
}
