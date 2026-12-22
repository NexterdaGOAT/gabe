import type { ColliderBox, LandmarkId, ShopZone, StuntRamp } from './types';

// Expanded BIG Tri-Cities Map (1800m x 1800m playable zone, terrain out to ±1600m)
export const WORLD_HALF = 860;
export const WATER_LEVEL = -4.2;

// Distant Detailed Regions — Expanded full-size Yakima & Portland (Zero overlap with Tri-Cities or Interiors at 2600,2600)
export const YAKIMA_CENTER = { x: -2800, z: -1700, halfW: 680, halfD: 540 };
export const YAKIMA_REST_STOP = { x: -2140, z: -1742 };
export const PORTLAND_CENTER = { x: -2800, z: 1700, halfW: 720, halfD: 580 };
export const PORTLAND_REST_STOP = { x: -2140, z: 1658 };
export type RegionId = 'tricities' | 'yakima' | 'portland';

// Highway 395 runs North-South at x = HWY_395_X
export const HWY_395_X = -70;
export const HWY_395_WIDTH = 30;

// Ed Hendler Cable Bridge runs North-South at x = CABLE_BRIDGE_X
export const CABLE_BRIDGE_X = 120;
export const CABLE_BRIDGE_WIDTH = 22;

// Major East-West arterials & I-182 Freeway
export const KENNEWICK_AVE_Z = 185;
export const KENNEWICK_AVE_WIDTH = 22;
export const PASCO_AVE_Z = -180;
export const PASCO_AVE_WIDTH = 22;
export const SOUTH_LOOP_Z = 380;
export const I182_Z = 540; // Big southern freeway loop connecting West Richland -> Kennewick -> East Pasco
export const MALL_ROAD_X = -230;
export const RICHLAND_ROAD_X = -520;
export const CLOVER_CAUSEWAY_X = 240;

// Tri-Cities Airport (PSC) Runway in North-West Pasco
export const AIRPORT_CENTER_X = -280;
export const AIRPORT_CENTER_Z = -480;
export const RUNWAY_HALF_WIDTH = 22;
export const RUNWAY_HALF_LENGTH = 230;

// River center curve as a function of X
export function riverCenterZ(x: number): number {
  return -20 + Math.sin(x * 0.0032) * 28;
}

export const RIVER_HALF_WIDTH = 72;

// Smooth ramp helper for bridge elevations
function smoothBridgeY(z: number, centerZ: number, deckHalf: number, rampLen: number, peakY: number): number {
  const dist = Math.abs(z - centerZ);
  if (dist <= deckHalf) return peakY;
  if (dist >= deckHalf + rampLen) return 0;
  const t = 1 - (dist - deckHalf) / rampLen;
  return peakY * (t * t * (3 - 2 * t));
}

export function isOnBlueBridge(x: number, z: number): boolean {
  const rc = riverCenterZ(HWY_395_X);
  return Math.abs(x - HWY_395_X) <= HWY_395_WIDTH * 0.56 && Math.abs(z - rc) <= 138;
}

export function isOnCableBridge(x: number, z: number): boolean {
  const rc = riverCenterZ(CABLE_BRIDGE_X);
  return Math.abs(x - CABLE_BRIDGE_X) <= CABLE_BRIDGE_WIDTH * 0.58 && Math.abs(z - rc) <= 138;
}

export function isOnRichlandBridge(x: number, z: number): boolean {
  const rc = riverCenterZ(RICHLAND_ROAD_X);
  return Math.abs(x - RICHLAND_ROAD_X) <= 14 && Math.abs(z - rc) <= 138;
}

export function isOnCloverIsland(x: number, z: number): boolean {
  const dx = (x - 245) / 56;
  const dz = (z - 32) / 36;
  if (dx * dx + dz * dz <= 1.0) return true;
  if (Math.abs(x - CLOVER_CAUSEWAY_X) <= 10 && z >= 20 && z <= 185) return true;
  return false;
}

export function isOnWillametteBridge(x: number, z: number): boolean {
  const rx = PORTLAND_CENTER.x + 30;
  const pz = PORTLAND_CENTER.z;
  if (Math.abs(x - rx) > 48) return false;
  if (Math.abs(z - pz) <= 15) return true; // St. Johns Bridge (I-84)
  if (Math.abs(z - (pz - 180)) <= 11) return true; // Broadway Bridge (North)
  if (Math.abs(z - (pz + 180)) <= 11) return true; // Hawthorne Bridge (South)
  return false;
}

