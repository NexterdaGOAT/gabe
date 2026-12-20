import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { HudSnapshot, LandmarkId } from '../game/types';
import {
  AIRPORT_CENTER_X,
  AIRPORT_CENTER_Z,
  CABLE_BRIDGE_X,
  HWY_395_X,
  I182_Z,
  KENNEWICK_AVE_Z,
  LANDMARKS,
  PASCO_AVE_Z,
  PAY_SPRAY_ZONE,
  RICHLAND_ROAD_X,
  RIVER_HALF_WIDTH,
  RUNWAY_HALF_LENGTH,
  RUNWAY_HALF_WIDTH,
  SHOP_ZONES,
  SOUTH_LOOP_Z,
  WORLD_HALF,
  riverCenterZ,
} from '../game/worldConfig';

interface Props {
  hud: HudSnapshot;
  onSetWaypoint: (x: number, z: number) => void;
  onTeleport: (id: LandmarkId) => void;
  onClose: () => void;
}

export function WorldMapModal({ hud, onSetWaypoint, onTeleport, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const w = c.width;
    const h = c.height;
    const toPx = (wx: number, wz: number): [number, number] => [
      ((wx + WORLD_HALF) / (WORLD_HALF * 2)) * w,
      ((wz + WORLD_HALF) / (WORLD_HALF * 2)) * h,
    ];

    ctx.fillStyle = '#232830';
    ctx.fillRect(0, 0, w, h);

    // Columbia River
    ctx.fillStyle = '#1b5f7a';
    ctx.beginPath();
    for (let wx = -WORLD_HALF; wx <= WORLD_HALF; wx += 40) {
      const [x, y] = toPx(wx, riverCenterZ(wx) - RIVER_HALF_WIDTH);
      if (wx === -WORLD_HALF) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let wx = WORLD_HALF; wx >= -WORLD_HALF; wx -= 40) {
      const [x, y] = toPx(wx, riverCenterZ(wx) + RIVER_HALF_WIDTH);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // PSC Airport Runway
    const [rx, ry] = toPx(AIRPORT_CENTER_X - RUNWAY_HALF_WIDTH, AIRPORT_CENTER_Z - RUNWAY_HALF_LENGTH);
    ctx.fillStyle = '#111827';
    ctx.fillRect(rx, ry, (RUNWAY_HALF_WIDTH * 2 / (WORLD_HALF * 2)) * w, (RUNWAY_HALF_LENGTH * 2 / (WORLD_HALF * 2)) * h);

    const drawRoad = (x1: number, z1: number, x2: number, z2: number, color: string, lw: number) => {
      const [ax, ay] = toPx(x1, z1);
      const [bx, by] = toPx(x2, z2);
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    };

    drawRoad(HWY_395_X, -WORLD_HALF, HWY_395_X, WORLD_HALF, '#cbd5e1', 5);
    drawRoad(-WORLD_HALF, I182_Z, WORLD_HALF, I182_Z, '#cbd5e1', 4.5);
    drawRoad(CABLE_BRIDGE_X, PASCO_AVE_Z, CABLE_BRIDGE_X, KENNEWICK_AVE_Z, '#f8fafc', 4);
    drawRoad(RICHLAND_ROAD_X, PASCO_AVE_Z - 60, RICHLAND_ROAD_X, I182_Z, '#9ca3af', 3.5);
    drawRoad(-660, KENNEWICK_AVE_Z, 660, KENNEWICK_AVE_Z, '#64748b', 3);
    drawRoad(-660, PASCO_AVE_Z, 660, PASCO_AVE_Z, '#64748b', 3);
    drawRoad(-590, SOUTH_LOOP_Z, 590, SOUTH_LOOP_Z, '#64748b', 2.5);

    // Columbia Center Mall
    const [mx, my] = toPx(-330, 220);
    ctx.fillStyle = '#c49d68';
    ctx.fillRect(mx, my, (138 / (WORLD_HALF * 2)) * w, (60 / (WORLD_HALF * 2)) * h);

    // Shops & Pay & Spray
    for (const s of SHOP_ZONES) {
      const [sx, sy] = toPx(s.x, s.z);
      ctx.fillStyle =
        s.id === 'armory'
          ? '#ef4444'
          : s.id === 'mall_garage'
          ? '#3b82f6'
          : s.id === 'clothing'
          ? '#a855f7'
          : '#22c55e';
      ctx.fillRect(sx - 5, sy - 5, 10, 10);
    }
    const [psx, psy] = toPx(PAY_SPRAY_ZONE.x, PAY_SPRAY_ZONE.z);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(psx, psy, 5, 0, Math.PI * 2);
    ctx.fill();

    // Aircraft & Police
    for (const e of hud.entities) {
      const [ex, ey] = toPx(e.x, e.z);
      if (e.kind === 'plane' || e.kind === 'helicopter') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(ex - 4, ey - 4, 8, 8);
      } else if (e.kind === 'police' && e.sirenActive) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(ex - 3, ey - 3, 6, 6);
      }
    }

    // Labels
    ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'center';
    const labels: Array<[string, number, number]> = [
      ['PASCO', -20, -280],
      ['CHIAWANA', -445, -245],
      ['GESA STADIUM', 240, -385],
      ['B REACTOR', -625, -400],
      ['PSC AIRPORT', AIRPORT_CENTER_X, AIRPORT_CENTER_Z],
      ['CABLE BRIDGE', CABLE_BRIDGE_X + 18, -20],
      ['BLUE BRIDGE', HWY_395_X - 18, -20],
      ['COLUMBIA CTR MALL', -260, 295],
      ['RICHLAND', -540, 195],
      ['SAGEWOOD', -620, 468],
      ['SOUTHRIDGE', -240, 635],
      ['COSTCO (KEN)', 100, 602],
      ['COSTCO (RICH)', -705, 212],
      ['TRIOS HOSP', -85, 602],
      ['LOURDES HOSP', -225, -348],
      ['UPTOWN', -555, 22],
      ['HOME DEPOT', 295, 452],
      ["LOWE'S", 305, -258],
      ['FINLEY', 485, 330],
      ['RATTLESNAKE', -730, -196],
      ['CLOVER ISLAND', 248, 70],
      ['SACAJAWEA', 420, -110],
      ['I-182 FREEWAY', 180, I182_Z + 18],
      ['HWY 395', HWY_395_X + 36, 400],
    ];
    for (const [text, wx, wz] of labels) {
      const [lx, ly] = toPx(wx, wz);
      ctx.fillText(text, lx, ly);
    }

    // Active Job Shift Workplace Beacon (Emerald)
    if (hud.activeJob) {
      const [jx, jy] = toPx(hud.activeJob.targetX, hud.activeJob.targetZ);
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(jx, jy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Story Objective
    if (!hud.storyComplete) {
      const [tx, ty] = toPx(hud.missionTargetX, hud.missionTargetZ);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(tx, ty, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Custom Waypoint
    if (hud.waypoint) {
      const [wx, wy] = toPx(hud.waypoint.x, hud.waypoint.z);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(wx, wy, 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player Marker
    const [px, py] = toPx(hud.playerX, hud.playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fz = (e.clientY - rect.top) / rect.height;
    const wx = fx * WORLD_HALF * 2 - WORLD_HALF;
    const wz = fz * WORLD_HALF * 2 - WORLD_HALF;
    onSetWaypoint(wx, wz);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/78 pointer-events-auto">
      <div className="w-full max-w-4xl rounded-xl border border-white/20 bg-[#12171f] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/12">
          <div>
            <h2
              className="text-2xl font-extrabold italic uppercase tracking-wide text-white leading-none"
              style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
            >
              Tri-Cities GPS Map
            </h2>
            <p className="text-xs text-white/65 mt-0.5">
              Click anywhere on the map to set a purple GPS waypoint · Stashes {hud.stashesCollected}/{hud.stashesTotal}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close Map"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-4 p-4 overflow-auto">
          <canvas
            ref={canvasRef}
            width={640}
            height={520}
            onClick={handleCanvasClick}
            className="w-full md:w-[600px] h-auto rounded-lg border border-white/15 cursor-crosshair shrink-0"
          />

          <div className="flex-1 flex flex-col gap-1.5 min-w-[180px]">
            <div className="text-[11px] font-bold text-amber-300 mb-1">Fast Travel Landmarks</div>
            {(Object.keys(LANDMARKS) as LandmarkId[]).map((id) => (
              <button
                key={id}
                onClick={() => {
                  onTeleport(id);
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-lg bg-[#19202b] hover:bg-white/12 text-xs font-medium text-white border border-white/10 transition-colors cursor-pointer"
              >
                {LANDMARKS[id].name}
              </button>
            ))}
            <div className="mt-auto pt-3 text-[10px] text-white/55 space-y-1 font-mono">
              <div>● Gold: Story Objective</div>
              <div>● Purple: Custom Waypoint</div>
              <div>■ Red/Blue/Green: Shops</div>
              <div>■ Cyan: Plane / Chopper</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
