export type VehicleKind =
  | 'semi'
  | 'sports'
  | 'pickup'
  | 'police'
  | 'plane'
  | 'helicopter'
  | 'hypercar'
  | 'muscle'
  | 'suv'
  | 'bike';

export type WeaponId = 'fists' | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'rpg';

export type ProtagonistId = 'gabe' | 'lucas';

export type ShopId = 'armory' | 'mall_garage' | 'diner' | 'clothing';

export type ClothingSlot = 'shirt' | 'cap' | 'pants' | 'shorts' | 'shoes';

export type CapStyle = 'backwards' | 'forwards' | 'beanie' | 'none';

export interface EquippedOutfit {
  shirt: string;
  cap: string;
  bottom: string;
  shoes: string;
}

export type InteriorTheme =
  | 'mall'
  | 'armory'
  | 'garage'
  | 'diner'
  | 'clothing'
  | 'depot'
  | 'atc_tower'
  | 'hangar'
  | 'lighthouse'
  | 'grain_hall'
  | 'reactor'
  | 'pay_spray'
  | 'school'
  | 'house'
  | 'hospital'
  | 'coffee'
  | 'grocery'
  | 'arena'
  | 'casino'
  | 'winery'
  | 'fire_station'
  | 'library'
  | 'bowling'
  | 'precinct'
  | 'office';

export type TimeOfDay = 'golden' | 'noon' | 'sunset' | 'night';

export type CameraMode = 'chase' | 'far' | 'hood';

export type RadioStation = 'off' | 'rock' | 'synth';

export type GameMode = 'title' | 'playing';

export type LandmarkId =
  | 'depot'
  | 'cable_bridge'
  | 'blue_bridge'
  | 'mall'
  | 'clover_island'
  | 'pasco_yard'
  | 'airport'
  | 'armory'
  | 'richland';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  minY?: number;
  label?: string;
}

export interface StuntRamp {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dirX: number;
  dirZ: number;
  yaw: number;
}

export interface StoryChapter {
  id: string;
  chapterNum: number;
  title: string;
  speaker: string;
  dialogue: string;
  objective: string;
  targetX: number;
  targetZ: number;
  radius: number;
  reward: number;
  requiresSemi?: boolean;
  requiresAircraft?: boolean;
  requiresArmed?: boolean;
  spawnEnemies?: number;
  wantedBurst?: number;
}

export interface ShopZone {
  id: ShopId;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  color: number;
}

export interface ShopItem {
  id: string;
  shop: ShopId;
  name: string;
  description: string;
  price: number;
  kind: 'weapon' | 'ammo' | 'armor' | 'health' | 'upgrade' | 'paint' | 'clothing';
  weaponId?: WeaponId;
  ammoAmount?: number;
  upgradeKey?: 'turbo' | 'chassis';
  paintHex?: number;
  paintSwatch?: string;
  clothingSlot?: ClothingSlot;
  clothingHex?: number;
  clothingAccentHex?: number;
  capStyle?: CapStyle;
}

export interface MinimapEntity {
  x: number;
  z: number;
  yaw: number;
  kind: VehicleKind;
  isPlayerVehicle?: boolean;
  sirenActive?: boolean;
}

export interface MinimapNpc {
  x: number;
  z: number;
  hostile: boolean;
  isOfficer?: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  protagonist: ProtagonistId;
  cash: number;
  bestCash: number;
  health: number;
  armor: number;
  wasted: boolean;
  busted: boolean;
  bustProgress: number; // 0-100
  wantedLevel: number;
  wantedCooldownPct: number;
  zoneName: string;
  speedMph: number;
  altitudeFt: number;
  gear: number;
  inVehicle: boolean;
  isAircraft: boolean;
  vehicleKind: VehicleKind | null;
  vehicleName: string;
  vehicleHealth: number;
  hasTrailer: boolean;
  interactPrompt: string | null;
  talkPrompt: string | null;
  shopPrompt: ShopId | null;
  activeShop: ShopId | null;
  insideBuilding: string | null;
  buildingPrompt: string | null;
  activeBuilding: { id: string; label: string; theme: InteriorTheme } | null;
  ownedHouses: string[];
  pendingRent: number;
  mapOpen: boolean;
  phoneOpen: boolean;
  paused: boolean;
  waypoint: { x: number; z: number } | null;
  equippedWeapon: WeaponId;
  ownedWeapons: WeaponId[];
  ownedClothes: string[];
  equippedOutfit: EquippedOutfit;
  ammo: Record<WeaponId, number>;
  upgrades: { turbo: boolean; chassis: boolean };
  storyChapterNum: number;
  storyTotalChapters: number;
  storyComplete: boolean;
  storyTitle: string;
  storyObjective: string;
  storyDist: number;
  sideQuestTitle: string | null;
  sideQuestObjective: string | null;
  sideQuestDist: number;
  sideQuestTargetX: number;
  sideQuestTargetZ: number;
  sideQuestsDone: number;
  sideQuestsTotal: number;
  activeJob: {
    id: string;
    title: string;
    workplace: string;
    phase: 'commute' | 'working';
    timeLeftSec: number;
    maxTimeSec: number;
    isLate: boolean;
    taskIndex: number;
    totalTasks: number;
    taskLabel: string;
    taskProgressPct: number;
    pay: number;
    onTimeBonus: number;
    dist: number;
    targetX: number;
    targetZ: number;
  } | null;
  shiftsCompleted: number;
  hunger: number;
  thirst: number;
  energy: number;
  hygiene: number;
  fuel: number;
  trashCarried: number;
  trashMaxCarry: number;
  trashPickedTotal: number;
  trashDumpedTotal: number;
  houseDecorOwned: string[];
  houseDecorPlaced: Record<string, string[]>;
  pantry: Record<string, number>;
  isInsideHouse: boolean;
  dialogueSpeaker: string | null;
  dialogueText: string | null;
  toastText: string | null;
  toastSub: string | null;
  toastTone: 'gold' | 'green' | 'red' | 'blue';
  timeOfDay: TimeOfDay;
  worldHours: number;
  autoDayNight: boolean;
  onlineConnected: boolean;
  onlineLobbyName: string | null;
  onlineLobbyCode: string | null;
  onlinePlayerCount: number;
  cameraMode: CameraMode;
  radioStation: RadioStation;
  muted: boolean;
  airTime: number;
  stuntTotal: number;
  barriersSmashed: number;
  enemiesDefeated: number;
  stashesCollected: number;
  stashesTotal: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  missionTargetX: number;
  missionTargetZ: number;
  entities: MinimapEntity[];
  npcs: MinimapNpc[];
  hornActive: boolean;
  hasSavedProgress: boolean;
}
