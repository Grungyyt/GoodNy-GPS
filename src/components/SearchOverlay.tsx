import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  Clock3,
  LoaderCircle,
  MapPin,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { Category, Place, QuickSlot } from '../types';
import {
  CATEGORY_ALIASES,
  CATEGORY_LABELS,
  PLACES,
  SEARCH_CATEGORIES,
} from '../data/places';
import { isFarFromParis, type UserLocation } from '../lib/geolocation';
import { normalizeText } from '../lib/geo';
import { searchOnlinePlaces } from '../lib/api';
import { CategoryBadge, PlaceRow, placeDistance } from './PlaceRow';

/** En dessous de cette longueur, la recherche en ligne (Nominatim) n'est pas lancée. */
const MIN_ONLINE_QUERY = 3;

interface SearchOverlayProps {
  recents: Place[];
  userLocation: UserLocation | null;
  favorites: Place[];
  onToggleFavorite: (place: Place) => void;
  onSelect: (place: Place) => void;
  onClose: () => void;
  onClearRecents: () => void;
  /** Mode choix d’adresse pour le domicile ou le travail. */
  pickerFor?: QuickSlot | null;
  /** Libellé pour un autre choix (ex. « l’étape »). */
  pickerLabel?: string | null;
}

export function SearchOverlay({
  recents,
  userLocation,
  favorites,
  onToggleFavorite,
  onSelect,
  onClose,
  onClearRecents,
  pickerFor = null,
  pickerLabel = null,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);
  const [onlineResults, setOnlineResults] = useState<Place[]>([]);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const farFromParis = isFarFromParis(userLocation);
  const favoriteIds = useMemo(() => new Set(favorites.map((place) => place.id)), [favorites]);
  const pickerDestination =
    pickerFor === 'home'
      ? 'votre domicile'
      : pickerFor === 'work'
        ? 'votre travail'
        : pickerLabel;

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 70);
    return () => window.clearTimeout(timer);
  }, []);

  // Loin de Paris, les catégories parisiennes ne sont pas « à proximité ».
  useEffect(() => {
    if (farFromParis) setActiveCategory(null);
  }, [farFromParis]);

  // Recherche en ligne (Nominatim) après une courte pause de frappe.
  useEffect(() => {
    if (activeCategory) {
      setOnlineResults([]);
      setOnlineLoading(false);
      return;
    }
    const q = query.trim();
    if (q.length < MIN_ONLINE_QUERY) {
      setOnlineResults([]);
      setOnlineLoading(false);
      return;
    }
    const controller = new AbortController();
    setOnlineLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const places = await searchOnlinePlaces(q, userLocation ?? undefined, controller.signal);
        if (!controller.signal.aborted) setOnlineResults(places);
      } catch {
        if (!controller.signal.aborted) setOnlineResults([]);
      } finally {
        if (!controller.signal.aborted) setOnlineLoading(false);
      }
    }, 480);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // La position ne relance la recherche que si elle change réellement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, activeCategory, userLocation?.lat, userLocation?.lng]);

  const normalizedQuery = normalizeText(query);
  const hasQuery = normalizedQuery.length > 0;

  const curated = useMemo(() => {
    if (activeCategory) {
      return PLACES.filter((p) => p.category === activeCategory)
        .sort((a, b) =>
          userLocation
            ? placeDistance(a, userLocation) - placeDistance(b, userLocation)
            : 0,
        )
        .slice(0, 8);
    }
    if (!hasQuery) return [];
    const tokens = normalizedQuery.split(' ').filter(Boolean);
    return PLACES.map((place) => {
      const haystack = normalizeText(
        `${place.name} ${place.address} ${CATEGORY_ALIASES[place.category]} ${place.keywords ?? ''}`,
      );
      const matches = tokens.every((token) => haystack.includes(token));
      if (!matches) return null;
      const name = normalizeText(place.name);
      const nameMatch = tokens.every((token) => name.includes(token));
      // Loin de Paris, un lieu intégré n'est proposé que si son nom correspond :
      // une recherche générique (« restaurant ») laisse la place aux adresses locales.
      if (farFromParis && !nameMatch) return null;
      const score =
        (nameMatch ? -20 : 0) -
        (place.popular ? 4 : 0) +
        (userLocation ? placeDistance(place, userLocation) / 60_000 : 0);
      return { place, score };
    })
      .filter((item): item is { place: Place; score: number } => item !== null)
      .sort((a, b) => a.score - b.score)
      .slice(0, 7)
      .map((item) => item.place);
  }, [activeCategory, hasQuery, normalizedQuery, userLocation, farFromParis]);

  const onlinePlaces = useMemo(() => {
    const seenIds = new Set(curated.map((p) => p.id));
    const seenNames = new Set(curated.map((p) => normalizeText(p.name)));
    return onlineResults.filter((p) => {
      const name = normalizeText(p.name);
      if (seenIds.has(p.id) || seenNames.has(name)) return false;
      seenIds.add(p.id);
      seenNames.add(name);
      return true;
    });
  }, [curated, onlineResults]);

  const suggestions = useMemo(() => {
    if (farFromParis) return [];
    const popular = PLACES.filter((p) => p.popular);
    if (userLocation) {
      popular.sort(
        (a, b) => placeDistance(a, userLocation) - placeDistance(b, userLocation),
      );
    }
    return popular.slice(0, 4);
  }, [userLocation, farFromParis]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const first = curated[0] ?? onlinePlaces[0];
      if (first) onSelect(first);
    }
  };

  const clearQuery = () => {
    setQuery('');
    setOnlineResults([]);
    inputRef.current?.focus();
  };

  const trimmedQuery = query.trim();
  const onlinePending =
    !activeCategory && trimmedQuery.length > 0 && trimmedQuery.length < MIN_ONLINE_QUERY;
  // Tant que la recherche en ligne n'a pas pu démarrer, on invite à continuer à taper
  // au lieu d'annoncer « Aucun lieu trouvé ».
  const showKeepTyping = hasQuery && !activeCategory && onlinePending && curated.length === 0;
  const showEmpty =
    hasQuery &&
    !onlinePending &&
    curated.length === 0 &&
    onlinePlaces.length === 0 &&
    !onlineLoading;
  const totalResults = curated.length + onlinePlaces.length;

  return (
    <div
      className="search-overlay"
      role="dialog"
      aria-label={
        pickerDestination ? `Choisir l’adresse de ${pickerDestination}` : 'Rechercher un lieu'
      }
    >
      <div className="search-overlay__bar">
        <button
          type="button"
          className="icon-btn icon-btn--soft"
          onClick={onClose}
          aria-label={pickerDestination ? 'Fermer le choix de l’adresse' : 'Fermer la recherche'}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="search-input">
          <Search size={19} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              if (event.target.value) setActiveCategory(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              pickerDestination
                ? pickerFor
                  ? `Adresse de ${pickerDestination}…`
                  : 'Adresse de l’étape…'
                : 'Adresse, lieu, restaurant…'
            }
            aria-label={
              pickerDestination
                ? `Rechercher l’adresse de ${pickerDestination}`
                : 'Rechercher une adresse ou un lieu'
            }
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {query && (
            <button
              type="button"
              className="search-input__clear"
              onClick={clearQuery}
              aria-label="Effacer la recherche"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="search-overlay__content">
        {pickerDestination && (
          <p className="search-pick-hint">
            <MapPin size={15} aria-hidden="true" />
            <span>
              {pickerFor
                ? `Choisissez l’adresse de ${pickerDestination}. Elle sera enregistrée sur cet appareil.`
                : 'Choisissez une étape. Elle sera ajoutée avant la destination finale.'}
            </span>
          </p>
        )}
        <p className="sr-only" role="status" aria-live="polite">
          {hasQuery
            ? onlineLoading
              ? 'Recherche en cours'
              : showKeepTyping
                ? 'Continuez à saisir'
                : `${totalResults} résultat${totalResults > 1 ? 's' : ''}`
            : ''}
        </p>

        {!hasQuery && (
          <>
            {favorites.length > 0 && !activeCategory && (
              <section className="search-section" aria-label="Lieux favoris">
                <div className="section-head">
                  <h2>
                    <Star size={15} aria-hidden="true" /> Favoris
                  </h2>
                  <span className="section-count">Sur cet appareil</span>
                </div>
                <div className="search-list">
                  {favorites.map((place) => (
                    <PlaceRow
                      key={place.id}
                      place={place}
                      origin={userLocation}
                      favorite
                      onToggleFavorite={onToggleFavorite}
                      onClick={onSelect}
                    />
                  ))}
                </div>
              </section>
            )}

            {recents.length > 0 && !activeCategory && (
              <section className="search-section" aria-label="Recherches récentes">
                <div className="section-head">
                  <h2>
                    <Clock3 size={15} aria-hidden="true" /> Récents
                  </h2>
                  <button type="button" className="text-btn" onClick={onClearRecents}>
                    Effacer
                  </button>
                </div>
                <div className="search-list">
                  {recents.map((place) => (
                    <PlaceRow
                      key={place.id}
                      place={place}
                      origin={userLocation}
                      favorite={favoriteIds.has(place.id)}
                      onToggleFavorite={onToggleFavorite}
                      onClick={onSelect}
                    />
                  ))}
                </div>
              </section>
            )}

            {!farFromParis && (
            <section className="search-section" aria-label="Catégories">
              <div className="section-head">
                <h2>Explorer par catégorie</h2>
              </div>
              <div className="category-grid">
                {SEARCH_CATEGORIES.map((category) => {
                  const active = activeCategory === category.id;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      className={`category-tile${active ? ' is-active' : ''}`}
                      onClick={() => {
                        setActiveCategory(active ? null : category.id);
                        inputRef.current?.focus();
                      }}
                      aria-pressed={active}
                    >
                      <CategoryBadge category={category.id} />
                      <span>{category.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            )}

            {!farFromParis && activeCategory && (
              <section className="search-section" aria-label={CATEGORY_LABELS[activeCategory]}>
                <div className="section-head">
                  <h2>{CATEGORY_LABELS[activeCategory]}</h2>
                  <span className="section-count">
                    {userLocation ? 'Près de vous' : 'Lieux connus'}
                  </span>
                </div>
                <div className="search-list">
                  {curated.map((place) => (
                    <PlaceRow
                      key={place.id}
                      place={place}
                      origin={userLocation}
                      favorite={favoriteIds.has(place.id)}
                      onToggleFavorite={onToggleFavorite}
                      onClick={onSelect}
                    />
                  ))}
                </div>
              </section>
            )}

            {!farFromParis && !activeCategory && recents.length === 0 && favorites.length === 0 && (
              <section className="search-section" aria-label="Suggestions">
                <div className="section-head">
                  <h2>
                    <Sparkles size={15} aria-hidden="true" /> Suggestions du moment
                  </h2>
                </div>
                <div className="search-list">
                  {suggestions.map((place) => (
                    <PlaceRow
                      key={place.id}
                      place={place}
                      origin={userLocation}
                      favorite={favoriteIds.has(place.id)}
                      onToggleFavorite={onToggleFavorite}
                      onClick={onSelect}
                    />
                  ))}
                </div>
              </section>
            )}

            {farFromParis && (
              <section className="search-section" aria-label="Recherche autour de vous">
                <div className="search-empty">
                  <span className="search-empty__icon">
                    <MapPin size={24} aria-hidden="true" />
                  </span>
                  <h3>Vous êtes loin de Paris</h3>
                  <p>
                    Les lieux intégrés à GoodNy sont à Paris. Saisissez le nom d’une rue, d’un
                    lieu ou d’une ville : la recherche en ligne cherche autour de vous.
                  </p>
                </div>
              </section>
            )}
          </>
        )}

        {hasQuery && (
          <>
            {curated.length > 0 && (
              <section className="search-section" aria-label="Lieux connus">
                <div className="section-head">
                  <h2>Lieux connus</h2>
                </div>
                <div className="search-list">
                  {curated.map((place) => (
                    <PlaceRow
                      key={place.id}
                      place={place}
                      origin={userLocation}
                      favorite={favoriteIds.has(place.id)}
                      onToggleFavorite={onToggleFavorite}
                      onClick={onSelect}
                    />
                  ))}
                </div>
              </section>
            )}

            {onlinePlaces.length > 0 && (
              <section className="search-section" aria-label="Adresses en ligne">
                <div className="section-head">
                  <h2>Adresses</h2>
                  <span className="section-count">OpenStreetMap</span>
                </div>
                <div className="search-list">
                  {onlinePlaces.map((place) => (
                    <PlaceRow
                      key={place.id}
                      place={place}
                      origin={userLocation}
                      favorite={favoriteIds.has(place.id)}
                      onToggleFavorite={onToggleFavorite}
                      onClick={onSelect}
                    />
                  ))}
                </div>
              </section>
            )}

            {onlineLoading && (
              <section className="search-section" aria-label="Recherche d’adresses en cours">
                <div className="section-head">
                  <h2>Adresses</h2>
                  <span className="section-count search-loading">
                    <LoaderCircle size={13} className="spin" aria-hidden="true" /> Recherche…
                  </span>
                </div>
                <div className="skeleton-list" aria-hidden="true">
                  <div className="skeleton-row">
                    <span className="skeleton skeleton--circle" />
                    <span className="skeleton-lines">
                      <span className="skeleton skeleton--line skeleton--w60" />
                      <span className="skeleton skeleton--line skeleton--w85" />
                    </span>
                  </div>
                  <div className="skeleton-row">
                    <span className="skeleton skeleton--circle" />
                    <span className="skeleton-lines">
                      <span className="skeleton skeleton--line skeleton--w50" />
                      <span className="skeleton skeleton--line skeleton--w75" />
                    </span>
                  </div>
                </div>
              </section>
            )}

            {showKeepTyping && (
              <div className="search-empty">
                <span className="search-empty__icon">
                  <MapPin size={24} aria-hidden="true" />
                </span>
                <h3>Continuez à taper…</h3>
                <p>Un nom de rue, un quartier ou une adresse suffit.</p>
              </div>
            )}

            {showEmpty && (
              <div className="search-empty">
                <span className="search-empty__icon">
                  <MapPin size={24} aria-hidden="true" />
                </span>
                <h3>Aucun lieu trouvé</h3>
                <p>
                  Rien pour « {trimmedQuery} ». Essayez une autre orthographe ou une ville
                  proche.
                </p>
                <button type="button" className="btn btn--soft btn--sm" onClick={clearQuery}>
                  Effacer la recherche
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
