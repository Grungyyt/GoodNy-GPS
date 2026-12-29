import { apiUrl, ReportsApiError } from './reportsApi';

export type PointAction = 'report_created' | 'report_confirmed';

export interface PlayerPoints {
  userId: string;
  points: number;
  updatedAt: string | null;
}

export interface PointsEarnResult extends PlayerPoints {
  /** Points réellement crédités par le serveur (0 si déjà compté ou plafond atteint). */
  awarded: number;
  /** Vrai si le plafond de gains sur 24 h pour cette action est atteint. */
  capped: boolean;
}

/** Barème affiché dans l'app (le serveur reste la seule source de vérité). */
export const POINT_RULES: ReadonlyArray<{
  action: PointAction;
  label: string;
  points: number;
}> = [
  { action: 'report_created', label: 'Créer un signalement', points: 10 },
  { action: 'report_confirmed', label: 'Confirmer un signalement', points: 2 },
];

const POINTS_USER_KEY = 'goodny.points.user.v1';
const USER_ID_PATTERN = /^user-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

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
 * Identifiant anonyme de l'appareil pour les points communauté. Aucun compte :
 * il est créé sur l'appareil et réutilisé entre les sessions.
 */
export function getPointsUserId(): string {
  try {
    const existing = window.localStorage.getItem(POINTS_USER_KEY);
    if (existing && USER_ID_PATTERN.test(existing)) return existing;
  } catch {
    // Stockage indisponible : l'identifiant reste valable pour la session.
  }
  const id = `user-${randomUuid()}`;
  try {
    window.localStorage.setItem(POINTS_USER_KEY, id);
  } catch {
    // Stockage indisponible : l'identifiant reste valable pour la session.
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

/** Lit le total de points de l'appareil. */
export async function fetchPoints(): Promise<PlayerPoints> {
  const userId = getPointsUserId();
  const response = await fetch(apiUrl(`/points/${encodeURIComponent(userId)}`), {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as {
    userId?: unknown;
    points?: unknown;
    updatedAt?: unknown;
  };
  const points = Number(data.points);
  return {
    userId: typeof data.userId === 'string' ? data.userId : userId,
    points: Number.isFinite(points) && points > 0 ? Math.floor(points) : 0,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  };
}

/**
 * Demande au serveur de créditer les points d'une action accomplie.
 * Chaque appel porte un identifiant d'événement unique pour éviter un double gain.
 */
export async function earnPoints(action: PointAction): Promise<PointsEarnResult> {
  const userId = getPointsUserId();
  const eventId = `evt-${randomUuid()}`;
  const response = await fetch(apiUrl(`/points/${encodeURIComponent(userId)}/earn`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ action, eventId }),
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as {
    userId?: unknown;
    points?: unknown;
    updatedAt?: unknown;
    awarded?: unknown;
    capped?: unknown;
  };
  const points = Number(data.points);
  const awarded = Number(data.awarded);
  return {
    userId: typeof data.userId === 'string' ? data.userId : userId,
    points: Number.isFinite(points) && points > 0 ? Math.floor(points) : 0,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
    awarded: Number.isFinite(awarded) && awarded > 0 ? Math.floor(awarded) : 0,
    capped: data.capped === true,
  };
}
