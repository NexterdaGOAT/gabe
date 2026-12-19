import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraMode,
  EquippedOutfit,
  GameMode,
  HudSnapshot,
  LandmarkId,
  MinimapEntity,
  MinimapNpc,
  ProtagonistId,
  RadioStation,
  ShopId,
  ShopItem,
  TimeOfDay,
  VehicleKind,
  WeaponId,
} from './types';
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
  SHOP_ZONES,
  STATIC_COLLIDERS,
  STUNT_RAMPS,
  WORLD_HALF,
  getGroundHeight,
  getGroundSlopePitch,
  getZoneName,
  isInWater,
  riverCenterZ,
} from './worldConfig';
import { DEFAULT_OUTFIT, DEFAULT_OWNED_CLOTHES, SHOP_ITEMS, STORY_CHAPTERS, WEAPON_ORDER, WEAPON_SPECS } from './storyAndShops';
import { buildTexturePack, type ProceduralTexturePack } from './textures';
import { buildTriCitiesWorld, type WorldRefs } from './worldBuilder';
import {
  createGabeCharacter,
  createLucasCharacter,
  createPersonRig,
  createVehicleRig,
  type PlayerCharacterRig,
  type VehicleRig,
} from './vehicles';
import {
  INTERIOR_ORIGIN_X,
  INTERIOR_ORIGIN_Z,
  buildBuildingDoors,
  buildExteriorDoorMarkers,
  buildInteriorScene,
  type BuildingDoor,
  type BuiltInterior,
  type IndoorNpc,
} from './interiors';
import { ProceduralAudio } from './audio';
import { HOSTILE_COP_LINES, NPC_PERSONAS, SIDE_QUESTS, type SideQuestDef } from './npcDialogues';
import { getBuildingActionLabel, type BuildingActionResult } from '../components/BuildingActivityModal';

interface VehicleEntity {
  id: number;
  kind: VehicleKind;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  vy: number;
  steerAngle: number;
  trailerYaw: number;
  trailerX: number;
  trailerZ: number;
  health: number;
  isPlayer: boolean;
  isTraffic: boolean;
  aiDir: number;
  aiLane: 'hwy395' | 'cable' | 'kennewick' | 'pasco' | 'i182' | 'parked';
  sirenActive: boolean;
  hitCooldown: number;
  grounded: boolean;
}

interface NpcEntity {
  id: number;
  rig: PlayerCharacterRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  walkPhase: number;
  hostile: boolean;
  isOfficer: boolean;
  alive: boolean;
  health: number;
  fireCooldown: number;
  speed: number;
  scaredTimer: number;
  respawnTimer: number;
  personaIndex: number;
  lineIndex: number;
}

interface CashDrop {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  amount: number;
  isStash: boolean;
  collected: boolean;
}

interface RocketEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface TracerBeam {
  line: THREE.Line;
  life: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface SavedState {
  cash: number;
  bestCash: number;
  storyIdx: number;
  storyComplete: boolean;
  ownedWeapons: WeaponId[];
  ownedHouses?: string[];
  ownedClothes?: string[];
  equippedOutfit?: EquippedOutfit;
  upgrades: { turbo: boolean; chassis: boolean };
}

const SAVE_KEY = 'gabe_theft_auto_save_v3';
const STASH_COORDS: Array<[number, number]> = [
  [-62, 260],
  [120, -20],
  [-70, -20],
  [-260, 208],
  [246, 30],
  [-280, -410],
  [-520, 150],
  [208, -210],
  [-300, 540],
  [360, 185],
];

const _tmpCamPos = new THREE.Vector3();
const _tmpLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private world: WorldRefs;
  private audio = new ProceduralAudio();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private elapsed = 0;
  private hudAccum = 0;

  private mode: GameMode = 'title';
  private protagonist: ProtagonistId = 'gabe';
  private timeOfDay: TimeOfDay = 'golden';
  private cameraMode: CameraMode = 'chase';
  private radioStation: RadioStation = 'off';
  private muted = false;

  private vehicles: VehicleEntity[] = [];
  private nextVehicleId = 1;
  private npcs: NpcEntity[] = [];
  private nextNpcId = 1;
  private cashDrops: CashDrop[] = [];
  private rockets: RocketEntity[] = [];
  private tracers: TracerBeam[] = [];
  private particles: Particle[] = [];

  private gabeRig: PlayerCharacterRig;
  private lucasRig: PlayerCharacterRig;
  private playerRig: PlayerCharacterRig;
  private policeChopper: THREE.Group;
  private waypointBeam: THREE.Mesh;
  private waypoint: { x: number; z: number } | null = null;
  private sideQuestRing: THREE.Mesh;
  private sideQuestBeam: THREE.Mesh;
  private activeSideQuest: SideQuestDef | null = null;
  private completedSideQuests = new Set<string>();
  private copBarkCooldown = 0;

  private playerX = -63;
  private playerY = 0;
  private playerZ = 278;
  private playerYaw = 0;
  private playerVy = 0;
  private playerWalkPhase = 0;
  private currentVehicle: VehicleEntity | null = null;

  private cash = 950;
  private bestCash = 950;
  private health = 100;
  private armor = 40;
  private wasted = false;
  private wastedTimer = 0;
  private busted = false;
  private bustedTimer = 0;
  private bustProgress = 0;
  private wantedLevel = 0;
  private wantedCooldown = 0;
  private ownedWeapons: WeaponId[] = ['fists', 'pistol', 'rpg'];
  private equippedWeapon: WeaponId = 'pistol';
  private ammo: Record<WeaponId, number> = {
    fists: 999,
    pistol: 48,
    smg: 0,
    shotgun: 0,
    rifle: 0,
    rpg: 4,
  };
  private fireCooldown = 0;
  private upgrades = { turbo: false, chassis: false };
  private activeShop: ShopId | null = null;
  private activeBuilding: { id: string; label: string; theme: BuildingDoor['theme'] } | null = null;
  private ownedHouses: string[] = [];
  private ownedClothes: string[] = [...DEFAULT_OWNED_CLOTHES];
  private equippedOutfit: EquippedOutfit = { ...DEFAULT_OUTFIT };
  private pendingRent = 0;
  private rentAccum = 0;
  private mapOpen = false;
  private phoneOpen = false;
  private paused = false;

  // Enterable Building Interiors
  private buildingDoors: BuildingDoor[] = [];
  private activeInterior: { door: BuildingDoor; built: BuiltInterior; exitCooldown: number; lootCollected: boolean } | null = null;
  private outsideReturn = { x: -63, y: 0, z: 278, yaw: 0 };
  private collectedInteriorCash = new Set<string>();

  private storyIdx = 0;
  private storyComplete = false;
  private hasSavedProgress = false;
  private dialogueSpeaker: string | null = null;
  private dialogueText: string | null = null;
  private dialogueTimer = 0;

  private stuntTotal = 0;
  private barriersSmashed = 0;
  private enemiesDefeated = 0;
  private stashesCollected = 0;
  private airTime = 0;
  private wasAirborne = false;

  private toastText: string | null = null;
  private toastSub: string | null = null;
  private toastTone: 'gold' | 'green' | 'red' | 'blue' = 'gold';
  private toastTimer = 0;

  private camPosCurrent = new THREE.Vector3(60, 48, 175);
  private camLookCurrent = new THREE.Vector3(20, 8, -20);
  private manualCamYawOffset = 0;
  private manualCamPitchOffset = 0.08;
  private mouseLookIdle = 0;
  private lastMoveX = -1;
  private lastMoveY = -1;
  private isPointerDragging = false;
  private pointerDownX = 0;
  private lastPointerX = 0;
  private pointerMoved = false;

