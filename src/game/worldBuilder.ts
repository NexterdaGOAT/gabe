import * as THREE from 'three';
import {
  AIRPORT_CENTER_X,
  AIRPORT_CENTER_Z,
  BREAKABLE_BARRIER_COORDS,
  CABLE_BRIDGE_WIDTH,
  CABLE_BRIDGE_X,
  CLOVER_CAUSEWAY_X,
  HWY_395_WIDTH,
  HWY_395_X,
  I182_Z,
  KENNEWICK_AVE_WIDTH,
  KENNEWICK_AVE_Z,
  MALL_ROAD_X,
  PASCO_AVE_WIDTH,
  PASCO_AVE_Z,
  PAY_SPRAY_ZONE,
  RICHLAND_ROAD_X,
  RUNWAY_HALF_LENGTH,
  RUNWAY_HALF_WIDTH,
  SHOP_ZONES,
  SOUTH_LOOP_Z,
  STATIC_COLLIDERS,
  STUNT_RAMPS,
  WATER_LEVEL,
  WORLD_HALF,
  getGroundHeight,
  isInWater,
  isOnRoad,
  resetStaticColliders,
  riverCenterZ,
} from './worldConfig';
import { createSignTexture, type ProceduralTexturePack } from './textures';

export interface BreakableBarrier {
  mesh: THREE.Group;
  x: number;
  z: number;
  alive: boolean;
}

export interface WorldRefs {
  waterMesh: THREE.Mesh;
  waterTexture: THREE.Texture;
  nightLights: THREE.Mesh[];
  lighthouseBeacon: THREE.Group;
  missionRing: THREE.Mesh;
  missionBeam: THREE.Mesh;
  paySprayRing: THREE.Mesh;
  breakableBarriers: BreakableBarrier[];
}

function addCable(
  parent: THREE.Group,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  mat: THREE.Material
) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geom = new THREE.CylinderGeometry(radius, radius, len, 6);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
}

function buildHighwayGantry(
  x: number,
  z: number,
  width: number,
  topText: string,
  bottomText: string,
  steelMat: THREE.Material,
  facingSouth: boolean,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  const postH = 12.5;
  const postGeom = new THREE.CylinderGeometry(0.32, 0.42, postH, 8);
  const leftPost = new THREE.Mesh(postGeom, steelMat);
  leftPost.position.set(-width * 0.52, postH * 0.5, 0);
  const rightPost = new THREE.Mesh(postGeom, steelMat);
  rightPost.position.set(width * 0.52, postH * 0.5, 0);

  const truss = new THREE.Mesh(new THREE.BoxGeometry(width * 1.08, 0.7, 0.7), steelMat);
  truss.position.set(0, postH - 0.6, 0);

  const signTex = createSignTexture(topText, bottomText);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.45,
    metalness: 0.1,
  });
  const signBox = new THREE.Mesh(
    new THREE.BoxGeometry(15.5, 4.6, 0.35),
    [steelMat, steelMat, steelMat, steelMat, signMat, signMat]
  );
  signBox.position.set(facingSouth ? -4 : 4, postH - 1.2, 0.55);
  if (!facingSouth) signBox.rotation.y = Math.PI;

  g.add(leftPost, rightPost, truss, signBox);
  g.rotation.y = rotY;
  g.position.set(x, getGroundHeight(x, z), z);
  return g;
}

function buildBridgeDeck(
  centerX: number,
  width: number,
  deckMat: THREE.Material,
  railMat: THREE.Material,
  concreteMat: THREE.Material,
  lampGlowMat: THREE.Material,
  nightLights: THREE.Mesh[]
): THREE.Group {
  const group = new THREE.Group();
  const rc = riverCenterZ(centerX);
  const zStart = rc - 142;
  const zEnd = rc + 142;
  const segs = 56;
  const dz = (zEnd - zStart) / segs;

  for (const pz of [rc - 52, rc, rc + 52]) {
    const py = getGroundHeight(centerX, pz);
    const pierH = py - WATER_LEVEL + 6;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, pierH, 5.2), concreteMat);
    pier.position.set(centerX, py - pierH * 0.5 - 0.4, pz);
    pier.receiveShadow = true;
    pier.castShadow = true;
    group.add(pier);
  }

  const slabThickness = 1.1;
  const topVerts: number[] = [];
  const topUvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const z = zStart + i * dz;
    const y = getGroundHeight(centerX, z) + 0.06;
    topVerts.push(centerX - width * 0.5, y, z);
    topVerts.push(centerX + width * 0.5, y, z);
    topUvs.push(0, i / 4);
    topUvs.push(1, i / 4);

    if (i < segs) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }

    if (i < segs) {
      const zNext = z + dz;
      const yNext = getGroundHeight(centerX, zNext);
      const midZ = (z + zNext) * 0.5;
      const midY = (y + yNext) * 0.5;
      const pitch = Math.atan2(yNext - y, dz);
      const segLen = Math.hypot(dz, yNext - y) + 0.08;

      const underSlab = new THREE.Mesh(new THREE.BoxGeometry(width + 1.0, slabThickness, segLen), concreteMat);
      underSlab.position.set(centerX, midY - slabThickness * 0.5 - 0.06, midZ);
      underSlab.rotation.x = -pitch;
      underSlab.receiveShadow = true;
      group.add(underSlab);

      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, segLen), railMat);
        rail.position.set(centerX + side * (width * 0.5 + 0.2), midY + 0.65, midZ);
        rail.rotation.x = -pitch;
        rail.castShadow = true;
        rail.receiveShadow = true;
        group.add(rail);
      }

      if (i % 6 === 2) {
        for (const side of [-1, 1]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 6.2, 6), concreteMat);
          pole.position.set(centerX + side * (width * 0.5 + 0.35), midY + 3.6, midZ);
          group.add(pole);

          const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.45), lampGlowMat);
          lamp.position.set(centerX + side * (width * 0.5 - 0.15), midY + 6.65, midZ);
          group.add(lamp);
          nightLights.push(lamp);
        }
      }
    }
  }

  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(topVerts, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUvs, 2));
  deckGeo.setIndex(indices);
  deckGeo.computeVertexNormals();
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  return group;
}

function buildCableBridge(textures: ProceduralTexturePack, nightLights: THREE.Mesh[]): THREE.Group {
  const group = new THREE.Group();
  const rc = riverCenterZ(CABLE_BRIDGE_X);

  const whiteConcrete = new THREE.MeshStandardMaterial({ color: 0xeaeef2, roughness: 0.72, metalness: 0.05 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.75 });
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.bridgeDeck,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lampGlow = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd275,
    emissiveIntensity: 0.7,
  });

  group.add(buildBridgeDeck(CABLE_BRIDGE_X, CABLE_BRIDGE_WIDTH, deckMat, whiteConcrete, whiteConcrete, lampGlow, nightLights));

  const towerZs = [rc - 36, rc + 36];
  const deckY = getGroundHeight(CABLE_BRIDGE_X, rc);
  const towerHeight = 62;

  for (const tz of towerZs) {
    const tower = new THREE.Group();
    const legSpan = CABLE_BRIDGE_WIDTH * 0.56;

    for (const side of [-1, 1]) {
      const bottom = new THREE.Vector3(side * legSpan, WATER_LEVEL - 4, 0);
      const top = new THREE.Vector3(side * 3.8, deckY + towerHeight, 0);
      addCable(tower, bottom, top, 1.85, whiteConcrete);
      const butt = new THREE.Mesh(new THREE.BoxGeometry(3.4, deckY + 12, 4.8), whiteConcrete);
      butt.position.set(side * (legSpan + 0.6), (deckY - 6) * 0.5, 0);
      butt.castShadow = true;
      tower.add(butt);
    }

    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(legSpan * 2.1, 3.0, 3.6), whiteConcrete);
    beam1.position.set(0, deckY - 1.2, 0);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(legSpan * 1.48, 2.8, 3.1), whiteConcrete);
    beam2.position.set(0, deckY + 27, 0);
    const beam3 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.2, 3.2), whiteConcrete);
    beam3.position.set(0, deckY + towerHeight - 3, 0);
    tower.add(beam1, beam2, beam3);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 1.6, 2.4),
      new THREE.MeshStandardMaterial({ color: 0xfff8e1, emissive: 0xffb347, emissiveIntensity: 0.9 })
    );
    cap.position.set(0, deckY + towerHeight + 1.1, 0);
    tower.add(cap);
    nightLights.push(cap);

    tower.position.set(CABLE_BRIDGE_X, 0, tz);
    group.add(tower);

    const cablePairs = 9;
    for (const side of [-1, 1]) {
      for (let i = 1; i <= cablePairs; i++) {
        const anchorY = deckY + towerHeight - 4 - i * 3.1;
        const tFrac = i / cablePairs;
        const anchorX = CABLE_BRIDGE_X + side * THREE.MathUtils.lerp(3.8, legSpan * 0.72, 1 - anchorY / (deckY + towerHeight));
        const pTop = new THREE.Vector3(anchorX, anchorY, tz);

        for (const zDir of [-1, 1]) {
          const deckTargetZ = tz + zDir * (14 + tFrac * 58);
          const deckTargetY = getGroundHeight(CABLE_BRIDGE_X, deckTargetZ) + 0.8;
          const pBot = new THREE.Vector3(CABLE_BRIDGE_X + side * (CABLE_BRIDGE_WIDTH * 0.5 + 0.25), deckTargetY, deckTargetZ);
          addCable(group, pTop, pBot, 0.16, cableMat);
        }
      }
    }
  }

  return group;
}

function buildBlueBridge(textures: ProceduralTexturePack, nightLights: THREE.Mesh[]): THREE.Group {
  const group = new THREE.Group();
  const rc = riverCenterZ(HWY_395_X);
  const blueSteel = new THREE.MeshStandardMaterial({ color: 0x1e6f8c, roughness: 0.38, metalness: 0.65 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0xaab1b6, roughness: 0.85 });
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.bridgeDeck,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lampGlow = new THREE.MeshStandardMaterial({ color: 0xffeeb0, emissive: 0xffcc66, emissiveIntensity: 0.65 });

  group.add(buildBridgeDeck(HWY_395_X, HWY_395_WIDTH, deckMat, blueSteel, concrete, lampGlow, nightLights));

  const archSpanHalf = 68;
  const deckY = getGroundHeight(HWY_395_X, rc);
  const archPeak = 31;

  for (const side of [-1, 1]) {
    const ax = HWY_395_X + side * (HWY_395_WIDTH * 0.5 + 0.9);
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const z = rc - archSpanHalf + t * archSpanHalf * 2;
      const y = deckY - 3 + Math.sin(t * Math.PI) * (archPeak + 3);
      curvePts.push(new THREE.Vector3(ax, y, z));
      if (i > 1 && i < 17 && i % 2 === 0) {
        const dy = getGroundHeight(HWY_395_X, z);
        if (y > dy + 1) addCable(group, new THREE.Vector3(ax, dy, z), new THREE.Vector3(ax, y, z), 0.24, blueSteel);
      }
    }
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.95, 8, false), blueSteel);
    tube.castShadow = true;
    group.add(tube);
  }

  for (let i = 4; i <= 14; i += 2) {
    const t = i / 18;
    const z = rc - archSpanHalf + t * archSpanHalf * 2;
    const y = deckY - 3 + Math.sin(t * Math.PI) * (archPeak + 3);
    if (y > deckY + 12) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(HWY_395_WIDTH + 2.2, 0.85, 0.9), blueSteel);
      cross.position.set(HWY_395_X, y, z);
      group.add(cross);
    }
  }

  return group;
}

