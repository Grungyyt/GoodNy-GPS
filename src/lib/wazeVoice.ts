import type { VoiceCueKey } from '../types';
import { apiUrl } from './reportsApi';

/**
 * Voix Waze issues du dépôt communautaire pipeeeeees/waze-voicepack-links.
 * La liste des packs vient du JSON du dépôt (GitHub raw autorise CORS).
 * Les packs .tar.gz sont relayés par l'API GoodNy (Waze n'envoie pas CORS),
 * décompressés dans le navigateur puis lus comme des Blob audio.
 */

export const WAZE_PACKS_URL =
  'https://raw.githubusercontent.com/pipeeeeees/waze-voicepack-links/main/helper_files/waze_vps.json';

const UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export type WazePacksStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface WazePackInfo {
  id: string;
  name: string;
  language: string;
  official: boolean;
  source: 'official' | 'community';
}

/** Pack chargé : résout chaque annonce GoodNy vers des URL audio. */
export interface VoicePack {
  id: string;
  name: string;
  language: string;
  /**
   * null : phrase absente du pack, utiliser la voix GoodNy.
   * [] : ne rien dire (distances : le bandeau affiche la distance).
   */
  resolve(cue: VoiceCueKey): string[] | null;
  dispose(): void;
}

const LANGUAGE_LABELS: Record<string, string> = {
  French: 'Français',
  English: 'Anglais',
  Spanish: 'Espagnol',
  German: 'Allemand',
  Italian: 'Italien',
  Dutch: 'Néerlandais',
  Polish: 'Polonais',
  Czech: 'Tchèque',
  Greek: 'Grec',
  Korean: 'Coréen',
  Latvian: 'Letton',
  Filipino: 'Filipino',
  Azerbaijani: 'Azerbaïdjanais',
  Hakka: 'Hakka',
  Horn: 'Horn',
  Singlish: 'Singlish',
  Surinamese: 'Sranan',
};

export function languageLabel(language: string): string {
  return LANGUAGE_LABELS[language] ?? (language || 'Autre');
}

function parsePacks(raw: unknown): WazePackInfo[] {
  if (!raw || typeof raw !== 'object') return [];
  const data = raw as Record<string, unknown>;
  const packs: WazePackInfo[] = [];
  const seen = new Set<string>();
  const sources: Array<[string, WazePackInfo['source']]> = [
    ['Official Voicepacks', 'official'],
    ['Community Voicepacks', 'community'],
  ];
  for (const [key, source] of sources) {
    const list = data[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      if (typeof entry.uuid !== 'string' || !UUID_PATTERN.test(entry.uuid)) continue;
      if (typeof entry.name !== 'string' || !entry.name.trim()) continue;
      const lower = entry.uuid.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      packs.push({
        id: entry.uuid,
        name: entry.name.trim(),
        language:
          typeof entry.language === 'string' && entry.language.trim()
            ? entry.language.trim()
            : 'Other',
        official: source === 'official',
        source,
      });
    }
  }
  const rank = (language: string) => (language === 'French' ? 0 : 1);
  packs.sort(
    (a, b) =>
      rank(a.language) - rank(b.language) ||
      Number(b.official) - Number(a.official) ||
      languageLabel(a.language).localeCompare(languageLabel(b.language), 'fr') ||
      a.name.localeCompare(b.name, 'fr'),
  );
  return packs;
}