  private keys = new Set<string>();
  private smokeAccum = 0;
  private paySprayCooldown = 0;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.loadSave();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc5d9ec);
    this.fog = new THREE.FogExp2(0xdccbb4, 0.00095);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.4, 2100);

    this.hemiLight = new THREE.HemisphereLight(0xb4d8f8, 0x8c6d48, 0.9);
    this.hemiLight.position.set(0, 140, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfa3, 2.05);
    this.sunLight.position.set(170, 155, 110);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 560;
    const sd = 145;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88b4e6, 0.55);
    this.rimLight.position.set(-140, 90, -140);
    this.scene.add(this.rimLight);

    this.textures = buildTexturePack(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildTriCitiesWorld(this.scene, this.textures);
    this.buildingDoors = buildBuildingDoors(STATIC_COLLIDERS);
    this.scene.add(buildExteriorDoorMarkers(this.buildingDoors));

    // Dual protagonist 3D rigs
    this.gabeRig = createGabeCharacter(this.textures);
    this.lucasRig = createLucasCharacter(this.textures);
    this.lucasRig.root.visible = false;
    this.playerRig = this.gabeRig;
    this.playerRig.gunMesh.visible = this.equippedWeapon !== 'fists';
    this.applyCurrentOutfit();
    this.scene.add(this.gabeRig.root, this.lucasRig.root);

    // Police Pursuit Helicopter (appears at Wanted >= 3)
    const pChopperRig = createVehicleRig('helicopter', 0x111827, this.textures);
    this.policeChopper = pChopperRig.root;
    const spotCone = new THREE.Mesh(
      new THREE.ConeGeometry(16, 75, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })
    );
    spotCone.position.set(0, -37, 0);
    this.policeChopper.add(spotCone);
    this.policeChopper.visible = false;
    this.policeChopper.userData.mainRotor = pChopperRig.mainRotor;
    this.scene.add(this.policeChopper);

    // Purple custom GPS waypoint beam
    this.waypointBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 4.5, 220, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
    );
    this.waypointBeam.visible = false;
    this.scene.add(this.waypointBeam);

    // Cyan Tri-Cities side quest beacon
    this.sideQuestRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.34, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 })
    );
    this.sideQuestRing.rotation.x = Math.PI / 2;
    this.sideQuestRing.visible = false;
    this.scene.add(this.sideQuestRing);

    this.sideQuestBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.4, 210, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    this.sideQuestBeam.visible = false;
    this.scene.add(this.sideQuestBeam);

    // Pre-allocated particle pool
    const pGeo = new THREE.BoxGeometry(0.6, 0.6, 0.6);
    for (let i = 0; i < 84; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xe5e7eb, transparent: true, opacity: 0.75 });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6 });
    }

    this.spawnInitialVehicles();
    this.spawnInitialPeople();
    this.spawnHiddenStashes();
    this.applyTimeOfDay('golden');
    this.updateMissionBeacon();

    if (!this.isSoftwareGl) this.renderer.compile(this.scene, this.camera);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    this.emitHud();
    this.tick();
  }

  private loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Partial<SavedState>;
      if (typeof data.cash === 'number') this.cash = data.cash;
      if (typeof data.bestCash === 'number') this.bestCash = Math.max(this.cash, data.bestCash);
      if (typeof data.storyIdx === 'number') this.storyIdx = Math.min(STORY_CHAPTERS.length - 1, Math.max(0, data.storyIdx));
      if (typeof data.storyComplete === 'boolean') this.storyComplete = data.storyComplete;
      if (Array.isArray(data.ownedWeapons) && data.ownedWeapons.length > 0) this.ownedWeapons = data.ownedWeapons;
      if (!this.ownedWeapons.includes('rpg')) this.ownedWeapons.push('rpg');
      if (Array.isArray(data.ownedHouses)) this.ownedHouses = data.ownedHouses;
      if (Array.isArray(data.ownedClothes) && data.ownedClothes.length > 0) {
        this.ownedClothes = Array.from(new Set([...DEFAULT_OWNED_CLOTHES, ...data.ownedClothes]));
      }
      if (data.equippedOutfit) {
        this.equippedOutfit = {
          shirt: data.equippedOutfit.shirt || DEFAULT_OUTFIT.shirt,
          cap: data.equippedOutfit.cap || DEFAULT_OUTFIT.cap,
          bottom: data.equippedOutfit.bottom || DEFAULT_OUTFIT.bottom,
          shoes: data.equippedOutfit.shoes || DEFAULT_OUTFIT.shoes,
        };
      }
      if (data.upgrades) this.upgrades = { turbo: Boolean(data.upgrades.turbo), chassis: Boolean(data.upgrades.chassis) };
      this.hasSavedProgress = true;
    } catch {
      // ignore
    }
  }

  private writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        cash: this.cash,
        bestCash: this.bestCash,
        storyIdx: this.storyIdx,
        storyComplete: this.storyComplete,
        ownedWeapons: this.ownedWeapons,
        ownedHouses: this.ownedHouses,
        ownedClothes: this.ownedClothes,
        equippedOutfit: this.equippedOutfit,
        upgrades: this.upgrades,
      }));
      this.hasSavedProgress = true;
    } catch {
      // ignore
    }
  }

  public startNewGame() {
    this.paused = false;
    this.cash = 950;
    this.storyIdx = 0;
    this.storyComplete = false;
    this.ownedWeapons = ['fists', 'pistol', 'rpg'];
    this.equippedWeapon = 'pistol';
    this.ammo = { fists: 999, pistol: 48, smg: 0, shotgun: 0, rifle: 0, rpg: 4 };
    this.upgrades = { turbo: false, chassis: false };
    this.health = 100;
    this.armor = 40;
    this.wantedLevel = 0;
    this.bustProgress = 0;
    this.stuntTotal = 0;
    this.barriersSmashed = 0;
    this.enemiesDefeated = 0;
    this.activeSideQuest = null;
    this.completedSideQuests.clear();
    this.ownedHouses = [];
    this.ownedClothes = [...DEFAULT_OWNED_CLOTHES];
    this.equippedOutfit = { ...DEFAULT_OUTFIT };
    this.applyCurrentOutfit();
    this.pendingRent = 0;
    this.rentAccum = 0;
    this.updateSideQuestBeacon();
    this.writeSave();
    this.teleportTo('depot');
    this.updateMissionBeacon();
    this.startGame();
  }

  private handleContextLost = (e: Event) => e.preventDefault();
  private handleContextRestored = () => {
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
  };

  private spawnVehicle(
    kind: VehicleKind,
    colorHex: number,
    x: number,
    z: number,
    yaw: number,
    aiLane: VehicleEntity['aiLane'],
    aiDir = 1,
    trailerVariant = 0
  ): VehicleEntity {
    const rig = createVehicleRig(kind, colorHex, this.textures, trailerVariant);
    const y = getGroundHeight(x, z);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = yaw;
    this.scene.add(rig.root);

    let trailerX = x;
    let trailerZ = z;
    if (rig.trailer) {
      trailerX = x + Math.sin(yaw) * 3.1;
      trailerZ = z + Math.cos(yaw) * 3.1;
      rig.trailer.position.set(trailerX, y, trailerZ);
      rig.trailer.rotation.y = yaw;
      this.scene.add(rig.trailer);
    }

    const entity: VehicleEntity = {
      id: this.nextVehicleId++,
      kind,
      rig,
      x,
      y,
      z,
      yaw,
      pitch: 0,
      roll: 0,
      speed: aiLane === 'parked' ? 0 : kind === 'semi' ? 16 : 20,
      vy: 0,
      steerAngle: 0,
      trailerYaw: yaw,
      trailerX,
      trailerZ,
      health: 100,
      isPlayer: false,
      isTraffic: aiLane !== 'parked',
      aiDir,
      aiLane,
      sirenActive: false,
      hitCooldown: 0,
      grounded: true,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnInitialVehicles() {
    // 1. Hero stolen Semi Truck on Highway 395 South
    const heroSemi = this.spawnVehicle('semi', 0xb92b27, HWY_395_X + 7.5, 290, 0, 'parked', 1, 2);
    this.currentVehicle = heroSemi;
    heroSemi.isPlayer = true;
    heroSemi.isTraffic = false;
    this.playerRig.root.visible = false;

    // 2. NEW GTA 6-style vehicles parked around Freight Depot & Columbia Center Mall!
    this.spawnVehicle('hypercar', 0xf43f5e, -45, 256, 0, 'parked');
    this.spawnVehicle('bike', 0x06b6d4, -52, 268, 0, 'parked');
    this.spawnVehicle('muscle', 0xf59e0b, -238, 200, Math.PI * 0.5, 'parked');
    this.spawnVehicle('suv', 0x18181b, -264, 200, Math.PI * 0.5, 'parked');
    this.spawnVehicle('hypercar', 0x0ea5e9, 218, 42, Math.PI, 'parked');
    this.spawnVehicle('bike', 0xef4444, 38, 170, Math.PI * 0.5, 'parked');

    // Classic semis & pickups
    this.spawnVehicle('semi', 0x1d4e89, -30, 266, Math.PI * 0.5, 'parked', 1, 0);
    this.spawnVehicle('semi', 0xd97706, -30, 282, Math.PI * 0.5, 'parked', 1, 1);
    this.spawnVehicle('semi', 0x15803d, -296, 202, Math.PI * 0.5, 'parked', 1, 0);
    this.spawnVehicle('semi', 0x7c2d12, 178, -206, -Math.PI * 0.5, 'parked', 1, 1);
    this.spawnVehicle('pickup', 0x0ea5e9, -502, 168, 0, 'parked');

    // Flyable Aircraft
    this.spawnVehicle('plane', 0xc23a2b, AIRPORT_CENTER_X, AIRPORT_CENTER_Z + 120, 0, 'parked');
    this.spawnVehicle('helicopter', 0x1e3a5f, AIRPORT_CENTER_X - 65, AIRPORT_CENTER_Z - 50, Math.PI * 0.25, 'parked');
    this.spawnVehicle('helicopter', 0x0f766e, 268, 42, -Math.PI * 0.5, 'parked');

    // Rolling Traffic (includes Hypercar, Muscle, SUV, Semis!)
    this.spawnVehicle('semi', 0x1e3a5f, HWY_395_X + 7.5, 80, 0, 'hwy395', -1, 0);
    this.spawnVehicle('semi', 0x991b1b, HWY_395_X - 7.5, -140, Math.PI, 'hwy395', 1, 1);
    this.spawnVehicle('muscle', 0x10b981, HWY_395_X + 7.5, -60, 0, 'hwy395', -1);
    this.spawnVehicle('hypercar', 0xa855f7, HWY_395_X - 7.5, 195, Math.PI, 'hwy395', 1);
    this.spawnVehicle('suv', 0xe2e8f0, CABLE_BRIDGE_X + 5.2, 65, 0, 'cable', -1);
    this.spawnVehicle('semi', 0x0f766e, CABLE_BRIDGE_X - 5.2, -95, Math.PI, 'cable', 1, 2);
    this.spawnVehicle('sports', 0x06b6d4, 15, KENNEWICK_AVE_Z + 5.2, -Math.PI / 2, 'kennewick', 1);
    this.spawnVehicle('bike', 0xf97316, -160, KENNEWICK_AVE_Z - 5.2, Math.PI / 2, 'kennewick', -1);
    this.spawnVehicle('semi', 0x334155, 80, PASCO_AVE_Z + 5.2, -Math.PI / 2, 'pasco', 1, 0);
    this.spawnVehicle('semi', 0x166534, -180, I182_Z + 7.5, -Math.PI / 2, 'i182', 1, 2);
    this.spawnVehicle('hypercar', 0xfacc15, 240, I182_Z - 7.5, Math.PI / 2, 'i182', -1);

    // WSP Police Cruisers
    this.spawnVehicle('police', 0x111827, -77.5, 35, Math.PI, 'hwy395', 1);
    this.spawnVehicle('police', 0x111827, 45, KENNEWICK_AVE_Z - 5.2, Math.PI / 2, 'kennewick', -1);
    this.spawnVehicle('police', 0x111827, -15, PASCO_AVE_Z - 5.2, Math.PI / 2, 'pasco', -1);
    this.spawnVehicle('police', 0x111827, -380, I182_Z + 7.5, -Math.PI / 2, 'i182', 1);
    this.spawnVehicle('police', 0x111827, -62, 160, 0, 'hwy395', -1);
  }

  private spawnNpc(
    x: number,
    z: number,
    hostile: boolean,
    patrolRadius = 18,
    personaIndex?: number,
    isOfficer = hostile
  ): NpcEntity {
    const civShirts = [0x3b82f6, 0x10b981, 0xf59e0b, 0xec4899, 0x8b5cf6, 0xe5e7eb, 0xf97316, 0x14b8a6, 0xdc2626, 0x0284c7, 0x84cc16];
    const civPants = [0x1e293b, 0x334155, 0x292524, 0x3f4f3c, 0x1e3a5f, 0x6b5b4a, 0x4b5563];
    const skinTones = [0xf5cfa0, 0xe8b892, 0xd8a175, 0xc08253, 0x9c6239, 0x7a4a2b, 0x5c3621, 0x3f2416];
    const hairTones = [0x151110, 0x2c221c, 0x4e3524, 0x7a542f, 0xb88f4c, 0x6b2f1c, 0x6b7280];

    const skinHex = skinTones[Math.floor(Math.random() * skinTones.length)];
    const hairHex = hairTones[Math.floor(Math.random() * hairTones.length)];
    const shirt = isOfficer ? 0x1e293b : civShirts[Math.floor(Math.random() * civShirts.length)];
    const pants = isOfficer ? 0x0f172a : civPants[Math.floor(Math.random() * civPants.length)];
    const rig = createPersonRig(
      this.textures,
      shirt,
      pants,
      hostile,
      isOfficer ? 'officer' : 'civilian',
      skinHex,
      hairHex
    );
    const y = getGroundHeight(x, z);
    rig.root.position.set(x, y, z);
    this.scene.add(rig.root);

    const id = this.nextNpcId++;
    const resolvedPersona = personaIndex !== undefined ? personaIndex % NPC_PERSONAS.length : (id - 1) % NPC_PERSONAS.length;

    const npc: NpcEntity = {
      id,
      rig,
      x,
      y,
      z,
      yaw: Math.random() * Math.PI * 2,
      homeX: x,
      homeZ: z,
      patrolRadius,
      walkPhase: Math.random() * 10,
      hostile,
      isOfficer,
      alive: true,
      health: isOfficer ? 75 : 35,
      fireCooldown: 1 + Math.random() * 1.4,
      speed: isOfficer ? 5.6 : 2.9,
      scaredTimer: 0,
      respawnTimer: 0,
      personaIndex: resolvedPersona,
      lineIndex: 0,
    };
    this.npcs.push(npc);
    return npc;
  }

  private spawnInitialPeople() {
    // Dedicated Tri-Cities quest-giver NPCs right beside their local landmarks
    const questHotspots: Array<[number, number, number]> = [
      [-115, 240, 0],   // Elena · Dutch Bros Coffee
      [-310, 456, 1],   // Coach Miller · Kamiakin High
      [-120, -318, 2],  // Ray · Pasco High / Tacos
      [-615, 345, 3],   // Sofia · Red Mountain Winery
      [-400, 275, 4],   // Tyler · Toyota Center Arena
      [-580, -124, 5],  // Dr. Patel · WSU Tri-Cities
      [285, 332, 6],    // Vinny · Wild River Casino
      [-10, 326, 7],    // Mrs. Alvarez · Mid-Columbia Library
      [120, 265, 8],    // Chief Brooks · Kennewick Fire #1
      [-255, 206, 9],   // Marcus · Columbia Center Mall
      [238, 42, 10],    // Grandpa Hank · Clover Island
      [-510, 154, 11],  // Chloe · Richland Waterfront
      [-610, 448, 12],  // Principal Rivera · Sagewood Elementary
      [-285, 588, 13],  // Coach Vance · Southridge High
      [240, -335, 14],  // Dusty Mike · Gesa Stadium
      [-40, 260, 15],   // Keton · US-395 Crew (Freight Depot)
      [-34, 268, 16],   // Jamalrius · Richland Lookout (Freight Depot)
    ];
    for (const [qx, qz, pIdx] of questHotspots) {
      this.spawnNpc(qx, qz, false, 10, pIdx);
    }

    const hotspots: Array<[number, number, number]> = [
      [-60, 255, 3],    // Right near start on Hwy 395 / Depot
      [-255, 206, 4],   // Mall plaza
      [30, 174, 3],     // Near Basin Armory
      [238, 42, 3],     // Clover Island boardwalk
      [-20, 270, 3],    // Freight Depot
      [110, 178, 3],    // Cable Bridge south
      [110, -176, 3],   // Pasco north
      [-510, 154, 3],   // Richland Waterfront
      [-270, -430, 3],  // Airport tarmac crew
      [165, 310, 2],    // WinCo Foods
      [-475, 112, 2],   // Kadlec Medical
      [280, 232, 3],    // Kennewick High
      [-595, 310, 2],   // Richland High
      [-20, -398, 2],   // Columbia Basin College
      [-145, 418, 3],   // Kennewick Houses
      [-625, 452, 3],   // Sagewood Neighborhood
      [100, 588, 2],    // Costco / Southridge
      [-410, 96, 2],    // REACH Museum
      [-665, 128, 2],   // The Parkway
      [-445, -242, 2],  // Chiawana High
    ];
    for (const [hx, hz, count] of hotspots) {
      for (let i = 0; i < count; i++) {
        this.spawnNpc(hx + (Math.random() - 0.5) * 26, hz + (Math.random() - 0.5) * 14, false, 20);
      }
    }
    // 16 Patrolling Walking Police Officers (peaceful on patrol, draw weapons & join any chase!)
    const patrolBeats: Array<[number, number]> = [
      [-54, 240],    // Near Depot / Hwy 395 start
      [28, 158],     // Basin Armory block
      [82, 168],     // Tri-City Threads storefront
      [-235, 200],   // Columbia Center Mall plaza
      [-182, 208],   // Mall Garage corner
      [222, 48],     // Clover Island River Diner
      [115, 165],    // Cable Bridge south approach
      [105, -165],   // Pasco downtown beat
      [-118, -278],  // Pasco Police Station front
      [-520, 255],   // Richland Drip Co. block
      [-488, 156],   // Richland Waterfront / Kadlec
      [-265, -415],  // Tri-Cities Airport terminal
      [268, 344],    // Wild River Casino front
      [-378, 290],   // Toyota Center Arena
      [-595, 442],   // Sagewood Elementary crosswalk
      [148, 315],    // WinCo Foods lot
    ];
    for (const [ox, oz] of patrolBeats) {
      this.spawnNpc(ox, oz, false, 24, undefined, true);
    }

    // Active armed SWAT/checkpoint guards
    this.spawnNpc(-526, 150, true, 16, undefined, true);
    this.spawnNpc(192, -200, true, 16, undefined, true);
    this.spawnNpc(40, 170, true, 16, undefined, true);
  }

  private spawnHiddenStashes() {
    const geo = new THREE.BoxGeometry(1.4, 1.0, 0.6);
    const mat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.75, roughness: 0.25, metalness: 0.85 });
    for (const [sx, sz] of STASH_COORDS) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sx, getGroundHeight(sx, sz) + 1.4, sz);
      this.scene.add(mesh);
      this.cashDrops.push({ mesh, x: sx, z: sz, amount: 1000, isStash: true, collected: false });
    }
  }

  private spawnCashDrop(x: number, z: number, amount: number) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.35, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.7, roughness: 0.3 })
    );
    mesh.position.set(x, getGroundHeight(x, z) + 0.55, z);
    this.scene.add(mesh);
    this.cashDrops.push({ mesh, x, z, amount, isStash: false, collected: false });
  }

  private killNpc(npc: NpcEntity, byPlayer: boolean) {
    if (!npc.alive) return;
    npc.alive = false;
    npc.respawnTimer = 26;
    npc.rig.root.rotation.x = Math.PI / 2;
    npc.rig.root.position.y = npc.y + 0.28;
    for (let i = 0; i < 6; i++) {
      this.spawnParticle(npc.x, npc.y + 1.1, npc.z, 0xdc2626, (Math.random() - 0.5) * 9, 4 + Math.random() * 4, (Math.random() - 0.5) * 9, 0.45);
    }
    this.spawnCashDrop(npc.x, npc.z, npc.hostile ? 280 : 120);
    if (byPlayer) {
      this.enemiesDefeated++;
      this.audio.playCrash(0.45);
      if (npc.hostile) {
        this.showToast('HOSTILE ELIMINATED', 'Cash dropped on the ground', 'gold', 1.8);
      } else {
        this.addWanted(1);
        this.showToast('PEDESTRIAN DOWN', '+1 Wanted · Grab the cash drop!', 'red', 1.8);
      }
    }
  }

  private triggerExplosion(x: number, y: number, z: number) {
    this.audio.playExplosion();
    for (let i = 0; i < 16; i++) {
      this.spawnParticle(
        x,
        y + 1.2,
        z,
        i % 2 === 0 ? 0xf97316 : 0xfef08a,
        (Math.random() - 0.5) * 26,
        6 + Math.random() * 14,
        (Math.random() - 0.5) * 26,
        0.75
      );
    }

    // Blast nearby NPCs
    for (const npc of this.npcs) {
      if (npc.alive && Math.hypot(npc.x - x, npc.z - z) < 18) {
        this.killNpc(npc, true);
      }
    }

    // Blast nearby barriers
    for (const b of this.world.breakableBarriers) {
      if (b.alive && Math.hypot(b.x - x, b.z - z) < 18) {
        b.alive = false;
        b.mesh.visible = false;
        this.barriersSmashed++;
        this.addCash(75);
      }
    }

    // Shove nearby vehicles
    for (const v of this.vehicles) {
      if (v === this.currentVehicle) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < 20 && d > 0.1) {
        v.x += ((v.x - x) / d) * 6;
        v.z += ((v.z - z) / d) * 6;
        v.speed = Math.max(v.speed, 10);
      }
    }

    this.addWanted(2);
    this.showToast('BOOM!', 'Explosion rocked the block', 'gold', 2.0);
  }

  public startGame() {
    this.audio.unlock();
    this.mode = 'playing';
    const ch = STORY_CHAPTERS[this.storyIdx % STORY_CHAPTERS.length];
    if (!this.storyComplete) this.showDialogue(ch.speaker, ch.dialogue);
    else this.showToast('FREE ROAM · TRI-CITIES', 'Drive, fly, switch Gabe/Lucas (V), or use Phone (P)', 'gold', 3.5);
    this.emitHud();
  }

  public switchCharacter() {
    this.audio.unlock();
    this.protagonist = this.protagonist === 'gabe' ? 'lucas' : 'gabe';
    const oldVisible = this.playerRig.root.visible;
    this.playerRig.root.visible = false;
    this.playerRig = this.protagonist === 'gabe' ? this.gabeRig : this.lucasRig;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible = oldVisible;
    this.playerRig.gunMesh.visible = this.equippedWeapon !== 'fists';
    this.audio.playChime(true);
    this.showToast(
      this.protagonist === 'gabe' ? 'SWITCHED TO GABE' : 'SWITCHED TO LUCAS',
      this.protagonist === 'gabe' ? 'Heavy Driver · Tougher vehicles' : 'Sharpshooter · +30% Gun Damage & Sprint',
      'blue',
      2.4
    );
    this.emitHud();
  }

  public toggleMap() {
    this.mapOpen = !this.mapOpen;
    if (this.mapOpen) {
      this.paused = false;
      this.phoneOpen = false;
      this.activeShop = null;
      this.activeBuilding = null;
    }
    this.emitHud();
  }

  public togglePhone() {
    this.phoneOpen = !this.phoneOpen;
    if (this.phoneOpen) {
      this.paused = false;
      this.mapOpen = false;
      this.activeShop = null;
      this.activeBuilding = null;
    }
    this.emitHud();
  }

  public togglePause() {
    if (this.mode !== 'playing') return;
    this.paused = !this.paused;
    if (this.paused) {
      this.keys.clear();
      this.isPointerDragging = false;
      try { if (document.pointerLockElement) document.exitPointerLock?.(); } catch { /* ignore */ }
    }
    this.emitHud();
  }

  public resumeGame() {
    this.paused = false;
    this.emitHud();
  }

  public returnToTitle() {
    this.paused = false;
    this.activeShop = null;
    this.activeBuilding = null;
    this.mapOpen = false;
    this.phoneOpen = false;
    this.keys.clear();
    this.mode = 'title';
    try { if (document.pointerLockElement) document.exitPointerLock?.(); } catch { /* ignore */ }
    this.emitHud();
  }

  public setWaypoint(x: number, z: number) {
    this.waypoint = { x, z };
    this.waypointBeam.visible = true;
    this.waypointBeam.position.set(x, getGroundHeight(x, z) + 110, z);
    this.showToast('GPS WAYPOINT SET', 'Follow the purple beacon', 'blue', 2.0);
    this.emitHud();
  }

  public phoneSpawnRide(kind: VehicleKind) {
    const prices: Record<VehicleKind, number> = {
      hypercar: 400,
      semi: 500,
      muscle: 300,
      bike: 200,
      suv: 350,
      helicopter: 900,
      sports: 300,
      pickup: 250,
      police: 600,
      plane: 900,
    };
    const cost = prices[kind] ?? 300;
    if (this.cash < cost) return;
    this.cash -= cost;
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const pyaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;
    const sx = px - Math.cos(pyaw) * 8;
    const sz = pz + Math.sin(pyaw) * 8;
    const palette: Record<string, number> = {
      hypercar: 0xf43f5e,
      semi: 0xb92b27,
      muscle: 0xf59e0b,
      bike: 0x06b6d4,
      suv: 0x18181b,
      helicopter: 0x0f766e,
    };
    const v = this.spawnVehicle(kind, palette[kind] ?? 0x3b82f6, sx, sz, pyaw, 'parked', 1, 2);
    this.audio.playCashRegister();
    this.phoneOpen = false;
    this.showToast('RIDE DELIVERED', `${v.rig.displayName} parked right beside you`, 'green', 2.6);
    this.writeSave();
    this.emitHud();
  }

  public phoneBribeCops() {
    if (this.wantedLevel === 0 || this.cash < 1500) return;
    this.cash -= 1500;
    this.wantedLevel = 0;
    this.wantedCooldown = 0;
    this.bustProgress = 0;
    this.audio.playCashRegister();
    this.phoneOpen = false;
    this.showToast('WSP BRIBED', 'All wanted stars cleared', 'green', 2.6);
    this.writeSave();
    this.emitHud();
  }

  public phoneCallMedic() {
    if (this.cash < 250) return;
    this.cash -= 250;
    this.health = 100;
    this.armor = 100;
    this.audio.playCashRegister();
    this.phoneOpen = false;
    this.showToast('MEDKIT DELIVERED', 'Health & Armor restored to 100%', 'green', 2.4);
    this.writeSave();
    this.emitHud();
  }

  public dismissDialogue() {
    this.dialogueSpeaker = null;
    this.dialogueText = null;
    this.dialogueTimer = 0;
    this.emitHud();
  }

  private showDialogue(speaker: string, text: string) {
    this.dialogueSpeaker = speaker;
    this.dialogueText = text;
    this.dialogueTimer = 11;
  }

  private updateSideQuestBeacon() {
    const sq = this.activeSideQuest;
    if (!sq) {
      this.sideQuestRing.visible = false;
      this.sideQuestBeam.visible = false;
      return;
    }
    const y = getGroundHeight(sq.targetX, sq.targetZ);
    this.sideQuestRing.visible = true;
    this.sideQuestBeam.visible = true;
    this.sideQuestRing.position.set(sq.targetX, y + 0.4, sq.targetZ);
    this.sideQuestBeam.position.set(sq.targetX, y + 105, sq.targetZ);
  }

  private findTalkableNpc(maxDist: number): NpcEntity | null {
    if (this.activeInterior || this.currentVehicle) return null;
    let best: NpcEntity | null = null;
    let bestD = maxDist;
    for (const n of this.npcs) {
      if (!n.alive || n.hostile) continue;
      const d = Math.hypot(n.x - this.playerX, n.z - this.playerZ);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  private findTalkableIndoorNpc(maxDist: number): IndoorNpc | null {
    if (!this.activeInterior) return null;
    let best: IndoorNpc | null = null;
    let bestD = maxDist;
    for (const n of this.activeInterior.built.indoorNpcs) {
      const d = Math.hypot(n.x - this.playerX, n.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  public talkToNearbyNpc() {
    this.audio.unlock();
    if (this.mode !== 'playing' || this.paused || this.activeShop || this.activeBuilding || this.mapOpen || this.phoneOpen || this.wasted || this.busted) return;

    if (this.activeInterior) {
      const indoor = this.findTalkableIndoorNpc(8.0);
      if (!indoor) return;
      indoor.facingOverrideYaw = Math.atan2(-(this.playerX - indoor.x), -(this.playerZ - indoor.z));
      indoor.facingTimer = 4.0;
      const line = indoor.lines[indoor.lineIndex % indoor.lines.length];
      indoor.lineIndex++;
      this.showDialogue(`${indoor.name} · ${indoor.role}`, line);
      this.audio.playChime(true);
      this.emitHud();
      return;
    }

    const npc = this.findTalkableNpc(7.5);
    if (!npc) return;

    npc.yaw = Math.atan2(-(this.playerX - npc.x), -(this.playerZ - npc.z));
    const persona = NPC_PERSONAS[npc.personaIndex] ?? NPC_PERSONAS[0];
    const line = persona.lines[npc.lineIndex % persona.lines.length];
    npc.lineIndex++;

    const questDef = persona.questId ? SIDE_QUESTS.find((q) => q.id === persona.questId) : undefined;
    if (questDef && !this.completedSideQuests.has(questDef.id) && this.activeSideQuest?.id !== questDef.id) {
      this.activeSideQuest = questDef;
      this.updateSideQuestBeacon();
      this.showDialogue(`${persona.name} · ${persona.role}`, questDef.intro);
      this.showToast(`SIDE QUEST · ${questDef.title.toUpperCase()}`, `Follow the cyan beacon · +$${questDef.reward.toLocaleString()}`, 'blue', 3.4);
    } else {
      this.showDialogue(`${persona.name} · ${persona.role}`, line);
    }
    this.audio.playChime(true);
    this.emitHud();
  }

  public startNextSideQuest() {
    this.audio.unlock();
    if (this.activeSideQuest) {
      this.phoneOpen = false;
      this.showDialogue(this.activeSideQuest.giver, this.activeSideQuest.intro);
      this.showToast('SIDE QUEST ACTIVE', this.activeSideQuest.objective, 'blue', 2.8);
      this.emitHud();
      return;
    }
    const next = SIDE_QUESTS.find((q) => !this.completedSideQuests.has(q.id));
    this.phoneOpen = false;
    if (!next) {
      this.showToast('ALL SIDE QUESTS DONE', `Completed ${SIDE_QUESTS.length}/${SIDE_QUESTS.length} Tri-Cities hustles!`, 'gold', 3.2);
      this.emitHud();
      return;
    }
    this.activeSideQuest = next;
    this.updateSideQuestBeacon();
    this.audio.playChime(true);
    this.showDialogue(next.giver, next.intro);
    this.showToast(`SIDE QUEST · ${next.title.toUpperCase()}`, `Follow the cyan beacon · +$${next.reward.toLocaleString()}`, 'blue', 3.4);
    this.emitHud();
  }

  public openShop(shopId: ShopId) {
    this.audio.unlock();
    this.activeShop = shopId;
    this.activeBuilding = null;
    this.mapOpen = false;
    this.phoneOpen = false;
    this.emitHud();
  }

  public closeShop() {
    this.activeShop = null;
    this.emitHud();
  }

  public openBuildingActivity() {
    this.audio.unlock();
    if (!this.activeInterior) return;
    const { door } = this.activeInterior;
    if (door.shopId) {
      this.openShop(door.shopId);
      return;
    }
    this.activeBuilding = { id: door.id, label: door.label, theme: door.theme };
    this.activeShop = null;
    this.mapOpen = false;
    this.phoneOpen = false;
    this.emitHud();
  }

  public closeBuildingActivity() {
    this.activeBuilding = null;
    this.emitHud();
  }

  public applyBuildingAction(res: BuildingActionResult) {
    this.audio.unlock();
    if (typeof res.cashDelta === 'number') {
      this.cash = Math.max(0, this.cash + res.cashDelta);
      if (this.cash > this.bestCash) this.bestCash = this.cash;
      this.audio.playCashRegister();
    }
    if (res.setFullHealth) this.health = 100;
    else if (typeof res.healthDelta === 'number') this.health = THREE.MathUtils.clamp(this.health + res.healthDelta, 5, 100);

    if (res.setFullArmor) this.armor = 100;
    else if (typeof res.armorDelta === 'number') this.armor = THREE.MathUtils.clamp(this.armor + res.armorDelta, 0, 100);

    if (res.clearWanted) {
      this.wantedLevel = 0;
      this.wantedCooldown = 0;
      this.bustProgress = 0;
    }
    if (res.buyHouseId && !this.ownedHouses.includes(res.buyHouseId)) {
      this.ownedHouses.push(res.buyHouseId);
      this.audio.playChime(true);
    }
    if (res.collectRent && this.pendingRent > 0) {
      this.addCash(this.pendingRent);
      this.pendingRent = 0;
      this.audio.playCashRegister();
    }
    if (res.revealStash) {
      const stash = this.cashDrops.find((d) => d.isStash && !d.collected);
      if (stash) {
        this.setWaypoint(stash.x, stash.z);
        this.activeBuilding = null;
      } else {
        this.showToast('ALL STASHES FOUND', 'You already collected every golden briefcase!', 'gold', 2.4);
      }
    }
    if (res.spawnSemi) {
      const sx = this.outsideReturn.x - 10;
      const sz = this.outsideReturn.z - 8;
      this.spawnVehicle('semi', 0xb92b27, sx, sz, 0, 'parked', 1, 2);
      this.showToast('SEMI TRUCK READY', 'Parked right outside the Freight Depot!', 'gold', 2.6);
    }
    if (res.repairVehicle && this.currentVehicle) {
      this.currentVehicle.health = 100;
    }
    if (res.toast) {
      this.showToast(res.toast.text, res.toast.sub, res.toast.tone, 2.8);
    }
    this.writeSave();
    this.emitHud();
  }

  public buyShopItem(item: ShopItem) {
    this.audio.unlock();
    if (this.cash < item.price) return;

    if (item.kind === 'weapon' && item.weaponId) {
      if (this.ownedWeapons.includes(item.weaponId)) return;
      this.cash -= item.price;
      this.ownedWeapons.push(item.weaponId);
      this.ammo[item.weaponId] = Math.max(this.ammo[item.weaponId], item.ammoAmount ?? 40);
      this.equippedWeapon = item.weaponId;
      this.playerRig.gunMesh.visible = true;
      this.showToast(`BOUGHT ${item.name.toUpperCase()}`, 'Press 1–6 or scroll wheel to switch weapons', 'green', 2.6);
    } else if (item.kind === 'ammo') {
      this.cash -= item.price;
      this.ammo.pistol += 48;
      this.ammo.smg += 120;
      this.ammo.shotgun += 24;
      this.ammo.rifle += 75;
      this.ammo.rpg += 5;
      this.showToast('AMMO RESTOCKED', 'All owned guns & RPG topped up', 'green', 2.2);
    } else if (item.kind === 'armor') {
      this.cash -= item.price;
      this.armor = 100;
      if (item.shop === 'diner') this.health = 100;
      this.showToast('ARMOR RESTORED', '100% Kevlar protection equipped', 'green', 2.2);
    } else if (item.kind === 'health') {
      this.cash -= item.price;
      this.health = 100;
      this.showToast('FULL HEALTH', 'Back in fighting shape', 'green', 2.0);
    } else if (item.kind === 'upgrade' && item.upgradeKey) {
      if (this.upgrades[item.upgradeKey]) return;
      this.cash -= item.price;
      this.upgrades[item.upgradeKey] = true;
      this.showToast(`${item.name.toUpperCase()} INSTALLED`, 'Upgrade active across all vehicles', 'gold', 3.0);
    } else if (item.kind === 'paint' && item.paintHex !== undefined) {
      this.cash -= item.price;
      if (this.currentVehicle) {
        for (const pm of this.currentVehicle.rig.paintMaterials) pm.color.setHex(item.paintHex);
        this.showToast(`PAINTED ${item.name.toUpperCase()}`, this.currentVehicle.rig.displayName, 'blue', 2.4);
      }
    } else if (item.kind === 'clothing' && item.clothingSlot) {
      if (!this.ownedClothes.includes(item.id)) {
        this.cash -= item.price;
        this.ownedClothes.push(item.id);
      }
      this.setEquippedClothingItem(item);
      this.showToast(`EQUIPPED ${item.name.toUpperCase()}`, 'Fresh Tri-Cities drip locked in', 'blue', 2.4);
    }

    this.audio.playCashRegister();
    this.writeSave();
    this.emitHud();
  }

  public equipClothing(itemId: string) {
    if (!this.ownedClothes.includes(itemId)) return;
    const item = SHOP_ITEMS.find((i) => i.id === itemId && i.kind === 'clothing');
    if (!item) return;
    this.setEquippedClothingItem(item);
    this.showToast(`WEARING ${item.name.toUpperCase()}`, 'Outfit updated on character', 'blue', 2.0);
    this.writeSave();
    this.emitHud();
  }

  private setEquippedClothingItem(item: ShopItem) {
    if (item.clothingSlot === 'shirt') this.equippedOutfit.shirt = item.id;
    else if (item.clothingSlot === 'cap') this.equippedOutfit.cap = item.id;
    else if (item.clothingSlot === 'pants' || item.clothingSlot === 'shorts') this.equippedOutfit.bottom = item.id;
    else if (item.clothingSlot === 'shoes') this.equippedOutfit.shoes = item.id;
    this.applyCurrentOutfit();
  }

  private applyCurrentOutfit() {
    const shirtItem = SHOP_ITEMS.find((i) => i.id === this.equippedOutfit.shirt);
    const capItem = SHOP_ITEMS.find((i) => i.id === this.equippedOutfit.cap);
    const bottomItem = SHOP_ITEMS.find((i) => i.id === this.equippedOutfit.bottom);
    const shoeItem = SHOP_ITEMS.find((i) => i.id === this.equippedOutfit.shoes);
    const visuals = {
      shirtHex: shirtItem?.clothingHex ?? 0xc8372d,
      shirtAccentHex: shirtItem?.clothingAccentHex,
      capHex: capItem?.clothingHex ?? 0x262b33,
      capAccentHex: capItem?.clothingAccentHex,
      capStyle: capItem?.capStyle ?? 'backwards',
      bottomHex: bottomItem?.clothingHex ?? 0x243447,
      isShorts: bottomItem?.clothingSlot === 'shorts',
      shoeHex: shoeItem?.clothingHex ?? 0xf4f4f5,
      shoeAccentHex: shoeItem?.clothingAccentHex,
    };
    this.gabeRig.applyOutfit?.(visuals);
    this.lucasRig.applyOutfit?.(visuals);
  }

  public selectWeapon(id: WeaponId) {
    if (!this.ownedWeapons.includes(id)) return;
    this.equippedWeapon = id;
    this.playerRig.gunMesh.visible = id !== 'fists';
    this.emitHud();
  }

  private cycleWeapon(delta: number) {
    const owned = WEAPON_ORDER.filter((w) => this.ownedWeapons.includes(w));
    if (owned.length <= 1) return;
    this.selectWeapon(owned[(owned.indexOf(this.equippedWeapon) + delta + owned.length) % owned.length]);
  }

  private fireWeapon() {
    if (this.mode !== 'playing' || this.paused || this.activeShop || this.activeBuilding || this.mapOpen || this.phoneOpen || this.wasted || this.busted || this.fireCooldown > 0) return;
    if (this.currentVehicle?.rig.isAircraft) return;

    const spec = WEAPON_SPECS[this.equippedWeapon];
    if (spec.id !== 'fists' && this.ammo[spec.id] <= 0) {
      this.showToast('OUT OF AMMO', 'Visit Basin Armory on Kennewick Ave', 'red', 1.8);
      this.fireCooldown = 0.4;
      return;
    }

    this.fireCooldown = 1 / spec.fireRate;
    if (spec.id !== 'fists') this.ammo[spec.id] = Math.max(0, this.ammo[spec.id] - 1);
    this.audio.playGunshot(spec.id);

    const originX = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const originY = (this.currentVehicle ? this.currentVehicle.y : this.playerY) + 1.55;
    const originZ = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const baseYaw = (this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw) + this.manualCamYawOffset;

    if (spec.explosive) {
      // Launch glowing RPG rocket!
      const dirX = -Math.sin(baseYaw);
      const dirZ = -Math.cos(baseYaw);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff6b2b })
      );
      mesh.position.set(originX + dirX * 2.2, originY, originZ + dirZ * 2.2);
      this.scene.add(mesh);
      this.rockets.push({ mesh, x: mesh.position.x, y: originY, z: mesh.position.z, vx: dirX * 68, vy: -1.5, vz: dirZ * 68, life: 2.2 });
      return;
    }

    const dmgMult = this.protagonist === 'lucas' ? 1.3 : 1.0;

    for (const npc of this.npcs) {
      if (npc.alive && !npc.hostile && Math.hypot(npc.x - originX, npc.z - originZ) < 42) npc.scaredTimer = 6.0;
    }

    for (let p = 0; p < spec.pellets; p++) {
      const yaw = baseYaw + (Math.random() - 0.5) * spec.spread * 2;
      const dirX = -Math.sin(yaw);
      const dirZ = -Math.cos(yaw);
      let hitDist = spec.range;

      for (const npc of this.npcs) {
        if (!npc.alive) continue;
        const dx = npc.x - originX;
        const dz = npc.z - originZ;
        const proj = dx * dirX + dz * dirZ;
        if (proj > 0 && proj < hitDist && Math.abs(dx * dirZ - dz * dirX) < 2.1) {
          hitDist = proj;
          npc.health -= spec.damage * dmgMult;
          this.spawnParticle(npc.x, npc.y + 1.3, npc.z, 0xef4444, dirX * 5, 3, dirZ * 5, 0.35);
          if (npc.health <= 0) this.killNpc(npc, true);
          else if (npc.isOfficer) {
            npc.hostile = true;
            npc.rig.gunMesh.visible = true;
            if (this.wantedLevel < 2) this.addWanted(1);
          } else if (!npc.hostile) npc.scaredTimer = 8;
        }
      }

      for (const b of this.world.breakableBarriers) {
        if (!b.alive) continue;
        const dx = b.x - originX;
        const dz = b.z - originZ;
        const proj = dx * dirX + dz * dirZ;
        if (proj > 0 && proj < hitDist && Math.abs(dx * dirZ - dz * dirX) < 2.2) {
          b.alive = false;
          b.mesh.visible = false;
          this.barriersSmashed++;
          this.addCash(40);
          this.spawnParticle(b.x, getGroundHeight(b.x, b.z) + 1.1, b.z, 0xf97316, (Math.random() - 0.5) * 9, 6, (Math.random() - 0.5) * 9, 0.55);
        }
      }

      if (spec.id !== 'fists') {
        const pts = [new THREE.Vector3(originX, originY, originZ), new THREE.Vector3(originX + dirX * hitDist, originY - 0.1, originZ + dirZ * hitDist)];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: spec.tracerColor, transparent: true, opacity: 0.92 }));
        this.scene.add(line);
        this.tracers.push({ line, life: 0.08 });
        this.spawnParticle(originX + dirX * 1.4, originY, originZ + dirZ * 1.4, 0xfef08a, dirX * 4, 1, dirZ * 4, 0.14);
      }
    }

    if (spec.id !== 'fists' && this.wantedLevel < 2 && Math.random() < 0.22) this.addWanted(1);
  }

  private damagePlayer(amount: number) {
    if (this.wasted || this.busted || this.mode !== 'playing') return;
    let remaining = this.protagonist === 'gabe' && this.currentVehicle ? amount * 0.75 : amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, remaining * 0.75);
      this.armor -= absorbed;
      remaining -= absorbed;
    }
    this.health = Math.max(0, this.health - remaining);
    if (this.health <= 0) {
      this.wasted = true;
      this.wastedTimer = 2.6;
      this.audio.playChime(false);
    }
  }

  public setTimeOfDay(tod: TimeOfDay) {
    this.timeOfDay = tod;
    this.applyTimeOfDay(tod);
    this.emitHud();
  }

  private applyTimeOfDay(tod: TimeOfDay) {
    if (tod === 'golden') {
      this.scene.background = new THREE.Color(0xc5d9ec);
      this.fog.color.setHex(0xdccbb4);
      this.fog.density = 0.00095;
      this.hemiLight.color.setHex(0xb4d8f8);
      this.hemiLight.groundColor.setHex(0x8c6d48);
      this.hemiLight.intensity = 0.9;
      this.sunLight.color.setHex(0xffdfa3);
      this.sunLight.intensity = 2.05;
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.08;
    } else if (tod === 'noon') {
      this.scene.background = new THREE.Color(0x8bc2eb);
      this.fog.color.setHex(0xc8deee);
      this.fog.density = 0.0008;
      this.hemiLight.color.setHex(0xd8ecff);
      this.hemiLight.groundColor.setHex(0x8a7559);
      this.hemiLight.intensity = 1.05;
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 2.1;
      this.rimLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.0;
    } else if (tod === 'sunset') {
      this.scene.background = new THREE.Color(0xdf8c63);
      this.fog.color.setHex(0xd0896a);
      this.fog.density = 0.0012;
      this.hemiLight.color.setHex(0xffba8c);
      this.hemiLight.groundColor.setHex(0x4a3140);
      this.hemiLight.intensity = 0.78;
      this.sunLight.color.setHex(0xff9955);
      this.sunLight.intensity = 2.25;
      this.rimLight.color.setHex(0x7c7db8);
      this.rimLight.intensity = 0.7;
      this.renderer.toneMappingExposure = 1.06;
    } else {
      this.scene.background = new THREE.Color(0x0c1424);
      this.fog.color.setHex(0x121d33);
      this.fog.density = 0.0014;
      this.hemiLight.color.setHex(0x3a568a);
      this.hemiLight.groundColor.setHex(0x121824);
      this.hemiLight.intensity = 0.6;
      this.sunLight.color.setHex(0x9fb8e8);
      this.sunLight.intensity = 0.8;
      this.rimLight.color.setHex(0xffb56b);
      this.rimLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.15;
    }

    const nightBoost = tod === 'night' ? 1.85 : tod === 'sunset' ? 1.15 : 0.4;
    for (const m of this.world.nightLights) {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && 'emissiveIntensity' in mat) mat.emissiveIntensity = nightBoost;
    }
    for (const v of this.vehicles) {
      for (const hl of v.rig.headlights) (hl.material as THREE.MeshStandardMaterial).emissiveIntensity = tod === 'night' ? 2.4 : 0.7;
    }
  }

  public cycleCamera() {
    const order: CameraMode[] = ['chase', 'far', 'hood'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.manualCamYawOffset = 0;
    this.emitHud();
  }

  public cycleRadio() {
    this.audio.unlock();
    const order: RadioStation[] = ['off', 'rock', 'synth'];
    this.radioStation = order[(order.indexOf(this.radioStation) + 1) % order.length];
    this.audio.setRadioStation(this.radioStation);
    this.showToast(
      this.radioStation === 'rock' ? 'BASIN ROCK 99.1 FM' : this.radioStation === 'synth' ? 'LEONIDA SYNTH FM' : 'RADIO OFF',
      this.radioStation === 'off' ? 'Engine & road audio only' : 'Now playing procedural station',
      'blue',
      2.0
    );
    this.emitHud();
  }

  public toggleMute() {
    this.audio.unlock();
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.emitHud();
  }

  public triggerInteract() {
    this.audio.unlock();
    if (this.mode !== 'playing' || this.activeShop || this.mapOpen || this.phoneOpen || this.wasted || this.busted) return;

    // 1. Inside a building: press E near Exit pad (or anywhere inside) to exit back outside
    if (this.activeInterior) {
      this.exitInterior(true);
      this.emitHud();
      return;
    }

    if (this.currentVehicle) {
      const v = this.currentVehicle;
      v.isPlayer = false;
      this.currentVehicle = null;
      this.playerX = v.x - Math.cos(v.yaw) * (v.rig.width * 0.8 + 1.4);
      this.playerZ = v.z + Math.sin(v.yaw) * (v.rig.width * 0.8 + 1.4);
      this.playerY = Math.max(v.y, getGroundHeight(this.playerX, this.playerZ));
      this.playerYaw = v.yaw;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.root.visible = true;
      this.playerRig.gunMesh.visible = this.equippedWeapon !== 'fists';
    } else {
      // Check nearby enterable building door FIRST if player is standing right on the mat
      const nearDoor = this.findNearestDoor(5.6);
      if (nearDoor) {
        this.enterBuilding(nearDoor);
        this.emitHud();
        return;
      }

      const target = this.findNearestVehicle(10.5);
      if (target) {
        this.currentVehicle = target;
        target.isPlayer = true;
        target.isTraffic = false;
        this.playerRig.root.visible = false;
        this.audio.playChime(true);
        if (target.kind === 'plane') this.showToast('COLUMBIA PROP PLANE', 'W/S Throttle · A/D Turn · Space Climb · Q Descend', 'blue', 3.8);
        else if (target.kind === 'helicopter') this.showToast('TRI-CITIES CHOPPER', 'Space Lift · Q Descend · W/S Fly · A/D Spin', 'blue', 3.8);
        else if (target.kind === 'police') {
          this.addWanted(2);
          this.showToast('WSP CRUISER STOLEN', 'Wanted level increased!', 'red', 2.8);
        } else if (target.kind === 'semi') {
          this.addWanted(1);
          this.addCash(250);
          this.showToast('SEMI TRUCK HIJACKED', '+$250 · Blast H horn or smash barriers!', 'gold', 2.8);
        } else {
          this.addWanted(1);
          this.showToast(`${target.rig.displayName.toUpperCase()} STOLEN`, 'Hold Shift for boost · Space to drift', 'gold', 2.4);
        }
      }
    }
    this.emitHud();
  }

  private findNearestDoor(maxDist: number): BuildingDoor | null {
    if (this.activeInterior || this.currentVehicle) return null;
    let best: BuildingDoor | null = null;
    let bestD = maxDist;
    for (const d of this.buildingDoors) {
      const dist = Math.hypot(d.x - this.playerX, d.z - this.playerZ);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  private enterBuilding(door: BuildingDoor) {
    this.outsideReturn = { x: this.playerX, y: this.playerY, z: this.playerZ, yaw: this.playerYaw };
    const built = buildInteriorScene(door, this.textures);
    const alreadyLooted = this.collectedInteriorCash.has(door.id);
    if (alreadyLooted && built.lootMesh) built.lootMesh.visible = false;

    this.scene.add(built.group);
    this.activeInterior = { door, built, exitCooldown: 1.0, lootCollected: alreadyLooted };

    this.playerX = built.spawnX;
    this.playerY = 0;
    this.playerZ = built.spawnZ;
    this.playerYaw = 0; // Face north straight into the room
    this.playerVy = 0;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible = true;

    // Snap camera right behind player indoors so it never flies across the map
    this.camPosCurrent.set(this.playerX, 3.2, this.playerZ + 6.5);
    this.camLookCurrent.set(this.playerX, 1.8, this.playerZ - 4.0);
    this.manualCamYawOffset = 0;
    this.bustProgress = 0;

    this.audio.playChime(true);
    this.showToast(
      door.label.toUpperCase(),
      door.shopId ? 'Press B at counter for Shop · E or green pad to Exit' : 'Press B for actions · E or green pad to Exit',
      'blue',
      3.0
    );
  }

  private exitInterior(restorePos = true) {
    if (!this.activeInterior) return;
    const { built, door } = this.activeInterior;
    this.scene.remove(built.group);
    built.dispose();
    this.activeInterior = null;
    this.activeBuilding = null;

    if (restorePos) {
      this.playerX = door.x - Math.sin(door.outYaw) * 2.2;
      this.playerZ = door.z - Math.cos(door.outYaw) * 2.2;
      this.playerY = getGroundHeight(this.playerX, this.playerZ);
      this.playerYaw = door.outYaw;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.camPosCurrent.set(this.playerX + Math.sin(this.playerYaw) * 8.5, this.playerY + 4.4, this.playerZ + Math.cos(this.playerYaw) * 8.5);
      this.camLookCurrent.set(this.playerX, this.playerY + 1.5, this.playerZ);
    }
    this.audio.playChime(true);
  }

  public teleportTo(id: LandmarkId) {
    this.audio.unlock();
    if (this.activeInterior) this.exitInterior(false);
    const lm = LANDMARKS[id];
    const y = getGroundHeight(lm.x, lm.z);
    if (this.currentVehicle) {
      const v = this.currentVehicle;
      v.x = lm.x;
      v.z = lm.z;
      v.y = y;
      v.yaw = lm.yaw;
      v.speed = 0;
      v.vy = 0;
      v.pitch = 0;
      v.roll = 0;
      v.trailerYaw = lm.yaw;
      v.trailerX = lm.x + Math.sin(lm.yaw) * 3.1;
      v.trailerZ = lm.z + Math.cos(lm.yaw) * 3.1;
    } else {
      this.playerX = lm.x;
      this.playerZ = lm.z;
      this.playerY = y;
      this.playerYaw = lm.yaw;
    }
    this.manualCamYawOffset = 0;
    this.emitHud();
  }

  public respawnRig() {
    this.teleportTo('depot');
    this.health = 100;
    this.wantedLevel = 0;
    this.bustProgress = 0;
    if (this.currentVehicle) this.currentVehicle.health = 100;
    this.emitHud();
  }

  private findNearestVehicle(maxDist: number): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      if (v === this.currentVehicle) continue;
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  private findNearbyShop(): ShopId | null {
    if (this.activeInterior) {
      if (this.activeInterior.built.shopPos) return this.activeInterior.built.shopPos.shopId;
      return this.activeInterior.door.shopId ?? null;
    }
    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    for (const s of SHOP_ZONES) {
      if (Math.hypot(px - s.x, pz - s.z) < s.radius) return s.id;
    }
    return null;
  }

  private addCash(amount: number) {
    this.cash += amount;
    if (this.cash > this.bestCash) this.bestCash = this.cash;
    this.writeSave();
  }

  private addWanted(stars: number) {
    this.wantedLevel = Math.min(5, Math.max(this.wantedLevel, stars));
    this.wantedCooldown = 20 + this.wantedLevel * 4;
  }

  private showToast(text: string, sub: string, tone: 'gold' | 'green' | 'red' | 'blue', duration = 3.0) {
    this.toastText = text;
    this.toastSub = sub;
    this.toastTone = tone;
    this.toastTimer = duration;
  }

  private spawnParticle(x: number, y: number, z: number, color: number, vx: number, vy: number, vz: number, maxLife = 0.55) {
    for (const p of this.particles) {
      if (p.life <= 0) {
        p.mesh.position.set(x, y, z);
        p.mesh.scale.setScalar(1);
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
        p.mesh.visible = true;
        p.vx = vx; p.vy = vy; p.vz = vz;
        p.life = maxLife; p.maxLife = maxLife;
        return;
      }
    }
  }

  private updateMissionBeacon() {
    const ch = STORY_CHAPTERS[this.storyIdx % STORY_CHAPTERS.length];
    const y = getGroundHeight(ch.targetX, ch.targetZ);
    this.world.missionRing.visible = !this.storyComplete;
    this.world.missionBeam.visible = !this.storyComplete;
    this.world.missionRing.position.set(ch.targetX, y + 0.35, ch.targetZ);
    this.world.missionBeam.position.set(ch.targetX, y + 110, ch.targetZ);
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.mode !== 'playing' || this.activeShop || this.mapOpen) return;
    this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) e.preventDefault();
    this.keys.add(code);

    if (this.mode === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }

    if (code === 'Escape') {
      if (this.activeShop || this.activeBuilding || this.mapOpen || this.phoneOpen) {
        this.activeShop = null;
        this.activeBuilding = null;
        this.mapOpen = false;
        this.phoneOpen = false;
        this.emitHud();
      } else {
        this.togglePause();
      }
      return;
    }

    if (this.paused) return;

    if (!e.repeat) {
      if (code === 'Tab' || code === 'KeyN') { this.toggleMap(); return; }
      if (code === 'KeyP') { this.togglePhone(); return; }
      if (code === 'KeyV') { this.switchCharacter(); return; }
      if (this.dialogueText && (code === 'Enter' || code === 'Space') && !this.currentVehicle?.rig.isAircraft) {
        this.dismissDialogue();
        return;
      }
      if (code === 'KeyB') {
        if (this.activeShop) this.closeShop();
        else if (this.activeBuilding) this.closeBuildingActivity();
        else if (this.activeInterior) this.openBuildingActivity();
        else {
          const shop = this.findNearbyShop();
          if (shop) this.openShop(shop);
        }
      }
      if (code === 'KeyE' || code === 'KeyF') this.triggerInteract();
      if (code === 'KeyT') this.talkToNearbyNpc();
      if (code === 'KeyC') this.cycleCamera();
      if (code === 'KeyR') this.cycleRadio();
      if (code === 'KeyM') this.toggleMute();
      if (code === 'Digit1') this.selectWeapon('fists');
      if (code === 'Digit2') this.selectWeapon('pistol');
      if (code === 'Digit3') this.selectWeapon('smg');
      if (code === 'Digit4') this.selectWeapon('shotgun');
      if (code === 'Digit5') this.selectWeapon('rifle');
      if (code === 'Digit6') this.selectWeapon('rpg');
      if (code === 'KeyG' || code === 'ControlLeft') this.fireWeapon();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);

  private handleContextMenu = (e: MouseEvent) => {
    if (this.mode === 'playing') e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    if (e.button === 2 && this.mode === 'playing' && !this.paused && !this.activeShop && !this.activeBuilding && !this.mapOpen && !this.phoneOpen) {
      try { this.renderer.domElement.requestPointerLock?.(); } catch { /* iframe fallback uses direct mouse delta */ }
      return;
    }
    this.isPointerDragging = true;
    this.pointerMoved = false;
    this.pointerDownX = e.clientX;
    this.lastPointerX = e.clientX;
    this.lastMoveX = e.clientX;
    this.lastMoveY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.mode !== 'playing' || this.paused || this.activeShop || this.activeBuilding || this.mapOpen || this.phoneOpen) {
      this.lastMoveX = e.clientX;
      this.lastMoveY = e.clientY;
      return;
    }

    let dx = 0;
    let dy = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (this.lastMoveX >= 0 && this.lastMoveY >= 0) {
      dx = e.clientX - this.lastMoveX;
      dy = e.clientY - this.lastMoveY;
    }
    this.lastMoveX = e.clientX;
    this.lastMoveY = e.clientY;

    if (Math.abs(dx) > 120 || Math.abs(dy) > 120) return;
    if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
      this.manualCamYawOffset -= dx * 0.0044;
      this.manualCamPitchOffset = THREE.MathUtils.clamp(this.manualCamPitchOffset + dy * 0.0034, -0.32, 0.72);
      this.mouseLookIdle = 0;
    }

    if (this.isPointerDragging) {
      if (Math.abs(e.clientX - this.pointerDownX) > 6) this.pointerMoved = true;
      this.lastPointerX = e.clientX;
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.button === 0 && this.isPointerDragging && !this.pointerMoved && this.mode === 'playing' && !this.paused && !this.activeShop && !this.activeBuilding && !this.mapOpen && !this.phoneOpen) {
      this.fireWeapon();
    }
    this.isPointerDragging = false;
  };

  private resolveStaticCollisions(
    x: number,
    z: number,
    radius: number,
    entityY = 0
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    let nx = x;
    let nz = z;
    let hit = false;
    let outNx = 0;
    let outNz = 0;

    // Run 2 iterations so corner intersections resolve cleanly without clipping
    for (let iter = 0; iter < 2; iter++) {
      for (const c of STATIC_COLLIDERS) {
        if (entityY > c.height + 0.5) continue;
        const cx = Math.max(c.minX, Math.min(nx, c.maxX));
        const cz = Math.max(c.minZ, Math.min(nz, c.maxZ));
        const dx = nx - cx;
        const dz = nz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          hit = true;
          const dist = Math.sqrt(dSq);
          if (dist > 0.001) {
            const pen = radius - dist;
            const px = dx / dist;
            const pz = dz / dist;
            nx += px * pen;
            nz += pz * pen;
            outNx = px;
            outNz = pz;
          } else {
            // Inside box: push out along nearest edge (fixes phantom teleport across big malls!)
            const dLeft = Math.abs(nx - c.minX);
            const dRight = Math.abs(c.maxX - nx);
            const dTop = Math.abs(nz - c.minZ);
            const dBottom = Math.abs(c.maxZ - nz);
            const minD = Math.min(dLeft, dRight, dTop, dBottom);
            if (minD === dLeft) { nx = c.minX - radius; outNx = -1; outNz = 0; }
            else if (minD === dRight) { nx = c.maxX + radius; outNx = 1; outNz = 0; }
            else if (minD === dTop) { nz = c.minZ - radius; outNx = 0; outNz = -1; }
            else { nz = c.maxZ + radius; outNx = 0; outNz = 1; }
          }
        }
      }
    }

    if (nx < -WORLD_HALF) { nx = -WORLD_HALF; hit = true; outNx = 1; outNz = 0; }
    if (nx > WORLD_HALF) { nx = WORLD_HALF; hit = true; outNx = -1; outNz = 0; }
    if (nz < -WORLD_HALF) { nz = -WORLD_HALF; hit = true; outNx = 0; outNz = 1; }
    if (nz > WORLD_HALF) { nz = WORLD_HALF; hit = true; outNx = 0; outNz = -1; }

    return { x: nx, z: nz, hit, nx: outNx, nz: outNz };
  }

  private getVehicleCollisionCircles(v: VehicleEntity): Array<{ x: number; z: number; r: number }> {
    const circles: Array<{ x: number; z: number; r: number }> = [];
    const fx = -Math.sin(v.yaw);
    const fz = -Math.cos(v.yaw);
    const r = Math.max(0.55, v.rig.width * 0.48);
    if (v.rig.length > 6.2) {
      // Multi-circle capsule along long trucks
      circles.push({ x: v.x + fx * (v.rig.length * 0.34), z: v.z + fz * (v.rig.length * 0.34), r });
      circles.push({ x: v.x, z: v.z, r });
      circles.push({ x: v.x - fx * (v.rig.length * 0.34), z: v.z - fz * (v.rig.length * 0.34), r });
    } else if (v.rig.length > 3.2) {
      circles.push({ x: v.x + fx * (v.rig.length * 0.25), z: v.z + fz * (v.rig.length * 0.25), r });
      circles.push({ x: v.x - fx * (v.rig.length * 0.25), z: v.z - fz * (v.rig.length * 0.25), r });
    } else {
      circles.push({ x: v.x, z: v.z, r });
    }
    // Include articulated 53ft trailer collision points so players can't ghost through trailers
    if (v.rig.trailer) {
      const tbX = Math.sin(v.trailerYaw);
      const tbZ = Math.cos(v.trailerYaw);
      for (const dist of [2.5, 6.2, 9.8]) {
        circles.push({ x: v.trailerX + tbX * dist, z: v.trailerZ + tbZ * dist, r: 1.4 });
      }
    }
    return circles;
  }

  private clampBridgeGuardrails(x: number, z: number, y: number, halfWidth: number): { x: number; hit: boolean } {
    if (y < 2.2) return { x, hit: false };
    const bridges: Array<{ cx: number; deckHalf: number }> = [
      { cx: HWY_395_X, deckHalf: 14.5 },
      { cx: CABLE_BRIDGE_X, deckHalf: 10.6 },
      { cx: -520, deckHalf: 11.5 },
    ];
    for (const b of bridges) {
      const rc = riverCenterZ(b.cx);
      if (Math.abs(x - b.cx) < b.deckHalf + 3.5 && Math.abs(z - rc) < 130) {
        const minX = b.cx - b.deckHalf + halfWidth;
        const maxX = b.cx + b.deckHalf - halfWidth;
        if (x < minX) return { x: minX, hit: true };
        if (x > maxX) return { x: maxX, hit: true };
      }
    }
    return { x, hit: false };
  }

  private updateVehicleVisuals(v: VehicleEntity, dt: number) {
    v.rig.root.position.set(v.x, v.y, v.z);
    v.rig.root.rotation.order = 'YXZ';
    v.rig.root.rotation.y = v.yaw;
    v.rig.root.rotation.x = v.pitch;
    const bankAmount = v.rig.isAircraft ? v.roll : v.kind === 'bike' ? v.steerAngle * 0.38 : -v.steerAngle * Math.min(Math.abs(v.speed) / 36, 1) * 0.08;
    v.rig.root.rotation.z = THREE.MathUtils.damp(v.rig.root.rotation.z, bankAmount, 8, dt);

    if (v.rig.propeller) v.rig.propeller.rotation.z += dt * (v.isPlayer ? 22 + Math.abs(v.speed) * 0.6 : 4);
    if (v.rig.mainRotor) v.rig.mainRotor.rotation.y += dt * (v.isPlayer ? 26 : 3);
    if (v.rig.tailRotor) v.rig.tailRotor.rotation.x += dt * (v.isPlayer ? 32 : 4);

    const wheelSpin = v.speed * dt * 1.9;
    for (const w of v.rig.wheels) w.rotation.x -= wheelSpin;
    for (const fp of v.rig.frontWheelPivots) fp.rotation.y = v.steerAngle * 0.55;

    if (v.rig.trailer) {
      const hitchX = v.x + Math.sin(v.yaw) * 3.1;
      const hitchZ = v.z + Math.cos(v.yaw) * 3.1;
      const hitchY = getGroundHeight(hitchX, hitchZ);
      const diff = wrapAngle(v.yaw - v.trailerYaw);
      if (Math.abs(v.speed) > 0.4) v.trailerYaw += diff * Math.min(1, Math.min(Math.abs(v.speed) * 0.14, 4.2) * dt);
      v.trailerYaw = v.yaw + THREE.MathUtils.clamp(wrapAngle(v.trailerYaw - v.yaw), -0.92, 0.92);
      v.rig.trailer.position.set(hitchX, Math.max(hitchY, v.y * 0.8 + hitchY * 0.2), hitchZ);
      v.rig.trailer.rotation.order = 'YXZ';
      v.rig.trailer.rotation.y = v.trailerYaw;
      v.rig.trailer.rotation.x = v.pitch * 0.45;
      if (v.rig.trailerWheels) for (const tw of v.rig.trailerWheels) tw.rotation.x -= wheelSpin;
    }

    if (v.kind === 'police' && v.rig.lightbarRed && v.rig.lightbarBlue) {
      const rm = v.rig.lightbarRed.material as THREE.MeshStandardMaterial;
      const bm = v.rig.lightbarBlue.material as THREE.MeshStandardMaterial;
      if (v.sirenActive) {
        const flash = Math.sin(this.elapsed * 16 + v.id) > 0;
        rm.emissiveIntensity = flash ? 3.2 : 0.25;
        bm.emissiveIntensity = !flash ? 3.2 : 0.25;
      } else {
        rm.emissiveIntensity = 0.35;
        bm.emissiveIntensity = 0.35;
      }
    }
  }

  private stepSimulation(dt: number) {
    this.elapsed += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) { this.dialogueSpeaker = null; this.dialogueText = null; }
    }
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.paySprayCooldown > 0) this.paySprayCooldown -= dt;
    if (this.copBarkCooldown > 0) this.copBarkCooldown -= dt;

    if (this.wasted) {
      this.wastedTimer -= dt;
      if (this.wastedTimer <= 0) {
        this.wasted = false;
        this.health = 100;
        this.cash = Math.max(0, this.cash - 250);
        this.wantedLevel = 0;
        this.bustProgress = 0;
        this.teleportTo('depot');
        this.showToast('DISCHARGED · KADLEC', '-$250 Hospital fee · Back on Hwy 395', 'blue', 3.0);
      }
    }

    if (this.busted) {
      this.bustedTimer -= dt;
      if (this.bustedTimer <= 0) {
        this.busted = false;
        this.bustProgress = 0;
        this.wantedLevel = 0;
        this.cash = Math.max(0, this.cash - 500);
        this.health = 100;
        this.teleportTo('depot');
        this.showToast('RELEASED ON BAIL', '-$500 Fine · Watch your wanted stars!', 'blue', 3.2);
      }
    }

    this.world.waterTexture.offset.x = (this.elapsed * 0.025) % 1;
    this.world.lighthouseBeacon.rotation.y += dt * 1.1;
    this.world.missionRing.rotation.z += dt * 0.9;
    this.world.missionBeam.rotation.y += dt * 0.3;
    if (this.sideQuestRing.visible) {
      this.sideQuestRing.rotation.z -= dt * 1.1;
      this.sideQuestBeam.rotation.y -= dt * 0.35;
    }

    const active = this.mode === 'playing' && !this.activeShop && !this.activeBuilding && !this.mapOpen && !this.phoneOpen && !this.wasted && !this.busted;
    if (this.ownedHouses.length > 0 && active) {
      this.rentAccum += dt;
      if (this.rentAccum >= 25) {
        this.rentAccum = 0;
        this.pendingRent += this.ownedHouses.length * 150;
      }
    }
    const up = active && (this.keys.has('KeyW') || this.keys.has('ArrowUp'));
    const down = active && (this.keys.has('KeyS') || this.keys.has('ArrowDown'));
    const left = active && (this.keys.has('KeyA') || this.keys.has('ArrowLeft'));
    const right = active && (this.keys.has('KeyD') || this.keys.has('ArrowRight'));
    const climb = active && this.keys.has('Space');
    const descend = active && this.keys.has('KeyQ');
    const boost = active && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const horn = active && this.keys.has('KeyH');

    if (active && this.keys.has('KeyG')) this.fireWeapon();

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerX;
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerZ;
    const turboMult = this.upgrades.turbo ? 1.22 : 1.0;

    // Wanted cooldown
    if (this.wantedLevel > 0 && active) {
      this.wantedCooldown -= dt;
      if (this.wantedCooldown <= 0) {
        this.wantedLevel = Math.max(0, this.wantedLevel - 1);
        this.wantedCooldown = this.wantedLevel > 0 ? 15 : 0;
        if (this.wantedLevel === 0) {
          this.showToast('ESCAPED WSP', 'Heat cleared across Tri-Cities', 'green', 2.8);
          this.addCash(400);
        }
      }
    }

    // Police Pursuit Helicopter orbits overhead at Wanted >= 3
    if (this.wantedLevel >= 3 && active) {
      this.policeChopper.visible = true;
      const a = this.elapsed * 0.55;
      this.policeChopper.position.set(px + Math.cos(a) * 32, py + 46, pz + Math.sin(a) * 32);
      this.policeChopper.rotation.y = -a + Math.PI / 2;
      const mr = this.policeChopper.userData.mainRotor as THREE.Object3D | undefined;
      if (mr) mr.rotation.y += dt * 28;
    } else {
      this.policeChopper.visible = false;
    }

    // 1. Update Vehicles & Aircraft
    let closestCopDist = 999;
    for (const v of this.vehicles) {
      if (v.hitCooldown > 0) v.hitCooldown -= dt;

      if (v.isPlayer && active) {
        if (v.rig.isAircraft) {
          const isHeli = v.kind === 'helicopter';
          const targetTurn = (left ? 1 : 0) - (right ? 1 : 0);
          v.yaw += targetTurn * v.rig.turnRate * dt;
          v.roll = THREE.MathUtils.damp(v.roll, targetTurn * (isHeli ? 0.22 : 0.42), 5, dt);

          if (isHeli) {
            if (up) v.speed += v.rig.accel * dt;
            else if (down) v.speed -= v.rig.accel * dt;
            else v.speed *= Math.pow(0.25, dt);
            v.speed = THREE.MathUtils.clamp(v.speed, -26, v.rig.maxSpeed * turboMult);
            v.pitch = THREE.MathUtils.damp(v.pitch, (down ? 0.24 : up ? -0.22 : 0), 5, dt);
            v.vy = THREE.MathUtils.damp(v.vy, climb ? 22 : descend ? -18 : 0, 5, dt);
          } else {
            if (up) v.speed += v.rig.accel * turboMult * dt;
            else if (down) v.speed -= v.rig.accel * 1.1 * dt;
            else v.speed *= Math.pow(0.65, dt);
            v.speed = THREE.MathUtils.clamp(v.speed, 0, v.rig.maxSpeed * turboMult);
            if (climb && v.speed > 24) {
              v.vy = THREE.MathUtils.damp(v.vy, 24, 3.5, dt);
              v.pitch = THREE.MathUtils.damp(v.pitch, 0.24, 4, dt);
            } else if (descend) {
              v.vy = THREE.MathUtils.damp(v.vy, -22, 3.5, dt);
              v.pitch = THREE.MathUtils.damp(v.pitch, -0.22, 4, dt);
            } else {
              const gY = getGroundHeight(v.x, v.z);
              v.vy = v.y > gY + 1 ? THREE.MathUtils.damp(v.vy, v.speed < 24 ? -10 : 0, 2.5, dt) : 0;
              v.pitch = THREE.MathUtils.damp(v.pitch, 0, 4, dt);
            }
          }

          let ax = THREE.MathUtils.clamp(v.x - Math.sin(v.yaw) * v.speed * dt, -WORLD_HALF, WORLD_HALF);
          let az = THREE.MathUtils.clamp(v.z - Math.cos(v.yaw) * v.speed * dt, -WORLD_HALF, WORLD_HALF);
          v.y += v.vy * dt;
          const groundY = Math.max(getGroundHeight(ax, az), -3.2);
          if (v.y < groundY) { v.y = groundY; v.vy = 0; v.grounded = true; } else v.grounded = v.y <= groundY + 0.5;
          if (v.y > 210) v.y = 210;
          // Collide aircraft with tall buildings, control tower, silos & Hanford tower
          const airCol = this.resolveStaticCollisions(ax, az, 3.4, v.y);
          ax = airCol.x; az = airCol.z;
          if (airCol.hit && v.hitCooldown <= 0 && v.speed > 6) {
            this.audio.playCrash(Math.min(0.9, v.speed / 40));
            this.spawnParticle(ax, v.y + 1.5, az, 0xfbbf24, (Math.random() - 0.5) * 8, 5, (Math.random() - 0.5) * 8, 0.4);
            v.speed *= 0.35;
            v.hitCooldown = 0.35;
          }
          v.x = ax; v.z = az;
          this.playerX = v.x; this.playerY = v.y; this.playerZ = v.z; this.playerYaw = v.yaw;
        } else {
          const boostMult = (boost ? 1.32 : 1.0) * turboMult;
          const topSpeed = v.rig.maxSpeed * boostMult;
          if (up) v.speed += v.rig.accel * boostMult * dt;
          else if (down) v.speed -= (v.speed > 0 ? v.rig.accel * 1.45 : v.rig.accel * 0.7) * dt;
          else v.speed *= Math.pow(0.28, dt);
          if (climb) v.speed *= Math.pow(0.24, dt);
          v.speed = THREE.MathUtils.clamp(v.speed, -14, topSpeed);

          const targetSteer = (left ? 1 : 0) - (right ? 1 : 0);
          v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 9.5, dt);
          if (Math.abs(v.speed) > 0.35) {
            v.yaw += v.steerAngle * v.rig.turnRate * (climb ? 1.45 : 1.0) * THREE.MathUtils.clamp(Math.abs(v.speed) / 9, 0.25, 1.05) * (v.speed >= 0 ? 1 : -1) * dt;
          }

          const fwdX = -Math.sin(v.yaw);
          const fwdZ = -Math.cos(v.yaw);
          let nx = v.x + fwdX * v.speed * dt;
          let nz = v.z + fwdZ * v.speed * dt;

          const col = this.resolveStaticCollisions(nx, nz, v.rig.width * 0.55 + 0.35, v.y);
          nx = col.x; nz = col.z;

          // Bridge deck guardrail clamp so vehicles don't slip through railings
          const rail = this.clampBridgeGuardrails(nx, nz, v.y, v.rig.width * 0.55);
          nx = rail.x;

          if ((col.hit || rail.hit) && Math.abs(v.speed) > 4 && v.hitCooldown <= 0) {
            const impactDot = Math.abs(fwdX * (rail.hit ? 1 : col.nx) + fwdZ * (rail.hit ? 0 : col.nz));
            const speedAbs = Math.abs(v.speed);
            if (impactDot > 0.35 && speedAbs > 6) {
              this.audio.playCrash(Math.min(1, speedAbs / 28));
              this.spawnParticle(nx, v.y + 1.2, nz, 0xfbbf24, (Math.random() - 0.5) * 10, 6, (Math.random() - 0.5) * 10, 0.4);
              v.speed *= -0.18 * impactDot;
              v.health = Math.max(15, v.health - (this.upgrades.chassis ? 2 : 5));
              v.hitCooldown = 0.22;
            } else {
              // Glancing scrape: slide smoothly along wall instead of violently rebounding
              v.speed *= 0.88;
            }
          }

          // ROADKILL! Vehicles can now run over pedestrians & hostile guards!
          if (Math.abs(v.speed) > 5.5) {
            for (const npc of this.npcs) {
              if (npc.alive && Math.hypot(nx - npc.x, nz - npc.z) < v.rig.width * 0.68 + 1.1) {
                this.killNpc(npc, true);
              }
            }
          }

          // Smash through destructible barriers
          for (const b of this.world.breakableBarriers) {
            if (!b.alive) continue;
            if (Math.hypot(nx - b.x, nz - b.z) < v.rig.width * 0.8 + 1.8) {
              b.alive = false;
              b.mesh.visible = false;
              this.barriersSmashed++;
              this.addCash(75);
              this.audio.playCrash(0.65);
              for (let k = 0; k < 4; k++) this.spawnParticle(b.x, v.y + 1.2, b.z, k % 2 === 0 ? 0xf97316 : 0xf8fafc, (Math.random() - 0.5) * 14, 5 + Math.random() * 5, (Math.random() - 0.5) * 14, 0.65);
            }
          }

          const prevGround = getGroundHeight(v.x, v.z);
          const nextGround = getGroundHeight(nx, nz);
          const wasOnRamp = STUNT_RAMPS.some((r) => {
            const rx = v.x - r.x; const rz = v.z - r.z;
            return Math.abs(rx * r.dirX + rz * r.dirZ) <= r.length * 0.55 && Math.abs(-rx * r.dirZ + rz * r.dirX) <= r.width * 0.55;
          });

          if (v.grounded) {
            if (wasOnRamp && nextGround < prevGround - 0.8 && Math.abs(v.speed) > 12) {
              v.vy = Math.max(10.5, Math.abs(v.speed) * 0.34);
              v.grounded = false;
              this.airTime = 0;
            } else { v.y = nextGround; v.vy = 0; }
          }
          if (!v.grounded) {
            v.vy -= 22 * dt;
            v.y += v.vy * dt;
            this.airTime += dt;
            if (v.y <= nextGround) {
              v.y = nextGround; v.vy = 0; v.grounded = true;
              if (this.airTime > 0.55) {
                const bonus = Math.round(this.airTime * 350);
                this.stuntTotal++; this.addCash(bonus); this.audio.playChime(true);
                this.showToast(`STUNT JUMP · +$${bonus}`, `${this.airTime.toFixed(1)}s airtime`, 'gold', 2.8);
              }
              this.airTime = 0; this.wasAirborne = false;
            } else this.wasAirborne = true;
          }

          v.x = nx; v.z = nz;
          v.pitch = THREE.MathUtils.damp(v.pitch, v.grounded ? getGroundSlopePitch(v.x, v.z, fwdX, fwdZ) : THREE.MathUtils.clamp(v.vy * 0.028, -0.35, 0.35), 8, dt);

          if (isInWater(v.x, v.z) && v.y < -1.5) {
            const bx = Math.abs(v.x - CABLE_BRIDGE_X) < Math.abs(v.x - HWY_395_X) ? CABLE_BRIDGE_X : HWY_395_X;
            v.x = bx; v.z = riverCenterZ(bx) + 125; v.y = getGroundHeight(v.x, v.z);
            v.speed = 0; v.vy = 0; v.yaw = 0;
            this.showToast('RESCUED FROM COLUMBIA RIVER', 'Placed back on bridge approach', 'blue', 2.6);
          }

          // Nitrous boost flame & tire smoke
          this.smokeAccum += dt;
          if (this.smokeAccum > 0.06) {
            this.smokeAccum = 0;
            if (boost && up) {
              this.spawnParticle(v.x + Math.sin(v.yaw) * (v.rig.length * 0.52), v.y + 0.65, v.z + Math.cos(v.yaw) * (v.rig.length * 0.52), 0x38bdf8, (Math.random() - 0.5) * 2, 0.8, (Math.random() - 0.5) * 2, 0.28);
            } else if (climb && Math.abs(v.speed) > 7 && v.grounded) {
              this.spawnParticle(v.x + Math.sin(v.yaw) * 2.1, v.y + 0.35, v.z + Math.cos(v.yaw) * 2.1, 0xd4d4d8, (Math.random() - 0.5) * 2, 1.6, (Math.random() - 0.5) * 2, 0.5);
            }
          }

          this.playerX = v.x; this.playerY = v.y; this.playerZ = v.z; this.playerYaw = v.yaw;
        }
      } else if (v.kind === 'police' && this.wantedLevel > 0 && active) {
        v.sirenActive = true;
        const dx = px - v.x; const dz = pz - v.z;
        const dist = Math.hypot(dx, dz);
        closestCopDist = Math.min(closestCopDist, dist);
        const yawDiff = wrapAngle(Math.atan2(-dx, -dz) - v.yaw);
        v.steerAngle = THREE.MathUtils.clamp(yawDiff * 1.6, -1, 1);
        v.yaw += v.steerAngle * 1.9 * dt;
        v.speed = THREE.MathUtils.damp(v.speed, dist > 14 ? 29 + this.wantedLevel * 2.4 : 15, 2.5, dt);
        const nx = v.x - Math.sin(v.yaw) * v.speed * dt;
        const nz = v.z - Math.cos(v.yaw) * v.speed * dt;
        const col = this.resolveStaticCollisions(nx, nz, 1.5, v.y);
        const rail = this.clampBridgeGuardrails(col.x, col.z, v.y, 1.2);
        if (!isInWater(rail.x, col.z)) { v.x = rail.x; v.z = col.z; v.y = getGroundHeight(v.x, v.z); }
        else {
          const bx = Math.abs(v.x - CABLE_BRIDGE_X) < Math.abs(v.x - HWY_395_X) ? CABLE_BRIDGE_X : HWY_395_X;
          v.yaw = Math.atan2(-(bx - v.x), -(riverCenterZ(bx) - v.z));
        }
        v.pitch = getGroundSlopePitch(v.x, v.z, -Math.sin(v.yaw), -Math.cos(v.yaw));
      } else if (v.isTraffic) {
        v.sirenActive = false;
        v.speed = THREE.MathUtils.damp(v.speed, v.kind === 'semi' ? 14 : 19, 2, dt);
        v.steerAngle = 0;
        if (v.aiLane === 'hwy395') {
          v.z += v.speed * v.aiDir * dt;
          if (v.z > 780) { v.z = 780; v.aiDir = -1; } if (v.z < -780) { v.z = -780; v.aiDir = 1; }
          v.x = HWY_395_X + (v.aiDir < 0 ? 7.5 : -7.5); v.yaw = v.aiDir < 0 ? 0 : Math.PI;
        } else if (v.aiLane === 'cable') {
          v.z += v.speed * v.aiDir * dt;
          if (v.z > KENNEWICK_AVE_Z - 6) { v.z = KENNEWICK_AVE_Z - 6; v.aiDir = -1; } if (v.z < PASCO_AVE_Z + 6) { v.z = PASCO_AVE_Z + 6; v.aiDir = 1; }
          v.x = CABLE_BRIDGE_X + (v.aiDir < 0 ? 5.2 : -5.2); v.yaw = v.aiDir < 0 ? 0 : Math.PI;
        } else if (v.aiLane === 'kennewick') {
          v.x += v.speed * v.aiDir * dt;
          if (v.x > 580) { v.x = 580; v.aiDir = -1; } if (v.x < -580) { v.x = -580; v.aiDir = 1; }
          v.z = KENNEWICK_AVE_Z + (v.aiDir > 0 ? 5.2 : -5.2); v.yaw = v.aiDir > 0 ? -Math.PI / 2 : Math.PI / 2;
        } else if (v.aiLane === 'pasco') {
          v.x += v.speed * v.aiDir * dt;
          if (v.x > 580) { v.x = 580; v.aiDir = -1; } if (v.x < -580) { v.x = -580; v.aiDir = 1; }
          v.z = PASCO_AVE_Z + (v.aiDir > 0 ? 5.2 : -5.2); v.yaw = v.aiDir > 0 ? -Math.PI / 2 : Math.PI / 2;
        } else if (v.aiLane === 'i182') {
          v.x += v.speed * v.aiDir * dt;
          if (v.x > 740) { v.x = 740; v.aiDir = -1; } if (v.x < -740) { v.x = -740; v.aiDir = 1; }
          v.z = I182_Z + (v.aiDir > 0 ? 7.5 : -7.5); v.yaw = v.aiDir > 0 ? -Math.PI / 2 : Math.PI / 2;
        }
        v.y = getGroundHeight(v.x, v.z);
        v.pitch = getGroundSlopePitch(v.x, v.z, -Math.sin(v.yaw), -Math.cos(v.yaw));
      } else {
        v.sirenActive = false;
        if (!v.rig.isAircraft) { v.speed *= Math.pow(0.15, dt); v.y = getGroundHeight(v.x, v.z); }
      }

      this.updateVehicleVisuals(v, dt);
    }

    // 2. NPC AI + Hostile Cop proximity check
    for (const npc of this.npcs) {
      if (!npc.alive) {
        npc.respawnTimer -= dt;
        if (npc.respawnTimer <= 0) {
          npc.alive = true;
          npc.health = npc.hostile ? 70 : 35;
          npc.x = npc.homeX;
          npc.z = npc.homeZ;
          npc.rig.root.rotation.x = 0;
        }
        continue;
      }
      if (npc.scaredTimer > 0) npc.scaredTimer -= dt;
      const dx = px - npc.x; const dz = pz - npc.z;
      const dist = Math.hypot(dx, dz);

      const chasingOfficer = npc.isOfficer && this.wantedLevel > 0 && dist < 135;
      const shouldEngage = active && (npc.hostile || chasingOfficer);
      if (npc.isOfficer && !npc.hostile) {
        npc.rig.gunMesh.visible = chasingOfficer;
      }

      if (shouldEngage && dist < (chasingOfficer ? 135 : 85) && (this.wantedLevel > 0 || dist < 44)) {
        closestCopDist = Math.min(closestCopDist, dist);
        npc.yaw = Math.atan2(-dx, -dz);
        npc.fireCooldown -= dt;
        if (npc.fireCooldown <= 0 && dist < 56) {
          npc.fireCooldown = 1.25 + Math.random() * 0.8;
          this.audio.playGunshot('pistol');
          if (this.copBarkCooldown <= 0 && !this.dialogueText) {
            const bark = HOSTILE_COP_LINES[Math.floor(Math.random() * HOSTILE_COP_LINES.length)];
            this.showDialogue('Washington State Patrol', bark);
            this.copBarkCooldown = 14;
          }
          const pts = [new THREE.Vector3(npc.x, npc.y + 1.5, npc.z), new THREE.Vector3(px, py + 1.4, pz)];
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.9 }));
          this.scene.add(line);
          this.tracers.push({ line, life: 0.08 });
          if (Math.random() < 0.45 && (!this.currentVehicle || !this.currentVehicle.rig.isAircraft)) this.damagePlayer(this.currentVehicle ? 5 : 10);
        }
        if (dist > 10.5) {
          const nCol = this.resolveStaticCollisions(npc.x - Math.sin(npc.yaw) * npc.speed * dt, npc.z - Math.cos(npc.yaw) * npc.speed * dt, 0.55, npc.y);
          if (!isInWater(nCol.x, nCol.z)) { npc.x = nCol.x; npc.z = nCol.z; }
        }
      } else if (npc.scaredTimer > 0 && dist < 48 && !npc.isOfficer) {
        npc.yaw = Math.atan2(dx, dz);
        const nCol = this.resolveStaticCollisions(npc.x - Math.sin(npc.yaw) * 6.5 * dt, npc.z - Math.cos(npc.yaw) * 6.5 * dt, 0.55, npc.y);
        if (!isInWater(nCol.x, nCol.z)) { npc.x = nCol.x; npc.z = nCol.z; }
      } else {
        npc.yaw += Math.sin(this.elapsed * 0.5 + npc.id * 2.1) * dt * 0.6;
        const nCol = this.resolveStaticCollisions(npc.x - Math.sin(npc.yaw) * npc.speed * 0.55 * dt, npc.z - Math.cos(npc.yaw) * npc.speed * 0.55 * dt, 0.55, npc.y);
        if (Math.hypot(nCol.x - npc.homeX, nCol.z - npc.homeZ) > npc.patrolRadius) npc.yaw = Math.atan2(-(npc.homeX - npc.x), -(npc.homeZ - npc.z));
        else if (!isInWater(nCol.x, nCol.z)) { npc.x = nCol.x; npc.z = nCol.z; }
      }

      npc.y = getGroundHeight(npc.x, npc.z);
      npc.walkPhase += dt * (shouldEngage && dist < 135 ? 11.5 : npc.scaredTimer > 0 ? 12 : 6);
      const sw = Math.sin(npc.walkPhase) * 0.45;
      npc.rig.leftLeg.rotation.x = sw; npc.rig.rightLeg.rotation.x = -sw;
      npc.rig.leftArm.rotation.x = -sw * 0.7; npc.rig.rightArm.rotation.x = (npc.hostile || chasingOfficer) ? -1.1 : sw * 0.7;
      npc.rig.root.position.set(npc.x, npc.y, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
    }

    // 3. COP ARREST ("BUSTED!") SYSTEM
    const playerSpeedAbs = Math.abs(this.currentVehicle?.speed ?? 0);
    if (active && this.wantedLevel > 0 && closestCopDist < 11.5 && (!this.currentVehicle || (!this.currentVehicle.rig.isAircraft && playerSpeedAbs < 8.5))) {
      this.bustProgress = Math.min(100, this.bustProgress + dt * 42);
      if (this.bustProgress >= 100) {
        this.busted = true;
        this.bustedTimer = 2.8;
        this.audio.playBustedSting();
      }
    } else {
      this.bustProgress = Math.max(0, this.bustProgress - dt * 36);
    }

    // 4. Multi-Circle Vehicle & Trailer Collisions (prevents ghosting through semis, trailers, and parked cars)
    if (this.currentVehicle && !this.currentVehicle.rig.isAircraft && active) {
      const pv = this.currentVehicle;
      const pvCircles = this.getVehicleCollisionCircles(pv);
      for (const other of this.vehicles) {
        if (other === pv || other.rig.isAircraft) continue;
        // Quick broad-phase rejection
        if (Math.hypot(other.x - pv.x, other.z - pv.z) > 22) continue;
        const oCircles = this.getVehicleCollisionCircles(other);
        let collided = false;
        let hitX = 0; let hitZ = 0; let pushX = 0; let pushZ = 0;
        for (const a of pvCircles) {
          for (const b of oCircles) {
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const minDist = a.r + b.r;
            const dSq = dx * dx + dz * dz;
            if (dSq < minDist * minDist && dSq > 0.0001) {
              const dist = Math.sqrt(dSq);
              const nx = dx / dist;
              const nz = dz / dist;
              const overlap = minDist - dist;
              const pvRatio = other.rig.mass / (pv.rig.mass + other.rig.mass);
              pv.x -= nx * overlap * pvRatio;
              pv.z -= nz * overlap * pvRatio;
              // Don't leave lane-locked traffic snapped weirdly; move parked/cop cars physically
              if (!other.isTraffic || other.kind === 'police') {
                other.x += nx * overlap * (1 - pvRatio);
                other.z += nz * overlap * (1 - pvRatio);
              } else {
                // Extra separation push on player when hitting lane-bound traffic
                pv.x -= nx * overlap * (1 - pvRatio) * 0.65;
                pv.z -= nz * overlap * (1 - pvRatio) * 0.65;
              }
              collided = true;
              hitX = (a.x + b.x) * 0.5;
              hitZ = (a.z + b.z) * 0.5;
              pushX = nx; pushZ = nz;
            }
          }
        }
        if (collided) {
          // Ensure pushed player didn't clip into a building
          const fixP = this.resolveStaticCollisions(pv.x, pv.z, pv.rig.width * 0.55 + 0.3, pv.y);
          pv.x = fixP.x; pv.z = fixP.z;
          this.playerX = pv.x; this.playerZ = pv.z;

          if (pv.hitCooldown <= 0 && (Math.abs(pv.speed) > 5 || other.kind === 'police')) {
            this.audio.playCrash(Math.min(1, Math.abs(pv.speed) / 22));
            this.spawnParticle(hitX, pv.y + 1.3, hitZ, 0xf59e0b, pushX * 8, 6, pushZ * 8, 0.4);
            pv.hitCooldown = 0.32;
            if (pv.kind === 'semi') { pv.speed *= 0.86; this.addCash(50); }
            else pv.speed *= 0.58;
            if (other.kind === 'police' || Math.abs(pv.speed) > 15) this.addWanted(other.kind === 'police' ? 2 : 1);
          }
        }
      }
    }

    // Separate police cars from each other so chasing cruisers never stack into one ghost car
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      if (a.kind !== 'police' || a.isPlayer) continue;
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        if (b.kind !== 'police' || b.isPlayer) continue;
        const dx = b.x - a.x; const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < 18 && dSq > 0.01) {
          const d = Math.sqrt(dSq);
          const ov = (4.24 - d) * 0.5;
          a.x -= (dx / d) * ov; a.z -= (dz / d) * ov;
          b.x += (dx / d) * ov; b.z += (dz / d) * ov;
        }
      }
    }

    // 5. On-foot Movement (handles BOTH Outdoor Tri-Cities & Walk-Inside 3D Building Interiors!)
    if (!this.currentVehicle && active && this.activeInterior) {
      const ia = this.activeInterior;
      if (ia.exitCooldown > 0) ia.exitCooldown -= dt;
      for (const anim of ia.built.animators) anim(dt, this.elapsed);

      const moveZ = (up ? 1 : 0) - (down ? 1 : 0);
      const turnX = (left ? 1 : 0) - (right ? 1 : 0);
      this.playerYaw += turnX * 3.0 * dt;
      const walkSpeed = (boost ? 12.0 : 7.5) * (this.protagonist === 'lucas' ? 1.15 : 1.0);
      let nx = this.playerX - Math.sin(this.playerYaw) * moveZ * walkSpeed * dt;
      let nz = this.playerZ - Math.cos(this.playerYaw) * moveZ * walkSpeed * dt;

      // Clamp cleanly inside room walls
      nx = THREE.MathUtils.clamp(nx, INTERIOR_ORIGIN_X - ia.built.halfW, INTERIOR_ORIGIN_X + ia.built.halfW);
      nz = THREE.MathUtils.clamp(nz, INTERIOR_ORIGIN_Z - ia.built.halfD, INTERIOR_ORIGIN_Z + ia.built.halfD);

      // Solid collision against indoor furniture & props
      for (const c of ia.built.propColliders) {
        const cx = Math.max(c.minX, Math.min(nx, c.maxX));
        const cz = Math.max(c.minZ, Math.min(nz, c.maxZ));
        const dx = nx - cx; const dz = nz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < 0.6 * 0.6) {
          const dist = Math.sqrt(dSq);
          if (dist > 0.001) { nx += (dx / dist) * (0.6 - dist); nz += (dz / dist) * (0.6 - dist); }
        }
      }

      this.playerX = nx; this.playerZ = nz;
      if (climb && this.playerY <= 0.05) this.playerVy = 7.5;
      this.playerVy -= 22 * dt; this.playerY += this.playerVy * dt;
      if (this.playerY < 0) { this.playerY = 0; this.playerVy = 0; }

      const sw = Math.abs(moveZ) > 0.1 ? Math.sin((this.playerWalkPhase += dt * (boost ? 14 : 9.5))) * 0.55 : 0;
      this.playerRig.leftLeg.rotation.x = sw; this.playerRig.rightLeg.rotation.x = -sw;
      this.playerRig.leftArm.rotation.x = -sw * 0.8; this.playerRig.rightArm.rotation.x = this.equippedWeapon !== 'fists' ? -1.08 : sw * 0.8;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;

      // Collectible indoor briefcase cash
      if (!ia.lootCollected && ia.built.lootPos && ia.built.lootMesh) {
        if (Math.hypot(this.playerX - ia.built.lootPos.x, this.playerZ - ia.built.lootPos.z) < 2.2) {
          ia.lootCollected = true;
          ia.built.lootMesh.visible = false;
          this.collectedInteriorCash.add(ia.door.id);
          this.addCash(ia.door.rewardCash);
          this.audio.playCashRegister();
          this.showToast(`LOOT FOUND · +$${ia.door.rewardCash}`, `${ia.door.label} cash stash`, 'gold', 2.6);
        }
      }

      // Walk onto green EXIT pad to step straight back outside
      if (ia.exitCooldown <= 0 && Math.hypot(this.playerX - ia.built.exitX, this.playerZ - ia.built.exitZ) < 2.2) {
        this.exitInterior(true);
      }
      // Hide from WSP indoors!
      this.bustProgress = Math.max(0, this.bustProgress - dt * 60);
    } else if (!this.currentVehicle && active) {
      const moveZ = (up ? 1 : 0) - (down ? 1 : 0);
      const turnX = (left ? 1 : 0) - (right ? 1 : 0);
      this.playerYaw += turnX * 2.9 * dt;
      const walkSpeed = (boost ? 14.5 : 8.5) * (this.protagonist === 'lucas' ? 1.15 : 1.0);
      const col = this.resolveStaticCollisions(this.playerX - Math.sin(this.playerYaw) * moveZ * walkSpeed * dt, this.playerZ - Math.cos(this.playerYaw) * moveZ * walkSpeed * dt, 0.58, this.playerY);
      const rail = this.clampBridgeGuardrails(col.x, col.z, this.playerY, 0.6);
      if (!isInWater(rail.x, col.z)) { this.playerX = rail.x; this.playerZ = col.z; }
      const gY = getGroundHeight(this.playerX, this.playerZ);
      if (climb && this.playerY <= gY + 0.05) this.playerVy = 8.5;
      this.playerVy -= 22 * dt; this.playerY += this.playerVy * dt;
      if (this.playerY < gY) { this.playerY = gY; this.playerVy = 0; }
      const sw = Math.abs(moveZ) > 0.1 ? Math.sin((this.playerWalkPhase += dt * (boost ? 14 : 9.5))) * 0.55 : 0;
      this.playerRig.leftLeg.rotation.x = sw; this.playerRig.rightLeg.rotation.x = -sw;
      this.playerRig.leftArm.rotation.x = -sw * 0.8; this.playerRig.rightArm.rotation.x = this.equippedWeapon !== 'fists' ? -1.08 : sw * 0.8;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    // 6. Collectible Cash Drops & Gold Stashes
    for (const d of this.cashDrops) {
      if (d.collected) continue;
      d.mesh.rotation.y += dt * 2.2;
      if (active && Math.hypot(px - d.x, pz - d.z) < 4.5) {
        d.collected = true;
        d.mesh.visible = false;
        this.addCash(d.amount);
        this.audio.playCashRegister();
        if (d.isStash) {
          this.stashesCollected++;
          this.showToast(`HIDDEN STASH · +$${d.amount}`, `${this.stashesCollected}/${STASH_COORDS.length} Tri-Cities briefcases found`, 'gold', 2.8);
        }
      }
    }

    // 7. RPG Rockets update
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
      r.mesh.position.set(r.x, r.y, r.z);
      this.spawnParticle(r.x, r.y, r.z, 0xd4d4d8, 0, 1, 0, 0.3);
      const hitGround = r.y <= getGroundHeight(r.x, r.z) + 0.5;
      const hitWall = this.resolveStaticCollisions(r.x, r.z, 0.8, r.y).hit;
      const hitBarrier = this.world.breakableBarriers.some((b) => b.alive && Math.hypot(b.x - r.x, b.z - r.z) < 3.0);
      const hitNpc = this.npcs.some((n) => n.alive && Math.hypot(n.x - r.x, n.z - r.z) < 3.0);
      const hitVeh = this.vehicles.some((v) => v !== this.currentVehicle && Math.hypot(v.x - r.x, v.z - r.z) < 4.2);
      if (r.life <= 0 || hitGround || hitWall || hitBarrier || hitNpc || hitVeh) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rockets.splice(i, 1);
        this.triggerExplosion(r.x, r.y, r.z);
      }
    }

    // 8. Pay & Spray check
    if (active && this.paySprayCooldown <= 0 && Math.hypot(px - PAY_SPRAY_ZONE.x, pz - PAY_SPRAY_ZONE.z) < PAY_SPRAY_ZONE.radius) {
      if (this.wantedLevel > 0 || (this.currentVehicle && this.currentVehicle.health < 99)) {
        this.wantedLevel = 0; this.bustProgress = 0;
        if (this.currentVehicle) this.currentVehicle.health = 100;
        this.paySprayCooldown = 5; this.audio.playChime(true);
        this.showToast('PAY & SPRAY COMPLETE', 'Wanted stars cleared & rig repaired', 'green', 3.0);
      }
    }

    // 9. Story Progression
    if (active && !this.storyComplete) {
      const ch = STORY_CHAPTERS[this.storyIdx % STORY_CHAPTERS.length];
      if (Math.hypot(px - ch.targetX, pz - ch.targetZ) < ch.radius) {
        if (ch.requiresSemi && this.currentVehicle?.kind !== 'semi') this.showToast('SEMI TRUCK REQUIRED', 'Bring a stolen semi truck to complete this chapter', 'red', 2.4);
        else if (ch.requiresAircraft && !this.currentVehicle?.rig.isAircraft) this.showToast('AIRCRAFT REQUIRED', 'Fly a plane or helicopter from PSC Airport!', 'red', 2.4);
        else {
          this.addCash(ch.reward); this.audio.playChime(true);
          if (ch.wantedBurst) this.addWanted(ch.wantedBurst);
          if (ch.spawnEnemies) for (let i = 0; i < ch.spawnEnemies; i++) this.spawnNpc(ch.targetX + (Math.random() - 0.5) * 32, ch.targetZ + (Math.random() - 0.5) * 32, true, 24);
          if (this.storyIdx + 1 >= STORY_CHAPTERS.length) {
            this.storyComplete = true;
            this.showToast('STORY COMPLETE · +$15,000', 'You own the Columbia Corridor!', 'gold', 5.0);
          } else {
            this.storyIdx++;
            const nextCh = STORY_CHAPTERS[this.storyIdx];
            this.showToast(`CHAPTER ${ch.chapterNum} PASSED · +$${ch.reward.toLocaleString()}`, nextCh.title, 'green', 3.8);
            this.showDialogue(nextCh.speaker, nextCh.dialogue);
          }
          this.writeSave(); this.updateMissionBeacon();
        }
      }
    }

    // 9b. Active Side Quest completion
    if (active && this.activeSideQuest) {
      const sq = this.activeSideQuest;
      if (Math.hypot(px - sq.targetX, pz - sq.targetZ) < sq.radius) {
        if (sq.requiresVehicle && !this.currentVehicle) {
          this.showToast('VEHICLE REQUIRED', 'Arrive in a car, bike, or semi truck!', 'red', 2.2);
        } else {
          this.addCash(sq.reward);
          this.completedSideQuests.add(sq.id);
          if (sq.wantedBurst) this.addWanted(sq.wantedBurst);
          this.audio.playCashRegister();
          this.showToast(
            `SIDE QUEST DONE · +$${sq.reward.toLocaleString()}`,
            `${sq.title} (${this.completedSideQuests.size}/${SIDE_QUESTS.length})`,
            'green',
            3.6
          );
          this.activeSideQuest = null;
          this.updateSideQuestBeacon();
          this.writeSave();
        }
      }
    }

    // Clear waypoint when reached
    if (this.waypoint && Math.hypot(px - this.waypoint.x, pz - this.waypoint.z) < 16) {
      this.waypoint = null;
      this.waypointBeam.visible = false;
      this.showToast('WAYPOINT REACHED', 'GPS cleared', 'blue', 1.8);
    }

    // Update Tracers & Particles
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        (this.tracers[i].line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (const p of this.particles) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) p.mesh.visible = false;
        else {
          p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
          const t = p.life / p.maxLife;
          p.mesh.scale.setScalar(0.5 + (1 - t) * 1.5);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = t * 0.78;
        }
      }
    }

    if (active) {
      this.audio.updateContinuous(Boolean(this.currentVehicle), this.currentVehicle?.kind ?? null, playerSpeedAbs, climb && Boolean(this.currentVehicle && !this.currentVehicle.rig.isAircraft), horn, this.wantedLevel, this.elapsed);
    }

    this.updateCamera(dt, boost);
    this.sunLight.target.position.set(px, 0, pz);
    if (this.timeOfDay === 'golden') this.sunLight.position.set(px + 130, 130, pz + 95);
    else if (this.timeOfDay === 'noon') this.sunLight.position.set(px + 60, 190, pz + 70);
    else if (this.timeOfDay === 'sunset') this.sunLight.position.set(px - 170, 58, pz + 95);
    else this.sunLight.position.set(px - 90, 125, pz - 95);
  }

  private updateCamera(dt: number, boost: boolean) {
    if (this.mode === 'title') {
      const angle = this.elapsed * 0.14;
      _tmpCamPos.set(48 + Math.cos(angle) * 165, 58 + Math.sin(angle * 0.7) * 14, -18 + Math.sin(angle) * 155);
      _tmpLookAt.set(60, 18, -10);
      this.camPosCurrent.lerp(_tmpCamPos, 1 - Math.exp(-3 * dt));
      this.camLookCurrent.lerp(_tmpLookAt, 1 - Math.exp(-3 * dt));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      return;
    }

    this.mouseLookIdle += dt;
    // Gently recenter yaw only when driving fast and mouse hasn't moved recently
    if (this.mouseLookIdle > 2.2 && !this.isPointerDragging && this.currentVehicle && Math.abs(this.currentVehicle.speed) > 9) {
      this.manualCamYawOffset = THREE.MathUtils.damp(this.manualCamYawOffset, 0, 1.4, dt);
    }

    const pitch = this.manualCamPitchOffset;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    if (this.currentVehicle) {
      const v = this.currentVehicle;
      const yaw = v.yaw + this.manualCamYawOffset;
      const isSemi = v.kind === 'semi';
      const isAir = v.rig.isAircraft;
      if (this.cameraMode === 'hood') {
        const fx = -Math.sin(yaw); const fz = -Math.cos(yaw);
        this.camera.position.set(v.x - Math.sin(v.yaw) * (isSemi ? 0.5 : 0.3), v.y + (isSemi ? 3.2 : 2.0), v.z - Math.cos(v.yaw) * (isSemi ? 0.5 : 0.3));
        this.camera.lookAt(v.x + fx * 35, v.y + (isSemi ? 2.4 : 1.4) - sinP * 18, v.z + fz * 35);
      } else {
        const dist = this.cameraMode === 'far' ? (isAir ? 32 : isSemi ? 28 : 16) : (isAir ? 22 : isSemi ? 20.5 : v.kind === 'bike' ? 8.5 : 11.2);
        const baseH = this.cameraMode === 'far' ? (isAir ? 10 : isSemi ? 8.5 : 5.2) : (isAir ? 7.2 : isSemi ? 6.0 : 3.6);
        const camX = v.x + Math.sin(yaw) * dist * cosP;
        const camZ = v.z + Math.cos(yaw) * dist * cosP;
        const minY = getGroundHeight(camX, camZ) + 1.1;
        const camY = Math.max(minY, v.y + baseH + dist * sinP * 0.72);
        _tmpCamPos.set(camX, camY, camZ);
        _tmpLookAt.set(v.x - Math.sin(yaw) * 6, v.y + (isSemi ? 2.9 : 1.7) - sinP * 4, v.z - Math.cos(yaw) * 6);
        this.camPosCurrent.lerp(_tmpCamPos, 1 - Math.exp(-8.5 * dt));
        this.camLookCurrent.lerp(_tmpLookAt, 1 - Math.exp(-11 * dt));
        this.camera.position.copy(this.camPosCurrent);
        this.camera.lookAt(this.camLookCurrent);
      }
      const targetFov = 60 + Math.min(Math.abs(v.speed) / 50, 1) * 15 + (boost ? 4 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
        this.camera.updateProjectionMatrix();
      }
    } else if (this.activeInterior) {
      const ia = this.activeInterior.built;
      const yaw = this.playerYaw + this.manualCamYawOffset;
      const dist = 6.2;
      _tmpCamPos.set(
        THREE.MathUtils.clamp(this.playerX + Math.sin(yaw) * dist * cosP, INTERIOR_ORIGIN_X - ia.halfW + 0.6, INTERIOR_ORIGIN_X + ia.halfW - 0.6),
        THREE.MathUtils.clamp(this.playerY + 2.4 + dist * sinP * 0.65, 0.9, 6.2),
        THREE.MathUtils.clamp(this.playerZ + Math.cos(yaw) * dist * cosP, INTERIOR_ORIGIN_Z - ia.halfD + 0.6, INTERIOR_ORIGIN_Z + ia.halfD - 0.6)
      );
      _tmpLookAt.set(this.playerX - Math.sin(yaw) * 2.5, this.playerY + 1.6 - sinP * 2.2, this.playerZ - Math.cos(yaw) * 2.5);
      this.camPosCurrent.lerp(_tmpCamPos, 1 - Math.exp(-10 * dt));
      this.camLookCurrent.lerp(_tmpLookAt, 1 - Math.exp(-12 * dt));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    } else {
      const yaw = this.playerYaw + this.manualCamYawOffset;
      const dist = 8.4;
      const camX = this.playerX + Math.sin(yaw) * dist * cosP;
      const camZ = this.playerZ + Math.cos(yaw) * dist * cosP;
      const minY = getGroundHeight(camX, camZ) + 0.9;
      _tmpCamPos.set(camX, Math.max(minY, this.playerY + 2.8 + dist * sinP * 0.7), camZ);
      _tmpLookAt.set(this.playerX - Math.sin(yaw) * 3.5, this.playerY + 1.7 - sinP * 3.5, this.playerZ - Math.cos(yaw) * 3.5);
      this.camPosCurrent.lerp(_tmpCamPos, 1 - Math.exp(-9 * dt));
      this.camLookCurrent.lerp(_tmpLookAt, 1 - Math.exp(-11 * dt));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    }
  }

  private emitHud() {
    const mapX = this.activeInterior ? this.outsideReturn.x : (this.currentVehicle ? this.currentVehicle.x : this.playerX);
    const mapZ = this.activeInterior ? this.outsideReturn.z : (this.currentVehicle ? this.currentVehicle.z : this.playerZ);
    const py = this.currentVehicle ? this.currentVehicle.y : this.playerY;
    const pyaw = this.currentVehicle ? this.currentVehicle.yaw : this.playerYaw;
    const spdMs = Math.abs(this.currentVehicle?.speed ?? 0);
    const ch = STORY_CHAPTERS[this.storyIdx % STORY_CHAPTERS.length];

    let interactPrompt: string | null = null;
    let talkPrompt: string | null = null;
    let buildingPrompt: string | null = null;
    if (this.mode === 'playing' && !this.activeShop && !this.activeBuilding && !this.mapOpen && !this.phoneOpen) {
      if (this.activeInterior) {
        interactPrompt = `[E] Exit ${this.activeInterior.door.label}`;
        if (!this.activeInterior.door.shopId) {
          buildingPrompt = getBuildingActionLabel(this.activeInterior.door.theme, this.ownedHouses.includes(this.activeInterior.door.id));
        }
        const indoorTalk = this.findTalkableIndoorNpc(8.0);
        if (indoorTalk) talkPrompt = `[T] Talk to ${indoorTalk.name}`;
      } else if (!this.currentVehicle) {
        const door = this.findNearestDoor(5.6);
        if (door) interactPrompt = `[E] Enter ${door.label}`;
        else {
          const nearest = this.findNearestVehicle(10.5);
          if (nearest) interactPrompt = `[E] Enter ${nearest.rig.displayName}`;
        }
        const talkNpc = this.findTalkableNpc(7.5);
        if (talkNpc) {
          const persona = NPC_PERSONAS[talkNpc.personaIndex] ?? NPC_PERSONAS[0];
          talkPrompt = `[T] Talk to ${persona.name}`;
        }
      }
    }

    const entities: MinimapEntity[] = this.vehicles.map((v) => ({ x: v.x, z: v.z, yaw: v.yaw, kind: v.kind, isPlayerVehicle: v.isPlayer, sirenActive: v.sirenActive }));
    const npcs: MinimapNpc[] = this.npcs
      .filter((n) => n.alive)
      .map((n) => ({
        x: n.x,
        z: n.z,
        hostile: n.hostile || (n.isOfficer && this.wantedLevel > 0 && Math.hypot(n.x - mapX, n.z - mapZ) < 135),
        isOfficer: n.isOfficer,
      }));

    this.onHudUpdate({
      mode: this.mode,
      protagonist: this.protagonist,
      cash: this.cash,
      bestCash: this.bestCash,
      health: this.health,
      armor: this.armor,
      wasted: this.wasted,
      busted: this.busted,
      bustProgress: Math.round(this.bustProgress),
      wantedLevel: this.wantedLevel,
      wantedCooldownPct: this.wantedLevel > 0 ? Math.min(100, Math.round((this.wantedCooldown / (20 + this.wantedLevel * 4)) * 100)) : 0,
      zoneName: this.activeInterior ? `Inside · ${this.activeInterior.door.label}` : getZoneName(mapX, mapZ),
      speedMph: Math.round(spdMs * 2.237),
      altitudeFt: Math.max(0, Math.round((py - Math.max(0, getGroundHeight(mapX, mapZ))) * 3.281)),
      gear: spdMs < 0.8 ? 0 : Math.min(6, Math.floor(spdMs / 8) + 1),
      inVehicle: Boolean(this.currentVehicle),
      isAircraft: Boolean(this.currentVehicle?.rig.isAircraft),
      vehicleKind: this.currentVehicle?.kind ?? null,
      vehicleName: this.currentVehicle?.rig.displayName ?? (this.protagonist === 'gabe' ? 'Gabe · On Foot' : 'Lucas · On Foot'),
      vehicleHealth: Math.round(this.currentVehicle?.health ?? 100),
      hasTrailer: Boolean(this.currentVehicle?.rig.trailer),
      interactPrompt,
      talkPrompt,
      shopPrompt: this.mode === 'playing' && !this.activeShop && !this.activeBuilding ? this.findNearbyShop() : null,
      activeShop: this.activeShop,
      insideBuilding: this.activeInterior?.door.label ?? null,
      buildingPrompt,
      activeBuilding: this.activeBuilding,
      ownedHouses: [...this.ownedHouses],
      pendingRent: this.pendingRent,
      mapOpen: this.mapOpen,
      phoneOpen: this.phoneOpen,
      paused: this.paused,
      waypoint: this.waypoint,
      equippedWeapon: this.equippedWeapon,
      ownedWeapons: [...this.ownedWeapons],
      ownedClothes: [...this.ownedClothes],
      equippedOutfit: { ...this.equippedOutfit },
      ammo: { ...this.ammo },
      upgrades: { ...this.upgrades },
      storyChapterNum: ch.chapterNum,
      storyTotalChapters: STORY_CHAPTERS.length,
      storyComplete: this.storyComplete,
      storyTitle: this.storyComplete ? 'Free Roam' : `Ch.${ch.chapterNum} · ${ch.title}`,
      storyObjective: this.storyComplete ? 'Explore Tri-Cities, fly aircraft, or cause chaos' : ch.objective,
      storyDist: Math.round(Math.hypot(mapX - ch.targetX, mapZ - ch.targetZ)),
      sideQuestTitle: this.activeSideQuest?.title ?? null,
      sideQuestObjective: this.activeSideQuest?.objective ?? null,
      sideQuestDist: this.activeSideQuest ? Math.round(Math.hypot(mapX - this.activeSideQuest.targetX, mapZ - this.activeSideQuest.targetZ)) : 0,
      sideQuestTargetX: this.activeSideQuest?.targetX ?? 0,
      sideQuestTargetZ: this.activeSideQuest?.targetZ ?? 0,
      sideQuestsDone: this.completedSideQuests.size,
      sideQuestsTotal: SIDE_QUESTS.length,
      dialogueSpeaker: this.dialogueSpeaker,
      dialogueText: this.dialogueText,
      toastText: this.toastText,
      toastSub: this.toastSub,
      toastTone: this.toastTone,
      timeOfDay: this.timeOfDay,
      cameraMode: this.cameraMode,
      radioStation: this.radioStation,
      muted: this.muted,
      airTime: this.wasAirborne ? this.airTime : 0,
      stuntTotal: this.stuntTotal,
      barriersSmashed: this.barriersSmashed,
      enemiesDefeated: this.enemiesDefeated,
      stashesCollected: this.stashesCollected,
      stashesTotal: STASH_COORDS.length,
      playerX: mapX,
      playerZ: mapZ,
      playerYaw: pyaw,
      missionTargetX: ch.targetX,
      missionTargetZ: ch.targetZ,
      entities,
      npcs,
      hornActive: this.mode === 'playing' && this.keys.has('KeyH'),
      hasSavedProgress: this.hasSavedProgress,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') { this.frameId = window.setTimeout(cb, 80); return; }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) { if (sync) gl.deleteSync(sync); return; }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else { if (sync) gl.deleteSync(sync); this.frameId = window.setTimeout(cb, 80); }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta() || 0.016, 0.05);
    if (!this.paused) this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) { this.hudAccum = 0; this.emitHud(); }
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) this.container.removeChild(this.renderer.domElement);
  }
}