export function isInWillametteRiver(x: number, z: number): boolean {
  const rx = PORTLAND_CENTER.x + 30;
  const pz = PORTLAND_CENTER.z;
  if (Math.abs(x - rx) >= 31 || Math.abs(z - pz) >= 580) return false;
  return !isOnWillametteBridge(x, z);
}

export function getBridgeRescueTarget(
  x: number,
  z: number
): { x: number; z: number; yaw: number; riverName: string; bridgeName: string } {
  // Portland — Willamette River bridges
  if (x < -1200 && z > 0) {
    const px = PORTLAND_CENTER.x;
    const pz = PORTLAND_CENTER.z;
    const bridges: Array<{ z: number; name: string }> = [
      { z: pz, name: 'St. Johns Bridge' },
      { z: pz - 180, name: 'Broadway Bridge' },
      { z: pz + 180, name: 'Hawthorne Bridge' },
    ];
    let best = bridges[0];
    let bestDist = Math.abs(z - best.z);
    for (const b of bridges) {
      const d = Math.abs(z - b.z);
      if (d < bestDist) {
        best = b;
        bestDist = d;
      }
    }
    const onWest = x < px + 30;
    return {
      x: onWest ? px - 42 : px + 102,
      z: best.z,
      yaw: onWest ? -Math.PI / 2 : Math.PI / 2,
      riverName: 'WILLAMETTE RIVER',
      bridgeName: best.name,
    };
  }

  // Tri-Cities — Columbia River bridges (Richland, Blue, Cable)
  const candidates = [
    { x: RICHLAND_ROAD_X, name: 'Richland Bridge' },
    { x: HWY_395_X, name: 'Blue Bridge' },
    { x: CABLE_BRIDGE_X, name: 'Cable Bridge' },
  ];
  let best = candidates[1];
  let bestDist = Math.abs(x - best.x);
  for (const c of candidates) {
    const d = Math.abs(x - c.x);
    if (d < bestDist) {
      best = c;
      bestDist = d;
    }
  }
  return {
    x: best.x,
    z: riverCenterZ(best.x) + 125,
    yaw: 0,
    riverName: 'COLUMBIA RIVER',
    bridgeName: best.name,
  };
}

export function isInWater(x: number, z: number): boolean {
  if (isInWillametteRiver(x, z)) return true;
  if (x < -1200) return false;
  if (isOnBlueBridge(x, z) || isOnCableBridge(x, z) || isOnRichlandBridge(x, z) || isOnCloverIsland(x, z)) {
    return false;
  }
  const rc = riverCenterZ(x);
  return Math.abs(z - rc) < RIVER_HALF_WIDTH - 4;
}

export function isOnRoad(x: number, z: number): boolean {
  if (Math.abs(x - HWY_395_X) <= HWY_395_WIDTH * 0.5 && Math.abs(z) <= 840) return true;
  if (Math.abs(x - CABLE_BRIDGE_X) <= CABLE_BRIDGE_WIDTH * 0.5 && z >= PASCO_AVE_Z - 14 && z <= KENNEWICK_AVE_Z + 14) return true;
  if (Math.abs(x - RICHLAND_ROAD_X) <= 13 && z >= PASCO_AVE_Z - 20 && z <= I182_Z + 12) return true;
  if (Math.abs(z - KENNEWICK_AVE_Z) <= KENNEWICK_AVE_WIDTH * 0.5 && x >= -620 && x <= 620) return true;
  if (Math.abs(z - PASCO_AVE_Z) <= PASCO_AVE_WIDTH * 0.5 && x >= -620 && x <= 620) return true;
  if (Math.abs(z - SOUTH_LOOP_Z) <= 12 && x >= -580 && x <= 560) return true;
  if (Math.abs(z - I182_Z) <= 16 && x >= -760 && x <= 760) return true;
  if (Math.abs(x - MALL_ROAD_X) <= 11 && z >= 120 && z <= I182_Z && (z < 219 || z > 281)) return true;
  if (Math.abs(x - CLOVER_CAUSEWAY_X) <= 9 && z >= 28 && z <= 190) return true;
  if (Math.abs(x - AIRPORT_CENTER_X) <= RUNWAY_HALF_WIDTH + 6 && Math.abs(z - AIRPORT_CENTER_Z) <= RUNWAY_HALF_LENGTH + 20) return true;
  return false;
}

