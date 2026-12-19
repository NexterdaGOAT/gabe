import React, { useEffect, useRef, useState } from 'react';

interface MiniGameProps {
  onFinish: (profit: number, summary: string) => void;
  bet?: number;
  accent?: string;
}

/** Real interactive 2D Bowling Lane: Aim Left/Right, time power, watch ball knock down 10 pins! */
export function BowlingMiniGame({ onFinish, bet = 50 }: MiniGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'aim' | 'power' | 'roll' | 'done'>('aim');
  const [ballX, setBallX] = useState(0); // -1..1
  const [power, setPower] = useState(0.5);
  const [resultText, setResultText] = useState<string | null>(null);

  const stateRef = useRef({
    aimX: 0,
    aimDir: 1,
    powerVal: 0.5,
    powerDir: 1,
    bx: 150,
    by: 195,
    bvx: 0,
    bvy: 0,
    pins: [] as Array<{ x: number; y: number; down: boolean; vx: number; vy: number }>,
    phase: 'aim' as 'aim' | 'power' | 'roll' | 'done',
  });

  const resetPins = () => {
    const pins: Array<{ x: number; y: number; down: boolean; vx: number; vy: number }> = [];
    const startX = 150;
    const startY = 58;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col <= row; col++) {
        pins.push({
          x: startX + (col - row * 0.5) * 18,
          y: startY - row * 14,
          down: false,
          vx: 0,
          vy: 0,
        });
      }
    }
    stateRef.current.pins = pins;
    stateRef.current.bx = 150;
    stateRef.current.by = 198;
    stateRef.current.bvx = 0;
    stateRef.current.bvy = 0;
    stateRef.current.aimX = 0;
    stateRef.current.powerVal = 0.5;
    stateRef.current.phase = 'aim';
    setPhase('aim');
    setResultText(null);
  };

  useEffect(() => {
    resetPins();
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const st = stateRef.current;
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      if (st.phase === 'aim') {
        st.aimX += st.aimDir * dt * 1.45;
        if (st.aimX > 0.85) { st.aimX = 0.85; st.aimDir = -1; }
        if (st.aimX < -0.85) { st.aimX = -0.85; st.aimDir = 1; }
        st.bx = 150 + st.aimX * 62;
        setBallX(st.aimX);
      } else if (st.phase === 'power') {
        st.powerVal += st.powerDir * dt * 1.9;
        if (st.powerVal > 1) { st.powerVal = 1; st.powerDir = -1; }
        if (st.powerVal < 0) { st.powerVal = 0; st.powerDir = 1; }
        setPower(st.powerVal);
      } else if (st.phase === 'roll') {
        st.bx += st.bvx * dt;
        st.by += st.bvy * dt;
        // Gutter walls
        if (st.bx < 86 || st.bx > 214) {
          st.bvx = 0;
          st.bx = st.bx < 86 ? 80 : 220;
        }
        // Collide with pins
        for (const p of st.pins) {
          if (!p.down) {
            const dx = p.x - st.bx;
            const dy = p.y - st.by;
            const d = Math.hypot(dx, dy);
            if (d < 16) {
              p.down = true;
              p.vx = (dx / (d || 1)) * 120 + (Math.random() - 0.5) * 40;
              p.vy = -100 - Math.random() * 60;
            }
          }
        }
        // Chain reactions: flying pins knock other pins!
        for (const p of st.pins) {
          if (!p.down) continue;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
          for (const q of st.pins) {
            if (q.down) continue;
            const dx = q.x - p.x;
            const dy = q.y - p.y;
            if (Math.hypot(dx, dy) < 14) {
              q.down = true;
              q.vx = (dx >= 0 ? 1 : -1) * (50 + Math.random() * 55);
              q.vy = -70 - Math.random() * 45;
            }
          }
        }
        if (st.by < -15) {
          st.phase = 'done';
          setPhase('done');
          const knocked = st.pins.filter((p) => p.down).length;
          if (knocked === 10) {
            const payout = bet * 5;
            setResultText(`STRIKE! 10/10 pins — +$${payout - bet} profit!`);
            onFinish(payout - bet, 'STRIKE! 10/10 pins!');
          } else if (knocked >= 7) {
            const payout = bet * 3;
            setResultText(`Great Bowl! ${knocked}/10 pins — +$${payout - bet} profit!`);
            onFinish(payout - bet, `Knocked ${knocked}/10 pins!`);
          } else if (knocked >= 4) {
            setResultText(`${knocked}/10 pins — Break even!`);
            onFinish(0, `Knocked ${knocked}/10 pins`);
          } else {
            setResultText(`${knocked}/10 pins — Lost -$${bet}`);
            onFinish(-bet, `Only ${knocked}/10 pins`);
          }
        }
      }

      // Draw lane background
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, c.width, c.height);
      // Gutters
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(68, 0, 164, 220);
      // Wood lane
      ctx.fillStyle = '#d9a066';
      ctx.fillRect(84, 0, 132, 220);
      // Wood stripes
      ctx.fillStyle = 'rgba(120, 62, 14, 0.14)';
      for (let x = 94; x < 216; x += 14) ctx.fillRect(x, 0, 3, 220);
      // Aim chevron arrows
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(150 + i * 20, 132);
        ctx.lineTo(145 + i * 20, 144);
        ctx.lineTo(155 + i * 20, 144);
        ctx.closePath();
        ctx.fill();
      }

      // Draw pins
      for (const p of st.pins) {
        ctx.fillStyle = p.down ? '#94a3b8' : '#f8fafc';
        ctx.strokeStyle = p.down ? '#475569' : '#dc2626';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.down ? 5 : 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Aim guide line
      if (st.phase === 'aim' || st.phase === 'power') {
        const angle = (st.phase === 'power' ? (st.powerVal - 0.5) * 0.35 : 0);
        ctx.strokeStyle = 'rgba(236, 72, 153, 0.85)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(st.bx, st.by);
        ctx.lineTo(st.bx + Math.sin(angle) * 145, st.by - 145);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw bowling ball
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = '#831843';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(st.bx, st.by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAction = () => {
    const st = stateRef.current;
    if (st.phase === 'aim') {
      st.phase = 'power';
      setPhase('power');
    } else if (st.phase === 'power') {
      const curve = (st.powerVal - 0.5) * 90;
      st.bvx = curve;
      st.bvy = -255;
      st.phase = 'roll';
      setPhase('roll');
    } else if (st.phase === 'done') {
      resetPins();
    }
  };

  return (
    <div className="space-y-2.5 text-center">
      <div className="text-[11px] font-mono text-pink-300">
        {phase === 'aim'
          ? 'Step 1: Click to lock ball position!'
          : phase === 'power'
          ? 'Step 2: Hit center for a STRAIGHT STRIKE!'
          : phase === 'roll'
          ? 'Rolling...'
          : resultText}
      </div>
      <canvas
        ref={canvasRef}
        width={300}
        height={220}
        onClick={handleAction}
        className="mx-auto rounded-xl border-2 border-pink-400/50 cursor-pointer block"
      />
      {phase === 'power' && (
        <div className="mx-auto w-[240px] h-3 rounded-full bg-slate-800 border border-white/15 relative overflow-hidden">
          <div className="absolute left-[40%] right-[40%] top-0 bottom-0 bg-emerald-500/70" />
          <div className="absolute top-0 bottom-0 w-1.5 bg-white" style={{ left: `${power * 98}%` }} />
        </div>
      )}
      <button
        onClick={handleAction}
        disabled={phase === 'roll'}
        className="w-full py-2.5 rounded-lg bg-pink-500 hover:bg-pink-400 disabled:opacity-45 text-white font-bold text-xs cursor-pointer"
      >
        {phase === 'aim'
          ? `Lock Aim (${Math.round(ballX * 100)}%)`
          : phase === 'power'
          ? 'RELEASE BALL!'
          : phase === 'roll'
          ? 'Rolling...'
          : `Bowl Again ($${bet})`}
      </button>
    </div>
  );
}

/** Real moving-target shootout for Toyota Center / Gesa Stadium / Southridge Sports */
export function ArenaMiniGame({ onFinish }: MiniGameProps) {
  const [shotsLeft, setShotsLeft] = useState(3);
  const [score, setScore] = useState(0);
  const [pos, setPos] = useState(50);
  const [target, setTarget] = useState(50);
  const [msg, setMsg] = useState('Tap SHOOT when the puck/ball lines up with the hoop!');
  const dirRef = useRef(1);

  useEffect(() => {
    if (shotsLeft <= 0) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      setPos((p) => {
        let next = p + dirRef.current * dt * 110;
        if (next > 92) { next = 92; dirRef.current = -1; }
        if (next < 8) { next = 8; dirRef.current = 1; }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [shotsLeft]);

  const shoot = () => {
    if (shotsLeft <= 0) return;
    const hit = Math.abs(pos - target) < 13;
    const nextScore = hit ? score + 1 : score;
    const nextShots = shotsLeft - 1;
    setScore(nextScore);
    setShotsLeft(nextShots);
    setTarget(20 + Math.random() * 60);
    setMsg(hit ? `GOAL! (${nextScore}/3)` : `Missed! (${nextScore}/3)`);
    if (nextShots === 0) {
      const payout = nextScore === 3 ? 350 : nextScore === 2 ? 200 : nextScore === 1 ? 80 : 0;
      onFinish(payout, `Scored ${nextScore}/3 — +$${payout}!`);
    }
  };

  return (
    <div className="space-y-3 text-center p-3 rounded-xl bg-[#0e1b33] border border-sky-400/35">
      <div className="text-[11px] font-mono text-sky-300">
        TRICITIES SHOOTOUT · SHOTS: {shotsLeft} · GOALS: {score}
      </div>
      <div className="text-xs text-white/85">{msg}</div>
      <div className="relative h-12 rounded-lg bg-[#091121] border border-white/15 overflow-hidden">
        <div
          className="absolute top-1 bottom-1 w-14 -translate-x-1/2 rounded bg-emerald-500/45 border-2 border-emerald-300 flex items-center justify-center text-[10px] font-mono text-white"
          style={{ left: `${target}%` }}
        >
          GOAL
        </div>
        <div
          className="absolute top-2 bottom-2 w-4 -translate-x-1/2 rounded-full bg-amber-400 border-2 border-white shadow"
          style={{ left: `${pos}%` }}
        />
      </div>
      {shotsLeft > 0 ? (
        <button onClick={shoot} className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#07141f] font-bold text-xs cursor-pointer">
          SHOOT!
        </button>
      ) : (
        <button
          onClick={() => { setShotsLeft(3); setScore(0); setMsg('New round! Line up the shot!'); }}
          className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07140d] font-bold text-xs cursor-pointer"
        >
          Play Another Round
        </button>
      )}
    </div>
  );
}

/** Real Arcade Claw Crane mini-game for Columbia Center Mall */
export function CraneMiniGame({ onFinish, bet = 50 }: MiniGameProps) {
  const [clawX, setClawX] = useState(50);
  const [dropping, setDropping] = useState(false);
  const [prizeX, setPrizeX] = useState(65);
  const [msg, setMsg] = useState('Stop the claw directly over the golden prize!');
  const dirRef = useRef(1);

  useEffect(() => {
    if (dropping) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      setClawX((x) => {
        let next = x + dirRef.current * dt * 88;
        if (next > 92) { next = 92; dirRef.current = -1; }
        if (next < 8) { next = 8; dirRef.current = 1; }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dropping]);

  const drop = () => {
    if (dropping) return;
    setDropping(true);
    const diff = Math.abs(clawX - prizeX);
    setTimeout(() => {
      if (diff < 10) {
        onFinish(220 - bet, 'Grabbed the GOLD PRIZE! +$220');
        setMsg('DIRECT GRAB! Won +$220!');
      } else if (diff < 19) {
        onFinish(80 - bet, 'Grazed the prize! +$80');
        setMsg('Nice grab! Won +$80!');
      } else {
        onFinish(-bet, 'Claw missed!');
        setMsg('Missed the prize! Try timing it dead center.');
      }
      setPrizeX(16 + Math.random() * 68);
      setDropping(false);
    }, 500);
  };

  return (
    <div className="space-y-3 p-3 rounded-xl bg-[#1a1326] border border-pink-400/35 text-center">
      <div className="text-[11px] font-mono text-pink-300">MALL PRIZE CRANE · ${bet}</div>
      <div className="text-xs text-white/85">{msg}</div>
      <div className="relative h-28 rounded-lg bg-[#0d0a14] border border-white/15 overflow-hidden">
        <div
          className="absolute top-0 w-1.5 bg-white/80 transition-all duration-300"
          style={{ left: `${clawX}%`, height: dropping ? '78%' : '22%' }}
        />
        <div
          className="absolute w-7 h-5 -translate-x-1/2 rounded-b border-2 border-cyan-300 transition-all duration-300"
          style={{ left: `${clawX}%`, top: dropping ? '76%' : '20%' }}
        />
        <div
          className="absolute bottom-2 w-10 h-8 -translate-x-1/2 rounded bg-amber-400 border-2 border-amber-200 flex items-center justify-center text-[10px] font-bold text-[#12100a]"
          style={{ left: `${prizeX}%` }}
        >
          $220
        </div>
      </div>
      <button onClick={drop} disabled={dropping} className="w-full py-2.5 rounded-lg bg-pink-500 hover:bg-pink-400 disabled:opacity-45 text-white font-bold text-xs cursor-pointer">
        {dropping ? 'Dropping Claw...' : 'DROP CLAW!'}
      </button>
    </div>
  );
}

/** Real reaction fire-dousing drill for Kennewick Fire Station #1 */
export function FireHoseMiniGame({ onFinish }: MiniGameProps) {
  const [fires, setFires] = useState<number[]>([1, 4, 7]);
  const [doused, setDoused] = useState(0);
  const [timeLeft, setTimeLeft] = useState(6);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [done]);

  useEffect(() => {
    if (done) {
      const reward = doused * 65;
      onFinish(reward, `Doused ${doused} flames! Earned +$${reward}`);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const spray = (idx: number) => {
    if (done || !fires.includes(idx)) return;
    setDoused((d) => d + 1);
    const nextCell = Math.floor(Math.random() * 9);
    setFires((fs) => [...fs.filter((f) => f !== idx), nextCell === idx ? (idx + 2) % 9 : nextCell]);
  };

  return (
    <div className="space-y-2.5 p-3 rounded-xl bg-[#261212] border border-red-400/35 text-center">
      <div className="flex justify-between text-[11px] font-mono text-red-200">
        <span>FIRE DRILL · DOUSED: {doused}</span>
        <span>{timeLeft}s</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 9 }).map((_, i) => {
          const lit = fires.includes(i);
          return (
            <button
              key={i}
              onClick={() => spray(i)}
              disabled={done}
              className={`h-14 rounded-lg border text-sm font-bold cursor-pointer transition-colors ${
                lit
                  ? 'bg-orange-500 hover:bg-sky-400 border-amber-300 text-white'
                  : 'bg-[#120b0b] border-white/10 text-white/20'
              }`}
            >
              {lit ? 'FIRE' : '·'}
            </button>
          );
        })}
      </div>
      {done && (
        <button
          onClick={() => { setDoused(0); setTimeLeft(6); setFires([0, 4, 8]); setDone(false); }}
          className="w-full py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white font-bold text-xs cursor-pointer"
        >
          Run Drill Again
        </button>
      )}
    </div>
  );
}

/** Real espresso crema timing bar for Dutch Bros Coffee */
export function CoffeeTimingGame({ onFinish }: MiniGameProps) {
  const [needle, setNeedle] = useState(0);
  const [msg, setMsg] = useState('Stop the bar inside the GOLD CREMA zone for max tips!');
  const dirRef = useRef(1);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      setNeedle((n) => {
        let next = n + dirRef.current * dt * 115;
        if (next > 100) { next = 100; dirRef.current = -1; }
        if (next < 0) { next = 0; dirRef.current = 1; }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pullShot = () => {
    const dist = Math.abs(needle - 50);
    if (dist < 10) {
      setMsg('PERFECT GOLDEN EAGLE! +$220 tips!');
      onFinish(220, 'Perfect Espresso Pull! +$220');
    } else if (dist < 22) {
      setMsg('Solid latte! +$110 tips.');
      onFinish(110, 'Good Espresso! +$110');
    } else {
      setMsg('Over-extracted! Try stopping in the gold zone.');
      onFinish(20, 'Okay coffee (+$20)');
    }
  };

  return (
    <div className="space-y-2.5 p-3 rounded-xl bg-[#0d1f2d] border border-sky-400/35 text-center">
      <div className="text-[11px] font-mono text-sky-300">ESPRESSO PULL TIMING</div>
      <div className="text-xs text-white/85">{msg}</div>
      <div className="relative h-6 rounded-full bg-slate-900 border border-white/15 overflow-hidden">
        <div className="absolute left-[28%] right-[28%] top-0 bottom-0 bg-emerald-500/55" />
        <div className="absolute left-[40%] right-[40%] top-0 bottom-0 bg-amber-400/85" />
        <div className="absolute top-0 bottom-0 w-2 bg-white shadow" style={{ left: `${needle}%` }} />
      </div>
      <button onClick={pullShot} className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#07141f] font-bold text-xs cursor-pointer">
        PULL SHOT!
      </button>
    </div>
  );
}

/** Real live-ticker timing trade for Bank Stocks, Grain Futures & Winery Vintage */
export function MarketTimingGame({ onFinish, bet = 250 }: MiniGameProps) {
  const [prices, setPrices] = useState<number[]>(() => Array.from({ length: 22 }, () => 100));
  const [entryPrice, setEntryPrice] = useState<number | null>(null);
  const [msg, setMsg] = useState(`Buy low, sell high! Stake: $${bet}`);

  useEffect(() => {
    const t = window.setInterval(() => {
      setPrices((prev) => {
        const last = prev[prev.length - 1];
        const wave = Math.sin(performance.now() * 0.0024) * 9 + (Math.random() - 0.5) * 14;
        const next = Math.max(55, Math.min(185, last + wave * 0.48));
        return [...prev.slice(1), next];
      });
    }, 180);
    return () => window.clearInterval(t);
  }, []);

  const current = prices[prices.length - 1];
  const trade = () => {
    if (entryPrice === null) {
      setEntryPrice(current);
      setMsg(`Bought at $${current.toFixed(0)} — wait for a peak & SELL!`);
    } else {
      const ratio = current / entryPrice;
      const profit = Math.round(bet * (ratio - 1) * 1.9);
      setEntryPrice(null);
      setMsg(`Sold at $${current.toFixed(0)}! Net ${profit >= 0 ? '+' : ''}$${profit}`);
      onFinish(profit, `Trade closed: ${profit >= 0 ? '+' : ''}$${profit}`);
    }
  };

  return (
    <div className="space-y-2.5 p-3 rounded-xl bg-[#0c1a14] border border-emerald-400/35">
      <div className="flex justify-between text-[11px] font-mono text-emerald-300">
        <span>LIVE MARKET TICKER</span>
        <span>${current.toFixed(0)}/unit</span>
      </div>
      <div className="text-xs text-white/80">{msg}</div>
      <svg viewBox="0 0 220 75" className="w-full h-20 rounded-lg bg-[#07110d] border border-white/10">
        <polyline
          fill="none"
          stroke="#34d399"
          strokeWidth="2.5"
          points={prices.map((p, i) => `${i * 10},${72 - ((p - 50) / 140) * 65}`).join(' ')}
        />
      </svg>
      <button
        onClick={trade}
        className={`w-full py-2.5 rounded-lg font-bold text-xs cursor-pointer ${
          entryPrice === null
            ? 'bg-emerald-500 hover:bg-emerald-400 text-[#07140d]'
            : 'bg-amber-500 hover:bg-amber-400 text-[#12100a]'
        }`}
      >
        {entryPrice === null ? `BUY NOW ($${bet})` : `SELL NOW (${current >= entryPrice ? '+' : ''}${Math.round((current / entryPrice - 1) * 100)}%)`}
      </button>
    </div>
  );
}
