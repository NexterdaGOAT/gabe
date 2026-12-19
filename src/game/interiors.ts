import * as THREE from 'three';
import type { ColliderBox, InteriorTheme, ShopId } from './types';
import { createSignTexture, type ProceduralTexturePack } from './textures';
import { getGroundHeight, PAY_SPRAY_ZONE } from './worldConfig';
import { createPersonRig, createVehicleRig, type PlayerCharacterRig } from './vehicles';

export const INTERIOR_ORIGIN_X = 2600;
export const INTERIOR_ORIGIN_Z = 2600;

export interface BuildingDoor {
  id: string;
  label: string;
  theme: InteriorTheme;
  x: number;
  z: number;
  outYaw: number; // Facing direction when exiting back outside
  shopId?: ShopId;
  accentHex: number;
  rewardCash: number;
}

export interface IndoorNpc {
  x: number;
  z: number;
  name: string;
  role: string;
  lines: string[];
  lineIndex: number;
  rig: PlayerCharacterRig;
  facingOverrideYaw?: number;
  facingTimer?: number;
}

export interface BuiltInterior {
  group: THREE.Group;
  halfW: number;
  halfD: number;
  spawnX: number;
  spawnZ: number;
  exitX: number;
  exitZ: number;
  shopPos?: { x: number; z: number; shopId: ShopId };
  lootMesh?: THREE.Object3D;
  lootPos?: { x: number; z: number };
  indoorNpcs: IndoorNpc[];
  propColliders: ColliderBox[];
  animators: Array<(dt: number, elapsed: number) => void>;
  dispose: () => void;
}

const CITY_BUILDING_NAMES = [
  'Kennewick Tower',
  'Columbia Plaza',
  'Clearwater Exchange',
  'Tri-Cities Bank',
  'Benton Business Hub',
  'Vista Arcade',
  'Pasco Financial Center',
  'Franklin Suites',
  'Mid-Columbia Law',
  'Desert Ridge Offices',
  'Riverview Apartments',
  'Richland Tech Plaza',
  'Atomic City Labs',
  'Parkway Lofts',
  'I-182 Logistics HQ',
  'Southridge Medical',
  'Eastgate Commerce',
  'Sunrise Corporate',
  'Pioneer Warehouse',
  'Basin Trade Center',
];

const OFFICE_ACCENTS = [0x0ea5e9, 0xf59e0b, 0x10b981, 0xa855f7, 0xf43f5e, 0x14b8a6];

function classifyBuilding(c: ColliderBox, idx: number): { theme: InteriorTheme; label: string; shopId?: ShopId; accentHex: number; rewardCash: number } {
  const lbl = (c.label || '').toLowerCase();
  if (lbl.includes('mall garage')) return { theme: 'garage', label: 'Columbia Center Garage', shopId: 'mall_garage', accentHex: 0x3b82f6, rewardCash: 400 };
  if (lbl.includes('mall') || lbl.includes('anchor')) return { theme: 'mall', label: lbl.includes('anchor') ? 'Mall West Anchor Wing' : 'Columbia Center Mall', accentHex: 0xf59e0b, rewardCash: 650 };
  if (lbl.includes('armory')) return { theme: 'armory', label: 'Basin Armory', shopId: 'armory', accentHex: 0xef4444, rewardCash: 350 };
  if (lbl.includes('diner')) return { theme: 'diner', label: 'Columbia River Diner', shopId: 'diner', accentHex: 0x22c55e, rewardCash: 250 };
  if (lbl.includes('threads') || lbl.includes('drip') || lbl.includes('clothing')) {
    return {
      theme: 'clothing',
      label: lbl.includes('richland') ? 'Richland Drip Co.' : 'Tri-City Threads',
      shopId: 'clothing',
      accentHex: lbl.includes('richland') ? 0xec4899 : 0xa855f7,
      rewardCash: 300,
    };
  }
  if (lbl.includes('depot')) return { theme: 'depot', label: 'US-395 Freight Depot', accentHex: 0xd97706, rewardCash: 550 };
  if (lbl.includes('lighthouse')) return { theme: 'lighthouse', label: 'Clover Island Lighthouse', accentHex: 0xfbbf24, rewardCash: 800 };
  if (lbl.includes('grain')) return { theme: 'grain_hall', label: 'Pasco Grain Terminal', accentHex: 0xeab308, rewardCash: 750 };
  if (lbl.includes('cooling')) return { theme: 'reactor', label: 'Hanford Reactor Hall', accentHex: 0x38bdf8, rewardCash: 1200 };
  if (lbl.includes('control tower')) return { theme: 'atc_tower', label: 'PSC Control Tower', accentHex: 0x38bdf8, rewardCash: 900 };
  if (lbl.includes('hangar')) return { theme: 'hangar', label: 'PSC Airport Hangar', accentHex: 0x0ea5e9, rewardCash: 600 };
  if (lbl.includes('pay & spray')) return { theme: 'pay_spray', label: 'Pay & Spray Bay', accentHex: 0x22c55e, rewardCash: 300 };
  if (lbl.includes('high school') || lbl.includes('elementary') || lbl.includes('middle') || lbl.includes('college') || lbl.includes('wsu')) return { theme: 'school', label: c.label || 'Tri-Cities School', accentHex: lbl.includes('sagewood') ? 0x14b8a6 : 0xf97316, rewardCash: 500 };
  if (lbl.includes('house') || lbl.includes('home') || lbl.includes('ranch') || lbl.includes('farmhouse') || lbl.includes('lodge')) return { theme: 'house', label: c.label || 'Tri-Cities House', accentHex: 0xf59e0b, rewardCash: 350 };
  if (lbl.includes('hospital') || lbl.includes('medical') || lbl.includes('kadlec')) return { theme: 'hospital', label: c.label || 'Kadlec Medical Center', accentHex: 0x0ea5e9, rewardCash: 700 };
  if (lbl.includes('dutch bros') || lbl.includes('coffee') || lbl.includes('gardens')) return { theme: 'coffee', label: c.label || 'Dutch Bros Coffee', accentHex: 0x38bdf8, rewardCash: 300 };
  if (lbl.includes("zip's")) return { theme: 'diner', label: "Zip's Drive-In", shopId: 'diner', accentHex: 0xdc2626, rewardCash: 275 };
  if (lbl.includes('winco') || lbl.includes('grocery') || lbl.includes('outfitters') || lbl.includes('costco') || lbl.includes('target') || lbl.includes('walmart') || lbl.includes('fred meyer') || lbl.includes('parkway') || lbl.includes('market')) return { theme: 'grocery', label: c.label || 'WinCo Foods', accentHex: 0x22c55e, rewardCash: 450 };
  if (lbl.includes('arena') || lbl.includes('toyota') || lbl.includes('stadium') || lbl.includes('sports complex') || lbl.includes('convention') || lbl.includes('carousel')) return { theme: 'arena', label: c.label || 'Toyota Center Arena', accentHex: 0x3b82f6, rewardCash: 850 };
  if (lbl.includes('b reactor')) return { theme: 'reactor', label: 'B Reactor Museum', accentHex: 0x38bdf8, rewardCash: 1000 };
  if (lbl.includes('casino')) return { theme: 'casino', label: 'Wild River Casino', accentHex: 0xeab308, rewardCash: 1100 };
  if (lbl.includes('winery')) return { theme: 'winery', label: 'Red Mountain Winery', accentHex: 0xbe123c, rewardCash: 650 };
  if (lbl.includes('fire station')) return { theme: 'fire_station', label: 'Kennewick Fire #1', accentHex: 0xef4444, rewardCash: 600 };
  if (lbl.includes('library') || lbl.includes('reach museum') || lbl.includes('sacagawea')) return { theme: 'library', label: c.label || 'Mid-Columbia Library', accentHex: 0xd97706, rewardCash: 450 };
  if (lbl.includes('bowling')) return { theme: 'bowling', label: 'Tri-Cities Bowling', accentHex: 0xec4899, rewardCash: 450 };
  if (lbl.includes('police')) return { theme: 'precinct', label: 'Pasco Police Precinct', accentHex: 0x3b82f6, rewardCash: 750 };

  const name = c.label || CITY_BUILDING_NAMES[idx % CITY_BUILDING_NAMES.length];
  return {
    theme: 'office',
    label: name,
    accentHex: OFFICE_ACCENTS[idx % OFFICE_ACCENTS.length],
    rewardCash: 450 + (idx % 4) * 150,
  };
}

