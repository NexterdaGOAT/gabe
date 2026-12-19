import * as THREE from 'three';
import type { CapStyle, VehicleKind } from './types';
import type { ProceduralTexturePack } from './textures';

export interface VehicleRig {
  root: THREE.Group;
  body: THREE.Group;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  trailer?: THREE.Group;
  trailerWheels?: THREE.Object3D[];
  propeller?: THREE.Object3D;
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  lightbarRed?: THREE.Mesh;
  lightbarBlue?: THREE.Mesh;
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  length: number;
  width: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  displayName: string;
  mass: number;
  isAircraft: boolean;
}

const WHEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.9, metalness: 0.04 });
const RIM_MAT = new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.2, metalness: 0.92 });
const GOLD_METAL_MAT = new THREE.MeshStandardMaterial({ color: 0xd4a644, roughness: 0.25, metalness: 0.9 });
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.14, metalness: 0.96 });
const CALIPER_MAT = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.4 });
const GLASS_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x15222d,
  roughness: 0.06,
  metalness: 0.28,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
});
const DARK_TRIM = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.62, metalness: 0.3 });
const CARBON_MAT = new THREE.MeshStandardMaterial({ color: 0x191d22, roughness: 0.38, metalness: 0.52 });
const AMBER_LIGHT_MAT = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  emissive: 0xd97706,
  emissiveIntensity: 1.05,
});
const WHITE_LIGHT_MAT = new THREE.MeshStandardMaterial({
  color: 0xfffbeb,
  emissive: 0xffe4a1,
  emissiveIntensity: 1.0,
});
const RED_GLOW_MAT = new THREE.MeshStandardMaterial({
  color: 0xef4444,
  emissive: 0xdc2626,
  emissiveIntensity: 0.95,
});

function makeWheel(radius: number, width: number, sportCaliper = false): THREE.Group {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), WHEEL_MAT);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;

  // Inner barrel / dish
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.02, 14),
    DARK_TRIM
  );
  barrel.rotation.z = Math.PI / 2;

  // Outer alloy lip ring
  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.62, radius * 0.045, 6, 16),
    RIM_MAT
  );
  lip.rotation.y = Math.PI / 2;
  lip.position.x = width * 0.49;

  const lipIn = lip.clone();
  lipIn.position.x = -width * 0.49;

  // 5-spoke star pattern on outer face
  const spokeGeo = new THREE.BoxGeometry(0.045, radius * 0.92, radius * 0.14);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, RIM_MAT);
    spoke.rotation.x = a;
    spoke.position.x = width * 0.48;
    g.add(spoke);
  }

  // Center lug hub cap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.19, radius * 0.22, width + 0.08, 10),
    CHROME_MAT
  );
  hub.rotation.z = Math.PI / 2;

  if (sportCaliper) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width * 0.4, 14),
      CHROME_MAT
    );
    disc.rotation.z = Math.PI / 2;
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.44, radius * 0.28, radius * 0.18),
      CALIPER_MAT
    );
    caliper.position.set(0, radius * 0.22, -radius * 0.3);
    g.add(disc, caliper);
  }

  g.add(tire, barrel, lip, lipIn, hub);
  return g;
}

function addShadowPlane(parent: THREE.Object3D, w: number, l: number, tex: THREE.Texture) {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.48, l * 1.34),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  parent.add(shadow);
}

function addSideMirrors(parent: THREE.Object3D, xOff: number, y: number, z: number, mat: THREE.Material) {
  for (const side of [-1, 1]) {
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), DARK_TRIM);
    stem.position.set(side * (xOff - 0.06), y, z);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.18), mat);
    housing.position.set(side * (xOff + 0.08), y + 0.02, z);
    parent.add(stem, housing);
  }
}

function addExhaustPair(parent: THREE.Object3D, xOff: number, y: number, z: number, radius = 0.09) {
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, 0.36, 10), CHROME_MAT);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * xOff, y, z);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, 0.38, 10), WHEEL_MAT);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(side * xOff, y, z + 0.02);
    parent.add(pipe, tip);
  }
}