function buildAirport(nightLights: THREE.Mesh[]): THREE.Group {
  const g = new THREE.Group();

  // Long asphalt runway
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY_HALF_WIDTH * 2, RUNWAY_HALF_LENGTH * 2),
    new THREE.MeshStandardMaterial({
      color: 0x2b2f36,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(AIRPORT_CENTER_X, 0.08, AIRPORT_CENTER_Z);
  runway.receiveShadow = true;
  g.add(runway);

  // Dashed white runway centerline
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (let z = AIRPORT_CENTER_Z - RUNWAY_HALF_LENGTH + 20; z < AIRPORT_CENTER_Z + RUNWAY_HALF_LENGTH - 15; z += 28) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 14), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(AIRPORT_CENTER_X, 0.12, z);
    g.add(dash);
  }

  // Runway edge amber lights
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.8 });
  for (let z = AIRPORT_CENTER_Z - RUNWAY_HALF_LENGTH + 10; z <= AIRPORT_CENTER_Z + RUNWAY_HALF_LENGTH - 10; z += 44) {
    for (const side of [-1, 1]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 6), edgeMat);
      bulb.position.set(AIRPORT_CENTER_X + side * (RUNWAY_HALF_WIDTH + 1.5), 0.45, z);
      g.add(bulb);
      nightLights.push(bulb);
    }
  }

  // Tarmac apron & Helipad
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 190),
    new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(AIRPORT_CENTER_X - 75, 0.06, AIRPORT_CENTER_Z + 10);
  g.add(apron);

  const heliPad = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
  );
  heliPad.rotation.x = -Math.PI / 2;
  heliPad.position.set(AIRPORT_CENTER_X - 65, 0.14, AIRPORT_CENTER_Z - 50);
  g.add(heliPad);

  // PSC Control Tower
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(10, 28, 10), towerMat);
  shaft.position.set(-358, 14, -506);
  shaft.castShadow = true;
  const cab = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 6.5, 7, 8),
    new THREE.MeshPhysicalMaterial({ color: 0x3b82a6, roughness: 0.1, metalness: 0.4, clearcoat: 1.0 })
  );
  cab.position.set(-358, 31, -506);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 1.5, 8), towerMat);
  roof.position.set(-358, 35, -506);
  g.add(shaft, cab, roof);

  // Aircraft Hangar
  const hangar = new THREE.Mesh(
    new THREE.BoxGeometry(46, 13, 44),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.35 })
  );
  hangar.position.set(-356, 6.5, -418);
  hangar.castShadow = true;
  const hSign = new THREE.Mesh(
    new THREE.BoxGeometry(24, 5, 0.6),
    new THREE.MeshStandardMaterial({ map: createSignTexture('TRI-CITIES AIRPORT', 'PSC · PASCO, WA', '#1e3a5f', '#f8fafc') })
  );
  hSign.rotation.y = Math.PI / 2;
  hSign.position.set(-332.5, 11.5, -418);
  g.add(hangar, hSign);

  return g;
}

function buildShops(): THREE.Group {
  const g = new THREE.Group();

  // 1. Basin Armory (flush on Kennewick Ave north curb!)
  const armory = new THREE.Mesh(
    new THREE.BoxGeometry(28, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.72 })
  );
  armory.position.set(30, 4, 163);
  armory.castShadow = true;
  const aSign = new THREE.Mesh(
    new THREE.BoxGeometry(18, 4, 0.6),
    new THREE.MeshStandardMaterial({ map: createSignTexture('BASIN ARMORY', 'GUNS · AMMO · ARMOR', '#7f1d1d', '#fca5a5') })
  );
  aSign.position.set(30, 9.2, 172.3);
  g.add(armory, aSign);

  // 2. Columbia Center Garage (Upgrades & Paint, flush along road!)
  const garage = new THREE.Mesh(
    new THREE.BoxGeometry(18, 9, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5, metalness: 0.25 })
  );
  garage.position.set(-179, 4.5, 228);
  garage.castShadow = true;
  const gSign = new THREE.Mesh(
    new THREE.BoxGeometry(16, 3.8, 0.6),
    new THREE.MeshStandardMaterial({ map: createSignTexture('MALL GARAGE', 'TURBO · ARMOR · PAINT', '#1e3a8a', '#93c5fd') })
  );
  gSign.position.set(-179, 10.2, 217.5);
  g.add(garage, gSign);

  // 3. Columbia River Diner (Clover Island)
  const diner = new THREE.Mesh(
    new THREE.BoxGeometry(22, 6.5, 14),
    new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.68 })
  );
  diner.position.set(217, 4.05, 29);
  diner.castShadow = true;
  const dSign = new THREE.Mesh(
    new THREE.BoxGeometry(16, 3.6, 0.6),
    new THREE.MeshStandardMaterial({ map: createSignTexture('RIVER DINER', 'HEALTH · FIRST AID', '#14532d', '#86efac') })
  );
  dSign.position.set(217, 8.8, 36.4);
  g.add(diner, dSign);

  // 4 & 5. Clothing Boutiques (Tri-City Threads & Richland Drip Co.)
  const buildClothingStore = (cx: number, cz: number, signFaceDir: 1 | -1, title: string, accentHex: number, signBg: string, signFg: string) => {
    const facadeMat = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.48, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.35, roughness: 0.35 });
    const winMat = new THREE.MeshPhysicalMaterial({ color: 0xf5d0fe, emissive: 0xa855f7, emissiveIntensity: 0.22, roughness: 0.14, metalness: 0.2, clearcoat: 1 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(30.5, 0.38, 20.5), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
    plinth.position.set(cx, 0.19, cz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(28, 8.5, 18), facadeMat);
    body.position.set(cx, 4.25, cz);
    body.castShadow = true;
    body.receiveShadow = true;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(28.8, 0.65, 18.8), trimMat);
    crown.position.set(cx, 8.6, cz);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(26, 0.55, 2.8), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45 }));
    awning.position.set(cx, 4.3, cz + signFaceDir * 10.1);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(20, 4.0, 0.65),
      new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'SHIRTS · CAPS · PANTS · SHOES', signBg, signFg) })
    );
    sign.position.set(cx, 10.6, cz + signFaceDir * 9.35);
    if (signFaceDir === -1) sign.rotation.y = Math.PI;
    g.add(plinth, body, crown, awning, sign);

    // Wide display windows + glowing interior outfits silhouette bars
    for (const sx of [-7.8, 7.8]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.6, 0.22), winMat);
      win.position.set(cx + sx, 2.15, cz + signFaceDir * 9.02);
      g.add(win);
    }
    const doorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 3.5, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.45 })
    );
    doorGlass.position.set(cx, 1.85, cz + signFaceDir * 9.02);
    g.add(doorGlass);
  };

  buildClothingStore(82, 208, -1, 'TRI-CITY THREADS', 0xa855f7, '#4c1d95', '#f5d0fe');
  buildClothingStore(-549, 240, 1, 'RICHLAND DRIP CO.', 0xec4899, '#831843', '#fbcfe8');

  // Glowing shop entrance floor rings
  for (const s of SHOP_ZONES) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(s.radius * 0.48, s.radius * 0.62, 32),
      new THREE.MeshBasicMaterial({
        color: s.color,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, getGroundHeight(s.x, s.z) + 0.16, s.z);
    g.add(ring);
  }

  return g;
}