/** Generate a walkable front doorway for EVERY static building collider on the map */
export function buildBuildingDoors(colliders: ColliderBox[]): BuildingDoor[] {
  const doors: BuildingDoor[] = [];
  let addedPaySpray = false;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if ((c.label || '').toLowerCase().includes('pay & spray')) {
      if (addedPaySpray) continue;
      addedPaySpray = true;
      doors.push({
        id: 'door_pay_spray',
        label: 'Pay & Spray Bay',
        theme: 'pay_spray',
        x: PAY_SPRAY_ZONE.x,
        z: PAY_SPRAY_ZONE.z + 10.5,
        outYaw: Math.PI,
        accentHex: 0x22c55e,
        rewardCash: 300,
      });
      continue;
    }

    const info = classifyBuilding(c, i);
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;

    // Pick doorway facing toward the closest main street or south front face
    let dx = cx;
    let dz = c.maxZ + 2.1;
    let outYaw = Math.PI; // facing +Z south when exiting

    if (info.theme === 'mall') {
      // Main Columbia Center Mall front faces north toward parking lot (z = 219)
      dz = c.minZ - 2.3;
      outYaw = 0;
    } else if (info.theme === 'garage') {
      // Faces north-west toward garage ring (-186, 215)
      dz = c.minZ - 2.2;
      outYaw = 0;
    } else if (info.theme === 'diner') {
      // Faces south toward River Diner pad (222, 56)
      dz = c.maxZ + 2.2;
      outYaw = Math.PI;
    } else if (info.theme === 'armory') {
      dz = c.maxZ + 2.2;
      outYaw = Math.PI;
    } else if (info.theme === 'clothing') {
      if (info.label.toLowerCase().includes('richland')) {
        dz = c.maxZ + 2.2;
        outYaw = Math.PI;
      } else {
        dz = c.minZ - 2.2;
        outYaw = 0;
      }
    } else if (info.theme === 'depot') {
      // Faces north toward fuel canopy
      dz = c.minZ - 2.2;
      outYaw = 0;
    } else if (info.theme === 'reactor') {
      // East side of cooling tower
      dx = c.maxX + 2.5;
      dz = cz;
      outYaw = -Math.PI / 2;
    } else if (info.theme === 'hangar' || info.theme === 'atc_tower') {
      // East side facing runway
      dx = c.maxX + 2.4;
      dz = cz;
      outYaw = -Math.PI / 2;
    } else if (info.theme === 'grain_hall') {
      // West side facing yard
      dx = c.minX - 2.4;
      dz = cz;
      outYaw = Math.PI / 2;
    }

    doors.push({
      id: `door_${i}_${info.theme}`,
      label: info.label,
      theme: info.theme,
      x: dx,
      z: dz,
      outYaw,
      shopId: info.shopId,
      accentHex: info.accentHex,
      rewardCash: info.rewardCash,
    });
  }

  return doors;
}

/** Build glowing doorway arches & welcome mats outside every building so players spot entrances instantly */
export function buildExteriorDoorMarkers(doors: BuildingDoor[]): THREE.Group {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.45, metalness: 0.6 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });

  for (const d of doors) {
    const y = getGroundHeight(d.x, d.z);
    const dg = new THREE.Group();
    dg.position.set(d.x, y, d.z);
    dg.rotation.y = d.outYaw;

    // Glowing welcome mat ring
    const matRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 20),
      new THREE.MeshBasicMaterial({ color: d.accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
    );
    matRing.rotation.x = -Math.PI / 2;
    matRing.position.y = 0.08;

    // Door frame pillars + header bar
    const postGeo = new THREE.BoxGeometry(0.28, 3.2, 0.35);
    const lPost = new THREE.Mesh(postGeo, frameMat);
    lPost.position.set(-1.35, 1.6, 0);
    const rPost = new THREE.Mesh(postGeo, frameMat);
    rPost.position.set(1.35, 1.6, 0);
    const header = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.42, 0.44), frameMat);
    header.position.set(0, 3.25, 0);
    const neonStrip = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.14, 0.48),
      new THREE.MeshBasicMaterial({ color: d.accentHex })
    );
    neonStrip.position.set(0, 3.25, 0);

    const doorPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.9), glassMat);
    doorPanel.position.set(0, 1.48, 0.12);
    dg.add(matRing, lPost, rPost, header, neonStrip, doorPanel);
    group.add(dg);
  }

  return group;
}

function makeCheckeredFloorTex(c1: string, c2: string, repeats = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = c2;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeats, repeats);
  return tex;
}

function addBoxProp(
  group: THREE.Group,
  colliders: ColliderBox[],
  localX: number,
  localZ: number,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  yBase = 0,
  solid = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(localX, yBase + h * 0.5, localZ);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  if (solid) {
    colliders.push({
      minX: INTERIOR_ORIGIN_X + localX - w * 0.5,
      maxX: INTERIOR_ORIGIN_X + localX + w * 0.5,
      minZ: INTERIOR_ORIGIN_Z + localZ - d * 0.5,
      maxZ: INTERIOR_ORIGIN_Z + localZ + d * 0.5,
      height: h + yBase,
    });
  }
  return m;
}

function addPottedPlant(group: THREE.Group, x: number, z: number, scale = 1) {
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45 * scale, 0.35 * scale, 0.7 * scale, 10),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 })
  );
  pot.position.set(x, 0.35 * scale, z);
  const bush = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.75 * scale, 0),
    new THREE.MeshStandardMaterial({ color: 0x2f7d4b, roughness: 0.85 })
  );
  bush.position.set(x, 1.35 * scale, z);
  group.add(pot, bush);
}

