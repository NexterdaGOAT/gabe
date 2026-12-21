import { useState } from 'react';
import {
  Briefcase,
  Car,
  Clock,
  Droplets,
  Flag,
  HeartPulse,
  Home,
  Plane,
  Route,
  ShieldOff,
  Trash2,
  UserRound,
  Utensils,
  X,
  Zap,
  Sparkles,
} from 'lucide-react';
import type { HudSnapshot, VehicleKind } from '../game/types';
import { TRI_CITIES_JOBS } from '../game/jobs';
import { GROCERY_CATALOG } from '../game/lifeSim';

interface Props {
  hud: HudSnapshot;
  onSpawnRide: (kind: VehicleKind) => void;
  onBribeCops: () => void;
  onCallMedic: () => void;
  onSwitchCharacter: () => void;
  onStartSideQuest: () => void;
  onStartJob: (jobId: string) => void;
  onCancelJob: () => void;
  onEatGrocery?: (itemId: string) => void;
  onTravel?: (dest: 'tricities' | 'yakima' | 'portland' | 'yakima_rest' | 'portland_rest', mode: 'fly' | 'drive') => void;
  onSetWaypoint?: (x: number, z: number) => void;
  onClose: () => void;
}

type PhoneTab = 'quick' | 'jobs' | 'travel' | 'life';