function buildPerimeterBarriers(): THREE.Group {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5, emissive: 0xc2410c, emissiveIntensity: 0.2 });

  const limit = WORLD_HALF + 8;
  // Build highway roadblock Jersey barriers along closed perimeter roads (West I-182 & West Pasco Ave stay OPEN for Portland & Yakima!)
  const blocks: Array<[number, number, number, number]> = [
    [HWY_395_X, -limit + 4, 34, 0],
    [HWY_395_X, limit - 4, 34, 0],
    [limit - 4, I182_Z, 38, Math.PI / 2],
    [-limit + 4, KENNEWICK_AVE_Z, 28, Math.PI / 2],
    [limit - 4, KENNEWICK_AVE_Z, 28, Math.PI / 2],
    [limit - 4, PASCO_AVE_Z, 28, Math.PI / 2],
  ];

  for (const [bx, bz, w, ry] of blocks) {
    const grp = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, 2.2), concreteMat);
    wall.position.y = 1.3;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.75, 2.4), stripeMat);
    stripe.position.y = 2.0;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(10, 3.0, 0.35),
      new THREE.MeshStandardMaterial({ map: createSignTexture('ROAD CLOSED', 'STATE BOUNDARY', '#7c2d12', '#fed7aa') })
    );
    sign.position.set(0, 4.4, 0);
    grp.add(wall, stripe, sign);
    grp.rotation.y = ry;
    grp.position.set(bx, 0, bz);
    g.add(grp);

    // Solid collider matching the rotated Jersey barrier
    const rot = Math.abs(Math.sin(ry)) > 0.5;
    const hx = rot ? 1.3 : w * 0.5;
    const hz = rot ? w * 0.5 : 1.3;
    STATIC_COLLIDERS.push({ minX: bx - hx, maxX: bx + hx, minZ: bz - hz, maxZ: bz + hz, height: 3.2 });
  }

  // Drivable 184m-long Interstate Highway Tunnels stretching seamlessly from x=-820 all the way to the TP wall (-996) & solid back cap (-1004)!
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.4 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.95 });
  const tunnelConcrete = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
  const tunnelInner = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
  const tunnelRoadMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.86 });
  const tunnelLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const tunnelLampMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffb74d, emissiveIntensity: 1.5 });

  const tunnels: Array<[number, number, string, string, string, number]> = [
    [-820, PASCO_AVE_Z, 'I-82 YAKIMA TUNNEL', 'KEEP DRIVING -> PROSSER REST', '#15803d', 0x22c55e],
    [-820, I182_Z, 'I-84 PORTLAND TUNNEL', 'KEEP DRIVING -> GORGE REST', '#0f766e', 0x14b8a6],
  ];
  for (const [startX, tz, title, sub, bg, accentHex] of tunnels) {
    const endX = -1004;
    const tpWallX = -996;
    const tLen = startX - endX; // 184m continuous tube
    const halfOpen = 18;
    const centerX = (startX + endX) * 0.5;
    const wallH = 14.5;

    // Dark tunnel floor deck + yellow centerline dashes stretching past the TP wall
    const deck = new THREE.Mesh(new THREE.BoxGeometry(tLen + 16, 0.24, halfOpen * 2 + 2), tunnelRoadMat);
    deck.position.set(centerX, 0.02, tz);
    deck.receiveShadow = true;
    g.add(deck);
    for (let dx = -tLen * 0.5 + 10; dx < tLen * 0.5 - 4; dx += 14) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 0.45), tunnelLineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(centerX + dx, 0.16, tz);
      g.add(dash);
    }

    // Thick side walls + roof slab + solid back cap sealing the far end past the TP wall
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(tLen, wallH, 2.8), tunnelConcrete);
    wallN.position.set(centerX, wallH * 0.5, tz - halfOpen - 1.4);
    const wallS = new THREE.Mesh(new THREE.BoxGeometry(tLen, wallH, 2.8), tunnelConcrete);
    wallS.position.set(centerX, wallH * 0.5, tz + halfOpen + 1.4);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(tLen, 3.0, halfOpen * 2 + 5.6), tunnelInner);
    roof.position.set(centerX, wallH + 1.5, tz);
    const backCap = new THREE.Mesh(new THREE.BoxGeometry(2.8, wallH + 3.0, halfOpen * 2 + 5.6), tunnelInner);
    backCap.position.set(endX, (wallH + 3.0) * 0.5, tz);
    g.add(wallN, wallS, roof, backCap);

    // Solid side-wall + back-cap colliders (unlabeled so no building doors spawn on tunnel walls)
    STATIC_COLLIDERS.push(
      { minX: endX, maxX: startX, minZ: tz - halfOpen - 3.2, maxZ: tz - halfOpen, height: wallH },
      { minX: endX, maxX: startX, minZ: tz + halfOpen, maxZ: tz + halfOpen + 3.2, height: wallH },
      { minX: endX - 2.0, maxX: endX + 1.4, minZ: tz - halfOpen - 3.2, maxZ: tz + halfOpen + 3.2, height: wallH }
    );

    // Reflective tile stripe & interior rib frames + warm glowing tunnel ceiling lamps
    const stripeInner = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.45 });
    const bandN = new THREE.Mesh(new THREE.BoxGeometry(tLen, 0.65, 0.25), stripeInner);
    bandN.position.set(centerX, 2.2, tz - halfOpen + 0.08);
    const bandS = new THREE.Mesh(new THREE.BoxGeometry(tLen, 0.65, 0.25), stripeInner);
    bandS.position.set(centerX, 2.2, tz + halfOpen - 0.08);
    g.add(bandN, bandS);

    for (let dx = -tLen * 0.5 + 12; dx < tLen * 0.5; dx += 18) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, halfOpen * 2), steelMat);
      rib.position.set(centerX + dx, wallH - 0.4, tz);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 1.8), tunnelLampMat);
      lamp.position.set(centerX + dx, wallH - 0.95, tz);
      g.add(rib, lamp);
    }

    // Watertight extruded mountain hillside completely filling ALL space over and beside the tunnel
    // while carving out the exact hollow tunnel envelope (|z| <= halfOpen+2.6, y <= wallH+2.5).
    const hillStartX = startX - 0.8; // sits cleanly inside front concrete collar
    const hillEndX = endX - 24;
    const hillDepth = hillStartX - hillEndX;
    const notchZ = halfOpen + 2.6;
    const notchY = wallH + 2.5; // 17.0m (0.5m inside roof slab, 2.5m above ceiling)

    const hillShape = new THREE.Shape();
    hillShape.moveTo(-74, -2);
    hillShape.lineTo(-56, 20);
    hillShape.lineTo(-42, 34);
    hillShape.lineTo(-24, 46);
    hillShape.lineTo(0, 52);
    hillShape.lineTo(24, 46);
    hillShape.lineTo(42, 34);
    hillShape.lineTo(56, 20);
    hillShape.lineTo(74, -2);
    hillShape.lineTo(notchZ, -2);
    hillShape.lineTo(notchZ, notchY);
    hillShape.lineTo(-notchZ, notchY);
    hillShape.lineTo(-notchZ, -2);
    hillShape.closePath();

    const hillGeo = new THREE.ExtrudeGeometry(hillShape, { depth: hillDepth, bevelEnabled: false });
    const hillFaceMat = new THREE.MeshStandardMaterial({ color: 0x6b604e, roughness: 0.95, flatShading: true });
    const hillMesh = new THREE.Mesh(hillGeo, hillFaceMat);
    hillMesh.rotation.y = Math.PI / 2;
    hillMesh.position.set(hillEndX, 0, tz);
    g.add(hillMesh);

    // Solid back mountain wall sealing the far end past the tunnel cap taller than the ridge
    const backHill = new THREE.Mesh(new THREE.BoxGeometry(28, 56, 152), hillFaceMat);
    backHill.position.set(endX - 15.5, 26, tz);
    g.add(backHill);

    // Crisp concrete front portal headwall embedding into the mountain face to frame ONLY the entrance
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5.8, halfOpen * 2 + 12.8), tunnelConcrete);
    frontHeader.position.set(startX - 0.2, wallH + 2.4, tz);
    const frontPillarL = new THREE.Mesh(new THREE.BoxGeometry(3.4, wallH + 5.3, 5.4), tunnelConcrete);
    frontPillarL.position.set(startX - 0.2, (wallH + 5.3) * 0.5, tz - halfOpen - 3.7);
    const frontPillarR = new THREE.Mesh(new THREE.BoxGeometry(3.4, wallH + 5.3, 5.4), tunnelConcrete);
    frontPillarR.position.set(startX - 0.2, (wallH + 5.3) * 0.5, tz + halfOpen + 3.7);
    g.add(frontHeader, frontPillarL, frontPillarR);

    // Bright opaque glowing TP portal wall flush inside the tunnel walls
    const exitGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(halfOpen * 2, wallH),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    exitGlow.rotation.y = Math.PI / 2;
    exitGlow.position.set(tpWallX, wallH * 0.5, tz);
    g.add(exitGlow);

    // Entrance overhead green highway portal sign & amber beacons (with solid post colliders)
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, wallH + 2.5, 8), steelMat);
    pL.position.set(startX + 1.5, (wallH + 2.5) * 0.5, tz - halfOpen - 1.2);
    const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, wallH + 2.5, 8), steelMat);
    pR.position.set(startX + 1.5, (wallH + 2.5) * 0.5, tz + halfOpen + 1.2);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 5.4, 28),
      new THREE.MeshStandardMaterial({ map: createSignTexture(title, sub, bg, '#fef08a') })
    );
    board.position.set(startX + 1.8, wallH + 1.4, tz);
    const bL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), beaconMat);
    bL.position.set(startX + 1.8, 3.8, tz - halfOpen - 1.0);
    const bR = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), beaconMat);
    bR.position.set(startX + 1.8, 3.8, tz + halfOpen + 1.0);
    g.add(pL, pR, board, bL, bR);

    STATIC_COLLIDERS.push(
      { minX: startX + 0.7, maxX: startX + 2.3, minZ: tz - halfOpen - 2.0, maxZ: tz - halfOpen - 0.4, height: wallH + 2.5 },
      { minX: startX + 0.7, maxX: startX + 2.3, minZ: tz + halfOpen + 0.4, maxZ: tz + halfOpen + 2.0, height: wallH + 2.5 }
    );
  }

  return g;
}

function buildBreakableBarriers(): { group: THREE.Group; barriers: BreakableBarrier[] } {
  const group = new THREE.Group();
  const barriers: BreakableBarrier[] = [];

  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.75, metalness: 0.3 });

  for (const b of BREAKABLE_BARRIER_COORDS) {
    const mesh = new THREE.Group();
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 0.25), orangeMat);
    railTop.position.y = 1.3;
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.38, 0.25), whiteMat);
    railMid.position.y = 0.78;
    const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.55, 0.9), legMat);
    lLeg.position.set(-1.7, 0.77, 0);
    const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.55, 0.9), legMat);
    rLeg.position.set(1.7, 0.77, 0);
    mesh.add(railTop, railMid, lLeg, rLeg);
    mesh.position.set(b.x, getGroundHeight(b.x, b.z), b.z);
    mesh.rotation.y = b.yaw;
    group.add(mesh);

    barriers.push({ mesh, x: b.x, z: b.z, alive: true });
  }

  return { group, barriers };
}

function buildColumbiaCenterMall(textures: ProceduralTexturePack, nightLights: THREE.Mesh[]): THREE.Group {
  const mall = new THREE.Group();

  const lotMat = new THREE.MeshStandardMaterial({
    map: textures.parkingLot,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(185, 118), lotMat);
  lot.rotation.x = -Math.PI / 2;
  lot.position.set(-268, 0.09, 250);
  lot.receiveShadow = true;
  mall.add(lot);

  const facadeMat = new THREE.MeshStandardMaterial({ map: textures.mallFacade, roughness: 0.72, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2a4354, roughness: 0.45, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7cb8d8,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });

  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(136, 13.5, 62), [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat]);
  mainBody.position.set(-260, 6.75, 250);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  mall.add(mainBody);

  const westWing = new THREE.Mesh(new THREE.BoxGeometry(38, 16, 48), [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat]);
  westWing.position.set(-339, 8, 250);
  westWing.castShadow = true;
  westWing.receiveShadow = true;
  mall.add(westWing);

  const atriumBase = new THREE.Mesh(new THREE.BoxGeometry(32, 3.2, 28), trimMat);
  atriumBase.position.set(-255, 14.8, 236);
  const atriumPyramid = new THREE.Mesh(new THREE.ConeGeometry(16, 9.5, 4), glassMat);
  atriumPyramid.rotation.y = Math.PI / 4;
  atriumPyramid.position.set(-255, 20.8, 236);
  mall.add(atriumBase, atriumPyramid);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(34, 1.4, 12), trimMat);
  canopy.position.set(-255, 8.8, 215);
  mall.add(canopy);

  const roofSignMat = new THREE.MeshStandardMaterial({
    map: textures.mallSign,
    roughness: 0.3,
    emissive: 0xffd27a,
    emissiveIntensity: 0.25,
  });
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(28, 7.6, 1.2), [trimMat, trimMat, trimMat, trimMat, roofSignMat, roofSignMat]);
  roofSign.position.set(-255, 17.5, 219);
  mall.add(roofSign);
  nightLights.push(roofSign);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11, 2.2), trimMat);
  pillar.position.set(-206, 5.5, 198);
  const marquee = new THREE.Mesh(new THREE.BoxGeometry(16, 5.4, 1.1), [trimMat, trimMat, trimMat, trimMat, roofSignMat, roofSignMat]);
  marquee.position.set(-206, 12.2, 198);
  mall.add(pillar, marquee);
  nightLights.push(marquee);

  const hvacMat = new THREE.MeshStandardMaterial({ color: 0x8e969d, roughness: 0.6, metalness: 0.4 });
  for (let i = 0; i < 6; i++) {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.2, 4.5), hvacMat);
    unit.position.set(-305 + i * 20, 14.5, 264 + (i % 2) * -14);
    mall.add(unit);
  }

  return mall;
}

function buildFreightDepot(nightLights: THREE.Mesh[]): THREE.Group {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(76, 86),
    new THREE.MeshStandardMaterial({ color: 0x565a5e, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(-18, 0.08, 272);
  g.add(pad);

  const office = new THREE.Mesh(new THREE.BoxGeometry(22, 6.8, 18), new THREE.MeshStandardMaterial({ color: 0xc8b9a3, roughness: 0.78 }));
  office.position.set(-17, 3.4, 296);
  office.castShadow = true;
  const officeTrim = new THREE.Mesh(new THREE.BoxGeometry(22.8, 1.1, 18.8), new THREE.MeshStandardMaterial({ color: 0xb9382c, roughness: 0.5 }));
  officeTrim.position.set(-17, 7.1, 296);
  g.add(office, officeTrim);

  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4, metalness: 0.3 });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(26, 1.2, 11), canopyMat);
  canopy.position.set(-12, 7.2, 248);
  const accent = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.8, 11.4), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 }));
  accent.position.set(-12, 7.9, 248);
  const lightStrip = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffd275, emissiveIntensity: 0.55 })
  );
  lightStrip.position.set(-12, 6.55, 248);
  nightLights.push(lightStrip);
  g.add(canopy, accent, lightStrip);

  for (const px of [-22, -2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 6.6, 8), canopyMat);
    col.position.set(px, 3.3, 248);
    g.add(col);
  }
  return g;
}

