import {
  BedDouble,
  Briefcase,
  ChevronRight,
  Coffee,
  Fuel,
  Home,
  Landmark,
  CircleParking,
  ShoppingBasket,
  Star,
  TrainFront,
  TreePine,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import type { Category, LatLng, Place } from '../types';
import { formatDistance, haversineMeters } from '../lib/geo';

const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  landmark: Landmark,
  restaurant: UtensilsCrossed,
  cafe: Coffee,
  shop: ShoppingBasket,
  fuel: Fuel,
  parking: CircleParking,
  hotel: BedDouble,
  transport: TrainFront,
  leisure: TreePine,
  home: Home,
  work: Briefcase,
};

export function placeDistance(place: Place, origin: LatLng): number {
  return haversineMeters(
    { lat: origin.lat, lng: origin.lng },
    { lat: place.lat, lng: place.lng },
  );
}

interface CategoryBadgeProps {
  category: Category;
  size?: 'sm' | 'md';
}

export function CategoryBadge({ category, size = 'md' }: CategoryBadgeProps) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <span className={`cat-badge cat-badge--${category} cat-badge--${size}`} aria-hidden="true">
      <Icon size={size === 'sm' ? 15 : 18} strokeWidth={2.1} />
    </span>
  );
}

interface PlaceRowProps {
  place: Place;
  onClick: (place: Place) => void;
  distanceMeters?: number;
  /** Point de référence pour la distance ; sans position, la distance n'est pas affichée. */
  origin?: LatLng | null;
  /** Lieu enregistré dans les favoris locaux. */
  favorite?: boolean;
  onToggleFavorite?: (place: Place) => void;
}

export function PlaceRow({
  place,
  onClick,
  distanceMeters,
  origin,
  favorite = false,
  onToggleFavorite,
}: PlaceRowProps) {
  const distance = distanceMeters ?? (origin ? placeDistance(place, origin) : null);
  const favoriteLabel = favorite
    ? `Retirer ${place.name} des favoris`
    : `Ajouter ${place.name} aux favoris`;
  return (
    <div className={`place-row-wrap${favorite ? ' is-favorite' : ''}`}>
      <button type="button" className="place-row" onClick={() => onClick(place)}>
        <CategoryBadge category={place.category} />
        <span className="place-row__text">
          <span className="place-row__name">{place.name}</span>
          <span className="place-row__address">{place.address}</span>
        </span>
        <span className="place-row__meta">
          {distance !== null && (
            <span className="place-row__distance">{formatDistance(distance)}</span>
          )}
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </button>
      {onToggleFavorite && (
        <button
          type="button"
          className={`place-row__fav${favorite ? ' is-active' : ''}`}
          onClick={() => onToggleFavorite(place)}
          aria-pressed={favorite}
          aria-label={favoriteLabel}
          title={favoriteLabel}
        >
          <Star size={17} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
