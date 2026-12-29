import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Home,
  LoaderCircle,
  LocateFixed,
  LocateOff,
  MapPin,
  Moon,
  Pencil,
  Plane,
  RefreshCw,
  Settings,
  Star,
  Sun,
  TriangleAlert,
  Users,
  Volume2,
  type LucideIcon,
} from 'lucide-react';
import type { Category, NearbyUser, Place, QuickPlace, QuickSlot } from '../types';
import { MOOD_MAP } from '../brand/moods';
import { AIRPORT_PLACE, NEARBY_FILTERS, PLACES } from '../data/places';
import { formatDistance } from '../lib/geo';
import { getGpsQuality } from '../lib/gpsQuality';
import { isFarFromParis, type GeoStatus, type UserLocation } from '../lib/geolocation';
import type { NearbyStatus } from '../lib/nearbyRealtime';
import { languageLabel, type WazePackInfo, type WazePacksStatus } from '../lib/wazeVoice';
import { MoodAvatar } from './MoodAvatar';
import { PlaceRow, placeDistance } from './PlaceRow';

interface ExplorePanelProps {
  reportsCount: number;
  reportsError?: boolean;
  /** Vrai quand les signalements arrivent en direct par WebSocket. */
  reportsLive?: boolean;
  points: number | null;
  nearbyEnabled: boolean;
  nearbyUsers: NearbyUser[];
  nearbyError?: boolean;
  /** État de la connexion WebSocket des personnes à proximité. */
  nearbyStatus?: NearbyStatus;
  onToggleNearby: () => void;
  userLocation: UserLocation | null;
  geoStatus: GeoStatus;
  geoNotice: string | null;
  homePlace: QuickPlace;
  workPlace: QuickPlace;
  favorites: Place[];
  onLocate: (announce?: boolean) => void;
  onOpenSearch: () => void;
  onEditQuickPlace: (slot: QuickSlot) => void;
  onToggleFavorite: (place: Place) => void;
  onSelectDestination: (place: Place) => void;
  /** E-mail du compte connecté, ou null si déconnecté. */
  accountEmail: string | null;
  /** Rôle personnalisé VTH « Access » : montre le bouton Fetch des paramètres. */
  accountCanFetch?: boolean;
  wazeFetchBusy?: boolean;
  onFetchWaze?: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenCharacters: () => void;
  /** Voix Waze active (null : voix GoodNy). */
  voicePack: { id: string; name: string; language: string } | null;
  wazePacks: WazePackInfo[];
  wazePacksStatus: WazePacksStatus;
  voicePackBusy: string | null;
  onSelectVoicePack: (id: string) => void;
}

const QUICK_ICONS: Record<string, LucideIcon> = {
  home: Home,
  work: Briefcase,
  transport: Plane,
};