function buildCloverIsland(): { group: THREE.Group; beacon: THREE.Group } {
  const group = new THREE.Group();
  const grass = new THREE.Mesh(
    new THREE.CylinderGeometry(54, 62, 6.5, 24),
    new THREE.MeshStandardMaterial({ color: 0x5c7c4e, roughness: 0.92 })
  );
  grass.scale.set(1.04, 1, 0.64);
  grass.position.set(245, -2.4, 32);
  grass.receiveShadow = true;
  group.add(grass);

  const causeway = new THREE.Mesh(new THREE.BoxGeometry(19, 6.2, 165), new THREE.MeshStandardMaterial({ color: 0x525860, roughness: 0.88 }));
  causeway.position.set(CLOVER_CAUSEWAY_X, -2.32, 108);
  group.add(causeway);

  // Clover Island Helipad ring
  const hPad = new THREE.Mesh(
    new THREE.RingGeometry(7, 8.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
  );
  hPad.rotation.x = -Math.PI / 2;
  hPad.position.set(268, 0.92, 42);
  group.add(hPad);

  // Lighthouse
  const lh = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.65 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb5342a, roughness: 0.45 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 2.6, 8), whiteMat);
  base.position.y = 1.3;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 4.4, 16, 8), whiteMat);
  shaft.position.y = 10.6;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.8, 1.0, 8), railMat);
  deck.position.y = 18.8;
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 3.0, 8),
    new THREE.MeshStandardMaterial({ color: 0xfff5cc, emissive: 0xffd275, emissiveIntensity: 1.0 })
  );
  lantern.position.y = 20.6;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.2, 8), redMat);
  roof.position.y = 23.6;
  lh.add(base, shaft, deck, lantern, roof);
  lh.position.set(246, 0.8, 18);
  group.add(lh);

  const beacon = new THREE.Group();
  beacon.position.set(246, 21.4, 18);
  const cone1 = new THREE.Mesh(
    new THREE.ConeGeometry(9, 46, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })
  );
  cone1.rotation.z = Math.PI / 2;
  cone1.position.x = 23;
  beacon.add(cone1);
  group.add(beacon);

  return { group, beacon };
}

function buildCityAndLandmarks(textures: ProceduralTexturePack, nightLights: THREE.Mesh[]): THREE.Group {
  resetStaticColliders();
  const g = new THREE.Group();

  // Pasco Grain Elevators
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xdfd8ca, roughness: 0.78 });
  const darkCap = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.5, metalness: 0.35 });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 28, 16), siloMat);
      silo.position.set(202 + col * 9.8, 14, -234 - row * 11);
      silo.castShadow = true;
      g.add(silo);
    }
  }
  const headhouse = new THREE.Mesh(new THREE.BoxGeometry(46, 6.2, 12), darkCap);
  headhouse.position.set(222, 30.8, -240);
  g.add(headhouse);

  // Richland / Hanford Cooling Tower landmark (NW horizon)
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = t * 115;
    const r = 42 - Math.sin(t * Math.PI * 0.85) * 16 + (t > 0.75 ? (t - 0.75) * 18 : 0);
    pts.push(new THREE.Vector2(r, y));
  }
  const coolingTower = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 28),
    new THREE.MeshStandardMaterial({ color: 0xd0d0ca, roughness: 0.88 })
  );
  coolingTower.position.set(-690, 0, -440);
  g.add(coolingTower);

  const steamMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fa, transparent: true, opacity: 0.4, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(22 + i * 8, 10, 8), steamMat);
    puff.position.set(-690 + i * 18, 128 + i * 18, -440 - i * 4);
    g.add(puff);
  }

  // City blocks across Kennewick, Pasco, Richland, & South I-182 corridor
  const winMatA = new THREE.MeshStandardMaterial({ map: textures.buildingWindowsA, roughness: 0.65, metalness: 0.12 });
  const winMatB = new THREE.MeshStandardMaterial({ map: textures.buildingWindowsB, roughness: 0.75, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x525860, roughness: 0.9 });

  const cityBlocks: Array<[number, number, number, number, number, boolean]> = [
    [68, 244, 24, 26, 24, false],
    [172, 232, 28, 15, 22, true],
    [212, 236, 26, 22, 22, false],
    [76, 128, 26, 20, 20, true],
    [-162, 292, 24, 14, 20, false],
    [-142, 255, 20, 12, 18, true],
    // Pasco downtown blocks
    [-142, -238, 28, 20, 24, false],
    [-190, -242, 26, 16, 22, true],
    [26, -240, 30, 22, 24, false],
    [72, -236, 24, 15, 22, true],
    [26, -126, 26, 13, 18, true],
    [70, -128, 28, 18, 20, false],
    // Richland skyline along parkway
    [-465, 235, 30, 24, 26, false],
    [-585, 240, 28, 18, 24, true],
    [-465, 440, 34, 20, 28, false],
    // South Kennewick / I-182 commercial corridor
    [65, 445, 36, 19, 28, false],
    [190, 448, 32, 16, 26, true],
    [350, 250, 34, 22, 26, false],
    [390, 460, 40, 26, 30, true],
    // East Pasco Industrial
    [390, -260, 42, 18, 32, false],
    [470, -340, 38, 20, 30, true],
  ];

  const trimMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.55 });
  const lobbyGlowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.25 });
  const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.35 });

  for (const [bx, bz, bw, bh, bd, brick] of cityBlocks) {
    const mat = brick ? winMatB : winMatA;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), [mat, mat, roofMat, roofMat, mat, mat]);
    mesh.position.set(bx, bh * 0.5, bz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    // Sidewalk podium & illuminated lobby canopy
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(bw + 4.2, 0.32, bd + 4.2), roofMat);
    plinth.position.set(bx, 0.16, bz);
    plinth.receiveShadow = true;
    g.add(plinth);

    const lobbyBand = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.35, 3.2, bd + 0.35), lobbyGlowMat);
    lobbyBand.position.set(bx, 1.8, bz);
    g.add(lobbyBand);
    nightLights.push(lobbyBand);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.55, 0.42, 2.6), trimMetal);
    awning.position.set(bx, 4.1, bz + bd * 0.5 + 1.1);
    g.add(awning);

    // Corner architectural pilasters
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(1.15, bh + 0.8, 1.15), trimMetal);
        pil.position.set(bx + sx * (bw * 0.5 - 0.1), bh * 0.5 + 0.3, bz + sz * (bd * 0.5 - 0.1));
        g.add(pil);
      }
    }

    // Stepped parapet crown + rooftop mechanical penthouse + HVAC + aviation beacon
    const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.2, 1.2, bd + 1.2), trimMetal);
    cap.position.set(bx, bh + 0.6, bz);
    g.add(cap);

    const crownStrip = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 1.35, 0.36, bd + 1.35),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.4 })
    );
    crownStrip.position.set(bx, bh + 0.15, bz);
    g.add(crownStrip);
    nightLights.push(crownStrip);

    const penthouse = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.48, 3.2, bd * 0.44), roofMat);
    penthouse.position.set(bx, bh + 2.6, bz);
    g.add(penthouse);

    const hvac = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 2.4), hvacMat);
    hvac.position.set(bx + bw * 0.24, bh + 1.8, bz - bd * 0.22);
    g.add(hvac);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 6.5, 6), trimMetal);
    mast.position.set(bx - bw * 0.22, bh + 6.4, bz);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), beaconRedMat);
    tip.position.set(bx - bw * 0.22, bh + 9.7, bz);
    g.add(mast, tip);

    STATIC_COLLIDERS.push({ minX: bx - bw * 0.5, maxX: bx + bw * 0.5, minZ: bz - bd * 0.5, maxZ: bz + bd * 0.5, height: bh });
  }

  return g;
}

