import { useState } from 'react';
import {
  Building2,
  Car,
  Coins,
  Compass,
  Coffee,
  Dices,
  Flame,
  GraduationCap,
  HeartPulse,
  Home,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  Wine,
  X,
} from 'lucide-react';
import type { HudSnapshot, InteriorTheme } from '../game/types';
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
  onClose: () => void;
}

const HOUSE_PRICE = 4500;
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

export function BuildingActivityModal({ building, hud, onAction, onClose }: Props) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [reels, setReels] = useState<string[]>(['7', '★', '♦']);
  const [bjPlayer, setBjPlayer] = useState<number[] | null>(null);
  const [bjDealer, setBjDealer] = useState<number[]>([]);
  const [bjBet, setBjBet] = useState(250);
  const [triviaIdx, setTriviaIdx] = useState(() => Math.floor(Math.random() * TRIVIA.length));
  const [quizDone, setQuizDone] = useState(false);

  const isOwned = hud.ownedHouses.includes(building.id);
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
                  <button onClick={() => spinSlots(100)} disabled={hud.cash < 100} className="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#12100a] font-bold text-xs cursor-pointer">
                    Spin $100
                  </button>
                  <button onClick={() => spinSlots(500)} disabled={hud.cash < 500} className="py-2 rounded-lg bg-pink-500 hover:bg-pink-400 disabled:opacity-40 text-white font-bold text-xs cursor-pointer">
                    High Roller $500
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
                    <button onClick={() => startBlackjack(250)} disabled={hud.cash < 250} className="py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#07140d] font-bold text-xs cursor-pointer">
                      Deal $250
                    </button>
                    <button onClick={() => startBlackjack(1000)} disabled={hud.cash < 1000} className="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#12100a] font-bold text-xs cursor-pointer">
                      Deal $1,000
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {building.theme === 'house' && (
            <div className="space-y-2">
              {!isOwned ? (
                <>
                  <p className="text-xs text-white/75 leading-relaxed">
                    Buy this Tri-Cities property to unlock a Safe House (free heal &amp; lose WSP heat) plus passive rent income (+$250/min per house owned).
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
                    className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#07140d] font-bold text-sm cursor-pointer"
                  >
                    Buy {building.label} — ${HOUSE_PRICE.toLocaleString()}
                  </button>
                </>
              ) : (
                <>
                  <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 font-semibold">
                    You own this property ({hud.ownedHouses.length} owned total)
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
                    <span className="font-semibold">Rest, Heal &amp; Clear Heat</span>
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
                          onAction({ cashDelta: 450, toast: { text: 'SCHOLARSHIP BONUS · +$450', sub: 'Correct answer!', tone: 'green' } });
                          setStatusMsg('Correct! Earned +$450 scholarship cash.');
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
              <button onClick={() => { onAction({ cashDelta: -150, setFullHealth: true }); setStatusMsg('Doctors patched you up (100% HP).'); }} disabled={hud.cash < 150} className={btnCls}>
                <span className="font-semibold">ER Full Recovery (100% HP)</span>
                <span className="font-mono text-amber-300">$150</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: -300, setFullArmor: true }); setStatusMsg('Trauma vest equipped (100% Armor).'); }} disabled={hud.cash < 300} className={btnCls}>
                <span className="font-semibold">Trauma Armor Pack (100% Armor)</span>
                <span className="font-mono text-amber-300">$300</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: 180, healthDelta: -15 }); setStatusMsg('Thanks for donating! +$180 cash.'); }} disabled={hud.health <= 25} className={btnCls}>
                <span className="font-semibold">Donate Plasma (-15 HP)</span>
                <span className="font-mono text-emerald-300">+$180</span>
              </button>
            </div>
          )}

          {building.theme === 'coffee' && (
            <div className="space-y-2.5">
              <CoffeeTimingGame
                onFinish={(profit, summary) => {
                  onAction({ cashDelta: profit, healthDelta: 25 });
                  setStatusMsg(summary);
                }}
              />
              <button onClick={() => { onAction({ cashDelta: -45, healthDelta: 45, speedBoost: true }); setStatusMsg('Iced Rebel boost active! (+45 HP)'); }} disabled={hud.cash < 45} className={btnCls}>
                <span className="font-semibold">Buy Iced Rebel (+45 HP)</span>
                <span className="font-mono text-amber-300">$45</span>
              </button>
            </div>
          )}

          {building.theme === 'grocery' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: -60, healthDelta: 50 }); setStatusMsg('Snack haul! +50 Health.'); }} disabled={hud.cash < 60} className={btnCls}>
                <span className="font-semibold">Bulk Snack Haul (+50 HP)</span>
                <span className="font-mono text-amber-300">$60</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: -200, setFullHealth: true, armorDelta: 50 }); setStatusMsg('Full med crate applied!'); }} disabled={hud.cash < 200} className={btnCls}>
                <span className="font-semibold">First-Aid &amp; Gear Crate</span>
                <span className="font-mono text-amber-300">$200</span>
              </button>
            </div>
          )}

          {building.theme === 'arena' && (
            <div className="space-y-2.5">
              <ArenaMiniGame
                onFinish={(payout, summary) => {
                  onAction({ cashDelta: payout, toast: payout >= 200 ? { text: `SHOOTOUT · +$${payout}`, sub: summary, tone: 'green' } : undefined });
                  setStatusMsg(summary);
                }}
              />
            </div>
          )}

          {building.theme === 'winery' && (
            <div className="space-y-2.5">
              <MarketTimingGame
                bet={400}
                onFinish={(profit, summary) => {
                  onAction({ cashDelta: profit });
                  setStatusMsg(`Vintage crate: ${summary}`);
                }}
              />
              <button onClick={() => { onAction({ cashDelta: -80, healthDelta: 65 }); setStatusMsg('Red Mountain tasting flight (+65 HP).'); }} disabled={hud.cash < 80} className={btnCls}>
                <span className="font-semibold">Tasting Flight (+65 HP)</span>
                <span className="font-mono text-amber-300">$80</span>
              </button>
            </div>
          )}

          {building.theme === 'fire_station' && (
            <div className="space-y-2.5">
              <FireHoseMiniGame
                onFinish={(reward, summary) => {
                  onAction({ cashDelta: reward, armorDelta: 20 });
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
              <button onClick={() => { onAction({ cashDelta: 250 }); setStatusMsg('Archival bounty paid +$250!'); }} className={btnCls}>
                <span className="font-semibold">Catalog Historic Maps</span>
                <span className="font-mono text-emerald-300">+$250</span>
              </button>
            </div>
          )}

          {building.theme === 'bowling' && (
            <BowlingMiniGame
              bet={50}
              onFinish={(profit, summary) => {
                onAction({
                  cashDelta: profit,
                  toast: profit >= 100 ? { text: `BOWLING · +$${profit}`, sub: summary, tone: 'gold' } : undefined,
                });
                setStatusMsg(summary);
              }}
            />
          )}

          {building.theme === 'precinct' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: -500, clearWanted: true }); setStatusMsg('Record wiped clean. 0 Wanted Stars!'); }} disabled={hud.cash < 500 || hud.wantedLevel === 0} className={btnCls}>
                <span className="font-semibold">Pay Off WSP Warrants</span>
                <span className="font-mono text-amber-300">$500</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: 450 }); setStatusMsg('Bounty check issued (+$450)!'); }} className={btnCls}>
                <span className="font-semibold">Collect Bounty Reward</span>
                <span className="font-mono text-emerald-300">+$450</span>
              </button>
            </div>
          )}

          {building.theme === 'depot' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: 350 }); setStatusMsg('Dispatched US-395 cargo load (+$350)!'); }} className={btnCls}>
                <span className="font-semibold">Dispatch Cargo Load</span>
                <span className="font-mono text-emerald-300">+$350</span>
              </button>
              <button onClick={() => { onAction({ spawnSemi: true }); setStatusMsg('Fresh Freightliner Semi parked outside!'); }} className={btnCls}>
                <span className="font-semibold">Pull Fresh Semi Truck Outside</span>
                <span className="font-mono text-amber-300">Free</span>
              </button>
            </div>
          )}

          {building.theme === 'atc_tower' && (
            <button onClick={() => { onAction({ cashDelta: 300 }); setStatusMsg('Cleared regional PSC flights (+$300)!'); }} className={btnCls}>
              <span className="font-semibold">Direct Airport Flights</span>
              <span className="font-mono text-emerald-300">+$300</span>
            </button>
          )}

          {building.theme === 'hangar' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: -100, setFullHealth: true, armorDelta: 50, repairVehicle: true }); setStatusMsg('Aircraft tuned & armor topped up!'); }} disabled={hud.cash < 100} className={btnCls}>
                <span className="font-semibold">Crew Repair &amp; Medkit</span>
                <span className="font-mono text-amber-300">$100</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: 450 }); setStatusMsg('Charter manifest filed (+$450)!'); }} className={btnCls}>
                <span className="font-semibold">Sign Charter Manifest</span>
                <span className="font-mono text-emerald-300">+$450</span>
              </button>
            </div>
          )}

          {building.theme === 'lighthouse' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: 280 }); setStatusMsg('Tourists tipped +$280 for the river view!'); }} className={btnCls}>
                <span className="font-semibold">Host Lighthouse Tour</span>
                <span className="font-mono text-emerald-300">+$280</span>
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
                bet={200}
                onFinish={(profit, summary) => {
                  onAction({ cashDelta: profit });
                  setStatusMsg(`Wheat futures: ${summary}`);
                }}
              />
              <button onClick={() => { onAction({ cashDelta: -100, armorDelta: 60 }); setStatusMsg('Hardhat safety gear (+60 Armor).'); }} disabled={hud.cash < 100} className={btnCls}>
                <span className="font-semibold">Safety Gear Pack (+60 Armor)</span>
                <span className="font-mono text-amber-300">$100</span>
              </button>
            </div>
          )}

          {building.theme === 'reactor' && (
            <div className="space-y-2">
              <button onClick={() => { onAction({ cashDelta: 550 }); setStatusMsg('Telemetry uploaded (+$550)! Stay away from the core!'); }} className={btnCls}>
                <span className="font-semibold">Upload Geiger Telemetry</span>
                <span className="font-mono text-emerald-300">+$550</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: -150, setFullArmor: true }); setStatusMsg('Heavy hazmat armor equipped (100%).'); }} disabled={hud.cash < 150} className={btnCls}>
                <span className="font-semibold">Hazmat Shield Suit (100% Armor)</span>
                <span className="font-mono text-amber-300">$150</span>
              </button>
            </div>
          )}

          {building.theme === 'pay_spray' && (
            <button onClick={() => { onAction({ cashDelta: -250, clearWanted: true, repairVehicle: true }); setStatusMsg('WSP heat cleared & vehicle restored!'); }} disabled={hud.cash < 250} className={btnCls}>
              <span className="font-semibold">Full Wash, Repair &amp; Clear Stars</span>
              <span className="font-mono text-amber-300">$250</span>
            </button>
          )}

          {building.theme === 'mall' && (
            <div className="space-y-2.5">
              <CraneMiniGame
                bet={50}
                onFinish={(profit, summary) => {
                  onAction({ cashDelta: profit });
                  setStatusMsg(summary);
                }}
              />
              <button onClick={() => { onAction({ cashDelta: -40, healthDelta: 80 }); setStatusMsg('Food court meal! +80 HP.'); }} disabled={hud.cash < 40} className={btnCls}>
                <span className="font-semibold">Food Court Feast (+80 HP)</span>
                <span className="font-mono text-amber-300">$40</span>
              </button>
              <button onClick={() => { onAction({ cashDelta: -220, setFullArmor: true }); setStatusMsg('Tactical jacket equipped (100% Armor).'); }} disabled={hud.cash < 220} className={btnCls}>
                <span className="font-semibold">Mall Boutique Armor (100%)</span>
                <span className="font-mono text-amber-300">$220</span>
              </button>
            </div>
          )}

          {building.theme === 'office' && (
            <div className="space-y-2.5">
              <MarketTimingGame
                bet={300}
                onFinish={(profit, summary) => {
                  onAction({ cashDelta: profit });
                  setStatusMsg(`Stock trade: ${summary}`);
                }}
              />
              <button
                onClick={() => {
                  const bonus = 250 + hud.ownedHouses.length * 150;
                  onAction({ cashDelta: bonus });
                  setStatusMsg(`Bank dividend paid +$${bonus.toLocaleString()}!`);
                }}
                className={btnCls}
              >
                <span className="font-semibold">Collect Bank Dividend</span>
                <span className="font-mono text-emerald-300">+${250 + hud.ownedHouses.length * 150}</span>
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
