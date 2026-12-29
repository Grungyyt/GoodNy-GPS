import type { CommunityReport, MoodId, Place, QuickPlace, QuickSlot, Theme } from '../types';
import { parseMood } from '../brand/moods';
import { CATEGORY_LABELS, DEFAULT_QUICK_PLACES } from '../data/places';
import { REPORT_TYPE_MAP } from '../data/reports';

const KEYS = {
  recents: 'goodny.recents.v1',
  mood: 'goodny.mood.v1',
  theme: 'goodny.theme.v1',
  quickHome: 'goodny.quick.home.v1',
  quickWork: 'goodny.quick.work.v1',
  favorites: 'goodny.favorites.v1',
  reportsAdded: 'goodny.reports.added.v1',
  reportsConfirmed: 'goodny.reports.confirmed.v1',
  reportPrompts: 'goodny.reports.prompts.v1',
  nearbyEnabled: 'goodny.nearby.enabled.v1',
  voicePack: 'goodny.voicepack.v1',
} as const;

/** Voix Waze choisie par la personne (null : voix GoodNy). */
export interface SavedVoicePack {
  id: string;
  name: string;
  language: string;
}

export function loadSavedVoicePack(): SavedVoicePack | null {
  const raw = readStorage<unknown>(KEYS.voicePack, null);
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.language !== 'string'
  ) {
    return null;
  }
  return { id: value.id, name: value.name, language: value.language };
}

export function saveSavedVoicePack(pack: SavedVoicePack | null): void {
  if (!pack) {
    try {
      window.localStorage.removeItem(KEYS.voicePack);
    } catch {
      // Stockage indisponible : on garde la voix GoodNy pour cette session.
    }
    return;
  }
  writeStorage(KEYS.voicePack, pack);
}

export const MAX_RECENTS = 5;
export const MAX_FAVORITES = 24;

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Stockage indisponible (navigation privée, quota) : l'app reste fonctionnelle.
    return false;
  }
}

function isPlaceLike(value: unknown): value is Place {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.address === 'string' &&
    typeof p.lat === 'number' &&
    Number.isFinite(p.lat) &&
    typeof p.lng === 'number' &&
    Number.isFinite(p.lng) &&
    typeof p.category === 'string' &&
    Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, p.category)
  );
}

export function loadRecents(): Place[] {
  const raw = readStorage<unknown>(KEYS.recents, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isPlaceLike).slice(0, MAX_RECENTS);
}

export function saveRecents(recents: Place[]): void {
  writeStorage(KEYS.recents, recents.slice(0, MAX_RECENTS));
}

function toStoredPlace(place: Place): Place {
  const stored: Place = {
    id: place.id,
    name: place.name,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    category: place.category,
  };
  if (place.keywords) stored.keywords = place.keywords;
  if (place.popular) stored.popular = true;
  if (place.source) stored.source = place.source;
  return stored;
}

function quickKey(slot: QuickSlot): string {
  return slot === 'home' ? KEYS.quickHome : KEYS.quickWork;
}

/** Domicile ou Travail enregistré localement, sinon l’adresse par défaut. */
export function loadQuickPlace(slot: QuickSlot): QuickPlace {
  const fallback = DEFAULT_QUICK_PLACES[slot];
  const raw = readStorage<unknown>(quickKey(slot), null);
  if (!isPlaceLike(raw)) return fallback;
  const shortLabelRaw = (raw as unknown as Record<string, unknown>).shortLabel;
  const shortLabel =
    typeof shortLabelRaw === 'string' && shortLabelRaw.trim().length > 0
      ? shortLabelRaw.trim()
      : raw.name;
  return {
    id: fallback.id,
    name: fallback.name,
    shortLabel,
    address: raw.address,
    lat: raw.lat,
    lng: raw.lng,
    category: fallback.category,
  };
}