function buildTriCitiesDistricts(nightLights: THREE.Mesh[]): THREE.Group {
  const g = new THREE.Group();
  const roofDark = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.85 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x4d7c45, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const trimWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.52 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
  const brickBaseMat = new THREE.MeshStandardMaterial({ color: 0x7c4a3a, roughness: 0.88 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.55 });
  const glassBlue = new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.12, metalness: 0.3, clearcoat: 0.95 });
  const warmWinMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.42, roughness: 0.25 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f6b33, roughness: 0.9 });
  const woodTrim = new THREE.MeshStandardMaterial({ color: 0x6b3f23, roughness: 0.72 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.35 });
  const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const addLandmarkBuilding = (
    name: string,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wallHex: number,
    accentHex: number,
    roofText?: string,
    kind: 'standard' | 'house' | 'hospital' | 'arena' | 'coffee' = 'standard'
  ) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    const lbl = name.toLowerCase();

    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.68 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.38, metalness: 0.22 });

    if (kind === 'house') {
      // Rich suburban Tri-Cities home: lawn, concrete driveway, stone wainscot, covered front porch + columns, glowing windows on all sides, chimney, gable eaves & hedges!
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(w + 11, d + 13), lawnMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.y = 0.05;

      const driveway = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.42, 7.2), stoneMat);
      driveway.rotation.x = -Math.PI / 2;
      driveway.position.set(-w * 0.22, 0.07, d * 0.5 + 3.6);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      body.position.y = h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;

      const wainscot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 1.35, d + 0.18), brickBaseMat);
      wainscot.position.y = 0.68;

      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.82, 4.9, 4), accentMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = h + 2.45;
      roof.castShadow = true;

      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.2, 1.3), brickBaseMat);
      chimney.position.set(w * 0.28, h + 2.8, -d * 0.2);

      // Front porch canopy + white columns + warm glowing front door
      const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.32, 2.8), accentMat);
      porchRoof.position.set(w * 0.22, 3.15, d * 0.5 + 1.25);
      for (const cx of [w * 0.05, w * 0.39]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 0.28), trimWhite);
        col.position.set(cx, 1.55, d * 0.5 + 2.45);
        grp.add(col);
      }
      const frontDoor = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.45, 0.22), woodTrim);
      frontDoor.position.set(w * 0.22, 1.23, d * 0.5 + 0.08);
      const porchLight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), warmWinMat);
      porchLight.position.set(w * 0.34, 2.35, d * 0.5 + 0.16);
      nightLights.push(porchLight);

      // Paneled garage door
      const garage = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 2.7, 0.28), trimWhite);
      garage.position.set(-w * 0.22, 1.35, d * 0.5 + 0.06);
      for (const ry of [0.75, 1.4, 2.05]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, 0.08, 0.32), stoneMat);
        rib.position.set(-w * 0.22, ry, d * 0.5 + 0.08);
        grp.add(rib);
      }

      // Glowing multi-pane windows on front, sides & back
      const winFront = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.65, 0.22), warmWinMat);
      winFront.position.set(w * 0.22, 2.25, d * 0.5 + 0.06);
      const winSideL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.55, 2.4), warmWinMat);
      winSideL.position.set(-w * 0.5 - 0.06, 2.4, 0);
      const winSideR = winSideL.clone();
      winSideR.position.x = w * 0.5 + 0.06;
      const winBack = winFront.clone();
      winBack.position.set(0, 2.4, -d * 0.5 - 0.06);
      nightLights.push(winFront, winSideL, winSideR, winBack);

      // Landscaping shrubs
      for (const hx of [-w * 0.44, 0, w * 0.45]) {
        const bush = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), hedgeMat);
        bush.scale.set(1.2, 0.78, 0.9);
        bush.position.set(hx, 0.62, d * 0.5 + 1.0);
        grp.add(bush);
      }

      grp.add(lawn, driveway, body, wainscot, roof, chimney, porchRoof, frontDoor, porchLight, garage, winFront, winSideL, winSideR, winBack);
    } else if (kind === 'arena') {
      // Grand Stadium / Arena: concourse plinth, structural colonnade ribs, LED ribbon scoreboard, ribbed dome & 4 floodlight towers!
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 6, 0.35, d + 6), stoneMat);
      plinth.position.y = 0.18;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      base.position.y = h * 0.5;
      base.castShadow = true;
      base.receiveShadow = true;

      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.5, 1.35, d + 0.5),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: accentHex, emissiveIntensity: 0.75 })
      );
      ribbon.position.y = h * 0.74;
      nightLights.push(ribbon);

      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, h * 0.36, d + 0.25), glassBlue);
      glassBand.position.y = h * 0.28;

      // Exterior structural ribs
      for (let i = -3; i <= 3; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(1.0, h + 1.2, d + 0.9), darkMetal);
        rib.position.set((i / 3) * (w * 0.44), h * 0.5, 0);
        grp.add(rib);
      }

      const dome = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.34, w * 0.49, 8.2, 24), accentMat);
      dome.position.y = h + 3.6;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.18, w * 0.34, 2.2, 20), trimWhite);
      cap.position.y = h + 8.6;

      // 4 glowing stadium floodlight towers at corners
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, h + 11, 8), darkMetal);
          pole.position.set(sx * (w * 0.52), (h + 11) * 0.5, sz * (d * 0.52));
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 0.8), warmWinMat);
          lamp.position.set(sx * (w * 0.52), h + 11.4, sz * (d * 0.52));
          lamp.lookAt(0, 0, 0);
          nightLights.push(lamp);
          grp.add(pole, lamp);
        }
      }

      grp.add(plinth, base, ribbon, glassBand, dome, cap);
    } else if (kind === 'coffee') {
      // Signature Dutch Bros blue windmill stand with glowing LED strip, awning, menu board & double windmill blades
      const pad = new THREE.Mesh(new THREE.BoxGeometry(w + 6, 0.25, d + 6), stoneMat);
      pad.position.y = 0.12;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      stand.position.y = h * 0.5;
      stand.castShadow = true;
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9 })
      );
      ledStrip.position.y = h - 0.3;
      nightLights.push(ledStrip);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 3.4, 0.32, 3.2), accentMat);
      awning.position.set(0, 3.4, d * 0.5 + 1.4);
      const orderWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 2.2, 0.25), warmWinMat);
      orderWin.position.set(0, 1.9, d * 0.5 + 0.08);
      nightLights.push(orderWin);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, 4.8, 4), accentMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = h + 2.4;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.5, 12), trimWhite);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(0, h + 1.4, d * 0.5 + 0.5);
      const blades = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.8, 0.22), trimWhite);
      blades.position.set(0, h + 1.4, d * 0.5 + 0.52);
      blades.rotation.z = Math.PI / 4;
      const blades2 = blades.clone();
      blades2.rotation.z = -Math.PI / 4;
      grp.add(pad, stand, ledStrip, awning, orderWin, cap, hub, blades, blades2);
    } else {
      // Upgraded multi-bay architectural facade for every School, Shop, Big-Box Store, Hospital, Casino, Winery, Library, Precinct & Fire Station!
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 4.8, 0.3, d + 4.8), stoneMat);
      plinth.position.y = 0.15;
      plinth.receiveShadow = true;

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      body.position.y = h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;

      // Ground brick/stone wainscot + upper parapet fascia + glowing accent trim
      const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, Math.min(2.2, h * 0.24), d + 0.26), lbl.includes('casino') ? darkMetal : brickBaseMat);
      baseTrim.position.y = Math.min(1.1, h * 0.12);

      const fascia = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 1.5, d + 1.1), accentMat);
      fascia.position.y = h + 0.6;

      const accentGlow = new THREE.Mesh(
        new THREE.BoxGeometry(w + 1.25, 0.32, d + 1.25),
        new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: lbl.includes('casino') ? 1.1 : 0.45 })
      );
      accentGlow.position.y = h + 0.0;
      nightLights.push(accentGlow);

      // Multi-bay reflective windows with vertical pilasters on front & back
      const bayCount = Math.max(3, Math.floor(w / 7));
      const bayW = (w * 0.84) / bayCount;
      for (let i = 0; i < bayCount; i++) {
        const bx = -w * 0.42 + bayW * (i + 0.5);
        const winH = Math.min(3.2, h * 0.4);
        const fWin = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.72, winH, 0.28), lbl.includes('casino') ? warmWinMat : glassBlue);
        fWin.position.set(bx, Math.min(3.8, h * 0.46), d * 0.5 + 0.08);
        const bWin = fWin.clone();
        bWin.position.z = -d * 0.5 - 0.08;
        grp.add(fWin, bWin);
        if (lbl.includes('casino')) nightLights.push(fWin, bWin);

        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.65, h, 0.45), trimWhite);
        pilaster.position.set(bx - bayW * 0.48, h * 0.5, d * 0.5 + 0.12);
        grp.add(pilaster);
      }

      // Upper floor row for taller buildings (Hospital, Schools, Colleges, Casino)
      if (h >= 10.5) {
        const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 2.2, d + 0.22), glassBlue);
        upperGlass.position.y = h * 0.74;
        grp.add(upperGlass);
      }

      // Projecting entrance canopy + glowing double-door vestibule + steel pillars
      const canopyW = Math.min(w * 0.46, 13.5);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(canopyW, 0.55, 4.4), accentMat);
      canopy.position.set(0, 4.2, d * 0.5 + 2.0);
      const vestibule = new THREE.Mesh(new THREE.BoxGeometry(Math.min(canopyW * 0.65, 6.2), 3.4, 0.4), warmWinMat);
      vestibule.position.set(0, 1.7, d * 0.5 + 0.14);
      nightLights.push(vestibule);
      for (const sx of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.1, 8), darkMetal);
        p.position.set(sx * (canopyW * 0.44), 2.05, d * 0.5 + 3.8);
        grp.add(p);
      }

      // Rooftop mechanical penthouse + HVAC units + skylight
      const penthouse = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 2.1, d * 0.36), roofDark);
      penthouse.position.set(-w * 0.18, h + 1.9, -d * 0.12);
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 2.6), hvacMat);
      hvac.position.set(w * 0.24, h + 1.5, -d * 0.15);
      const skylight = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, 0.9, d * 0.26), glassBlue);
      skylight.position.set(w * 0.08, h + 1.3, d * 0.15);

      grp.add(plinth, body, baseTrim, fascia, accentGlow, canopy, vestibule, penthouse, hvac, skylight);

      // Themed Hero Accents!
      if (kind === 'hospital') {
        const crossMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const cv = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 0.4), crossMat);
        cv.position.set(0, h - 3.6, d * 0.5 + 0.32);
        const ch = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 0.4), crossMat);
        ch.position.set(0, h - 3.6, d * 0.5 + 0.32);
        // Roof helipad ring!
        const heliPad = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.2, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
        heliPad.rotation.x = -Math.PI / 2;
        heliPad.position.set(0, h + 1.45, 0);
        grp.add(cv, ch, heliPad);
      } else if (lbl.includes('casino')) {
        // Tall Vegas-style vertical neon blade marquee
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, h + 7.5, 1.2),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xec4899, emissiveIntensity: 0.95 })
        );
        blade.position.set(w * 0.46, (h + 7.5) * 0.5, d * 0.5 + 1.4);
        grp.add(blade);
        nightLights.push(blade);
      } else if (lbl.includes('fire station')) {
        // Hose-drying tower + twin red apparatus bay doors + flashing beacon
        const tower = new THREE.Mesh(new THREE.BoxGeometry(5.2, h + 7.5, 5.2), brickBaseMat);
        tower.position.set(-w * 0.36, (h + 7.5) * 0.5, -d * 0.22);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 10), beaconRedMat);
        beacon.position.set(-w * 0.36, h + 8.1, -d * 0.22);
        const bayMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.35, metalness: 0.35 });
        for (const bx of [-5.2, 5.2]) {
          const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(5.8, 5.0, 0.35), bayMat);
          bayDoor.position.set(bx, 2.5, d * 0.5 + 0.16);
          grp.add(bayDoor);
        }
        grp.add(tower, beacon);
      } else if (lbl.includes('winery')) {
        // Timber pergola terrace & oak barrel planters
        for (let px = -w * 0.35; px <= w * 0.35; px += 4.2) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 5.5), woodTrim);
          beam.position.set(px, 4.6, d * 0.5 + 2.4);
          grp.add(beam);
        }
        const bistroLights = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.18, 0.18), warmWinMat);
        bistroLights.position.set(0, 4.2, d * 0.5 + 4.2);
        grp.add(bistroLights);
        nightLights.push(bistroLights);
      } else if (lbl.includes('school') || lbl.includes('elementary') || lbl.includes('middle') || lbl.includes('college') || lbl.includes('wsu')) {
        // Campus flagpole with colored banner + entrance crest medallion
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 12.5, 8), trimWhite);
        pole.position.set(w * 0.42, 6.25, d * 0.5 + 3.2);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.9, 0.12), accentMat);
        flag.position.set(w * 0.42 + 1.65, 11.4, d * 0.5 + 3.2);
        const crest = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.35, 18), accentMat);
        crest.rotation.x = Math.PI / 2;
        crest.position.set(0, Math.min(h - 1.2, 6.4), d * 0.5 + 0.22);
        grp.add(pole, flag, crest);
      }
    }

    if (roofText && kind !== 'house') {
      const signTex = createSignTexture(roofText, name, '#0f172a', '#ffffff');
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(w * 0.88, 19), 3.6, 0.5),
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.32, emissive: 0x334155, emissiveIntensity: 0.42 })
      );
      sign.position.set(0, h + (kind === 'arena' ? 9.8 : 3.2), d * 0.47);
      grp.add(sign);
      nightLights.push(sign);
    }

    g.add(grp);
    STATIC_COLLIDERS.push({
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      height: h + 1,
      label: name,
    });
  };

  // --- 6 TRI-CITIES SCHOOLS & COLLEGES ---
  addLandmarkBuilding('Kennewick High School', 280, 210, 42, 10, 26, 0xe7dfd1, 0xf97316, 'KENNEWICK HIGH');
  addLandmarkBuilding('Kamiakin High School', -310, 435, 44, 10, 26, 0xe7dfd1, 0x991b1b, 'KAMIAKIN HIGH');
  addLandmarkBuilding('Pasco High School', -120, -340, 42, 10, 26, 0xe5e1f0, 0x6b21a8, 'PASCO HIGH');
  addLandmarkBuilding('Richland High School', -595, 290, 40, 10, 24, 0xe7ece4, 0x15803d, 'RICHLAND HIGH');
  addLandmarkBuilding('Columbia Basin College', -20, -420, 48, 12, 28, 0xdde7f0, 0x1d4ed8, 'CBC COLLEGE');
  addLandmarkBuilding('WSU Tri-Cities', -580, -145, 44, 12, 26, 0xefe2e4, 0x9f1239, 'WSU TRI-CITIES');

  // --- 12 SHOPS, HOSPITALS, ARENAS & CIVIC VENUES ---
  addLandmarkBuilding('Dutch Bros Coffee', -115, 255, 11, 6.5, 10, 0x0284c7, 0x38bdf8, 'DUTCH BROS', 'coffee');
  addLandmarkBuilding('WinCo Foods Grocery', 165, 340, 48, 10, 32, 0xe5e7eb, 0x16a34a, 'WINCO FOODS');
  addLandmarkBuilding('Toyota Center Arena', -400, 305, 52, 14, 38, 0xdbeafe, 0x1e3a8a, 'TOYOTA CENTER', 'arena');
  addLandmarkBuilding('Kadlec Medical Center', -475, 90, 36, 20, 24, 0xf8fafc, 0x0284c7, 'KADLEC HOSPITAL', 'hospital');
  addLandmarkBuilding('Mid-Columbia Library', -10, 348, 28, 8.5, 20, 0xc7b39b, 0x92400e, 'LIBRARY');
  addLandmarkBuilding('Red Mountain Winery', -615, 365, 30, 8.5, 22, 0xd6b793, 0x7f1d1d, 'RED MTN WINERY');
  addLandmarkBuilding('Tri-Cities Bowling', 40, 325, 32, 8.5, 22, 0xf1f5f9, 0xec4899, 'BOWLING LANES');
  addLandmarkBuilding('Wild River Casino', 285, 350, 44, 13, 30, 0x3b0764, 0xeab308, 'WILD RIVER CASINO');
  addLandmarkBuilding('Kennewick Fire Station', 120, 285, 26, 9, 20, 0xd1d5db, 0xdc2626, 'FIRE STATION #1');
  addLandmarkBuilding('Pasco Police Station', -120, -295, 28, 10, 20, 0xcbd5e1, 0x1e40af, 'PASCO POLICE');
  addLandmarkBuilding('Columbia Park Lodge', -390, 125, 26, 7.5, 18, 0xa87c52, 0x166534, 'PARK LODGE');
  addLandmarkBuilding('Sportsmans Outfitters', 240, 295, 30, 9.5, 20, 0xd4c4a8, 0x3f6212, 'OUTFITTERS');

  // --- 12 ENTERABLE SUBURBAN HOUSES (Kennewick, Pasco & Richland) ---
  const houses: Array<[string, number, number, number, number]> = [
    ['Kennewick House #1', -180, 435, 0xf3e8d2, 0x7c2d12],
    ['Kennewick House #2', -145, 435, 0xdbeafe, 0x334155],
    ['Kennewick House #3', -110, 435, 0xfef3c7, 0x9a3412],
    ['Kennewick House #4', 20, 435, 0xe2e8f0, 0x1e3a8a],
    ['Kennewick House #5', 55, 435, 0xfce7f3, 0x57534e],
    ['Kennewick House #6', 90, 435, 0xdcfce7, 0x166534],
    ['Pasco Home #1', 35, -335, 0xf5e9d6, 0x475569],
    ['Pasco Home #2', 70, -335, 0xe0f2fe, 0x1e293b],
    ['Pasco Home #3', 105, -335, 0xfef9c3, 0x78350f],
    ['Richland Ranch #1', -645, 158, 0xf1f5f9, 0x991b1b],
    ['Richland Ranch #2', -645, 210, 0xe7e5e4, 0x374151],
    ['Richland Ranch #3', -645, 245, 0xffedd5, 0x7c2d12],
    // Sagewood (South Richland)
    ['Sagewood House #1', -685, 435, 0xecfdf5, 0x0f766e],
    ['Sagewood House #2', -685, 470, 0xfefce8, 0x854d0e],
    ['Sagewood House #3', -685, 505, 0xe0f2fe, 0x1e3a8a],
    ['Sagewood House #4', -560, 435, 0xf5f5f4, 0x44403c],
    ['Sagewood House #5', -560, 475, 0xdcfce7, 0x166534],
    // Southridge Homes (South Kennewick)
    ['Southridge House #1', 220, 610, 0xf3e8d2, 0x78350f],
    ['Southridge House #2', 255, 610, 0xe2e8f0, 0x1e293b],
    ['Southridge House #3', 290, 610, 0xffedd5, 0x9a3412],
    ['Southridge House #4', 330, 610, 0xdbeafe, 0x1e40af],
    // West Pasco Homes
    ['West Pasco Home #1', -545, -345, 0xf1f5f9, 0x475569],
    ['West Pasco Home #2', -580, -345, 0xfef3c7, 0x7c2d12],
    ['West Pasco Home #3', -615, -345, 0xe0e7ff, 0x3730a3],
    // Finley Farmhouses
    ['Finley Farmhouse #1', 460, 260, 0xfef2f2, 0x7f1d1d],
    ['Finley Farmhouse #2', 495, 260, 0xf5f5f4, 0x3f6212],
  ];
  for (const [hName, hx, hz, wallCol, roofCol] of houses) {
    addLandmarkBuilding(hName, hx, hz, 15, 5.2, 13, wallCol, roofCol, undefined, 'house');
  }

  // --- SAGEWOOD & ALL REMAINING TRI-CITIES SCHOOLS ---
  addLandmarkBuilding('Sagewood Elementary', -610, 465, 36, 9, 22, 0xe6f2ec, 0x0f766e, 'SAGEWOOD ELEM');
  addLandmarkBuilding('Sage Crest Elementary', -395, 465, 34, 8.5, 22, 0xeef5ea, 0x15803d, 'SAGE CREST');
  addLandmarkBuilding('Sagebrush Elementary', -720, 315, 34, 8.5, 22, 0xf3efe4, 0xb45309, 'SAGEBRUSH ELEM');
  addLandmarkBuilding('Southridge High School', -285, 610, 44, 11, 28, 0xe2e8f0, 0x1e3a8a, 'SOUTHRIDGE HIGH');
  addLandmarkBuilding('Chiawana High School', -445, -265, 46, 11, 28, 0xe0f2fe, 0x1d4ed8, 'CHIAWANA HIGH');
  addLandmarkBuilding('Hanford High School', -605, -235, 44, 11, 28, 0xf3e8ff, 0x6d28d9, 'HANFORD HIGH');
  addLandmarkBuilding('Delta High School', 180, -345, 34, 10, 22, 0xecfeff, 0x0284c7, 'DELTA STEM HIGH');
  addLandmarkBuilding('Desert Hills Middle', -170, 610, 36, 9.5, 24, 0xfef3c7, 0x92400e, 'DESERT HILLS');
  addLandmarkBuilding('Carmichael Middle', -595, 130, 36, 9.5, 24, 0xe7e5e4, 0x475569, 'CARMICHAEL');

  // --- REMAINING TRI-CITIES STADIUMS, MUSEUMS, PARKS & BIG-BOX SHOPS ---
  addLandmarkBuilding('Gesa Stadium', 240, -360, 48, 13, 34, 0x1e293b, 0xef4444, 'GESA STADIUM', 'arena');
  addLandmarkBuilding('Southridge Sports Complex', 10, 615, 46, 10, 30, 0xe2e8f0, 0xdc2626, 'SOUTHRIDGE SPORTS');
  addLandmarkBuilding('Three Rivers Convention', -465, 330, 34, 10, 22, 0xdbeafe, 0x0369a1, '3 RIVERS CONV.');
  addLandmarkBuilding('REACH Museum', -410, 78, 32, 9.5, 22, 0xe7dfd1, 0x0f766e, 'REACH MUSEUM');
  addLandmarkBuilding('B Reactor Museum', -625, -380, 32, 11, 24, 0xd1d5db, 0x0284c7, 'B REACTOR');
  addLandmarkBuilding('The Parkway Richland', -665, 110, 30, 8, 22, 0xfde68a, 0x7c2d12, 'THE PARKWAY');
  addLandmarkBuilding('Gesa Carousel of Dreams', -310, 120, 20, 9.5, 20, 0xfce7f3, 0xec4899, 'GESA CAROUSEL', 'arena');
  addLandmarkBuilding('Columbia Gardens Village', 295, 125, 30, 7.5, 20, 0xfef3c7, 0x9a3412, 'COLUMBIA GARDENS');
  addLandmarkBuilding('Sacagawea State Park', 420, -110, 32, 8.5, 22, 0xd6b793, 0x166534, 'SACAJAWEA PARK');
  addLandmarkBuilding('Badger Mountain Lodge', -695, 610, 30, 9, 22, 0xa87c52, 0x3f6212, 'BADGER MTN');
  addLandmarkBuilding('Costco Kennewick (#486)', 100, 615, 46, 11, 30, 0xe5e7eb, 0xdc2626, 'COSTCO KENNEWICK');
  addLandmarkBuilding('Costco Richland (#1718)', -718, 225, 44, 11, 28, 0xe5e7eb, 0x0284c7, 'COSTCO RICHLAND');
  addLandmarkBuilding('Trios Southridge Hospital', -114, 615, 38, 16, 24, 0xf8fafc, 0x0284c7, 'TRIOS HOSPITAL', 'hospital');
  addLandmarkBuilding('Lourdes Medical Center', -225, -335, 36, 15, 24, 0xf8fafc, 0x0369a1, 'LOURDES HOSPITAL', 'hospital');
  addLandmarkBuilding('The Uptown Shopping Center', -558, 52, 42, 8.5, 24, 0xfef3c7, 0x0d9488, 'UPTOWN RICHLAND');
  addLandmarkBuilding('Target Columbia Center', -395, 615, 42, 10, 28, 0xf8fafc, 0xef4444, 'TARGET');
  addLandmarkBuilding('Target Richland Queensgate', -482, 504, 40, 10, 26, 0xf8fafc, 0xdc2626, 'TARGET RICHLAND');
  addLandmarkBuilding('Walmart Supercenter Pasco', 350, -370, 46, 11, 30, 0xf1f5f9, 0x2563eb, 'WALMART PASCO');
  addLandmarkBuilding('Walmart Kennewick', -272, 505, 44, 10.5, 28, 0xf1f5f9, 0x1d4ed8, 'WALMART KENNEWICK');
  addLandmarkBuilding('Fred Meyer Richland', -590, 610, 44, 10, 28, 0xf1f5f9, 0x991b1b, 'FRED MEYER');
  addLandmarkBuilding('The Home Depot Kennewick', 295, 465, 44, 11, 28, 0xe5e7eb, 0xea580c, 'HOME DEPOT');
  addLandmarkBuilding("Lowe's Pasco", 305, -245, 42, 10.5, 26, 0xe2e8f0, 0x1d4ed8, "LOWE'S");
  addLandmarkBuilding("Trader Joe's Kennewick", -105, 515, 28, 8.5, 20, 0xfef3c7, 0xb91c1c, "TRADER JOE'S");
  addLandmarkBuilding("Yoke's Fresh Market", -680, -142, 36, 9, 24, 0xf1f5f9, 0x15803d, "YOKE'S MARKET");
  addLandmarkBuilding('Finley High School', 485, 345, 40, 10, 26, 0xe7dfd1, 0x166534, 'FINLEY HIGH');
  addLandmarkBuilding('Flat Top Park Pavilion', -735, -140, 26, 7, 18, 0xd6b793, 0x15803d, 'FLAT TOP PARK');
  addLandmarkBuilding('Bombing Range Sports Park', -725, 390, 32, 7.5, 22, 0xe2e8f0, 0x0f766e, 'BOMBING RANGE PK');
  addLandmarkBuilding('Howard Amon Marina', -455, 158, 24, 7.5, 18, 0xdbeafe, 0x0284c7, 'AMON MARINA');
  addLandmarkBuilding("Zip's Drive-In", 165, 125, 18, 6.5, 14, 0xfef3c7, 0xdc2626, "ZIP'S BURGERS");
  addLandmarkBuilding('Pasco Farmers Market', -20, -255, 28, 8, 20, 0xfde68a, 0x15803d, 'PASCO MARKET');
  addLandmarkBuilding('Kennewick Public Market', 272, 158, 28, 8, 20, 0xfef3c7, 0x9a3412, 'PUBLIC MARKET');
  addLandmarkBuilding('Rattlesnake Mtn Overlook', -745, -214, 26, 9, 18, 0xcbd5e1, 0x475569, 'RATTLESNAKE MTN');

  // --- COMPREHENSIVE TRI-CITIES SHOPS, DINING, RETAIL & AUTO ROW (FLUSH ON ROADS!) ---
  // Kennewick Ave Corridor (z = 185, north curb z = 158..172, south curb z = 200..216)
  addLandmarkBuilding('Starbucks Kennewick', -14, 161, 16, 6.5, 12, 0xfef3c7, 0x15803d, 'STARBUCKS');
  addLandmarkBuilding("McDonald's Kennewick", -108, 161, 18, 6.5, 12, 0xfef9c3, 0xdc2626, "MCDONALD'S");
  addLandmarkBuilding('Taco Bell Kennewick', -148, 161, 16, 6.5, 12, 0xf3e8ff, 0x7e22ce, 'TACO BELL');
  addLandmarkBuilding('Panda Express Kennewick', 148, 210, 18, 6.8, 13, 0xfef2f2, 0xdc2626, 'PANDA EXPRESS');
  addLandmarkBuilding('AutoZone Kennewick', 186, 210, 22, 7.2, 14, 0xf8fafc, 0xea580c, 'AUTOZONE');
  addLandmarkBuilding('Les Schwab Tires', 228, 210, 26, 7.8, 15, 0xe2e8f0, 0xb91c1c, 'LES SCHWAB');
  addLandmarkBuilding('Planet Fitness Kennewick', 175, 160, 28, 8.2, 16, 0xf3e8ff, 0x7e22ce, 'PLANET FITNESS');
  addLandmarkBuilding('Safeway Kennewick', 342, 212, 34, 8.8, 20, 0xf8fafc, 0xdc2626, 'SAFEWAY');
  addLandmarkBuilding('Chase Bank Kennewick', -38, 210, 18, 8.0, 14, 0xeff6ff, 0x1d4ed8, 'CHASE BANK');
  addLandmarkBuilding('Bank of America', 6, 210, 18, 8.0, 14, 0xfef2f2, 0xb91c1c, 'BANK OF AMERICA');

  // Columbia Center Retail District
  addLandmarkBuilding('Best Buy Columbia Center', -362, 152, 30, 8.8, 20, 0xe2e8f0, 0x1d4ed8, 'BEST BUY');
  addLandmarkBuilding("Dick's Sporting Goods", -402, 152, 30, 8.8, 20, 0xe5e7eb, 0x166534, "DICK'S SPORTS");
  addLandmarkBuilding('Barnes & Noble', -390, 240, 26, 8.4, 18, 0xfef3c7, 0x15803d, 'BARNES & NOBLE');
  addLandmarkBuilding('GameStop Columbia Center', -168, 276, 16, 6.8, 12, 0x1e293b, 0xef4444, 'GAMESTOP');
  addLandmarkBuilding('Red Robin Kennewick', -142, 210, 18, 7.0, 14, 0xfef2f2, 0x991b1b, 'RED ROBIN');
  addLandmarkBuilding('Olive Garden', -308, 308, 22, 7.6, 16, 0xfef3c7, 0x4d7c0f, 'OLIVE GARDEN');
  addLandmarkBuilding('Panera Bread', -184, 308, 18, 7.0, 13, 0xfef9c3, 0x65a30d, 'PANERA BREAD');
  addLandmarkBuilding('Regal Columbia Center Cinema', -340, 354, 36, 12, 24, 0x1e293b, 0xf97316, 'REGAL CINEMA');

  // Southridge & Highway 395 South
  addLandmarkBuilding('Texas Roadhouse', -16, 498, 24, 7.8, 16, 0xd6b793, 0x991b1b, 'TEXAS ROADHOUSE');
  addLandmarkBuilding('Dutch Bros Southridge', -40, 412, 14, 6.2, 12, 0xe0f2fe, 0x0284c7, 'DUTCH BROS');

  // Richland Parkway & Queensgate
  addLandmarkBuilding('Spudnut Shop Uptown', -598, 52, 16, 6.8, 12, 0xfef9c3, 0xd97706, 'SPUDNUT SHOP');
  addLandmarkBuilding('Frost Me Sweet', -556, 78, 16, 6.8, 12, 0xfce7f3, 0xdb2777, 'FROST ME SWEET');
  addLandmarkBuilding('Chipotle Queensgate', -494, 412, 18, 6.8, 12, 0xfef2f2, 0x991b1b, 'CHIPOTLE');
  addLandmarkBuilding('Mod Pizza Richland', -454, 412, 18, 6.8, 12, 0x1e293b, 0xea580c, 'MOD PIZZA');
  addLandmarkBuilding("Wendy's Richland", -556, 308, 16, 6.5, 12, 0xfef2f2, 0xdc2626, "WENDY'S");
  addLandmarkBuilding('PetSmart Queensgate', -428, 498, 26, 8.2, 18, 0xeff6ff, 0x2563eb, 'PETSMART');
  addLandmarkBuilding('Marshalls Queensgate', -382, 498, 26, 8.2, 18, 0xe2e8f0, 0x0284c7, 'MARSHALLS');
  addLandmarkBuilding("Kohl's Richland", -334, 498, 28, 8.5, 18, 0xf1f5f9, 0x334155, "KOHL'S");
  addLandmarkBuilding('Rosauers West Richland', -665, 312, 32, 8.5, 20, 0xfef3c7, 0x15803d, 'ROSAUERS');
  addLandmarkBuilding('Starbucks Richland Pkwy', -484, 208, 15, 6.4, 12, 0xfef3c7, 0x15803d, 'STARBUCKS');

  // Pasco Ave & Rd 68 Corridor (z = -180)
  addLandmarkBuilding("McDonald's Pasco", -14, -152, 18, 6.5, 12, 0xfef9c3, 0xdc2626, "MCDONALD'S PASCO");
  addLandmarkBuilding('Burger King Pasco', 28, -152, 18, 6.5, 12, 0xfef3c7, 0xea580c, 'BURGER KING');
  addLandmarkBuilding('Dairy Queen Pasco', -112, -152, 16, 6.5, 12, 0xfef2f2, 0xdc2626, 'DAIRY QUEEN');
  addLandmarkBuilding('Subway Pasco', -148, -152, 16, 6.2, 12, 0xfef9c3, 0x16a34a, 'SUBWAY');
  addLandmarkBuilding("O'Reilly Auto Parts", 72, -152, 22, 7.0, 14, 0xf1f5f9, 0x15803d, "O'REILLY AUTO");
  addLandmarkBuilding('Grocery Outlet Pasco', 26, -214, 28, 8.0, 18, 0xfef2f2, 0xb91c1c, 'GROCERY OUTLET');
  addLandmarkBuilding('WinCo Foods Pasco', 274, -212, 36, 9.2, 22, 0xf8fafc, 0x15803d, 'WINCO PASCO');
  addLandmarkBuilding('Dutch Bros Pasco', -216, -212, 14, 6.2, 12, 0xe0f2fe, 0x0284c7, 'DUTCH BROS PASCO');
  addLandmarkBuilding('Pasco City Hall', -22, -296, 30, 11, 20, 0xe7dfd1, 0x0369a1, 'PASCO CITY HALL');

  // --- COSTCO GAS STATIONS (Kennewick 16-pump & Richland 32-pump!) ---
  const addGasCanopy = (gx: number, gz: number, label: string, accent: number) => {
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5, metalness: 0.35 });
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(26, 1.0, 12), canopyMat);
    roof.position.set(gx, 5.8, gz);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.55, 12.4), stripeMat);
    fascia.position.set(gx, 6.2, gz);
    g.add(roof, fascia);
    for (const px of [-10, -3.5, 3.5, 10]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.8, 0.65), pillarMat);
      p.position.set(gx + px, 2.9, gz);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.9), pumpMat);
      pump.position.set(gx + px, 1.0, gz + 1.8);
      g.add(p, pump);
      STATIC_COLLIDERS.push({
        minX: gx + px - 0.7,
        maxX: gx + px + 0.7,
        minZ: gz - 0.55,
        maxZ: gz + 2.4,
        height: 5.8,
      });
    }
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(14, 1.8, 0.35),
      new THREE.MeshStandardMaterial({ map: createSignTexture(label, 'REGULAR · DIESEL · EV', '#0f172a', '#38bdf8') })
    );
    sign.position.set(gx, 7.2, gz + 6.1);
    g.add(sign);
  };
  addGasCanopy(100, 580, 'COSTCO GAS #486', 0xdc2626);
  addGasCanopy(-718, 256, 'COSTCO GAS #1718', 0x0284c7);

  void roofDark;
  return g;
}