/** Build a complete, brightly lit, furnished 3D interior room at (INTERIOR_ORIGIN_X, 0, INTERIOR_ORIGIN_Z) */
export function buildInteriorScene(
  door: BuildingDoor,
  textures: ProceduralTexturePack
): BuiltInterior {
  const group = new THREE.Group();
  group.position.set(INTERIOR_ORIGIN_X, 0, INTERIOR_ORIGIN_Z);
  const propColliders: ColliderBox[] = [];
  const animators: Array<(dt: number, elapsed: number) => void> = [];
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

  const theme = door.theme;
  const halfW = theme === 'mall' ? 24 : theme === 'hangar' ? 22 : theme === 'reactor' ? 20 : theme === 'garage' ? 18 : 15;
  const halfD = theme === 'mall' ? 22 : theme === 'hangar' ? 22 : theme === 'armory' ? 17 : theme === 'office' ? 14 : 15;
  const wallH = theme === 'mall' ? 12 : theme === 'hangar' ? 13 : theme === 'reactor' ? 14 : theme === 'lighthouse' ? 11 : 7.5;

  // Color & floor palette per theme
  const floorTex =
    theme === 'diner'
      ? makeCheckeredFloorTex('#f3efe4', '#b91c1c', 10)
      : theme === 'garage' || theme === 'pay_spray'
      ? makeCheckeredFloorTex('#2d333b', '#1c2128', 8)
      : theme === 'mall'
      ? makeCheckeredFloorTex('#efeae0', '#ded5c5', 10)
      : theme === 'office'
      ? makeCheckeredFloorTex('#e5e7eb', '#d1d5db', 6)
      : null;
  if (floorTex) disposables.push(floorTex);

  const floorColor =
    theme === 'armory' ? 0x3b4048 :
    theme === 'depot' || theme === 'winery' || theme === 'bowling' ? 0x6b4f35 :
    theme === 'atc_tower' ? 0x26323e :
    theme === 'hangar' ? 0x454a52 :
    theme === 'lighthouse' ? 0x57534e :
    theme === 'grain_hall' ? 0x4c4a46 :
    theme === 'reactor' ? 0x1e252e :
    theme === 'casino' ? 0x4c1d45 :
    theme === 'hospital' ? 0xe5f0f5 :
    theme === 'school' ? 0xd9d2c5 :
    theme === 'house' ? 0x8b6747 :
    theme === 'arena' ? 0x2e5b88 :
    theme === 'fire_station' ? 0x374151 :
    theme === 'library' ? 0x5e493a :
    0xffffff;

  const wallColor =
    theme === 'diner' ? 0xf5e9d6 :
    theme === 'mall' ? 0xf2ece1 :
    theme === 'armory' ? 0x333942 :
    theme === 'garage' ? 0x30363f :
    theme === 'pay_spray' ? 0xdde5e9 :
    theme === 'depot' ? 0x9c8266 :
    theme === 'atc_tower' ? 0x1e2b36 :
    theme === 'hangar' ? 0x646b75 :
    theme === 'lighthouse' ? 0xd6d3cb :
    theme === 'grain_hall' ? 0x8b867d :
    theme === 'reactor' ? 0x1f2833 :
    theme === 'school' ? 0xefe9de :
    theme === 'house' ? 0xf5efe6 :
    theme === 'hospital' ? 0xf0f9ff :
    theme === 'coffee' ? 0x0c4a6e :
    theme === 'grocery' ? 0xf3f4f6 :
    theme === 'arena' ? 0x1e293b :
    theme === 'casino' ? 0x2e1065 :
    theme === 'winery' ? 0x5c3a2e :
    theme === 'fire_station' ? 0xd1d5db :
    theme === 'library' ? 0xd6c7b2 :
    theme === 'bowling' ? 0x1e1b4b :
    theme === 'precinct' ? 0x334155 :
    0x2a313b;

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex || undefined,
    color: floorColor,
    roughness: theme === 'mall' || theme === 'office' ? 0.35 : 0.78,
    metalness: theme === 'office' || theme === 'reactor' ? 0.15 : 0.04,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.75 });
  const ceilMat = new THREE.MeshStandardMaterial({
    color: theme === 'mall' ? 0x87b8de : theme === 'atc_tower' ? 0x16202a : 0x232932,
    roughness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: door.accentHex,
    emissive: door.accentHex,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: 0.48, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6edf2, roughness: 0.18, metalness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.7 });
  disposables.push(floorMat, wallMat, ceilMat, accentMat, darkMetal, chromeMat, woodMat);

  // Room Shell (floor, ceiling, 4 walls, baseboards)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, halfD * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, halfD * 2), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallH;
  group.add(ceiling);

  const addWall = (x: number, z: number, w: number, d: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
    wall.position.set(x, wallH * 0.5, z);
    wall.receiveShadow = true;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.35, d + 0.05), darkMetal);
    base.position.set(x, 0.18, z);
    group.add(wall, base);
  };
  addWall(0, -halfD, halfW * 2, 0.8);
  addWall(0, halfD, halfW * 2, 0.8);
  addWall(-halfW, 0, 0.8, halfD * 2);
  addWall(halfW, 0, 0.8, halfD * 2);

  // Bright Interior Studio Lights (never dark!)
  const roomLight = new THREE.PointLight(0xfff5e0, theme === 'mall' || theme === 'hangar' ? 180 : 120, 70, 1.3);
  roomLight.position.set(0, wallH - 1.2, 0);
  const accentLight = new THREE.PointLight(door.accentHex, 70, 48, 1.5);
  accentLight.position.set(0, wallH - 2, -halfD * 0.45);
  group.add(roomLight, accentLight);

  // Ceiling light strips
  for (const lx of [-halfW * 0.5, 0, halfW * 0.5]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.2, 0.65),
      new THREE.MeshBasicMaterial({ color: theme === 'reactor' ? 0x7dd3fc : 0xfff8e7 })
    );
    strip.position.set(lx, wallH - 0.18, -halfD * 0.2);
    group.add(strip);
  }

  // Title banner sign on back wall
  const signTex = createSignTexture(door.label.toUpperCase(), theme.toUpperCase().replace('_', ' '), '#111827', '#f8fafc');
  disposables.push(signTex);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(14, halfW * 1.1), 2.4, 0.25),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 })
  );
  banner.position.set(0, Math.min(wallH - 1.8, 5.2), -halfD + 0.55);
  group.add(banner);

  // Glowing EXIT doorway & welcome pad at south wall
  const exitX = 0;
  const exitZ = halfD - 2.2;
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, 0.35), darkMetal);
  exitDoor.position.set(0, 1.8, halfD - 0.45);
  const exitSignTex = createSignTexture('EXIT', 'PRESS E / WALK HERE', '#064e3b', '#6ee7b7');
  disposables.push(exitSignTex);
  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.9, 0.2),
    new THREE.MeshBasicMaterial({ map: exitSignTex })
  );
  exitSign.position.set(0, 4.1, halfD - 0.5);
  const exitPad = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 2.0, 24),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.set(exitX, 0.06, exitZ);
  group.add(exitDoor, exitSign, exitPad);

  // Optional shop counter & free loot placement
  let shopPos: BuiltInterior['shopPos'];
  let lootPos: { x: number; z: number } | undefined;

  if (theme === 'mall') {
    // Central Fountain Planter + Storefronts + Food Court Tables
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.85, 24), wallMat);
    basin.position.set(0, 0.42, 0);
    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(3.7, 3.7, 0.72, 24),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.12, metalness: 0.3 })
    );
    pool.position.set(0, 0.5, 0);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 3.2, 12), chromeMat);
    spire.position.set(0, 1.8, 0);
    group.add(basin, pool, spire);
    propColliders.push({ minX: INTERIOR_ORIGIN_X - 4.2, maxX: INTERIOR_ORIGIN_X + 4.2, minZ: INTERIOR_ORIGIN_Z - 4.2, maxZ: INTERIOR_ORIGIN_Z + 4.2, height: 3 });

    const stores = [
      ['BASIN KICKS', '#1e3a8a', -halfW + 1.2, -9],
      ['COLUMBIA TECH', '#0f766e', -halfW + 1.2, 5],
      ['TRI-CITY WEAR', '#9a3412', halfW - 1.2, -9],
      ['FOOD COURT', '#7f1d1d', halfW - 1.2, 5],
    ] as const;
    for (const [label, col, sx, sz] of stores) {
      const stTex = createSignTexture(label, 'OPEN NOW', col, '#ffffff');
      disposables.push(stTex);
      const bay = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 9.2), new THREE.MeshStandardMaterial({ color: 0x202733, roughness: 0.4 }));
      bay.position.set(sx, 2.6, sz);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 8.8), new THREE.MeshBasicMaterial({ map: stTex }));
      sign.position.set(sx + (sx < 0 ? 0.15 : -0.15), 5.6, sz);
      group.add(bay, sign);
    }

    for (const [tx, tz] of [[-11, 12], [11, 12], [-11, -14], [11, -14]]) {
      addBoxProp(group, propColliders, tx, tz, 2.8, 0.85, 2.8, woodMat);
      addPottedPlant(group, tx + (tx < 0 ? -3.5 : 3.5), tz, 1.25);
    }
    lootPos = { x: 0, z: -15 };
  } else if (theme === 'armory') {
    // Glass gun counter, pegboard gun walls, shooting range stalls & target silhouettes!
    addBoxProp(group, propColliders, -3.5, -5.5, 11, 1.15, 1.4, chromeMat);
    const glassTop = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.4, 1.2), new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.08, transparent: true, opacity: 0.45 }));
    glassTop.position.set(-3.5, 1.35, -5.5);
    group.add(glassTop);

    // Wall gun rack mounted with rifles
    for (let i = -3; i <= 3; i++) {
      const gun = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.14), darkMetal);
      gun.position.set(i * 2.1 - 1, 3.3, -halfD + 0.85);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 0.14), woodMat);
      grip.position.set(i * 2.1 - 1.35, 3.1, -halfD + 0.85);
      group.add(gun, grip);
    }

    // Shooting range bays on right wall
    for (let i = 0; i < 3; i++) {
      const z = -9 + i * 5.2;
      addBoxProp(group, propColliders, halfW - 3.6, z, 0.2, 2.4, 4.2, darkMetal);
      const target = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.9, 1.1), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 }));
      target.position.set(halfW - 1.2, 1.6, z);
      const bullseye = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      bullseye.rotation.y = -Math.PI / 2;
      bullseye.position.set(halfW - 1.29, 1.85, z);
      group.add(target, bullseye);
    }

    // Ammo crates stacked near corner
    addBoxProp(group, propColliders, -halfW + 2.5, -2, 2.2, 1.4, 1.6, new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.8 }));
    addBoxProp(group, propColliders, -halfW + 2.5, 0.5, 1.8, 1.1, 1.4, new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.8 }));

    shopPos = { x: -3.5, z: -3.5, shopId: 'armory' };
    lootPos = { x: -10, z: -11 };
  } else if (theme === 'garage') {
    // Showcase rotating Leonida GT-X Hypercar on hydraulic lift + tool chests & tire racks!
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.55, 28), darkMetal);
    platform.position.set(0, 0.28, -2);
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.0, 28), new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.58, -2);
    const showRig = createVehicleRig('hypercar', 0xf43f5e, textures);
    showRig.root.position.set(0, 0.56, -2);
    group.add(platform, ring, showRig.root);
    propColliders.push({ minX: INTERIOR_ORIGIN_X - 4.2, maxX: INTERIOR_ORIGIN_X + 4.2, minZ: INTERIOR_ORIGIN_Z - 6, maxZ: INTERIOR_ORIGIN_Z + 2, height: 2.5 });
    animators.push((dt) => { showRig.root.rotation.y += dt * 0.45; });

    // Red mechanic tool chests
    const redChest = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.4, metalness: 0.55 });
    addBoxProp(group, propColliders, -halfW + 2.2, -7, 1.8, 2.2, 4.2, redChest);
    addBoxProp(group, propColliders, halfW - 2.2, -7, 1.8, 2.2, 4.2, redChest);
    addBoxProp(group, propColliders, halfW - 2.2, 3, 1.8, 2.4, 3.6, darkMetal);

    shopPos = { x: -8.5, z: -2, shopId: 'mall_garage' };
    lootPos = { x: 10, z: -10 };
  } else if (theme === 'diner') {
    // Classic 50s red vinyl booths, bar counter, chrome stools, glowing jukebox!
    const vinylRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    addBoxProp(group, propColliders, 0, -6.5, 16, 1.15, 1.6, chromeMat);
    for (let i = -3; i <= 3; i++) {
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 12), vinylRed);
      stool.position.set(i * 2.1, 0.9, -4.6);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 8), chromeMat);
      leg.position.set(i * 2.1, 0.45, -4.6);
      group.add(stool, leg);
    }
    for (const bx of [-10, 10]) {
      for (const bz of [-1, 5.5]) {
        addBoxProp(group, propColliders, bx, bz, 3.2, 0.85, 1.8, new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.4 }));
        addBoxProp(group, propColliders, bx, bz - 1.5, 3.2, 1.1, 0.9, vinylRed);
        addBoxProp(group, propColliders, bx, bz + 1.5, 3.2, 1.1, 0.9, vinylRed);
      }
    }
    // Glowing jukebox
    const juke = addBoxProp(group, propColliders, -halfW + 1.5, -10.5, 1.4, 2.8, 1.4, accentMat);
    juke.castShadow = true;

    shopPos = { x: 0, z: -4, shopId: 'diner' };
    lootPos = { x: 10, z: -11 };
  } else if (theme === 'clothing') {
    // Sleek streetwear boutique with clothing racks, cap shelves, sneaker wall & mirror counter
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.45, metalness: 0.2 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
    addBoxProp(group, propColliders, 0, -5.8, 7.6, 1.15, 1.8, counterMat);
    const signTop = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.28, 0.25),
      new THREE.MeshBasicMaterial({ color: door.accentHex })
    );
    signTop.position.set(0, 5.4, -halfD + 0.5);
    group.add(signTop);

    // Colorful hanging shirt racks on left & right
    const shirtColors = [0xc8372d, 0x0d9488, 0x181c24, 0xd97706, 0x0284c7, 0x7e22ce, 0x3f6212];
    for (const side of [-1, 1]) {
      const rackBase = addBoxProp(group, propColliders, side * 9.5, -1.5, 1.4, 0.25, 8.2, chrome);
      rackBase.castShadow = false;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 8.0, 8), chrome);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(side * 9.5, 2.25, -1.5);
      group.add(bar);
      for (let i = 0; i < 6; i++) {
        const tee = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 1.05, 0.42),
          new THREE.MeshStandardMaterial({ color: shirtColors[(i + (side === 1 ? 3 : 0)) % shirtColors.length], roughness: 0.8 })
        );
        tee.position.set(side * 9.5, 1.65, -4.6 + i * 1.25);
        group.add(tee);
      }
    }

    // Back wall sneaker & cap display shelves
    const shoeWallColors = [0xf4f4f5, 0x14b8a6, 0x111827, 0xeab308, 0x0284c7, 0xdc2626];
    for (let row = 0; row < 2; row++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(11, 0.14, 1.0), chrome);
      shelf.position.set(0, 1.8 + row * 1.2, -halfD + 0.8);
      group.add(shelf);
      for (let col = 0; col < 6; col++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.42, 0.52),
          new THREE.MeshStandardMaterial({ color: shoeWallColors[(col + row * 2) % shoeWallColors.length], roughness: 0.5 })
        );
        box.position.set(-4.2 + col * 1.68, 2.08 + row * 1.2, -halfD + 0.85);
        group.add(box);
      }
    }

    // Center island display table for caps, pants & shorts stacks
    addBoxProp(group, propColliders, 0, 2.5, 4.6, 0.92, 2.6, new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }));
    for (let i = 0; i < 4; i++) {
      const capDot = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.3, 0.65),
        new THREE.MeshStandardMaterial({ color: [0x262b33, 0xc81e1e, 0x1d4ed8, 0x059669][i], roughness: 0.78 })
      );
      capDot.position.set(-1.35 + i * 0.9, 1.1, 2.5);
      group.add(capDot);
    }

    shopPos = { x: 0, z: -3.5, shopId: 'clothing' };
    lootPos = { x: 9.5, z: -10.5 };
  } else if (theme === 'reactor') {
    // Hanford Nuclear Reactor Turbine Hall with glowing blue Cherenkov pool!
    const poolWall = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 1.3, 28), darkMetal);
    poolWall.position.set(0, 0.65, -2);
    const coreWater = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 4.8, 1.1, 28),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    coreWater.position.set(0, 0.72, -2);
    const coreRod = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 9.5, 16),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 })
    );
    coreRod.position.set(0, 5.0, -2);
    group.add(poolWall, coreWater, coreRod);
    propColliders.push({ minX: INTERIOR_ORIGIN_X - 5.2, maxX: INTERIOR_ORIGIN_X + 5.2, minZ: INTERIOR_ORIGIN_Z - 7.2, maxZ: INTERIOR_ORIGIN_Z + 3.2, height: 6 });

    const beacon = new THREE.PointLight(0x38bdf8, 160, 45, 1.4);
    beacon.position.set(0, 4.5, -2);
    group.add(beacon);
    animators.push((_, t) => {
      beacon.intensity = 135 + Math.sin(t * 4) * 35;
      coreRod.scale.x = 1 + Math.sin(t * 5) * 0.05;
      coreRod.scale.z = 1 + Math.sin(t * 5) * 0.05;
    });

    // Control consoles
    addBoxProp(group, propColliders, -11, -7, 4, 1.4, 1.6, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 }));
    addBoxProp(group, propColliders, 11, -7, 4, 1.4, 1.6, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 }));
    lootPos = { x: 0, z: -11.5 };
  } else if (theme === 'lighthouse') {
    // Rotating giant brass Fresnel lens tower in center
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 3.2, 16), darkMetal);
    pedestal.position.set(0, 1.6, -2);
    const lensGroup = new THREE.Group();
    lensGroup.position.set(0, 4.5, -2);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 14), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    const beam1 = new THREE.Mesh(new THREE.ConeGeometry(3.2, 18, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    beam1.rotation.z = Math.PI / 2;
    beam1.position.x = 9.5;
    const beam2 = beam1.clone();
    beam2.rotation.z = -Math.PI / 2;
    beam2.position.x = -9.5;
    lensGroup.add(lens, beam1, beam2);
    group.add(pedestal, lensGroup);
    propColliders.push({ minX: INTERIOR_ORIGIN_X - 2.8, maxX: INTERIOR_ORIGIN_X + 2.8, minZ: INTERIOR_ORIGIN_Z - 4.8, maxZ: INTERIOR_ORIGIN_Z + 0.8, height: 6 });
    animators.push((dt) => { lensGroup.rotation.y += dt * 1.1; });
    lootPos = { x: 8, z: -8 };
  } else if (theme === 'atc_tower') {
    // Panoramic ATC radar consoles & green sweeping scopes
    const radarGroup = new THREE.Group();
    for (let i = -1; i <= 1; i++) {
      addBoxProp(group, propColliders, i * 6.5, -7.5, 4.5, 1.3, 1.8, darkMetal);
      const scope = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.25, 0.2),
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      scope.position.set(i * 6.5, 2.1, -8.1);
      radarGroup.add(scope);
    }
    const centerTable = addBoxProp(group, propColliders, 0, -1, 4.2, 1.1, 4.2, darkMetal);
    const mapDisk = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.12, 20), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
    mapDisk.position.set(0, 1.2, -1);
    group.add(radarGroup, centerTable, mapDisk);
    lootPos = { x: 9, z: -10 };
  } else if (theme === 'hangar') {
    // Display Columbia Prop Plane parked right inside the hangar!
    const plane = createVehicleRig('plane', 0xc23a2b, textures);
    plane.root.position.set(0, 0, -2.5);
    plane.root.rotation.y = Math.PI * 0.15;
    group.add(plane.root);
    propColliders.push({ minX: INTERIOR_ORIGIN_X - 5, maxX: INTERIOR_ORIGIN_X + 5, minZ: INTERIOR_ORIGIN_Z - 7, maxZ: INTERIOR_ORIGIN_Z + 2, height: 4 });
    animators.push((dt) => { if (plane.propeller) plane.propeller.rotation.z += dt * 2.5; });
    addBoxProp(group, propColliders, -halfW + 3, -10, 3, 2.4, 3, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 }));
    addBoxProp(group, propColliders, halfW - 3, -10, 3, 2.4, 3, new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }));
    lootPos = { x: -13, z: -14 };
  } else if (theme === 'depot' || theme === 'grain_hall' || theme === 'pay_spray') {
    // Industrial Dispatch / Silo Control / Wash Bay
    if (theme === 'pay_spray') {
      const rollerMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 });
      const r1 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5.2, 14), rollerMat);
      r1.position.set(-4.5, 2.6, -2);
      const r2 = r1.clone();
      r2.position.x = 4.5;
      group.add(r1, r2);
      animators.push((dt) => { r1.rotation.y += dt * 4; r2.rotation.y -= dt * 4; });
    } else if (theme === 'grain_hall') {
      for (const sx of [-6, 6]) {
        const hopper = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.1, 6.2, 16), chromeMat);
        hopper.position.set(sx, 5.2, -5.5);
        group.add(hopper);
      }
      addBoxProp(group, propColliders, 0, -8, 6.5, 1.4, 1.8, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }));
    } else {
      // Freight Depot dispatch desks + leather couch + stacked cargo crates
      addBoxProp(group, propColliders, -5, -7, 6.5, 1.1, 2.0, woodMat);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 0.16), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      screen.position.set(-5, 1.9, -7.4);
      group.add(screen);
      addBoxProp(group, propColliders, 7, -4, 4.2, 1.1, 1.8, new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 }));
      addBoxProp(group, propColliders, 8, -10, 3.0, 2.2, 3.0, woodMat);
    }
    lootPos = { x: -8, z: -11 };
  } else if (theme === 'school') {
    // Classroom desks, teacher chalkboard, & rows of metal lockers!
    const board = new THREE.Mesh(new THREE.BoxGeometry(11, 3.2, 0.25), new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.9 }));
    board.position.set(0, 3.2, -halfD + 0.65);
    group.add(board);
    addBoxProp(group, propColliders, 0, -9.5, 5.2, 1.0, 1.8, woodMat);
    for (let r = 0; r < 3; r++) {
      for (let c = -2; c <= 2; c++) {
        addBoxProp(group, propColliders, c * 3.6, -4 + r * 3.8, 1.8, 0.85, 1.2, woodMat);
      }
    }
    const lockerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.5 });
    addBoxProp(group, propColliders, -halfW + 1.2, -2, 1.2, 3.6, 14, lockerMat);
    addBoxProp(group, propColliders, halfW - 1.2, -2, 1.2, 3.6, 14, lockerMat);
    lootPos = { x: 9, z: -10.5 };
  } else if (theme === 'house') {
    // Cozy Tri-Cities home: living room sofa, rug, TV, kitchen island, bedroom bed!
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.95 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-4.5, 0.05, 1.5);
    group.add(rug);
    addBoxProp(group, propColliders, -5, 3.5, 5.6, 1.05, 1.8, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }));
    addBoxProp(group, propColliders, -5, -1.2, 3.2, 0.55, 1.6, woodMat);
    // Flat-screen TV on wall
    const tv = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.8, 0.2), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    tv.position.set(-5, 3.4, -halfD + 0.65);
    group.add(tv);
    // Kitchen island + fridge
    addBoxProp(group, propColliders, 7.5, 0.5, 5.4, 1.15, 2.2, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
    addBoxProp(group, propColliders, 10.5, -11, 2.4, 3.6, 2.2, chromeMat);
    // Bed in back corner
    addBoxProp(group, propColliders, -9, -10.5, 4.4, 0.85, 5.2, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.75 }));
    addBoxProp(group, propColliders, -9, -12.6, 4.0, 0.45, 1.0, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }));
    addPottedPlant(group, 11.5, 9.5, 1.0);
    lootPos = { x: 7.5, z: -3.5 };
  } else if (theme === 'hospital') {
    // Kadlec Medical triage desk, beds with curtains, red cross & waiting chairs
    addBoxProp(group, propColliders, 0, -5.5, 10, 1.25, 1.6, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 0.2), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    crossV.position.set(0, 4.2, -halfD + 0.7);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.2), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    crossH.position.set(0, 4.2, -halfD + 0.7);
    group.add(crossV, crossH);
    for (const bx of [-9, 9]) {
      addBoxProp(group, propColliders, bx, -10, 3.2, 1.0, 5.2, new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.6 }));
      addBoxProp(group, propColliders, bx, 2.5, 3.2, 0.9, 1.6, new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.6 }));
    }
    lootPos = { x: -10, z: -5 };
  } else if (theme === 'coffee') {
    // Dutch Bros espresso bar, glowing blue menu & pastry display
    addBoxProp(group, propColliders, 0, -5.5, 14, 1.3, 1.8, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 }));
    const espresso = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 1.2), chromeMat);
    espresso.position.set(-2.5, 1.85, -5.5);
    const pastry = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.2), new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.08, transparent: true, opacity: 0.55 }));
    pastry.position.set(2.5, 1.75, -5.5);
    group.add(espresso, pastry);
    for (const tx of [-7, 7]) addBoxProp(group, propColliders, tx, 2.5, 2.4, 0.95, 2.4, woodMat);
    lootPos = { x: 8, z: -9 };
  } else if (theme === 'grocery') {
    // Tall supermarket shelves stocked with colorful boxes + checkout lane
    const shelfColors = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6];
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      addBoxProp(group, propColliders, i * 4.5, -4, 1.6, 3.2, 12, new THREE.MeshStandardMaterial({ color: shelfColors[Math.abs(i) % shelfColors.length], roughness: 0.6 }));
    }
    addBoxProp(group, propColliders, 0, 5.5, 12, 1.0, 1.4, darkMetal);
    lootPos = { x: 0, z: -11 };
  } else if (theme === 'arena') {
    // Ice/Basketball center court + glowing overhead jumbotron + bleachers!
    const court = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }));
    court.rotation.x = -Math.PI / 2;
    court.position.set(0, 0.05, -2);
    const centerCircle = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.0, 24), new THREE.MeshBasicMaterial({ color: 0x1e3a8a, side: THREE.DoubleSide }));
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.set(0, 0.08, -2);
    const jumbotron = new THREE.Mesh(new THREE.BoxGeometry(8, 3.2, 8), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
    jumbotron.position.set(0, wallH - 3.0, -2);
    group.add(court, centerCircle, jumbotron);
    animators.push((dt) => { jumbotron.rotation.y += dt * 0.35; });
    addBoxProp(group, propColliders, -halfW + 2.2, -2, 3.2, 2.6, 18, new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 }));
    addBoxProp(group, propColliders, halfW - 2.2, -2, 3.2, 2.6, 18, new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 }));
    lootPos = { x: 0, z: -12 };
  } else if (theme === 'casino') {
    // Slot machine banks + green felt poker/blackjack table + gold accents!
    const felt = addBoxProp(group, propColliders, 0, -2.5, 8.2, 1.05, 4.4, new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8 }));
    felt.castShadow = true;
    for (let i = -2; i <= 2; i++) {
      const slot = addBoxProp(group, propColliders, -halfW + 2.4, i * 3.8 - 2, 1.8, 2.8, 1.6, new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0xd97706, emissiveIntensity: 0.4 }));
      const slotR = addBoxProp(group, propColliders, halfW - 2.4, i * 3.8 - 2, 1.8, 2.8, 1.6, new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xbe185d, emissiveIntensity: 0.4 }));
      void slot; void slotR;
    }
    lootPos = { x: 0, z: -9.5 };
  } else if (theme === 'winery') {
    // Oak wine barrels along back wall + dark wood tasting bar
    for (let i = -3; i <= 3; i++) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.4, 14), woodMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(i * 3.1, 1.2, -halfD + 2.1);
      group.add(barrel);
    }
    addBoxProp(group, propColliders, 0, -4.5, 14, 1.25, 1.8, new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.45 }));
    lootPos = { x: 9, z: -9 };
  } else if (theme === 'fire_station') {
    // Parked gleaming red Fire Engine mockup + brass fire pole!
    addBoxProp(group, propColliders, -2, -3.5, 4.4, 3.6, 11.5, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.4 }));
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 0.6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    lightBar.position.set(-2, 3.8, 1.2);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, wallH, 10), new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 }));
    pole.position.set(8, wallH * 0.5, -5);
    group.add(lightBar, pole);
    lootPos = { x: 9, z: -9 };
  } else if (theme === 'library') {
    // Wooden bookshelves + reading tables
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      addBoxProp(group, propColliders, i * 4.5, -5.5, 1.2, 4.4, 10, woodMat);
    }
    addBoxProp(group, propColliders, 0, 1.5, 5.2, 0.9, 2.4, new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.7 }));
    lootPos = { x: 0, z: -11 };
  } else if (theme === 'bowling') {
    // 4 glowing wood bowling lanes with white pins!
    for (let i = 0; i < 4; i++) {
      const lx = -9 + i * 6;
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 19), new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.18 }));
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(lx, 0.06, -3);
      group.add(lane);
      for (const px of [-0.6, 0, 0.6]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 1.1, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        pin.position.set(lx + px, 0.55, -11.5);
        group.add(pin);
      }
    }
    lootPos = { x: 0, z: -11 };
  } else if (theme === 'precinct') {
    // Police booking desk + holding cell bars!
    addBoxProp(group, propColliders, -3.5, -4, 9.5, 1.25, 1.6, darkMetal);
    for (let bx = 5; bx <= 12; bx += 1.4) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, wallH, 8), chromeMat);
      bar.position.set(bx, wallH * 0.5, -7);
      group.add(bar);
    }
    lootPos = { x: 8.5, z: -10.5 };
  } else {
    // Sleek Modern Executive Lobby / Office (all city block buildings!)
    const desk = addBoxProp(group, propColliders, 0, -7.5, 7.6, 1.25, 1.8, woodMat);
    const deskPc = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.14), new THREE.MeshBasicMaterial({ color: door.accentHex }));
    deskPc.position.set(0, 1.9, -7.6);
    desk.castShadow = true;
    group.add(deskPc);

    // Lounge sofas + glass coffee table
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
    addBoxProp(group, propColliders, -8.5, -1, 2.0, 1.0, 5.2, sofaMat);
    addBoxProp(group, propColliders, 8.5, -1, 2.0, 1.0, 5.2, sofaMat);
    addBoxProp(group, propColliders, -5.5, -1, 1.8, 0.6, 3.2, new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.08, transparent: true, opacity: 0.5 }));
    addBoxProp(group, propColliders, 5.5, -1, 1.8, 0.6, 3.2, new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.08, transparent: true, opacity: 0.5 }));

    // Elevator bank on side wall
    for (const ez of [-6, 0, 6]) {
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 2.8), chromeMat);
      doorFrame.position.set(-halfW + 0.55, 2.1, ez);
      group.add(doorFrame);
    }

    addPottedPlant(group, -10.5, -10.5, 1.3);
    addPottedPlant(group, 10.5, -10.5, 1.3);
    addPottedPlant(group, -10.5, 8.5, 1.1);
    addPottedPlant(group, 10.5, 8.5, 1.1);
    lootPos = { x: 8.5, z: -9.5 };
  }

  // Glowing Collectible Cash Case inside the room
  let lootMesh: THREE.Object3D | undefined;
  if (lootPos && door.rewardCash > 0) {
    const caseGrp = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.72, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.85 })
    );
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.12), darkMetal);
    handle.position.y = 0.44;
    caseGrp.add(box, handle);
    caseGrp.position.set(lootPos.x, 1.25, lootPos.z);
    group.add(caseGrp);
    lootMesh = caseGrp;
    animators.push((dt, t) => {
      caseGrp.rotation.y += dt * 2.0;
      caseGrp.position.y = 1.25 + Math.sin(t * 3.0) * 0.15;
    });
  }

  // Diverse shopkeepers, clerks, staff & browsing shoppers inside every shop and building!
  const skinPalette = [0xf5cfa0, 0xe8b892, 0xd8a175, 0xc08253, 0x9c6239, 0x7a4a2b, 0x5c3621, 0x3f2416];
  const hairPalette = [0x151110, 0x2c221c, 0x4e3524, 0x7a542f, 0xb88f4c, 0x6b2f1c, 0x6b7280];
  const shopperShirts = [0x3b82f6, 0x10b981, 0xf59e0b, 0xec4899, 0x8b5cf6, 0xf97316, 0x0d9488, 0xe5e7eb, 0xdc2626];
  const shopperPants = [0x1e293b, 0x334155, 0x3f4f3c, 0x292524, 0x6b5b4a];

  const seed = Math.abs(Math.floor(door.x * 7 + door.z * 13));
  const pick = <T,>(arr: T[], offset: number): T => arr[(seed + offset) % arr.length];

  const indoorNpcs: IndoorNpc[] = [];

  const CLERK_DIALOGUES: Partial<Record<InteriorTheme, { name: string; role: string; lines: string[] }>> = {
    clothing: {
      name: 'Jayden',
      role: 'Stylist',
      lines: [
        'Fresh drop just hit the racks! Hit B to try on shirts, caps, pants, shorts, or kicks.',
        'That backwards cap look is huge from Kennewick Ave all the way to Richland.',
        'Everything you buy saves right to your closet—Gabe and Lucas can both rock it!',
      ],
    },
    armory: {
      name: 'Sgt. Hank',
      role: 'Armorer',
      lines: [
        'Need iron before crossing the Cable Bridge? Press B at the counter for ammo and armor.',
        'Keep your head down on Highway 395—WSP patrol officers jump straight into any chase.',
        'RPG rockets restock in the Full Ammo Crate. Don’t blow up my glass case!',
      ],
    },
    diner: {
      name: 'Rosa',
      role: 'Server',
      lines: [
        'Best smash burger on Clover Island! Hit B to heal back up to 100%.',
        'Locals always grab coffee here before driving over to the Lighthouse.',
        'Long shift today—tip jar is right by the jukebox if you’re flush!',
      ],
    },
    garage: {
      name: 'Devon',
      role: 'Lead Mechanic',
      lines: [
        'Want twin-turbo speed or a glossy Columbia Blue repaint? Press B at the bay.',
        'That reinforced bumper cuts crash damage in half when you smash roadblocks.',
        'Bring any semi or hypercar in—we tune every ride in the Tri-Cities.',
      ],
    },
    coffee: {
      name: 'Tessa',
      role: 'Barista',
      lines: [
        'Blue Raspberry Rebel or double-shot espresso? Press B to pull a shot!',
        'Hit the sweet spot on the timing bar for extra tips.',
        'Half of Richland stops through this drive-thru before 8 AM.',
      ],
    },
    grocery: {
      name: 'Carlos',
      role: 'Store Clerk',
      lines: [
        'Snacks, energy drinks, and first aid—hit B for supplies.',
        'Weekend crowd always clears out the chip aisle right before game night.',
        'If you see a yellow stash box in the back, hey, I saw nothing.',
      ],
    },
    hospital: {
      name: 'Nurse Priya',
      role: 'Kadlec ER',
      lines: [
        'Patch up or donate plasma for quick cash—just press B at the front desk.',
        'Careful flying near the roof helipad, Life Flight lands there all day.',
        'Try not to jump off the Blue Bridge again this week, okay?',
      ],
    },
    precinct: {
      name: 'Desk Sgt. Cole',
      role: 'Pasco PD',
      lines: [
        'Keep it clean in here. If you’ve got warrants, press B at the booking desk.',
        'Sixteen officers are walking beats from Sagewood to Pasco right now.',
        'Don’t start anything outside—they join chases fast.',
      ],
    },
    fire_station: {
      name: 'Capt. Morales',
      role: 'Kennewick Fire #1',
      lines: [
        'Think you can handle the hose? Hit B to run our target knockdown drill!',
        'We keep spare medkits in the bay for anyone who helps out.',
        'Fastest crew in Benton County—ready to roll in under 60 seconds.',
      ],
    },
    casino: {
      name: 'Nadia',
      role: 'Pit Boss',
      lines: [
        'Welcome to Wild River! Press B to hit the slots or play Blackjack.',
        'High rollers cash out big—just know when to walk away from the table.',
        'Free neon views all night on the floor.',
      ],
    },
    winery: {
      name: 'Elena',
      role: 'Sommelier',
      lines: [
        'Red Mountain harvest is peaking! Hit B to trade the live vintage market.',
        'Buy low, sell high when the ticker spikes for solid profit.',
        'Best sunset views in the whole valley right outside our pergola.',
      ],
    },
    library: {
      name: 'Mr. Bennett',
      role: 'Librarian',
      lines: [
        'Need a tip on where the golden cash stashes are hidden? Press B at the desk.',
        'Quiet in the stacks, please—yes, even if WSP is outside!',
        'We’ve got maps of every road from Hanford to Badger Mountain.',
      ],
    },
    bowling: {
      name: 'Tony',
      role: 'Lane Manager',
      lines: [
        'Lanes are waxed and ready! Hit B to aim, spin, and bowl a real frame.',
        'Nail a strike and I’ll slide you bonus cash straight from the register.',
        'Watch the lane oil—slight hook into the pocket drops all ten pins.',
      ],
    },
    school: {
      name: 'Coach Rivera',
      role: 'Faculty',
      lines: [
        'Pop quiz time! Press B to answer Tri-Cities trivia for scholarship cash.',
        'School spirit runs deep from Sagewood all the way to Chiawana and Southridge.',
        'Grab your hall pass and check the lockers before the bell rings!',
      ],
    },
    mall: {
      name: 'Kira',
      role: 'Arcade Attendant',
      lines: [
        'Step up to the claw crane! Hit B to win prizes or grab food court grub.',
        'Columbia Center Mall is always buzzing—especially right outside our garage.',
        'Check out the anchor wing if you’re hunting for hidden cash cases.',
      ],
    },
    office: {
      name: 'Jordan',
      role: 'Desk Broker',
      lines: [
        'Markets are moving fast today—hit B to trade the live Tri-Cities ticker.',
        'Buy houses around town to earn passive rent every couple minutes!',
        'Need a clean getaway car? I heard there’s a hypercar parked off Clearwater.',
      ],
    },
  };

  const SHOPPER_NAMES = ['Aaliyah', 'Mateo', 'Chloe', 'Darius', 'Hannah', 'Kenji', 'Sofia', 'Noah', 'Maya', 'Omar', 'Zoe', 'Gavin', 'Leila', 'Andre'];
  const SHOPPER_LINES = [
    'Have you seen the new Tri-City Threads shop? Those gold kicks go crazy!',
    'Traffic on the Blue Bridge was bumper-to-bumper all morning.',
    'Careful driving too fast—walking cops will draw on you the second you get a star!',
    'My cousin just bought a house over in Sagewood. Super nice porch!',
    'Heading to Wild River Casino later to try my luck at Blackjack.',
    'Nothing beats a sunset cruise down Columbia Park with the radio turned up.',
    'Did you check out the bowling alley? You can actually throw real strikes now!',
    'I love how quiet it gets out by Sacagawea State Park.',
  ];

  const addIndoorPerson = (
    px: number,
    pz: number,
    yaw: number,
    shirtHex: number,
    pantsHex: number,
    style: 'civilian' | 'officer',
    idx: number,
    isClerk: boolean,
    name: string,
    role: string,
    lines: string[]
  ) => {
    const rig = createPersonRig(
      textures,
      shirtHex,
      pantsHex,
      false,
      style,
      pick(skinPalette, idx * 3 + 1),
      pick(hairPalette, idx * 5 + 2)
    );
    rig.root.position.set(px, 0, pz);
    rig.root.rotation.y = yaw;
    group.add(rig.root);

    const npcRec: IndoorNpc = {
      x: INTERIOR_ORIGIN_X + px,
      z: INTERIOR_ORIGIN_Z + pz,
      name,
      role,
      lines,
      lineIndex: 0,
      rig,
      facingTimer: 0,
    };
    indoorNpcs.push(npcRec);

    animators.push((dt, t) => {
      const sway = Math.sin(t * (isClerk ? 1.8 : 2.3) + idx * 1.9);
      if (npcRec.facingTimer && npcRec.facingTimer > 0 && npcRec.facingOverrideYaw !== undefined) {
        npcRec.facingTimer -= dt;
        rig.root.rotation.y = npcRec.facingOverrideYaw;
      } else {
        rig.root.rotation.y = yaw + sway * (isClerk ? 0.16 : 0.34);
      }
      rig.leftArm.rotation.x = isClerk ? -0.25 + sway * 0.12 : sway * 0.15;
      rig.rightArm.rotation.x = isClerk ? -0.35 - sway * 0.15 : -sway * 0.15;
      rig.root.position.y = Math.abs(Math.sin(t * 2.1 + idx)) * 0.025;
    });
  };

  // Dedicated clerk/staff standing behind the counter facing the player
  const clerkConfigs: Partial<Record<InteriorTheme, { x: number; z: number; shirt: number; pants: number; style: 'civilian' | 'officer' }>> = {
    clothing: { x: 0, z: -7.5, shirt: 0xa855f7, pants: 0x111827, style: 'civilian' },
    armory: { x: -3.5, z: -7.8, shirt: 0x7f1d1d, pants: 0x1e293b, style: 'civilian' },
    diner: { x: 0, z: -7.8, shirt: 0xf8fafc, pants: 0x1e293b, style: 'civilian' },
    garage: { x: -8.5, z: -5.5, shirt: 0x1d4ed8, pants: 0x1e293b, style: 'civilian' },
    coffee: { x: 0, z: -6.8, shirt: 0x0284c7, pants: 0x181c24, style: 'civilian' },
    grocery: { x: 0, z: -8.0, shirt: 0x16a34a, pants: 0x1e293b, style: 'civilian' },
    hospital: { x: 0, z: -7.5, shirt: 0x38bdf8, pants: 0xe2e8f0, style: 'civilian' },
    precinct: { x: -3.5, z: -6.2, shirt: 0x1e293b, pants: 0x0f172a, style: 'officer' },
    fire_station: { x: -4.0, z: -7.5, shirt: 0xdc2626, pants: 0x181c24, style: 'civilian' },
    casino: { x: 0, z: -8.2, shirt: 0x581c87, pants: 0x111827, style: 'civilian' },
    winery: { x: 0, z: -7.5, shirt: 0x7f1d1d, pants: 0x292524, style: 'civilian' },
    library: { x: 0, z: -7.6, shirt: 0x92400e, pants: 0x334155, style: 'civilian' },
    bowling: { x: -6.5, z: -4.2, shirt: 0xec4899, pants: 0x1e293b, style: 'civilian' },
    school: { x: 0, z: -7.8, shirt: 0x1e3a8a, pants: 0x3f4f3c, style: 'civilian' },
    mall: { x: 0, z: -8.5, shirt: 0xf59e0b, pants: 0x1e293b, style: 'civilian' },
    office: { x: 0, z: -9.8, shirt: 0x334155, pants: 0x111827, style: 'civilian' },
  };
  const clerk = clerkConfigs[theme];
  if (clerk) {
    const cMeta = CLERK_DIALOGUES[theme] ?? {
      name: 'Taylor',
      role: 'Staff',
      lines: ['Welcome in! Press B anytime to check out what we offer here.'],
    };
    addIndoorPerson(clerk.x, clerk.z, Math.PI, clerk.shirt, clerk.pants, clerk.style, 0, true, cMeta.name, cMeta.role, cMeta.lines);
  }

  // Diverse browsing shoppers / patrons inside shops & public venues
  const shopperSpots: Array<[number, number, number]> =
    theme === 'clothing'
      ? [
          [-6.8, -1.2, -Math.PI / 2],
          [6.8, 0.8, Math.PI / 2],
          [-2.8, 2.5, Math.PI * 0.8],
          [3.6, 5.2, Math.PI * 0.15],
        ]
      : theme === 'mall'
      ? [
          [-9.5, -2.5, 0.4],
          [9.5, 1.5, -0.8],
          [-5.5, 6.2, 1.1],
          [5.5, -5.0, Math.PI],
        ]
      : theme === 'diner' || theme === 'coffee'
      ? [
          [-4.2, -1.6, Math.PI],
          [4.2, -1.6, Math.PI],
          [6.2, 3.8, -Math.PI / 2],
        ]
      : theme === 'house'
      ? [
          [-3.2, -2.5, 0.5],
        ]
      : theme === 'precinct'
      ? [
          [7.5, -1.5, -0.6],
          [-8.0, 2.2, 0.7],
        ]
      : [
          [-5.8, 1.5, 0.7],
          [6.2, -0.8, -0.9],
          [-3.5, 4.8, 0.2],
        ];

  shopperSpots.forEach(([sx, sz, syaw], i) => {
    const isOfficerInside = theme === 'precinct' && i === 0;
    const sName = isOfficerInside ? 'Ofc. Grant' : pick(SHOPPER_NAMES, i * 3 + 1);
    const sRole = isOfficerInside ? 'WSP Patrol' : theme === 'house' ? 'Neighbor' : theme === 'school' ? 'Student' : 'Shopper';
    const sLines = isOfficerInside
      ? ['Stay out of trouble in Pasco and we won’t have a problem.', 'Radio just went quiet—enjoy the calm while it lasts.']
      : [pick(SHOPPER_LINES, i * 2), pick(SHOPPER_LINES, i * 2 + 3), pick(SHOPPER_LINES, i * 2 + 5)];
    addIndoorPerson(
      sx,
      sz,
      syaw,
      isOfficerInside ? 0x1e293b : pick(shopperShirts, i * 2 + 1),
      isOfficerInside ? 0x0f172a : pick(shopperPants, i * 3),
      isOfficerInside ? 'officer' : 'civilian',
      i + 2,
      false,
      sName,
      sRole,
      sLines
    );
  });

  return {
    group,
    halfW: halfW - 1.0,
    halfD: halfD - 1.0,
    spawnX: INTERIOR_ORIGIN_X,
    spawnZ: INTERIOR_ORIGIN_Z + halfD - 4.4,
    exitX: INTERIOR_ORIGIN_X + exitX,
    exitZ: INTERIOR_ORIGIN_Z + exitZ,
    shopPos: shopPos ? { x: INTERIOR_ORIGIN_X + shopPos.x, z: INTERIOR_ORIGIN_Z + shopPos.z, shopId: shopPos.shopId } : undefined,
    lootMesh,
    lootPos: lootPos ? { x: INTERIOR_ORIGIN_X + lootPos.x, z: INTERIOR_ORIGIN_Z + lootPos.z } : undefined,
    indoorNpcs,
    propColliders,
    animators,
    dispose: () => {
      for (const d of disposables) d.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
        }
      });
    },
  };
}
