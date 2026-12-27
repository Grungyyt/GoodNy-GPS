import type { CommunityReport, MoodId, Place } from '../types';
import { parseMood } from '../brand/moods';
import { CATEGORY_LABELS } from '../data/places';
import { REPORT_TYPE_MAP, SEED_REPORTS } from '../data/reports';

const KEYS = {
  recents: 'goodny.recents.v1',
  mood: 'goodny.mood.v1',
  reportsAdded: 'goodny.reports.added.v1',
  reportConfirms: 'goodny.reports.confirms.v1',
  reportsConfirmed: 'goodny.reports.confirmed.v1',
} as const;

export const MAX_RECENTS = 5;

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage indisponible (navigation privée, quota) : l'app reste fonctionnelle.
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
    p.category in CATEGORY_LABELS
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

export function loadMood(): MoodId | null {
  return parseMood(readStorage<unknown>(KEYS.mood, null));
}

export function saveMood(mood: MoodId): void {
  writeStorage(KEYS.mood, mood);
}

function isStoredReport(value: unknown): value is CommunityReport {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.type === 'string' &&
    r.type in REPORT_TYPE_MAP &&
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
  const confirmsRaw = readStorage<unknown>(KEYS.reportConfirms, {});
  const confirms: Record<string, number> =
    confirmsRaw && typeof confirmsRaw === 'object' && !Array.isArray(confirmsRaw)
      ? (confirmsRaw as Record<string, number>)
      : {};

  const added = Array.isArray(addedRaw)
    ? addedRaw.filter(isStoredReport).map((r) => ({
        ...r,
        userAdded: true,
        createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
        minutesAgo: 0,
      }))
    : [];

  const seeds = SEED_REPORTS.map((seed) => {
    const extra = Math.max(0, Math.floor(Number(confirms[seed.id]) || 0));
    return { ...seed, confirmations: seed.confirmations + extra };
  });

  return [...added, ...seeds];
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
  const added = reports.filter((r) => r.userAdded);
  const confirms: Record<string, number> = {};
  for (const seed of SEED_REPORTS) {
    const found = reports.find((r) => r.id === seed.id);
    if (found) {
      confirms[seed.id] = Math.max(0, Math.round(found.confirmations - seed.confirmations));
    }
  }
  writeStorage(KEYS.reportsAdded, added);
  writeStorage(KEYS.reportConfirms, confirms);
}
