import { apiUrl, ReportsApiError } from './reportsApi';
import { randomUuid } from './uuid';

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

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
  } catch {
    // Réponse non JSON : message générique ci-dessous.
  }
  return `Erreur du serveur (${response.status}).`;
}

function toPoints(raw: {
  userId?: unknown;
  points?: unknown;
  updatedAt?: unknown;
}): PlayerPoints {
  const points = Number(raw.points);
  return {
    userId: typeof raw.userId === 'string' ? raw.userId : '',
    points: Number.isFinite(points) && points > 0 ? Math.floor(points) : 0,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

/** Lit le total de points du compte connecté. */
export async function fetchPoints(token: string): Promise<PlayerPoints> {
  const response = await fetch(apiUrl('/points/me'), {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  return toPoints((await response.json()) as Record<string, unknown>);
}

/**
 * Demande au serveur de créditer les points d'une action accomplie, pour le
 * compte connecté. Chaque appel porte un identifiant d'événement unique.
 */
export async function earnPoints(token: string, action: PointAction): Promise<PointsEarnResult> {
  const eventId = `evt-${randomUuid()}`;
  const response = await fetch(apiUrl('/points/me/earn'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, eventId }),
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as Record<string, unknown>;
  const awarded = Number(data.awarded);
  return {
    ...toPoints(data),
    awarded: Number.isFinite(awarded) && awarded > 0 ? Math.floor(awarded) : 0,
    capped: data.capped === true,
  };
}

export interface CharacterState {
  points: number;
  updatedAt: string | null;
  /** Personnages achetés avec des points (les gratuits ne sont pas listés). */
  purchased: string[];
  /** Personnage équipé sur le compte, ou null. */
  equipped: string | null;
}

function toCharacterState(raw: Record<string, unknown>): CharacterState {
  return {
    ...toPoints(raw),
    purchased: Array.isArray(raw.purchased)
      ? raw.purchased.filter((item): item is string => typeof item === 'string')
      : [],
    equipped: typeof raw.equipped === 'string' ? raw.equipped : null,
  };
}

/** Lit les points, les personnages achetés et le personnage équipé du compte. */
export async function fetchCharacters(token: string): Promise<CharacterState> {
  const response = await fetch(apiUrl('/characters/me'), {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  return toCharacterState((await response.json()) as Record<string, unknown>);
}

/** Achète un personnage avec les points du compte ; le serveur l'équipe ensuite. */
export async function buyCharacter(
  token: string,
  characterId: string,
): Promise<CharacterState> {
  const response = await fetch(apiUrl(`/characters/${encodeURIComponent(characterId)}/buy`), {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  return toCharacterState((await response.json()) as Record<string, unknown>);
}

/** Équipe un personnage gratuit ou déjà acheté sur le compte. */
export async function equipCharacter(
  token: string,
  characterId: string,
): Promise<CharacterState> {
  const response = await fetch(apiUrl(`/characters/${encodeURIComponent(characterId)}/equip`), {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  return toCharacterState((await response.json()) as Record<string, unknown>);
}
