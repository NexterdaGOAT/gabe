import { useState } from 'react';
import {
  Briefcase,
  Building2,
  Car,
  Coins,
  Compass,
  Coffee,
  Dices,
  Droplets,
  Flame,
  GraduationCap,
  HeartPulse,
  Home,
  Moon,
  ShieldCheck,
  ShoppingBag,
  Sofa,
  Sparkles,
  Trophy,
  Utensils,
  Wine,
  X,
} from 'lucide-react';
import type { HudSnapshot, InteriorTheme } from '../game/types';
import {
  DEFAULT_PLACED_DECOR,
  GROCERY_CATALOG,
  HOUSE_DECOR_CATALOG,
  getDecorComfort,
} from '../game/lifeSim';
import {
  ArenaMiniGame,
  BowlingMiniGame,
  CoffeeTimingGame,
  CraneMiniGame,
  FireHoseMiniGame,
  MarketTimingGame,
} from './SkillMiniGames';

export interface BuildingActionResult {
  cashDelta?: number;
  healthDelta?: number;
  armorDelta?: number;
  setFullHealth?: boolean;
  setFullArmor?: boolean;
  clearWanted?: boolean;
  buyHouseId?: string;
  buyHouseLabel?: string;
  collectRent?: boolean;
  revealStash?: boolean;
  spawnSemi?: boolean;
  speedBoost?: boolean;
  repairVehicle?: boolean;
  toast?: { text: string; sub: string; tone: 'gold' | 'green' | 'red' | 'blue' };
}

interface Props {
  building: { id: string; label: string; theme: InteriorTheme };
  hud: HudSnapshot;
  onAction: (res: BuildingActionResult) => void;
  onClockInJob?: (label: string, x: number, z: number) => void;
  onBuyDecor?: (itemId: string) => void;
  onToggleDecor?: (houseId: string, itemId: string) => void;
  onBuyGrocery?: (itemId: string) => void;
  onEatGrocery?: (itemId: string) => void;
  onLifeAction?: (action: 'eat' | 'drink' | 'sleep' | 'shower' | 'refuel') => void;
  onTravel?: (dest: 'tricities' | 'yakima' | 'portland' | 'yakima_rest' | 'portland_rest', mode: 'fly' | 'drive') => void;
  onClose: () => void;
}

const HOUSE_PRICE = 1200;
const SLOT_SYMBOLS = ['7', '★', '♦', '♣', '🍒', '⚡'];

const TRIVIA: Array<{ q: string; options: string[]; answer: number }> = [
  {
    q: 'Which river flows right past Kennewick, Pasco, and Richland?',
    options: ['Columbia River', 'Hudson River', 'Colorado River'],
    answer: 0,
  },
  {
    q: 'Which highway crosses the Blue Bridge between Pasco & Kennewick?',
    options: ['Route 66', 'US Highway 395', 'Interstate 5'],
    answer: 1,
  },
  {
    q: 'What is the minor-league baseball team at Gesa Stadium?',
    options: ['Dust Devils', 'Mariners', 'Americans'],
    answer: 0,
  },
  {
    q: 'Which historic Manhattan Project landmark stands near Hanford?',
    options: ['Space Needle', 'B Reactor', 'Hoover Dam'],
    answer: 1,
  },
];

function drawCard(): number {
  const r = Math.floor(Math.random() * 13) + 1;
  return r > 10 ? 10 : r;
}

export function getBuildingActionLabel(theme: InteriorTheme, isOwned: boolean): string {
  switch (theme) {
    case 'casino': return '[B] Play Casino Games';
    case 'house': return isOwned ? '[B] Manage Your House' : '[B] Buy / Inspect House';
    case 'school': return '[B] Study & Locker';
    case 'hospital': return '[B] Kadlec ER Desk';
    case 'coffee': return '[B] Order & Work Shift';
    case 'grocery': return '[B] Shop Supplies';
    case 'arena': return '[B] Arena Bets & Tickets';
    case 'winery': return '[B] Tasting & Vintage Flip';
    case 'fire_station': return '[B] Fire Drill & Meds';
    case 'library': return '[B] Research & Stash Clues';
    case 'bowling': return '[B] Bowl a Frame';
    case 'precinct': return '[B] Warrants & Bounties';
    case 'depot': return '[B] Freight Dispatch';
    case 'atc_tower': return '[B] Air Traffic Console';
    case 'hangar': return '[B] Hangar Crew';
    case 'lighthouse': return '[B] Foghorn & Tours';
    case 'grain_hall': return '[B] Grain Market';
    case 'reactor': return '[B] Reactor Terminal';
    case 'pay_spray': return '[B] Full Wash & Heat Clear';
    case 'clothing': return '[B] Style & Wardrobe Counter';
    case 'mall': return '[B] Arcade & Food Court';
    default: return '[B] Bank & Stock Desk';
  }
}