// Stunt ramps across the big Tri-Cities map
export const STUNT_RAMPS: StuntRamp[] = [
  { x: -165, z: 278, width: 11, length: 18, height: 4.5, dirX: 1, dirZ: 0, yaw: Math.PI / 2 },
  { x: 20, z: 185, width: 9, length: 16, height: 4.2, dirX: 1, dirZ: 0, yaw: Math.PI / 2 },
  { x: 262, z: 32, width: 9, length: 14, height: 3.8, dirX: 0, dirZ: -1, yaw: Math.PI },
  { x: -70, z: -285, width: 10, length: 17, height: 4.4, dirX: 0, dirZ: -1, yaw: Math.PI },
  { x: -380, z: 540, width: 12, length: 20, height: 5.0, dirX: 1, dirZ: 0, yaw: Math.PI / 2 },
  { x: 350, z: -180, width: 11, length: 18, height: 4.6, dirX: 1, dirZ: 0, yaw: Math.PI / 2 },
];

// Breakable highway construction barriers & barricades placed around Hwy 395, bridges, & mall
export const BREAKABLE_BARRIER_COORDS: Array<{ x: number; z: number; yaw: number }> = [
  // Hwy 395 South approach near Depot
  { x: -64, z: 242, yaw: 0 },
  { x: -76, z: 242, yaw: 0 },
  { x: -62, z: 196, yaw: 0.2 },
  // Cable Bridge south & north construction detours
  { x: 116, z: 145, yaw: 0 },
  { x: 124, z: 145, yaw: 0 },
  { x: 116, z: -140, yaw: 0 },
  { x: 124, z: -140, yaw: 0 },
  // Columbia Center Mall lot blockers
  { x: -215, z: 215, yaw: 0.1 },
  { x: -230, z: 215, yaw: 0 },
  { x: -285, z: 212, yaw: -0.1 },
  // I-182 East & West work zones
  { x: -210, z: 536, yaw: Math.PI / 2 },
  { x: -210, z: 544, yaw: Math.PI / 2 },
  { x: 180, z: 536, yaw: Math.PI / 2 },
  { x: 180, z: 544, yaw: Math.PI / 2 },
  // Richland checkpoint barricades
  { x: -514, z: 162, yaw: 0 },
  { x: -526, z: 162, yaw: 0 },
  // Pasco grain yard blockers
  { x: 158, z: -176, yaw: Math.PI / 2 },
  { x: 158, z: -184, yaw: Math.PI / 2 },
];

// Single source of truth for drivable height at (x, z)
export function getGroundHeight(x: number, z: number): number {
  if (x < -1200) {
    if (z > 0) {
      if (isOnWillametteBridge(x, z)) {
        return Math.abs(z - PORTLAND_CENTER.z) <= 15 ? 1.8 : 1.6;
      }
      if (isInWillametteRiver(x, z)) return -3.8;
    }
    return 0;
  }
  for (let i = 0; i < STUNT_RAMPS.length; i++) {
    const r = STUNT_RAMPS[i];
    const rx = x - r.x;
    const rz = z - r.z;
    const along = rx * r.dirX + rz * r.dirZ;
    const across = Math.abs(-rx * r.dirZ + rz * r.dirX);
    if (across <= r.width * 0.5 && Math.abs(along) <= r.length * 0.5) {
      const t = (along + r.length * 0.5) / r.length;
      return Math.max(0, t * r.height);
    }
  }

  // Blue Bridge (US-395)
  if (Math.abs(x - HWY_395_X) <= HWY_395_WIDTH * 0.56) {
    const rc = riverCenterZ(HWY_395_X);
    const by = smoothBridgeY(z, rc, 46, 88, 12.5);
    if (by > 0.01) return by;
  }

  // Ed Hendler Cable Bridge
  if (Math.abs(x - CABLE_BRIDGE_X) <= CABLE_BRIDGE_WIDTH * 0.58) {
    const rc = riverCenterZ(CABLE_BRIDGE_X);
    const by = smoothBridgeY(z, rc, 48, 86, 13.5);
    if (by > 0.01) return by;
  }

  // Richland Parkway Bridge (I-182 West)
  if (Math.abs(x - RICHLAND_ROAD_X) <= 14) {
    const rc = riverCenterZ(RICHLAND_ROAD_X);
    const by = smoothBridgeY(z, rc, 46, 86, 11.5);
    if (by > 0.01) return by;
  }

  if (isOnCloverIsland(x, z)) return 0.8;

  // Keep both West Interstate tunnel corridors completely flat straight through to the TP wall
  if (x <= -800 && x >= -1200 && (Math.abs(z - PASCO_AVE_Z) < 24 || Math.abs(z - I182_Z) < 24)) {
    return 0;
  }

  // Rolling desert hills beyond expanded playable boundary
  const distFromCore = Math.max(0, Math.abs(x) - 820, Math.abs(z) - 820);
  if (distFromCore > 0) {
    const hill = Math.pow(distFromCore / 130, 1.75) * 26;
    const undul = (Math.sin(x * 0.008) * Math.cos(z * 0.009) + 1) * 0.5 * distFromCore * 0.1;
    return hill + undul;
  }

  const rc = riverCenterZ(x);
  const rd = Math.abs(z - rc);
  if (rd < RIVER_HALF_WIDTH + 14) {
    const t = Math.max(0, Math.min(1, (RIVER_HALF_WIDTH + 14 - rd) / 24));
    return -t * 5.8;
  }

  return 0;
}