export function createVehicleRig(
  kind: VehicleKind,
  colorHex: number,
  textures: ProceduralTexturePack,
  trailerVariant = 0
): VehicleRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  const headlights: THREE.Mesh[] = [];
  const taillights: THREE.Mesh[] = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.24,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const paintMaterials = [paintMat];

  const headMat = WHITE_LIGHT_MAT.clone();
  const tailMat = RED_GLOW_MAT.clone();

  if (kind === 'hypercar') {
    // Detailed GTA 6 Leonida GT-X Hypercar
    addShadowPlane(body, 2.3, 5.1, textures.contactShadow);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.44, 4.92), paintMat);
    lower.position.set(0, 0.52, 0);
    lower.castShadow = true;

    // Sloped front hood & aero vent
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 1.55), paintMat);
    hood.position.set(0, 0.78, -1.55);
    hood.rotation.x = 0.14;
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.52), CARBON_MAT);
    hoodVent.position.set(0, 0.85, -1.62);
    hoodVent.rotation.x = 0.14;

    // Carbon side skirts & rear diffuser
    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 2.4), CARBON_MAT);
      skirt.position.set(side * 1.12, 0.34, 0.05);
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.85), CARBON_MAT);
      intake.position.set(side * 1.1, 0.62, 0.72);
      const fenderF = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 1.1), paintMat);
      fenderF.position.set(side * 1.0, 0.76, -1.48);
      const fenderR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 1.25), paintMat);
      fenderR.position.set(side * 1.02, 0.82, 1.52);
      body.add(skirt, intake, fenderF, fenderR);
    }

    // Wraparound cockpit dome & pillars
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.44, 2.05), GLASS_MAT);
    cabin.position.set(0, 0.96, 0.06);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.1, 1.25), CARBON_MAT);
    roof.position.set(0, 1.21, 0.12);
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.65), CARBON_MAT);
    scoop.position.set(0, 1.27, 0.48);

    // Engine louvers visible on rear deck
    const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.18, 1.35), CARBON_MAT);
    rearDeck.position.set(0, 0.84, 1.72);
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 0.12), DARK_TRIM);
      slat.position.set(0, 0.95, 1.3 + i * 0.24);
      body.add(slat);
    }

    // Swan-neck carbon rear GT wing & front aero splitter with endplates
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.08, 0.44), CARBON_MAT);
    wing.position.set(0, 1.34, 2.32);
    const wingStrutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.26), DARK_TRIM);
    wingStrutL.position.set(-0.68, 1.08, 2.2);
    const wingStrutR = wingStrutL.clone();
    wingStrutR.position.x = 0.68;
    const endL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.5), paintMat);
    endL.position.set(-1.17, 1.32, 2.32);
    const endR = endL.clone();
    endR.position.x = 1.17;

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.09, 0.52), CARBON_MAT);
    splitter.position.set(0, 0.28, -2.42);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 0.24), CARBON_MAT);
    diffuser.position.set(0, 0.34, 2.48);
    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.32), DARK_TRIM);
      fin.position.set(i * 0.32, 0.34, 2.48);
      body.add(fin);
    }

    body.add(lower, hood, hoodVent, cabin, roof, scoop, rearDeck, wing, wingStrutL, wingStrutR, endL, endR, splitter, diffuser);
    addSideMirrors(body, 0.94, 0.92, -0.58, CARBON_MAT);
    addExhaustPair(body, 0.42, 0.44, 2.42, 0.085);
    addExhaustPair(body, 0.2, 0.44, 2.42, 0.075);

    // Aggressive LED strip headlights & full-width tail lightbar
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.14), headMat);
      hl.position.set(side * 0.74, 0.62, -2.45);
      hl.rotation.y = side * -0.14;
      body.add(hl);
      headlights.push(hl);
    }
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.08, 0.12), tailMat);
    tailBar.position.set(0, 0.74, 2.48);
    body.add(tailBar);
    taillights.push(tailBar);

    const wr = 0.41;
    for (const side of [-1, 1]) {
      const fp = new THREE.Group();
      fp.position.set(side * 1.05, wr, -1.54);
      const fw = makeWheel(wr, 0.32, true);
      fp.add(fw);
      body.add(fp);
      frontWheelPivots.push(fp);
      wheels.push(fw);

      const rw = makeWheel(wr + 0.02, 0.38, true);
      rw.position.set(side * 1.06, wr + 0.02, 1.52);
      body.add(rw);
      wheels.push(rw);
    }

    return {
      root,
      body,
      paintMaterials,
      wheels,
      frontWheelPivots,
      headlights,
      taillights,
      length: 4.95,
      width: 2.28,
      maxSpeed: 60,
      accel: 42,
      turnRate: 2.65,
      displayName: 'Leonida GT-X Hypercar',
      mass: 1.25,
      isAircraft: false,
    };
  }

  if (kind === 'muscle') {
    // Detailed American V8 Muscle Car with Exposed Chrome Supercharger
    addShadowPlane(body, 2.2, 5.1, textures.contactShadow);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.68, 4.94), paintMat);
    chassis.position.set(0, 0.68, 0);
    chassis.castShadow = true;

    // Chrome supercharger blower sticking out of the hood
    const blowerBlock = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.92), CHROME_MAT);
    blowerBlock.position.set(0, 1.18, -1.42);
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.72), DARK_TRIM);
    scoop.position.set(0, 1.41, -1.48);
    for (const side of [-0.15, 0, 0.15]) {
      const butterfly = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 8), CALIPER_MAT);
      butterfly.rotation.x = Math.PI / 2;
      butterfly.position.set(side, 1.41, -1.85);
      body.add(butterfly);
    }

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 2.02), GLASS_MAT);
    cabin.position.set(0, 1.28, 0.24);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 1.56), paintMat);
    roof.position.set(0, 1.6, 0.24);

    // Twin racing stripes
    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.9), stripeMat);
    stripeL.position.set(-0.22, 1.03, 0);
    const stripeR = stripeL.clone();
    stripeR.position.x = 0.22;

    // Ducktail spoiler & chrome bumpers
    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.22, 0.18), DARK_TRIM);
    ducktail.position.set(0, 1.12, 2.38);
    ducktail.rotation.x = -0.3;
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.22, 0.26), CHROME_MAT);
    bumperF.position.set(0, 0.54, -2.52);
    const bumperR = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.22, 0.24), CHROME_MAT);
    bumperR.position.set(0, 0.56, 2.52);

    // Front blacked-out grille & chrome trim slats
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.34, 0.12), DARK_TRIM);
    grille.position.set(0, 0.78, -2.47);
    const chin = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.1, 0.36), CARBON_MAT);
    chin.position.set(0, 0.36, -2.48);

    // Chrome side exhaust pipes
    for (const side of [-1, 1]) {
      const sidePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.1, 8), CHROME_MAT);
      sidePipe.rotation.x = Math.PI / 2;
      sidePipe.position.set(side * 1.1, 0.38, 0.15);
      // Rear window louver panels
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.58), DARK_TRIM);
      louver.position.set(side * 0.9, 1.28, 0.92);
      body.add(sidePipe, louver);
    }

    body.add(chassis, blowerBlock, scoop, cabin, roof, stripeL, stripeR, ducktail, bumperF, bumperR, grille, chin);
    addSideMirrors(body, 1.0, 1.08, -0.5, CHROME_MAT);
    addExhaustPair(body, 0.65, 0.42, 2.48, 0.09);

    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), headMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(side * 0.74, 0.78, -2.48);
      const hlRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 12), CHROME_MAT);
      hlRing.position.set(side * 0.74, 0.78, -2.53);
      body.add(hl, hlRing);
      headlights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.12), tailMat);
      tl.position.set(side * 0.68, 0.8, 2.48);
      body.add(tl);
      taillights.push(tl);
    }

    const wr = 0.43;
    for (const side of [-1, 1]) {
      const fp = new THREE.Group();
      fp.position.set(side * 1.02, wr, -1.55);
      const fw = makeWheel(wr, 0.3, true);
      fp.add(fw);
      body.add(fp);
      frontWheelPivots.push(fp);
      wheels.push(fw);

      const rw = makeWheel(wr + 0.03, 0.38, true);
      rw.position.set(side * 1.03, wr + 0.03, 1.5);
      body.add(rw);
      wheels.push(rw);
    }

    return {
      root,
      body,
      paintMaterials,
      wheels,
      frontWheelPivots,
      headlights,
      taillights,
      length: 5.05,
      width: 2.2,
      maxSpeed: 51,
      accel: 35,
      turnRate: 2.3,
      displayName: 'Basin Dominator V8',
      mass: 1.55,
      isAircraft: false,
    };
  }

  if (kind === 'suv') {
    // Detailed Boxy Luxury G-Class SUV
    addShadowPlane(body, 2.35, 5.25, textures.contactShadow);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.18, 1.12, 5.0), paintMat);
    lower.position.set(0, 1.06, 0);
    lower.castShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.92, 3.3), paintMat);
    upper.position.set(0, 2.0, 0.65);
    upper.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.68, 2.9), GLASS_MAT);
    glass.position.set(0, 1.98, 0.65);

    // Wide fender flares & side running boards
    for (const side of [-1, 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 2.55), CHROME_MAT);
      board.position.set(side * 1.14, 0.56, 0.0);
      const flareF = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 1.18), DARK_TRIM);
      flareF.position.set(side * 1.12, 0.86, -1.65);
      const flareR = flareF.clone();
      flareR.position.z = 1.62;
      // Side exit dual exhaust under doors
      const sidePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), CHROME_MAT);
      sidePipe.rotation.z = Math.PI / 2;
      sidePipe.position.set(side * 1.15, 0.48, 0.55);
      // Hood turn signal pods
      const hoodSignal = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), AMBER_LIGHT_MAT);
      hoodSignal.position.set(side * 0.92, 1.66, -2.05);
      body.add(board, flareF, flareR, sidePipe, hoodSignal);
    }

    // Rear spare wheel inside hard chrome-ring cover
    const spareTire = makeWheel(0.42, 0.28);
    spareTire.rotation.y = Math.PI / 2;
    spareTire.position.set(0, 1.48, 2.62);
    const spareRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16), CHROME_MAT);
    spareRing.position.set(0, 1.48, 2.74);

    // Bull bar & chrome grille slats
    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.58, 0.26), DARK_TRIM);
    bullBar.position.set(0, 0.96, -2.64);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.54, 0.12), DARK_TRIM);
    grille.position.set(0, 1.12, -2.52);
    for (let i = -2; i <= 2; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.14), CHROME_MAT);
      slat.position.set(i * 0.26, 1.12, -2.54);
      body.add(slat);
    }

    // Roof expedition rack + front LED lightbar
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 2.8), DARK_TRIM);
    roofRack.position.set(0, 2.54, 0.65);
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 0.14), headMat);
    ledBar.position.set(0, 2.58, -0.78);

    body.add(lower, upper, glass, spareTire, spareRing, bullBar, grille, roofRack, ledBar);
    addSideMirrors(body, 1.08, 1.72, -0.78, paintMat);

    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12), headMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(side * 0.86, 1.15, -2.53);
      const hlRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 6, 12), CHROME_MAT);
      hlRing.position.set(side * 0.86, 1.15, -2.58);
      body.add(hl, hlRing);
      headlights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.12), tailMat);
      tl.position.set(side * 0.84, 1.18, 2.52);
      body.add(tl);
      taillights.push(tl);
    }

    const wr = 0.51;
    for (const side of [-1, 1]) {
      const fp = new THREE.Group();
      fp.position.set(side * 1.06, wr, -1.65);
      const fw = makeWheel(wr, 0.34, true);
      fp.add(fw);
      body.add(fp);
      frontWheelPivots.push(fp);
      wheels.push(fw);

      const rw = makeWheel(wr, 0.34, true);
      rw.position.set(side * 1.06, wr, 1.62);
      body.add(rw);
      wheels.push(rw);
    }

    return {
      root,
      body,
      paintMaterials,
      wheels,
      frontWheelPivots,
      headlights,
      taillights,
      length: 5.15,
      width: 2.3,
      maxSpeed: 44,
      accel: 29,
      turnRate: 2.05,
      displayName: 'Columbia G-Class SUV',
      mass: 2.5,
      isAircraft: false,
    };
  }

  if (kind === 'bike') {
    // Detailed Hanford R1 Superbike
    addShadowPlane(body, 0.95, 2.55, textures.contactShadow);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 1.48), DARK_TRIM);
    frame.position.set(0, 0.78, 0.02);
    frame.castShadow = true;

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.68), paintMat);
    tank.position.set(0, 1.12, -0.22);
    tank.rotation.x = 0.16;

    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.76), paintMat);
    fairing.position.set(0, 1.08, -0.78);
    fairing.rotation.x = 0.28;

    const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.62), paintMat);
    tailCowl.position.set(0, 1.16, 0.72);
    tailCowl.rotation.x = -0.22;

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.34), GLASS_MAT);
    screen.position.set(0, 1.38, -0.78);
    screen.rotation.x = 0.42;

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.88, 8), CHROME_MAT);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.24, -0.56);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.64), WHEEL_MAT);
    seat.position.set(0, 1.02, 0.24);

    // Upside-down gold front forks + exhaust muffler + swingarm
    for (const side of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.82, 8), GOLD_METAL_MAT);
      fork.position.set(side * 0.14, 0.72, -0.82);
      fork.rotation.x = -0.35;
      const swingArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.72), CHROME_MAT);
      swingArm.position.set(side * 0.14, 0.42, 0.52);
      body.add(fork, swingArm);
    }

    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.68, 10), CHROME_MAT);
    muffler.rotation.x = Math.PI / 2 - 0.25;
    muffler.position.set(0.24, 0.62, 0.68);
    const mufflerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), CARBON_MAT);
    mufflerTip.rotation.x = Math.PI / 2 - 0.25;
    mufflerTip.position.set(0.24, 0.7, 1.0);

    body.add(frame, tank, fairing, tailCowl, screen, handlebar, seat, muffler, mufflerTip);
    addSideMirrors(body, 0.26, 1.38, -0.82, DARK_TRIM);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.12), headMat);
    hl.position.set(0, 1.1, -1.16);
    body.add(hl);
    headlights.push(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.12), tailMat);
    tl.position.set(0, 1.12, 1.04);
    body.add(tl);
    taillights.push(tl);

    const wr = 0.37;
    const fp = new THREE.Group();
    fp.position.set(0, wr, -0.94);
    const fw = makeWheel(wr, 0.18, true);
    fp.add(fw);
    body.add(fp);
    frontWheelPivots.push(fp);
    wheels.push(fw);

    const rw = makeWheel(wr + 0.01, 0.24, true);
    rw.position.set(0, wr + 0.01, 0.86);
    body.add(rw);
    wheels.push(rw);

    return {
      root,
      body,
      paintMaterials,
      wheels,
      frontWheelPivots,
      headlights,
      taillights,
      length: 2.35,
      width: 0.96,
      maxSpeed: 56,
      accel: 44,
      turnRate: 3.1,
      displayName: 'Hanford R1 Superbike',
      mass: 0.6,
      isAircraft: false,
    };
  }

  if (kind === 'plane') {
    // Detailed Cessna-style Tri-Cities Prop Plane
    const whitePaint = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f0, roughness: 0.26, metalness: 0.22, clearcoat: 0.85 });
    paintMaterials.push(whitePaint);

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.72, 7.6), whitePaint);
    fuselage.position.set(0, 1.9, 0.2);
    fuselage.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.28, 7.65), paintMat);
    stripe.position.set(0, 1.65, 0.2);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.38, 1.9), paintMat);
    nose.position.set(0, 1.78, -4.4);
    nose.castShadow = true;
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.14), DARK_TRIM);
    intake.position.set(0, 1.48, -5.34);
    const tailBoom = new THREE.Mesh(new THREE.ConeGeometry(0.96, 4.5, 4), whitePaint);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.rotation.y = Math.PI / 4;
    tailBoom.position.set(0, 2.0, 5.8);
    body.add(fuselage, stripe, nose, intake, tailBoom);

    // High main wings + diagonal struts + navigation lights
    const wing = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.28, 2.2), paintMat);
    wing.position.set(0, 2.95, -0.6);
    wing.castShadow = true;
    for (const side of [-1, 1]) {
      const wingStrut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.12), CHROME_MAT);
      wingStrut.position.set(side * 2.2, 2.0, -0.6);
      wingStrut.rotation.z = side * 0.92;
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 1.3), GLASS_MAT);
      sideWin.position.set(side * 0.9, 2.2, -0.2);
      body.add(wingStrut, sideWin);
    }
    const wingTipL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), RED_GLOW_MAT);
    wingTipL.position.set(-6.7, 2.95, -0.6);
    const wingTipR = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.5 })
    );
    wingTipR.position.set(6.7, 2.95, -0.6);
    body.add(wing, wingTipL, wingTipR);

    // Tail stabilizers & beacon
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.18, 1.25), paintMat);
    hTail.position.set(0, 2.15, 7.2);
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.55, 1.85), paintMat);
    vTail.position.set(0, 3.25, 7.1);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), RED_GLOW_MAT);
    beacon.position.set(0, 4.58, 7.1);
    body.add(hTail, vTail, beacon);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.96, 1.85), GLASS_MAT);
    windshield.position.set(0, 2.42, -1.65);
    windshield.rotation.x = -0.35;
    body.add(windshield);

    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 0.16), DARK_TRIM);
      strut.position.set(side * 1.25, 0.9, -0.4);
      strut.rotation.z = side * 0.45;
      const w = makeWheel(0.42, 0.24);
      w.position.set(side * 1.5, 0.42, -0.4);
      body.add(strut, w);
      wheels.push(w);
    }
    const noseGear = makeWheel(0.32, 0.2);
    noseGear.position.set(0, 0.32, -3.5);
    body.add(noseGear);
    wheels.push(noseGear);

    const prop = new THREE.Group();
    prop.position.set(0, 1.78, -5.52);
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 12), CHROME_MAT);
    hub.rotation.x = -Math.PI / 2;
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 0.08), DARK_TRIM);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.08), DARK_TRIM);
    const tip1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.25, 0.09), AMBER_LIGHT_MAT);
    tip1.position.x = 1.6;
    const tip2 = tip1.clone();
    tip2.position.x = -1.6;
    prop.add(hub, blade1, blade2, tip1, tip2);
    body.add(prop);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), headMat);
    hl.position.set(0, 1.2, -5.3);
    body.add(hl);
    headlights.push(hl);

    return {
      root,
      body,
      paintMaterials,
      wheels,
      frontWheelPivots,
      propeller: prop,
      headlights,
      taillights,
      length: 10,
      width: 6.5,
      maxSpeed: 68,
      accel: 32,
      turnRate: 1.5,
      displayName: 'Columbia Prop Plane',
      mass: 2.2,
      isAircraft: true,
    };
  }

  if (kind === 'helicopter') {
    // Detailed Bell-style Police / Utility Chopper
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.34, 2.0, 4.45), paintMat);
    fuselage.position.set(0, 2.1, -0.4);
    fuselage.castShadow = true;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 12), GLASS_MAT);
    nose.scale.set(0.95, 0.85, 1.18);
    nose.position.set(0, 2.05, -2.55);
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 6.2), paintMat);
    tailBoom.position.set(0, 2.25, 4.6);
    tailBoom.castShadow = true;
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.65), paintMat);
    hStab.position.set(0, 2.25, 6.0);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.05, 1.12), paintMat);
    fin.position.set(0, 2.9, 7.6);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), RED_GLOW_MAT);
    beacon.position.set(0, 3.98, 7.6);

    // Side engine cowling & exhaust pipes
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.72, 2.5), DARK_TRIM);
    cowl.position.set(0, 3.3, 0.1);
    for (const side of [-1, 1]) {
      const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.7, 8), CHROME_MAT);
      exh.rotation.x = Math.PI / 2;
      exh.position.set(side * 0.7, 3.3, 1.45);
      const sideDoorWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 1.65), GLASS_MAT);
      sideDoorWin.position.set(side * 1.18, 2.22, -0.55);
      body.add(exh, sideDoorWin);
    }

    body.add(fuselage, nose, tailBoom, hStab, fin, beacon, cowl);

    for (const side of [-1, 1]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.4, 8), DARK_TRIM);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(side * 1.45, 0.25, -0.2);
      const strutF = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), DARK_TRIM);
      strutF.position.set(side * 1.2, 0.82, -1.3);
      strutF.rotation.z = side * 0.3;
      const strutR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), DARK_TRIM);
      strutR.position.set(side * 1.2, 0.82, 0.9);
      strutR.rotation.z = side * 0.3;
      body.add(skid, strutF, strutR);
    }

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 3.9, -0.2);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.9, 10), CHROME_MAT);
    mast.position.y = -0.35;
    const swash = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.18, 12), DARK_TRIM);
    swash.position.y = -0.15;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.08, 0.44), DARK_TRIM);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 11.6), DARK_TRIM);
    mainRotor.add(mast, swash, b1, b2);
    body.add(mainRotor);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.32, 2.75, 7.6);
    const tb1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.22), DARK_TRIM);
    const tb2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 2.3), DARK_TRIM);
    tailRotor.add(tb1, tb2);
    body.add(tailRotor);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), headMat);
    hl.position.set(0, 1.15, -3.1);
    body.add(hl);
    headlights.push(hl);

    return {
      root,
      body,
      paintMaterials,
      wheels,
      frontWheelPivots,
      mainRotor,
      tailRotor,
      headlights,
      taillights,
      length: 8.5,
      width: 4.5,
      maxSpeed: 54,
      accel: 28,
      turnRate: 2.1,
      displayName: 'Tri-Cities Chopper',
      mass: 2.5,
      isAircraft: true,
    };
  }

  if (kind === 'semi') {
    // Heavily Detailed Highway 395 Freightliner Semi + 53ft Trailer
    addShadowPlane(body, 2.85, 8.7, textures.contactShadow);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.55, 8.2), DARK_TRIM);
    chassis.position.set(0, 0.85, 0);
    chassis.castShadow = true;
    const fifthWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.22, 12), DARK_TRIM);
    fifthWheel.position.set(0, 1.2, 3.05);
    body.add(chassis, fifthWheel);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.38, 3.0), paintMat);
    hood.position.set(0, 1.75, -2.55);
    hood.castShadow = true;
    const hoodTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 2.65), CHROME_MAT);
    hoodTrim.position.set(0, 2.45, -2.55);
    body.add(hood, hoodTrim);

    // Tall chrome slatted grille + heavy Texas bumper
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.25, 0.18), CHROME_MAT);
    grille.position.set(0, 1.72, -4.08);
    for (let i = -3; i <= 3; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.22), DARK_TRIM);
      slat.position.set(i * 0.2, 1.72, -4.09);
      body.add(slat);
    }
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.62, 0.42), CHROME_MAT);
    bumper.position.set(0, 0.85, -4.18);
    bumper.castShadow = true;
    body.add(grille, bumper);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.15, 2.1), paintMat);
    cab.position.set(0, 2.25, -0.35);
    cab.castShadow = true;
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.55, 2.2), paintMat);
    sleeper.position.set(0, 2.45, 1.7);
    sleeper.castShadow = true;
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.65, 1.5), paintMat);
    fairing.position.set(0, 3.9, 1.5);
    fairing.rotation.x = 0.25;
    const sunVisor = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.26, 0.46), CHROME_MAT);
    sunVisor.position.set(0, 3.16, -1.58);
    sunVisor.rotation.x = 0.35;
    body.add(cab, sleeper, fairing, sunVisor);

    // Amber cab roof clearance marker lights & air horns
    for (let i = -2; i <= 2; i++) {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.14), AMBER_LIGHT_MAT);
      marker.position.set(i * 0.46, 3.38, -1.25);
      body.add(marker);
    }
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.86, 0.12), GLASS_MAT);
    windshield.position.set(0, 2.7, -1.42);
    windshield.rotation.x = -0.1;
    body.add(windshield);

    for (const side of [-1, 1]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.65, 12), CHROME_MAT);
      stack.position.set(side * 1.42, 2.82, 0.58);
      stack.castShadow = true;
      const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 10), DARK_TRIM);
      heatShield.position.set(side * 1.42, 2.0, 0.58);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 2.05, 14), CHROME_MAT);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(side * 1.24, 0.85, 0.45);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.9), CHROME_MAT);
      step.position.set(side * 1.38, 1.26, -0.35);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.24), CHROME_MAT);
      mirror.position.set(side * 1.54, 2.58, -0.95);
      const mirrorBracket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), CHROME_MAT);
      mirrorBracket.position.set(side * 1.38, 2.82, -0.95);
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 0.8, 8), CHROME_MAT);
      horn.rotation.x = Math.PI / 2;
      horn.position.set(side * 0.85, 3.45, -0.78);
      const sleeperWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.52), GLASS_MAT);
      sleeperWin.position.set(side * 1.29, 2.68, 1.85);
      body.add(stack, heatShield, tank, step, mirror, mirrorBracket, horn, sleeperWin);
    }

    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.12), headMat);
      hl.position.set(side * 1.05, 1.32, -4.1);
      body.add(hl);
      headlights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.12), tailMat);
      tl.position.set(side * 0.85, 0.85, 4.14);
      body.add(tl);
      taillights.push(tl);
    }

    const wr = 0.62;
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 1.22, wr, -3.05);
      const w = makeWheel(wr, 0.42);
      pivot.add(w);
      body.add(pivot);
      frontWheelPivots.push(pivot);
      wheels.push(w);

      for (const rz of [2.15, 3.52]) {
        const dw = makeWheel(wr, 0.66);
        dw.position.set(side * 1.18, wr, rz);
        body.add(dw);
        wheels.push(dw);
      }
    }

    const trailer = new THREE.Group();
    const tTex =
      trailerVariant % 3 === 0 ? textures.trailerRed :
      trailerVariant % 3 === 1 ? textures.trailerBlue :
      textures.trailerGold;
    const tSideMat = new THREE.MeshStandardMaterial({ map: tTex, roughness: 0.45, metalness: 0.25 });
    const tEndMat = new THREE.MeshStandardMaterial({ color: 0xdedbd4, roughness: 0.55, metalness: 0.22 });

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 3.25, 12.6),
      [tSideMat, tSideMat, tEndMat, DARK_TRIM, tEndMat, tEndMat]
    );
    box.position.set(0, 2.95, 5.2);
    box.castShadow = true;
    box.receiveShadow = true;
    trailer.add(box);

    // Chrome rear roll-up door latch bars & amber DOT side clearance markers
    for (const side of [-0.55, 0.55]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.9, 6), CHROME_MAT);
      bar.position.set(side, 2.92, 11.53);
      trailer.add(bar);
    }
    for (const zOff of [0.2, 5.2, 10.6]) {
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.22), AMBER_LIGHT_MAT);
        m.position.set(side * 1.34, 1.48, zOff);
        trailer.add(m);
      }
    }

    addShadowPlane(trailer, 2.9, 13.0, textures.contactShadow);
    const tShadow = trailer.children[trailer.children.length - 1];
    tShadow.position.z = 5.2;

    const trailerWheels: THREE.Object3D[] = [];
    for (const side of [-1, 1]) {
      for (const tz of [8.8, 10.15]) {
        const tw = makeWheel(0.58, 0.62);
        tw.position.set(side * 1.16, 0.58, tz);
        trailer.add(tw);
        trailerWheels.push(tw);
      }
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.1), tailMat);
      tl.position.set(side * 0.92, 1.18, 11.54);
      trailer.add(tl);
      taillights.push(tl);
    }

    return {
      root,
      body,
      paintMaterials,
      wheels,
      frontWheelPivots,
      trailer,
      trailerWheels,
      headlights,
      taillights,
      length: 8.6,
      width: 2.8,
      maxSpeed: 42,
      accel: 19,
      turnRate: 1.55,
      displayName: trailerVariant % 3 === 2 ? 'Gabe Hauling Semi' : 'Tri-Cities Freightliner',
      mass: 4.5,
      isAircraft: false,
    };
  }

  if (kind === 'police') {
    // Detailed Washington State Patrol Interceptor
    addShadowPlane(body, 2.15, 5.15, textures.contactShadow);

    const blackMat = new THREE.MeshPhysicalMaterial({ color: 0x16191e, roughness: 0.24, metalness: 0.5, clearcoat: 0.9 });
    const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.26, metalness: 0.22, clearcoat: 0.9 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.72, 4.92), blackMat);
    chassis.position.set(0, 0.72, 0);
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.68, 2.36), whiteMat);
    cabin.position.set(0, 1.38, 0.18);
    cabin.castShadow = true;
    const hoodWhite = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 1.24), whiteMat);
    hoodWhite.position.set(0, 1.04, -1.68);
    const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.56, 1.92), whiteMat);
    doorStripe.position.set(0, 0.76, 0.15);
    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.94), GOLD_METAL_MAT);
    goldStripe.position.set(0, 0.68, 0.15);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.54, 1.95), GLASS_MAT);
    glass.position.set(0, 1.38, 0.18);
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.58, 0.3), DARK_TRIM);
    pushBar.position.set(0, 0.7, -2.56);

    const barMount = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 0.38), DARK_TRIM);
    barMount.position.set(0, 1.77, 0.1);
    const lightbarRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.2, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 })
    );
    lightbarRed.position.set(-0.36, 1.88, 0.1);
    const lightbarBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.2, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 0.5 })
    );
    lightbarBlue.position.set(0.36, 1.88, 0.1);

    // Whip antennas & A-pillar spotlight
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.25, 4), CHROME_MAT);
    antenna.position.set(-0.68, 1.62, 1.98);
    const spotLight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), headMat);
    spotLight.position.set(-0.98, 1.22, -0.78);

    body.add(chassis, cabin, hoodWhite, doorStripe, goldStripe, glass, pushBar, barMount, lightbarRed, lightbarBlue, antenna, spotLight);
    addSideMirrors(body, 0.98, 1.12, -0.58, blackMat);
    addExhaustPair(body, 0.62, 0.42, 2.44, 0.075);

    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.1), headMat);
      hl.position.set(side * 0.72, 0.76, -2.48);
      body.add(hl);
      headlights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.1), tailMat);
      tl.position.set(side * 0.7, 0.78, 2.48);
      body.add(tl);
      taillights.push(tl);
    }

    const wr = 0.4;
    for (const side of [-1, 1]) {
      const fp = new THREE.Group();
      fp.position.set(side * 0.98, wr, -1.52);
      const fw = makeWheel(wr, 0.28, true);
      fp.add(fw);
      body.add(fp);
      frontWheelPivots.push(fp);
      wheels.push(fw);

      const rw = makeWheel(wr, 0.28, true);
      rw.position.set(side * 0.98, wr, 1.5);
      body.add(rw);
      wheels.push(rw);
    }

    return {
      root,
      body,
      paintMaterials: [blackMat],
      wheels,
      frontWheelPivots,
      lightbarRed,
      lightbarBlue,
      headlights,
      taillights,
      length: 5.0,
      width: 2.1,
      maxSpeed: 44,
      accel: 28,
      turnRate: 2.25,
      displayName: 'WSP Interceptor',
      mass: 1.45,
      isAircraft: false,
    };
  }

  if (kind === 'pickup') {
    // Detailed Columbia Pickup with Roll Bar & Work Lights
    addShadowPlane(body, 2.32, 5.65, textures.contactShadow);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.85, 5.4), paintMat);
    chassis.position.set(0, 0.95, 0);
    chassis.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.84, 2.16), paintMat);
    cab.position.set(0, 1.72, -0.45);
    cab.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.64, 1.75), GLASS_MAT);
    glass.position.set(0, 1.72, -0.48);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.45, 2.15), DARK_TRIM);
    bed.position.set(0, 1.24, 1.45);
    const rollBar = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.72, 0.14), CHROME_MAT);
    rollBar.position.set(0, 1.8, 0.78);
    const rackLights = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), AMBER_LIGHT_MAT);
    rackLights.position.set(0, 2.22, 0.78);
    const chromeBumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.36, 0.32), CHROME_MAT);
    chromeBumper.position.set(0, 0.68, -2.74);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.48, 0.14), CHROME_MAT);
    grille.position.set(0, 1.0, -2.71);

    body.add(chassis, cab, glass, bed, rollBar, rackLights, chromeBumper, grille);
    addSideMirrors(body, 1.08, 1.48, -1.02, CHROME_MAT);
    addExhaustPair(body, 0.7, 0.56, 2.66, 0.08);

    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.1), headMat);
      hl.position.set(side * 0.78, 1.0, -2.72);
      body.add(hl);
      headlights.push(hl);

      const tl = new THREE.BoxGeometry(0.32, 0.34, 0.1);
      const tlm = new THREE.Mesh(tl, tailMat);
      tlm.position.set(side * 0.92, 1.02, 2.72);
      body.add(tlm);
      taillights.push(tlm);
    }

    const wr = 0.49;
    for (const side of [-1, 1]) {
      const fp = new THREE.Group();
      fp.position.set(side * 1.06, wr, -1.72);
      const fw = makeWheel(wr, 0.34, true);
      fp.add(fw);
      body.add(fp);
      frontWheelPivots.push(fp);
      wheels.push(fw);

      const rw = makeWheel(wr, 0.34, true);
      rw.position.set(side * 1.06, wr, 1.65);
      body.add(rw);
      wheels.push(rw);
    }

    return {
      root,
      body,
      paintMaterials,
      wheels,
      frontWheelPivots,
      headlights,
      taillights,
      length: 5.5,
      width: 2.25,
      maxSpeed: 38,
      accel: 24,
      turnRate: 2.0,
      displayName: 'Columbia Pickup',
      mass: 1.9,
      isAircraft: false,
    };
  }

  // Detailed Tri-City GT Sports Coupe
  addShadowPlane(body, 2.18, 4.85, textures.contactShadow);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.62, 4.62), paintMat);
  lower.position.set(0, 0.64, 0);
  lower.castShadow = true;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 2.15), GLASS_MAT);
  canopy.position.set(0, 1.18, 0.18);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 1.45), paintMat);
  roof.position.set(0, 1.48, 0.2);
  const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.42), CARBON_MAT);
  hoodVent.position.set(0, 0.96, -1.4);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.1, 0.38), CARBON_MAT);
  spoiler.position.set(0, 1.2, 2.08);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.12, 0.46), CARBON_MAT);
  splitter.position.set(0, 0.34, -2.24);
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.2), CARBON_MAT);
    skirt.position.set(side * 1.04, 0.38, 0.02);
    body.add(skirt);
  }

  body.add(lower, canopy, roof, hoodVent, spoiler, splitter);
  addSideMirrors(body, 0.96, 0.98, -0.54, paintMat);
  addExhaustPair(body, 0.54, 0.4, 2.3, 0.08);

  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.1), headMat);
    hl.position.set(side * 0.72, 0.7, -2.32);
    body.add(hl);
    headlights.push(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.1), tailMat);
    tl.position.set(side * 0.68, 0.72, 2.32);
    body.add(tl);
    taillights.push(tl);
  }

  const wr = 0.39;
  for (const side of [-1, 1]) {
    const fp = new THREE.Group();
    fp.position.set(side * 0.96, wr, -1.42);
    const fw = makeWheel(wr, 0.28, true);
    fp.add(fw);
    body.add(fp);
    frontWheelPivots.push(fp);
    wheels.push(fw);

    const rw = makeWheel(wr, 0.32, true);
    rw.position.set(side * 0.96, wr, 1.42);
    body.add(rw);
    wheels.push(rw);
  }

  return {
    root,
    body,
    paintMaterials,
    wheels,
    frontWheelPivots,
    headlights,
    taillights,
    length: 4.7,
    width: 2.1,
    maxSpeed: 50,
    accel: 34,
    turnRate: 2.5,
    displayName: 'Tri-City GT Coupe',
    mass: 1.15,
    isAircraft: false,
  };
}

