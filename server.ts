import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type RegionId = 'tricities' | 'yakima' | 'portland';
type LobbyMode = 'Free Roam' | 'Cops & Robbers' | 'Street Race';

interface PlayerState {
  id: string;
  name: string;
  protagonist: 'gabe' | 'lucas';
  ready: boolean;
  isHost: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  region: RegionId;
  inVehicle: boolean;
  vehicleKind: string | null;
  vehicleColor: number;
  lastUpdate: number;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

interface LobbyRoom {
  id: string;
  code: string;
  name: string;
  region: RegionId;
  mode: LobbyMode;
  maxPlayers: number;
  isPublic: boolean;
  isDefault: boolean;
  started: boolean;
  worldHours: number;
  autoCycle: boolean;
  players: Map<string, PlayerState>;
  sockets: Map<string, WebSocket>;
  chat: ChatMessage[];
  createdAt: number;
}

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const VALID_REGIONS = new Set<RegionId>(['tricities', 'yakima', 'portland']);
const VALID_MODES = new Set<LobbyMode>(['Free Roam', 'Cops & Robbers', 'Street Race']);
const VALID_VEHICLES = new Set([
  'semi',
  'sports',
  'pickup',
  'police',
  'plane',
  'helicopter',
  'hypercar',
  'muscle',
  'suv',
  'bike',
]);

const lobbies = new Map<string, LobbyRoom>();
const socketMeta = new WeakMap<WebSocket, { playerId: string; lobbyId: string | null }>();

function makeCode(len = 5): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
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

function createRoom(opts: {
  id?: string;
  code?: string;
  name: string;
  region: RegionId;
  mode: LobbyMode;
  maxPlayers: number;
  isPublic: boolean;
  isDefault?: boolean;
}): LobbyRoom {
  let code = opts.code || makeCode(5);
  while ([...lobbies.values()].some((r) => r.code === code)) {
    code = makeCode(5);
  }
  const id = opts.id || `lobby_${crypto.randomBytes(4).toString('hex')}`;
  const room: LobbyRoom = {
    id,
    code,
    name: opts.name,
    region: opts.region,
    mode: opts.mode,
    maxPlayers: Math.max(2, Math.min(12, opts.maxPlayers)),
    isPublic: opts.isPublic,
    isDefault: Boolean(opts.isDefault),
    started: false,
    worldHours: 16.5, // Golden hour Tri-Cities default
    autoCycle: true,
    players: new Map(),
    sockets: new Map(),
    chat: [],
    createdAt: Date.now(),
  };
  lobbies.set(id, room);
  return room;
}

// Two open public default lobbies (empty until real players join — no fake players!)
createRoom({
  id: 'default_tricities',
  code: 'TRI50',
  name: 'Tri-Cities Free Roam',
  region: 'tricities',
  mode: 'Free Roam',
  maxPlayers: 12,
  isPublic: true,
  isDefault: true,
});
createRoom({
  id: 'default_pnw',
  code: 'PNW84',
  name: 'I-82 & Portland Cruise',
  region: 'portland',
  mode: 'Free Roam',
  maxPlayers: 10,
  isPublic: true,
  isDefault: true,
});

function summarizeLobby(room: LobbyRoom) {
  const host = [...room.players.values()].find((p) => p.isHost);
  return {
    id: room.id,
    code: room.code,
    name: room.name,
    region: room.region,
    mode: room.mode,
    maxPlayers: room.maxPlayers,
    playerCount: room.players.size,
    hostName: host ? host.name : null,
    isPublic: room.isPublic,
    started: room.started,
    worldHours: room.worldHours,
    autoCycle: room.autoCycle,
  };
}

function fullLobbyState(room: LobbyRoom) {
  return {
    ...summarizeLobby(room),
    players: [...room.players.values()],
    chat: room.chat.slice(-40),
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: LobbyRoom, payload: unknown, exceptPlayerId?: string) {
  const raw = JSON.stringify(payload);
  for (const [pid, sock] of room.sockets.entries()) {
    if (exceptPlayerId && pid === exceptPlayerId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(raw);
    }
  }
}

function broadcastLobbyList(wss: WebSocketServer) {
  const list = [...lobbies.values()].filter((r) => r.isPublic).map(summarizeLobby);
  const raw = JSON.stringify({ type: 'lobby:list', lobbies: list });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(raw);
    }
  }
}

function leaveCurrentLobby(ws: WebSocket, wss: WebSocketServer) {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.lobbyId) return;
  const room = lobbies.get(meta.lobbyId);
  meta.lobbyId = null;
  if (!room) return;

  const leaving = room.players.get(meta.playerId);
  room.players.delete(meta.playerId);
  room.sockets.delete(meta.playerId);

  if (leaving) {
    broadcastRoom(room, { type: 'player:left', playerId: leaving.id, name: leaving.name });
    if (leaving.isHost && room.players.size > 0) {
      const nextHost = room.players.values().next().value;
      if (nextHost) {
        nextHost.isHost = true;
        broadcastRoom(room, { type: 'lobby:state', lobby: fullLobbyState(room) });
      }
    } else if (room.players.size > 0) {
      broadcastRoom(room, { type: 'lobby:state', lobby: fullLobbyState(room) });
    }
  }

  if (room.players.size === 0) {
    room.started = false;
    if (!room.isDefault) {
      lobbies.delete(room.id);
    }
  }

  broadcastLobbyList(wss);
}