export function getGroundSlopePitch(x: number, z: number, fwdX: number, fwdZ: number): number {
  const h1 = getGroundHeight(x + fwdX * 2.2, z + fwdZ * 2.2);
  const h0 = getGroundHeight(x - fwdX * 2.2, z - fwdZ * 2.2);
  return Math.atan2(h1 - h0, 4.4);
}

// Pay & Spray zone
export const PAY_SPRAY_ZONE = {
  x: -146,
  z: 132,
  radius: 14,
};

// Shop Zones — positioned cleanly along the road curbs with driveway access!
export const SHOP_ZONES: ShopZone[] = [
  {
    id: 'armory',
    name: 'Basin Armory',
    subtitle: 'Weapons, Ammo & Body Armor',
    x: 30,
    z: 173,
    radius: 14,
    color: 0xef4444,
  },
  {
    id: 'mall_garage',
    name: 'Columbia Center Garage',
    subtitle: 'Turbo Tunes, Armor & Paint',
    x: -179,
    z: 205,
    radius: 14,
    color: 0x3b82f6,
  },
  {
    id: 'diner',
    name: 'Columbia River Diner',
    subtitle: 'Health Meals & First Aid',
    x: 222,
    z: 48,
    radius: 14,
    color: 0x22c55e,
  },
  {
    id: 'clothing',
    name: 'Tri-City Threads',
    subtitle: 'Shirts · Caps · Pants · Shorts · Shoes',
    x: 82,
    z: 196,
    radius: 14,
    color: 0xa855f7,
  },
  {
    id: 'clothing',
    name: 'Richland Drip Co.',
    subtitle: 'Shirts · Caps · Pants · Shorts · Shoes',
    x: -533,
    z: 240,
    radius: 14,
    color: 0xec4899,
  },
];

