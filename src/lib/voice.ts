import type { VoiceCueKey, VoiceManifest, VoiceManifestEntry } from '../types';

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
    void this.run(keys, this.runId);
  }

  /** Coupe l'annonce en cours et vide la file. */
  stop(): void {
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

  private async run(keys: VoiceCueKey[], runId: number): Promise<void> {
    let manifest: VoiceManifest;
    try {
      manifest = await loadVoiceManifest();
    } catch (error) {
      console.warn('GoodNy : voix indisponible.', error);
      return;
    }

    for (const key of keys) {
      if (runId !== this.runId) return;
      const entry = manifest[key];
      if (!entry) continue;
      await this.playEntry(entry, runId);
    }
  }

  private playEntry(entry: VoiceManifestEntry, runId: number): Promise<void> {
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
      audio.src = audioUrl(entry.file);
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
