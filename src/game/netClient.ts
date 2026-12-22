import type { ProtagonistId, VehicleKind } from './types';

export type LobbyRegion = 'tricities' | 'yakima' | 'portland';
export type LobbyMode = 'Free Roam' | 'Cops & Robbers' | 'Street Race';

export interface LobbySummary {
  id: string;
  code: string;
  name: string;
  region: LobbyRegion;
  mode: LobbyMode;
  maxPlayers: number;
  playerCount: number;
  hostName: string | null;
  isPublic: boolean;
  started: boolean;
  worldHours: number;
  autoCycle: boolean;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  protagonist: ProtagonistId;
  ready: boolean;
  isHost: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  region: LobbyRegion;
  inVehicle: boolean;
  vehicleKind: VehicleKind | null;
  vehicleColor: number;
  lastUpdate: number;
}

export interface LobbyChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface LobbyDetail extends LobbySummary {
  players: RemotePlayerState[];
  chat: LobbyChatMessage[];
}

export type NetEvent =
  | { type: 'status'; status: 'disconnected' | 'connecting' | 'connected' | 'unavailable' }
  | { type: 'connected'; playerId: string; lobbies: LobbySummary[] }
  | { type: 'lobby:list'; lobbies: LobbySummary[] }
  | { type: 'lobby:joined'; lobby: LobbyDetail; selfId: string }
  | { type: 'lobby:state'; lobby: LobbyDetail }
  | { type: 'lobby:started'; lobby: LobbyDetail }
  | { type: 'lobby:left' }
  | { type: 'player:joined'; player: RemotePlayerState }
  | { type: 'player:left'; playerId: string; name: string }
  | { type: 'player:state'; player: RemotePlayerState }
  | { type: 'chat:message'; message: LobbyChatMessage }
  | { type: 'world:time'; hours: number; autoCycle: boolean }
  | { type: 'error'; message: string };

type Listener = (ev: NetEvent) => void;

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private reconnectTimer: number | null = null;
  private shouldReconnect = false;
  public status: 'disconnected' | 'connecting' | 'connected' | 'unavailable' = 'disconnected';
  public selfId: string | null = null;
  public lobbies: LobbySummary[] = [];
  public currentLobby: LobbyDetail | null = null;
  private remotePlayers = new Map<string, RemotePlayerState>();

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(ev: NetEvent) {
    for (const fn of this.listeners) {
      try {
        fn(ev);
      } catch {
        // ignore listener errors
      }
    }
  }

  private setStatus(s: typeof this.status) {
    this.status = s;
    this.emit({ type: 'status', status: s });
  }

  public getRemotePlayers(): RemotePlayerState[] {
    return [...this.remotePlayers.values()];
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldReconnect = true;
    this.setStatus('connecting');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;

    let openedOnce = false;
    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        openedOnce = true;
        this.setStatus('connected');
      };

      ws.onmessage = (event) => {
        let msg: NetEvent & { type: string };
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        switch (msg.type) {
          case 'connected':
            this.selfId = msg.playerId;
            this.lobbies = msg.lobbies || [];
            break;
          case 'lobby:list':
            this.lobbies = msg.lobbies || [];
            break;
          case 'lobby:joined':
          case 'lobby:state':
          case 'lobby:started': {
            if (msg.type === 'lobby:joined') this.selfId = msg.selfId;
            this.currentLobby = msg.lobby;
            this.remotePlayers.clear();
            for (const p of msg.lobby.players) {
              if (p.id !== this.selfId) {
                this.remotePlayers.set(p.id, p);
              }
            }
            break;
          }
          case 'lobby:left':
            this.currentLobby = null;
            this.remotePlayers.clear();
            break;
          case 'player:joined':
            if (msg.player.id !== this.selfId) {
              this.remotePlayers.set(msg.player.id, msg.player);
            }
            break;
          case 'player:left':
            this.remotePlayers.delete(msg.playerId);
            break;
          case 'player:state':
            if (msg.player.id !== this.selfId) {
              this.remotePlayers.set(msg.player.id, msg.player);
            }
            break;
          case 'chat:message':
            if (this.currentLobby) {
              if (!this.currentLobby.chat.some((c) => c.id === msg.message.id)) {
                this.currentLobby = {
                  ...this.currentLobby,
                  chat: [...this.currentLobby.chat.slice(-59), msg.message],
                };
              }
            }
            break;
          case 'world:time':
            if (this.currentLobby) {
              this.currentLobby.worldHours = msg.hours;
              this.currentLobby.autoCycle = msg.autoCycle;
            }
            break;
        }

        this.emit(msg);
      };

      ws.onclose = () => {
        this.ws = null;
        if (!openedOnce && this.shouldReconnect) {
          this.setStatus('unavailable');
          return;
        }
        this.setStatus('disconnected');
        if (this.shouldReconnect && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
          }, 2500);
        }
      };

      ws.onerror = () => {
        if (!openedOnce) {
          this.setStatus('unavailable');
        }
      };
    } catch {
      this.setStatus('unavailable');
    }
  }

  public disconnect(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.currentLobby = null;
    this.remotePlayers.clear();
    this.setStatus('disconnected');
  }

  private send(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  public refreshLobbies(): void {
    this.send({ type: 'lobby:list' });
  }

  public createLobby(opts: {
    name: string;
    region: LobbyRegion;
    mode: LobbyMode;
    maxPlayers: number;
    isPublic: boolean;
    playerName: string;
    protagonist: ProtagonistId;
  }): void {
    this.send({ type: 'lobby:create', ...opts });
  }

  public joinLobby(opts: {
    lobbyId?: string;
    code?: string;
    playerName: string;
    protagonist: ProtagonistId;
  }): void {
    this.send({ type: 'lobby:join', ...opts });
  }

  public leaveLobby(): void {
    this.send({ type: 'lobby:leave' });
    this.currentLobby = null;
    this.remotePlayers.clear();
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'lobby:ready', ready });
  }

  public startLobby(): void {
    this.send({ type: 'lobby:start' });
  }

  public sendChat(text: string): void {
    this.send({ type: 'chat:send', text });
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    region: LobbyRegion;
    inVehicle: boolean;
    vehicleKind: VehicleKind | null;
    vehicleColor: number;
    protagonist: ProtagonistId;
    name: string;
  }): void {
    this.send({ type: 'player:update', ...state });
  }

  public setWorldTime(hours: number, autoCycle?: boolean): void {
    this.send({ type: 'world:setTime', hours, autoCycle });
  }
}

export const netClient = new MultiplayerClient();
