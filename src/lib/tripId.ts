/** Identifiant de trajet affiché dans l'URL pendant la navigation. */
const TRIP_ID_LENGTH = 20;
const TRIP_ID_PATTERN = /^[A-Za-z0-9]{20}$/;
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

/** Génère un identifiant alphanumérique de 20 caractères. */
export function generateTripId(): string {
  let id = '';
  for (const byte of randomBytes(TRIP_ID_LENGTH)) {
    id += ALPHABET[byte % ALPHABET.length];
  }
  return id;
}

export function isTripId(value: string): boolean {
  return TRIP_ID_PATTERN.test(value);
}

function normalizedBase(base: string): string {
  return base.endsWith('/') ? base : `${base}/`;
}

/** URL de navigation : /<id>/ en dev comme en production (domaine personnalisé). */
export function tripUrlFor(id: string): string {
  return `${normalizedBase(import.meta.env.BASE_URL)}${id}/`;
}

/** Extrait l'identifiant de trajet présent dans le chemin, ou null. */
export function extractTripIdFromPath(
  pathname: string,
  base: string = import.meta.env.BASE_URL,
): string | null {
  const prefix = normalizedBase(base);
  const rest = (pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname)
    .replace(/^\/+|\/+$/g, '');
  return isTripId(rest) ? rest : null;
}

/** Affiche l'identifiant dans l'URL sans ajouter d'entrée à l'historique. */
export function putTripInUrl(id: string): void {
  if (typeof window === 'undefined') return;
  const target = tripUrlFor(id);
  if (window.location.pathname !== target) {
    window.history.replaceState({ goodnyTripId: id }, '', target);
  }
}

/** Retire l'identifiant de trajet de l'URL et revient à la racine de l'app. */
export function clearTripFromUrl(): void {
  if (typeof window === 'undefined') return;
  const base = normalizedBase(import.meta.env.BASE_URL);
  if (window.location.pathname !== base) {
    window.history.replaceState(null, '', base);
  }
}
