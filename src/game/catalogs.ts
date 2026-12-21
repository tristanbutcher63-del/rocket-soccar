import {
  AnyCatalogItem,
  BoostCatalogItem,
  CameraSettings,
  CarCatalogItem,
  ColorVariantCatalogItem,
  CrateTierConfig,
  Difficulty,
  DropItem,
  GameMode,
  KeyBinds,
  MapConfig,
  Mutators,
  PaintCatalogItem,
  PaintFinishCatalogItem,
  RaceTrackConfig,
  Rarity,
  SaveData,
  WheelCatalogItem,
} from './types';

export const STORAGE_KEY = 'rocket_arena_3d_save_v3';

export const ARENA = {
  halfW: 161,      // 1.3x bigger pitch width (322 total)
  halfL: 239,      // 1.3x bigger pitch length (478 total)
  height: 96,      // 1.3x higher ceiling for big aerials
  cornerR: 44,     // Scaled rounded horizontal corners
  rampR: 21,       // Scaled bottom wall curved slant radius
  topR: 17,        // Scaled top wall-to-ceiling curved slant radius
  goalHalfW: 34.6,  // 1.3x wider goal (69.2 total)
  goalH: 22.7,      // 1.1x higher goal
  goalDepth: 19.4,  // 1.1x deeper goal box
  goalCurveR: 9.0,  // Smooth curved back/floor/ceiling/corner radius for easy drive-in & exit
} as const;

export const BASE_BALL_R = 4.29; // 1.1x bigger ball
export const MATCH_DURATION_SEC = 180; // Fixed 3:00 matches
export const RACE_LAPS = 3; // 3-lap circuits (~2 minutes total)
export const TRAINING_DURATION_SEC = 90; // 1:30 obstacle race training
export const TRAINING_WIN_REWARDS: Record<Difficulty, number> = {
  rookie: 3,
  pro: 4,
  allstar: 5,
};

export const DIFFICULTY_REWARDS: Record<Difficulty, number> = {
  rookie: 2,
  pro: 3,
  allstar: 4,
};

export const RACE_PLACE_REWARDS: Record<number, number> = {
  1: 4,
  2: 3,
  3: 2,
  4: 1,
};

export const RACE_PLACE_REWARDS_BY_DIFF: Record<Difficulty, Record<number, number>> = {
  rookie: { 1: 4, 2: 3, 3: 2, 4: 1 },
  pro: { 1: 5, 2: 4, 3: 3, 4: 2 },
  allstar: { 1: 6, 2: 4, 3: 3, 4: 2 },
};

export const RARITY_COLORS: Record<Rarity, string> = {
  Starter: '#cbd5e1',
  Common: '#94a8cc',
  Rare: '#38a8ff',
  Epic: '#b855ff',
  Exotic: '#ff7a29',
  Alpha: '#ffd700',
};

// Reference coin value used for Upgrader odds (e.g. 2 Coins -> Epic (10) = 20% chance!)
export const RARITY_VALUE: Record<Rarity, number> = {
  Starter: 1,
  Common: 2,
  Rare: 5,
  Epic: 10,
  Exotic: 20,
  Alpha: 100,
};

export const DUPLICATE_REFUND: Record<Rarity, number> = {
  Starter: 1,
  Common: 1,
  Rare: 2,
  Epic: 4,
  Exotic: 7,
  Alpha: 25,
};

export const CRATE_TIERS: CrateTierConfig[] = [
  {
    id: 'rookie',
    name: 'Rookie Crate',
    subtitle: 'Mixed drop: Vehicle, Boost, or Wheels',
    cost: 3,
    accentHex: '#38a8ff',
    secondaryHex: '#1d4ed8',
    odds: [
      { rarity: 'Common', pct: 64.99 },
      { rarity: 'Rare', pct: 25 },
      { rarity: 'Epic', pct: 8 },
      { rarity: 'Exotic', pct: 2 },
      { rarity: 'Alpha', pct: 0.01 },
    ],
  },
  {
    id: 'velocity',
    name: 'Velocity Crate',
    subtitle: 'Higher Rare, Epic & Exotic drop rates',
    cost: 6,
    accentHex: '#b855ff',
    secondaryHex: '#6d28d9',
    odds: [
      { rarity: 'Common', pct: 34.99 },
      { rarity: 'Rare', pct: 35 },
      { rarity: 'Epic', pct: 21 },
      { rarity: 'Exotic', pct: 9 },
      { rarity: 'Alpha', pct: 0.01 },
    ],
  },
  {
    id: 'black_market',
    name: 'Black Market Crate',
    subtitle: 'No Commons — guaranteed Rare or better',
    cost: 12,
    accentHex: '#ffd700',
    secondaryHex: '#d97706',
    odds: [
      { rarity: 'Rare', pct: 34.99 },
      { rarity: 'Epic', pct: 40 },
      { rarity: 'Exotic', pct: 25 },
      { rarity: 'Alpha', pct: 0.01 },
    ],
  },
];

