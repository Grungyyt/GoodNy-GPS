import type { CommunityReport } from '../types';
import { apiUrl, parseReportsPayload } from './reportsApi';

export type ReportsStatus = 'connecting' | 'live' | 'offline';

export interface ReportsRealtimeHandle {
  /** Demande tout de suite une synchronisation (après création, confirmation ou retrait). */
  refresh(): void;
  close(): void;
}

interface ServerReportsMessage {
  type?: unknown;
  unchanged?: unknown;
  reports?: unknown;
}

/** Le client demande une synchronisation toutes les 2,5 s sur le WebSocket. */
const SYNC_INTERVAL_MS = 2500;
const RECONNECT_MIN_MS = 1000;
const RECONNECT_MAX_MS = 15000;

/**
 * Connexion WebSocket `/ws/reports` : le serveur pousse la liste des
 * signalements actifs dès qu'elle change (nouveau signalement, confirmation,
 * retrait, expiration). Le client envoie `subscribe` à l'ouverture puis `sync`
 * toutes les 2,5 s ; le serveur ne renvoie la liste complète que si elle a
 * changé. Reconnexion automatique avec attente croissante.
 */
export function connectReports(options: {
  onReports: (reports: CommunityReport[]) => void;
  onStatus: (status: ReportsStatus) => void;
}): ReportsRealtimeHandle {
  let socket: WebSocket | null = null;
  let stopped = false;
  let syncTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let retry = 0;

  const clearSyncTimer = () => {
    if (syncTimer !== null) {
      window.clearInterval(syncTimer);
      syncTimer = null;
    }
  };

  const send = (type: 'subscribe' | 'sync' | 'refresh') => {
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

  const onVisibility = () => {
    if (!document.hidden) send('sync');
  };

  const open = () => {
    if (stopped) return;
    options.onStatus('connecting');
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
    ws.onopen = () => {
      if (stopped || socket !== ws) return;
      retry = 0;
      options.onStatus('live');
      send('subscribe');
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
      clearSyncTimer();
      if (stopped) return;
      options.onStatus('offline');
      scheduleReconnect();
    };

    clearSyncTimer();
    syncTimer = window.setInterval(() => send('sync'), SYNC_INTERVAL_MS);
  };

  document.addEventListener('visibilitychange', onVisibility);
  open();

  return {
    refresh: () => send('refresh'),
    close: () => {
      stopped = true;
      clearSyncTimer();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      document.removeEventListener('visibilitychange', onVisibility);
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