function buildPayAndSpray(): THREE.Mesh {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.72, metalness: 0.2 });
  const greenSign = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.55 });

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.2, 20), wallMat);
  leftWall.position.set(PAY_SPRAY_ZONE.x - 10, 4.1, PAY_SPRAY_ZONE.z);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.2, 20), wallMat);
  rightWall.position.set(PAY_SPRAY_ZONE.x + 10, 4.1, PAY_SPRAY_ZONE.z);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 21), wallMat);
  roof.position.set(PAY_SPRAY_ZONE.x, 8.6, PAY_SPRAY_ZONE.z);

  const tex = createSignTexture('PAY & SPRAY', 'CLEAR WANTED · FREE REPAIR', '#14532d', '#4ade80');
  const sign = new THREE.Mesh(new THREE.BoxGeometry(16, 3.6, 0.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
  sign.position.set(PAY_SPRAY_ZONE.x, 10.6, PAY_SPRAY_ZONE.z + 10.3);

  const ring = new THREE.Mesh(new THREE.RingGeometry(6.5, 8.2, 32), greenSign.clone());
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(PAY_SPRAY_ZONE.x, 0.14, PAY_SPRAY_ZONE.z);

  g.add(leftWall, rightWall, roof, sign, ring);
  ring.userData.parentGroup = g;
  return ring;
}

function buildStuntRamps(): THREE.Group {
  const group = new THREE.Group();
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.8 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, emissive: 0xd97706, emissiveIntensity: 0.18 });

  for (const r of STUNT_RAMPS) {
    const shape = new THREE.Shape();
    shape.moveTo(-r.length * 0.5, 0);
    shape.lineTo(r.length * 0.5, 0);
    shape.lineTo(r.length * 0.5, r.height);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: r.width, bevelEnabled: false });
    geo.translate(0, 0, -r.width * 0.5);
    const mesh = new THREE.Mesh(geo, rampMat);
    mesh.position.set(r.x, getGroundHeight(r.x - r.dirX * r.length * 0.6, r.z - r.dirZ * r.length * 0.6) + 0.05, r.z);
    mesh.rotation.y = Math.atan2(-r.dirZ, r.dirX);
    mesh.castShadow = true;

    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, r.width + 0.2), stripeMat);
    lip.position.set(r.length * 0.5 - 0.5, r.height - 0.1, 0);
    mesh.add(lip);
    group.add(mesh);
  }
  return group;
}