export const CARS_CATALOG: CarCatalogItem[] = [
  { id: 'octane', name: 'Octane Striker', type: 'Sport Hatch', rarity: 'Starter', summary: 'Balanced winged chassis' },
  { id: 'dominus', name: 'Dominus GT', type: 'Muscle Supercar', rarity: 'Common', summary: 'Long flat nose for power shots' },
  { id: 'merc', name: 'Merc Heavy Truck', type: 'Armored Van', rarity: 'Common', summary: 'Tall boxy frame built for blocks' },
  { id: 'hauler', name: 'Cyber Hauler', type: 'Pickup Truck', rarity: 'Rare', summary: 'Angled cab with glowing bed rails' },
  { id: 'fennec', name: 'Fennec Turbo', type: 'Rally Hatch', rarity: 'Rare', summary: 'Chunky rally proportions & roof scoop' },
  { id: 'viper', name: 'Viper Apex', type: 'LeMans Hypercar', rarity: 'Epic', summary: 'Low-slung aero pod & center fin' },
  { id: 'titan', name: 'Titan Monster 4x4', type: 'Monster Truck', rarity: 'Exotic', summary: 'Lifted chassis on oversized tires' },
  { id: 'alpha_gt', name: 'Alpha Sovereign Gold', type: 'Alpha Edition', rarity: 'Alpha', summary: '24K gold aero hypercar (0.01%)' },
  { id: 'phantom_rs', name: 'Phantom RS', type: 'Track Coupe', rarity: 'Common', summary: 'Twin-duct track coupe with ducktail wing' },
  { id: 'comet_gt', name: 'Comet GT-R', type: 'Street Tuner', rarity: 'Rare', summary: 'Widebody tuner with swan-neck GT wing' },
  { id: 'valkyrie', name: 'Valkyrie Evo', type: 'Wedge Prototype', rarity: 'Epic', summary: 'Razor-edged wedge with glowing dorsal blade' },
  { id: 'kronos', name: 'Kronos X9', type: 'Concept Hypercar', rarity: 'Exotic', summary: 'Split-wing aero machine with energy core' },
  { id: 'celestial', name: 'Celestial Zenith', type: 'Omega Edition', rarity: 'Alpha', summary: 'Platinum starlight hypercar (0.01%)' },
];

export const BOOSTS_CATALOG: BoostCatalogItem[] = [
  { id: 'flame', name: 'Classic Flame', hex: 0xff7722, core: 0xffe46b, rarity: 'Starter' },
  { id: 'ion', name: 'Ion Plasma', hex: 0x00e5ff, core: 0xffffff, rarity: 'Common' },
  { id: 'emerald', name: 'Nitro Emerald', hex: 0x22ff66, core: 0xd0ffde, rarity: 'Common' },
  { id: 'synth', name: 'Synthwave Pulse', hex: 0xff22cc, core: 0x77ddff, rarity: 'Rare' },
  { id: 'solar', name: 'Solar Flare', hex: 0xffaa00, core: 0xffffaa, rarity: 'Rare' },
  { id: 'frost', name: 'Frostbite Crystal', hex: 0x66d9ff, core: 0xeefaff, rarity: 'Epic' },
  { id: 'void', name: 'Dark Matter Void', hex: 0x7a22ff, core: 0x110022, rarity: 'Exotic' },
  { id: 'alpha_rush', name: 'Alpha Gold Rush', hex: 0xffd700, core: 0xfffbe0, rarity: 'Alpha' },
  { id: 'arctic', name: 'Arctic Breeze', hex: 0x38bdf8, core: 0xf0f9ff, rarity: 'Common' },
  { id: 'magma', name: 'Magma Overdrive', hex: 0xff3b00, core: 0xffcc44, rarity: 'Rare' },
  { id: 'prism', name: 'Prism Nova', hex: 0x34d399, core: 0xc084fc, rarity: 'Epic' },
  { id: 'plasma_rose', name: 'Plasma Rose', hex: 0xff4d8d, core: 0xffe4f0, rarity: 'Exotic' },
  { id: 'celestial_beam', name: 'Celestial Starlight', hex: 0x7dd3fc, core: 0xffffff, rarity: 'Alpha' },
];