export function BuildingActivityModal({
  building,
  hud,
  onAction,
  onClockInJob,
  onBuyDecor,
  onToggleDecor,
  onBuyGrocery,
  onEatGrocery,
  onLifeAction,
  onTravel,
  onClose,
}: Props) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [houseTab, setHouseTab] = useState<'life' | 'decor'>('life');
  const [reels, setReels] = useState<string[]>(['7', '★', '♦']);
  const [bjPlayer, setBjPlayer] = useState<number[] | null>(null);
  const [bjDealer, setBjDealer] = useState<number[]>([]);
  const [bjBet, setBjBet] = useState(25);
  const [triviaIdx, setTriviaIdx] = useState(() => Math.floor(Math.random() * TRIVIA.length));
  const [quizDone, setQuizDone] = useState(false);

  const isOwned = hud.ownedHouses.includes(building.id);
  const placedDecor = hud.houseDecorPlaced[building.id] ?? DEFAULT_PLACED_DECOR;
  const comfortScore = getDecorComfort(placedDecor);
  const bjSum = (hand: number[]) => hand.reduce((a, b) => a + b, 0);

  const spinSlots = (bet: number) => {
    if (hud.cash < bet) {
      setStatusMsg(`Need $${bet} to spin!`);
      return;
    }
    const r = [
      SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
    ];
    setReels(r);
    if (r[0] === r[1] && r[1] === r[2]) {
      const mult = r[0] === '7' ? 10 : 5;
      const win = bet * mult;
      setStatusMsg(`JACKPOT! ${r.join(' ')} — Won +$${win.toLocaleString()}!`);
      onAction({ cashDelta: win - bet, toast: { text: `CASINO JACKPOT · +$${win.toLocaleString()}`, sub: r.join(' '), tone: 'gold' } });
    } else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) {
      const win = bet * 2;
      setStatusMsg(`Pair! ${r.join(' ')} — Won +$${win.toLocaleString()}!`);
      onAction({ cashDelta: bet, toast: { text: `SLOT WIN · +$${win.toLocaleString()}`, sub: r.join(' '), tone: 'green' } });
    } else {
      setStatusMsg(`No match (${r.join(' ')}) — Lost -$${bet}`);
      onAction({ cashDelta: -bet });
    }
  };

  const startBlackjack = (bet: number) => {
    if (hud.cash < bet) {
      setStatusMsg(`Need $${bet} to play Blackjack!`);
      return;
    }
    const p = [drawCard(), drawCard()];
    const d = [drawCard(), drawCard()];
    setBjBet(bet);
    setBjPlayer(p);
    setBjDealer(d);
    onAction({ cashDelta: -bet });
    setStatusMsg(`Dealt! Your total is ${bjSum(p)}. Hit or Stand?`);
  };

  const bjHit = () => {
    if (!bjPlayer) return;
    const next = [...bjPlayer, drawCard()];
    setBjPlayer(next);
    const total = bjSum(next);
    if (total > 21) {
      setStatusMsg(`Bust with ${total}! House wins -$${bjBet}.`);
      setBjPlayer(null);
    } else {
      setStatusMsg(`Total: ${total}. Hit or Stand?`);
    }
  };

  const bjStand = () => {
    if (!bjPlayer) return;
    const pTotal = bjSum(bjPlayer);
    const d = [...bjDealer];
    while (bjSum(d) < 17) d.push(drawCard());
    const dTotal = bjSum(d);
    setBjDealer(d);
    setBjPlayer(null);

    if (dTotal > 21 || pTotal > dTotal) {
      const payout = bjBet * 2;
      setStatusMsg(`You win! ${pTotal} vs Dealer ${dTotal} (+$${payout})`);
      onAction({ cashDelta: payout, toast: { text: `BLACKJACK WIN · +$${payout}`, sub: `${pTotal} beats ${dTotal}`, tone: 'green' } });
    } else if (pTotal === dTotal) {
      setStatusMsg(`Push! Tie at ${pTotal} (bet returned)`);
      onAction({ cashDelta: bjBet });
    } else {
      setStatusMsg(`Dealer wins (${dTotal} vs ${pTotal}).`);
    }
  };

  const renderIcon = () => {
    switch (building.theme) {
      case 'casino': return <Dices size={20} className="text-amber-300" />;
      case 'house': return <Home size={20} className="text-emerald-300" />;
      case 'school': return <GraduationCap size={20} className="text-orange-300" />;
      case 'hospital': return <HeartPulse size={20} className="text-sky-300" />;
      case 'coffee': return <Coffee size={20} className="text-cyan-300" />;
      case 'grocery': return <ShoppingBag size={20} className="text-emerald-300" />;
      case 'arena': return <Trophy size={20} className="text-blue-300" />;
      case 'winery': return <Wine size={20} className="text-rose-300" />;
      case 'fire_station': return <Flame size={20} className="text-red-400" />;
      case 'library': return <Compass size={20} className="text-amber-300" />;
      case 'precinct': return <ShieldCheck size={20} className="text-sky-400" />;
      case 'depot': return <Car size={20} className="text-amber-400" />;
      case 'mall': return <Sparkles size={20} className="text-pink-300" />;
      default: return <Building2 size={20} className="text-amber-300" />;
    }
  };

  const btnCls =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#19202b] hover:bg-white/12 disabled:opacity-40 border border-white/12 flex items-center justify-between text-xs text-white cursor-pointer disabled:cursor-not-allowed transition-colors';

  const currentTrivia = TRIVIA[triviaIdx % TRIVIA.length];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/68 pointer-events-auto">
      <div className="w-full max-w-md rounded-2xl border border-white/22 bg-[#10151c] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#18202b] border-b border-white/12 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {renderIcon()}
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
                {building.theme.replace('_', ' ')}
              </div>
              <h2
                className="text-xl font-extrabold italic uppercase text-white leading-none"
                style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
              >
                {building.label}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-2.5 max-h-[68vh] overflow-y-auto">
          {building.theme !== 'house' && building.theme !== 'casino' && onClockInJob && (
            <button
              onClick={() => {
                onClockInJob(building.label, hud.playerX, hud.playerZ);
                onClose();
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 flex items-center justify-between text-xs text-emerald-100 font-bold cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2">
                <Briefcase size={15} className="text-emerald-300" />
                Work a Real Shift Here (No Mini-Game)
              </span>
              <span className="font-mono text-emerald-300">Clock In</span>
            </button>
          )}

          {statusMsg && (
            <div className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/35 text-xs font-medium text-amber-100">
              {statusMsg}
            </div>
          )}

          {building.theme === 'casino' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#180c24] border border-amber-400/40 text-center">
                <div className="text-[10px] font-mono text-amber-300 mb-1.5">WILD RIVER SLOTS</div>
                <div className="flex justify-center gap-3 mb-3">
                  {reels.map((sym, i) => (
                    <div key={i} className="w-14 h-14 rounded-lg bg-[#0d0914] border-2 border-amber-400/60 flex items-center justify-center text-2xl font-bold text-amber-200">
                      {sym}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => spinSlots(5)} disabled={hud.cash < 5} className="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#12100a] font-bold text-xs cursor-pointer">
                    Spin $5
                  </button>
                  <button onClick={() => spinSlots(20)} disabled={hud.cash < 20} className="py-2 rounded-lg bg-pink-500 hover:bg-pink-400 disabled:opacity-40 text-white font-bold text-xs cursor-pointer">
                    High Roller $20
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#0c2419] border border-emerald-400/35 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-emerald-300">
                  <span>BLACKJACK TABLE</span>
                  {bjPlayer && <span>Your Hand: {bjSum(bjPlayer)}</span>}
                </div>
                {bjPlayer ? (
                  <>
                    <div className="text-xs text-white/85 font-mono">
                      Cards: [{bjPlayer.join(', ')}] · Dealer Shows: [{bjDealer[0]}, ?]
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={bjHit} className="py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07140d] font-bold text-xs cursor-pointer">
                        Hit
                      </button>
                      <button onClick={bjStand} className="py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer">
                        Stand
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => startBlackjack(15)} disabled={hud.cash < 15} className="py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#07140d] font-bold text-xs cursor-pointer">
                      Deal $15
                    </button>
                    <button onClick={() => startBlackjack(50)} disabled={hud.cash < 50} className="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#12100a] font-bold text-xs cursor-pointer">
                      Deal $50
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {building.theme === 'house' && (
            <div className="space-y-3">
              {/* House sub-tabs: Real Life vs Decorate 3D Furniture */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setHouseTab('life')}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border ${
                    houseTab === 'life'
                      ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                      : 'bg-[#19202b] border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <Home size={13} /> Living &amp; Needs
                </button>
                <button
                  onClick={() => setHouseTab('decor')}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border ${
                    houseTab === 'decor'
                      ? 'bg-fuchsia-500/25 border-fuchsia-400/50 text-fuchsia-200'
                      : 'bg-[#19202b] border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <Sofa size={13} /> Decorate ({comfortScore} pts)
                </button>
              </div>

              {houseTab === 'life' && (
                <div className="space-y-2">
                  {/* Real-life daily actions work right inside your house */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        onLifeAction?.('sleep');
                        setStatusMsg('Slept in bed! Energy & HP 100%, game saved.');
                      }}
                      className="px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-indigo-500/20 border border-white/12 flex flex-col items-start gap-0.5 text-xs text-white cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 font-bold text-indigo-300">
                        <Moon size={13} /> Sleep in Bed
                      </span>
                      <span className="text-[10px] text-white/60">100% Energy · Advance Time</span>
                    </button>
                    <button
                      onClick={() => {
                        onLifeAction?.('shower');
                        setStatusMsg('Took a hot shower! 100% Cleanliness.');
                      }}
                      className="px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-sky-500/20 border border-white/12 flex flex-col items-start gap-0.5 text-xs text-white cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 font-bold text-sky-300">
                        <Sparkles size={13} /> Take Shower
                      </span>
                      <span className="text-[10px] text-white/60">100% Hygiene · +10 Energy</span>
                    </button>
                    <button
                      onClick={() => {
                        onLifeAction?.('eat');
                        setStatusMsg('Ate from the fridge! Hunger restored.');
                      }}
                      className="px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-amber-500/20 border border-white/12 flex flex-col items-start gap-0.5 text-xs text-white cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 font-bold text-amber-300">
                        <Utensils size={13} /> Eat Fridge Meal
                      </span>
                      <span className="text-[10px] text-white/60">+55% Hunger · +20 HP</span>
                    </button>
                    <button
                      onClick={() => {
                        onLifeAction?.('drink');
                        setStatusMsg('Drank cold water! Thirst restored.');
                      }}
                      className="px-3 py-2.5 rounded-lg bg-[#19202b] hover:bg-cyan-500/20 border border-white/12 flex flex-col items-start gap-0.5 text-xs text-white cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 font-bold text-cyan-300">
                        <Droplets size={13} /> Drink Water
                      </span>
                      <span className="text-[10px] text-white/60">+65% Thirst · +12 Energy</span>
                    </button>
                  </div>

                  {/* Home Fridge & Pantry Groceries */}
                  <div className="p-2.5 rounded-lg bg-[#141b24] border border-emerald-400/25 space-y-1.5">
                    <div className="text-[10px] font-mono text-emerald-300 uppercase">Your Fridge &amp; Pantry</div>
                    {GROCERY_CATALOG.filter((g) => (hud.pantry[g.id] ?? 0) > 0).length === 0 ? (
                      <div className="text-[11px] text-white/55">
                        Fridge is empty! Visit Costco, Safeway, WinCo, or New Seasons to buy groceries.
                      </div>
                    ) : (
                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        {GROCERY_CATALOG.filter((g) => (hud.pantry[g.id] ?? 0) > 0).map((g) => (
                          <div key={g.id} className="flex items-center justify-between text-[11px] bg-black/25 px-2.5 py-1.5 rounded">
                            <span className="text-white truncate">
                              {g.name} <span className="font-mono text-amber-300">×{hud.pantry[g.id]}</span>
                            </span>
                            <button
                              onClick={() => {
                                onEatGrocery?.(g.id);
                                setStatusMsg(`Enjoyed ${g.name}!`);
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-[#07140d] font-bold text-[10px] cursor-pointer shrink-0 ml-2"
                            >
                              {g.tag === 'drink' ? 'Drink' : 'Eat'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {!isOwned ? (
                    <>
                      <p className="text-[11px] text-white/70 leading-relaxed pt-1">
                        Buy this house to unlock Safe House heat clearing plus passive rent income (+$35/min per house owned). You can decorate this home even while touring!
                      </p>
                      <button
                        disabled={hud.cash < HOUSE_PRICE}
                        onClick={() => {
                          onAction({
                            cashDelta: -HOUSE_PRICE,
                            buyHouseId: building.id,
                            buyHouseLabel: building.label,
                            toast: { text: 'HOUSE PURCHASED!', sub: `${building.label} is now yours`, tone: 'green' },
                          });
                          setStatusMsg(`Congratulations! You now own ${building.label}.`);
                        }}
                        className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#07140d] font-bold text-xs cursor-pointer"
                      >
                        Buy {building.label} — ${HOUSE_PRICE.toLocaleString()}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 font-semibold">
                        You own this home ({hud.ownedHouses.length} owned total)
                      </div>
                      <button
                        onClick={() => {
                          onAction({
                            setFullHealth: true,
                            clearWanted: true,
                            toast: { text: 'RESTED AT SAFE HOUSE', sub: 'Full health & WSP heat cleared', tone: 'blue' },
                          });
                          setStatusMsg('Rested! Health restored and wanted stars cleared.');
                        }}
                        className={btnCls}
                      >
                        <span className="font-semibold">Clear WSP Heat &amp; Full Rest</span>
                        <span className="font-mono text-emerald-300">Free</span>
                      </button>
                      <button
                        disabled={hud.pendingRent <= 0}
                        onClick={() => {
                          const amt = hud.pendingRent;
                          onAction({ collectRent: true });
                          setStatusMsg(`Collected +$${amt.toLocaleString()} in Tri-Cities rent!`);
                        }}
                        className={btnCls}
                      >
                        <span className="font-semibold">Collect Property Rent</span>
                        <span className="font-mono text-amber-300">${hud.pendingRent.toLocaleString()}</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {houseTab === 'decor' && (
                <div className="space-y-2">
                  <div className="px-3 py-2 rounded-lg bg-fuchsia-500/12 border border-fuchsia-400/35 text-[11px] text-fuchsia-100 flex items-center justify-between">
                    <span>Live 3D Furniture &amp; Decor</span>
                    <span className="font-mono font-bold text-amber-300">Comfort: {comfortScore}</span>
                  </div>
                  <div className="space-y-1.5">
                    {HOUSE_DECOR_CATALOG.map((item) => {
                      const owned = hud.houseDecorOwned.includes(item.id);
                      const placed = placedDecor.includes(item.id);
                      const essential = item.slotGroup === 'sofa' || item.slotGroup === 'rug' || item.slotGroup === 'bed';
                      return (
                        <div
                          key={item.id}
                          className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                            placed
                              ? 'bg-emerald-500/12 border-emerald-400/40'
                              : 'bg-[#19202b] border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-5 h-5 rounded border border-white/25 shrink-0"
                              style={{ backgroundColor: item.swatch }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">{item.name}</div>
                              <div className="text-[10px] text-white/60 truncate">
                                +{item.comfort} comfort · {item.description}
                              </div>
                            </div>
                          </div>
                          {owned ? (
                            <button
                              disabled={placed && essential}
                              onClick={() => {
                                onToggleDecor?.(building.id, item.id);
                                setStatusMsg(
                                  placed && !essential
                                    ? `Removed ${item.name}.`
                                    : `Placed ${item.name} inside your house!`
                                );
                              }}
                              className={`px-2.5 py-1 rounded text-[10px] font-bold shrink-0 cursor-pointer disabled:cursor-default ${
                                placed
                                  ? essential
                                    ? 'bg-emerald-500/30 text-emerald-200'
                                    : 'bg-red-500/20 hover:bg-red-500/35 text-red-200'
                                  : 'bg-sky-500 hover:bg-sky-400 text-[#06141a]'
                              }`}
                            >
                              {placed ? (essential ? 'Active' : 'Remove') : 'Place'}
                            </button>
                          ) : (
                            <button
                              disabled={hud.cash < item.price}
                              onClick={() => {
                                onBuyDecor?.(item.id);
                                setStatusMsg(`Bought & placed ${item.name}!`);
                              }}
                              className="px-2.5 py-1 rounded text-[10px] font-bold font-mono bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#12100a] shrink-0 cursor-pointer disabled:cursor-not-allowed"
                            >
                              ${item.price}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {building.theme === 'school' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-[#19202b] border border-white/12 space-y-2">
                <div className="text-[10px] font-mono text-amber-300">SCHOLARSHIP TRIVIA QUIZ</div>
                <div className="text-xs font-medium text-white">{currentTrivia.q}</div>
                <div className="space-y-1.5">
                  {currentTrivia.options.map((opt, idx) => (
                    <button
                      key={opt}
                      disabled={quizDone}
                      onClick={() => {
                        setQuizDone(true);
                        if (idx === currentTrivia.answer) {
                          onAction({ cashDelta: 35, toast: { text: 'SCHOLARSHIP BONUS · +$35', sub: 'Correct answer!', tone: 'green' } });
                          setStatusMsg('Correct! Earned +$35 scholarship stipend.');
                        } else {
                          setStatusMsg('Wrong answer! Try another question.');
                          setTimeout(() => { setQuizDone(false); setTriviaIdx((i) => i + 1); }, 1000);
                        }
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg bg-[#0e141c] hover:bg-amber-500/20 disabled:opacity-50 border border-white/10 text-xs text-white cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={() => {
                  onAction({ healthDelta: 40 });
                  setStatusMsg('Grabbed cafeteria lunch (+40 Health).');
                }}
                className={btnCls}
              >
                <span className="font-semibold">Grab Cafeteria Lunch</span>
                <span className="font-mono text-emerald-300">Free</span>
              </button>
            </div>
          )}

          {building.theme === 'hospital' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: -35, setFullHealth: true }); setStatusMsg('Doctors patched you up (100% HP).'); }} disabled={hud.cash < 35} className={btnCls}>
                <span className="font-semibold">ER Full Recovery (100% HP)</span>
                <span className="font-mono text-amber-300">$35</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: -65, setFullArmor: true }); setStatusMsg('Trauma vest equipped (100% Armor).'); }} disabled={hud.cash < 65} className={btnCls}>
                <span className="font-semibold">Trauma Armor Pack (100% Armor)</span>
                <span className="font-mono text-amber-300">$65</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: 30, healthDelta: -15 }); setStatusMsg('Thanks for donating! +$30 cash.'); }} disabled={hud.health <= 25} className={btnCls}>
                <span className="font-semibold">Donate Plasma (-15 HP)</span>
                <span className="font-mono text-emerald-300">+$30</span>
              </button>
            </div>
          )}

          {building.theme === 'coffee' && (
            <div className="space-y-2.5">
              <CoffeeTimingGame
                onFinish={(_, summary) => {
                  onAction({ healthDelta: 15, toast: { text: 'FRESH ESPRESSO', sub: summary, tone: 'blue' } });
                  setStatusMsg(summary);
                }}
              />
              <button onClick={() => { onAction({ cashDelta: -6, healthDelta: 25, speedBoost: true }); setStatusMsg('Iced Rebel boost active! (+25 HP)'); }} disabled={hud.cash < 6} className={btnCls}>
                <span className="font-semibold">Buy Iced Rebel (+25 HP)</span>
                <span className="font-mono text-amber-300">$6</span>
              </button>
            </div>
          )}

          {building.theme === 'grocery' && (
            <div className="space-y-2">
              <div className="px-3 py-1.5 rounded-lg bg-emerald-500/12 border border-emerald-400/35 text-[11px] text-emerald-100 flex items-center justify-between">
                <span>Grocery Aisle — Stock Your Home Fridge!</span>
                <ShoppingBag size={13} className="text-emerald-300" />
              </div>
              <div className="space-y-1.5">
                {GROCERY_CATALOG.map((g) => {
                  const owned = hud.pantry[g.id] ?? 0;
                  return (
                    <div key={g.id} className="p-2 rounded-lg bg-[#19202b] border border-white/10 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {g.name} {owned > 0 && <span className="text-amber-300 font-mono text-[10px]">({owned} in bag)</span>}
                        </div>
                        <div className="text-[10px] text-white/60 truncate">
                          {g.hunger > 0 ? `+${g.hunger} Food ` : ''}
                          {g.thirst > 0 ? `+${g.thirst} Drink ` : ''}
                          {g.energy > 0 ? `+${g.energy} Energy ` : ''}
                          {g.health > 0 ? `+${g.health} HP` : ''}
                        </div>
                      </div>
                      <button
                        disabled={hud.cash < g.price}
                        onClick={() => {
                          onBuyGrocery?.(g.id);
                          setStatusMsg(`Added ${g.name} to your grocery bag & home fridge!`);
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#07140d] font-mono font-bold text-[10px] cursor-pointer shrink-0"
                      >
                        Buy ${g.price}
                      </button>
                    </div>
                  );
                })}
              </div>
              <button onClick={() => { onAction({ cashDelta: -42, setFullHealth: true, armorDelta: 40 }); setStatusMsg('First-aid & pharmacy kit applied!'); }} disabled={hud.cash < 42} className={btnCls}>
                <span className="font-semibold">Pharmacy First-Aid Kit</span>
                <span className="font-mono text-amber-300">$42</span>
              </button>
            </div>
          )}

          {building.theme === 'arena' && (
            <div className="space-y-2.5">
              <div className="text-[10px] font-mono text-sky-300 uppercase px-1">Just for Fun — No Cash Payout</div>
              <ArenaMiniGame
                onFinish={(_, summary) => {
                  onAction({ toast: { text: 'ARENA SHOOTOUT', sub: summary, tone: 'blue' } });
                  setStatusMsg(summary);
                }}
              />
            </div>
          )}

          {building.theme === 'winery' && (
            <div className="space-y-2.5">
              <MarketTimingGame
                bet={45}
                onFinish={(profit, summary) => {
                  onAction({ cashDelta: profit });
                  setStatusMsg(`Vintage crate: ${summary}`);
                }}
              />
              <button onClick={() => { onAction({ cashDelta: -18, healthDelta: 45 }); setStatusMsg('Orchard tasting flight (+45 HP).'); }} disabled={hud.cash < 18} className={btnCls}>
                <span className="font-semibold">Tasting Flight (+45 HP)</span>
                <span className="font-mono text-amber-300">$18</span>
              </button>
            </div>
          )}

          {building.theme === 'fire_station' && (
            <div className="space-y-2.5">
              <FireHoseMiniGame
                onFinish={(_, summary) => {
                  onAction({ armorDelta: 15, toast: { text: 'FIRE DRILL COMPLETE', sub: summary, tone: 'blue' } });
                  setStatusMsg(summary);
                }}
              />
              <button onClick={() => { onAction({ healthDelta: 50 }); setStatusMsg('Paramedics bandaged you (+50 HP).'); }} className={btnCls}>
                <span className="font-semibold">Station First Aid (+50 HP)</span>
                <span className="font-mono text-emerald-300">Free</span>
              </button>
            </div>
          )}

          {building.theme === 'library' && (
            <div className="space-y-2">
              <button
                onClick={() => {
                  onAction({ revealStash: true });
                  setStatusMsg('Marked a hidden Golden Stash on your GPS map (purple beacon)!');
                }}
                className={btnCls}
              >
                <span className="font-semibold">Locate Hidden Gold Stash</span>
                <span className="font-mono text-purple-300">GPS</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: 22 }); setStatusMsg('Archival helper stipend paid +$22!'); }} className={btnCls}>
                <span className="font-semibold">Catalog Historic Maps</span>
                <span className="font-mono text-emerald-300">+$22</span>
              </button>
            </div>
          )}

          {building.theme === 'bowling' && (
            <div className="space-y-2">
              <div className="px-3 py-1.5 rounded-lg bg-pink-500/12 border border-pink-400/35 text-[11px] text-pink-100">
                Free Play Alley — Bowling is just for fun &amp; bragging rights (no money payout).
              </div>
              <BowlingMiniGame
                bet={0}
                onFinish={(_, summary) => {
                  onAction({ toast: { text: 'BOWLING NIGHT', sub: summary, tone: 'gold' } });
                  setStatusMsg(summary);
                }}
              />
            </div>
          )}

          {building.theme === 'precinct' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: -95, clearWanted: true }); setStatusMsg('Record wiped clean. 0 Wanted Stars!'); }} disabled={hud.cash < 95 || hud.wantedLevel === 0} className={btnCls}>
                <span className="font-semibold">Pay Off WSP Warrants</span>
                <span className="font-mono text-amber-300">$95</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: 55 }); setStatusMsg('Tip reward issued (+$55)!'); }} className={btnCls}>
                <span className="font-semibold">Collect Bounty Tip</span>
                <span className="font-mono text-emerald-300">+$55</span>
              </button>
            </div>
          )}

          {building.theme === 'depot' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: 45 }); setStatusMsg('Dispatched US-395 cargo load (+$45)!'); }} className={btnCls}>
                <span className="font-semibold">Dispatch Cargo Load</span>
                <span className="font-mono text-emerald-300">+$45</span>
              </button>
              <button onClick={() => { onAction({ spawnSemi: true }); setStatusMsg('Fresh Freightliner Semi parked outside!'); }} className={btnCls}>
                <span className="font-semibold">Pull Fresh Semi Truck Outside</span>
                <span className="font-mono text-amber-300">Free</span>
              </button>
            </div>
          )}

          {building.theme === 'atc_tower' && (
            <button onClick={() => { onAction({ cashDelta: 42 }); setStatusMsg('Cleared regional PSC flights (+$42)!'); }} className={btnCls}>
              <span className="font-semibold">Direct Airport Flights</span>
              <span className="font-mono text-emerald-300">+$42</span>
            </button>
          )}

          {building.theme === 'hangar' && (
            <div className="space-y-2">
              {onTravel && (
                <div className="p-2.5 rounded-lg bg-sky-500/12 border border-sky-400/35 space-y-1.5">
                  <div className="text-[10px] font-mono text-sky-300 uppercase">Buy Charter Plane Ticket</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      disabled={hud.cash < 85}
                      onClick={() => { onTravel('yakima', 'fly'); onClose(); }}
                      className="px-3 py-2 rounded bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-40 text-xs font-bold text-white flex justify-between cursor-pointer"
                    >
                      <span>Fly to Yakima (YKM)</span>
                      <span className="font-mono text-amber-300">$85</span>
                    </button>
                    <button
                      disabled={hud.cash < 145}
                      onClick={() => { onTravel('portland', 'fly'); onClose(); }}
                      className="px-3 py-2 rounded bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-40 text-xs font-bold text-white flex justify-between cursor-pointer"
                    >
                      <span>Fly to Portland (PDX)</span>
                      <span className="font-mono text-amber-300">$145</span>
                    </button>
                    <button
                      disabled={hud.cash < 85}
                      onClick={() => { onTravel('tricities', 'fly'); onClose(); }}
                      className="px-3 py-2 rounded bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-bold text-white flex justify-between cursor-pointer"
                    >
                      <span>Fly to Tri-Cities (PSC)</span>
                      <span className="font-mono text-amber-300">$85</span>
                    </button>
                  </div>
                </div>
              )}
              <button onClick={() => { onAction({ cashDelta: -30, setFullHealth: true, armorDelta: 30, repairVehicle: true }); setStatusMsg('Aircraft tuned & armor topped up!'); }} disabled={hud.cash < 30} className={btnCls}>
                <span className="font-semibold">Crew Repair &amp; Medkit</span>
                <span className="font-mono text-amber-300">$30</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: 48 }); setStatusMsg('Charter manifest filed (+$48)!'); }} className={btnCls}>
                <span className="font-semibold">Sign Charter Manifest</span>
                <span className="font-mono text-emerald-300">+$48</span>
              </button>
            </div>
          )}

          {building.theme === 'lighthouse' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: 32 }); setStatusMsg('Tourists tipped +$32 for the river view!'); }} className={btnCls}>
                <span className="font-semibold">Host Lighthouse Tour</span>
                <span className="font-mono text-emerald-300">+$32</span>
              </button>
              <button onClick={() => { onAction({ healthDelta: 60 }); setStatusMsg('Columbia breeze restored +60 HP.'); }} className={btnCls}>
                <span className="font-semibold">River Breeze Recovery (+60 HP)</span>
                <span className="font-mono text-emerald-300">Free</span>
              </button>
            </div>
          )}

          {building.theme === 'grain_hall' && (
            <div className="space-y-2.5">
              <MarketTimingGame
                bet={35}
                onFinish={(profit, summary) => {
                  onAction({ cashDelta: profit });
                  setStatusMsg(`Wheat futures: ${summary}`);
                }}
              />
              <button onClick={() => { onAction({ cashDelta: -25, armorDelta: 45 }); setStatusMsg('Hardhat safety gear (+45 Armor).'); }} disabled={hud.cash < 25} className={btnCls}>
                <span className="font-semibold">Safety Gear Pack (+45 Armor)</span>
                <span className="font-mono text-amber-300">$25</span>
              </button>
            </div>
          )}

          {building.theme === 'reactor' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: 55 }); setStatusMsg('Telemetry uploaded (+$55)!'); }} className={btnCls}>
                <span className="font-semibold">Upload Geiger Telemetry</span>
                <span className="font-mono text-emerald-300">+$55</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: -45, setFullArmor: true }); setStatusMsg('Heavy hazmat armor equipped (100%).'); }} disabled={hud.cash < 45} className={btnCls}>
                <span className="font-semibold">Hazmat Shield Suit (100% Armor)</span>
                <span className="font-mono text-amber-300">$45</span>
              </button>
            </div>
          )}

          {building.theme === 'pay_spray' && (
            <button onClick={() => { onAction({ cashDelta: -55, clearWanted: true, repairVehicle: true }); setStatusMsg('WSP heat cleared & vehicle restored!'); }} disabled={hud.cash < 55} className={btnCls}>
              <span className="font-semibold">Full Wash, Repair &amp; Clear Stars</span>
              <span className="font-mono text-amber-300">$55</span>
            </button>
          )}

          {building.theme === 'mall' && (
            <div className="space-y-2.5">
              <CraneMiniGame
                bet={0}
                onFinish={(_, summary) => {
                  onAction({ toast: { text: 'MALL ARCADE', sub: summary, tone: 'blue' } });
                  setStatusMsg(summary);
                }}
              />
              <button onClick={() => { onAction({ cashDelta: -14, healthDelta: 80 }); setStatusMsg('Food court meal! +80 HP.'); }} disabled={hud.cash < 14} className={btnCls}>
                <span className="font-semibold">Food Court Meal (+80 HP)</span>
                <span className="font-mono text-amber-300">$14</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: -55, setFullArmor: true }); setStatusMsg('Tactical jacket equipped (100% Armor).'); }} disabled={hud.cash < 55} className={btnCls}>
                <span className="font-semibold">Mall Boutique Armor (100%)</span>
                <span className="font-mono text-amber-300">$55</span>
              </button>
            </div>
          )}

          {building.theme === 'office' && (
            <div className="space-y-2.5">
              <MarketTimingGame
                bet={40}
                onFinish={(profit, summary) => {
                  onAction({ cashDelta: profit });
                  setStatusMsg(`Stock trade: ${summary}`);
                }}
              />
              <button
                onClick={() => {
                  const bonus = 25 + hud.ownedHouses.length * 18;
                  onAction({ cashDelta: bonus });
                  setStatusMsg(`Bank dividend paid +$${bonus.toLocaleString()}!`);
                }}
                className={btnCls}
              >
                <span className="font-semibold">Collect Bank Dividend</span>
                <span className="font-mono text-emerald-300">+${25 + hud.ownedHouses.length * 18}</span>
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-2.5 bg-[#0b0f14] border-t border-white/10 flex items-center justify-between text-xs font-mono">
          <span className="text-white/55">Press B or Esc to close</span>
          <span className="text-emerald-400 font-bold flex items-center gap-1">
            <Coins size={13} /> ${hud.cash.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}
