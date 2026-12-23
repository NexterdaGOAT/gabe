import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Hash,
  Link2,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import {
  netClient,
  type LobbyDetail,
  type LobbyMode,
  type LobbyRegion,
  type LobbySummary,
  type NetTransport,
} from '../game/netClient';
import type { ProtagonistId } from '../game/types';

interface Props {
  open: boolean;
  defaultProtagonist: ProtagonistId;
  initialJoinCode?: string | null;
  onClose: () => void;
  onEnterOnlineWorld: (lobby: LobbyDetail, playerName: string, protagonist: ProtagonistId) => void;
}

const REGION_LABELS: Record<LobbyRegion, string> = {
  tricities: 'Tri-Cities, WA',
  yakima: 'Yakima, WA',
  portland: 'Portland, OR',
};

const MODES: LobbyMode[] = ['Free Roam', 'Cops & Robbers', 'Street Race'];

export function OnlineLobbyModal({ open, defaultProtagonist, initialJoinCode, onClose, onEnterOnlineWorld }: Props) {
  const [status, setStatus] = useState(netClient.status);
  const [transport, setTransport] = useState<NetTransport>(netClient.transport);
  const [lobbies, setLobbies] = useState<LobbySummary[]>(netClient.lobbies);
  const [activeLobby, setActiveLobby] = useState<LobbyDetail | null>(netClient.currentLobby);
  const [tab, setTab] = useState<'browse' | 'create' | 'code'>(initialJoinCode ? 'code' : 'browse');
  const [error, setError] = useState<string | null>(null);
  const [customServer, setCustomServer] = useState(() => netClient.getCustomServerUrl());

  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('gta_tc_online_name') || 'GabeDriver';
    } catch {
      return 'GabeDriver';
    }
  });
  const [protagonist, setProtagonist] = useState<ProtagonistId>(defaultProtagonist);

  // Create form
  const [newName, setNewName] = useState('Tri-Cities Crew');
  const [newRegion, setNewRegion] = useState<LobbyRegion>('tricities');
  const [newMode, setNewMode] = useState<LobbyMode>('Free Roam');
  const [newMax, setNewMax] = useState(8);
  const [newPublic, setNewPublic] = useState(true);

  // Join by code
  const [joinCode, setJoinCode] = useState(initialJoinCode ? initialJoinCode.toUpperCase() : '');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Chat
  const [chatInput, setChatInput] = useState('');

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode.toUpperCase());
      setTab('code');
    }
  }, [initialJoinCode]);

  useEffect(() => {
    if (!open) return;
    setStatus(netClient.status);
    setTransport(netClient.transport);
    setLobbies(netClient.lobbies);
    setActiveLobby(netClient.currentLobby);
    setError(null);
    netClient.connect();
    netClient.refreshLobbies();

    const unsub = netClient.subscribe((ev) => {
      if (ev.type === 'status') {
        setStatus(ev.status);
        setTransport(ev.transport);
        if (ev.transport === 'p2p' && ev.status === 'connected' && !initialJoinCode) {
          setTab((prev) => (prev === 'browse' ? 'create' : prev));
        }
      } else if (ev.type === 'connected') {
        setTransport(ev.transport);
        setLobbies(ev.lobbies);
        setError(null);
        if (ev.transport === 'p2p' && !initialJoinCode) {
          setTab((prev) => (prev === 'browse' ? 'create' : prev));
        }
      } else if (ev.type === 'lobby:list') {
        setLobbies(ev.lobbies);
      } else if (ev.type === 'lobby:joined' || ev.type === 'lobby:state') {
        setActiveLobby(ev.lobby);
        setError(null);
      } else if (ev.type === 'lobby:started') {
        setActiveLobby(ev.lobby);
        onEnterOnlineWorld(ev.lobby, playerName.trim() || 'Driver', protagonist);
      } else if (ev.type === 'lobby:left') {
        setActiveLobby(null);
      } else if (ev.type === 'chat:message') {
        setActiveLobby((prev) =>
          prev && !prev.chat.some((c) => c.id === ev.message.id)
            ? { ...prev, chat: [...prev.chat.slice(-59), ev.message] }
            : prev
        );
      } else if (ev.type === 'error') {
        setError(ev.message);
      }
    });

    return unsub;
  }, [open, onEnterOnlineWorld, playerName, protagonist]);

  if (!open) return null;

  const saveName = (val: string) => {
    setPlayerName(val);
    try {
      localStorage.setItem('gta_tc_online_name', val.trim().slice(0, 20));
    } catch {
      // ignore
    }
  };

  const selfPlayer = activeLobby?.players.find((p) => p.id === netClient.selfId) || null;
  const canStart = Boolean(activeLobby && (selfPlayer?.isHost || activeLobby.mode === 'Free Roam'));

  const handleCopyCode = () => {
    if (!activeLobby) return;
    navigator.clipboard?.writeText(activeLobby.code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopyLink = () => {
    if (!activeLobby) return;
    const link = netClient.getInviteLink(activeLobby.code);
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    netClient.sendChat(txt);
    setChatInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 pointer-events-auto">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-sky-400/30 bg-[#0e141d] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0a0f16]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
              <Globe size={19} />
            </div>
            <div>
              <h2
                className="text-2xl font-extrabold italic uppercase tracking-wide text-white leading-none"
                style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
              >
                Online Lobbies
              </h2>
              <p className="text-xs text-white/60 mt-0.5">
                {status === 'connected' && transport === 'p2p'
                  ? 'Direct Peer-to-Peer online mode (works on GitHub Pages)'
                  : status === 'connected'
                  ? 'Connected to live lobby server'
                  : status === 'connecting'
                  ? 'Connecting…'
                  : status === 'unavailable'
                  ? 'Server unreachable — switch to Direct P2P below'
                  : 'Disconnected'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-white/8 hover:bg-white/16 text-white/80 cursor-pointer"
            aria-label="Close online lobbies"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="px-4 py-2.5 rounded-lg bg-red-500/15 border border-red-400/40 text-red-200 text-xs font-medium">
              {error}
            </div>
          )}

          {status === 'unavailable' && (
            <div className="p-4 rounded-xl bg-amber-500/12 border border-amber-400/35 text-amber-100 text-sm flex flex-wrap items-center justify-between gap-3">
              <span>Could not reach the custom WebSocket server URL.</span>
              <button
                onClick={() => {
                  setCustomServer('');
                  netClient.setCustomServerUrl('');
                  netClient.switchToP2P();
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#07111a] text-xs font-bold cursor-pointer"
              >
                Switch to Direct P2P
              </button>
            </div>
          )}

          {/* Active Lobby Waiting Room */}
          {activeLobby ? (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div className="md:col-span-3 space-y-4">
                <div className="p-4 rounded-xl bg-[#141c28] border border-white/10">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-white">{activeLobby.name}</span>
                        {!activeLobby.isPublic && <Lock size={13} className="text-amber-300" />}
                      </div>
                      <div className="text-xs text-white/65 mt-1">
                        {REGION_LABELS[activeLobby.region]} · {activeLobby.mode} ·{' '}
                        {activeLobby.playerCount}/{activeLobby.maxPlayers} players
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <button
                        onClick={handleCopyCode}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 font-mono text-xs font-bold cursor-pointer"
                        title="Copy room code"
                      >
                        {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                        {activeLobby.code}
                      </button>
                      <button
                        onClick={handleCopyLink}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/8 hover:bg-white/16 text-white/80 text-[11px] font-semibold cursor-pointer"
                        title="Copy shareable invite link"
                      >
                        {copiedLink ? <Check size={11} /> : <Link2 size={11} />}
                        {copiedLink ? 'Link Copied!' : 'Copy Invite Link'}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="text-[11px] uppercase tracking-wider font-semibold text-white/50">
                      Players in Lobby
                    </div>
                    {activeLobby.players.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/5 border border-white/8"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              p.protagonist === 'lucas' ? 'bg-emerald-400' : 'bg-amber-400'
                            }`}
                          />
                          <span className="text-sm font-semibold text-white">{p.name}</span>
                          <span className="text-[10px] uppercase font-bold text-white/50">
                            {p.protagonist}
                          </span>
                          {p.isHost && (
                            <span className="text-[10px] font-bold uppercase text-amber-300">
                              Host
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[11px] font-bold ${
                            p.ready ? 'text-emerald-300' : 'text-white/45'
                          }`}
                        >
                          {p.ready ? 'Ready' : 'Not Ready'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => netClient.setReady(!(selfPlayer?.ready ?? false))}
                    className={`px-4 py-2.5 rounded-lg text-sm font-bold cursor-pointer border transition-colors ${
                      selfPlayer?.ready
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                        : 'bg-white/10 border-white/20 text-white hover:bg-white/18'
                    }`}
                  >
                    {selfPlayer?.ready ? 'Ready!' : 'Mark Ready'}
                  </button>
                  <button
                    disabled={!canStart}
                    onClick={() => {
                      if (activeLobby.started) {
                        onEnterOnlineWorld(activeLobby, playerName.trim() || 'Driver', protagonist);
                      } else {
                        netClient.startLobby();
                      }
                    }}
                    className="flex-1 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-white/40 text-[#12100a] font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play size={15} className="fill-current" />
                    {activeLobby.started ? 'Enter Lobby World' : canStart ? 'Start Session' : 'Waiting for Host…'}
                  </button>
                  <button
                    onClick={() => netClient.leaveLobby()}
                    className="px-3.5 py-2.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-red-200 text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut size={14} />
                    Leave
                  </button>
                </div>
              </div>

              {/* Lobby Chat */}
              <div className="md:col-span-2 flex flex-col rounded-xl bg-[#141c28] border border-white/10 overflow-hidden min-h-[260px]">
                <div className="px-3.5 py-2.5 border-b border-white/10 text-xs font-semibold text-white/75">
                  Lobby Chat
                </div>
                <div className="flex-1 p-3 space-y-2 overflow-y-auto max-h-[240px]">
                  {activeLobby.chat.length === 0 ? (
                    <div className="text-xs text-white/40 italic">No messages yet. Say hi!</div>
                  ) : (
                    activeLobby.chat.map((c) => (
                      <div key={c.id} className="text-xs leading-snug">
                        <span className="font-bold text-sky-300">{c.senderName}: </span>
                        <span className="text-white/88 break-words">{c.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleSendChat} className="flex gap-1.5 p-2 border-t border-white/10 bg-[#0d131d]">
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    maxLength={180}
                    placeholder="Type message…"
                    className="flex-1 px-2.5 py-1.5 rounded bg-white/8 text-xs text-white placeholder:text-white/40 outline-none focus:ring-1 focus:ring-sky-400"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-[#07111a] font-bold cursor-pointer"
                    aria-label="Send message"
                  >
                    <Send size={13} />
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <>
              {/* Profile Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#141c28] border border-white/10">
                <label className="sm:col-span-2 block">
                  <span className="text-[11px] font-semibold text-white/60 uppercase tracking-wider">
                    Player Name
                  </span>
                  <input
                    value={playerName}
                    onChange={(e) => saveName(e.target.value)}
                    maxLength={20}
                    placeholder="Enter name"
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#0b1018] border border-white/15 text-sm text-white outline-none focus:border-sky-400"
                  />
                </label>
                <div>
                  <span className="text-[11px] font-semibold text-white/60 uppercase tracking-wider block">
                    Character
                  </span>
                  <div className="mt-1 grid grid-cols-2 gap-1.5">
                    {(['gabe', 'lucas'] as ProtagonistId[]).map((id) => (
                      <button
                        key={id}
                        onClick={() => setProtagonist(id)}
                        className={`py-2 rounded-lg text-xs font-bold uppercase cursor-pointer border transition-colors ${
                          protagonist === id
                            ? id === 'lucas'
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                              : 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-white/6 border-white/12 text-white/65 hover:bg-white/12'
                        }`}
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
                <button
                  onClick={() => setTab('browse')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    tab === 'browse' ? 'bg-sky-500 text-[#07111a]' : 'bg-white/8 text-white/75 hover:bg-white/14'
                  }`}
                >
                  <Users size={14} />
                  Browse Lobbies ({lobbies.length})
                </button>
                <button
                  onClick={() => setTab('create')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    tab === 'create' ? 'bg-sky-500 text-[#07111a]' : 'bg-white/8 text-white/75 hover:bg-white/14'
                  }`}
                >
                  <Plus size={14} />
                  Create Lobby
                </button>
                <button
                  onClick={() => setTab('code')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    tab === 'code' ? 'bg-sky-500 text-[#07111a]' : 'bg-white/8 text-white/75 hover:bg-white/14'
                  }`}
                >
                  <Hash size={14} />
                  Join by Code
                </button>
                {tab === 'browse' && (
                  <button
                    onClick={() => netClient.refreshLobbies()}
                    className="ml-auto px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-white/80 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={13} />
                    Refresh
                  </button>
                )}
              </div>

              {tab === 'browse' && (
                <div className="space-y-2.5">
                  {transport === 'p2p' ? (
                    <div className="p-5 rounded-xl bg-[#141c28] border border-sky-400/25 space-y-3 text-sm text-white/80">
                      <p className="leading-relaxed">
                        On GitHub Pages, online multiplayer runs directly browser-to-browser! Click <strong>Create Lobby</strong> to get a room code or invite link, or <strong>Join by Code</strong> to hop into a friend&apos;s room.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => setTab('create')}
                          className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#12100a] text-xs font-extrabold uppercase cursor-pointer"
                        >
                          Create Lobby
                        </button>
                        <button
                          onClick={() => setTab('code')}
                          className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#07111a] text-xs font-extrabold uppercase cursor-pointer"
                        >
                          Join by Code
                        </button>
                      </div>
                      <div className="pt-3 border-t border-white/10">
                        <span className="text-[11px] uppercase tracking-wider text-white/50 font-semibold block mb-1.5">
                          Optional: Custom Lobby Server URL (wss://)
                        </span>
                        <div className="flex gap-2">
                          <input
                            value={customServer}
                            onChange={(e) => setCustomServer(e.target.value)}
                            placeholder="wss://your-server.example/ws"
                            className="flex-1 px-3 py-1.5 rounded-lg bg-[#0b1018] border border-white/15 text-xs text-white placeholder:text-white/35 outline-none focus:border-sky-400"
                          />
                          <button
                            onClick={() => netClient.setCustomServerUrl(customServer)}
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                          >
                            Connect
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : lobbies.length === 0 ? (
                    <div className="p-6 text-center rounded-xl bg-[#141c28] border border-white/10 text-sm text-white/60">
                      No public lobbies open yet. Create one to start a session!
                    </div>
                  ) : (
                    lobbies.map((l) => (
                      <div
                        key={l.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#141c28] border border-white/10 hover:border-sky-400/35 transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">{l.name}</span>
                            <span className="text-[11px] font-mono text-sky-300">{l.code}</span>
                            {l.started && (
                              <span className="text-[10px] font-bold uppercase text-emerald-300">
                                In Session
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-white/60 mt-1">
                            {REGION_LABELS[l.region]} · {l.mode}
                            {l.hostName ? ` · Host: ${l.hostName}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-white/80 tabular-nums">
                            {l.playerCount}/{l.maxPlayers}
                          </span>
                          <button
                            disabled={status !== 'connected' || l.playerCount >= l.maxPlayers}
                            onClick={() =>
                              netClient.joinLobby({
                                lobbyId: l.id,
                                playerName: playerName.trim() || 'Driver',
                                protagonist,
                              })
                            }
                            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-white/40 text-[#12100a] text-xs font-extrabold uppercase cursor-pointer"
                          >
                            Join
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'create' && (
                <div className="p-4 rounded-xl bg-[#141c28] border border-white/10 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-white/60 uppercase">Lobby Name</span>
                      <input
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        maxLength={32}
                        className="mt-1 w-full px-3 py-2 rounded-lg bg-[#0b1018] border border-white/15 text-sm text-white outline-none focus:border-sky-400"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-white/60 uppercase">Starting City</span>
                      <select
                        value={newRegion}
                        onChange={(e) => setNewRegion(e.target.value as LobbyRegion)}
                        className="mt-1 w-full px-3 py-2 rounded-lg bg-[#0b1018] border border-white/15 text-sm text-white outline-none"
                      >
                        <option value="tricities">Tri-Cities, WA</option>
                        <option value="yakima">Yakima, WA</option>
                        <option value="portland">Portland, OR</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-white/60 uppercase">Mode</span>
                      <select
                        value={newMode}
                        onChange={(e) => setNewMode(e.target.value as LobbyMode)}
                        className="mt-1 w-full px-3 py-2 rounded-lg bg-[#0b1018] border border-white/15 text-sm text-white outline-none"
                      >
                        {MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-white/60 uppercase">
                        Max Players ({newMax})
                      </span>
                      <input
                        type="range"
                        min={2}
                        max={12}
                        value={newMax}
                        onChange={(e) => setNewMax(Number(e.target.value))}
                        className="mt-2.5 w-full accent-sky-400"
                      />
                    </label>
                  </div>
                  <label className="flex items-center gap-2.5 text-xs text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newPublic}
                      onChange={(e) => setNewPublic(e.target.checked)}
                      className="accent-sky-400"
                    />
                    List publicly so anyone can browse and join
                  </label>
                  <button
                    disabled={status !== 'connected'}
                    onClick={() =>
                      netClient.createLobby({
                        name: newName.trim() || 'Tri-Cities Crew',
                        region: newRegion,
                        mode: newMode,
                        maxPlayers: newMax,
                        isPublic: newPublic,
                        playerName: playerName.trim() || 'Driver',
                        protagonist,
                      })
                    }
                    className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-white/40 text-[#12100a] font-extrabold text-sm uppercase tracking-wide cursor-pointer"
                  >
                    Create Lobby
                  </button>
                </div>
              )}

              {tab === 'code' && (
                <div className="p-4 rounded-xl bg-[#141c28] border border-white/10 space-y-3">
                  <label className="block">
                    <span className="text-[11px] font-semibold text-white/60 uppercase">
                      Enter 5-Character Room Code
                    </span>
                    <input
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 8))}
                      placeholder="e.g. TRI50"
                      className="mt-1 w-full px-3 py-2.5 rounded-lg bg-[#0b1018] border border-white/15 font-mono text-base uppercase tracking-widest text-white outline-none focus:border-sky-400"
                    />
                  </label>
                  <button
                    disabled={status !== 'connected' || joinCode.trim().length < 3}
                    onClick={() =>
                      netClient.joinLobby({
                        code: joinCode.trim(),
                        playerName: playerName.trim() || 'Driver',
                        protagonist,
                      })
                    }
                    className="w-full py-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-white/10 disabled:text-white/40 text-[#07111a] font-extrabold text-sm uppercase tracking-wide cursor-pointer"
                  >
                    Join Lobby
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
