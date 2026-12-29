import type { CommunityReport } from '../types';
import { apiUrl, parseReportsPayload } from './reportsApi';

export type ReportsStatus = 'connecting' | 'live' | 'offline';

export interface ReportsRealtimeHandle {
  /** Demande tout de suite un envoi complet (après création, confirmation ou retrait). */
  refresh(): void;
  close(): void;
}

interface ServerReportsMessage {
  type?: unknown;
  unchanged?: unknown;
  reports?: unknown;
}

/** Synchronisation légère de secours : le serveur ne répond que si la liste a changé. */
const SYNC_INTERVAL_MS = 1000;
/** Renouvellement silencieux du socket : nouvelle connexion Worker, budget de sous-requêtes neuf. */
const SESSION_ROTATE_MS = 16000;
/** Ping de maintien de connexion (le serveur répond pong). */
const PING_INTERVAL_MS = 25000;
const RECONNECT_MIN_MS = 1000;
const RECONNECT_MAX_MS = 15000;

/**
 * Connexion WebSocket `/ws/reports` en push serveur : dès que la liste des
 * signalements change (nouveau signalement, confirmation, retrait, expiration),
 * le serveur l'envoie aussitôt à tous les clients connectés, sans demande
 * périodique du client. `subscribe` est envoyé à l'ouverture pour recevoir la
 * liste immédiatement. Reconnexion automatique avec attente croissante.
 */
export function connectReports(options: {
  onReports: (reports: CommunityReport[]) => void;
  onStatus: (status: ReportsStatus) => void;
}): ReportsRealtimeHandle {
  let socket: WebSocket | null = null;
  let stopped = false;
  let syncTimer: number | null = null;
  let rotateTimer: number | null = null;
  let pingTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let retry = 0;

  const clearTimers = () => {
    if (syncTimer !== null) {
      window.clearInterval(syncTimer);
      syncTimer = null;
    }
    if (rotateTimer !== null) {
      window.clearTimeout(rotateTimer);
      rotateTimer = null;
    }
    if (pingTimer !== null) {
      window.clearInterval(pingTimer);
      pingTimer = null;
    }
  };

  const send = (type: 'subscribe' | 'sync' | 'refresh' | 'ping') => {
    if (stopped || !socket || socket.readyState !== WebSocket.OPEN) return;
    try {
      socket.send(JSON.stringify({ type }));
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

  const open = (silent = false) => {
    if (stopped) return;
    if (!silent) options.onStatus('connecting');
    let url: string;
    try {
      url = apiUrl('/ws/reports').replace(/^http/, 'ws');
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
      send('subscribe');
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
      let message: ServerReportsMessage;
      try {
        message = JSON.parse(event.data) as ServerReportsMessage;
      } catch {
        return;
      }
      if (message.type === 'reports' && message.unchanged !== true) {
        options.onReports(parseReportsPayload(message.reports));
      }
    };
    ws.onerror = () => {
      // La fermeture (onclose) déclenche la reconnexion.
    };
    ws.onclose = () => {
      if (socket === ws) socket = null;
      clearTimers();
      if (stopped) return;
      if (plannedClose) {
        // Renouvellement silencieux : on garde l'état « en direct ».
        open(true);
        return;
      }
      options.onStatus('offline');
      scheduleReconnect();
    };

    clearTimers();
    syncTimer = window.setInterval(() => send('sync'), SYNC_INTERVAL_MS);
    pingTimer = window.setInterval(() => send('ping'), PING_INTERVAL_MS);
  };

  open();

  return {
    refresh: () => send('refresh'),
    close: () => {
      stopped = true;
      clearTimers();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      const ws = socket;
      socket = null;
      if (ws) {
        try {
          ws.close(1000, 'leave');
        } catch {
          // Socket déjà fermé.
        }
      }
    },
  };
}