export const WHEELS_CATALOG: WheelCatalogItem[] = [
  { id: 'stock', name: 'Stock Alloy', rim: 0x94a3b8, glow: null, rarity: 'Starter' },
  { id: 'tuner', name: 'Tuner Gold', rim: 0xf0b830, glow: null, rarity: 'Common' },
  { id: 'neon', name: 'Neon Blade', rim: 0x182436, glow: 0x00f0ff, rarity: 'Common' },
  { id: 'crimson', name: 'Crimson Spinner', rim: 0x221118, glow: 0xff2244, rarity: 'Rare' },
  { id: 'vortex', name: 'Emerald Vortex', rim: 0x112a1c, glow: 0x33ff77, rarity: 'Rare' },
  { id: 'apex', name: 'Apex Holo', rim: 0x1d1636, glow: 0xc244ff, rarity: 'Epic' },
  { id: 'draco', name: 'Draco Infernal', rim: 0x331a00, glow: 0xff7a29, rarity: 'Exotic' },
  { id: 'alpha_stone', name: 'Alpha Goldstone', rim: 0xffcc22, glow: 0xfff08a, rarity: 'Alpha' },
  { id: 'cobalt_mesh', name: 'Cobalt Mesh', rim: 0x1e3a8a, glow: null, rarity: 'Common' },
  { id: 'frost_blade', name: 'Glacier Blade', rim: 0x0e2a3a, glow: 0x7dd3fc, rarity: 'Rare' },
  { id: 'magma_core', name: 'Magma Core', rim: 0x2b0f0a, glow: 0xff4500, rarity: 'Epic' },
  { id: 'cyber_prism', name: 'Cyber Prism', rim: 0x161130, glow: 0x00ffaa, rarity: 'Exotic' },
  { id: 'zenith_halo', name: 'Zenith Halo', rim: 0xf8fafc, glow: 0x38f2ff, rarity: 'Alpha' },
];

export function getAllNonStarterItems(): AnyCatalogItem[] {
  const cars: AnyCatalogItem[] = CARS_CATALOG.filter((c) => c.rarity !== 'Starter').map((c) => ({
    category: 'cars',
    id: c.id,
    name: c.name,
    rarity: c.rarity,
    subLabel: c.type,
  }));
  const boosts: AnyCatalogItem[] = BOOSTS_CATALOG.filter((b) => b.rarity !== 'Starter').map((b) => ({
    category: 'boosts',
    id: b.id,
    name: b.name,
    rarity: b.rarity,
    subLabel: 'Rocket Boost',
    swatchHex: b.hex,
    coreHex: b.core,
  }));
  const wheels: AnyCatalogItem[] = WHEELS_CATALOG.filter((w) => w.rarity !== 'Starter').map((w) => ({
    category: 'wheels',
    id: w.id,
    name: w.name,
    rarity: w.rarity,
    subLabel: 'Wheels',
    swatchHex: w.glow ?? w.rim,
  }));
  return [...cars, ...boosts, ...wheels];
}

export function getCatalogItemById(category: 'cars' | 'boosts' | 'wheels', id: string): AnyCatalogItem | undefined {
  return getAllNonStarterItems().find((i) => i.category === category && i.id === id);
}