function buildInstancedFoliage(): THREE.Group {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const sageGeo = new THREE.DodecahedronGeometry(1.5, 0);
  const sageMat = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  const sageCount = 520;
  const sageMesh = new THREE.InstancedMesh(sageGeo, sageMat, sageCount);

  let idx = 0;
  for (let i = 0; i < 1400 && idx < sageCount; i++) {
    const x = (Math.random() - 0.5) * 1700;
    const z = (Math.random() - 0.5) * 1700;
    if (isOnRoad(x, z) || isInWater(x, z)) continue;
    if (Math.hypot(x + 260, z - 250) < 120) continue;
    if (Math.hypot(x - AIRPORT_CENTER_X, z - AIRPORT_CENTER_Z) < 260) continue;
    const y = getGroundHeight(x, z);
    if (y < 0) continue;
    const s = 0.7 + Math.random() * 1.2;
    dummy.position.set(x, y + s * 0.5, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(s * 1.25, s * 0.72, s);
    dummy.updateMatrix();
    sageMesh.setMatrixAt(idx, dummy.matrix);
    color.setHex(idx % 3 === 0 ? 0x7d8a5e : idx % 3 === 1 ? 0x8f9468 : 0x6f7c54);
    sageMesh.setColorAt(idx, color);
    idx++;
  }
  sageMesh.count = idx;
  sageMesh.computeBoundingSphere();
  group.add(sageMesh);

  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.7, 7.5, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d5239, roughness: 0.92 });
  const crownGeo = new THREE.IcosahedronGeometry(3.8, 1);
  const crownMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });

  const treeCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 150; i++) {
    const x = (Math.random() - 0.5) * 1500;
    const side = i % 2 === 0 ? 1 : -1;
    const z = riverCenterZ(x) + side * (86 + Math.random() * 38);
    if (isOnRoad(x, z) || isInWater(x, z)) continue;
    if (Math.abs(x - HWY_395_X) < 30 || Math.abs(x - CABLE_BRIDGE_X) < 28 || Math.abs(x - RICHLAND_ROAD_X) < 28) continue;
    treeCoords.push([x, z, 0.85 + Math.random() * 0.55]);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    treeCoords.push([245 + Math.cos(a) * 38, 32 + Math.sin(a) * 24, 0.9 + Math.random() * 0.35]);
  }

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  treeCoords.forEach(([x, z, s], i) => {
    const y = getGroundHeight(x, z);
    dummy.position.set(x, y + 3.6 * s, z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 8.6 * s, z);
    dummy.scale.set(s * 1.15, s * 0.95, s * 1.1);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 3 === 0 ? 0x5c8442 : i % 3 === 1 ? 0x719249 : 0x4b7438);
    crowns.setColorAt(i, color);
  });
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  return group;
}

