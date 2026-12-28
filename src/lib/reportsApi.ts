import type { CommunityReport, ReportType } from '../types';

interface ApiReport {
  id: string;
  type: string;
  lat: number;
  lng: number;
  area: string;
  confirmations: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export class ReportsApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ReportsApiError';
    this.status = status;
  }
}

/**
 * Adresse du serveur de signalements.
 * En développement, `/api` est redirigé par Vite vers l'API locale (port 8787).
 * En production, VITE_REPORTS_API_URL est prioritaire, sinon le Worker public par défaut.
 */
const DEFAULT_PRODUCTION_API = 'https://goodny-gps-api-cyvq2o-preview.freebuff.site';
const CONFIGURED_BASE = (import.meta.env.VITE_REPORTS_API_URL as string | undefined)?.trim();
const API_BASE = (CONFIGURED_BASE || (import.meta.env.DEV ? '/api' : DEFAULT_PRODUCTION_API)).replace(/\/+$/, '');

function apiUrl(path: string): string {
  if (!API_BASE) {
    throw new ReportsApiError('Le serveur de signalements n’est pas configuré.', 0);
  }
  return `${API_BASE}${path}`;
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

function toCommunityReport(raw: ApiReport): CommunityReport {
  const created = Date.parse(raw.createdAt);
  return {
    id: raw.id,
    type: raw.type as ReportType,
    lat: Number(raw.lat),
    lng: Number(raw.lng),
    area: raw.area,
    confirmations: Number(raw.confirmations),
    minutesAgo: Number.isFinite(created)
      ? Math.max(0, Math.floor((Date.now() - created) / 60_000))
      : 0,
    createdAt: Number.isFinite(created) ? created : Date.now(),
    expiresAt: raw.expiresAt,
  };
}

function isActive(report: CommunityReport): boolean {
  return !report.expiresAt || Date.parse(report.expiresAt) > Date.now();
}

/** Liste les signalements actifs (le serveur exclut déjà ceux de plus de 24 h). */
export async function fetchReports(): Promise<CommunityReport[]> {
  const response = await fetch(apiUrl('/reports?limit=200'), {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as { reports?: ApiReport[] };
  return (data.reports ?? []).map(toCommunityReport).filter(isActive);
}

export interface CreateReportInput {
  type: ReportType;
  lat: number;
  lng: number;
  area: string;
}

export async function createReport(input: CreateReportInput): Promise<CommunityReport> {
  const response = await fetch(apiUrl('/reports'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as { report: ApiReport };
  return { ...toCommunityReport(data.report), userAdded: true };
}

export async function confirmReport(id: string): Promise<CommunityReport> {
  const response = await fetch(apiUrl(`/reports/${encodeURIComponent(id)}/confirm`), {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new ReportsApiError(await readError(response), response.status);
  }
  const data = (await response.json()) as { report: ApiReport };
  return toCommunityReport(data.report);
}

export async function deleteReport(id: string): Promise<void> {
  const response = await fetch(apiUrl(`/reports/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });
  // 404 : le signalement a déjà expiré ou été retiré, le résultat est le même.
  if (response.ok || response.status === 404) return;
  throw new ReportsApiError(await readError(response), response.status);
}
