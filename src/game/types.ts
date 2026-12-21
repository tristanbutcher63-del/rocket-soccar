export type Rarity = 'Starter' | 'Common' | 'Rare' | 'Epic' | 'Exotic' | 'Alpha';
export type GameMode = '1v1' | '2v2' | 'race' | 'training' | 'freeplay';
export type Difficulty = 'rookie' | 'pro' | 'allstar';
export type MapId = 'dfh' | 'tokyo' | 'sandy' | 'frost';
export type RaceTrackId = 'skyline' | 'canyon' | 'aurora' | 'volcano' | 'jungle' | 'void';
export type CrateTierId = 'rookie' | 'velocity' | 'black_market';
export type ItemCategory = 'cars' | 'boosts' | 'wheels';
export type InventoryCategory = 'cars' | 'wheels' | 'boosts' | 'paints' | 'drops';
export type PaintFinishId =
  | 'glossy'
  | 'matte'
  | 'anodized'
  | 'metallic'
  | 'brushed'
  | 'carbon'
  | 'chrome';
export type MenuTab = 'play' | 'inventory' | 'crates' | 'upgrader' | 'camera' | 'controls';
export type MatchPhase = 'idle' | 'kickoff' | 'play' | 'goal' | 'replay' | 'ended';

export type BindAction =
  | 'throttle'
  | 'brake'
  | 'steerLeft'
  | 'steerRight'
  | 'jump'
  | 'boost'
  | 'drift'
  | 'airRollLeft'
  | 'airRollRight'
  | 'ballCam';

export interface ControlBind {
  label: string;
  key: string;
  gp: string;
}

export type KeyBinds = Record<BindAction, ControlBind>;

export interface CameraSettings {
  fov: number;
  distance: number;
  height: number;
  angle: number;
  stiffness: number;
  swivel: number;
  shake: boolean;
  invertAir: boolean;
}

export interface Mutators {
  ballSize: 'normal' | 'giant' | 'beach' | 'mini';
  gravity: 'normal' | 'low' | 'high';
  bounce: 'normal' | 'super' | 'low';
  boost: 'normal' | 'unlimited' | 'regen';
  speed: '0.75' | '1.0' | '1.3';
}

export interface CarCatalogItem {
  id: string;
  name: string;
  type: string;
  rarity: Rarity;
  summary: string;
}

export interface BoostCatalogItem {
  id: string;
  name: string;
  hex: number;
  core: number;
  rarity: Rarity;
}

export interface WheelCatalogItem {
  id: string;
  name: string;
  rim: number;
  glow: number | null;
  rarity: Rarity;
}

export interface PaintCatalogItem {
  id: string;
  name: string;
  hex: number;
}

export interface PaintFinishCatalogItem {
  id: PaintFinishId;
  name: string;
  desc: string;
  previewFilter?: string;
}

export interface ColorVariantCatalogItem {
  id: string;
  name: string;
  hex: number;
  core: number;
}

export interface CrateTierConfig {
  id: CrateTierId;
  name: string;
  subtitle: string;
  cost: number;
  accentHex: string;
  secondaryHex: string;
  odds: Array<{ rarity: Exclude<Rarity, 'Starter'>; pct: number }>;
}

export interface MapConfig {
  id: MapId;
  name: string;
  desc: string;
  sky: number;
  fog: number;
  fogDensity: number;
  turfA: string;
  turfB: string;
  wallColor: number;
  slantColor: number;
  trimBlue: number;
  trimOrange: number;
  swatch: string;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
}

export interface DropItem {
  id: string;
  tier: CrateTierId;
  name: string;
  source: string;
  earnedAt: number;
}

export interface SaveData {
  coins: number;
  unlockedCars: string[];
  unlockedBoosts: string[];
  unlockedWheels: string[];
  equippedCar: string;
  equippedBoost: string;
  equippedWheel: string;
  equippedPaint: string;
  equippedFinish: PaintFinishId;
  unlockedCarColors: Record<string, string[]>;
  unlockedBoostColors: Record<string, string[]>;
  equippedCarColors: Record<string, string | null>;
  equippedBoostColors: Record<string, string | null>;
  drops: DropItem[];
  camera: CameraSettings;
  binds: KeyBinds;
  deadzone: number;
  easyFly: boolean;
  muted: boolean;
}

export interface RebindTarget {
  action: BindAction;
  type: 'key' | 'gp';
}

export interface BannerState {
  visible: boolean;
  big: string;
  sub: string;
  color: string;
}

export interface RaceTrackConfig {
  id: RaceTrackId;
  name: string;
  desc: string;
  laps: number;
  estDuration: string;
  flightZonesLabel: string;
  sky: number;
  fog: number;
  fogDensity: number;
  roadColor: string;
  laneColor: string;
  railColor: number;
  accentColor: number;
  ringColor: number;
  aerialRingColor: number;
  swatch: string;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
}

export interface RaceRacerStanding {
  id: string;
  name: string;
  isPlayer: boolean;
  place: number;
  color: string;
  finishTime: number | null;
}

export interface PostMatchResult {
  won: boolean;
  blueScore: number;
  orangeScore: number;
  diff: Difficulty;
  earned: number;
  overtime: boolean;
  // Optional race podium details
  isRace?: boolean;
  isTraining?: boolean;
  raceTrackId?: RaceTrackId;
  racePlace?: number;
  raceTime?: number;
  ringsHit?: number;
  ringsTotal?: number;
  obstaclesHit?: number;
  standings?: RaceRacerStanding[];
  dropEarned?: DropItem | null;
}

export interface GameHudSnapshot {
  active: boolean;
  paused: boolean;
  phase: MatchPhase;
  blueScore: number;
  orangeScore: number;
  timeLeft: number;
  overtime: boolean;
  boost: number;
  speedKmh: number;
  supersonic: boolean;
  grounded: boolean;
  flipReady: boolean;
  flipTimeLeft: number;
  flipMaxTime: number;
  ballCam: boolean;
  mode: GameMode;
  diff: Difficulty;
  mapId: MapId;
  raceTrackId: RaceTrackId;
  racePlace: number;
  raceLap: number;
  raceTotalLaps: number;
  raceRingIndex: number;
  raceRingsPerLap: number;
  raceRingsHit: number;
  raceInFlightZone: boolean;
  trainingObstaclesHit: number;
  padConnected: boolean;
  padName: string;
  padFullName: string;
  replayBallSpeedKmh: number;
  replayGoalSpeedKmh: number;
  replayTimeLeft: number;
  replayScorer: 'blue' | 'orange' | null;
  banner: BannerState;
  postMatch: PostMatchResult | null;
}

export interface CrateRollResult {
  crateId: CrateTierId;
  crateName: string;
  winnerCategory: ItemCategory;
  winnerId: string;
  winnerName: string;
  winnerRarity: Rarity;
  winnerColorId?: string | null;
  winnerColorName?: string | null;
  winnerColorHex?: string | null;
  isDuplicate: boolean;
  refundCoins: number;
  tiles: Array<{
    id: string;
    category: ItemCategory;
    name: string;
    rarity: Rarity;
    color: string;
    variantName?: string | null;
    variantHex?: string | null;
  }>;
  winIndex: number;
}

export interface AnyCatalogItem {
  category: ItemCategory;
  id: string;
  name: string;
  rarity: Rarity;
  subLabel: string;
  swatchHex?: number;
  coreHex?: number;
}
