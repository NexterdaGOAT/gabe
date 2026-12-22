import * as THREE from 'three';
import {
  PORTLAND_CENTER,
  PORTLAND_REST_STOP,
  STATIC_COLLIDERS,
  YAKIMA_CENTER,
  YAKIMA_REST_STOP,
} from './worldConfig';
import { createSignTexture, type ProceduralTexturePack } from './textures';

export interface RegionRefs {
  yakimaGroup: THREE.Group;
  portlandGroup: THREE.Group;
  waterfallAnimators: Array<(elapsed: number) => void>;
  nightLights: THREE.Mesh[];
}

function addPineTree(parent: THREE.Group, x: number, z: number, scale = 1.0) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32 * scale, 0.48 * scale, 4.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 })
  );
  trunk.position.set(x, 2.1 * scale, z);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1a472a, roughness: 0.85 });
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(3.1 * scale, 6.2 * scale, 7), foliageMat);
  c1.position.set(x, 6.2 * scale, z);
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(2.3 * scale, 5.2 * scale, 7), new THREE.MeshStandardMaterial({ color: 0x225a34, roughness: 0.85 }));
  c2.position.set(x, 9.4 * scale, z);
  const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.4 * scale, 4.0 * scale, 7), new THREE.MeshStandardMaterial({ color: 0x2b6e40, roughness: 0.85 }));
  c3.position.set(x, 12.2 * scale, z);
  parent.add(trunk, c1, c2, c3);
}

function addOrchardTree(parent: THREE.Group, x: number, z: number, fruitHex = 0xdc2626) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, 2.8, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 })
  );
  trunk.position.set(x, 1.4, z);
  const canopy = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.1, 0),
    new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 })
  );
  canopy.position.set(x, 3.8, z);
  const fruit = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 6, 6),
    new THREE.MeshStandardMaterial({ color: fruitHex, roughness: 0.4 })
  );
  fruit.position.set(x + 1.2, 3.6, z + 0.9);
  parent.add(trunk, canopy, fruit);
}

function addSnowPeak(parent: THREE.Group, x: number, z: number, baseR: number, height: number, tint = 0x475569) {
  const rock = new THREE.Mesh(
    new THREE.ConeGeometry(baseR, height, 10),
    new THREE.MeshStandardMaterial({ color: tint, roughness: 0.92 })
  );
  rock.position.set(x, height * 0.48, z);
  const snow = new THREE.Mesh(
    new THREE.ConeGeometry(baseR * 0.44, height * 0.46, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 })
  );
  snow.position.set(x, height * 0.75, z);
  parent.add(rock, snow);
}

function addRestStop(
  parent: THREE.Group,
  x: number,
  z: number,
  title: string,
  subtitle: string,
  accentHex: number,
  nightLights: THREE.Mesh[]
) {
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(68, 0.25, 40),
    new THREE.MeshStandardMaterial({ color: 0x333942, roughness: 0.88 })
  );
  pad.position.set(x, 0.08, z);
  pad.receiveShadow = true;
  parent.add(pad);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  for (let px = -26; px <= 26; px += 8) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 7.5), lineMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(x + px, 0.22, z + 13);
    parent.add(stripe);
  }

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(18, 5.4, 11),
    new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.75 })
  );
  wall.position.set(x - 14, 2.7, z - 7);
  wall.castShadow = true;
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(20.5, 0.95, 13.5),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.55 })
  );
  roof.position.set(x - 14, 5.7, z - 7);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(14, 2.8, 0.35),
    new THREE.MeshStandardMaterial({ map: createSignTexture(title, subtitle, '#0f172a', '#fde047') })
  );
  sign.position.set(x - 14, 7.1, z - 1.2);
  parent.add(wall, roof, sign);

  STATIC_COLLIDERS.push({
    minX: x - 23,
    maxX: x - 5,
    minZ: z - 12.5,
    maxZ: z - 1.5,
    height: 6,
    label: title,
  });

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 11), roof.material);
  pavRoof.position.set(x + 10, 4.1, z - 7);
  parent.add(pavRoof);
  for (const px of [3.5, 16.5]) {
    for (const pz of [-11, -3]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.0, 0.35), woodMat);
      post.position.set(x + px, 2.0, z + pz);
      parent.add(post);
      STATIC_COLLIDERS.push({ minX: x + px - 0.35, maxX: x + px + 0.35, minZ: z + pz - 0.35, maxZ: z + pz + 0.35, height: 4.0 });
    }
  }
  for (const tx of [6.5, 13.5]) {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 1.9), woodMat);
    tbl.position.set(x + tx, 0.65, z - 7);
    parent.add(tbl);
    STATIC_COLLIDERS.push({ minX: x + tx - 1.75, maxX: x + tx + 1.75, minZ: z - 8.0, maxZ: z - 6.0, height: 1.2 });
  }

  const gasRoof = new THREE.Mesh(new THREE.BoxGeometry(18, 0.75, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
  gasRoof.position.set(x + 23, 5.2, z + 7);
  const gasStripe = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.42, 10.2), new THREE.MeshStandardMaterial({ color: accentHex }));
  gasStripe.position.set(x + 23, 5.52, z + 7);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(13, 0.2, 1.2), new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd275, emissiveIntensity: 0.9 }));
  lamp.position.set(x + 23, 4.8, z + 7);
  nightLights.push(lamp);
  parent.add(gasRoof, gasStripe, lamp);
  for (const gx of [18, 28]) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.85), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    pump.position.set(x + gx, 1.0, z + 7);
    parent.add(pump);
    STATIC_COLLIDERS.push({ minX: x + gx - 0.7, maxX: x + gx + 0.7, minZ: z + 6.4, maxZ: z + 7.6, height: 2.2 });
  }

  const dump = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.6), new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.65 }));
  dump.position.set(x - 28, 0.7, z - 10);
  parent.add(dump);
  STATIC_COLLIDERS.push({ minX: x - 29.4, maxX: x - 26.6, minZ: z - 10.9, maxZ: z - 9.1, height: 1.6 });
}

