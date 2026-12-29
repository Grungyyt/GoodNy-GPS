import type { VoiceCueKey, VoiceManifest, VoiceManifestEntry } from '../types';
import type { VoicePack } from './wazeVoice';

/** Dossier des WAV et du manifeste, relatif à la base Vite (utile sur GitHub Pages). */
export const AUDIO_BASE_URL = `${import.meta.env.BASE_URL}audio/`;

/**
 * Version des annonces vocales, ajoutée en paramètre d'URL pour que les navigateurs
 * ne rejouent pas un ancien WAV mis en cache sous le même nom de fichier.
 * À incrémenter quand les WAV ou le manifeste changent.
 */
const AUDIO_VERSION = '2';

/** URL versionnée d'un fichier du dossier audio/. */
function audioUrl(file: string): string {
  return `${AUDIO_BASE_URL}${file}?v=${AUDIO_VERSION}`;
}

let manifestPromise: Promise<VoiceManifest> | null = null;

function isManifestEntry(value: unknown): value is VoiceManifestEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.file === 'string' &&
    /^[A-Za-z0-9._-]+$/.test(entry.file) &&
    entry.file.toLowerCase().endsWith('.wav') &&
    typeof entry.text === 'string' &&
    entry.text.trim().length > 0
  );
}

/** Charge et valide audio/manifest.json une seule fois. */
export function loadVoiceManifest(): Promise<VoiceManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch(audioUrl('manifest.json'))
      .then((response) => {
        if (!response.ok) throw new Error(`Manifeste vocal indisponible (${response.status})`);
        return response.json() as Promise<unknown>;
      })
      .then((raw) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          throw new Error('Manifeste vocal invalide');
        }
        const manifest: VoiceManifest = {};
        for (const [key, entry] of Object.entries(raw as Record<string, unknown>)) {
          if (isManifestEntry(entry)) manifest[key] = entry;
        }
        return manifest;
      })
      .catch((error) => {
        manifestPromise = null;
        throw error;
      });
  }
  return manifestPromise;
}

/** Précharge le manifeste sans bloquer l'interface ; une erreur laisse la voix silencieuse. */
export function preloadVoiceManifest(): void {
  if (typeof window === 'undefined') return;
  void loadVoiceManifest().catch((error) => {
    console.warn('GoodNy : voix indisponible.', error);
  });
}

/**
 * Lecteur des annonces WAV de GoodNy.
 * Un seul élément Audio est réutilisé ; une nouvelle séquence remplace la précédente.
 */
export class VoiceGuide {
  private audio: HTMLAudioElement | null = null;
  private runId = 0;
  private cancelCurrent: (() => void) | null = null;
  private queue: VoiceCueKey[] = [];
  private playing = false;
  /** Voix Waze active ; null : voix GoodNy (WAV Piper). */
  private pack: VoicePack | null = null;

  private getAudio(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'auto';
    }
    return this.audio;
  }

  /** Joue les phrases dans l'ordre, en remplaçant toute annonce en cours. */
  playSequence(keys: VoiceCueKey[]): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined' || keys.length === 0) return;
    this.stop();
    this.queue = [...keys];
    void this.run(this.runId);
  }

  /** Ajoute des phrases après l'annonce en cours, sans la couper. */
  enqueue(keys: VoiceCueKey[]): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined' || keys.length === 0) return;
    this.queue.push(...keys);
    if (!this.playing) void this.run(this.runId);
  }

  /** Change la voix active (null : voix GoodNy) et coupe l'annonce en cours. */
  setVoicePack(pack: VoicePack | null): void {
    this.stop();
    if (this.pack && this.pack !== pack) this.pack.dispose();
    this.pack = pack;
  }

  /** Coupe l'annonce en cours et vide la file. */
  stop(): void {
    this.playing = false;
    this.queue = [];
    this.runId += 1;
    const cancel = this.cancelCurrent;
    this.cancelCurrent = null;
    cancel?.();
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
    }
  }

  private async run(runId: number): Promise<void> {
    if (this.playing) return;
    this.playing = true;
    try {
      let manifest: VoiceManifest;
      try {
        manifest = await loadVoiceManifest();
      } catch (error) {
        console.warn('GoodNy : voix indisponible.', error);
        if (runId === this.runId) this.queue = [];
        return;
      }
      while (runId === this.runId && this.queue.length > 0) {
        const key = this.queue.shift()!;
        const wazeUrls = this.pack ? this.pack.resolve(key) : null;
        if (wazeUrls === null) {
          // Phrase absente du pack Waze : repli sur la voix GoodNy.
          const entry = manifest[key];
          if (!entry) continue;
          await this.playUrl(audioUrl(entry.file), runId);
        } else {
          for (const url of wazeUrls) {
            if (runId !== this.runId) return;
            await this.playUrl(url, runId);
          }
        }
      }
    } finally {
      if (runId === this.runId) this.playing = false;
    }
  }

  private playUrl(url: string, runId: number): Promise<void> {
    return new Promise((resolve) => {
      if (runId !== this.runId) {
        resolve();
        return;
      }
      const audio = this.getAudio();
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        if (this.cancelCurrent === finish) this.cancelCurrent = null;
        resolve();
      };
      this.cancelCurrent = finish;
      audio.onended = finish;
      audio.onerror = finish;
      audio.src = url;
      try {
        const promise = audio.play();
        if (promise && typeof promise.catch === 'function') promise.catch(finish);
      } catch {
        finish();
      }
    });
  }
}

/** Instance partagée par l'application. */
export const voiceGuide = new VoiceGuide();