export const FREE_PAINTS: PaintCatalogItem[] = [
  { id: 'cobalt', name: 'Cobalt Blue', hex: 0x2277ff },
  { id: 'crimson', name: 'Crimson Red', hex: 0xe62e3d },
  { id: 'cyan', name: 'Hyper Cyan', hex: 0x00d9ff },
  { id: 'lime', name: 'Toxic Lime', hex: 0x3ae64b },
  { id: 'orange', name: 'Solar Orange', hex: 0xff771c },
  { id: 'violet', name: 'Royal Violet', hex: 0x9945ff },
  { id: 'pink', name: 'Hot Magenta', hex: 0xff3da5 },
  { id: 'gold', name: 'Champion Gold', hex: 0xffc82e },
  { id: 'white', name: 'Titanium White', hex: 0xe8effa },
  { id: 'stealth', name: 'Stealth Matte', hex: 0x283042 },
];

export const VARIANT_COLORS: ColorVariantCatalogItem[] = [
  { id: 'crimson', name: 'Crimson', hex: 0xff2e4c, core: 0xffd1d8 },
  { id: 'cobalt', name: 'Cobalt', hex: 0x2979ff, core: 0xcfe2ff },
  { id: 'sky', name: 'Sky Blue', hex: 0x00d4ff, core: 0xe0faff },
  { id: 'lime', name: 'Lime', hex: 0x4dff3b, core: 0xe0ffdb },
  { id: 'emerald', name: 'Forest Green', hex: 0x10b981, core: 0xc8ffe9 },
  { id: 'orange', name: 'Orange', hex: 0xff7b1c, core: 0xffe5c4 },
  { id: 'purple', name: 'Purple', hex: 0xa855f7, core: 0xf0d9ff },
  { id: 'pink', name: 'Pink', hex: 0xff3da5, core: 0xffd6eb },
  { id: 'gold', name: 'Saffron Gold', hex: 0xffd000, core: 0xfff7cc },
  { id: 'white', name: 'Titanium White', hex: 0xf1f5f9, core: 0xffffff },
  { id: 'black', name: 'Black', hex: 0x1f2937, core: 0x94a3b8 },
];

export function findVariantColor(id: string | null | undefined): ColorVariantCatalogItem | undefined {
  if (!id) return undefined;
  return VARIANT_COLORS.find((v) => v.id === id);
}

export const PAINT_FINISHES: PaintFinishCatalogItem[] = [
  { id: 'glossy', name: 'Glossy', desc: 'Classic clearcoat shine' },
  { id: 'matte', name: 'Matte', desc: 'Flat satin stealth coat' },
  { id: 'anodized', name: 'Anodized', desc: 'Deep metallic dye sheen' },
  { id: 'metallic', name: 'Metallic Pearl', desc: 'Rich mirror pearl flake' },
  { id: 'brushed', name: 'Brushed Alloy', desc: 'Machined raw metal' },
  { id: 'carbon', name: 'Carbon Satin', desc: 'Woven carbon fiber' },
  { id: 'chrome', name: 'Mirror Chrome', desc: 'Liquid chrome reflection' },
];

