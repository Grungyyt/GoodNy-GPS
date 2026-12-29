import type { MoodId, NearbyUser } from '../types';
import { parseMood } from '../brand/moods';
import { apiUrl } from './reportsApi';

export type NearbyStatus = 'connecting' | 'live' | 'offline';

export interface NearbyHandle {
  /** Force un envoi immédiat (position arrivée, humeur changée). */
  sendNow(): void;
  close(): void;
}

interface ServerNearbyMessage {
  type?: unknown;
  presences?: unknown;
}

interface RawPresence {
  id?: unknown;
  mood?: unknown;
  lat?: unknown;
  lng?: unknown;
  distanceMeters?: unknown;
  updatedAt?: unknown;
}

const UPDATE_INTERVAL_MS = 1000;
/** Renouvellement silencieux du socket : nouvelle connexion Worker, budget de sous-requêtes neuf. */
const SESSION_ROTATE_MS = 8000;
const RECONNECT_MIN_MS = 1000;
const RECONNECT_MAX_MS = 15000;

function toUsers(raw: unknown): NearbyUser[] {
  if (!Array.isArray(raw)) return [];
  const users: NearbyUser[] = [];
  for (const item of raw as RawPresence[]) {
    if (!item || typeof item !== 'object') continue;
    const mood = parseMood(item.mood);
    const lat = Number(item.lat);
    const lng = Number(item.lng);
    if (typeof item.id !== 'string' || !mood || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      continue;
    }
    users.push({
      id: item.id,
      mood,
      lat,
      lng,
      distanceMeters: Number.isFinite(Number(item.distanceMeters))
        ? Number(item.distanceMeters)
        : 0,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : undefined,
    });
  }
  return users;
}

/**
 * Connexion WebSocket `/ws/presence` : envoie la position et l'humeur toutes
 * les secondes, reçoit aussitôt les personnes autour de soi. Le socket est
 * renouvelé toutes les 8 s sans coupure visible pour repartir avec un budget
 * de sous-requêtes Worker neuf. Reconnexion automatique avec attente
 * croissante si le serveur ne répond pas.
 */
export function connectNearby(options: {
  id: string;
  radius: number;
  getState: () => { mood: MoodId; lat: number; lng: number; accuracy?: number } | null;
  onNearby: (users: NearbyUser[]) => void;
  onStatus: (status: NearbyStatus) => void;
}): NearbyHandle {
  let socket: WebSocket | null = null;
  let stopped = false;
  let updateTimer: number | null = null;
  let rotateTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let retry = 0;

  const clearUpdateTimer = () => {
    if (updateTimer !== null) {
      window.clearInterval(updateTimer);
      updateTimer = null;
    }
    if (rotateTimer !== null) {
      window.clearTimeout(rotateTimer);
      rotateTimer = null;
    }
  };

  const sendUpdate = () => {
    if (stopped || !socket || socket.readyState !== WebSocket.OPEN) return;
    const state = options.getState();
    if (!state) return;
    try {
      const payload: Record<string, unknown> = {
        type: 'update',
        id: options.id,
        mood: state.mood,
        lat: state.lat,
        lng: state.lng,
        radius: options.radius,
      };
      const accuracy = Number(state.accuracy);
      // L'API refuse une précision hors 0,1–100 000 m : on l'omet si elle est aberrante.
      if (Number.isFinite(accuracy) && accuracy > 0 && accuracy <= 100_000) {
        payload.accuracy = Math.max(0.1, Math.round(accuracy * 10) / 10);
      }
      socket.send(JSON.stringify(payload));
    } catch {
      // Socket en cours de fermeture : la reconnexion prend le relais.
    }
  };

  const scheduleReconnect = () => {
    if (stopped || reconnectTimer !== null) return;
    const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_MIN_MS * 2 ** Math.min(retry, 4));
    retry += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      open();
    }, delay);
  };

  const onVisibility = () => {
    if (!document.hidden) sendUpdate();
  };

  const open = (silent = false) => {
    if (stopped) return;
    if (!silent) options.onStatus('connecting');
    let url: string;
    try {
      url = apiUrl('/ws/presence').replace(/^http/, 'ws');
    } catch {
      options.onStatus('offline');
      return;
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      options.onStatus('offline');
      scheduleReconnect();
      return;
    }
    socket = ws;
    let plannedClose = false;
    ws.onopen = () => {
      if (stopped || socket !== ws) return;
      retry = 0;
      options.onStatus('live');
      sendUpdate();
      if (rotateTimer !== null) window.clearTimeout(rotateTimer);
      rotateTimer = window.setTimeout(() => {
        rotateTimer = null;
        if (stopped || socket !== ws) return;
        plannedClose = true;
        try {
          ws.close(1000, 'rotate');
        } catch {
          // Socket déjà fermé.
        }
      }, SESSION_ROTATE_MS);
    };
    ws.onmessage = (event) => {
      if (stopped || socket !== ws || typeof event.data !== 'string') return;
      let message: ServerNearbyMessage;
      try {
        message = JSON.parse(event.data) as ServerNearbyMessage;
      } catch {
        return;
      }
      if (message.type === 'nearby') options.onNearby(toUsers(message.presences));
    };
    ws.onerror = () => {
      // La fermeture (onclose) déclenche la reconnexion.
    };
    ws.onclose = () => {
      if (socket === ws) socket = null;
      clearUpdateTimer();
      if (stopped) return;
      if (plannedClose) {
        // Renouvellement silencieux : on garde l'état « en direct ».
        open(true);
        return;
      }
      options.onStatus('offline');
      scheduleReconnect();
    };

    clearUpdateTimer();
    updateTimer = window.setInterval(sendUpdate, UPDATE_INTERVAL_MS);
  };

  document.addEventListener('visibilitychange', onVisibility);
  open();

  return {
    sendNow: () => {
      if (socket && socket.readyState === WebSocket.OPEN) sendUpdate();
    },
    close: () => {
      stopped = true;
      clearUpdateTimer();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      document.removeEventListener('visibilitychange', onVisibility);
      const ws = socket;
      socket = null;
      if (ws) {
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'leave', id: options.id }));
          }
          ws.close(1000, 'leave');
        } catch {
          // Socket déjà fermé.
        }
      }
    },
  };
}
