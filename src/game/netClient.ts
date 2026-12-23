import Peer, { type DataConnection } from 'peerjs';
import type { ProtagonistId, VehicleKind } from './types';

export type LobbyRegion = 'tricities' | 'yakima' | 'portland';
export type LobbyMode = 'Free Roam' | 'Cops & Robbers' | 'Street Race';
export type NetTransport = 'ws' | 'p2p';
export type NetStatus = 'disconnected' | 'connecting' | 'connected' | 'unavailable';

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
  | { type: 'status'; status: NetStatus; transport: NetTransport }
  | { type: 'connected'; playerId: string; lobbies: LobbySummary[]; transport: NetTransport }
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

const PEER_PREFIX = 'gtatc-room-';
const CUSTOM_WS_KEY = 'gta_tc_custom_ws_url';
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

function makeCode(len = 5): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const arr = new Uint8Array(len);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
  return out;
}

function makeShortId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function cleanText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return trimmed || fallback;
}

function safeNum(raw: unknown, fallback: number, min: number, max: number): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  return Math.max(min, Math.min(max, n));
}

function getSpawnForRegion(region: LobbyRegion) {
  if (region === 'yakima') return { x: -2540, y: 0, z: -1700, yaw: Math.PI / 2 };
  if (region === 'portland') return { x: -2540, y: 0, z: 1700, yaw: Math.PI / 2 };
  return { x: -34, y: 0, z: 254, yaw: Math.PI };
}

function isStaticGitHubHost(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname.toLowerCase();
  return h.endsWith('github.io') || h.endsWith('pages.dev') || h.endsWith('netlify.app') || h.endsWith('vercel.app');
}