export function ExplorePanel({
  reportsCount,
  reportsError = false,
  reportsLive = false,
  points,
  nearbyEnabled,
  nearbyUsers,
  nearbyError = false,
  nearbyStatus = 'connecting',
  onToggleNearby,
  userLocation,
  geoStatus,
  geoNotice,
  homePlace,
  workPlace,
  favorites,
  onLocate,
  onOpenSearch,
  onEditQuickPlace,
  onToggleFavorite,
  onSelectDestination,
  accountEmail,
  accountCanFetch = false,
  wazeFetchBusy = false,
  onFetchWaze,
  onOpenAuth,
  onSignOut,
  onOpenCharacters,
  voicePack,
  wazePacks,
  wazePacksStatus,
  voicePackBusy,
  onSelectVoicePack,
}: ExplorePanelProps) {
  const [filter, setFilter] = useState<'all' | Category>('all');

  const hour = new Date().getHours();
  const isEvening = hour >= 18 || hour < 6;
  const greeting = isEvening ? 'Bonsoir' : 'Bonjour';
  const GreetingIcon = isEvening ? Moon : Sun;

  const quickPlaces: Array<{ slot: QuickSlot | null; place: QuickPlace }> = [
    { slot: 'home', place: homePlace },
    { slot: 'work', place: workPlace },
    { slot: null, place: AIRPORT_PLACE },
  ];

  const favoriteIds = useMemo(
    () => new Set(favorites.map((place) => place.id)),
    [favorites],
  );

  const nearby = useMemo(() => {
    if (!userLocation) return [];
    const items = PLACES.filter(
      (place) => filter === 'all' || place.category === filter,
    ).map((place) => ({
      place,
      distance: placeDistance(place, userLocation),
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
  }, [filter, userLocation]);

  // Regroupe les voix Waze par langue (le français est déjà en tête).
  const wazePackGroups = useMemo(() => {
    const groups = new Map<string, WazePackInfo[]>();
    for (const pack of wazePacks) {
      const list = groups.get(pack.language) ?? [];
      list.push(pack);
      groups.set(pack.language, list);
    }
    return [...groups.entries()];
  }, [wazePacks]);

  const locating = geoStatus === 'idle' || geoStatus === 'requesting';
  const canRetry =
    geoStatus === 'denied' || geoStatus === 'timeout' || geoStatus === 'unavailable';
  const GeoIcon = geoStatus === 'denied' ? LocateOff : MapPin;
  const farFromParis = isFarFromParis(userLocation);
  const refreshLabel = userLocation ? 'Actualiser ma position' : 'Utiliser ma position réelle';
  const gpsQuality = getGpsQuality(userLocation?.accuracy);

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

      {!userLocation && (
        <div
          className={`geo-bar${locating ? '' : ' geo-bar--error'}`}
          role="status"
          aria-live="polite"
        >
          <span className="geo-bar__icon" aria-hidden="true">
            {locating ? (
              <LoaderCircle size={18} className="spin" />
            ) : (
              <GeoIcon size={18} />
            )}
          </span>
          <div className="geo-bar__text">
            {locating ? (
              <strong>Recherche de votre position…</strong>
            ) : (
              <>
                <strong>Position indisponible</strong>
                <span>
                  {geoNotice ?? 'Activez la localisation pour partir de votre position réelle.'}
                </span>
              </>
            )}
          </div>
          {canRetry && (
            <button type="button" className="geo-bar__btn" onClick={() => onLocate(true)}>
              Réessayer
            </button>
          )}
        </div>
      )}

      {userLocation && geoNotice && (
        <div className="geo-bar geo-bar--error" role="status" aria-live="polite">
          <span className="geo-bar__icon" aria-hidden="true">
            <LocateOff size={18} />
          </span>
          <div className="geo-bar__text">
            <strong>Position GPS interrompue</strong>
            <span>{geoNotice} Dernière position connue affichée.</span>
          </div>
          <button type="button" className="geo-bar__btn" onClick={() => onLocate(true)}>
            Réessayer
          </button>
        </div>
      )}

      {userLocation && gpsQuality?.level === 'poor' && (
        <div className="geo-bar geo-bar--error" role="status" aria-live="polite">
          <span className="geo-bar__icon" aria-hidden="true">
            <TriangleAlert size={18} />
          </span>
          <div className="geo-bar__text">
            <strong>Position GPS imprécise</strong>
            <span>{gpsQuality.message}</span>
          </div>
          <button type="button" className="geo-bar__btn" onClick={() => onLocate(true)}>
            Actualiser
          </button>
        </div>
      )}

      <div className="community-strip">
        <div className="community-strip__text">
          <strong>
            {reportsError
              ? 'Signalements indisponibles'
              : reportsCount === 0
                ? 'Aucun signalement pour le moment'
                : `${reportsCount} ${reportsCount > 1 ? 'signalements' : 'signalement'} près de vous`}
          </strong>
          <span>
            <span className="live-dot" aria-hidden="true" />
            {reportsError
              ? 'Serveur injoignable'
              : reportsLive
                ? 'En direct · alertes de la communauté · valables 24 h'
                : 'Alertes de la communauté · valables 24 h'}
          </span>
        </div>
      </div>

      <div className="points-strip" aria-label="Vos points communauté">
        <span className="points-strip__icon" aria-hidden="true">
          <Star size={17} />
        </span>
        {accountEmail ? (
          <>
            <div className="points-strip__text">
              <strong>
                {points === null
                  ? 'Points indisponibles'
                  : `${points} ${points > 1 ? 'points' : 'point'} gagné${points > 1 ? 's' : ''}`}
              </strong>
              <span>+10 par signalement · +2 par confirmation</span>
              <span className="points-strip__account">
                {accountEmail} ·{' '}
                <button type="button" className="points-strip__link" onClick={onSignOut}>
                  Se déconnecter
                </button>
              </span>
            </div>
            <button
              type="button"
              className="btn btn--soft btn--sm points-strip__cta"
              onClick={onOpenCharacters}
            >
              Personnages
            </button>
          </>
        ) : (
          <>
            <div className="points-strip__text">
              <strong>Créez un compte pour gagner des points</strong>
              <span>+10 par signalement · +2 par confirmation</span>
            </div>
            <button type="button" className="btn btn--soft btn--sm points-strip__cta" onClick={onOpenAuth}>
              Se connecter
            </button>
          </>
        )}
      </div>

      <div className={`nearby-people${nearbyEnabled ? '' : ' is-off'}`}>
        <div className="nearby-people__head">
          <span className="nearby-people__icon" aria-hidden="true">
            <Users size={18} />
          </span>
          <div className="nearby-people__text">
            <strong>Personnes à proximité</strong>
            <span>
              {!nearbyEnabled
                ? 'Désactivé : vous n’êtes plus visible'
                : !userLocation
                  ? 'Activez la localisation pour voir les personnes autour de vous'
                  : nearbyError
                    ? 'Serveur injoignable'
                    : nearbyUsers.length === 0
                      ? nearbyStatus === 'connecting'
                        ? 'Connexion en direct…'
                        : 'En direct · personne d’autre visible pour le moment'
                      : `${nearbyUsers.length} ${nearbyUsers.length > 1 ? 'personnes' : 'personne'} autour de vous · en direct`}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={nearbyEnabled}
            aria-label={nearbyEnabled ? 'Désactiver les personnes à proximité' : 'Activer les personnes à proximité'}
            className={`switch${nearbyEnabled ? ' is-on' : ''}`}
            onClick={onToggleNearby}
          >
            <span className="switch__thumb" aria-hidden="true" />
          </button>
        </div>
        {nearbyEnabled && userLocation && nearbyUsers.length > 0 && (
          <ul className="nearby-people__list">
            {nearbyUsers.slice(0, 3).map((user) => (
              <li key={user.id}>
                <MoodAvatar mood={user.mood} size={24} />
                <span>{MOOD_MAP[user.mood].label}</span>
                <small>{formatDistance(user.distanceMeters)}</small>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="voice-pack">
        <div className="voice-pack__head">
          <span className="voice-pack__icon" aria-hidden="true">
            <Volume2 size={18} />
          </span>
          <div className="voice-pack__text">
            <strong>Voix de navigation</strong>
            <span>
              {voicePackBusy
                ? 'Chargement de la voix…'
                : voicePack
                  ? `Waze · ${voicePack.name}`
                  : wazePacksStatus === 'error'
                    ? 'Voix GoodNy · voix Waze indisponibles'
                    : 'Voix GoodNy ou voix Waze'}
            </span>
          </div>
        </div>
        <select
          className="voice-pack__select"
          aria-label="Choisir la voix de navigation"
          value={voicePack?.id ?? ''}
          onChange={(event) => onSelectVoicePack(event.target.value)}
          disabled={voicePackBusy !== null}
        >
          <option value="">Voix GoodNy (français)</option>
          {wazePacksStatus === 'loading' && (
            <option value="__loading" disabled>
              Chargement des voix Waze…
            </option>
          )}
          {wazePackGroups.map(([language, list]) => (
            <optgroup key={language} label={languageLabel(language)}>
              {list.map((pack) => (
                <option key={pack.id} value={pack.id}>
                  {pack.name}
                  {pack.official ? ' · officiel' : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {accountCanFetch && onFetchWaze && (
        <section className="explore-section" aria-labelledby="settings-title">
          <div className="section-head">
            <h2 id="settings-title">
              <Settings size={15} aria-hidden="true" /> Paramètres
            </h2>
          </div>
          <div className="fetch-card">
            <div className="fetch-card__text">
              <strong>Alertes et trafic Waze</strong>
              <span>Force un rafraîchissement de toute la France.</span>
            </div>
            <button
              type="button"
              className="btn btn--soft btn--sm fetch-card__btn"
              onClick={onFetchWaze}
              disabled={wazeFetchBusy}
            >
              <RefreshCw size={14} className={wazeFetchBusy ? 'spin' : undefined} aria-hidden="true" />
              {wazeFetchBusy ? 'Fetch…' : 'Fetch'}
            </button>
          </div>
        </section>
      )}

      <section className="explore-section" aria-labelledby="quick-title">
        <div className="section-head">
          <h2 id="quick-title">Vos raccourcis</h2>
        </div>
        <div className="quick-grid">
          {quickPlaces.map(({ slot, place }) => {
            const Icon = QUICK_ICONS[place.category] ?? Plane;
            return (
              <div key={slot ?? place.id} className="quick-tile-wrap">
                <button
                  type="button"
                  className="quick-tile"
                  onClick={() => onSelectDestination(place)}
                  title={`${place.name} · ${place.address}`}
                >
                  <span
                    className={`quick-tile__icon quick-tile__icon--${place.category}`}
                    aria-hidden="true"
                  >
                    <Icon size={19} />
                  </span>
                  <span className="quick-tile__name">{place.name}</span>
                  <span className="quick-tile__sub">{place.shortLabel}</span>
                  {!slot && (
                    <ArrowUpRight className="quick-tile__arrow" size={15} aria-hidden="true" />
                  )}
                </button>
                {slot && (
                  <button
                    type="button"
                    className="quick-tile__edit"
                    onClick={() => onEditQuickPlace(slot)}
                    aria-label={slot === 'home' ? 'Modifier le domicile' : 'Modifier le travail'}
                    title={slot === 'home' ? 'Modifier le domicile' : 'Modifier le travail'}
                  >
                    <Pencil size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="explore-section" aria-labelledby="favorites-title">
        <div className="section-head">
          <h2 id="favorites-title">
            <Star size={15} aria-hidden="true" /> Lieux favoris
          </h2>
          <span className="section-count">
            {favorites.length > 0 ? `${favorites.length} sur cet appareil` : 'Sur cet appareil'}
          </span>
        </div>
        {favorites.length > 0 ? (
          <div className="nearby-card">
            {favorites.map((place) => (
              <PlaceRow
                key={place.id}
                place={place}
                origin={userLocation}
                favorite
                onToggleFavorite={onToggleFavorite}
                onClick={onSelectDestination}
              />
            ))}
          </div>
        ) : (
          <div className="favorites-empty">
            <span className="favorites-empty__icon" aria-hidden="true">
              <Star size={18} />
            </span>
            <p>Touchez l’étoile d’un lieu pour le garder ici, sur cet appareil.</p>
          </div>
        )}
      </section>

      <section className="explore-section" aria-labelledby="nearby-title">
        <div className="section-head">
          <h2 id="nearby-title">À proximité</h2>
          <button
            type="button"
            className={`section-count geo-refresh${
              userLocation ? ` is-live is-${gpsQuality?.level ?? 'unknown'}` : ''
            }`}
            onClick={() => onLocate(true)}
            title={
              userLocation
                ? gpsQuality
                  ? `GPS ${gpsQuality.label.toLowerCase()}, précision ${gpsQuality.detail} — actualiser`
                  : 'GPS en direct — actualiser'
                : refreshLabel
            }
          >
            {userLocation ? (
              <>
                <span className="live-dot" aria-hidden="true" />
                {gpsQuality ? `GPS ${gpsQuality.label.toLowerCase()} · ${gpsQuality.detail}` : 'GPS en direct'}
              </>
            ) : locating ? (
              <LoaderCircle size={13} className="spin" aria-hidden="true" />
            ) : (
              <LocateFixed size={13} aria-hidden="true" />
            )}
            {!userLocation && (locating ? 'Recherche…' : 'Me localiser')}
          </button>
        </div>

        {!userLocation ? (
          <div className="nearby-empty">
            <span className="nearby-empty__icon" aria-hidden="true">
              <LocateOff size={22} />
            </span>
            <strong>Localisez-vous pour voir les lieux à proximité</strong>
            <p>
              GoodNy a besoin de votre position pour calculer les distances et proposer des lieux
              autour de vous.
            </p>
            {canRetry && (
              <button type="button" className="btn btn--soft btn--sm" onClick={() => onLocate(true)}>
                Réessayer
              </button>
            )}
          </div>
        ) : farFromParis ? (
          <div className="nearby-empty">
            <span className="nearby-empty__icon" aria-hidden="true">
              <MapPin size={22} />
            </span>
            <strong>Vous êtes loin de Paris</strong>
            <p>
              Les lieux intégrés à GoodNy sont à Paris. Cherchez un lieu ou une adresse autour de
              vous.
            </p>
            <button type="button" className="btn btn--soft btn--sm" onClick={onOpenSearch}>
              Rechercher autour de moi
            </button>
          </div>
        ) : (
          <>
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
                  favorite={favoriteIds.has(place.id)}
                  onToggleFavorite={onToggleFavorite}
                  onClick={onSelectDestination}
                />
              ))}
            </div>
          </>
        )}
      </section>

      <p className="panel-footnote">
        Signalements de la communauté · Itinéraires Géoplateforme · alertes et trafic Waze
      </p>
    </div>
  );
}