export const MAPS: MapConfig[] = [
  {
    id: 'dfh',
    name: 'DFH Classic',
    desc: 'Grandstands, floodlights & striped green turf',
    sky: 0x0d1d3a,
    fog: 0x0f2140,
    fogDensity: 0.00145,
    turfA: '#1d7e39',
    turfB: '#176b2f',
    wallColor: 0x1f355c,
    slantColor: 0x182a49,
    trimBlue: 0x2d8cff,
    trimOrange: 0xff7b24,
    swatch: 'linear-gradient(135deg, #1d7e39 52%, #2d8cff 80%, #ff7b24 100%)',
    keyLightColor: 0xfff5e4,
    keyLightIntensity: 1.85,
    hemiSky: 0xbfdfff,
    hemiGround: 0x1e3824,
    hemiIntensity: 1.0,
  },
  {
    id: 'tokyo',
    name: 'Neo Tokyo Night',
    desc: 'Skyscraper skyline & illuminated cyber grid',
    sky: 0x070517,
    fog: 0x0c0824,
    fogDensity: 0.0016,
    turfA: '#141736',
    turfB: '#1a1f47',
    wallColor: 0x161238,
    slantColor: 0x1d1847,
    trimBlue: 0x00eaff,
    trimOrange: 0xff2a9d,
    swatch: 'linear-gradient(135deg, #141736 48%, #00eaff 76%, #ff2a9d 100%)',
    keyLightColor: 0xd9e8ff,
    keyLightIntensity: 1.55,
    hemiSky: 0x6ea8ff,
    hemiGround: 0x261236,
    hemiIntensity: 0.95,
  },
  {
    id: 'sandy',
    name: 'Sandy Shores',
    desc: 'Golden-hour desert mesas & sunset disc',
    sky: 0x6c3824,
    fog: 0x5c3020,
    fogDensity: 0.00145,
    turfA: '#cc9d54',
    turfB: '#bc8d45',
    wallColor: 0x4b2f23,
    slantColor: 0x613e2d,
    trimBlue: 0x24b4ff,
    trimOrange: 0xff9d2e,
    swatch: 'linear-gradient(135deg, #cc9d54 52%, #ff8a3b 82%, #4a2c22 100%)',
    keyLightColor: 0xffd2a1,
    keyLightIntensity: 2.0,
    hemiSky: 0xffc899,
    hemiGround: 0x4c2f1f,
    hemiIntensity: 0.95,
  },
  {
    id: 'frost',
    name: 'Frostbite Arena',
    desc: 'Glacial peaks, aurora sky & drifting snow',
    sky: 0x0b2438,
    fog: 0x0f2f46,
    fogDensity: 0.00145,
    turfA: '#70bee0',
    turfB: '#5fabcf',
    wallColor: 0x16394f,
    slantColor: 0x1f4b66,
    trimBlue: 0x38f2ff,
    trimOrange: 0xff6b4a,
    swatch: 'linear-gradient(135deg, #70bee0 54%, #38f2ff 82%, #153447 100%)',
    keyLightColor: 0xeaf8ff,
    keyLightIntensity: 1.8,
    hemiSky: 0xc2f0ff,
    hemiGround: 0x1a3e52,
    hemiIntensity: 1.05,
  },
];