function summarizeLobby(lobby: LobbyDetail): LobbySummary {
  const host = lobby.players.find((p) => p.isHost);
  return {
    id: lobby.id,
    code: lobby.code,
    name: lobby.name,
    region: lobby.region,
    mode: lobby.mode,
    maxPlayers: lobby.maxPlayers,
    playerCount: lobby.players.length,
    hostName: host ? host.name : null,
    isPublic: lobby.isPublic,
    started: lobby.started,
    worldHours: lobby.worldHours,
    autoCycle: lobby.autoCycle,
  };
}

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null; // guest -> host
  private guestConns = new Map<string, DataConnection>(); // host -> guests
  private peerToPlayer = new Map<string, string>();
  private p2pIsHost = false;
  private p2pClockTimer: number | null = null;
  private p2pTickCount = 0;

  private listeners = new Set<Listener>();
  private reconnectTimer: number | null = null;
  private shouldReconnect = false;

  public transport: NetTransport = 'ws';
  public status: NetStatus = 'disconnected';
  public selfId: string | null = null;
  public lobbies: LobbySummary[] = [];
  public currentLobby: LobbyDetail | null = null;
  private remotePlayers = new Map<string, RemotePlayerState>();

  public getCustomServerUrl(): string {
    try {
      return localStorage.getItem(CUSTOM_WS_KEY) || '';
    } catch {
      return '';
    }
  }

  public setCustomServerUrl(url: string): void {
    const clean = url.trim();
    try {
      if (clean) localStorage.setItem(CUSTOM_WS_KEY, clean);
      else localStorage.removeItem(CUSTOM_WS_KEY);
    } catch {
      // ignore storage errors
    }
    this.disconnect();
    this.connect();
  }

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

  private setStatus(s: NetStatus, transport: NetTransport = this.transport) {
    this.transport = transport;
    this.status = s;
    this.emit({ type: 'status', status: s, transport });
  }

  public getRemotePlayers(): RemotePlayerState[] {
    return [...this.remotePlayers.values()];
  }

  public getInviteLink(code: string): string {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.searchParams.set('join', code.toUpperCase());
    return url.toString();
  }

  public connect(): void {
    if (this.transport === 'ws' && this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    if (this.transport === 'p2p' && this.status === 'connected') {
      return;
    }

    const customUrl = this.getCustomServerUrl();
    if (!customUrl && isStaticGitHubHost()) {
      // On GitHub Pages static hosting there is no Node /ws server — go straight to direct P2P WebRTC!
      this.enableP2PMode();
      return;
    }

    const wsUrl = customUrl || `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;
    this.connectWebSocket(wsUrl);
  }

  public switchToP2P(): void {
    this.disconnectWsOnly();
    this.enableP2PMode();
  }

  private enableP2PMode(): void {
    this.transport = 'p2p';
    if (!this.selfId) this.selfId = makeShortId('p');
    this.lobbies = [];
    this.setStatus('connected', 'p2p');
    this.emit({ type: 'connected', playerId: this.selfId, lobbies: [], transport: 'p2p' });
  }

  private connectWebSocket(wsUrl: string): void {
    this.shouldReconnect = true;
    this.setStatus('connecting', 'ws');

    let openedOnce = false;
    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      const fallbackTimer = window.setTimeout(() => {
        if (!openedOnce && this.ws === ws) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          if (!this.getCustomServerUrl()) {
            this.enableP2PMode();
          } else {
            this.setStatus('unavailable', 'ws');
          }
        }
      }, 2600);

      ws.onopen = () => {
        window.clearTimeout(fallbackTimer);
        openedOnce = true;
        this.setStatus('connected', 'ws');
      };

      ws.onmessage = (event) => {
        let msg: NetEvent & { type: string };
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        this.handleIncomingEvent(msg);
      };

      ws.onclose = () => {
        window.clearTimeout(fallbackTimer);
        if (this.ws !== ws) return;
        this.ws = null;
        if (!openedOnce) {
          if (!this.getCustomServerUrl()) {
            this.enableP2PMode();
          } else {
            this.setStatus('unavailable', 'ws');
          }
          return;
        }
        this.setStatus('disconnected', 'ws');
        if (this.shouldReconnect && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connectWebSocket(wsUrl);
          }, 2500);
        }
      };

      ws.onerror = () => {
        if (!openedOnce && this.ws === ws) {
          window.clearTimeout(fallbackTimer);
          this.ws = null;
          if (!this.getCustomServerUrl()) {
            this.enableP2PMode();
          } else {
            this.setStatus('unavailable', 'ws');
          }
        }
      };
    } catch {
      if (!this.getCustomServerUrl()) this.enableP2PMode();
      else this.setStatus('unavailable', 'ws');
    }
  }

  private handleIncomingEvent(msg: NetEvent & { type: string }) {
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
  }

  private disconnectWsOnly(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
  }

  private teardownP2P(): void {
    if (this.p2pClockTimer !== null) {
      window.clearInterval(this.p2pClockTimer);
      this.p2pClockTimer = null;
    }
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    for (const c of this.guestConns.values()) {
      try {
        c.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
    this.peerToPlayer.clear();
    this.p2pIsHost = false;
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }

  public disconnect(): void {
    this.disconnectWsOnly();
    this.teardownP2P();
    this.currentLobby = null;
    this.remotePlayers.clear();
    this.setStatus('disconnected', this.transport);
  }

  private sendWs(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  private broadcastP2P(payload: NetEvent & { type: string }, exceptPlayerId?: string) {
    for (const [pid, conn] of this.guestConns.entries()) {
      if (exceptPlayerId && pid === exceptPlayerId) continue;
      if (conn.open) {
        try {
          conn.send(payload);
        } catch {
          // ignore transient closed channel
        }
      }
    }
  }

  public refreshLobbies(): void {
    if (this.transport === 'ws') {
      this.sendWs({ type: 'lobby:list' });
    } else {
      this.emit({ type: 'lobby:list', lobbies: this.currentLobby ? [summarizeLobby(this.currentLobby)] : [] });
    }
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
    if (this.transport === 'ws') {
      this.sendWs({ type: 'lobby:create', ...opts });
      return;
    }

    // P2P WebRTC Host creation (works directly on GitHub Pages with zero backend!)
    this.teardownP2P();
    const selfId = this.selfId || makeShortId('p');
    this.selfId = selfId;
    const playerName = cleanText(opts.playerName, 'Host', 20);
    const maxPlayers = Math.max(2, Math.min(12, opts.maxPlayers));
    const sp = getSpawnForRegion(opts.region);

    const tryOpenHost = (attempt: number) => {
      const code = makeCode(5);
      const peer = new Peer(`${PEER_PREFIX}${code.toLowerCase()}`, {
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on('open', () => {
        this.p2pIsHost = true;
        const hostPlayer: RemotePlayerState = {
          id: selfId,
          name: playerName,
          protagonist: opts.protagonist,
          ready: true,
          isHost: true,
          x: sp.x,
          y: sp.y,
          z: sp.z,
          yaw: sp.yaw,
          speed: 0,
          region: opts.region,
          inVehicle: false,
          vehicleKind: null,
          vehicleColor: opts.protagonist === 'lucas' ? 0x10b981 : 0xf59e0b,
          lastUpdate: 0,
        };
        const lobby: LobbyDetail = {
          id: `p2p_${code}`,
          code,
          name: cleanText(opts.name, 'Tri-Cities Crew', 32),
          region: opts.region,
          mode: opts.mode,
          maxPlayers,
          playerCount: 1,
          hostName: playerName,
          isPublic: opts.isPublic,
          started: false,
          worldHours: 16.5,
          autoCycle: true,
          players: [hostPlayer],
          chat: [],
        };
        this.currentLobby = lobby;
        this.remotePlayers.clear();
        this.setStatus('connected', 'p2p');
        this.emit({ type: 'lobby:joined', lobby, selfId });

        // Host advances authoritative lobby clock for everyone in the room
        this.p2pTickCount = 0;
        const HOURS_PER_SEC = 1.5 / 60;
        this.p2pClockTimer = window.setInterval(() => {
          if (!this.currentLobby || !this.p2pIsHost) return;
          this.p2pTickCount++;
          if (this.currentLobby.autoCycle) {
            this.currentLobby.worldHours = (this.currentLobby.worldHours + HOURS_PER_SEC) % 24;
          }
          if (this.p2pTickCount % 2 === 0) {
            const timeEv: NetEvent & { type: 'world:time' } = {
              type: 'world:time',
              hours: this.currentLobby.worldHours,
              autoCycle: this.currentLobby.autoCycle,
            };
            this.emit(timeEv);
            this.broadcastP2P(timeEv);
          }
        }, 1000);
      });

      peer.on('connection', (conn) => {
        this.attachGuestConnection(conn);
      });

      peer.on('error', (err) => {
        if (err.type === 'unavailable-id' && attempt < 3) {
          peer.destroy();
          tryOpenHost(attempt + 1);
          return;
        }
        this.emit({
          type: 'error',
          message:
            err.type === 'unavailable-id'
              ? 'Could not reserve a room code. Please try again.'
              : `Connection error: ${err.message || err.type}`,
        });
      });
    };

    this.setStatus('connecting', 'p2p');
    tryOpenHost(0);
  }

  private attachGuestConnection(conn: DataConnection): void {
    conn.on('data', (raw) => {
      if (!this.p2pIsHost || !this.currentLobby) return;
      const msg = raw as Record<string, unknown>;
      if (!msg || typeof msg.type !== 'string') return;
      const lobby = this.currentLobby;

      switch (msg.type) {
        case 'lobby:join': {
          if (lobby.players.length >= lobby.maxPlayers) {
            conn.send({ type: 'error', message: 'That lobby is full.' });
            window.setTimeout(() => conn.close(), 150);
            return;
          }
          const pid = cleanText(msg.playerId, makeShortId('p'), 24);
          const pName = cleanText(msg.playerName, 'Driver', 20);
          const protagonist: ProtagonistId = msg.protagonist === 'lucas' ? 'lucas' : 'gabe';
          const sp = getSpawnForRegion(lobby.region);
          const idx = lobby.players.length;
          const player: RemotePlayerState = {
            id: pid,
            name: pName,
            protagonist,
            ready: false,
            isHost: false,
            x: sp.x + (idx % 4) * 5,
            y: sp.y,
            z: sp.z + Math.floor(idx / 4) * 5,
            yaw: sp.yaw,
            speed: 0,
            region: lobby.region,
            inVehicle: false,
            vehicleKind: null,
            vehicleColor: protagonist === 'lucas' ? 0x10b981 : 0xf59e0b,
            lastUpdate: 0,
          };
          this.peerToPlayer.set(conn.peer, pid);
          this.guestConns.set(pid, conn);
          lobby.players = [...lobby.players.filter((p) => p.id !== pid), player];
          lobby.playerCount = lobby.players.length;
          this.remotePlayers.set(pid, player);

          conn.send({ type: 'lobby:joined', lobby, selfId: pid });
          this.broadcastP2P({ type: 'player:joined', player }, pid);
          this.broadcastP2P({ type: 'lobby:state', lobby });
          this.emit({ type: 'player:joined', player });
          this.emit({ type: 'lobby:state', lobby: { ...lobby, players: [...lobby.players], chat: [...lobby.chat] } });
          break;
        }
        case 'lobby:ready': {
          const pid = this.peerToPlayer.get(conn.peer);
          if (!pid) return;
          const p = lobby.players.find((x) => x.id === pid);
          if (!p) return;
          p.ready = Boolean(msg.ready);
          this.broadcastP2P({ type: 'lobby:state', lobby });
          this.emit({ type: 'lobby:state', lobby: { ...lobby, players: [...lobby.players], chat: [...lobby.chat] } });
          break;
        }
        case 'lobby:start': {
          if (lobby.mode !== 'Free Roam') return;
          lobby.started = true;
          this.broadcastP2P({ type: 'lobby:started', lobby });
          this.emit({ type: 'lobby:started', lobby: { ...lobby, players: [...lobby.players], chat: [...lobby.chat] } });
          break;
        }
        case 'chat:send': {
          const pid = this.peerToPlayer.get(conn.peer);
          const p = pid ? lobby.players.find((x) => x.id === pid) : null;
          if (!p) return;
          const text = cleanText(msg.text, '', 180);
          if (!text) return;
          const chatMsg: LobbyChatMessage = {
            id: makeShortId('c'),
            senderId: p.id,
            senderName: p.name,
            text,
            timestamp: Date.now(),
          };
          lobby.chat = [...lobby.chat.slice(-59), chatMsg];
          this.broadcastP2P({ type: 'chat:message', message: chatMsg });
          this.emit({ type: 'chat:message', message: chatMsg });
          break;
        }
        case 'player:update': {
          const pid = this.peerToPlayer.get(conn.peer);
          const p = pid ? lobby.players.find((x) => x.id === pid) : null;
          if (!p) return;
          p.x = safeNum(msg.x, p.x, -4200, 4200);
          p.y = safeNum(msg.y, p.y, -20, 600);
          p.z = safeNum(msg.z, p.z, -3200, 3200);
          p.yaw = safeNum(msg.yaw, p.yaw, -100, 100);
          p.speed = safeNum(msg.speed, 0, -100, 400);
          if (msg.region === 'tricities' || msg.region === 'yakima' || msg.region === 'portland') p.region = msg.region;
          p.inVehicle = Boolean(msg.inVehicle);
          p.vehicleKind = typeof msg.vehicleKind === 'string' ? (msg.vehicleKind as VehicleKind) : null;
          if (typeof msg.vehicleColor === 'number') p.vehicleColor = msg.vehicleColor & 0xffffff;
          if (msg.protagonist === 'gabe' || msg.protagonist === 'lucas') p.protagonist = msg.protagonist;
          if (typeof msg.name === 'string') p.name = cleanText(msg.name, p.name, 20);
          this.remotePlayers.set(p.id, { ...p });
          const ev: NetEvent & { type: 'player:state' } = { type: 'player:state', player: { ...p } };
          this.broadcastP2P(ev, p.id);
          this.emit(ev);
          break;
        }
        case 'world:setTime': {
          if (typeof msg.hours === 'number' && Number.isFinite(msg.hours)) {
            lobby.worldHours = ((msg.hours % 24) + 24) % 24;
          }
          if (typeof msg.autoCycle === 'boolean') lobby.autoCycle = msg.autoCycle;
          const ev: NetEvent & { type: 'world:time' } = {
            type: 'world:time',
            hours: lobby.worldHours,
            autoCycle: lobby.autoCycle,
          };
          this.broadcastP2P(ev);
          this.emit(ev);
          break;
        }
      }
    });

    const handleLeave = () => {
      const pid = this.peerToPlayer.get(conn.peer);
      if (!pid || !this.currentLobby) return;
      this.peerToPlayer.delete(conn.peer);
      this.guestConns.delete(pid);
      const leaving = this.currentLobby.players.find((p) => p.id === pid);
      this.currentLobby.players = this.currentLobby.players.filter((p) => p.id !== pid);
      this.currentLobby.playerCount = this.currentLobby.players.length;
      this.remotePlayers.delete(pid);
      if (leaving) {
        this.broadcastP2P({ type: 'player:left', playerId: pid, name: leaving.name });
        this.emit({ type: 'player:left', playerId: pid, name: leaving.name });
      }
      this.broadcastP2P({ type: 'lobby:state', lobby: this.currentLobby });
      this.emit({
        type: 'lobby:state',
        lobby: { ...this.currentLobby, players: [...this.currentLobby.players], chat: [...this.currentLobby.chat] },
      });
    };

    conn.on('close', handleLeave);
    conn.on('error', handleLeave);
  }

  public joinLobby(opts: {
    lobbyId?: string;
    code?: string;
    playerName: string;
    protagonist: ProtagonistId;
  }): void {
    if (this.transport === 'ws') {
      this.sendWs({ type: 'lobby:join', ...opts });
      return;
    }

    // P2P WebRTC Guest join by room code
    const rawCode = cleanText(opts.code || opts.lobbyId, '', 16).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (rawCode.length < 3) {
      this.emit({ type: 'error', message: 'Enter a valid room code from the host.' });
      return;
    }

    this.teardownP2P();
    const selfId = this.selfId || makeShortId('p');
    this.selfId = selfId;
    this.setStatus('connecting', 'p2p');

    const peer = new Peer({ config: { iceServers: ICE_SERVERS } });
    this.peer = peer;

    peer.on('open', () => {
      const conn = peer.connect(`${PEER_PREFIX}${rawCode.toLowerCase()}`, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        this.setStatus('connected', 'p2p');
        conn.send({
          type: 'lobby:join',
          playerId: selfId,
          playerName: cleanText(opts.playerName, 'Driver', 20),
          protagonist: opts.protagonist,
        });
      });

      conn.on('data', (raw) => {
        this.handleIncomingEvent(raw as NetEvent & { type: string });
      });

      conn.on('close', () => {
        if (this.currentLobby) {
          this.currentLobby = null;
          this.remotePlayers.clear();
          this.emit({ type: 'error', message: 'Host disconnected from the lobby.' });
          this.emit({ type: 'lobby:left' });
        }
      });

      conn.on('error', () => {
        this.emit({ type: 'error', message: 'Could not reach that room. Check the code and make sure the host is online.' });
      });
    });

    peer.on('error', (err) => {
      this.setStatus('connected', 'p2p');
      this.emit({
        type: 'error',
        message:
          err.type === 'peer-unavailable'
            ? `Lobby "${rawCode}" was not found. Make sure the host created it and still has the tab open.`
            : `Could not connect: ${err.message || err.type}`,
      });
    });
  }

  public leaveLobby(): void {
    if (this.transport === 'ws') {
      this.sendWs({ type: 'lobby:leave' });
    } else {
      this.teardownP2P();
      this.setStatus('connected', 'p2p');
      this.emit({ type: 'lobby:left' });
    }
    this.currentLobby = null;
    this.remotePlayers.clear();
  }

  public setReady(ready: boolean): void {
    if (this.transport === 'ws') {
      this.sendWs({ type: 'lobby:ready', ready });
      return;
    }
    if (!this.currentLobby) return;
    if (this.p2pIsHost) {
      const p = this.currentLobby.players.find((x) => x.id === this.selfId);
      if (p) p.ready = ready;
      this.broadcastP2P({ type: 'lobby:state', lobby: this.currentLobby });
      this.emit({ type: 'lobby:state', lobby: { ...this.currentLobby, players: [...this.currentLobby.players], chat: [...this.currentLobby.chat] } });
    } else {
      this.hostConn?.send({ type: 'lobby:ready', ready });
    }
  }

  public startLobby(): void {
    if (this.transport === 'ws') {
      this.sendWs({ type: 'lobby:start' });
      return;
    }
    if (!this.currentLobby) return;
    if (this.p2pIsHost) {
      this.currentLobby.started = true;
      this.broadcastP2P({ type: 'lobby:started', lobby: this.currentLobby });
      this.emit({ type: 'lobby:started', lobby: { ...this.currentLobby, players: [...this.currentLobby.players], chat: [...this.currentLobby.chat] } });
    } else if (this.currentLobby.mode === 'Free Roam') {
      this.hostConn?.send({ type: 'lobby:start' });
    }
  }

  public sendChat(text: string): void {
    const clean = cleanText(text, '', 180);
    if (!clean) return;
    if (this.transport === 'ws') {
      this.sendWs({ type: 'chat:send', text: clean });
      return;
    }
    if (!this.currentLobby) return;
    if (this.p2pIsHost) {
      const p = this.currentLobby.players.find((x) => x.id === this.selfId);
      if (!p) return;
      const msg: LobbyChatMessage = {
        id: makeShortId('c'),
        senderId: p.id,
        senderName: p.name,
        text: clean,
        timestamp: Date.now(),
      };
      this.currentLobby.chat = [...this.currentLobby.chat.slice(-59), msg];
      this.broadcastP2P({ type: 'chat:message', message: msg });
      this.emit({ type: 'chat:message', message: msg });
    } else {
      this.hostConn?.send({ type: 'chat:send', text: clean });
    }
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
    if (this.transport === 'ws') {
      this.sendWs({ type: 'player:update', ...state });
      return;
    }
    if (!this.currentLobby) return;
    if (this.p2pIsHost) {
      const p = this.currentLobby.players.find((x) => x.id === this.selfId);
      if (!p) return;
      Object.assign(p, state);
      this.broadcastP2P({ type: 'player:state', player: { ...p } }, p.id);
    } else {
      this.hostConn?.send({ type: 'player:update', ...state });
    }
  }

  public setWorldTime(hours: number, autoCycle?: boolean): void {
    if (this.transport === 'ws') {
      this.sendWs({ type: 'world:setTime', hours, autoCycle });
      return;
    }
    if (!this.currentLobby) return;
    if (this.p2pIsHost) {
      this.currentLobby.worldHours = ((hours % 24) + 24) % 24;
      if (typeof autoCycle === 'boolean') this.currentLobby.autoCycle = autoCycle;
      const ev: NetEvent & { type: 'world:time' } = {
        type: 'world:time',
        hours: this.currentLobby.worldHours,
        autoCycle: this.currentLobby.autoCycle,
      };
      this.broadcastP2P(ev);
      this.emit(ev);
    } else {
      this.hostConn?.send({ type: 'world:setTime', hours, autoCycle });
    }
  }
}

export const netClient = new MultiplayerClient();
