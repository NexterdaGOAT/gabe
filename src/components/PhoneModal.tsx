import { Car, Flag, HeartPulse, ShieldOff, UserRound, X } from 'lucide-react';
import type { HudSnapshot, VehicleKind } from '../game/types';

interface Props {
  hud: HudSnapshot;
  onSpawnRide: (kind: VehicleKind) => void;
  onBribeCops: () => void;
  onCallMedic: () => void;
  onSwitchCharacter: () => void;
  onStartSideQuest: () => void;
  onClose: () => void;
}

export function PhoneModal({ hud, onSpawnRide, onBribeCops, onCallMedic, onSwitchCharacter, onStartSideQuest, onClose }: Props) {
  const rides: Array<{ kind: VehicleKind; label: string; cost: number }> = [
    { kind: 'hypercar', label: 'Leonida GT-X Hypercar', cost: 400 },
    { kind: 'semi', label: 'Freightliner Semi + Trailer', cost: 500 },
    { kind: 'muscle', label: 'Basin Dominator V8', cost: 300 },
    { kind: 'bike', label: 'Hanford R1 Superbike', cost: 200 },
    { kind: 'suv', label: 'Columbia G-Class SUV', cost: 350 },
    { kind: 'helicopter', label: 'Tri-Cities Chopper', cost: 900 },
  ];

  return (
    <div className="fixed bottom-24 right-5 z-30 w-72 rounded-2xl border-2 border-white/25 bg-[#10151c] shadow-2xl overflow-hidden pointer-events-auto">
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

      <div className="p-3 space-y-2 max-h-[60vh] overflow-y-auto">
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
          disabled={hud.wantedLevel === 0 || hud.cash < 1500}
          onClick={onBribeCops}
          className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-white/12 disabled:opacity-40 border border-white/10 flex items-center justify-between text-xs text-white cursor-pointer disabled:cursor-not-allowed"
        >
          <span className="flex items-center gap-2 font-semibold">
            <ShieldOff size={15} className="text-sky-400" />
            Bribe WSP (Clear Stars)
          </span>
          <span className="font-mono text-amber-300">$1,500</span>
        </button>

        <button
          disabled={hud.health >= 100 || hud.cash < 250}
          onClick={onCallMedic}
          className="w-full px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-white/12 disabled:opacity-40 border border-white/10 flex items-center justify-between text-xs text-white cursor-pointer disabled:cursor-not-allowed"
        >
          <span className="flex items-center gap-2 font-semibold">
            <HeartPulse size={15} className="text-emerald-400" />
            Instant Medkit & Armor
          </span>
          <span className="font-mono text-amber-300">$250</span>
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
      </div>

      <div className="px-4 py-2 bg-[#0b0f14] border-t border-white/10 text-[10px] font-mono text-white/50 flex justify-between">
        <span>Press P to close</span>
        <span>${hud.cash.toLocaleString()}</span>
      </div>
    </div>
  );
}