export interface CharacterOutfitVisuals {
  shirtHex: number;
  shirtAccentHex?: number;
  capHex: number;
  capAccentHex?: number;
  capStyle: CapStyle;
  bottomHex: number;
  isShorts: boolean;
  shoeHex: number;
  shoeAccentHex?: number;
}

export interface PlayerCharacterRig {
  root: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  gunMesh: THREE.Object3D;
  applyOutfit?: (outfit: CharacterOutfitVisuals) => void;
}

export type CharacterStyle = 'civilian' | 'officer' | 'gabe' | 'lucas';

export function createPersonRig(
  textures: ProceduralTexturePack,
  shirtHex = 0xd9483b,
  pantsHex = 0x26384d,
  hasGun = false,
  style: CharacterStyle = hasGun ? 'officer' : 'civilian',
  skinHexOverride?: number,
  hairHexOverride?: number
): PlayerCharacterRig {
  const root = new THREE.Group();

  const isGabe = style === 'gabe';
  const isLucas = style === 'lucas';
  const isOfficer = style === 'officer';

  const skinColor = skinHexOverride ?? (isLucas ? 0xd29c74 : isGabe ? 0xe0b08a : 0xdcb08e);
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.82 });
  const innerTeeMat = new THREE.MeshStandardMaterial({
    color: isGabe ? 0xf5f0e6 : isLucas ? 0xf8fafc : 0xe5e7eb,
    roughness: 0.86,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.88 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x1d1916, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHexOverride ?? (isLucas ? 0x1c1714 : 0x2c221c), roughness: 0.86 });
  const shoeMainMat = new THREE.MeshStandardMaterial({
    color: isLucas ? 0x181c22 : isGabe ? 0xf4f4f5 : 0x3f3f46,
    roughness: 0.55,
  });
  const shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.75 });
  const shoeAccentMat = new THREE.MeshStandardMaterial({
    color: isLucas ? 0x0d9488 : isGabe ? 0xc81e1e : 0x9ca3af,
    roughness: 0.5,
  });

  addShadowPlane(root, 1.05, 1.05, textures.contactShadow);

  // Pelvis / Hips block & Leather belt with chrome buckle
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.34), pantsMat);
  hips.position.y = 0.84;
  hips.castShadow = true;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.09, 0.37), beltMat);
  belt.position.y = 0.96;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.06), isOfficer ? GOLD_METAL_MAT : CHROME_MAT);
  buckle.position.set(0, 0.96, -0.19);
  root.add(hips, belt, buckle);

  // Torso (layered jacket over tee for Gabe & Lucas; tactical vest for officer)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.34), shirtMat);
  torso.position.y = 1.32;
  torso.castShadow = true;
  root.add(torso);

  if (isGabe || isLucas) {
    // Inner T-shirt exposed down front zip/open flannel
    const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.36), innerTeeMat);
    innerTee.position.set(0, 1.32, -0.01);
    root.add(innerTee);

    // Jacket collar
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.36), shirtMat);
    collar.position.set(0, 1.66, 0.02);
    root.add(collar);
  }

  if (isGabe) {
    // Back tactical duffel strap & rear pocket detail
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.39), beltMat);
    strap.position.set(-0.08, 1.32, 0);
    strap.rotation.z = -0.52;
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), GOLD_METAL_MAT);
    patch.position.set(0.2, 1.44, -0.19);
    root.add(strap, patch);
  } else if (isLucas) {
    // Gold chain + cross-body sling bag across back
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 12), GOLD_METAL_MAT);
    chain.rotation.x = Math.PI / 2 - 0.5;
    chain.position.set(0, 1.56, -0.14);
    const slingStrap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.74, 0.4), DARK_TRIM);
    slingStrap.position.set(0.04, 1.32, 0);
    slingStrap.rotation.z = 0.5;
    const slingPack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.16), CARBON_MAT);
    slingPack.position.set(0.08, 1.24, 0.24);
    slingPack.rotation.z = 0.35;
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.05), DARK_TRIM);
    pocket.position.set(-0.2, 1.42, -0.18);
    root.add(chain, slingStrap, slingPack, pocket);
  } else if (isOfficer) {
    // Tactical duty vest + gold star badge
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.52, 0.39), DARK_TRIM);
    vest.position.y = 1.34;
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 6), GOLD_METAL_MAT);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.18, 1.48, -0.2);
    const radio = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.06), WHEEL_MAT);
    radio.position.set(0.22, 1.54, -0.2);
    root.add(vest, badge, radio);
  }

  // Neck + Sculpted Head + Ears + Nose Bridge
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.16, 8), skinMat);
  neck.position.y = 1.72;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.4), skinMat);
  head.position.y = 1.94;
  head.castShadow = true;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.34), skinMat);
  jaw.position.set(0, 1.76, -0.02);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.07), skinMat);
  nose.position.set(0, 1.9, -0.22);
  root.add(neck, head, jaw, nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.08), skinMat);
    ear.position.set(side * 0.22, 1.94, 0);
    root.add(ear);
  }

  // Hair / Hats / Headgear (live-swappable on Gabe & Lucas)
  let capGroup: THREE.Group | null = null;
  let beanieGroup: THREE.Group | null = null;
  let hairGroup: THREE.Group | null = null;
  let capCrownMat: THREE.MeshStandardMaterial | null = null;
  let capBrimMat: THREE.MeshStandardMaterial | null = null;
  let beanieMat: THREE.MeshStandardMaterial | null = null;
  let beanieCuffMat: THREE.MeshStandardMaterial | null = null;
  let capBrimMesh: THREE.Mesh | null = null;

  if (isGabe || isLucas) {
    // Full hair (shown when wearing no cap)
    hairGroup = new THREE.Group();
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.16, 0.44), hairMat);
    hairTop.position.set(0, 2.16, 0.02);
    const hairFront = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.1, 0.16), hairMat);
    hairFront.position.set(0, 2.21, -0.14);
    hairFront.rotation.x = -0.2;
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.12), hairMat);
    hairBack.position.set(0, 2.02, 0.18);
    hairGroup.add(hairTop, hairFront, hairBack);
    root.add(hairGroup);

    // Side hair visible under caps
    const hairSide = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.34), hairMat);
    hairSide.position.set(0, 2.02, 0.04);
    root.add(hairSide);

    if (isLucas) {
      const stubble = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.09, 0.32), new THREE.MeshStandardMaterial({ color: 0x3b2d23, roughness: 0.95 }));
      stubble.position.set(0, 1.76, -0.05);
      root.add(stubble);
    }

    // Swappable Baseball Cap (backwards or forwards)
    capCrownMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.78 });
    capBrimMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.75 });
    capGroup = new THREE.Group();
    const capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.45), capCrownMat);
    capCrown.position.set(0, 2.13, 0);
    capBrimMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.23), capBrimMat);
    capBrimMesh.position.set(0, 2.06, 0.28);
    capBrimMesh.rotation.x = 0.08;
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), capBrimMat);
    button.position.set(0, 2.23, 0);
    capGroup.add(capCrown, capBrimMesh, button);
    root.add(capGroup);

    // Swappable Knit Beanie
    beanieMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.92 });
    beanieCuffMat = new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.94 });
    beanieGroup = new THREE.Group();
    const beanieCrown = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.46), beanieMat);
    beanieCrown.position.set(0, 2.18, 0.01);
    const beanieTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), beanieMat);
    beanieTop.position.set(0, 2.29, 0.02);
    const beanieCuff = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.09, 0.48), beanieCuffMat);
    beanieCuff.position.set(0, 2.08, 0.0);
    beanieGroup.add(beanieCrown, beanieTop, beanieCuff);
    beanieGroup.visible = false;
    root.add(beanieGroup);

    // Default startup headgear: Gabe wears backwards cap, Lucas shows hair
    if (isGabe) {
      capGroup.visible = true;
      hairGroup.visible = false;
    } else {
      capGroup.visible = false;
      hairGroup.visible = true;
    }
  } else if (isOfficer) {
    // WSP Officer campaign hat
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.04, 14), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }));
    brim.position.set(0, 2.12, 0);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.38), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }));
    crown.position.set(0, 2.24, 0);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.4), GOLD_METAL_MAT);
    band.position.set(0, 2.16, 0);
    root.add(brim, crown, band);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.43), hairMat);
    hair.position.set(0, 2.13, 0.01);
    root.add(hair);
  }

  // Sunglasses (aviators for Gabe, sport wraparound for Lucas & officers)
  const glassFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.1, 0.06),
    new THREE.MeshPhysicalMaterial({ color: 0x0f1216, roughness: 0.08, metalness: 0.88, clearcoat: 1.0 })
  );
  glassFrame.position.set(0, 1.96, -0.21);
  if (isGabe || isLucas) {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.07), isGabe ? GOLD_METAL_MAT : CHROME_MAT);
    bridge.position.set(0, 2.0, -0.215);
    root.add(bridge);
  }
  root.add(glassFrame);

  // Hip-pivoted Legs (Group pivots cleanly at hip joint y=0.82)
  const lowerLegMeshes: THREE.Mesh[] = [];
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.82, 0);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.25), pantsMat);
    upper.position.y = -0.21;
    upper.castShadow = true;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), pantsMat);
    lower.position.y = -0.54;
    lower.castShadow = true;
    lowerLegMeshes.push(lower);

    // Cargo pocket on Lucas's pants
    if (isLucas) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.16), pantsMat);
      pocket.position.set(side * 0.125, -0.26, 0);
      pivot.add(pocket);
    }

    // Layered Sneaker (upper + stripe + sole)
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.35), shoeMainMat);
    shoe.position.set(0, -0.74, -0.05);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.37), shoeSoleMat);
    sole.position.set(0, -0.8, -0.05);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.04, 0.16), shoeAccentMat);
    stripe.position.set(0, -0.74, -0.02);

    pivot.add(upper, lower, shoe, sole, stripe);
    return pivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Shoulder-pivoted Arms (Group pivots cleanly at shoulder joint y=1.56)
  const makeArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 1.56, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.36, 0.21), shirtMat);
    sleeve.position.y = -0.16;
    sleeve.castShadow = true;

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.18), isGabe || isLucas ? skinMat : shirtMat);
    forearm.position.y = -0.46;
    forearm.castShadow = true;

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), skinMat);
    hand.position.y = -0.66;

    // Wristwatch on left arm
    if (side === -1 && (isGabe || isLucas)) {
      const watch = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.06, 0.195), isLucas ? CHROME_MAT : beltMat);
      watch.position.y = -0.57;
      pivot.add(watch);
    }

    pivot.add(sleeve, forearm, hand);
    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Multi-part detailed Firearm group attached to right hand
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0, -0.66, -0.18);
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.56), DARK_TRIM);
  receiver.position.set(0, 0.02, -0.16);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 8), CHROME_MAT);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.04, -0.5);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.2, 0.12), WHEEL_MAT);
  grip.position.set(0, -0.1, 0.04);
  grip.rotation.x = 0.2;
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.1), CARBON_MAT);
  mag.position.set(0, -0.12, -0.2);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.14), GOLD_METAL_MAT);
  sight.position.set(0, 0.12, -0.12);
  gunGroup.add(receiver, barrel, grip, mag, sight);
  gunGroup.visible = hasGun;
  rightArm.add(gunGroup);

  root.add(leftLeg, rightLeg, leftArm, rightArm);

  const applyOutfit =
    isGabe || isLucas
      ? (outfit: CharacterOutfitVisuals) => {
          shirtMat.color.setHex(outfit.shirtHex);
          if (outfit.shirtAccentHex !== undefined) innerTeeMat.color.setHex(outfit.shirtAccentHex);
          else innerTeeMat.color.setHex(0xf8fafc);

          pantsMat.color.setHex(outfit.bottomHex);
          for (const lower of lowerLegMeshes) {
            lower.material = outfit.isShorts ? skinMat : pantsMat;
          }

          shoeMainMat.color.setHex(outfit.shoeHex);
          shoeAccentMat.color.setHex(outfit.shoeAccentHex ?? 0x9ca3af);

          if (capGroup && beanieGroup && hairGroup && capCrownMat && capBrimMat && beanieMat && beanieCuffMat && capBrimMesh) {
            if (outfit.capStyle === 'none') {
              capGroup.visible = false;
              beanieGroup.visible = false;
              hairGroup.visible = true;
            } else if (outfit.capStyle === 'beanie') {
              capGroup.visible = false;
              hairGroup.visible = false;
              beanieGroup.visible = true;
              beanieMat.color.setHex(outfit.capHex);
              beanieCuffMat.color.setHex(outfit.capAccentHex ?? outfit.capHex);
            } else {
              beanieGroup.visible = false;
              hairGroup.visible = false;
              capGroup.visible = true;
              capCrownMat.color.setHex(outfit.capHex);
              capBrimMat.color.setHex(outfit.capAccentHex ?? outfit.capHex);
              if (outfit.capStyle === 'forwards') {
                capBrimMesh.position.set(0, 2.06, -0.28);
                capBrimMesh.rotation.x = -0.06;
              } else {
                capBrimMesh.position.set(0, 2.06, 0.28);
                capBrimMesh.rotation.x = 0.08;
              }
            }
          }
        }
      : undefined;

  return { root, leftLeg, rightLeg, leftArm, rightArm, gunMesh: gunGroup, applyOutfit };
}

export function createGabeCharacter(textures: ProceduralTexturePack): PlayerCharacterRig {
  return createPersonRig(textures, 0xc8372d, 0x243447, false, 'gabe');
}

export function createLucasCharacter(textures: ProceduralTexturePack): PlayerCharacterRig {
  return createPersonRig(textures, 0x2f5d50, 0x3f433c, false, 'lucas');
}
