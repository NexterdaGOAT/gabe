import { useEffect, useRef } from 'react';
import type { HudSnapshot } from '../game/types';
import {
  AIRPORT_CENTER_X,
  AIRPORT_CENTER_Z,
  CABLE_BRIDGE_X,
  CLOVER_CAUSEWAY_X,
  HWY_395_X,
  I182_Z,
  KENNEWICK_AVE_Z,
  MALL_ROAD_X,
  PASCO_AVE_Z,
  PAY_SPRAY_ZONE,
  RICHLAND_ROAD_X,
  RIVER_HALF_WIDTH,
  RUNWAY_HALF_LENGTH,
  RUNWAY_HALF_WIDTH,
  SHOP_ZONES,
  SOUTH_LOOP_Z,
  riverCenterZ,
} from '../game/worldConfig';

interface Props {
  hud: HudSnapshot;
}

export function RadarMinimap({ hud }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const w = c.width;
    const h = c.height;
    const halfW = w / 2;
    const halfH = h / 2;
    const scale = hud.isAircraft ? 0.14 : 0.22;

    const toMap = (wx: number, wz: number): [number, number] => [
      halfW + (wx - hud.playerX) * scale,
      halfH + (wz - hud.playerZ) * scale,
    ];

    ctx.fillStyle = '#24282e';
    ctx.fillRect(0, 0, w, h);

    // Columbia River
    ctx.fillStyle = '#1b5f7a';
    ctx.beginPath();
    for (let wx = -900; wx <= 900; wx += 60) {
      const [mx, my] = toMap(wx, riverCenterZ(wx) - RIVER_HALF_WIDTH + 6);
      if (wx === -900) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    for (let wx = 900; wx >= -900; wx -= 60) {
      const [mx, my] = toMap(wx, riverCenterZ(wx) + RIVER_HALF_WIDTH - 6);
      ctx.lineTo(mx, my);
    }
    ctx.closePath();
    ctx.fill();

    // Clover Island
    const [ix, iy] = toMap(245, 32);
    ctx.fillStyle = '#476840';
    ctx.beginPath();
    ctx.ellipse(ix, iy, 54 * scale, 34 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // PSC Airport Runway
    const [rx, ry] = toMap(AIRPORT_CENTER_X - RUNWAY_HALF_WIDTH, AIRPORT_CENTER_Z - RUNWAY_HALF_LENGTH);
    ctx.fillStyle = '#111827';
    ctx.fillRect(rx, ry, RUNWAY_HALF_WIDTH * 2 * scale, RUNWAY_HALF_LENGTH * 2 * scale);

    // Major Highways & Arterials
    const drawSeg = (x1: number, z1: number, x2: number, z2: number, color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      const [ax, ay] = toMap(x1, z1);
      const [bx, by] = toMap(x2, z2);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    };

    drawSeg(HWY_395_X, -860, HWY_395_X, 860, '#a3acb8', 5.5);
    drawSeg(-840, I182_Z, 840, I182_Z, '#a3acb8', 5);
    drawSeg(CABLE_BRIDGE_X, PASCO_AVE_Z, CABLE_BRIDGE_X, KENNEWICK_AVE_Z, '#f8fafc', 4.5);
    drawSeg(RICHLAND_ROAD_X, PASCO_AVE_Z - 60, RICHLAND_ROAD_X, I182_Z, '#9ca3af', 4);
    drawSeg(-660, KENNEWICK_AVE_Z, 660, KENNEWICK_AVE_Z, '#6b7280', 3.5);
    drawSeg(-660, PASCO_AVE_Z, 660, PASCO_AVE_Z, '#6b7280', 3.5);
    drawSeg(-590, SOUTH_LOOP_Z, 590, SOUTH_LOOP_Z, '#6b7280', 3);
    drawSeg(MALL_ROAD_X, 130, MALL_ROAD_X, I182_Z, '#6b7280', 3);
    drawSeg(CLOVER_CAUSEWAY_X, 32, CLOVER_CAUSEWAY_X, 185, '#6b7280', 2.8);

    // Columbia Center Mall block
    const [m1x, m1y] = toMap(-330, 220);
    ctx.fillStyle = '#c49d68';
    ctx.fillRect(m1x, m1y, 138 * scale, 60 * scale);

    // Pay & Spray marker
    const [psx, psy] = toMap(PAY_SPRAY_ZONE.x, PAY_SPRAY_ZONE.z);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(psx, psy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Shop markers
    for (const s of SHOP_ZONES) {
      const [sx, sy] = toMap(s.x, s.z);
      ctx.fillStyle =
        s.id === 'armory'
          ? '#ef4444'
          : s.id === 'mall_garage'
          ? '#3b82f6'
          : s.id === 'clothing'
          ? '#a855f7'
          : '#22c55e';
      ctx.fillRect(sx - 3.5, sy - 3.5, 7, 7);
    }

    // NPCs (hostile/chasing red dots, patrolling walking police blue, civilians faint)
    for (const n of hud.npcs) {
      const [nx, ny] = toMap(n.x, n.z);
      if (nx < 0 || nx > w || ny < 0 || ny > h) continue;
      ctx.fillStyle = n.hostile
        ? '#ef4444'
        : n.isOfficer
        ? '#38bdf8'
        : 'rgba(229, 231, 235, 0.55)';
      ctx.beginPath();
      ctx.arc(nx, ny, n.hostile ? 2.8 : n.isOfficer ? 2.4 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vehicles & Aircraft
    for (const e of hud.entities) {
      if (e.isPlayerVehicle) continue;
      const [ex, ey] = toMap(e.x, e.z);
      if (ex < 0 || ex > w || ey < 0 || ey > h) continue;
      if (e.kind === 'plane' || e.kind === 'helicopter') {
        ctx.fillStyle = '#38bdf8';
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      } else if (e.kind === 'police') {
        ctx.fillStyle = e.sirenActive ? '#ef4444' : '#60a5fa';
        ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
      } else if (e.kind === 'semi') {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(ex - 2.5, ey - 2, 5, 4);
      } else if (e.kind === 'hypercar') {
        ctx.fillStyle = '#f472b6';
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      } else if (e.kind === 'muscle') {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      } else if (e.kind === 'bike') {
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      } else {
        ctx.fillStyle = '#d1d5db';
        ctx.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      }
    }

    // Story Objective beacon
    if (!hud.storyComplete) {
      const [tx, ty] = toMap(hud.missionTargetX, hud.missionTargetZ);
      const dx = tx - halfW;
      const dy = ty - halfH;
      const dist = Math.hypot(dx, dy);
      const maxR = Math.min(halfW, halfH) - 10;
      const cx = dist > maxR ? halfW + (dx / dist) * maxR : tx;
      const cy = dist > maxR ? halfH + (dy / dist) * maxR : ty;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Active Side Quest beacon (cyan circle)
    if (hud.sideQuestTitle) {
      const [qx, qy] = toMap(hud.sideQuestTargetX, hud.sideQuestTargetZ);
      const dx = qx - halfW;
      const dy = qy - halfH;
      const dist = Math.hypot(dx, dy);
      const maxR = Math.min(halfW, halfH) - 10;
      const cx = dist > maxR ? halfW + (dx / dist) * maxR : qx;
      const cy = dist > maxR ? halfH + (dy / dist) * maxR : qy;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Active Real-World Job Shift beacon (emerald circle)
    if (hud.activeJob) {
      const [jx, jy] = toMap(hud.activeJob.targetX, hud.activeJob.targetZ);
      const dx = jx - halfW;
      const dy = jy - halfH;
      const dist = Math.hypot(dx, dy);
      const maxR = Math.min(halfW, halfH) - 10;
      const cx = dist > maxR ? halfW + (dx / dist) * maxR : jx;
      const cy = dist > maxR ? halfH + (dy / dist) * maxR : jy;
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#062c1e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Custom GPS Waypoint (purple ring)
    if (hud.waypoint) {
      const [wx, wy] = toMap(hud.waypoint.x, hud.waypoint.z);
      const dx = wx - halfW;
      const dy = wy - halfH;
      const dist = Math.hypot(dx, dy);
      const maxR = Math.min(halfW, halfH) - 10;
      const cx = dist > maxR ? halfW + (dx / dist) * maxR : wx;
      const cy = dist > maxR ? halfH + (dy / dist) * maxR : wy;
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player arrow
    ctx.save();
    ctx.translate(halfW, halfH);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#f9fafb';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', halfW, 12);
  }, [hud]);

  return (
    <div className="relative overflow-hidden rounded-lg border-2 border-white/25 bg-[#1a1f26] shadow-xl">
      <canvas ref={canvasRef} width={184} height={136} className="block w-[184px] h-[136px]" />
    </div>
  );
}