export function saveQuickPlace(
  slot: QuickSlot,
  place: Place,
): { place: QuickPlace; persisted: boolean } {
  const fallback = DEFAULT_QUICK_PLACES[slot];
  const saved: QuickPlace = {
    id: fallback.id,
    name: fallback.name,
    shortLabel: place.name.trim() || place.address,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    category: fallback.category,
  };
  const persisted = writeStorage(quickKey(slot), saved);
  return { place: saved, persisted };
}

/** Lieux favoris enregistrés sur cet appareil (dédupliqués, 24 maximum). */
export function loadFavorites(): Place[] {
  const raw = readStorage<unknown>(KEYS.favorites, []);
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const favorites: Place[] = [];
  for (const item of raw) {
    if (!isPlaceLike(item) || seen.has(item.id)) continue;
    seen.add(item.id);
    favorites.push(toStoredPlace(item));
    if (favorites.length >= MAX_FAVORITES) break;
  }
  return favorites;
}

export function saveFavorites(favorites: Place[]): boolean {
  return writeStorage(KEYS.favorites, favorites.slice(0, MAX_FAVORITES).map(toStoredPlace));
}

export function loadMood(): MoodId | null {
  return parseMood(readStorage<unknown>(KEYS.mood, null));
}

export function saveMood(mood: MoodId): void {
  writeStorage(KEYS.mood, mood);
}

/** Thème choisi par l'utilisateur, ou null s'il suit le navigateur. */
export function loadTheme(): Theme | null {
  const raw = readStorage<unknown>(KEYS.theme, null);
  return raw === 'light' || raw === 'dark' ? raw : null;
}

export function saveTheme(theme: Theme): boolean {
  return writeStorage(KEYS.theme, theme);
}

function isStoredReport(value: unknown): value is CommunityReport {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.type === 'string' &&
    Object.prototype.hasOwnProperty.call(REPORT_TYPE_MAP, r.type) &&
    typeof r.lat === 'number' &&
    Number.isFinite(r.lat) &&
    typeof r.lng === 'number' &&
    Number.isFinite(r.lng) &&
    typeof r.area === 'string' &&
    typeof r.confirmations === 'number' &&
    Number.isFinite(r.confirmations)
  );
}

export function loadReports(): CommunityReport[] {
  const addedRaw = readStorage<unknown>(KEYS.reportsAdded, []);
  if (!Array.isArray(addedRaw)) return [];
  return addedRaw.filter(isStoredReport).map((r) => ({
    ...r,
    userAdded: true,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    minutesAgo: 0,
  }));
}

/** Identifiants des signalements déjà confirmés par l’utilisateur (idempotence). */
export function loadConfirmedIds(): Set<string> {
  const raw = readStorage<unknown>(KEYS.reportsConfirmed, []);
  if (!Array.isArray(raw)) return new Set();
  return new Set(raw.filter((id): id is string => typeof id === 'string'));
}

export function saveConfirmedIds(ids: Iterable<string>): void {
  writeStorage(KEYS.reportsConfirmed, [...ids]);
}

export function persistReports(reports: CommunityReport[]): void {
  writeStorage(
    KEYS.reportsAdded,
    reports.filter((r) => r.userAdded),
  );
}

/**
 * Signalements déjà traités par la question « Toujours là ? » sur cet appareil :
 * identifiant → date (ms) jusqu'à laquelle on ne redemande pas.
 */
export function loadReportPromptSnoozes(): Record<string, number> {
  const raw = readStorage<unknown>(KEYS.reportPrompts, {});
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const now = Date.now();
  const result: Record<string, number> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value) && value > now) {
      result[id] = value;
    }
  }
  return result;
}

export function saveReportPromptSnoozes(snoozes: Record<string, number>): void {
  writeStorage(KEYS.reportPrompts, snoozes);
}

/** Personnes à proximité : activé par défaut, désactivable et mémorisé sur l'appareil. */
export function loadNearbyEnabled(): boolean {
  return readStorage<unknown>(KEYS.nearbyEnabled, true) !== false;
}

export function saveNearbyEnabled(enabled: boolean): void {
  writeStorage(KEYS.nearbyEnabled, enabled);
}