// Base immutable building colliders (city blocks added cleanly in worldBuilder via resetStaticColliders)
const BASE_STATIC_COLLIDERS: ColliderBox[] = [
  // Columbia Center Mall main structure
  { minX: -328, maxX: -192, minZ: 219, maxZ: 281, height: 15, label: 'Columbia Center Mall' },
  // Mall Anchor west wing
  { minX: -358, maxX: -320, minZ: 226, maxZ: 274, height: 17, label: 'Anchor Wing' },
  // Freight Depot office
  { minX: -28, maxX: -6, minZ: 287, maxZ: 305, height: 7.5, label: 'Freight Depot' },
  // Clover Island Lighthouse
  { minX: 240, maxX: 252, minZ: 12, maxZ: 24, height: 26, label: 'Clover Island Lighthouse' },
  // Pay & Spray side walls
  { minX: -158, maxX: -154, minZ: 122, maxZ: 142, height: 8.5, label: 'Pay & Spray' },
  { minX: -138, maxX: -134, minZ: 122, maxZ: 142, height: 8.5, label: 'Pay & Spray' },
  // Pasco Grain Elevators
  { minX: 197, maxX: 246, minZ: -251, maxZ: -228, height: 34, label: 'Pasco Grain Elevators' },
  // Hanford / Richland Cooling Tower
  { minX: -726, maxX: -654, minZ: -476, maxZ: -404, height: 118, label: 'Hanford Cooling Tower' },
  // Tri-Cities Airport (PSC) Control Tower & Hangar
  { minX: -372, maxX: -344, minZ: -520, maxZ: -492, height: 36, label: 'PSC Control Tower' },
  { minX: -380, maxX: -332, minZ: -440, maxZ: -395, height: 14, label: 'PSC Hangar' },
  // Shop buildings (flush along the paved road curbs — ZERO road overlap!)
  { minX: 16, maxX: 44, minZ: 154, maxZ: 172, height: 8, label: 'Basin Armory' },
  { minX: -188, maxX: -170, minZ: 218, maxZ: 238, height: 9, label: 'Mall Garage' },
  { minX: 206, maxX: 228, minZ: 22, maxZ: 36, height: 7, label: 'River Diner' },
  { minX: 68, maxX: 96, minZ: 199, maxZ: 217, height: 8.5, label: 'Tri-City Threads Clothing' },
  { minX: -562, maxX: -536, minZ: 231, maxZ: 249, height: 8.5, label: 'Richland Drip Clothing' },
];

export const STATIC_COLLIDERS: ColliderBox[] = BASE_STATIC_COLLIDERS.map((c) => ({ ...c }));

export function resetStaticColliders(): void {
  STATIC_COLLIDERS.length = 0;
  for (const c of BASE_STATIC_COLLIDERS) {
    STATIC_COLLIDERS.push({ ...c });
  }
}

export const LANDMARKS: Record<LandmarkId, { name: string; x: number; z: number; yaw: number }> = {
  depot: { name: 'US-395 Freight Depot', x: -34, z: 254, yaw: Math.PI },
  blue_bridge: { name: 'Blue Bridge (US-395)', x: HWY_395_X + 4, z: 120, yaw: 0 },
  cable_bridge: { name: 'Cable Bridge (SR-397)', x: CABLE_BRIDGE_X + 3, z: 140, yaw: 0 },
  mall: { name: 'Columbia Center Mall', x: -245, z: 194, yaw: -Math.PI / 2 },
  clover_island: { name: 'Clover Island Lighthouse', x: 240, z: 68, yaw: 0 },
  pasco_yard: { name: 'Pasco Truck Yard', x: 165, z: -180, yaw: -Math.PI / 2 },
  airport: { name: 'Tri-Cities Airport (PSC)', x: -280, z: -380, yaw: 0 },
  armory: { name: 'Basin Armory', x: 30, z: 174, yaw: 0 },
  richland: { name: 'Richland Waterfront', x: -520, z: 150, yaw: 0 },
};