function addRegionBuilding(
  parent: THREE.Group,
  label: string,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  wallHex: number,
  accentHex: number,
  signText: string,
  nightLights: THREE.Mesh[]
) {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2.8, 0.35, d + 2.8),
    new THREE.MeshStandardMaterial({ color: 0x3f4752, roughness: 0.85 })
  );
  base.position.set(cx, 0.17, cz);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.58, metalness: 0.12 })
  );
  body.position.set(cx, h * 0.5 + 0.3, cz);
  body.castShadow = true;
  body.receiveShadow = true;

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.8, 0.85, d + 0.8),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.25 })
  );
  fascia.position.set(cx, h + 0.35, cz);

  const glowBand = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.86, 0.22, d + 0.86),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.55 })
  );
  glowBand.position.set(cx, h - 0.15, cz);
  nightLights.push(glowBand);

  const winMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x334155, emissiveIntensity: 0.22, roughness: 0.15, metalness: 0.7 });
  const winFront = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, Math.min(3.2, h * 0.35), 0.18), winMat);
  winFront.position.set(cx, 2.2, cz + d * 0.5 + 0.04);

  // Multi-level exterior window bands & stepped upper tiers for taller buildings
  if (h >= 11) {
    const floorCount = Math.min(8, Math.floor((h - 3.5) / 4.2));
    for (let fl = 1; fl <= floorCount; fl++) {
      const fy = 2.6 + fl * 4.0;
      if (fy > h - 1.6) break;
      const band = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 1.4, d + 0.14), winMat);
      band.position.set(cx, fy, cz);
      grp.add(band);
      const ledge = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.35, 0.24, d + 0.35),
        new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5, metalness: 0.2 })
      );
      ledge.position.set(cx, fy - 1.35, cz);
      grp.add(ledge);
    }
  }
  if (h >= 16) {
    const tierH = Math.min(12, h * 0.32);
    const tier = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.7, tierH, d * 0.7),
      new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.52, metalness: 0.18 })
    );
    tier.position.set(cx, h + 0.35 + tierH * 0.5, cz);
    const tierCap = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, 0.55, d * 0.72),
      new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.45 })
    );
    tierCap.position.set(cx, h + 0.35 + tierH, cz);
    nightLights.push(tierCap);
    grp.add(tier, tierCap);
  }

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(w * 0.88, 22), 2.8, 0.38),
    new THREE.MeshStandardMaterial({ map: createSignTexture(signText, 'OPEN · ENTER [E]', '#0f172a', '#ffffff') })
  );
  sign.position.set(cx, Math.min(h + 2.0, h + 1.8), cz + d * 0.5 + 0.35);

  grp.add(base, body, fascia, glowBand, winFront, sign);
  parent.add(grp);

  STATIC_COLLIDERS.push({
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
    height: h,
    label,
  });
}

function addParkPatch(parent: THREE.Group, x: number, z: number, w: number, d: number, color = 0x2d6a3e) {
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.92 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(x, 0.04, z);
  lawn.receiveShadow = true;
  parent.add(lawn);
}

function addStreetLampRow(
  parent: THREE.Group,
  startX: number,
  endX: number,
  z: number,
  step: number,
  nightLights: THREE.Mesh[],
  skipXs: number[] = []
) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.65, roughness: 0.4 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffcf70, emissiveIntensity: 0.8 });
  for (let x = startX; x <= endX; x += step) {
    if (skipXs.some((sx) => Math.abs(x - sx) < 14)) continue;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 7.2, 6), poleMat);
    pole.position.set(x, 3.6, z);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.28, 0.5), bulbMat);
    bulb.position.set(x, 7.25, z);
    nightLights.push(bulb);
    parent.add(pole, bulb);
  }
}

