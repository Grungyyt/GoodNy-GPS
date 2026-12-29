import { apiUrl, ReportsApiError } from './reportsApi';

export type AccountProvider = 'vth' | 'google';

export interface Account {
  id: string;
  email: string;
  displayName: string;
  provider: AccountProvider;
  createdAt: string;
}

export interface AuthSession {
  account: Account;
  token: string;
}

const TOKEN_KEY = 'goodny.auth.token.v1';
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;
const GOOGLE_AUTH_PREFIX = 'https://accounts.google.com/';
const VTH_AUTH_PREFIX = 'https://auth.vth-mc.fr/authorize';

/** Jeton de session enregistré sur l'appareil (null si absent ou invalide). */
export function getAuthToken(): string | null {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    return token && TOKEN_PATTERN.test(token) ? token : null;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Stockage indisponible : la session reste active pour cette page.
  }
}

export function clearAuthToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Stockage indisponible : rien à effacer.
  }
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

function toAccount(raw: unknown): Account | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.id !== 'string' ||
    typeof value.email !== 'string' ||
    typeof value.createdAt !== 'string'
  ) {
    return null;
  }
  return {
    id: value.id,
    email: value.email,
    displayName: typeof value.displayName === 'string' && value.displayName ? value.displayName : value.email,
    provider: value.provider === 'google' ? 'google' : 'vth',
    createdAt: value.createdAt,
  };
}

async function readSession(response: Response): Promise<AuthSession> {
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as { account?: unknown; token?: unknown };
  const account = toAccount(data.account);
  const token = data.token;
  if (!account || typeof token !== 'string' || !TOKEN_PATTERN.test(token)) {
    throw new ReportsApiError('Réponse du serveur invalide.', 500);
  }
  return { account, token };
}

/** Crée un compte e-mail GoodNy (e-mail + mot de passe) et ouvre une session. */
export async function signUp(email: string, password: string): Promise<AuthSession> {
  const response = await fetch(apiUrl('/auth/signup'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return readSession(response);
}

/** Connexion à un compte e-mail GoodNy. */
export async function signIn(email: string, password: string): Promise<AuthSession> {
  const response = await fetch(apiUrl('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return readSession(response);
}

/** Compte associé au jeton de session (401 si le jeton a expiré). */
export async function fetchMe(token: string): Promise<Account> {
  const response = await fetch(apiUrl('/auth/me'), {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as { account?: unknown };
  const account = toAccount(data.account);
  if (!account) throw new ReportsApiError('Réponse du serveur invalide.', 500);
  return account;
}

/** Ferme la session sur le serveur (le jeton local est effacé par l'appelant). */
export async function logout(token: string): Promise<void> {
  const response = await fetch(apiUrl('/auth/logout'), {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (!response.ok && response.status !== 401) {
    throw new ReportsApiError(await readError(response), response.status);
  }
}

/** Demande l'URL Google de connexion. 503 si les clés Google ne sont pas configurées. */
export async function fetchGoogleAuthUrl(returnTo: string): Promise<string> {
  const params = new URLSearchParams({ returnTo });
  const response = await fetch(apiUrl(`/auth/google/start?${params.toString()}`), {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as { url?: unknown };
  if (typeof data.url !== 'string' || !data.url.startsWith(GOOGLE_AUTH_PREFIX)) {
    throw new ReportsApiError('Réponse Google invalide.', 502);
  }
  return data.url;
}

/** Demande l'URL VTH de connexion. 503 si les clés VTH ne sont pas configurées. */
export async function fetchVthAuthUrl(returnTo: string): Promise<string> {
  const params = new URLSearchParams({ returnTo });
  const response = await fetch(apiUrl(`/auth/vth/start?${params.toString()}`), {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as { url?: unknown };
  if (typeof data.url !== 'string' || !data.url.startsWith(VTH_AUTH_PREFIX)) {
    throw new ReportsApiError('Réponse VTH invalide.', 502);
  }
  return data.url;
}

/**
 * Relaie le retour Google ou VTH depuis le site vers l'API. Les callbacks
 * configurés chez les fournisseurs pointent sur le site
 * (`/auth/google/callback`, `/auth/vth/callback`) : la page statique renvoie
 * aussitôt vers le Worker, seul endroit où la clé privée est utilisée.
 */
export function forwardAuthCallback(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path !== '/auth/google/callback' && path !== '/auth/vth/callback') return false;
  try {
    window.location.replace(`${apiUrl(path)}${window.location.search}`);
    return true;
  } catch {
    return false;
  }
}

export interface AuthRedirect {
  token?: string;
  error?: string;
}

/**
 * Lit le retour de connexion (Google ou VTH) dans le fragment d'URL
 * (`#auth_token=…` ou `#auth_error=…`), puis retire ce fragment de l'adresse.
 */
export function consumeAuthRedirect(): AuthRedirect | null {
  const rawHash = window.location.hash.replace(/^#/, '');
  if (!rawHash) return null;
  const params = new URLSearchParams(rawHash);
  const token = params.get('auth_token');
  const error = params.get('auth_error');
  if (!token && !error) return null;
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    // Historique indisponible : le fragment reste sans effet sur l'app.
  }
  if (token && TOKEN_PATTERN.test(token)) return { token };
  if (error) return { error };
  return { error: 'google_invalid_token' };
}

/** Message affichable pour un code d'erreur de connexion renvoyé par l'API. */
export function authErrorMessage(code: string): string {
  switch (code) {
    case 'vth_denied':
      return 'Connexion VTH annulée.';
    case 'vth_state_invalid':
      return 'La connexion VTH a expiré. Réessayez.';
    case 'vth_code_invalid':
      return 'Code de connexion VTH invalide. Réessayez.';
    case 'vth_exchange_failed':
      return 'VTH n’a pas confirmé la connexion. Réessayez.';
    case 'vth_invalid_token':
      return 'Réponse VTH invalide. Réessayez.';
    case 'vth_user_failed':
      return 'Profil VTH indisponible. Réessayez.';
    case 'vth_invalid_user':
      return 'Réponse VTH invalide. Réessayez.';
    case 'vth_access_denied':
      return 'Votre accès GoodNy a été retiré dans votre compte VTH.';
    case 'vth_email_missing':
      return 'VTH n’a pas transmis d’adresse e-mail. Autorisez la permission e-mail pour GoodNy.';
    case 'vth_account_conflict':
      return 'Cet e-mail est déjà lié à un autre compte.';
    case 'vth_not_configured':
      return 'La connexion VTH n’est pas encore configurée. Utilisez un compte e-mail GoodNy.';
    case 'google_denied':
      return 'Connexion Google annulée.';
    case 'google_state_invalid':
      return 'La connexion Google a expiré. Réessayez.';
    case 'google_exchange_failed':
      return 'Google n’a pas confirmé la connexion. Réessayez.';
    case 'google_invalid_token':
      return 'Réponse Google invalide. Réessayez.';
    case 'google_email_unverified':
      return 'Votre adresse e-mail Google n’est pas vérifiée.';
    case 'google_account_conflict':
      return 'Cet e-mail est déjà lié à un autre compte Google.';
    case 'google_not_configured':
      return 'La connexion Google n’est pas encore configurée. Utilisez un compte e-mail GoodNy.';
    default:
      return 'Connexion Google impossible. Réessayez.';
  }
}