export const RACE_TRACKS: RaceTrackConfig[] = [
  {
    id: 'skyline',
    name: 'Neo Skyline Circuit',
    desc: 'High-rise neon deck with 2 sweeping sky-gap flying sections',
    laps: RACE_LAPS,
    estDuration: '~2:00',
    flightZonesLabel: '2 Aerial Zones',
    sky: 0x060417,
    fog: 0x0b0824,
    fogDensity: 0.00058,
    roadColor: '#171c36',
    laneColor: '#00eaff',
    railColor: 0x00eaff,
    accentColor: 0xff2a9d,
    ringColor: 0x00eaff,
    aerialRingColor: 0xffd700,
    swatch: 'linear-gradient(135deg, #171c36 42%, #00eaff 74%, #ff2a9d 100%)',
    keyLightColor: 0xdbeafe,
    keyLightIntensity: 1.6,
    hemiSky: 0x6ea8ff,
    hemiGround: 0x261236,
    hemiIntensity: 1.0,
  },
  {
    id: 'canyon',
    name: 'Solar Canyon Run',
    desc: 'Golden-hour mesa highway with 3 canyon-jump ring arcs',
    laps: RACE_LAPS,
    estDuration: '~2:05',
    flightZonesLabel: '3 Aerial Zones',
    sky: 0x733c24,
    fog: 0x663420,
    fogDensity: 0.00055,
    roadColor: '#3b2b24',
    laneColor: '#ffbe55',
    railColor: 0xff8a2b,
    accentColor: 0x38bdf8,
    ringColor: 0xff9d2e,
    aerialRingColor: 0x38f2ff,
    swatch: 'linear-gradient(135deg, #b87b42 40%, #ff8a2b 76%, #4a2a1e 100%)',
    keyLightColor: 0xffd8a8,
    keyLightIntensity: 2.05,
    hemiSky: 0xffcfa0,
    hemiGround: 0x4c2f1f,
    hemiIntensity: 1.0,
  },
  {
    id: 'aurora',
    name: 'Frostbite Skyway',
    desc: 'Glacial summit loop with a huge high-altitude glider run',
    laps: RACE_LAPS,
    estDuration: '~2:10',
    flightZonesLabel: '2 Long Flight Zones',
    sky: 0x092236,
    fog: 0x0d2c44,
    fogDensity: 0.00052,
    roadColor: '#1d3c52',
    laneColor: '#67e8f9',
    railColor: 0x38f2ff,
    accentColor: 0x34d399,
    ringColor: 0x38f2ff,
    aerialRingColor: 0x34d399,
    swatch: 'linear-gradient(135deg, #70bee0 40%, #34d399 76%, #0f2f46 100%)',
    keyLightColor: 0xeaf8ff,
    keyLightIntensity: 1.8,
    hemiSky: 0xc2f0ff,
    hemiGround: 0x1a3e52,
    hemiIntensity: 1.05,
  },
  {
    id: 'volcano',
    name: 'Magma Caldera Pass',
    desc: 'Volcanic obsidian rim above molten lava with 3 steep crater jumps',
    laps: RACE_LAPS,
    estDuration: '~2:05',
    flightZonesLabel: '3 Lava Jumps',
    sky: 0x240905,
    fog: 0x330d07,
    fogDensity: 0.00056,
    roadColor: '#241919',
    laneColor: '#ff6a1a',
    railColor: 0xff4500,
    accentColor: 0xffb020,
    ringColor: 0xff6b1a,
    aerialRingColor: 0xffe066,
    swatch: 'linear-gradient(135deg, #241919 36%, #ff5500 72%, #ffb020 100%)',
    keyLightColor: 0xffb884,
    keyLightIntensity: 1.9,
    hemiSky: 0xff9259,
    hemiGround: 0x5c1808,
    hemiIntensity: 1.0,
  },
  {
    id: 'jungle',
    name: 'Emerald Canopy Loop',
    desc: 'Sunlit rainforest skyway weaving past ancient ruins & canopy glides',
    laps: RACE_LAPS,
    estDuration: '~2:00',
    flightZonesLabel: '2 Canopy Glides',
    sky: 0x143832,
    fog: 0x1c4a40,
    fogDensity: 0.00052,
    roadColor: '#213328',
    laneColor: '#4ade80',
    railColor: 0x34d399,
    accentColor: 0xfacc15,
    ringColor: 0x4ade80,
    aerialRingColor: 0xfde047,
    swatch: 'linear-gradient(135deg, #164e3e 38%, #4ade80 74%, #facc15 100%)',
    keyLightColor: 0xfff7d6,
    keyLightIntensity: 1.95,
    hemiSky: 0xbef2d8,
    hemiGround: 0x1b3a28,
    hemiIntensity: 1.05,
  },
  {
    id: 'void',
    name: 'Orbital Starlight Ring',
    desc: 'High-altitude deep-space highway with 3 sweeping zero-G sky gaps',
    laps: RACE_LAPS,
    estDuration: '~2:10',
    flightZonesLabel: '3 Orbital Gaps',
    sky: 0x050312,
    fog: 0x08051c,
    fogDensity: 0.00048,
    roadColor: '#16122e',
    laneColor: '#c084fc',
    railColor: 0x38bdf8,
    accentColor: 0xe879f9,
    ringColor: 0x38bdf8,
    aerialRingColor: 0xe879f9,
    swatch: 'linear-gradient(135deg, #0b0724 34%, #38bdf8 68%, #e879f9 100%)',
    keyLightColor: 0xe9d5ff,
    keyLightIntensity: 1.65,
    hemiSky: 0x93c5fd,
    hemiGround: 0x2e1065,
    hemiIntensity: 1.0,
  },
];

export const DEFAULT_BINDS: KeyBinds = {
  throttle: { label: 'Throttle / Gas', key: 'KeyW', gp: 'RT / Axis-' },
  brake: { label: 'Brake / Reverse', key: 'KeyS', gp: 'LT / Axis+' },
  steerLeft: { label: 'Steer Left', key: 'KeyA', gp: 'L-Stick Left' },
  steerRight: { label: 'Steer Right', key: 'KeyD', gp: 'L-Stick Right' },
  jump: { label: 'Jump / Flip', key: 'Space', gp: 'Btn 0' },
  boost: { label: 'Boost / Fly', key: 'ShiftLeft', gp: 'Btn 1' },
  drift: { label: 'Drift / Powerslide', key: 'KeyF', gp: 'Btn 2' },
  airRollLeft: { label: 'Air Roll Left', key: 'KeyQ', gp: 'Btn 4' },
  airRollRight: { label: 'Air Roll Right', key: 'KeyE', gp: 'Btn 5' },
  ballCam: { label: 'Toggle Ball Cam', key: 'KeyC', gp: 'Btn 3' },
};