export function buildTriCitiesWorld(scene: THREE.Scene, textures: ProceduralTexturePack): WorldRefs {
  const nightLights: THREE.Mesh[] = [];

  // 1. Massive terrain (3200 x 3200)
  const terrainGeo = new THREE.PlaneGeometry(3200, 3200, 140, 140);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const distFromCore = Math.max(0, Math.abs(x) - 820, Math.abs(z) - 820);
    let y = 0;
    if (distFromCore > 0) {
      y = Math.pow(distFromCore / 130, 1.75) * 26 + (Math.sin(x * 0.008) * Math.cos(z * 0.009) + 1) * 0.5 * distFromCore * 0.1;
      const bdx = x + 920;
      const bdz = z - 780;
      y += Math.max(0, 150 - Math.hypot(bdx, bdz) * 0.25);

      // Carve clean flat corridors for BOTH west Interstate tunnels (I-82 Yakima & I-84 Portland) so terrain never blocks them!
      if (x <= -780 && x >= -1080) {
        const dTunnel = Math.min(Math.abs(z - PASCO_AVE_Z), Math.abs(z - I182_Z));
        if (dTunnel < 28) {
          y = 0;
        } else if (dTunnel < 64) {
          const blend = (dTunnel - 28) / 36;
          y *= blend * blend;
        }
      }
    } else {
      const rc = riverCenterZ(x);
      const rd = Math.abs(z - rc);
      if (rd < 86) {
        const t = Math.max(0, Math.min(1, (86 - rd) / 24));
        y = -t * 6.5;
      }
    }
    pos.setY(i, y);
  }
  terrainGeo.computeVertexNormals();
  textures.desertGround.repeat.set(48, 48);
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ map: textures.desertGround, roughness: 0.94 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Extended Columbia River
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1d6884,
    map: textures.waterRipples,
    roughness: 0.16,
    metalness: 0.25,
  });
  textures.waterRipples.repeat.set(24, 3);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(3200, 196), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, WATER_LEVEL, -20);
  scene.add(waterMesh);

  // 3. Expanded Highway 395, I-182, & Arterial Roads
  const hwyMat = new THREE.MeshStandardMaterial({ map: textures.highwayAsphalt, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const roadMat = new THREE.MeshStandardMaterial({ map: textures.cityRoad, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

  const hwySouth = new THREE.Mesh(new THREE.PlaneGeometry(HWY_395_WIDTH, 760), hwyMat);
  hwySouth.rotation.x = -Math.PI / 2;
  hwySouth.position.set(HWY_395_X, 0.05, 490);
  const hwyNorth = new THREE.Mesh(new THREE.PlaneGeometry(HWY_395_WIDTH, 760), hwyMat);
  hwyNorth.rotation.x = -Math.PI / 2;
  hwyNorth.position.set(HWY_395_X, 0.05, -510);
  scene.add(hwySouth, hwyNorth);

  const i182 = new THREE.Mesh(new THREE.PlaneGeometry(HWY_395_WIDTH, 1880), hwyMat);
  i182.rotation.x = -Math.PI / 2;
  i182.rotation.z = Math.PI / 2;
  i182.position.set(-100, 0.045, I182_Z);
  scene.add(i182);

  const kRoadFlat = new THREE.Mesh(new THREE.PlaneGeometry(KENNEWICK_AVE_WIDTH, 1320), roadMat);
  kRoadFlat.rotation.x = -Math.PI / 2;
  kRoadFlat.rotation.z = Math.PI / 2;
  kRoadFlat.position.set(0, 0.04, KENNEWICK_AVE_Z);
  const pRoad = new THREE.Mesh(new THREE.PlaneGeometry(PASCO_AVE_WIDTH, 1700), roadMat);
  pRoad.rotation.x = -Math.PI / 2;
  pRoad.rotation.z = Math.PI / 2;
  pRoad.position.set(-190, 0.04, PASCO_AVE_Z);
  const sLoop = new THREE.Mesh(new THREE.PlaneGeometry(22, 1180), roadMat);
  sLoop.rotation.x = -Math.PI / 2;
  sLoop.rotation.z = Math.PI / 2;
  sLoop.position.set(0, 0.04, SOUTH_LOOP_Z);
  const mRoadNorth = new THREE.Mesh(new THREE.PlaneGeometry(22, 99), roadMat);
  mRoadNorth.rotation.x = -Math.PI / 2;
  mRoadNorth.position.set(MALL_ROAD_X, 0.04, 169.5);
  const mRoadSouth = new THREE.Mesh(new THREE.PlaneGeometry(22, 260), roadMat);
  mRoadSouth.rotation.x = -Math.PI / 2;
  mRoadSouth.position.set(MALL_ROAD_X, 0.04, 411);
  const rRoadSouth = new THREE.Mesh(new THREE.PlaneGeometry(24, 460), roadMat);
  rRoadSouth.rotation.x = -Math.PI / 2;
  rRoadSouth.position.set(RICHLAND_ROAD_X, 0.04, 330);
  const rRoadNorth = new THREE.Mesh(new THREE.PlaneGeometry(24, 460), roadMat);
  rRoadNorth.rotation.x = -Math.PI / 2;
  rRoadNorth.position.set(RICHLAND_ROAD_X, 0.04, -360);
  const cbSouth = new THREE.Mesh(new THREE.PlaneGeometry(CABLE_BRIDGE_WIDTH, 95), roadMat);
  cbSouth.rotation.x = -Math.PI / 2;
  cbSouth.position.set(CABLE_BRIDGE_X, 0.04, 155);
  const cbNorth = new THREE.Mesh(new THREE.PlaneGeometry(CABLE_BRIDGE_WIDTH, 95), roadMat);
  cbNorth.rotation.x = -Math.PI / 2;
  cbNorth.position.set(CABLE_BRIDGE_X, 0.04, -155);
  scene.add(kRoadFlat, pRoad, sLoop, mRoadNorth, mRoadSouth, rRoadSouth, rRoadNorth, cbSouth, cbNorth);

  // Overhead Highway Signs
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x7a848e, roughness: 0.45, metalness: 0.65 });
  scene.add(
    buildHighwayGantry(HWY_395_X, 225, HWY_395_WIDTH, 'US-395 NORTH · PASCO', 'EXIT 12 · COLUMBIA CENTER MALL', steelMat, true),
    buildHighwayGantry(HWY_395_X, 130, HWY_395_WIDTH, 'BLUE BRIDGE · COLUMBIA RIVER', 'TRI-CITIES AIRPORT (PSC)', steelMat, true),
    buildHighwayGantry(HWY_395_X, -210, HWY_395_WIDTH, 'US-395 SOUTH · KENNEWICK', 'SR-397 · CABLE BRIDGE EXIT', steelMat, false),
    buildHighwayGantry(CABLE_BRIDGE_X, 162, CABLE_BRIDGE_WIDTH, 'SR-397 · CABLE BRIDGE', 'ED HENDLER MEMORIAL BRIDGE', steelMat, true),
    buildHighwayGantry(HWY_395_X, 515, HWY_395_WIDTH, 'I-182 WEST · RICHLAND', 'I-182 EAST · PASCO', steelMat, true)
  );

  // 4. Three River Bridges (Cable Bridge, Blue Bridge, Richland Bridge)
  scene.add(buildCableBridge(textures, nightLights));
  scene.add(buildBlueBridge(textures, nightLights));
  const richDeckMat = new THREE.MeshStandardMaterial({ map: textures.bridgeDeck, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const richConcrete = new THREE.MeshStandardMaterial({ color: 0xc2c6cc, roughness: 0.82 });
  const richLamp = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd275, emissiveIntensity: 0.65 });
  scene.add(buildBridgeDeck(RICHLAND_ROAD_X, 26, richDeckMat, richConcrete, richConcrete, richLamp, nightLights));

  // 5. Landmarks, Airport, Shops, Perimeter Barriers & Destructible Barriers
  scene.add(buildAirport(nightLights));
  scene.add(buildColumbiaCenterMall(textures, nightLights));
  scene.add(buildFreightDepot(nightLights));
  const clover = buildCloverIsland();
  scene.add(clover.group);
  scene.add(buildCityAndLandmarks(textures, nightLights));
  scene.add(buildTriCitiesDistricts(nightLights));
  scene.add(buildShops());
  scene.add(buildPerimeterBarriers());

  const { group: bGroup, barriers: breakableBarriers } = buildBreakableBarriers();
  scene.add(bGroup);

  const paySprayRing = buildPayAndSpray();
  scene.add(paySprayRing.userData.parentGroup as THREE.Group);

  scene.add(buildStuntRamps());
  scene.add(buildInstancedFoliage());

  // 6. Active story waypoint beacon
  const missionRing = new THREE.Mesh(
    new THREE.RingGeometry(12, 15.5, 40),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  missionRing.rotation.x = -Math.PI / 2;
  scene.add(missionRing);

  const missionBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(9.5, 12.5, 220, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  scene.add(missionBeam);

  return {
    waterMesh,
    waterTexture: textures.waterRipples,
    nightLights,
    lighthouseBeacon: clover.beacon,
    missionRing,
    missionBeam,
    paySprayRing,
    breakableBarriers,
  };
}