function addRegionPerimeterBarriers(
  parent: THREE.Group,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  roadZ: number,
  roadHalfOpen: number,
  signTitle: string,
  signSub: string,
  accentHex: number,
  nightLights: THREE.Mesh[],
  hillColor = 0x3f4e3c
) {
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5, emissive: 0xc2410c, emissiveIntensity: 0.22 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.4 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.0 });

  const addWallSegment = (cx: number, cz: number, lengthX: number, lengthZ: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(lengthX, 2.8, lengthZ), concreteMat);
    wall.position.set(cx, 1.4, cz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.6, lengthX - 0.1), 0.72, Math.max(0.6, lengthZ - 0.1)), stripeMat);
    stripe.position.set(cx, 2.25, cz);
    parent.add(wall, stripe);

    // No `label` so buildBuildingDoors does not generate enterable doors on highway walls
    STATIC_COLLIDERS.push({
      minX: cx - lengthX * 0.5,
      maxX: cx + lengthX * 0.5,
      minZ: cz - lengthZ * 0.5,
      maxZ: cz + lengthZ * 0.5,
      height: 3.4,
    });
  };

  // West, North, South solid concrete perimeter barriers
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;
  addWallSegment(minX, midZ, 3.0, spanZ);
  addWallSegment(midX, minZ, spanX, 3.0);
  addWallSegment(midX, maxZ, spanX, 3.0);

  // East perimeter split into North & South walls leaving a wide clear highway opening at roadZ
  const openMinZ = roadZ - roadHalfOpen;
  const openMaxZ = roadZ + roadHalfOpen;
  const eastNorthLen = Math.max(10, openMinZ - minZ);
  const eastSouthLen = Math.max(10, maxZ - openMaxZ);
  addWallSegment(maxX, minZ + eastNorthLen * 0.5, 3.0, eastNorthLen);
  addWallSegment(maxX, openMaxZ + eastSouthLen * 0.5, 3.0, eastSouthLen);

  // Periodic roadside boundary signs along the solid walls
  const boundMat = new THREE.MeshStandardMaterial({
    map: createSignTexture('REGIONAL BOUNDARY', 'USE INTERSTATE EXIT', '#7c2d12', '#fed7aa'),
  });
  for (let z = minZ + 180; z < maxZ - 140; z += 320) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 10), boundMat);
    s.position.set(minX + 1.8, 4.4, z);
    parent.add(s);
  }
  for (let x = minX + 220; x < maxX - 180; x += 360) {
    const sn = new THREE.Mesh(new THREE.BoxGeometry(10, 2.8, 0.4), boundMat);
    sn.position.set(x, 4.4, minZ + 1.8);
    const ss = new THREE.Mesh(new THREE.BoxGeometry(10, 2.8, 0.4), boundMat);
    ss.position.set(x, 4.4, maxZ - 1.8);
    parent.add(sn, ss);
  }

  // Matching drivable Return Tunnel stretching from inside the perimeter wall (-2020) all the way to the TP wall (-1890) & solid back cap (-1882)!
  const tStart = maxX - 20;
  const tEnd = maxX + 118;
  const tpWallX = maxX + 110;
  const tLen = tEnd - tStart;
  const tHalf = Math.min(18, roadHalfOpen - 1);
  const tCenterX = (tStart + tEnd) * 0.5;
  const wallH = 14.5;
  const tWallN = new THREE.Mesh(new THREE.BoxGeometry(tLen, wallH, 2.8), concreteMat);
  tWallN.position.set(tCenterX, wallH * 0.5, roadZ - tHalf - 1.4);
  const tWallS = new THREE.Mesh(new THREE.BoxGeometry(tLen, wallH, 2.8), concreteMat);
  tWallS.position.set(tCenterX, wallH * 0.5, roadZ + tHalf + 1.4);
  const tRoof = new THREE.Mesh(
    new THREE.BoxGeometry(tLen, 2.8, tHalf * 2 + 5.6),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
  );
  tRoof.position.set(tCenterX, wallH + 1.4, roadZ);
  const tBackCap = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, wallH + 2.8, tHalf * 2 + 5.6),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
  );
  tBackCap.position.set(tEnd, (wallH + 2.8) * 0.5, roadZ);
  const tFloor = new THREE.Mesh(
    new THREE.BoxGeometry(tLen + 14, 0.24, tHalf * 2 + 2),
    new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.86 })
  );
  tFloor.position.set(tCenterX, 0.02, roadZ);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffb74d, emissiveIntensity: 1.5 });
  for (let dx = -tLen * 0.5 + 14; dx < tLen * 0.5; dx += 20) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 1.8), lampMat);
    lamp.position.set(tCenterX + dx, wallH - 0.8, roadZ);
    parent.add(lamp);
  }
  const exitGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(tHalf * 2, wallH),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
  );
  exitGlow.rotation.y = Math.PI / 2;
  exitGlow.position.set(tpWallX, wallH * 0.5, roadZ);

  STATIC_COLLIDERS.push(
    { minX: tStart, maxX: tEnd, minZ: roadZ - tHalf - 3.2, maxZ: roadZ - tHalf, height: wallH },
    { minX: tStart, maxX: tEnd, minZ: roadZ + tHalf, maxZ: roadZ + tHalf + 3.2, height: wallH },
    { minX: tEnd - 1.4, maxX: tEnd + 2.0, minZ: roadZ - tHalf - 3.2, maxZ: roadZ + tHalf + 3.2, height: wallH }
  );

  // Open Highway Tunnel Portal Sign & Beacons (with solid post colliders)
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, wallH + 2.5, 8), steelMat);
  postL.position.set(tStart - 1, (wallH + 2.5) * 0.5, openMinZ + 0.6);
  const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, wallH + 2.5, 8), steelMat);
  postR.position.set(tStart - 1, (wallH + 2.5) * 0.5, openMaxZ - 0.6);
  const gantrySign = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 5.2, 26),
    new THREE.MeshStandardMaterial({
      map: createSignTexture(signTitle, signSub, `#${accentHex.toString(16).padStart(6, '0')}`, '#fef08a'),
    })
  );
  gantrySign.position.set(tStart - 1.2, wallH + 1.4, roadZ);

  const beaconL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), beaconMat);
  beaconL.position.set(tStart - 1, 3.6, openMinZ + 0.6);
  const beaconR = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), beaconMat);
  beaconR.position.set(tStart - 1, 3.6, openMaxZ - 0.6);
  nightLights.push(beaconL, beaconR);

  STATIC_COLLIDERS.push(
    { minX: tStart - 1.8, maxX: tStart - 0.2, minZ: openMinZ - 0.2, maxZ: openMinZ + 1.4, height: wallH + 2.5 },
    { minX: tStart - 1.8, maxX: tStart - 0.2, minZ: openMaxZ - 1.4, maxZ: openMaxZ + 0.2, height: wallH + 2.5 }
  );

  // Watertight extruded mountain hillside completely filling ALL space over and beside the return tunnel
  // while carving out the exact hollow tunnel envelope (|z| <= tHalf+2.6, y <= wallH+2.3).
  const hillCoverMat = new THREE.MeshStandardMaterial({ color: hillColor, roughness: 0.94, flatShading: true });
  const hillStartX = tStart + 0.6; // embeds cleanly inside front concrete collar
  const hillEndX = tEnd + 22;
  const hillDepth = hillEndX - hillStartX;
  const notchZ = tHalf + 2.6;
  const notchY = wallH + 2.3; // 16.8m (0.5m inside roof slab, 2.3m above ceiling)

  const hillShape = new THREE.Shape();
  hillShape.moveTo(-66, -2);
  hillShape.lineTo(-48, 18);
  hillShape.lineTo(-34, 30);
  hillShape.lineTo(-20, 40);
  hillShape.lineTo(0, 46);
  hillShape.lineTo(20, 40);
  hillShape.lineTo(34, 30);
  hillShape.lineTo(48, 18);
  hillShape.lineTo(66, -2);
  hillShape.lineTo(notchZ, -2);
  hillShape.lineTo(notchZ, notchY);
  hillShape.lineTo(-notchZ, notchY);
  hillShape.lineTo(-notchZ, -2);
  hillShape.closePath();

  const hillGeo = new THREE.ExtrudeGeometry(hillShape, { depth: hillDepth, bevelEnabled: false });
  const hillMesh = new THREE.Mesh(hillGeo, hillCoverMat);
  hillMesh.rotation.y = Math.PI / 2;
  hillMesh.position.set(hillStartX, 0, roadZ);
  parent.add(hillMesh);

  // Solid back mountain wall sealing the far end past the tunnel cap taller than the ridge
  const rBackHill = new THREE.Mesh(new THREE.BoxGeometry(24, 50, 136), hillCoverMat);
  rBackHill.position.set(tEnd + 13.4, 23, roadZ);

  // Crisp concrete front portal headwall embedding into the mountain face to frame ONLY the entrance
  const fHeader = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.6, tHalf * 2 + 11.2), concreteMat);
  fHeader.position.set(tStart + 0.2, wallH + 2.2, roadZ);
  const fPillarL = new THREE.Mesh(new THREE.BoxGeometry(3.2, wallH + 5.0, 5.0), concreteMat);
  fPillarL.position.set(tStart + 0.2, (wallH + 5.0) * 0.5, roadZ - tHalf - 3.4);
  const fPillarR = new THREE.Mesh(new THREE.BoxGeometry(3.2, wallH + 5.0, 5.0), concreteMat);
  fPillarR.position.set(tStart + 0.2, (wallH + 5.0) * 0.5, roadZ + tHalf + 3.4);
  parent.add(rBackHill, fHeader, fPillarL, fPillarR);

  parent.add(tWallN, tWallS, tRoof, tBackCap, tFloor, exitGlow, postL, postR, gantrySign, beaconL, beaconR);
}

