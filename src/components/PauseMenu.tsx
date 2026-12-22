import { useState } from 'react';
import {
  Globe,
  Home,
  Map,
  Play,
  RotateCcw,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { HudSnapshot, TimeOfDay } from '../game/types';

interface Props {
  hud: HudSnapshot;
  onResume: () => void;
  onOpenMap: () => void;
  onOpenPhone: () => void;
  onOpenOnline: () => void;
  onSetTimeOfDay: (tod: TimeOfDay) => void;
  onToggleAutoDayNight: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
}

const TIMES: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'golden', label: 'Golden' },
  { id: 'noon', label: 'Noon' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

export function PauseMenu({
  hud,
  onResume,
  onOpenMap,
  onOpenPhone,
  onOpenOnline,
  onSetTimeOfDay,
  onToggleAutoDayNight,
  onToggleMute,
  onRestart,
  onQuitToTitle,
}: Props) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/72 pointer-events-auto">
      <div className="w-full max-w-2xl rounded-xl border border-white/20 bg-[#12171f] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/12 bg-[#0d1117]">
          <div>
            <h2
              className="text-4xl font-extrabold italic uppercase tracking-wide text-white leading-none"
              style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
            >
              Paused
            </h2>
            <p className="text-xs text-white/65 mt-1">{hud.zoneName}</p>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-white/50 font-medium uppercase tracking-wider">Cash</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-emerald-400">
              ${hud.cash.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Main Actions & Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-6">
          <div className="flex flex-col gap-2.5">
            <button
              onClick={onResume}
              className="w-full py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#12100a] font-extrabold text-sm tracking-wide uppercase flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Play size={16} className="fill-current" />
              Resume Game
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={onOpenMap}
                className="py-2.5 px-2 rounded-lg bg-[#19202b] hover:bg-[#232d3d] text-white border border-white/12 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Map size={14} className="text-purple-400" />
                GPS Map
              </button>
              <button
                onClick={onOpenPhone}
                className="py-2.5 px-2 rounded-lg bg-[#19202b] hover:bg-[#232d3d] text-white border border-white/12 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Smartphone size={14} className="text-emerald-400" />
                Phone
              </button>
              <button
                onClick={onOpenOnline}
                className="py-2.5 px-2 rounded-lg bg-[#19202b] hover:bg-[#232d3d] text-white border border-sky-400/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Globe size={14} className="text-sky-400" />
                {hud.onlineConnected ? `${hud.onlinePlayerCount} Online` : 'Online'}
              </button>
            </div>

            <button
              onClick={onToggleMute}
              className="w-full py-2.5 px-3 rounded-lg bg-[#19202b] hover:bg-[#232d3d] text-white border border-white/12 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {hud.muted ? (
                <>
                  <VolumeX size={15} className="text-red-400" />
                  Unmute Audio
                </>
              ) : (
                <>
                  <Volume2 size={15} className="text-sky-400" />
                  Audio On (Click to Mute)
                </>
              )}
            </button>

            <div className="p-3 rounded-lg bg-[#19202b] border border-white/10">
              <div className="flex items-center justify-between text-[11px] font-semibold text-white/75 mb-2">
                <span className="flex items-center gap-1.5">
                  <Sun size={13} className="text-amber-300" />
                  Time of Day
                </span>
                <button
                  onClick={onToggleAutoDayNight}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase cursor-pointer border transition-colors ${
                    hud.autoDayNight
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-white/6 border-white/12 text-white/55'
                  }`}
                >
                  Auto Cycle: {hud.autoDayNight ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {TIMES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => onSetTimeOfDay(t.id)}
                    className={`py-1.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                      hud.timeOfDay === t.id
                        ? 'bg-amber-500 text-[#12100a]'
                        : 'bg-white/6 text-white/70 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    return;
                  }
                  setConfirmReset(false);
                  onRestart();
                }}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
                  confirmReset
                    ? 'bg-red-600 hover:bg-red-500 text-white border-red-400'
                    : 'bg-[#19202b] hover:bg-red-950/50 text-red-300 border-red-500/25'
                }`}
              >
                <RotateCcw size={13} />
                {confirmReset ? 'Confirm Reset?' : 'New Game'}
              </button>
              <button
                onClick={onQuitToTitle}
                className="py-2 px-3 rounded-lg bg-[#19202b] hover:bg-[#232d3d] text-white/85 border border-white/12 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Home size={13} />
                Title Screen
              </button>
            </div>
          </div>

          {/* Right Column: Stats & Controls */}
          <div className="flex flex-col gap-3">
            <div className="p-4 rounded-lg bg-[#19202b] border border-white/10">
              <div className="text-[11px] uppercase tracking-wider font-bold text-white/55 mb-2.5">
                Progress Stats
              </div>
              <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs">
                <div className="text-white/65">Story Chapter</div>
                <div className="text-right font-mono font-bold text-white">
                  {hud.storyComplete ? 'Complete' : `${hud.storyChapterNum} / ${hud.storyTotalChapters}`}
                </div>
                <div className="text-white/65">Side Quests</div>
                <div className="text-right font-mono font-bold text-cyan-300">
                  {hud.sideQuestsDone} / {hud.sideQuestsTotal}
                </div>
                <div className="text-white/65">Houses Owned</div>
                <div className="text-right font-mono font-bold text-amber-300">
                  {hud.ownedHouses.length}
                </div>
                <div className="text-white/65">Wardrobe Items</div>
                <div className="text-right font-mono font-bold text-fuchsia-300">
                  {hud.ownedClothes.length}
                </div>
                <div className="text-white/65">Shifts Completed</div>
                <div className="text-right font-mono font-bold text-emerald-300">
                  {hud.shiftsCompleted}
                </div>
                <div className="text-white/65">Trash Cleaned</div>
                <div className="text-right font-mono font-bold text-amber-300">
                  {hud.trashPickedTotal}
                </div>
                <div className="text-white/65">House Decor</div>
                <div className="text-right font-mono font-bold text-sky-300">
                  {hud.houseDecorOwned.length}
                </div>
                <div className="text-white/65">Best Cash</div>
                <div className="text-right font-mono font-bold text-emerald-300">
                  ${hud.bestCash.toLocaleString()}
                </div>
                <div className="text-white/65">Hidden Stashes</div>
                <div className="text-right font-mono font-bold text-yellow-300">
                  {hud.stashesCollected} / {hud.stashesTotal}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#19202b] border border-white/10">
              <div className="text-[11px] uppercase tracking-wider font-bold text-white/55 mb-2.5">
                Controls
              </div>
              <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[11px]">
                <span className="font-mono font-bold text-amber-300">WASD</span>
                <span className="text-white/75">Drive, Fly, or Walk</span>
                <span className="font-mono font-bold text-amber-300">Mouse</span>
                <span className="text-white/75">Look around · Right-click to lock</span>
                <span className="font-mono font-bold text-amber-300">Click</span>
                <span className="text-white/75">Shoot / Punch</span>
                <span className="font-mono font-bold text-amber-300">E</span>
                <span className="text-white/75">Enter / Exit cars & buildings</span>
                <span className="font-mono font-bold text-amber-300">B</span>
                <span className="text-white/75">Shop / Building Activity</span>
                <span className="font-mono font-bold text-amber-300">T</span>
                <span className="text-white/75">Talk to NPCs</span>
                <span className="font-mono font-bold text-amber-300">V</span>
                <span className="text-white/75">Swap Gabe / Lucas</span>
                <span className="font-mono font-bold text-amber-300">Tab / N</span>
                <span className="text-white/75">GPS Map</span>
                <span className="font-mono font-bold text-amber-300">P</span>
                <span className="text-white/75">Burner Phone</span>
                <span className="font-mono font-bold text-amber-300">Esc</span>
                <span className="text-white/75">Pause / Resume</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-3 border-t border-white/10 bg-[#0d1117] flex items-center justify-between text-xs text-white/60">
          <span>Press Esc to resume</span>
          <span>Playing as <strong className="text-white capitalize">{hud.protagonist}</strong></span>
        </div>
      </div>
    </div>
  );
}
