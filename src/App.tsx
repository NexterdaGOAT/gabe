import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Globe,
  Map,
  MapPin,
  Moon,
  Radio,
  RotateCcw,
  Smartphone,
  Star,
  Store,
  Sun,
  UserRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameEngine } from './game/GameEngine';
import { RadarMinimap } from './components/RadarMinimap';
import { ShopModal } from './components/ShopModal';
import { BuildingActivityModal } from './components/BuildingActivityModal';
import { WorldMapModal } from './components/WorldMapModal';
import { PhoneModal } from './components/PhoneModal';
import { PauseMenu } from './components/PauseMenu';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { Pause } from 'lucide-react';
import { DEFAULT_OUTFIT, DEFAULT_OWNED_CLOTHES, WEAPON_ORDER, WEAPON_SPECS } from './game/storyAndShops';
import { SHOP_ZONES } from './game/worldConfig';
import type { HudSnapshot, LandmarkId, TimeOfDay } from './game/types';

function formatGameClock(hoursRaw: number): string {
  const h = ((hoursRaw % 24) + 24) % 24;
  const totalMin = Math.floor(h * 60);
  const hh24 = Math.floor(totalMin / 60) % 24;
  const mm = totalMin % 60;
  const ampm = hh24 >= 12 ? 'PM' : 'AM';
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
  return `${hh12}:${mm.toString().padStart(2, '0')} ${ampm}`;
}

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  cash: 240,
  bestCash: 240,
  protagonist: 'gabe',
  health: 100,
  armor: 25,
  wasted: false,
  busted: false,
  bustProgress: 0,
  wantedLevel: 0,
  wantedCooldownPct: 0,
  zoneName: 'Highway 395 · Kennewick',
  speedMph: 0,
  altitudeFt: 0,
  gear: 0,
  inVehicle: true,
  isAircraft: false,
  vehicleKind: 'semi',
  vehicleName: 'Gabe Hauling Semi',
  vehicleHealth: 100,
  hasTrailer: true,
  interactPrompt: null,
  talkPrompt: null,
  shopPrompt: null,
  activeShop: null,
  insideBuilding: null,
  buildingPrompt: null,
  activeBuilding: null,
  ownedHouses: [],
  pendingRent: 0,
  mapOpen: false,
  phoneOpen: false,
  paused: false,
  waypoint: null,
  equippedWeapon: 'pistol',
  ownedWeapons: ['fists', 'pistol', 'rpg'],
  ownedClothes: [...DEFAULT_OWNED_CLOTHES],
  equippedOutfit: { ...DEFAULT_OUTFIT },
  ammo: { fists: 999, pistol: 48, smg: 0, shotgun: 0, rifle: 0, rpg: 4 },
  upgrades: { turbo: false, chassis: false },
  storyChapterNum: 1,
  storyTotalChapters: 7,
  storyComplete: false,
  storyTitle: 'Ch.1 · Midnight Cargo',
  storyObjective: 'Cross the Ed Hendler Cable Bridge into Pasco',
  storyDist: 470,
  sideQuestTitle: null,
  sideQuestObjective: null,
  sideQuestDist: 0,
  sideQuestTargetX: 0,
  sideQuestTargetZ: 0,
  sideQuestsDone: 0,
  sideQuestsTotal: 12,
  activeJob: null,
  shiftsCompleted: 0,
  hunger: 92,
  thirst: 90,
  energy: 95,
  hygiene: 95,
  fuel: 100,
  trashCarried: 0,
  trashMaxCarry: 6,
  trashPickedTotal: 0,
  trashDumpedTotal: 0,
  houseDecorOwned: ['sofa_slate', 'rug_rust', 'bed_blue'],
  houseDecorPlaced: {},
  pantry: { apples: 1, bread: 1, water_pack: 2 },
  isInsideHouse: false,
  dialogueSpeaker: null,
  dialogueText: null,
  toastText: null,
  toastSub: null,
  toastTone: 'gold',
  timeOfDay: 'golden',
  worldHours: 16.5,
  autoDayNight: true,
  onlineConnected: false,
  onlineLobbyName: null,
  onlineLobbyCode: null,
  onlinePlayerCount: 0,
  cameraMode: 'chase',
  radioStation: 'off',
  muted: false,
  airTime: 0,
  stuntTotal: 0,
  barriersSmashed: 0,
  enemiesDefeated: 0,
  stashesCollected: 0,
  stashesTotal: 10,
  playerX: -62.5,
  playerZ: 290,
  playerYaw: 0,
  missionTargetX: 120,
  missionTargetZ: -180,
  entities: [],
  npcs: [],
  hornActive: false,
  hasSavedProgress: false,
};