export function PhoneModal({
  hud,
  onSpawnRide,
  onBribeCops,
  onCallMedic,
  onSwitchCharacter,
  onStartSideQuest,
  onStartJob,
  onCancelJob,
  onEatGrocery,
  onTravel,
  onSetWaypoint,
  onClose,
}: Props) {
  const [tab, setTab] = useState<PhoneTab>('quick');

  const rides: Array<{ kind: VehicleKind; label: string; cost: number }> = [
    { kind: 'hypercar', label: 'Leonida GT-X Hypercar', cost: 85 },
    { kind: 'semi', label: 'Freightliner Semi + Trailer', cost: 95 },
    { kind: 'muscle', label: 'Basin Dominator V8', cost: 55 },
    { kind: 'bike', label: 'Hanford R1 Superbike', cost: 35 },
    { kind: 'suv', label: 'Columbia G-Class SUV', cost: 65 },
    { kind: 'helicopter', label: 'Tri-Cities Chopper', cost: 160 },
  ];

  const needs = [
    { label: 'Hunger', val: hud.hunger, color: 'bg-amber-400', icon: Utensils },
    { label: 'Thirst', val: hud.thirst, color: 'bg-sky-400', icon: Droplets },
    { label: 'Energy', val: hud.energy, color: 'bg-yellow-300', icon: Zap },
    { label: 'Hygiene', val: hud.hygiene, color: 'bg-emerald-400', icon: Sparkles },
  ];

  return (
    <div className="fixed bottom-24 right-5 z-30 w-80 rounded-2xl border-2 border-white/25 bg-[#10151c] shadow-2xl overflow-hidden pointer-events-auto">
      <div className="px-4 py-3 bg-[#1a222d] border-b border-white/12 flex items-center justify-between">
        <div>
          <div className="text-[10px] font-mono text-amber-300">TRI-CITIES WIRELESS</div>
          <div className="text-sm font-bold text-white">
            {hud.protagonist === 'gabe' ? 'Gabe’s Phone' : 'Lucas’s Phone'}
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close Phone"
        >
          <X size={16} />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-4 bg-[#0d1117] border-b border-white/10 text-[10px] font-bold">
        {([
          { id: 'quick', label: 'Quick' },
          { id: 'jobs', label: 'Jobs' },
          { id: 'travel', label: 'Travel' },
          { id: 'life', label: 'Life' },
        ] as Array<{ id: PhoneTab; label: string }>).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`py-2 cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-amber-500/20 text-amber-300 border-b-2 border-amber-400'
                : 'text-white/60 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-3 space-y-2 max-h-[58vh] overflow-y-auto">
        {tab === 'quick' && (
          <>
            <button
              onClick={onSwitchCharacter}
              className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-white/12 border border-white/10 flex items-center justify-between text-xs text-white cursor-pointer"
            >
              <span className="flex items-center gap-2 font-semibold">
                <UserRound size={15} className="text-amber-300" />
                Switch to {hud.protagonist === 'gabe' ? 'Lucas' : 'Gabe'}
              </span>
              <span className="font-mono text-white/55">V</span>
            </button>

            <button
              disabled={hud.wantedLevel === 0 || hud.cash < 220}
              onClick={onBribeCops}
              className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-white/12 disabled:opacity-40 border border-white/10 flex items-center justify-between text-xs text-white cursor-pointer disabled:cursor-not-allowed"
            >
              <span className="flex items-center gap-2 font-semibold">
                <ShieldOff size={15} className="text-sky-400" />
                Bribe WSP (Clear Stars)
              </span>
              <span className="font-mono text-amber-300">$220</span>
            </button>

            <button
              disabled={hud.health >= 100 || hud.cash < 45}
              onClick={onCallMedic}
              className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-white/12 disabled:opacity-40 border border-white/10 flex items-center justify-between text-xs text-white cursor-pointer disabled:cursor-not-allowed"
            >
              <span className="flex items-center gap-2 font-semibold">
                <HeartPulse size={15} className="text-emerald-400" />
                Instant Medkit &amp; Armor
              </span>
              <span className="font-mono text-amber-300">$45</span>
            </button>

            <button
              onClick={onStartSideQuest}
              className="w-full px-3 py-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 flex items-center justify-between text-xs text-white cursor-pointer"
            >
              <span className="flex items-center gap-2 font-semibold">
                <Flag size={15} className="text-cyan-300" />
                {hud.sideQuestTitle ? 'View Active Side Quest' : 'Pick Up Side Quest'}
              </span>
              <span className="font-mono text-cyan-300">
                {hud.sideQuestsDone}/{hud.sideQuestsTotal}
              </span>
            </button>

            <div className="pt-2 border-t border-white/10">
              <div className="text-[10px] font-mono text-white/55 px-1 mb-1.5 flex items-center gap-1">
                <Car size={12} /> VEHICLE DROP DELIVERY
              </div>
              <div className="space-y-1.5">
                {rides.map((r) => (
                  <button
                    key={r.kind}
                    disabled={hud.cash < r.cost}
                    onClick={() => onSpawnRide(r.kind)}
                    className="w-full px-3 py-2 rounded-lg bg-[#19202b] hover:bg-amber-500/20 disabled:opacity-40 border border-white/10 flex items-center justify-between text-[11px] text-white cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span className="font-medium truncate">{r.label}</span>
                    <span className="font-mono text-amber-300 shrink-0 ml-2">${r.cost}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'jobs' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono text-white/60 px-1">
              <span className="flex items-center gap-1">
                <Briefcase size={12} className="text-emerald-400" />
                REAL TIMED SHIFTS
              </span>
              <span>Done: {hud.shiftsCompleted}</span>
            </div>

            {hud.activeJob && (
              <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs">
                <div className="flex items-center justify-between font-bold text-emerald-200">
                  <span>{hud.activeJob.title}</span>
                  <button
                    onClick={onCancelJob}
                    className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-500/25 hover:bg-red-500/40 text-red-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <div className="text-[11px] text-emerald-100/80 mt-0.5">
                  {hud.activeJob.workplace} · {hud.activeJob.phase === 'commute' ? `${hud.activeJob.dist}m away` : hud.activeJob.taskLabel}
                </div>
              </div>
            )}

            {TRI_CITIES_JOBS.map((job) => {
              const isActive = hud.activeJob?.id === job.id;
              return (
                <div
                  key={job.id}
                  className={`p-2.5 rounded-lg border ${
                    isActive
                      ? 'bg-emerald-500/10 border-emerald-400/40'
                      : 'bg-[#19202b] border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{job.title}</div>
                      <div className="text-[10px] text-white/60 truncate">{job.workplace}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-bold text-emerald-300">${job.pay}</div>
                      <div className="text-[9px] font-mono text-amber-300">+${job.onTimeBonus} bonus</div>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-white/55 flex items-center gap-1">
                      <Clock size={10} /> {Math.round(job.commuteSec)}s commute · {job.tasks.length} tasks
                    </span>
                    <button
                      onClick={() => (isActive ? onCancelJob() : onStartJob(job.id))}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer ${
                        isActive
                          ? 'bg-red-500/25 hover:bg-red-500/40 text-red-200'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-[#07140d]'
                      }`}
                    >
                      {isActive ? 'Cancel' : 'Take Shift'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'travel' && (
          <div className="space-y-2">
            <div className="text-[10px] font-mono text-sky-300 px-1 flex items-center gap-1">
              <Plane size={12} /> CHARTER FLIGHTS (BUY TICKETS)
            </div>
            <button
              disabled={hud.cash < 85}
              onClick={() => onTravel?.('yakima', 'fly')}
              className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-sky-500/20 disabled:opacity-40 border border-white/10 flex items-center justify-between text-xs text-white cursor-pointer"
            >
              <span className="text-left">
                <div className="font-bold">Fly to Yakima (YKM)</div>
                <div className="text-[10px] text-white/60">Big Valley · SunDome · Orchards · Mt. Adams</div>
              </span>
              <span className="font-mono font-bold text-amber-300">$85</span>
            </button>
            <button
              disabled={hud.cash < 145}
              onClick={() => onTravel?.('portland', 'fly')}
              className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-sky-500/20 disabled:opacity-40 border border-white/10 flex items-center justify-between text-xs text-white cursor-pointer"
            >
              <span className="text-left">
                <div className="font-bold">Fly to Portland (PDX)</div>
                <div className="text-[10px] text-white/60">3 Bridges · Big Pink · OMSI · Voodoo</div>
              </span>
              <span className="font-mono font-bold text-amber-300">$145</span>
            </button>
            <button
              disabled={hud.cash < 85}
              onClick={() => onTravel?.('tricities', 'fly')}
              className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-sky-500/20 disabled:opacity-40 border border-white/10 flex items-center justify-between text-xs text-white cursor-pointer"
            >
              <span className="text-left">
                <div className="font-bold">Fly Home to Tri-Cities (PSC)</div>
                <div className="text-[10px] text-white/60">Kennewick · Pasco · Richland</div>
              </span>
              <span className="font-mono font-bold text-amber-300">$85</span>
            </button>

            <div className="pt-2 border-t border-white/10 text-[10px] font-mono text-emerald-300 px-1 flex items-center gap-1">
              <Route size={12} /> DRIVE THROUGH HIGHWAY TUNNELS
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-400/25 text-[10px] text-white/75 leading-relaxed">
              No teleporting to rest stops — drive west into either Tri-Cities highway tunnel and keep driving to reach the rest stop!
            </div>
            <button
              onClick={() => {
                onSetWaypoint?.(-860, -180);
                onClose();
              }}
              className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-emerald-500/20 border border-emerald-400/25 flex items-center justify-between text-xs text-white cursor-pointer"
            >
              <span className="text-left">
                <div className="font-bold">GPS: I-82 Yakima Tunnel</div>
                <div className="text-[10px] text-white/60">West Pasco Ave → Prosser Rest Stop</div>
              </span>
              <span className="font-mono font-bold text-emerald-300">Route</span>
            </button>
            <button
              onClick={() => {
                onSetWaypoint?.(-860, 540);
                onClose();
              }}
              className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-emerald-500/20 border border-emerald-400/25 flex items-center justify-between text-xs text-white cursor-pointer"
            >
              <span className="text-left">
                <div className="font-bold">GPS: I-84 Portland Tunnel</div>
                <div className="text-[10px] text-white/60">West I-182 → Gorge Rest Stop</div>
              </span>
              <span className="font-mono font-bold text-emerald-300">Route</span>
            </button>
          </div>
        )}

        {tab === 'life' && (
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-[#19202b] border border-white/10 space-y-2">
              <div className="text-[10px] font-mono text-white/55 uppercase">Daily Needs</div>
              {needs.map((n) => {
                const Icon = n.icon;
                return (
                  <div key={n.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 text-white/85">
                        <Icon size={12} /> {n.label}
                      </span>
                      <span className={`font-mono font-bold ${n.val < 25 ? 'text-red-400' : 'text-white/80'}`}>
                        {n.val}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/55 overflow-hidden">
                      <div className={`h-full ${n.val < 25 ? 'bg-red-500' : n.color}`} style={{ width: `${n.val}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 rounded-lg bg-[#19202b] border border-emerald-400/25 space-y-1.5 text-xs">
              <div className="text-[10px] font-mono text-emerald-300 uppercase flex items-center gap-1">
                <Utensils size={12} /> My Groceries &amp; Snacks
              </div>
              {GROCERY_CATALOG.filter((g) => (hud.pantry[g.id] ?? 0) > 0).length === 0 ? (
                <div className="text-[10px] text-white/55">
                  Empty! Shop inside Costco, Safeway, WinCo, Orchard Market, or New Seasons.
                </div>
              ) : (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {GROCERY_CATALOG.filter((g) => (hud.pantry[g.id] ?? 0) > 0).map((g) => (
                    <div key={g.id} className="flex items-center justify-between gap-2 bg-black/25 px-2 py-1 rounded">
                      <span className="text-[11px] text-white truncate">
                        {g.name} <span className="font-mono text-amber-300">×{hud.pantry[g.id]}</span>
                      </span>
                      <button
                        onClick={() => onEatGrocery?.(g.id)}
                        className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-[#07140d] font-bold text-[10px] cursor-pointer shrink-0"
                      >
                        {g.tag === 'drink' ? 'Drink' : 'Eat'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-[#19202b] border border-white/10 space-y-1.5 text-xs">
              <div className="text-[10px] font-mono text-white/55 uppercase flex items-center gap-1">
                <Trash2 size={12} className="text-amber-300" /> City Cleanup
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Carrying Bags</span>
                <span className="font-mono font-bold text-amber-300">{hud.trashCarried} / {hud.trashMaxCarry}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Total Picked Up</span>
                <span className="font-mono font-bold text-white">{hud.trashPickedTotal}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Dumped in Bins</span>
                <span className="font-mono font-bold text-emerald-300">{hud.trashDumpedTotal}</span>
              </div>
              <div className="text-[10px] text-white/55 pt-1">
                Walk near street litter &amp; press <strong className="text-amber-300">E</strong> to pick up (+$2), then dump in green bins (+$4/bag + $8 bonus)!
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#19202b] border border-white/10 space-y-1.5 text-xs">
              <div className="text-[10px] font-mono text-white/55 uppercase flex items-center gap-1">
                <Home size={12} className="text-emerald-300" /> Home &amp; Decor
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Houses Owned</span>
                <span className="font-mono font-bold text-emerald-300">{hud.ownedHouses.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Furniture Owned</span>
                <span className="font-mono font-bold text-fuchsia-300">{hud.houseDecorOwned.length}</span>
              </div>
              <div className="text-[10px] text-white/55 pt-1">
                Enter any house &amp; press <strong className="text-amber-300">B</strong> to buy &amp; place 3D furniture, sleep, shower, or eat!
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-2 bg-[#0b0f14] border-t border-white/10 text-[10px] font-mono text-white/50 flex justify-between">
        <span>Press P to close</span>
        <span>${hud.cash.toLocaleString()}</span>
      </div>
    </div>
  );
}