/** Charge la liste des voix du dépôt waze-voicepack-links. */
export async function fetchWazePacks(signal?: AbortSignal): Promise<WazePackInfo[]> {
  const response = await fetch(WAZE_PACKS_URL, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Liste des voix Waze indisponible (${response.status}).`);
  return parsePacks(await response.json());
}

const decoder = new TextDecoder();

function readTarText(header: Uint8Array, start: number, length: number): string {
  const slice = header.subarray(start, start + length);
  const end = slice.indexOf(0);
  return decoder.decode(end === -1 ? slice : slice.slice(0, end)).trim();
}

/** Extrait les fichiers .mp3 d'une archive tar (format USTAR simple). */
function parseTarMp3(data: Uint8Array): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  let offset = 0;
  while (offset + 512 <= data.length) {
    const header = data.subarray(offset, offset + 512);
    let empty = true;
    for (let i = 0; i < 512; i += 1) {
      if (header[i] !== 0) {
        empty = false;
        break;
      }
    }
    if (empty) break;
    const rawName = readTarText(header, 0, 100);
    const prefix = readTarText(header, 345, 155);
    const name = prefix ? `${prefix}/${rawName}` : rawName;
    const rawSize = readTarText(header, 124, 12);
    const size = Number.parseInt(rawSize || '0', 8) || 0;
    const type = header[156];
    offset += 512;
    if ((type === 0 || type === 48) && name.toLowerCase().endsWith('.mp3') && size > 0) {
      const base = name.split('/').pop()?.toLowerCase() ?? '';
      if (base && offset + size <= data.length) {
        files.set(base, data.slice(offset, offset + size));
      }
    }
    offset += Math.ceil(size / 512) * 512;
  }
  return files;
}

async function gunzip(buffer: ArrayBuffer): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Voix Waze non prises en charge par ce navigateur.');
  }
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Correspondance entre les annonces GoodNy et les fichiers MP3 Waze.
 * Les distances ne sont pas dites en Waze : le bandeau GoodNy affiche la distance.
 */
const CUE_FILES: Partial<Record<VoiceCueKey, string[]>> = {
  maneuver_right: ['turnright.mp3'],
  maneuver_left: ['turnleft.mp3'],
  maneuver_slight_right: ['keepright.mp3'],
  maneuver_slight_left: ['keepleft.mp3'],
  maneuver_straight: ['straight.mp3'],
  maneuver_uturn: ['uturn.mp3'],
  maneuver_exit: ['exitright.mp3', 'exitleft.mp3'],
  maneuver_roundabout_1: ['roundabout.mp3', 'first.mp3'],
  maneuver_roundabout_2: ['roundabout.mp3', 'second.mp3'],
  maneuver_roundabout_3: ['roundabout.mp3', 'third.mp3'],
  maneuver_roundabout_4: ['roundabout.mp3', 'fourth.mp3'],
  maneuver_roundabout_5: ['roundabout.mp3', 'fifth.mp3'],
  maneuver_roundabout_6: ['roundabout.mp3', 'sixth.mp3'],
  alert_traffic: ['approachtraffic.mp3'],
  alert_accident: ['approachaccident.mp3'],
  alert_danger: ['approachhazard.mp3'],
  alert_police: ['police.mp3'],
  alert_road_closed: ['approachhazard.mp3'],
  trip_start: ['startdrive1.mp3'],
  trip_arrived: ['arrive.mp3'],
};

/** Télécharge, décompresse et prépare un pack Waze pour la lecture. */
export async function loadWazeVoicePack(
  info: Pick<WazePackInfo, 'id' | 'name' | 'language'>,
  signal?: AbortSignal,
): Promise<VoicePack> {
  const response = await fetch(`${apiUrl('/voicepacks/waze')}/${encodeURIComponent(info.id)}`, {
    signal,
    headers: { Accept: 'application/gzip, application/octet-stream' },
  });
  if (!response.ok) {
    let message = '';
    try {
      const data = (await response.json()) as { error?: unknown };
      if (typeof data.error === 'string') message = data.error;
    } catch {
      // Réponse non JSON : message générique ci-dessous.
    }
    throw new Error(message || `Voix Waze indisponible (${response.status}).`);
  }
  const files = parseTarMp3(await gunzip(await response.arrayBuffer()));
  if (files.size === 0) throw new Error('Ce pack de voix Waze est vide ou illisible.');

  const urlsByFile = new Map<string, string>();
  const urls: string[] = [];
  for (const [name, bytes] of files) {
    const buffer = bytes.slice().buffer as ArrayBuffer;
    const url = URL.createObjectURL(new Blob([buffer], { type: 'audio/mpeg' }));
    urlsByFile.set(name, url);
    urls.push(url);
  }
  return {
    id: info.id,
    name: info.name,
    language: info.language,
    resolve(cue) {
      if (cue.startsWith('distance_')) return [];
      const candidates = CUE_FILES[cue];
      if (!candidates) return null;
      const found: string[] = [];
      for (const file of candidates) {
        const url = urlsByFile.get(file);
        if (url) found.push(url);
      }
      return found.length > 0 ? found : null;
    },
    dispose() {
      for (const url of urls) URL.revokeObjectURL(url);
    },
  };
}