const LANDMARK_BUTTONS: Array<{ id: LandmarkId; label: string }> = [
  { id: 'depot', label: 'Depot' },
  { id: 'blue_bridge', label: '395' },
  { id: 'cable_bridge', label: 'Cable' },
  { id: 'mall', label: 'Mall' },
  { id: 'armory', label: 'Armory' },
  { id: 'airport', label: 'Airport' },
  { id: 'clover_island', label: 'Clover' },
  { id: 'richland', label: 'Richland' },
];

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'golden', label: 'Golden' },
  { id: 'noon', label: 'Noon' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [dockOpen, setDockOpen] = useState(true);
  const [joinCodeFromUrl] = useState<string | null>(() => {
    try {
      const code = new URLSearchParams(window.location.search).get('join');
      return code ? code.trim().toUpperCase().slice(0, 8) : null;
    } catch {
      return null;
    }
  });
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(joinCodeFromUrl));
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let engine: GameEngine | null = null;
    try {
      engine = new GameEngine(
        el,
        (snap) => setHud(snap),
        (msg) => setBootError(msg ? msg : null)
      );
      engineRef.current = engine;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setBootError(msg || 'Failed to start the 3D engine.');
    }
    return () => {
      try {
        engine?.dispose();
      } catch {
        // ignore cleanup errors
      }
      engineRef.current = null;
    };
  }, []);

  const toastColors =
    hud.toastTone === 'green'
      ? 'border-emerald-400/60 bg-[#0d2219]/92 text-emerald-100'
      : hud.toastTone === 'red'
      ? 'border-red-400/60 bg-[#2a1012]/92 text-red-100'
      : hud.toastTone === 'blue'
      ? 'border-sky-400/60 bg-[#0f1d2e]/92 text-sky-100'
      : 'border-amber-400/70 bg-[#221a0c]/92 text-amber-100';

  const nearbyShopInfo = hud.shopPrompt ? SHOP_ZONES.find((s) => s.id === hud.shopPrompt) : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#12161d] text-white">
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {bootError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1016]/96 p-6">
          <div className="max-w-md w-full rounded-xl border border-amber-400/40 bg-[#141a24] p-6 text-center shadow-2xl">
            <h2 className="text-xl font-bold text-amber-300">Game could not start</h2>
            <p className="mt-2 text-sm text-white/80 leading-relaxed break-words">{bootError}</p>
            <p className="mt-3 text-xs text-white/60">
              Try enabling hardware acceleration in your browser or opening this page in Chrome, Edge, or Firefox.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#12100a] font-bold text-sm cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      )}

      {/* Title Screen over Live Sweeping Tri-Cities Flyover */}
      {hud.mode === 'title' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12 pointer-events-none bg-gradient-to-t from-[#0b1016]/88 via-[#0b1016]/28 to-[#0b1016]/55">
          <div className="flex items-center justify-between text-xs tracking-wide text-white/85">
            <span className="font-medium">Tri-Cities, Washington · The Columbia Corridor</span>
            <span className="font-mono tabular-nums">Best ${hud.bestCash.toLocaleString()}</span>
          </div>

          <div className="max-w-2xl pointer-events-auto">
            <p className="text-sm font-medium text-amber-300 mb-2">
              7-Chapter Story · Cable Bridge · Columbia Center Mall · PSC Airport · Highway 395
            </p>
            <h1
              className="font-black italic uppercase leading-[0.88] tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.8)]"
              style={{
                fontFamily: '"Barlow Condensed", sans-serif',
                fontSize: 'clamp(3.75rem, 9.5vw, 7.25rem)',
                textWrap: 'balance',
              }}
            >
              Gabe Theft Auto
            </h1>
            <p className="mt-4 max-w-xl text-sm md:text-base text-white/88 leading-relaxed">
              Play as Gabe or Lucas across the Tri-Cities. Steal semi trucks, hypercars, muscle cars, SUVs, and superbikes, fire explosive RPGs, collect hidden cash stashes, outrun WSP patrol cars and the pursuit chopper before getting busted, and fly out of Tri-Cities Airport.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => engineRef.current?.startGame()}
                className="px-8 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-[#12100a] font-bold text-base tracking-wide transition-colors cursor-pointer shadow-lg shadow-black/40 whitespace-nowrap shrink-0"
              >
                {hud.hasSavedProgress ? 'Continue Story' : 'Play'}
              </button>
              <button
                onClick={() => setOnlineOpen(true)}
                className="px-6 py-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-[#07111a] font-bold text-base tracking-wide transition-colors cursor-pointer shadow-lg shadow-black/40 flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Globe size={18} />
                Online
              </button>
              {hud.hasSavedProgress && (
                <button
                  onClick={() => engineRef.current?.startNewGame()}
                  className="px-5 py-3.5 rounded-lg bg-white/12 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  New Game
                </button>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/75 font-mono">
              <span>WASD Drive / Fly</span>
              <span aria-hidden="true">·</span>
              <span>T Talk / Quests</span>
              <span aria-hidden="true">·</span>
              <span>Click / G Shoot</span>
              <span aria-hidden="true">·</span>
              <span>1–6 Guns &amp; RPG</span>
              <span aria-hidden="true">·</span>
              <span>V Gabe / Lucas</span>
              <span aria-hidden="true">·</span>
              <span>Tab Map</span>
              <span aria-hidden="true">·</span>
              <span>P Phone</span>
              <span aria-hidden="true">·</span>
              <span>E Enter Buildings &amp; Rides</span>
              <span aria-hidden="true">·</span>
              <span>B Shops</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-white/65">
            <span>Kennewick</span>
            <span aria-hidden="true">·</span>
            <span>Pasco</span>
            <span aria-hidden="true">·</span>
            <span>Richland</span>
            <span aria-hidden="true">·</span>
            <span>I-182</span>
          </div>
        </div>
      )}

      {/* Active In-Game HUD */}
      {hud.mode === 'playing' && (
        <div className="fixed inset-0 z-10 pointer-events-none">
          {/* Subtle Center Crosshair when on foot with a firearm */}
          {!hud.inVehicle && !hud.activeShop && !hud.mapOpen && !hud.phoneOpen && hud.equippedWeapon !== 'fists' && (
            <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-75">
              <div className="w-5 h-5 relative">
                <div className="absolute top-1/2 left-0 right-0 h-[1.5px] -translate-y-1/2 bg-amber-300" />
                <div className="absolute left-1/2 top-0 bottom-0 w-[1.5px] -translate-x-1/2 bg-amber-300" />
              </div>
            </div>
          )}

          {/* Live Arrest / BUSTED Progress Bar */}
          {hud.bustProgress > 0 && !hud.busted && (
            <div className="fixed top-28 left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-1">
              <div
                className="text-xl font-black italic uppercase tracking-wider text-red-400 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
                style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
              >
                WSP Closing In — Escape!
              </div>
              <div className="w-52 h-2.5 rounded-full bg-black/75 border border-red-400/60 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-red-500 transition-all duration-75"
                  style={{ width: `${Math.min(100, hud.bustProgress)}%` }}
                />
              </div>
            </div>
          )}

          {/* Top-Left: Landmark Zone + Story Chapter Card */}
          <div className="absolute top-4 left-4 md:top-5 md:left-5 max-w-xs">
            <div className="flex items-center gap-2 text-[11px] font-medium text-amber-300 tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              <span>{hud.zoneName}</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-white/90">
                {hud.worldHours >= 20 || hud.worldHours < 6 ? <Moon size={11} className="text-sky-300" /> : <Sun size={11} className="text-amber-300" />}
                {formatGameClock(hud.worldHours)}
              </span>
              {hud.onlineConnected && (
                <span className="inline-flex items-center gap-1 text-sky-300 font-mono tabular-nums">
                  <Globe size={11} />
                  {hud.onlineLobbyCode} ({hud.onlinePlayerCount})
                </span>
              )}
            </div>
            <div className="mt-1 px-3 py-2 rounded-lg bg-[#0d1218]/85 border border-white/15">
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className="text-base font-bold text-white leading-tight truncate"
                  style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
                >
                  {hud.storyTitle}
                </span>
                {!hud.storyComplete && (
                  <span className="font-mono tabular-nums text-xs text-amber-300 shrink-0">
                    {hud.storyDist}m
                  </span>
                )}
              </div>
              <div className="text-[11px] text-white/75 leading-snug mt-0.5">
                {hud.storyObjective}
              </div>
            </div>

            {hud.sideQuestTitle && (
              <div className="mt-1.5 px-3 py-2 rounded-lg bg-[#08161d]/88 border border-cyan-400/45">
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className="text-sm font-bold text-cyan-200 leading-tight truncate"
                    style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
                  >
                    Side Quest · {hud.sideQuestTitle}
                  </span>
                  <span className="font-mono tabular-nums text-xs text-cyan-300 shrink-0">
                    {hud.sideQuestDist}m
                  </span>
                </div>
                <div className="text-[11px] text-cyan-100/80 leading-snug mt-0.5">
                  {hud.sideQuestObjective}
                </div>
              </div>
            )}

            {hud.activeJob && (
              <div className={`mt-1.5 px-3 py-2 rounded-lg border pointer-events-auto ${
                hud.activeJob.isLate
                  ? 'bg-[#2a1012]/90 border-red-400/60'
                  : 'bg-[#081c14]/90 border-emerald-400/55'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-bold leading-tight truncate ${
                      hud.activeJob.isLate ? 'text-red-200' : 'text-emerald-200'
                    }`}
                    style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
                  >
                    {hud.activeJob.phase === 'commute'
                      ? hud.activeJob.isLate
                        ? `LATE · ${hud.activeJob.workplace}`
                        : `CLOCK IN · ${hud.activeJob.workplace}`
                      : `WORKING · ${hud.activeJob.title}`}
                  </span>
                  <span className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                    hud.activeJob.isLate ? 'text-red-300' : 'text-amber-300'
                  }`}>
                    {hud.activeJob.phase === 'commute'
                      ? `${Math.max(0, Math.ceil(hud.activeJob.timeLeftSec))}s · ${hud.activeJob.dist}m`
                      : `${hud.activeJob.taskIndex + 1}/${hud.activeJob.totalTasks}`}
                  </span>
                </div>
                {hud.activeJob.phase === 'working' ? (
                  <div className="mt-1 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-emerald-100/85">
                      <span className="truncate">{hud.activeJob.taskLabel}</span>
                      <span className="font-mono text-emerald-300 shrink-0 ml-2">{hud.activeJob.taskProgressPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/60 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-100"
                        style={{ width: `${hud.activeJob.taskProgressPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center justify-between text-[11px] text-white/80">
                    <span>Pay ${hud.activeJob.pay} (+${hud.activeJob.onTimeBonus} on time)</span>
                    <button
                      onClick={() => engineRef.current?.cancelJob()}
                      className="text-[10px] font-mono text-red-300 hover:text-red-200 underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Top-Right: Cash, Wanted Stars & Weapon Selector */}
          <div className="absolute top-4 right-4 md:top-5 md:right-5 flex flex-col items-end gap-1.5">
            <div className="font-mono tabular-nums font-bold text-2xl md:text-3xl text-emerald-400 tracking-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              ${hud.cash.toLocaleString()}
            </div>
            <div className="flex items-center gap-1" aria-label={`Wanted level ${hud.wantedLevel} of 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  size={19}
                  className={
                    n <= hud.wantedLevel
                      ? 'fill-amber-400 text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]'
                      : 'fill-[#12161d]/70 text-white/28'
                  }
                />
              ))}
            </div>
            {hud.wantedLevel > 0 && (
              <div className="w-28 h-1 rounded-full bg-black/60 overflow-hidden">
                <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${hud.wantedCooldownPct}%` }} />
              </div>
            )}

            {/* Weapon Selector */}
            <div className="mt-1 flex flex-wrap justify-end items-center gap-1 pointer-events-auto max-w-[380px]">
              {WEAPON_ORDER.filter((w) => hud.ownedWeapons.includes(w)).map((wId, idx) => {
                const active = hud.equippedWeapon === wId;
                const spec = WEAPON_SPECS[wId];
                return (
                  <button
                    key={wId}
                    onClick={() => engineRef.current?.selectWeapon(wId)}
                    className={`px-2 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap border ${
                      active
                        ? 'bg-amber-500 text-[#12100a] border-amber-300 font-bold'
                        : 'bg-[#0d1218]/80 text-white/80 border-white/15 hover:text-white'
                    }`}
                  >
                    {idx + 1} {spec.shortName}
                    {wId !== 'fists' && ` ${hud.ammo[wId]}`}
                  </button>
                );
              })}
            </div>

            {/* Quick Action Buttons: Character, Map, Phone */}
            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                onClick={() => engineRef.current?.switchCharacter()}
                className="px-2 py-1 rounded text-[11px] font-medium bg-[#0d1218]/85 hover:bg-white/15 text-amber-300 border border-white/15 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Switch Protagonist (V)"
              >
                <UserRound size={12} />
                <span className="capitalize">{hud.protagonist}</span>
              </button>
              <button
                onClick={() => engineRef.current?.toggleMap()}
                className={`px-2 py-1 rounded text-[11px] font-medium border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  hud.mapOpen
                    ? 'bg-purple-500 text-white border-purple-300'
                    : 'bg-[#0d1218]/85 hover:bg-white/15 text-white/85 border-white/15'
                }`}
                title="GPS Map (Tab / N)"
              >
                <Map size={12} />
                <span>Map</span>
              </button>
              <button
                onClick={() => engineRef.current?.togglePhone()}
                className={`px-2 py-1 rounded text-[11px] font-medium border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  hud.phoneOpen
                    ? 'bg-emerald-500 text-[#0a140f] border-emerald-300 font-bold'
                    : 'bg-[#0d1218]/85 hover:bg-white/15 text-white/85 border-white/15'
                }`}
                title="Smartphone (P)"
              >
                <Smartphone size={12} />
                <span>Phone</span>
              </button>
              <button
                onClick={() => engineRef.current?.togglePause()}
                className={`px-2 py-1 rounded text-[11px] font-medium border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  hud.paused
                    ? 'bg-amber-500 text-[#12100a] border-amber-300 font-bold'
                    : 'bg-[#0d1218]/85 hover:bg-white/15 text-white/85 border-white/15'
                }`}
                title="Pause (Esc)"
              >
                <Pause size={12} />
                <span>Pause</span>
              </button>
            </div>
          </div>

          {/* Transient Toast Banner */}
          {hud.toastText && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-none">
              <div className={`px-5 py-2.5 rounded-lg border shadow-xl text-center ${toastColors}`}>
                <div
                  className="text-xl md:text-2xl font-extrabold italic tracking-wide leading-none"
                  style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
                >
                  {hud.toastText}
                </div>
                {hud.toastSub && <div className="text-xs text-white/85 mt-1">{hud.toastSub}</div>}
              </div>
            </div>
          )}

          {/* Airborne Stunt Live Timer */}
          {hud.airTime > 0.25 && (
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 text-center pointer-events-none">
              <div className="font-mono tabular-nums text-3xl font-bold text-amber-300 drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]">
                {hud.airTime.toFixed(1)}s AIR
              </div>
            </div>
          )}

          {/* Story Dialogue Subtitle Card */}
          {hud.dialogueText && !hud.activeShop && !hud.mapOpen && !hud.phoneOpen && (
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[min(600px,90vw)] pointer-events-auto">
              <div className="px-5 py-3.5 rounded-lg bg-[#0c1118]/92 border border-amber-400/45 shadow-2xl">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-amber-300 tracking-wide">
                    {hud.dialogueSpeaker}
                  </span>
                  <button
                    onClick={() => engineRef.current?.dismissDialogue()}
                    className="text-[11px] font-mono text-white/60 hover:text-white cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
                <p className="text-sm text-white/92 leading-relaxed">{hud.dialogueText}</p>
              </div>
            </div>
          )}

          {/* Contextual Shop, Building Activity, NPC Talk, or Vehicle/Building Enter Prompt */}
          {(nearbyShopInfo || hud.buildingPrompt || hud.interactPrompt || hud.talkPrompt) && !hud.activeShop && !hud.activeBuilding && !hud.mapOpen && !hud.phoneOpen && !hud.dialogueText && (
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 flex flex-wrap justify-center items-center gap-2 pointer-events-auto">
              {nearbyShopInfo && (
                <button
                  onClick={() => engineRef.current?.openShop(nearbyShopInfo.id)}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0a140f] font-bold text-sm shadow-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Store size={15} />
                  <span>[B] Open {nearbyShopInfo.name}</span>
                </button>
              )}
              {hud.buildingPrompt && (
                <button
                  onClick={() => engineRef.current?.openBuildingActivity()}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07140d] font-bold text-sm shadow-lg cursor-pointer whitespace-nowrap"
                >
                  {hud.buildingPrompt}
                </button>
              )}
              {hud.interactPrompt && (
                <button
                  onClick={() => engineRef.current?.triggerInteract()}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#12100a] font-bold text-sm shadow-lg cursor-pointer whitespace-nowrap"
                >
                  {hud.interactPrompt}
                </button>
              )}
              {hud.talkPrompt && (
                <button
                  onClick={() => engineRef.current?.talkToNearbyNpc()}
                  className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-[#06141a] font-bold text-sm shadow-lg cursor-pointer whitespace-nowrap"
                >
                  {hud.talkPrompt}
                </button>
              )}
            </div>
          )}

          {/* Bottom-Left: Radar Minimap + Health / Armor Bars */}
          <div className="absolute bottom-4 left-4 flex flex-col gap-1.5">
            <RadarMinimap hud={hud} />
            <div className="grid grid-cols-2 gap-1.5 w-[184px]">
              <div className="h-2 rounded-sm bg-black/65 overflow-hidden border border-white/15" title={`Health ${Math.round(hud.health)}%`}>
                <div className="h-full bg-emerald-400 transition-all duration-150" style={{ width: `${hud.health}%` }} />
              </div>
              <div className="h-2 rounded-sm bg-black/65 overflow-hidden border border-white/15" title={`Armor ${Math.round(hud.armor)}%`}>
                <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${hud.armor}%` }} />
              </div>
            </div>
            {/* Real-Life Daily Needs Mini-Meters (Food, Drink, Energy, Hygiene) */}
            <div className="grid grid-cols-4 gap-1 w-[184px]">
              <div className="h-1.5 rounded-sm bg-black/65 overflow-hidden border border-white/10" title={`Hunger ${hud.hunger}%`}>
                <div className={`h-full ${hud.hunger < 25 ? 'bg-red-500' : 'bg-amber-400'}`} style={{ width: `${hud.hunger}%` }} />
              </div>
              <div className="h-1.5 rounded-sm bg-black/65 overflow-hidden border border-white/10" title={`Thirst ${hud.thirst}%`}>
                <div className={`h-full ${hud.thirst < 25 ? 'bg-red-500' : 'bg-cyan-400'}`} style={{ width: `${hud.thirst}%` }} />
              </div>
              <div className="h-1.5 rounded-sm bg-black/65 overflow-hidden border border-white/10" title={`Energy ${hud.energy}%`}>
                <div className={`h-full ${hud.energy < 25 ? 'bg-red-500' : 'bg-yellow-300'}`} style={{ width: `${hud.energy}%` }} />
              </div>
              <div className="h-1.5 rounded-sm bg-black/65 overflow-hidden border border-white/10" title={`Hygiene ${hud.hygiene}%`}>
                <div className={`h-full ${hud.hygiene < 25 ? 'bg-red-500' : 'bg-teal-400'}`} style={{ width: `${hud.hygiene}%` }} />
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-white/75 px-0.5">
              <span>
                {hud.trashCarried > 0
                  ? `Trash ${hud.trashCarried}/${hud.trashMaxCarry} · Homes ${hud.ownedHouses.length}`
                  : `Stashes ${hud.stashesCollected}/${hud.stashesTotal} · Homes ${hud.ownedHouses.length}`}
              </span>
              <span>KO {hud.enemiesDefeated}</span>
            </div>
          </div>

          {/* Bottom-Right: Speedometer & Altitude */}
          <div className="absolute bottom-4 right-4 text-right">
            <div className="px-4 py-2.5 rounded-lg bg-[#0d1218]/86 border border-white/15 inline-flex flex-col items-end">
              <div className="flex items-baseline gap-2.5">
                {hud.isAircraft && (
                  <div className="text-right pr-2 border-r border-white/15">
                    <div className="font-mono tabular-nums text-lg font-bold text-sky-300 leading-none">
                      {hud.altitudeFt}
                    </div>
                    <div className="text-[9px] font-mono text-white/60">FT ALT</div>
                  </div>
                )}
                <span className="font-mono tabular-nums text-4xl font-bold leading-none text-white">
                  {hud.speedMph}
                </span>
                <div className="flex flex-col items-start text-[10px] font-mono text-amber-300 leading-tight">
                  <span>{hud.isAircraft ? 'KTS' : 'MPH'}</span>
                  <span>{hud.inVehicle ? (hud.isAircraft ? 'AIR' : hud.gear === 0 ? 'N' : `G${hud.gear}`) : 'FT'}</span>
                </div>
              </div>
              <div className="text-[11px] text-white/80 mt-1 flex items-center gap-1.5 whitespace-nowrap">
                <span>{hud.vehicleName}</span>
                {hud.hasTrailer && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300">53ft Trailer</span>
                  </>
                )}
              </div>
              {hud.inVehicle && (
                <div className="mt-1.5 w-full flex items-center gap-1.5 text-[9px] font-mono text-white/65">
                  <span className={hud.fuel < 20 ? 'text-red-400 font-bold' : 'text-amber-300'}>FUEL</span>
                  <div className="flex-1 h-1.5 rounded-full bg-black/65 overflow-hidden border border-white/10">
                    <div
                      className={`h-full transition-all duration-150 ${hud.fuel < 20 ? 'bg-red-500' : 'bg-amber-400'}`}
                      style={{ width: `${hud.fuel}%` }}
                    />
                  </div>
                  <span>{hud.fuel}%</span>
                </div>
              )}
            </div>
            <div className="mt-1.5 text-[10px] font-mono text-white/65 hidden md:block whitespace-nowrap">
              {hud.isAircraft
                ? 'WASD Fly · Space Climb · Q Descend · E Bail'
                : 'WASD · T Talk · E Enter · Click/G Shoot · V Switch · Tab Map · P Phone'}
            </div>
          </div>

          {/* Bottom-Center Collapsible Control Dock */}
          <div className="hidden lg:flex flex-col items-center fixed bottom-3 left-1/2 -translate-x-1/2 pointer-events-auto">
            <button
              onClick={() => setDockOpen((v) => !v)}
              className="px-3 py-1 rounded-t-md bg-[#0d1218]/88 border border-b-0 border-white/15 text-[11px] text-white/80 hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {dockOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
              <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
            </button>

            {dockOpen && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d1218]/90 border border-white/15 shadow-xl max-w-[94vw]">
                <div className="flex items-center gap-0.5 pr-2 border-r border-white/15">
                  <MapPin size={12} className="text-amber-400 shrink-0 mr-0.5" />
                  {LANDMARK_BUTTONS.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => engineRef.current?.teleportTo(b.id)}
                      className="px-1.5 py-1 rounded text-[11px] font-medium text-white/85 hover:bg-white/12 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-0.5 pr-2 border-r border-white/15">
                  <button
                    onClick={() => engineRef.current?.toggleAutoDayNight()}
                    className={`p-1 rounded cursor-pointer transition-colors ${hud.autoDayNight ? 'text-amber-300 hover:bg-white/12' : 'text-white/45 hover:bg-white/12'}`}
                    title={hud.autoDayNight ? 'Day/Night Cycle: ON (Click to pause)' : 'Day/Night Cycle: PAUSED (Click to resume)'}
                    aria-label="Toggle Day/Night Cycle"
                  >
                    {hud.worldHours >= 20 || hud.worldHours < 6 ? <Moon size={12} /> : <Sun size={12} />}
                  </button>
                  {TIME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => engineRef.current?.setTimeOfDay(t.id)}
                      className={`px-1.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.timeOfDay === t.id
                          ? 'bg-amber-500 text-[#12100a]'
                          : 'text-white/80 hover:bg-white/12 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    onClick={() => engineRef.current?.cycleCamera()}
                    className="px-1.5 py-1 rounded text-[11px] font-medium text-white/85 hover:bg-white/12 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    title="Cycle Camera (C)"
                  >
                    <Camera size={12} />
                    <span className="capitalize">{hud.cameraMode}</span>
                  </button>
                  <button
                    onClick={() => engineRef.current?.cycleRadio()}
                    className="px-1.5 py-1 rounded text-[11px] font-medium text-white/85 hover:bg-white/12 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    title="Cycle Radio (R)"
                  >
                    <Radio size={12} />
                    <span className="capitalize">{hud.radioStation}</span>
                  </button>
                  <button
                    onClick={() => engineRef.current?.toggleMute()}
                    className="p-1.5 rounded text-white/85 hover:bg-white/12 cursor-pointer"
                    title="Mute / Unmute (M)"
                    aria-label="Toggle Mute"
                  >
                    {hud.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  </button>
                  <button
                    onClick={() => engineRef.current?.respawnRig()}
                    className="p-1.5 rounded text-white/85 hover:bg-white/12 cursor-pointer"
                    title="Reset to Freight Depot"
                    aria-label="Reset to Freight Depot"
                  >
                    <RotateCcw size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Active Shop Modal */}
      {hud.activeShop && (
        <ShopModal
          shopId={hud.activeShop}
          hud={hud}
          onBuy={(item) => engineRef.current?.buyShopItem(item)}
          onEquipClothing={(id) => engineRef.current?.equipClothing(id)}
          onClose={() => engineRef.current?.closeShop()}
        />
      )}

      {/* Interactive Building Activity Modal (Casino, Houses, Schools, Hospital, Bank, etc.) */}
      {hud.activeBuilding && (
        <BuildingActivityModal
          building={hud.activeBuilding}
          hud={hud}
          onAction={(res) => engineRef.current?.applyBuildingAction(res)}
          onClockInJob={(label, x, z) => engineRef.current?.startJobAtBuilding(label, x, z)}
          onBuyDecor={(id) => engineRef.current?.buyHouseDecor(id)}
          onToggleDecor={(houseId, itemId) => engineRef.current?.toggleHouseDecor(houseId, itemId)}
          onBuyGrocery={(id) => engineRef.current?.buyGrocery(id)}
          onEatGrocery={(id) => engineRef.current?.eatGrocery(id)}
          onLifeAction={(act) => engineRef.current?.performLifeAction(act)}
          onTravel={(dest, mode) => engineRef.current?.travelToRegion(dest, mode)}
          onClose={() => engineRef.current?.closeBuildingActivity()}
        />
      )}

      {/* Pause Menu (Esc) */}
      {hud.paused && hud.mode === 'playing' && (
        <PauseMenu
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onOpenMap={() => engineRef.current?.toggleMap()}
          onOpenPhone={() => engineRef.current?.togglePhone()}
          onOpenOnline={() => setOnlineOpen(true)}
          onSetTimeOfDay={(tod) => engineRef.current?.setTimeOfDay(tod)}
          onToggleAutoDayNight={() => engineRef.current?.toggleAutoDayNight()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onRestart={() => engineRef.current?.startNewGame()}
          onQuitToTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Online Lobbies Modal (Main Menu & Pause Menu) */}
      <OnlineLobbyModal
        open={onlineOpen}
        defaultProtagonist={hud.protagonist}
        initialJoinCode={joinCodeFromUrl}
        onClose={() => setOnlineOpen(false)}
        onEnterOnlineWorld={(lobby, name, prot) => {
          setOnlineOpen(false);
          engineRef.current?.enterOnlineLobby(lobby, name, prot);
        }}
      />

      {/* Full-Screen Interactive GPS Map */}
      {hud.mapOpen && (
        <WorldMapModal
          hud={hud}
          onSetWaypoint={(x, z) => engineRef.current?.setWaypoint(x, z)}
          onTeleport={(id) => engineRef.current?.teleportTo(id)}
          onClose={() => engineRef.current?.toggleMap()}
        />
      )}

      {/* In-Game Smartphone */}
      {hud.phoneOpen && (
        <PhoneModal
          hud={hud}
          onSpawnRide={(kind) => engineRef.current?.phoneSpawnRide(kind)}
          onBribeCops={() => engineRef.current?.phoneBribeCops()}
          onCallMedic={() => engineRef.current?.phoneCallMedic()}
          onSwitchCharacter={() => engineRef.current?.switchCharacter()}
          onStartSideQuest={() => engineRef.current?.startNextSideQuest()}
          onStartJob={(jobId) => engineRef.current?.startJob(jobId)}
          onCancelJob={() => engineRef.current?.cancelJob()}
          onEatGrocery={(id) => engineRef.current?.eatGrocery(id)}
          onTravel={(dest, mode) => engineRef.current?.travelToRegion(dest, mode)}
          onSetWaypoint={(x, z) => engineRef.current?.setWaypoint(x, z)}
          onClose={() => engineRef.current?.togglePhone()}
        />
      )}

      {/* Busted Screen */}
      {hud.busted && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/78 pointer-events-none">
          <div
            className="text-7xl md:text-8xl font-black italic uppercase tracking-wider text-sky-400 drop-shadow-[0_4px_24px_rgba(56,189,248,0.55)]"
            style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
          >
            Busted
          </div>
          <p className="mt-2 text-sm text-white/85">Arrested by Washington State Patrol · -$85 Bail</p>
        </div>
      )}

      {/* Wasted Screen */}
      {hud.wasted && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/75 pointer-events-none">
          <div
            className="text-7xl md:text-8xl font-black italic uppercase tracking-wider text-red-500 drop-shadow-[0_4px_24px_rgba(239,68,68,0.5)]"
            style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
          >
            Wasted
          </div>
          <p className="mt-2 text-sm text-white/80">Respawning at Kadlec Medical · -$55</p>
        </div>
      )}
    </div>
  );
}