function getSpawnForRegion(region: RegionId) {
  if (region === 'yakima') return { x: -2540, y: 0, z: -1700, yaw: Math.PI / 2 };
  if (region === 'portland') return { x: -2540, y: 0, z: 1700, yaw: Math.PI / 2 };
  return { x: -34, y: 0, z: 254, yaw: Math.PI };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, lobbies: lobbies.size });
  });

  app.get('/api/lobbies', (_req, res) => {
    const list = [...lobbies.values()].filter((r) => r.isPublic).map(summarizeLobby);
    res.json({ lobbies: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });

  // Authoritative server clock tick for active lobbies (1 real min = 1.5 game hours)
  const HOURS_PER_SEC = 1.5 / 60;
  let tickCount = 0;
  const clockInterval = setInterval(() => {
    tickCount++;
    for (const room of lobbies.values()) {
      if (room.players.size === 0) continue;
      if (room.autoCycle) {
        room.worldHours = (room.worldHours + HOURS_PER_SEC) % 24;
      }
      if (tickCount % 2 === 0) {
        broadcastRoom(room, {
          type: 'world:time',
          hours: room.worldHours,
          autoCycle: room.autoCycle,
        });
      }
    }
  }, 1000);

  wss.on('close', () => clearInterval(clockInterval));

  wss.on('connection', (ws) => {
    const playerId = `p_${crypto.randomBytes(5).toString('hex')}`;
    socketMeta.set(ws, { playerId, lobbyId: null });

    sendJson(ws, {
      type: 'connected',
      playerId,
      lobbies: [...lobbies.values()].filter((r) => r.isPublic).map(summarizeLobby),
    });

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      const meta = socketMeta.get(ws);
      if (!meta) return;

      switch (msg.type) {
        case 'lobby:list': {
          sendJson(ws, {
            type: 'lobby:list',
            lobbies: [...lobbies.values()].filter((r) => r.isPublic).map(summarizeLobby),
          });
          break;
        }

        case 'lobby:create': {
          leaveCurrentLobby(ws, wss);
          const name = cleanText(msg.name, 'Tri-Cities Crew', 32);
          const region: RegionId = VALID_REGIONS.has(msg.region as RegionId)
            ? (msg.region as RegionId)
            : 'tricities';
          const mode: LobbyMode = VALID_MODES.has(msg.mode as LobbyMode)
            ? (msg.mode as LobbyMode)
            : 'Free Roam';
          const maxPlayers = Math.round(safeNum(msg.maxPlayers, 8, 2, 12));
          const isPublic = msg.isPublic !== false;
          const playerName = cleanText(msg.playerName, 'Driver', 20);
          const protagonist: 'gabe' | 'lucas' = msg.protagonist === 'lucas' ? 'lucas' : 'gabe';

          const room = createRoom({ name, region, mode, maxPlayers, isPublic });
          const sp = getSpawnForRegion(region);
          const player: PlayerState = {
            id: meta.playerId,
            name: playerName,
            protagonist,
            ready: true,
            isHost: true,
            x: sp.x,
            y: sp.y,
            z: sp.z,
            yaw: sp.yaw,
            speed: 0,
            region,
            inVehicle: false,
            vehicleKind: null,
            vehicleColor: 0x3b82f6,
            lastUpdate: 0,
          };
          room.players.set(player.id, player);
          room.sockets.set(player.id, ws);
          meta.lobbyId = room.id;

          sendJson(ws, { type: 'lobby:joined', lobby: fullLobbyState(room), selfId: player.id });
          broadcastLobbyList(wss);
          break;
        }

        case 'lobby:join': {
          const idOrCode = cleanText(msg.lobbyId || msg.code, '', 32).toUpperCase();
          let room: LobbyRoom | undefined;
          for (const r of lobbies.values()) {
            if (r.id.toUpperCase() === idOrCode || r.code.toUpperCase() === idOrCode) {
              room = r;
              break;
            }
          }
          if (!room) {
            sendJson(ws, { type: 'error', message: 'Lobby not found. Check the room code and try again.' });
            return;
          }
          if (room.players.size >= room.maxPlayers && !room.players.has(meta.playerId)) {
            sendJson(ws, { type: 'error', message: 'That lobby is full.' });
            return;
          }

          if (meta.lobbyId && meta.lobbyId !== room.id) {
            leaveCurrentLobby(ws, wss);
          }

          const playerName = cleanText(msg.playerName, 'Driver', 20);
          const protagonist: 'gabe' | 'lucas' = msg.protagonist === 'lucas' ? 'lucas' : 'gabe';
          const sp = getSpawnForRegion(room.region);
          const isHost = room.players.size === 0 || room.players.get(meta.playerId)?.isHost === true;

          const player: PlayerState = {
            id: meta.playerId,
            name: playerName,
            protagonist,
            ready: false,
            isHost,
            x: sp.x + (room.players.size % 4) * 5,
            y: sp.y,
            z: sp.z + Math.floor(room.players.size / 4) * 5,
            yaw: sp.yaw,
            speed: 0,
            region: room.region,
            inVehicle: false,
            vehicleKind: null,
            vehicleColor: protagonist === 'lucas' ? 0x10b981 : 0xf59e0b,
            lastUpdate: 0,
          };
          room.players.set(player.id, player);
          room.sockets.set(player.id, ws);
          meta.lobbyId = room.id;

          sendJson(ws, { type: 'lobby:joined', lobby: fullLobbyState(room), selfId: player.id });
          broadcastRoom(room, { type: 'player:joined', player }, player.id);
          broadcastRoom(room, { type: 'lobby:state', lobby: fullLobbyState(room) });
          broadcastLobbyList(wss);
          break;
        }

        case 'lobby:leave': {
          leaveCurrentLobby(ws, wss);
          sendJson(ws, { type: 'lobby:left' });
          break;
        }

        case 'lobby:ready': {
          if (!meta.lobbyId) return;
          const room = lobbies.get(meta.lobbyId);
          const p = room?.players.get(meta.playerId);
          if (!room || !p) return;
          p.ready = typeof msg.ready === 'boolean' ? msg.ready : !p.ready;
          broadcastRoom(room, { type: 'lobby:state', lobby: fullLobbyState(room) });
          break;
        }

        case 'lobby:start': {
          if (!meta.lobbyId) return;
          const room = lobbies.get(meta.lobbyId);
          const p = room?.players.get(meta.playerId);
          if (!room || !p) return;
          if (!p.isHost && room.mode !== 'Free Roam') {
            sendJson(ws, { type: 'error', message: 'Only the host can start this mode.' });
            return;
          }
          room.started = true;
          broadcastRoom(room, {
            type: 'lobby:started',
            lobby: fullLobbyState(room),
          });
          broadcastLobbyList(wss);
          break;
        }

        case 'chat:send': {
          if (!meta.lobbyId) return;
          const room = lobbies.get(meta.lobbyId);
          const p = room?.players.get(meta.playerId);
          if (!room || !p) return;
          const text = cleanText(msg.text, '', 180);
          if (!text) return;
          const chatMsg: ChatMessage = {
            id: `c_${crypto.randomBytes(4).toString('hex')}`,
            senderId: p.id,
            senderName: p.name,
            text,
            timestamp: Date.now(),
          };
          room.chat.push(chatMsg);
          if (room.chat.length > 60) room.chat.shift();
          broadcastRoom(room, { type: 'chat:message', message: chatMsg });
          break;
        }

        case 'player:update': {
          if (!meta.lobbyId) return;
          const room = lobbies.get(meta.lobbyId);
          const p = room?.players.get(meta.playerId);
          if (!room || !p) return;

          const now = Date.now();
          if (now - p.lastUpdate < 40) return; // cap ~25 Hz per client
          p.lastUpdate = now;

          p.x = safeNum(msg.x, p.x, -4200, 4200);
          p.y = safeNum(msg.y, p.y, -20, 600);
          p.z = safeNum(msg.z, p.z, -3200, 3200);
          p.yaw = safeNum(msg.yaw, p.yaw, -100, 100);
          p.speed = safeNum(msg.speed, 0, -100, 400);
          if (VALID_REGIONS.has(msg.region as RegionId)) p.region = msg.region as RegionId;
          p.inVehicle = Boolean(msg.inVehicle);
          p.vehicleKind =
            typeof msg.vehicleKind === 'string' && VALID_VEHICLES.has(msg.vehicleKind)
              ? msg.vehicleKind
              : null;
          if (typeof msg.vehicleColor === 'number' && Number.isFinite(msg.vehicleColor)) {
            p.vehicleColor = msg.vehicleColor & 0xffffff;
          }
          if (msg.protagonist === 'gabe' || msg.protagonist === 'lucas') {
            p.protagonist = msg.protagonist;
          }
          if (typeof msg.name === 'string') {
            p.name = cleanText(msg.name, p.name, 20);
          }

          broadcastRoom(room, { type: 'player:state', player: p }, p.id);
          break;
        }

        case 'world:setTime': {
          if (!meta.lobbyId) return;
          const room = lobbies.get(meta.lobbyId);
          if (!room || !room.players.has(meta.playerId)) return;
          if (typeof msg.hours === 'number' && Number.isFinite(msg.hours)) {
            room.worldHours = ((msg.hours % 24) + 24) % 24;
          }
          if (typeof msg.autoCycle === 'boolean') {
            room.autoCycle = msg.autoCycle;
          }
          broadcastRoom(room, {
            type: 'world:time',
            hours: room.worldHours,
            autoCycle: room.autoCycle,
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentLobby(ws, wss);
    });

    ws.on('error', () => {
      leaveCurrentLobby(ws, wss);
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Gabe Theft Auto server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
