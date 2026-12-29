import type { MoodId, NearbyUser } from '../types';
import { parseMood } from '../brand/moods';
import { apiUrl, ReportsApiError } from './reportsApi';

interface ApiPresence {
  id: string;
  mood: string;
  lat: number;
  lng: number;
  distanceMeters?: number;
  updatedAt?: string;
}

interface ApiPresenceList {
  presences?: ApiPresence[];
}

// Identifiant propre à chaque onglet : deux onglets du même navigateur sont
// deux présences distinctes et peuvent donc se voir entre eux.
const PRESENCE_ID_KEY = 'goodny.presence.tab-id.v2';
let fallbackPresenceId: string | null = null;

function randomUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Identifiant anonyme de présence, créé pour l'onglet et conservé tant que
 * celui-ci reste ouvert. Aucun compte n'est associé : il sert seulement au
 * serveur à remplacer la position précédente et à exclure la personne de sa
 * propre liste.
 */
export function getPresenceId(): string {
  try {
    const existing = window.sessionStorage.getItem(PRESENCE_ID_KEY);
    if (existing && /^presence-[0-9a-f-]{36}$/.test(existing)) return existing;
  } catch {
    // Stockage indisponible : on garde l'identifiant en mémoire.
  }
  const id = fallbackPresenceId ?? `presence-${randomUuid()}`;
  fallbackPresenceId = id;
  try {
    window.sessionStorage.setItem(PRESENCE_ID_KEY, id);
  } catch {
    // Stockage indisponible : l'identifiant reste valable pour l'onglet.
  }
  return id;
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
  } catch {
    // Réponse non JSON : message générique ci-dessous.
  }
  return `Erreur du serveur (${response.status}).`;
}

/** Envoie (ou renouvelle) la présence : humeur et position précise. */
export async function sendPresence(input: {
  id: string;
  mood: MoodId;
  lat: number;
  lng: number;
  accuracy?: number;
}): Promise<void> {
  const response = await fetch(apiUrl('/presence'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(input),
    keepalive: true,
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
}

/** Liste les personnes visibles autour de la position, sans sa propre présence. */
export async function fetchNearbyUsers(input: {
  id: string;
  lat: number;
  lng: number;
  radius?: number;
}): Promise<NearbyUser[]> {
  const params = new URLSearchParams({
    lat: String(input.lat),
    lng: String(input.lng),
    exclude: input.id,
  });
  if (input.radius !== undefined) params.set('radius', String(input.radius));
  const response = await fetch(apiUrl(`/presence?${params.toString()}`), {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as ApiPresenceList;
  const users: NearbyUser[] = [];
  for (const raw of data.presences ?? []) {
    const mood = parseMood(raw.mood);
    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    if (!mood || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    users.push({
      id: raw.id,
      mood,
      lat,
      lng,
      distanceMeters: Number.isFinite(raw.distanceMeters) ? Number(raw.distanceMeters) : 0,
      updatedAt: raw.updatedAt,
    });
  }
  return users;
}

/** Retire la présence du serveur (désactivation ou fermeture de l'app). */
export async function removePresence(id: string): Promise<void> {
  const response = await fetch(apiUrl(`/presence/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
    keepalive: true,
  });
  // 404 : la présence a déjà expiré, le résultat est le même.
  if (response.ok || response.status === 404) return;
  throw new ReportsApiError(await readError(response), response.status);
}