export function buildDetailedRegions(scene: THREE.Scene, textures: ProceduralTexturePack): RegionRefs {
  const waterfallAnimators: Array<(elapsed: number) => void> = [];
  const nightLights: THREE.Mesh[] = [];

  const hwyMat = new THREE.MeshStandardMaterial({ map: textures.highwayAsphalt, roughness: 0.88 });

  // ============================================================================
  // REGION 1: EXPANDED SCENIC I-82 HIGHWAY -> PROSSER REST STOP -> BIG YAKIMA, WA
  // ============================================================================
  const yak = new THREE.Group();
  const yx = YAKIMA_CENTER.x;
  const yz = YAKIMA_CENTER.z;

  // Massive Yakima Valley ground slab (2000 x 1400)
  const yakGround = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 1420),
    new THREE.MeshStandardMaterial({ color: 0x6b8e4e, roughness: 0.94 })
  );
  yakGround.rotation.x = -Math.PI / 2;
  yakGround.position.set(yx + 220, -0.05, yz);
  yakGround.receiveShadow = true;
  yak.add(yakGround);

  // Extended I-82 East-West Highway from Prosser Rest Stop through West Valley Yakima (ends cleanly at return tunnel)
  const i82 = new THREE.Mesh(new THREE.BoxGeometry(1380, 0.22, 28), hwyMat);
  i82.position.set(yx + 160, 0.01, yz);
  i82.receiveShadow = true;
  yak.add(i82);

  // Full 5x5 Yakima city street grid!
  for (const dx of [-360, -180, 0, 180, 360]) {
    const ave = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 820), hwyMat);
    ave.position.set(yx + dx, 0.01, yz);
    ave.receiveShadow = true;
    yak.add(ave);
  }
  for (const dz of [-340, -170, 170, 340]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(920, 0.19, 18), hwyMat);
    st.position.set(yx, 0.01, yz + dz);
    st.receiveShadow = true;
    yak.add(st);
  }

  addStreetLampRow(yak, yx - 420, yx + 760, yz - 16, 60, nightLights, [-360, -180, 0, 180, 360].map((d) => yx + d));

  // Highway Welcome Gantry & Dense Apple Orchards / Vineyards along I-82
  const gant = new THREE.Mesh(
    new THREE.BoxGeometry(26, 5.5, 0.6),
    new THREE.MeshStandardMaterial({ map: createSignTexture('WELCOME TO YAKIMA', 'I-82 · APPLE CAPITAL · BIG VALLEY', '#14532d', '#fef08a') })
  );
  gant.position.set(yx + 430, 10.5, yz);
  gant.rotation.y = Math.PI / 2;
  yak.add(gant);

  for (let i = 0; i < 64; i++) {
    const tx = yx + 420 + (i % 8) * 38;
    const tz = yz + (i < 32 ? -55 - Math.floor(i / 8) * 30 : 55 + Math.floor((i - 32) / 8) * 30);
    if (i % 2 === 0) addOrchardTree(yak, tx, tz, i % 4 === 0 ? 0xdc2626 : 0x84cc16);
    else addPineTree(yak, tx, tz, 0.8 + (i % 3) * 0.18);
  }

  // South Yakima apple orchard rows
  for (let ox = -300; ox <= 300; ox += 44) {
    addOrchardTree(yak, yx + ox, yz + 410, 0xdc2626);
    addOrchardTree(yak, yx + ox + 16, yz + 438, 0xeab308);
  }

  // Towering Mt. Adams & Cascade foothills overlooking Yakima Valley
  addSnowPeak(yak, yx - 620, yz - 420, 220, 290, 0x64748b);
  addSnowPeak(yak, yx - 320, yz - 520, 165, 200, 0x78716c);
  addSnowPeak(yak, yx + 280, yz - 500, 145, 160, 0x57534e);

  // Prosser I-82 Rest Stop!
  addRestStop(yak, YAKIMA_REST_STOP.x, YAKIMA_REST_STOP.z, 'I-82 PROSSER REST', 'FUEL · PICNIC · SNACKS', 0x15803d, nightLights);

  // Parks & Plazas inside Yakima
  addParkPatch(yak, yx + 90, yz + 85, 120, 95, 0x3b7a42);
  addParkPatch(yak, yx - 270, yz + 255, 110, 90, 0x3b7a42);

  // Expanded Yakima Landmarks & Neighborhoods (18+ enterable buildings!)
  addRegionBuilding(yak, 'Yakima SunDome', yx + 120, yz - 125, 58, 18, 46, 0xf1f5f9, 0xd97706, 'YAKIMA SUNDOME', nightLights);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(26, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.45, roughness: 0.35 })
  );
  dome.position.set(yx + 120, 18, yz - 125);
  yak.add(dome);

  addRegionBuilding(yak, "Miner's Drive-In", yx - 86, yz - 58, 28, 9, 18, 0xfef3c7, 0xdc2626, "MINER'S BURGERS", nightLights);
  addRegionBuilding(yak, 'Capitol Theatre Yakima', yx - 86, yz + 58, 32, 16, 22, 0x9a3412, 0xfbbf24, 'CAPITOL THEATRE', nightLights);
  addRegionBuilding(yak, 'Yakima Valley Museum', yx + 90, yz + 85, 38, 12, 24, 0xd6b793, 0x15803d, 'VALLEY MUSEUM', nightLights);
  addRegionBuilding(yak, 'Yakima Craft Brewery', yx - 260, yz - 58, 28, 10, 20, 0x7c2d12, 0xd97706, 'YAKIMA BREWERY', nightLights);
  addRegionBuilding(yak, 'Yakima Orchard Market', yx - 260, yz + 58, 34, 9, 22, 0xfef9c3, 0x16a34a, 'ORCHARD MARKET', nightLights);
  addRegionBuilding(yak, 'Yakima Grocery Co-op', yx + 265, yz + 65, 36, 9, 24, 0xecfdf5, 0x059669, 'YAKIMA GROCERY', nightLights);
  addRegionBuilding(yak, 'Yakima Valley Memorial Hospital', yx - 270, yz - 210, 44, 18, 28, 0xe2e8f0, 0x0284c7, 'VALLEY HOSPITAL', nightLights);
  addRegionBuilding(yak, 'Yakima Valley Mall', yx + 270, yz - 250, 62, 12, 34, 0xf8fafc, 0x7c3aed, 'VALLEY MALL', nightLights);
  addRegionBuilding(yak, 'Yakima State Fair Park', yx + 270, yz + 250, 52, 12, 32, 0xfef3c7, 0xea580c, 'STATE FAIR PARK', nightLights);
  addRegionBuilding(yak, 'Cowiche Canyon Outfitters', yx - 420, yz + 75, 28, 8.5, 20, 0x78350f, 0x16a34a, 'COWICHE PARK', nightLights);
  addRegionBuilding(yak, 'West Valley High School', yx - 420, yz - 80, 42, 11, 26, 0xb91c1c, 0xfef08a, 'WEST VALLEY HI', nightLights);
  addRegionBuilding(yak, 'Yakima Bowling Lanes', yx + 90, yz + 255, 36, 9, 24, 0x312e81, 0xec4899, 'YAKIMA BOWL', nightLights);
  addRegionBuilding(yak, 'Yakima Craftsman House', yx + 265, yz + 120, 24, 8.5, 18, 0x9a6b47, 0xf59e0b, 'YAKIMA HOUSE', nightLights);
  addRegionBuilding(yak, 'Terrace Heights House', yx + 90, yz - 255, 24, 8.5, 18, 0x57534e, 0x10b981, 'TERRACE HOUSE', nightLights);
  addRegionBuilding(yak, 'Barge-Chestnut House', yx - 90, yz + 255, 24, 8.5, 18, 0x7c2d12, 0xf59e0b, 'CHESTNUT HOUSE', nightLights);
  addRegionBuilding(yak, 'Yakima Coffee Roasters', yx - 90, yz - 120, 22, 8, 16, 0x0f172a, 0x38bdf8, 'YAKIMA COFFEE', nightLights);
  addRegionBuilding(yak, 'Yakima Airport (YKM)', yx - 228, yz - 270, 46, 12, 26, 0xe2e8f0, 0x0284c7, 'YAKIMA AIRPORT', nightLights);

  // Extended YKM Runway
  const ykmRunway = new THREE.Mesh(new THREE.BoxGeometry(310, 0.22, 34), new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.9 }));
  ykmRunway.position.set(yx - 180, 0.03, yz - 315);
  yak.add(ykmRunway);

  // Perimeter Jersey barriers enclosing Yakima with an open I-82 East highway exit back to Tri-Cities
  addRegionPerimeterBarriers(
    yak,
    yx - YAKIMA_CENTER.halfW,
    -2000,
    yz - YAKIMA_CENTER.halfD,
    yz + YAKIMA_CENTER.halfD,
    yz,
    22,
    'I-82 EAST -> TRI-CITIES',
    'OPEN HIGHWAY · DRIVE THROUGH',
    0x15803d,
    nightLights,
    0x6b7054
  );

  scene.add(yak);

  // ============================================================================
  // REGION 2: EXPANDED I-84 COLUMBIA GORGE -> MULTNOMAH FALLS -> BIG PORTLAND, OR
  // ============================================================================
  const pdx = new THREE.Group();
  const px = PORTLAND_CENTER.x;
  const pz = PORTLAND_CENTER.z;

  // Massive emerald Pacific Northwest ground slab (2150 x 1540)
  const pdxGround = new THREE.Mesh(
    new THREE.PlaneGeometry(2150, 1540),
    new THREE.MeshStandardMaterial({ color: 0x2f5d3a, roughness: 0.94 })
  );
  pdxGround.rotation.x = -Math.PI / 2;
  pdxGround.position.set(px + 220, -0.05, pz);
  pdxGround.receiveShadow = true;
  pdx.add(pdxGround);

  // Extended I-84 Gorge Highway (ends cleanly at return tunnel)
  const i84 = new THREE.Mesh(new THREE.BoxGeometry(1460, 0.22, 28), hwyMat);
  i84.position.set(px + 160, 0.01, pz);
  i84.receiveShadow = true;
  pdx.add(i84);

  // Full 5x5 Portland Street Grid (Westside Downtown + Eastside Hawthorne/Alberta/Lloyd)!
  for (const dx of [-380, -190, 0, 190, 380]) {
    const ave = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 880), hwyMat);
    ave.position.set(px + dx, 0.01, pz);
    ave.receiveShadow = true;
    pdx.add(ave);
  }
  for (const dz of [-360, -180, 180, 360]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(960, 0.19, 18), hwyMat);
    st.position.set(px, 0.01, pz + dz);
    st.receiveShadow = true;
    pdx.add(st);
  }
  addStreetLampRow(pdx, px - 440, px + 780, pz - 16, 56, nightLights, [-380, -190, 0, 190, 380].map((d) => px + d));

  // Wide Willamette River cutting north-south through Portland
  const willamette = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 1180),
    new THREE.MeshStandardMaterial({ color: 0x165b73, roughness: 0.22, metalness: 0.25 })
  );
  willamette.rotation.x = -Math.PI / 2;
  willamette.position.set(px + 30, 0.04, pz);
  pdx.add(willamette);

  // 3 Iconic Portland Bridges spanning the Willamette!
  const bridgeTeal = new THREE.MeshStandardMaterial({ color: 0x2f7d6e, metalness: 0.55, roughness: 0.4 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.45 });
  // 1) St. Johns Gothic Bridge (center — towers set cleanly outside I-84 roadway!)
  const deckMain = new THREE.Mesh(new THREE.BoxGeometry(96, 1.4, 28), hwyMat);
  deckMain.position.set(px + 30, 1.1, pz);
  pdx.add(deckMain);
  for (const tx of [-14, 74]) {
    for (const tz of [-17.4, 17.4]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 48, 3.4), bridgeTeal);
      tower.position.set(px + tx, 24, pz + tz);
      pdx.add(tower);
      STATIC_COLLIDERS.push({ minX: px + tx - 1.8, maxX: px + tx + 1.8, minZ: pz + tz - 1.8, maxZ: pz + tz + 1.8, height: 48 });
    }
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.8, 38.4), bridgeTeal);
    archTop.position.set(px + tx, 44, pz);
    const archMid = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 36.4), bridgeTeal);
    archMid.position.set(px + tx, 24, pz);
    pdx.add(archTop, archMid);
  }
  // 2) Broadway Bridge (north — clean open deck with low curb rails, no red wall)
  const deckNorth = new THREE.Mesh(new THREE.BoxGeometry(96, 1.2, 20), hwyMat);
  deckNorth.position.set(px + 30, 1.0, pz - 180);
  const railN1 = new THREE.Mesh(new THREE.BoxGeometry(96, 0.9, 0.5), railMat);
  railN1.position.set(px + 30, 2.0, pz - 190.2);
  const railN2 = new THREE.Mesh(new THREE.BoxGeometry(96, 0.9, 0.5), railMat);
  railN2.position.set(px + 30, 2.0, pz - 169.8);
  pdx.add(deckNorth, railN1, railN2);
  // 3) Hawthorne Bridge (south — clean open deck with low curb rails, no yellow wall)
  const deckSouth = new THREE.Mesh(new THREE.BoxGeometry(96, 1.2, 20), hwyMat);
  deckSouth.position.set(px + 30, 1.0, pz + 180);
  const railS1 = new THREE.Mesh(new THREE.BoxGeometry(96, 0.9, 0.5), railMat);
  railS1.position.set(px + 30, 2.0, pz + 169.8);
  const railS2 = new THREE.Mesh(new THREE.BoxGeometry(96, 0.9, 0.5), railMat);
  railS2.position.set(px + 30, 2.0, pz + 190.2);
  pdx.add(deckSouth, railS1, railS2);

  // Towering Columbia Gorge Basalt Cliffs & Dense Douglas Fir Forest (kept cleanly east of Ave 380!)
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 });
  for (let i = 0; i < 9; i++) {
    const cx = px + 455 + i * 56;
    const ch = 82 + (i % 3) * 20;
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(70, ch, 46), cliffMat);
    cliff.position.set(cx, 38, pz - 104);
    pdx.add(cliff);
    STATIC_COLLIDERS.push({ minX: cx - 35, maxX: cx + 35, minZ: pz - 127, maxZ: pz - 81, height: ch });
  }
  for (let i = 0; i < 95; i++) {
    const tx = px + 425 + (i % 15) * 32;
    const tz = pz + (i < 48 ? -52 - Math.floor(i / 15) * 20 : 52 + Math.floor((i - 48) / 15) * 28);
    addPineTree(pdx, tx, tz, 0.95 + (i % 3) * 0.3);
  }
  // West Hills Forest behind Washington Park
  for (let i = 0; i < 36; i++) {
    const tx = px - 490 - (i % 6) * 28;
    const tz = pz - 320 + Math.floor(i / 6) * 120 + (i % 3) * 22;
    addPineTree(pdx, tx, tz, 1.1 + (i % 2) * 0.35);
  }

  // ANIMATED MULTNOMAH FALLS plunging right beside the I-84 Gorge Rest Stop!
  const fallsMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.88 });
  const fallsUpper = new THREE.Mesh(new THREE.PlaneGeometry(13, 66), fallsMat);
  fallsUpper.position.set(PORTLAND_REST_STOP.x + 2, 33, PORTLAND_REST_STOP.z - 28);
  const fallsMist = new THREE.Mesh(
    new THREE.CircleGeometry(16, 20),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.56 })
  );
  fallsMist.rotation.x = -Math.PI / 2;
  fallsMist.position.set(PORTLAND_REST_STOP.x + 2, 0.25, PORTLAND_REST_STOP.z - 24);
  const benson = new THREE.Mesh(new THREE.BoxGeometry(22, 1.4, 2.8), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }));
  benson.position.set(PORTLAND_REST_STOP.x + 2, 18, PORTLAND_REST_STOP.z - 26.5);
  pdx.add(fallsUpper, fallsMist, benson);
  waterfallAnimators.push((elapsed) => {
    fallsUpper.scale.x = 0.96 + Math.sin(elapsed * 8.0) * 0.05;
    fallsMist.scale.setScalar(0.95 + Math.sin(elapsed * 5.0) * 0.08);
  });

  // Mt. Hood & Cascade Peaks towering behind Portland (pushed cleanly clear of city roads!)
  addSnowPeak(pdx, px + 700, pz + 620, 240, 340, 0x475569);
  addSnowPeak(pdx, px + 260, pz + 660, 175, 210, 0x334155);
  addSnowPeak(pdx, px - 700, pz + 560, 140, 155, 0x3f4e4f);

  // I-84 Columbia Gorge Rest Stop
  addRestStop(pdx, PORTLAND_REST_STOP.x, PORTLAND_REST_STOP.z, 'COLUMBIA GORGE REST', 'MULTNOMAH FALLS · FUEL', 0x0f766e, nightLights);

  // Parks
  addParkPatch(pdx, px - 280, pz - 85, 130, 110, 0x166534); // Rose Garden / Washington Park
  addParkPatch(pdx, px + 280, pz + 270, 120, 100, 0x166534); // Laurelhurst Park

  // Expanded Portland Skyline & Districts (20+ enterable buildings!)
  addRegionBuilding(pdx, 'US Bancorp Tower (Big Pink)', px - 96, pz - 92, 34, 72, 30, 0xfbcfe8, 0xdb2777, 'BIG PINK TOWER', nightLights);
  addRegionBuilding(pdx, 'Wells Fargo Center PDX', px - 142, pz - 260, 28, 60, 24, 0xdbeafe, 0x1d4ed8, 'WELLS FARGO PDX', nightLights);
  addRegionBuilding(pdx, 'Moda Center', px + 250, pz - 120, 58, 20, 44, 0x1e293b, 0xef4444, 'MODA CENTER', nightLights);
  addRegionBuilding(pdx, "Powell's City of Books", px - 96, pz + 88, 42, 16, 30, 0xfef3c7, 0xd97706, "POWELL'S BOOKS", nightLights);
  addRegionBuilding(pdx, 'Voodoo Doughnut', px - 260, pz + 68, 24, 9, 18, 0xf472b6, 0xbe185d, 'VOODOO DOUGHNUT', nightLights);
  addRegionBuilding(pdx, 'Hawthorne Food Carts', px + 235, pz + 86, 38, 7.5, 24, 0x0f766e, 0xf59e0b, 'FOOD CART POD', nightLights);
  addRegionBuilding(pdx, 'New Seasons Grocery PDX', px + 305, pz + 86, 38, 9.5, 26, 0xecfdf5, 0x16a34a, 'NEW SEASONS', nightLights);
  addRegionBuilding(pdx, 'Pioneer Courthouse Square', px - 260, pz - 82, 32, 10, 24, 0xd97706, 0x991b1b, 'PIONEER SQUARE', nightLights);
  addRegionBuilding(pdx, 'OMSI Science Museum', px + 240, pz + 260, 44, 14, 28, 0x334155, 0x06b6d4, 'OMSI MUSEUM', nightLights);
  addRegionBuilding(pdx, 'Lloyd Center Mall', px + 295, pz - 255, 62, 13, 34, 0xf8fafc, 0x0ea5e9, 'LLOYD CENTER', nightLights);
  addRegionBuilding(pdx, 'Alberta Arts Market', px + 145, pz - 265, 34, 10, 22, 0xfef08a, 0x9333ea, 'ALBERTA ARTS', nightLights);
  addRegionBuilding(pdx, 'Oregon Zoo & Rose Garden', px - 420, pz - 80, 40, 11, 28, 0x14532d, 0xf43f5e, 'OREGON ZOO', nightLights);
  addRegionBuilding(pdx, 'OHSU Medical Center', px - 420, pz + 95, 42, 22, 28, 0xf1f5f9, 0x0284c7, 'OHSU HOSPITAL', nightLights);
  addRegionBuilding(pdx, 'Grand Central Bowling PDX', px + 315, pz + 265, 34, 9.5, 24, 0x1e1b4b, 0xec4899, 'GRAND CENTRAL', nightLights);
  addRegionBuilding(pdx, 'Stumptown Coffee PDX', px - 96, pz + 150, 24, 8, 16, 0x1f2937, 0xd97706, 'STUMPTOWN', nightLights);
  addRegionBuilding(pdx, 'Pearl District Loft House', px - 280, pz - 260, 28, 11, 22, 0x334155, 0xa855f7, 'PEARL LOFT HOUSE', nightLights);
  addRegionBuilding(pdx, 'Laurelhurst Craftsman House', px + 412, pz + 260, 24, 9, 18, 0x7c2d12, 0x10b981, 'LAURELHURST', nightLights);
  addRegionBuilding(pdx, 'Mississippi Ave Vinyl Shop', px + 145, pz + 160, 26, 9, 18, 0x312e81, 0xf59e0b, 'VINYL LOUNGE', nightLights);
  addRegionBuilding(pdx, 'Burnside Skate Plaza', px - 96, pz - 150, 34, 6.5, 20, 0x475569, 0xf97316, 'BURNSIDE SKATE', nightLights);
  addRegionBuilding(pdx, 'Portland Airport (PDX)', px - 240, pz + 275, 52, 13, 30, 0xe2e8f0, 0x0f766e, 'PDX AIRPORT', nightLights);

  // Expanded PDX Runway
  const pdxRunway = new THREE.Mesh(new THREE.BoxGeometry(340, 0.22, 36), new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.9 }));
  pdxRunway.position.set(px - 220, 0.03, pz + 325);
  pdx.add(pdxRunway);

  // Portland Welcome Gantry
  const pdxGant = new THREE.Mesh(
    new THREE.BoxGeometry(28, 5.5, 0.6),
    new THREE.MeshStandardMaterial({ map: createSignTexture('WELCOME TO PORTLAND', 'I-84 · KEEP IT WEIRD · OREGON', '#0f766e', '#fde68a') })
  );
  pdxGant.position.set(px + 430, 10.5, pz);
  pdxGant.rotation.y = Math.PI / 2;
  pdx.add(pdxGant);

  // Perimeter Jersey barriers enclosing Portland with an open I-84 East highway exit back to Tri-Cities
  addRegionPerimeterBarriers(
    pdx,
    px - PORTLAND_CENTER.halfW,
    -2000,
    pz - PORTLAND_CENTER.halfD,
    pz + PORTLAND_CENTER.halfD,
    pz,
    22,
    'I-84 EAST -> TRI-CITIES',
    'OPEN HIGHWAY · DRIVE THROUGH',
    0x0f766e,
    nightLights,
    0x2f4d35
  );

  scene.add(pdx);

  return { yakimaGroup: yak, portlandGroup: pdx, waterfallAnimators, nightLights };
}