export function getZoneName(x: number, z: number): string {
  // Distant Detailed Regions: Expanded Yakima & Portland
  if (x < -1400 && z < 0) {
    if (Math.hypot(x - YAKIMA_REST_STOP.x, z - YAKIMA_REST_STOP.z) < 70) return 'I-82 Prosser Rest Stop · Vineyards';
    if (x > -2340) return 'I-82 Scenic Highway · Yakima Valley';
    if (Math.hypot(x - (YAKIMA_CENTER.x - 180), z - (YAKIMA_CENTER.z - 290)) < 110) return 'Yakima Airport (YKM)';
    if (Math.hypot(x - (YAKIMA_CENTER.x + 120), z - (YAKIMA_CENTER.z - 140)) < 85) return 'Yakima SunDome & Fair Park';
    if (x < YAKIMA_CENTER.x - 240) return 'West Valley · Yakima';
    if (z > YAKIMA_CENTER.z + 180) return 'South Yakima Orchards';
    if (z < YAKIMA_CENTER.z - 180) return 'North Yakima · Terrace Heights';
    return 'Downtown Yakima, WA';
  }
  if (x < -1400 && z > 0) {
    if (Math.hypot(x - PORTLAND_REST_STOP.x, z - PORTLAND_REST_STOP.z) < 75) return 'I-84 Rest Stop · Multnomah Falls';
    if (x > -2320) return 'I-84 Columbia River Gorge';
    if (Math.hypot(x - (PORTLAND_CENTER.x - 220), z - (PORTLAND_CENTER.z + 320)) < 130) return 'Portland Airport (PDX)';
    if (Math.hypot(x - (PORTLAND_CENTER.x + 30), z - PORTLAND_CENTER.z) < 70) return 'St. Johns Bridge · Willamette';
    if (Math.hypot(x - (PORTLAND_CENTER.x + 190), z - (PORTLAND_CENTER.z - 120)) < 75) return 'Moda Center · Rose Quarter';
    if (z < PORTLAND_CENTER.z - 180 && x < PORTLAND_CENTER.x - 160) return 'Pearl District · Portland';
    if (x > PORTLAND_CENTER.x + 140 && z > PORTLAND_CENTER.z + 120) return 'Hawthorne & OMSI · Eastside';
    if (x < PORTLAND_CENTER.x - 240) return 'Washington Park · Rose Garden';
    return 'Downtown Portland, OR';
  }
  if (Math.hypot(x - AIRPORT_CENTER_X, z - AIRPORT_CENTER_Z) < 260 && z < -250) return 'Tri-Cities Airport (PSC)';
  if (isOnCableBridge(x, z)) return 'Ed Hendler Cable Bridge';
  if (isOnBlueBridge(x, z)) return 'Blue Bridge · US-395';
  if (isOnRichlandBridge(x, z)) return 'I-182 Richland Bridge';
  if (isOnCloverIsland(x, z) && z < 85) return 'Clover Island Waterfront';
  if (Math.hypot(x + 718, z - 225) < 48) return 'Costco Richland · Queensgate';
  if (Math.hypot(x - 100, z - 615) < 48) return 'Costco Kennewick · Gage Blvd';
  if (Math.hypot(x + 85, z - 615) < 42) return 'Trios Southridge Hospital';
  if (Math.hypot(x + 225, z + 335) < 42) return 'Lourdes Medical · Pasco';
  if (Math.hypot(x + 555, z - 35) < 46) return 'The Uptown · Richland';
  if (Math.hypot(x - 485, z - 345) < 60) return 'Finley · Kennewick';
  if (Math.hypot(x + 745, z + 185) < 55) return 'Rattlesnake Mountain';
  if (x < -530 && x > -730 && z > 400 && z < 530) return 'Sagewood · South Richland';
  if (x < -640 && z > 555) return 'Badger Mountain';
  if (x > -340 && x < 160 && z > 560) return 'Southridge · Kennewick';
  if (x < -175 && x > -385 && z > 170 && z < 310) return 'Columbia Center Mall';
  if (Math.hypot(x - 240, z + 360) < 65) return 'Gesa Stadium · Pasco';
  if (Math.hypot(x + 625, z + 380) < 85) return 'Hanford · B Reactor';
  if (Math.hypot(x - 420, z + 110) < 65) return 'Sacagawea State Park';
  if (Math.hypot(x + 310, z - 120) < 55) return 'Columbia Park';
  if (Math.hypot(x - 30, z - 162) < 30) return 'Basin Armory · Kennewick Ave';
  if (Math.hypot(x - PAY_SPRAY_ZONE.x, z - PAY_SPRAY_ZONE.z) < 28) return 'Pay & Spray · Clearwater';
  if (x > -55 && x < 20 && z > 225 && z < 325) return 'US-395 Freight Depot';
  if (Math.abs(z - I182_Z) < 28) return 'Interstate 182 Freeway';
  if (Math.abs(x - HWY_395_X) < 26) return z < -20 ? 'Highway 395 North · Pasco' : 'Highway 395 · Kennewick';
  if (x < -380 && z < -190) return 'West Pasco · Chiawana';
  if (x < -400) return z < -20 ? 'North Richland' : 'Richland Waterfront';
  if (z < riverCenterZ(x) - 40) {
    if (x > 130) return 'Pasco Grain Terminal';
    return 'Downtown Pasco';
  }
  if (x > 400 && z > 190) return 'Finley';
  if (x > 340) return 'East Kennewick Hills';
  if (x > 80) return 'East Kennewick';
  return 'Kennewick';
}