export const DEFAULT_CAMERA: CameraSettings = {
  fov: 98,
  distance: 18,
  height: 6.5,
  angle: -5,
  stiffness: 0.55,
  swivel: 1.0,
  shake: true,
  invertAir: false,
};

export const DEFAULT_MUTATORS: Mutators = {
  ballSize: 'normal',
  gravity: 'normal',
  bounce: 'normal',
  boost: 'normal',
  speed: '1.0',
};

export const CAMERA_PRESETS: Record<'default' | 'pro' | 'freestyle' | 'close', Partial<CameraSettings>> = {
  default: { fov: 98, distance: 18, height: 6.5, angle: -5, stiffness: 0.55, swivel: 1.0 },
  pro: { fov: 112, distance: 21, height: 7.5, angle: -4, stiffness: 0.72, swivel: 1.2 },
  freestyle: { fov: 116, distance: 22, height: 8.5, angle: -6, stiffness: 0.45, swivel: 1.5 },
  close: { fov: 88, distance: 14, height: 5.5, angle: -7, stiffness: 0.45, swivel: 0.9 },
};

export function createDefaultSave(): SaveData {
  return {
    coins: 3,
    unlockedCars: ['octane'],
    unlockedBoosts: ['flame'],
    unlockedWheels: ['stock'],
    equippedCar: 'octane',
    equippedBoost: 'flame',
    equippedWheel: 'stock',
    equippedPaint: 'cobalt',
    equippedFinish: 'glossy',
    unlockedCarColors: {},
    unlockedBoostColors: {},
    equippedCarColors: {},
    equippedBoostColors: {},
    drops: [],
    camera: { ...DEFAULT_CAMERA },
    binds: JSON.parse(JSON.stringify(DEFAULT_BINDS)) as KeyBinds,
    deadzone: 0.12,
    easyFly: true,
    muted: false,
  };
}

export function createWinDrop(mode: GameMode, diff: Difficulty): DropItem {
  const tier = diff === 'allstar' ? 'black_market' : diff === 'pro' ? 'velocity' : 'rookie';
  const name =
    diff === 'allstar' ? 'All-Star Drop' : diff === 'pro' ? 'Pro Drop' : 'Rookie Drop';
  const source =
    mode === 'training'
      ? 'Obstacle Race 1st'
      : mode === 'race'
        ? 'Ring Race 1st'
        : mode === '2v2'
          ? '2v2 Victory'
          : '1v1 Victory';
  return {
    id: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    tier,
    name,
    source,
    earnedAt: Date.now(),
  };
}

export function loadSaveData(): SaveData {
  const base = createDefaultSave();
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('rocket_arena_3d_v2');
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const mergedBinds = JSON.parse(JSON.stringify(DEFAULT_BINDS)) as KeyBinds;
    if (parsed.binds) {
      (Object.keys(DEFAULT_BINDS) as Array<keyof KeyBinds>).forEach((action) => {
        const savedBind = parsed.binds?.[action];
        if (savedBind) {
          mergedBinds[action] = {
            ...mergedBinds[action],
            key: savedBind.key ?? mergedBinds[action].key,
            gp: savedBind.gp ?? mergedBinds[action].gp,
          };
        }
      });
    }
    return {
      ...base,
      ...parsed,
      unlockedCarColors: parsed.unlockedCarColors ?? {},
      unlockedBoostColors: parsed.unlockedBoostColors ?? {},
      equippedCarColors: parsed.equippedCarColors ?? {},
      equippedBoostColors: parsed.equippedBoostColors ?? {},
      drops: Array.isArray(parsed.drops) ? parsed.drops : [],
      camera: { ...DEFAULT_CAMERA, ...(parsed.camera ?? {}) },
      binds: mergedBinds,
    };
  } catch {
    return base;
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage errors
  }
}

export function prettyKey(code: string): string {
  return code
    .replace('Key', '')
    .replace('Digit', '')
    .replace('ShiftLeft', 'L-Shift')
    .replace('ShiftRight', 'R-Shift')
    .replace('ControlLeft', 'L-Ctrl')
    .replace('ControlRight', 'R-Ctrl')
    .replace('Arrow', '');
}

export function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}
