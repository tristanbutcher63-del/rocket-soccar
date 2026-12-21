import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Camera,
  Car,
  CircleDot,
  Coins,
  Flame,
  Gamepad2,
  Gift,
  Package,
  Play,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CarShowroom } from './components/CarShowroom';
import { CrateArtwork } from './components/CrateArtwork';
import { CrateModal } from './components/CrateModal';
import { HudOverlay } from './components/HudOverlay';
import { PostMatchModal } from './components/PostMatchModal';
import { UpgraderTab } from './components/UpgraderTab';
import {
  BOOSTS_CATALOG,
  CAMERA_PRESETS,
  CARS_CATALOG,
  CRATE_TIERS,
  DEFAULT_BINDS,
  DEFAULT_MUTATORS,
  DUPLICATE_REFUND,
  FREE_PAINTS,
  MAPS,
  PAINT_FINISHES,
  RACE_TRACKS,
  RARITY_COLORS,
  VARIANT_COLORS,
  WHEELS_CATALOG,
  findVariantColor,
  getAllNonStarterItems,
  hexToCss,
  loadSaveData,
  persistSaveData,
  prettyKey,
} from './game/catalogs';
import { RocketArenaEngine } from './game/engine';
import {
  AnyCatalogItem,
  BindAction,
  CameraSettings,
  CrateRollResult,
  CrateTierId,
  Difficulty,
  DropItem,
  GameHudSnapshot,
  GameMode,
  InventoryCategory,
  MapId,
  MenuTab,
  Mutators,
  RaceTrackId,
  Rarity,
  RebindTarget,
  SaveData,
} from './game/types';

const INITIAL_HUD: GameHudSnapshot = {
  active: false,
  paused: false,
  phase: 'idle',
  blueScore: 0,
  orangeScore: 0,
  timeLeft: 180,
  overtime: false,
  boost: 45,
  speedKmh: 0,
  supersonic: false,
  grounded: true,
  flipReady: true,
  flipTimeLeft: 1.8,
  flipMaxTime: 1.8,
  ballCam: true,
  mode: '1v1',
  diff: 'rookie',
  mapId: 'dfh',
  raceTrackId: 'skyline',
  racePlace: 1,
  raceLap: 1,
  raceTotalLaps: 3,
  raceRingIndex: 1,
  raceRingsPerLap: 16,
  raceRingsHit: 0,
  raceInFlightZone: false,
  trainingObstaclesHit: 0,
  padConnected: false,
  padName: '',
  padFullName: '',
  replayBallSpeedKmh: 0,
  replayGoalSpeedKmh: 0,
  replayTimeLeft: 0,
  replayScorer: null,
  banner: { visible: false, big: '', sub: '', color: '#ffffff' },
  postMatch: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RocketArenaEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [activeTab, setActiveTab] = useState<MenuTab>('play');
  const [invCategory, setInvCategory] = useState<InventoryCategory>('cars');

  const [mode, setMode] = useState<GameMode>('1v1');
  const [diff, setDiff] = useState<Difficulty>('rookie');
  const [mapId, setMapId] = useState<MapId>('dfh');
  const [raceTrackId, setRaceTrackId] = useState<RaceTrackId>('skyline');
  const [mutators, setMutators] = useState<Mutators>({ ...DEFAULT_MUTATORS });

  const [rebindTarget, setRebindTarget] = useState<RebindTarget | null>(null);
  const [crateRoll, setCrateRoll] = useState<CrateRollResult | null>(null);
  const [crateNotice, setCrateNotice] = useState<string>('');

  // Garage showroom preview state (lets players inspect locked items & colors without equipping)
  const [previewCarId, setPreviewCarId] = useState<string | null>(null);
  const [previewWheelId, setPreviewWheelId] = useState<string | null>(null);
  const [previewBoostId, setPreviewBoostId] = useState<string | null>(null);
  const [previewCarColorId, setPreviewCarColorId] = useState<string | null | undefined>(undefined);
  const [previewBoostColorId, setPreviewBoostColorId] = useState<string | null | undefined>(undefined);
  const [autoBoostKey, setAutoBoostKey] = useState<string>('');

  const clearPreviews = () => {
    setPreviewCarId(null);
    setPreviewWheelId(null);
    setPreviewBoostId(null);
    setPreviewCarColorId(undefined);
    setPreviewBoostColorId(undefined);
  };

  const commitSave = (updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSaveData(next);
      engineRef.current?.updateSave(next);
      return next;
    });
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new RocketArenaEngine(container, saveRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onCoinsEarned: (amount) => {
        commitSave((prev) => ({ ...prev, coins: prev.coins + amount }));
      },
      onDropEarned: (drop) => {
        commitSave((prev) => ({ ...prev, drops: [drop, ...(prev.drops ?? [])] }));
      },
      onRebindCaptured: (target, value) => {
        setRebindTarget(null);
        commitSave((prev) => ({
          ...prev,
          binds: {
            ...prev.binds,
            [target.action]: {
              ...prev.binds[target.action],
              [target.type]: value,
            },
          },
        }));
      },
      onPadStatusChange: (connected, shortName, fullName) => {
        setHud((prev) =>
          prev.padConnected === connected && prev.padFullName === fullName
            ? prev
            : { ...prev, padConnected: connected, padName: shortName, padFullName: fullName },
        );
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMatchConfig({ mode, diff, mapId, raceTrackId, mutators });
  }, [mode, diff, mapId, raceTrackId, mutators]);

  useEffect(() => {
    engineRef.current?.setRebindTarget(rebindTarget);
  }, [rebindTarget]);

  const showMenu = !hud.active || hud.paused;

  const handleStartMatch = () => {
    setRebindTarget(null);
    setCrateNotice('');
    engineRef.current?.startMatch({ mode, diff, mapId, raceTrackId, mutators });
  };

  const handleResume = () => {
    setRebindTarget(null);
    engineRef.current?.setPaused(false);
  };

  const handleReturnMenu = () => {
    setRebindTarget(null);
    engineRef.current?.returnToMenu();
  };

  const updateCameraField = <K extends keyof CameraSettings>(key: K, value: CameraSettings[K]) => {
    commitSave((prev) => ({
      ...prev,
      camera: { ...prev.camera, [key]: value },
    }));
  };

  const applyCameraPreset = (preset: keyof typeof CAMERA_PRESETS) => {
    commitSave((prev) => ({
      ...prev,
      camera: { ...prev.camera, ...CAMERA_PRESETS[preset] },
    }));
  };

  const rollCrateOrDrop = (tierId: CrateTierId, cost: number, title: string, consumeDropId?: string) => {
    setCrateNotice('');
    const tier = CRATE_TIERS.find((t) => t.id === tierId) ?? CRATE_TIERS[0];
    if (cost > 0 && save.coins < cost) {
      setCrateNotice(
        `Need ${cost} Coins to open ${tier.name}. Score goals, win matches/races, or use the Upgrader.`,
      );
      return;
    }

    const pool = getAllNonStarterItems();

    // Roll rarity by exact percentage odds (including 0.01% Alpha Gold items)
    const r = Math.random() * 100;
    let chosenRarity: Exclude<Rarity, 'Starter'> = tier.odds[0].rarity;
    let acc = 0;
    let matched = false;
    for (const entry of tier.odds) {
      acc += entry.pct;
      if (r <= acc) {
        chosenRarity = entry.rarity;
        matched = true;
        break;
      }
    }
    if (!matched) {
      chosenRarity = tier.odds[tier.odds.length - 1].rarity;
    }

    const candidates = pool.filter((i) => i.rarity === chosenRarity);
    const winner = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];

    const unlockKey =
      winner.category === 'cars'
        ? 'unlockedCars'
        : winner.category === 'boosts'
          ? 'unlockedBoosts'
          : 'unlockedWheels';

    // 50% chance for cars and boosts to drop as a painted color variant!
    const canBeColored = winner.category === 'cars' || winner.category === 'boosts';
    const rolledVariant =
      canBeColored && Math.random() < 0.5
        ? VARIANT_COLORS[Math.floor(Math.random() * VARIANT_COLORS.length)]
        : null;

    const colorMapKey = winner.category === 'cars' ? 'unlockedCarColors' : 'unlockedBoostColors';
    const baseOwned = save[unlockKey].includes(winner.id);
    const variantOwned = rolledVariant
      ? (save[colorMapKey][winner.id] ?? []).includes(rolledVariant.id)
      : false;
    const isDuplicate = rolledVariant ? baseOwned && variantOwned : baseOwned;
    const refundCoins = isDuplicate ? DUPLICATE_REFUND[winner.rarity] : 0;

    commitSave((prev) => {
      const unlockedList = prev[unlockKey];
      const nextBaseList = unlockedList.includes(winner.id) ? unlockedList : [...unlockedList, winner.id];
      const nextDrops = consumeDropId
        ? (prev.drops ?? []).filter((d) => d.id !== consumeDropId)
        : prev.drops;
      if (rolledVariant) {
        const existingColors = prev[colorMapKey][winner.id] ?? [];
        const nextColors = existingColors.includes(rolledVariant.id)
          ? existingColors
          : [...existingColors, rolledVariant.id];
        return {
          ...prev,
          coins: prev.coins - cost + refundCoins,
          drops: nextDrops,
          [unlockKey]: nextBaseList,
          [colorMapKey]: {
            ...prev[colorMapKey],
            [winner.id]: nextColors,
          },
        };
      }
      return {
        ...prev,
        coins: prev.coins - cost + refundCoins,
        drops: nextDrops,
        [unlockKey]: nextBaseList,
      };
    });

    const allowedRarities = new Set(tier.odds.map((o) => o.rarity));
    const decoyPool = pool.filter((i) => allowedRarities.has(i.rarity as Exclude<Rarity, 'Starter'>));
    const nonAlphaDecoys = decoyPool.filter((i) => i.rarity !== 'Alpha');
    const alphaDecoys = pool.filter((i) => i.rarity === 'Alpha');

    const WIN_INDEX = 26;
    const tiles = Array.from({ length: 34 }, (_, idx) => {
      let pick: AnyCatalogItem;
      let tileVariant: (typeof VARIANT_COLORS)[number] | null = null;
      if (idx === WIN_INDEX) {
        pick = winner;
        tileVariant = rolledVariant;
      } else {
        if (alphaDecoys.length > 0 && Math.random() < 0.06) {
          pick = alphaDecoys[Math.floor(Math.random() * alphaDecoys.length)];
        } else {
          const src = nonAlphaDecoys.length > 0 ? nonAlphaDecoys : pool;
          pick = src[Math.floor(Math.random() * src.length)];
        }
        if ((pick.category === 'cars' || pick.category === 'boosts') && Math.random() < 0.5) {
          tileVariant = VARIANT_COLORS[Math.floor(Math.random() * VARIANT_COLORS.length)];
        }
      }
      return {
        id: pick.id,
        category: pick.category,
        name: tileVariant ? `${tileVariant.name} ${pick.name}` : pick.name,
        rarity: pick.rarity,
        color: RARITY_COLORS[pick.rarity],
        variantName: tileVariant?.name ?? null,
        variantHex: tileVariant ? hexToCss(tileVariant.hex) : null,
      };
    });

    setCrateRoll({
      crateId: tier.id,
      crateName: title,
      winnerCategory: winner.category,
      winnerId: winner.id,
      winnerName: rolledVariant ? `${rolledVariant.name} ${winner.name}` : winner.name,
      winnerRarity: winner.rarity,
      winnerColorId: rolledVariant?.id ?? null,
      winnerColorName: rolledVariant?.name ?? null,
      winnerColorHex: rolledVariant ? hexToCss(rolledVariant.hex) : null,
      isDuplicate,
      refundCoins,
      tiles,
      winIndex: WIN_INDEX,
    });
  };

  const openCrate = (tierId: CrateTierId) => {
    const tier = CRATE_TIERS.find((t) => t.id === tierId) ?? CRATE_TIERS[0];
    rollCrateOrDrop(tier.id, tier.cost, tier.name);
  };

  const openDrop = (drop: DropItem) => {
    rollCrateOrDrop(drop.tier, 0, drop.name, drop.id);
  };

  const handleEquipCrateReward = (roll: CrateRollResult) => {
    commitSave((prev) => {
      if (roll.winnerCategory === 'cars') {
        return {
          ...prev,
          equippedCar: roll.winnerId,
          equippedCarColors: {
            ...prev.equippedCarColors,
            [roll.winnerId]: roll.winnerColorId ?? null,
          },
        };
      }
      if (roll.winnerCategory === 'boosts') {
        return {
          ...prev,
          equippedBoost: roll.winnerId,
          equippedBoostColors: {
            ...prev.equippedBoostColors,
            [roll.winnerId]: roll.winnerColorId ?? null,
          },
        };
      }
      return {
        ...prev,
        equippedWheel: roll.winnerId,
      };
    });
    clearPreviews();
    setCrateRoll(null);
  };

  const handleResolveUpgrade = (outcome: {
    won: boolean;
    stakeType: 'coins' | 'item';
    stakeCoins: number;
    stakeItem?: AnyCatalogItem;
    targetType: 'coins' | 'item';
    targetCoins: number;
    targetItem?: AnyCatalogItem;
  }) => {
    commitSave((prev) => {
      let coins = prev.coins;
      let unlockedCars = [...prev.unlockedCars];
      let unlockedBoosts = [...prev.unlockedBoosts];
      let unlockedWheels = [...prev.unlockedWheels];
      let equippedCar = prev.equippedCar;
      let equippedBoost = prev.equippedBoost;
      let equippedWheel = prev.equippedWheel;

      // Deduct stake
      if (outcome.stakeType === 'coins') {
        coins = Math.max(0, coins - outcome.stakeCoins);
      } else if (outcome.stakeItem) {
        const staked = outcome.stakeItem;
        if (staked.category === 'cars') {
          unlockedCars = unlockedCars.filter((id) => id !== staked.id);
          if (equippedCar === staked.id) equippedCar = 'octane';
        } else if (staked.category === 'boosts') {
          unlockedBoosts = unlockedBoosts.filter((id) => id !== staked.id);
          if (equippedBoost === staked.id) equippedBoost = 'flame';
        } else {
          unlockedWheels = unlockedWheels.filter((id) => id !== staked.id);
          if (equippedWheel === staked.id) equippedWheel = 'stock';
        }
      }

      // Grant reward on win
      if (outcome.won) {
        if (outcome.targetType === 'coins') {
          coins += outcome.targetCoins;
        } else if (outcome.targetItem) {
          const target = outcome.targetItem;
          if (target.category === 'cars') {
            if (unlockedCars.includes(target.id)) {
              coins += DUPLICATE_REFUND[target.rarity];
            } else {
              unlockedCars.push(target.id);
            }
          } else if (target.category === 'boosts') {
            if (unlockedBoosts.includes(target.id)) {
              coins += DUPLICATE_REFUND[target.rarity];
            } else {
              unlockedBoosts.push(target.id);
            }
          } else {
            if (unlockedWheels.includes(target.id)) {
              coins += DUPLICATE_REFUND[target.rarity];
            } else {
              unlockedWheels.push(target.id);
            }
          }
        }
      }

      return {
        ...prev,
        coins,
        unlockedCars,
        unlockedBoosts,
        unlockedWheels,
        equippedCar,
        equippedBoost,
        equippedWheel,
      };
    });
  };

  const dropCount = (save.drops ?? []).length;
  const tabs: Array<{ id: MenuTab; label: string }> = [
    { id: 'play', label: 'Play Match' },
    { id: 'inventory', label: dropCount > 0 ? `Inventory & Garage (${dropCount})` : 'Inventory & Garage' },
    { id: 'crates', label: 'Crates' },
    { id: 'upgrader', label: 'Upgrader' },
    { id: 'camera', label: 'Camera' },
    { id: 'controls', label: 'Controls' },
  ];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070c17]">
      {/* Isolated Full-Viewport 3D Arena Canvas */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* In-Game HUD (visible during active match, behind pause overlay) */}
      {hud.active && !hud.paused && (
        <HudOverlay
          hud={hud}
          coins={save.coins}
          binds={save.binds}
          muted={save.muted}
          onPause={() => engineRef.current?.setPaused(true)}
          onToggleMute={() => commitSave((prev) => ({ ...prev, muted: !prev.muted }))}
          onToggleBallCam={() => engineRef.current?.toggleBallCam()}
          onResetBall={() => engineRef.current?.resetFreeplayBall()}
          onSkipReplay={() => engineRef.current?.skipReplay()}
        />
      )}

      {/* Main / Pause Menu Overlay (No backdrop-blur over WebGL canvas) */}
      {showMenu && !hud.postMatch && (
        <div className="fixed inset-0 z-20 flex items-center justify-center p-3 sm:p-5 bg-[#060b16]/72">
          <div className="w-full max-w-[1060px] max-h-[92vh] flex flex-col rounded-2xl bg-[#0c1428]/96 border border-slate-700/80 shadow-2xl overflow-hidden">
            {/* Clean 3-Zone Top Bar */}
            <header className="flex items-center justify-between gap-6 px-5 sm:px-6 py-3.5 border-b border-slate-800 bg-[#0f1932]">
              <div className="font-display text-xl font-extrabold tracking-wide text-white whitespace-nowrap shrink-0">
                Rocket Arena 3D
              </div>

              <nav className="flex items-center gap-1 sm:gap-5 overflow-x-auto no-scrollbar">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setRebindTarget(null);
                      setCrateNotice('');
                    }}
                    className={`relative py-2 px-2 sm:px-0 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === tab.id ? 'text-sky-400' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <span className="absolute left-0 right-0 -bottom-[15px] h-[2px] bg-sky-400 hidden sm:block" />
                    )}
                  </button>
                ))}
              </nav>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="inline-flex items-center gap-1.5 text-amber-300 font-display font-bold text-sm tabular-nums whitespace-nowrap shrink-0">
                  <Coins className="w-4 h-4" />
                  <span>{save.coins}</span>
                </div>
                <button
                  type="button"
                  onClick={() => commitSave((prev) => ({ ...prev, muted: !prev.muted }))}
                  aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
                >
                  {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                {hud.active && hud.paused && (
                  <button
                    type="button"
                    onClick={handleResume}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Resume
                  </button>
                )}
              </div>
            </header>

            {/* Menu Body */}
            <div className="flex-1 overflow-y-auto arena-scroll p-5 sm:p-6">
              {/* PLAY MATCH TAB */}
              {activeTab === 'play' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4">
                    <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4">
                      <h3 className="text-sm font-semibold text-slate-200 mb-3">
                        Game Mode
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                        {(
                          [
                            { id: '1v1', title: '1v1 Duel', sub: '3:00 vs 1 bot' },
                            { id: '2v2', title: '2v2 Doubles', sub: '3:00 + teammate' },
                            { id: 'race', title: 'Ring Race', sub: '~2:00 aerial race' },
                            { id: 'training', title: 'Obstacle Race', sub: '1:30 · 10 bots · no fly' },
                            { id: 'freeplay', title: 'Freeplay', sub: '∞ boost · +1 / goal' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setMode(opt.id)}
                            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                              mode === opt.id
                                ? 'bg-sky-500/15 border-sky-400 text-white'
                                : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="font-display font-bold text-sm sm:text-base">{opt.title}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{opt.sub}</div>
                          </button>
                        ))}
                      </div>
                    </section>

                    {mode === 'freeplay' ? (
                      <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4 flex flex-col justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-200 mb-2">
                            Freeplay Practice
                          </h3>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            Solo stadium arena with no bots and no timer. You have infinite boost and earn{' '}
                            <span className="text-amber-300 font-semibold">+1 Coin</span> every time you score in either goal.
                          </p>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-3">
                          <div className="p-2.5 rounded-lg bg-[#0b1224] border border-slate-800">
                            <div className="font-display font-bold text-sm text-sky-300">∞ Boost</div>
                            <div className="text-[11px] text-slate-400">Always full</div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#0b1224] border border-slate-800">
                            <div className="font-display font-bold text-sm text-amber-300">+1 Coin</div>
                            <div className="text-[11px] text-slate-400">Either net</div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#0b1224] border border-slate-800">
                            <div className="font-display font-bold text-sm text-emerald-300">No Limit</div>
                            <div className="text-[11px] text-slate-400">Esc to exit</div>
                          </div>
                        </div>
                      </section>
                    ) : (
                      <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4">
                        <h3 className="text-sm font-semibold text-slate-200 mb-3">
                          {mode === 'training'
                            ? 'Bot Difficulty · 1st Place Win Reward'
                            : mode === 'race'
                              ? `Bot Difficulty & Place Rewards${
                                  diff === 'allstar'
                                    ? ' (All-Star Bonus!)'
                                    : diff === 'pro'
                                      ? ' (Pro Bonus!)'
                                      : ''
                                }`
                              : 'Bot Difficulty & Goal Rewards'}
                        </h3>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              {
                                id: 'rookie',
                                title: 'Rookie',
                                reward:
                                  mode === 'training'
                                    ? '1st: +3 Coins'
                                    : mode === 'race'
                                      ? '4/3/2/1 Coins'
                                      : '+2 / Goal',
                              },
                              {
                                id: 'pro',
                                title: 'Pro',
                                reward:
                                  mode === 'training'
                                    ? '1st: +4 Coins'
                                    : mode === 'race'
                                      ? '5/4/3/2 Coins'
                                      : '+3 / Goal',
                              },
                              {
                                id: 'allstar',
                                title: 'All-Star',
                                reward:
                                  mode === 'training'
                                    ? '1st: +5 Coins'
                                    : mode === 'race'
                                      ? '6/4/3/2 Coins'
                                      : '+4 / Goal',
                              },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setDiff(opt.id)}
                              className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                                diff === opt.id
                                  ? 'bg-sky-500/15 border-sky-400 text-white'
                                  : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              <div className="font-display font-bold text-sm">{opt.title}</div>
                              <div
                                className={`text-xs font-semibold mt-0.5 tabular-nums ${
                                  mode === 'race' && opt.id === 'rookie'
                                    ? 'text-sky-300'
                                    : 'text-amber-300'
                                }`}
                              >
                                {opt.reward}
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>

                  {/* Stadium Arena OR Ring Race / Obstacle Race Track Selector */}
                  {mode === 'race' || mode === 'training' ? (
                    <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                        <h3 className="text-sm font-semibold text-slate-200">
                          {mode === 'training'
                            ? 'Obstacle Race Tracks (6 Tracks · No Flying · 1:30 · 10 Bots)'
                            : 'Ring Race Tracks (6 Tracks · 3 Laps · ~2 Min)'}
                        </h3>
                        <span className="text-xs font-semibold text-amber-300 tabular-nums">
                          {mode === 'training'
                            ? diff === 'allstar'
                              ? '1st Place +5 Coins · 2nd–11th +0'
                              : diff === 'pro'
                                ? '1st Place +4 Coins · 2nd–11th +0'
                                : '1st Place +3 Coins · 2nd–11th +0'
                            : diff === 'allstar'
                              ? '1st +6 · 2nd +4 · 3rd +3 · 4th +2 Coins'
                              : diff === 'pro'
                                ? '1st +5 · 2nd +4 · 3rd +3 · 4th +2 Coins'
                                : '1st +4 · 2nd +3 · 3rd +2 · 4th +1 Coins'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {RACE_TRACKS.map((tr) => (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() => setRaceTrackId(tr.id)}
                            className={`rounded-lg p-3 border text-left transition-colors cursor-pointer ${
                              raceTrackId === tr.id
                                ? 'bg-sky-500/12 border-sky-400 text-white'
                                : 'bg-[#0b1224] border-slate-800 text-slate-200 hover:border-slate-600'
                            }`}
                          >
                            <div
                              className="w-full h-14 rounded-md mb-2.5"
                              style={{ background: tr.swatch }}
                            />
                            <div className="flex items-baseline justify-between gap-2">
                              <div className="font-display font-bold text-sm">{tr.name}</div>
                              <div className="text-[11px] font-semibold text-sky-300 tabular-nums shrink-0">
                                {mode === 'training' ? '1:30' : tr.estDuration}
                              </div>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {mode === 'training'
                                ? 'Speed boost pads, jump ramps, barriers, sweepers & pylons'
                                : tr.desc}
                            </div>
                            <div
                              className={`text-[11px] font-semibold mt-1.5 ${
                                mode === 'training' ? 'text-amber-300' : 'text-emerald-300'
                              }`}
                            >
                              {mode === 'training'
                                ? 'No Flying · 10 Bots · Dodge Obstacles'
                                : `${tr.laps} Laps · ${tr.flightZonesLabel}`}
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  ) : (
                    <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4">
                      <h3 className="text-sm font-semibold text-slate-200 mb-3">
                        Stadium Arena
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {MAPS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setMapId(m.id)}
                            className={`rounded-lg p-2.5 border text-left transition-colors cursor-pointer ${
                              mapId === m.id
                                ? 'bg-sky-500/12 border-sky-400 text-white'
                                : 'bg-[#0b1224] border-slate-800 text-slate-200 hover:border-slate-600'
                            }`}
                          >
                            <div
                              className="w-full h-11 rounded-md mb-2"
                              style={{ background: m.swatch }}
                            />
                            <div className="font-display font-bold text-sm">{m.name}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {m.desc}
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Match Mutators */}
                  <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-sm font-semibold text-slate-200 inline-flex items-center gap-2">
                        <Sliders className="w-4 h-4 text-sky-400" />
                        Match Mutators
                      </h3>
                      <button
                        type="button"
                        onClick={() => setMutators({ ...DEFAULT_MUTATORS })}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Defaults
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Ball Size
                        </label>
                        <select
                          value={mutators.ballSize}
                          onChange={(e) =>
                            setMutators((p) => ({
                              ...p,
                              ballSize: e.target.value as Mutators['ballSize'],
                            }))
                          }
                          className="w-full rounded-lg bg-[#0b1224] border border-slate-700 px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-sky-400 cursor-pointer"
                        >
                          <option value="normal">Default</option>
                          <option value="giant">Giant (1.6x)</option>
                          <option value="beach">Beach Ball</option>
                          <option value="mini">Mini (0.65x)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Gravity
                        </label>
                        <select
                          value={mutators.gravity}
                          onChange={(e) =>
                            setMutators((p) => ({
                              ...p,
                              gravity: e.target.value as Mutators['gravity'],
                            }))
                          }
                          className="w-full rounded-lg bg-[#0b1224] border border-slate-700 px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-sky-400 cursor-pointer"
                        >
                          <option value="normal">Default</option>
                          <option value="low">Low (Moon)</option>
                          <option value="high">Heavy</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Bounciness
                        </label>
                        <select
                          value={mutators.bounce}
                          onChange={(e) =>
                            setMutators((p) => ({
                              ...p,
                              bounce: e.target.value as Mutators['bounce'],
                            }))
                          }
                          className="w-full rounded-lg bg-[#0b1224] border border-slate-700 px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-sky-400 cursor-pointer"
                        >
                          <option value="normal">Default</option>
                          <option value="super">Super Bouncy</option>
                          <option value="low">Low Bounce</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Boost Rules
                        </label>
                        <select
                          value={mutators.boost}
                          onChange={(e) =>
                            setMutators((p) => ({
                              ...p,
                              boost: e.target.value as Mutators['boost'],
                            }))
                          }
                          className="w-full rounded-lg bg-[#0b1224] border border-slate-700 px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-sky-400 cursor-pointer"
                        >
                          <option value="normal">Standard</option>
                          <option value="unlimited">Unlimited</option>
                          <option value="regen">Fast Recharge</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Game Speed
                        </label>
                        <select
                          value={mutators.speed}
                          onChange={(e) =>
                            setMutators((p) => ({
                              ...p,
                              speed: e.target.value as Mutators['speed'],
                            }))
                          }
                          className="w-full rounded-lg bg-[#0b1224] border border-slate-700 px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-sky-400 cursor-pointer"
                        >
                          <option value="1.0">Normal (1.0x)</option>
                          <option value="1.3">Turbo (1.3x)</option>
                          <option value="0.75">Slow-Mo (0.75x)</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  {/* Footer Action Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                    <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={save.easyFly}
                        onChange={(e) =>
                          commitSave((prev) => ({ ...prev, easyFly: e.target.checked }))
                        }
                        className="w-4 h-4 accent-sky-400 cursor-pointer"
                      />
                      <span>Easy flight assist & smooth upright air-roll recovery</span>
                    </label>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {hud.active && hud.paused && (
                        <button
                          type="button"
                          onClick={handleReturnMenu}
                          className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold border border-slate-700 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {mode === 'freeplay' ? 'Exit Freeplay' : 'End Match'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleStartMatch}
                        className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-extrabold text-base tracking-wide shadow-lg shadow-sky-500/20 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        {hud.active && hud.paused
                          ? mode === 'freeplay'
                            ? 'Restart Freeplay'
                            : mode === 'race' || mode === 'training'
                              ? 'Restart Race'
                              : 'Restart Match'
                          : mode === 'freeplay'
                            ? 'Start Freeplay'
                            : mode === 'training'
                              ? 'Start Obstacle Race'
                              : mode === 'race'
                                ? 'Start Race'
                                : 'Kickoff Match'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* INVENTORY & GARAGE TAB */}
              {activeTab === 'inventory' && (() => {
                const displayCarId = previewCarId ?? save.equippedCar;
                const displayWheelId = previewWheelId ?? save.equippedWheel;
                const displayBoostId = previewBoostId ?? save.equippedBoost;

                const equippedCarColorId = save.equippedCarColors?.[displayCarId] ?? null;
                const activeCarColorId =
                  previewCarColorId !== undefined ? previewCarColorId : equippedCarColorId;
                const activeCarColor = findVariantColor(activeCarColorId);

                const equippedBoostColorId = save.equippedBoostColors?.[displayBoostId] ?? null;
                const activeBoostColorId =
                  previewBoostColorId !== undefined ? previewBoostColorId : equippedBoostColorId;
                const activeBoostColor = findVariantColor(activeBoostColorId);

                const carBaseOwned = save.unlockedCars.includes(displayCarId);
                const wheelBaseOwned = save.unlockedWheels.includes(displayWheelId);
                const boostBaseOwned = save.unlockedBoosts.includes(displayBoostId);
                const carColorLocked =
                  Boolean(activeCarColorId) &&
                  !(save.unlockedCarColors?.[displayCarId] ?? []).includes(activeCarColorId!);
                const boostColorLocked =
                  Boolean(activeBoostColorId) &&
                  !(save.unlockedBoostColors?.[displayBoostId] ?? []).includes(activeBoostColorId!);

                const lockedParts: string[] = [];
                if (!carBaseOwned) lockedParts.push('car');
                else if (carColorLocked) lockedParts.push('car color');
                if (!wheelBaseOwned) lockedParts.push('wheels');
                if (!boostBaseOwned) lockedParts.push('boost');
                else if (boostColorLocked) lockedParts.push('boost color');
                const isPreviewLocked = lockedParts.length > 0;

                const displayCarObj = CARS_CATALOG.find((c) => c.id === displayCarId) ?? CARS_CATALOG[0];
                const displayBoostObj = BOOSTS_CATALOG.find((b) => b.id === displayBoostId) ?? BOOSTS_CATALOG[0];
                const unlockedColorsForCar = save.unlockedCarColors?.[displayCarId] ?? [];
                const unlockedColorsForBoost = save.unlockedBoostColors?.[displayBoostId] ?? [];

                return (
                <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
                  <CarShowroom
                    carId={displayCarId}
                    wheelId={displayWheelId}
                    boostId={displayBoostId}
                    paintId={save.equippedPaint}
                    finishId={save.equippedFinish ?? 'glossy'}
                    carColorOverride={activeCarColor?.hex ?? null}
                    carColorName={activeCarColor?.name ?? null}
                    boostColorOverride={activeBoostColor?.hex ?? null}
                    boostCoreOverride={activeBoostColor?.core ?? null}
                    boostColorName={activeBoostColor?.name ?? null}
                    isPreviewLocked={isPreviewLocked}
                    lockedPartsLabel={lockedParts.join(' · ')}
                    autoBoostKey={autoBoostKey}
                    onResetPreview={clearPreviews}
                  />

                  <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4">
                    <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-800 mb-4">
                      {(
                        [
                          { id: 'cars', label: `Cars (${CARS_CATALOG.length})`, icon: Car },
                          { id: 'wheels', label: `Wheels (${WHEELS_CATALOG.length})`, icon: CircleDot },
                          { id: 'boosts', label: `Boosts (${BOOSTS_CATALOG.length})`, icon: Flame },
                          { id: 'paints', label: 'Paints & Finish', icon: Package },
                          { id: 'drops', label: `Drops (${dropCount})`, icon: Gift },
                        ] as const
                      ).map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setInvCategory(id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            invCategory === id
                              ? id === 'drops'
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-sky-500 text-slate-950'
                              : id === 'drops' && dropCount > 0
                                ? 'bg-amber-500/15 text-amber-200 border border-amber-400/50 hover:border-amber-300'
                                : 'bg-[#0b1224] text-slate-300 hover:text-white border border-slate-800'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      ))}
                    </div>

                    {invCategory === 'drops' && (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-white">Earned Drops</h4>
                            <p className="text-xs text-slate-400 mt-0.5">
                              Win any 1v1, 2v2, Ring Race, or Obstacle Race to earn 1 free Drop (50% colored car & boost chance!).
                            </p>
                          </div>
                        </div>

                        {dropCount === 0 ? (
                          <div className="rounded-xl bg-[#0b1224] border border-slate-800 p-8 text-center">
                            <Gift className="w-8 h-8 text-slate-500 mx-auto mb-2.5" />
                            <div className="font-display font-bold text-base text-slate-200">
                              No Unopened Drops Yet
                            </div>
                            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                              Win a 1v1 Duel, 2v2 Doubles, Ring Race, or Obstacle Race to earn a free Drop and open it right here.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {(save.drops ?? []).map((drop) => {
                              const tierCfg = CRATE_TIERS.find((t) => t.id === drop.tier) ?? CRATE_TIERS[0];
                              return (
                                <div
                                  key={drop.id}
                                  className="rounded-xl bg-[#0b1224] border p-4 flex flex-col justify-between gap-3"
                                  style={{
                                    borderColor: `${tierCfg.accentHex}66`,
                                    backgroundImage: `radial-gradient(ellipse at top, ${tierCfg.accentHex}20 0%, rgba(11,18,36,0) 68%)`,
                                  }}
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span
                                        className="text-[11px] font-bold uppercase tracking-wider"
                                        style={{ color: tierCfg.accentHex }}
                                      >
                                        {tierCfg.id === 'black_market'
                                          ? 'All-Star Tier'
                                          : tierCfg.id === 'velocity'
                                            ? 'Pro Tier'
                                            : 'Rookie Tier'}
                                      </span>
                                      <span className="text-[11px] font-semibold text-emerald-300">
                                        Free
                                      </span>
                                    </div>
                                    <div className="font-display font-extrabold text-lg text-white mt-1">
                                      {drop.name}
                                    </div>
                                    <div className="text-xs text-slate-400 mt-0.5">
                                      Earned from {drop.source}
                                    </div>
                                    <div className="mt-3 my-1 max-w-[140px] mx-auto">
                                      <CrateArtwork tier={drop.tier} />
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => openDrop(drop)}
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs text-slate-950 transition-all hover:brightness-110 cursor-pointer"
                                    style={{ backgroundColor: tierCfg.accentHex }}
                                  >
                                    <Gift className="w-3.5 h-3.5" />
                                    Open Drop
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {invCategory === 'paints' && (() => {
                      const activeHex = hexToCss(
                        FREE_PAINTS.find((fp) => fp.id === save.equippedPaint)?.hex ?? 0x2277ff,
                      );
                      const getFinishPreviewStyle = (id: string): CSSProperties => {
                        switch (id) {
                          case 'matte':
                            return {
                              backgroundColor: activeHex,
                              filter: 'saturate(0.88) brightness(0.92)',
                            };
                          case 'anodized':
                            return {
                              background: `linear-gradient(135deg, ${activeHex} 0%, rgba(255,255,255,0.45) 42%, ${activeHex} 66%, rgba(15,23,42,0.55) 100%)`,
                            };
                          case 'metallic':
                            return {
                              background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.75) 0%, ${activeHex} 45%, rgba(0,0,0,0.45) 100%)`,
                            };
                          case 'brushed':
                            return {
                              background: `repeating-linear-gradient(0deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 1px, transparent 1px, transparent 3px), linear-gradient(135deg, rgba(255,255,255,0.28), ${activeHex} 55%, rgba(15,23,42,0.4))`,
                            };
                          case 'carbon':
                            return {
                              background: `repeating-conic-gradient(#1f2937 0% 25%, #374151 0% 50%) 0 0 / 8px 8px`,
                              boxShadow: `inset 0 0 0 2px ${activeHex}`,
                            };
                          case 'chrome':
                            return {
                              background: `linear-gradient(135deg, #f8fafc 0%, #64748b 30%, #f1f5f9 52%, ${activeHex} 78%, #1e293b 100%)`,
                            };
                          case 'glossy':
                          default:
                            return {
                              background: `radial-gradient(circle at 32% 24%, rgba(255,255,255,0.8) 0%, ${activeHex} 38%, ${activeHex} 100%)`,
                            };
                        }
                      };

                      return (
                        <div className="space-y-5">
                          <div>
                            <div className="flex items-center justify-between mb-2.5">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                                Paint Finish (Free)
                              </h4>
                              <span className="text-[11px] text-slate-400">
                                Works on every car & color
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                              {PAINT_FINISHES.map((fin) => {
                                const equipped = (save.equippedFinish ?? 'glossy') === fin.id;
                                return (
                                  <button
                                    key={fin.id}
                                    type="button"
                                    onClick={() =>
                                      commitSave((prev) => ({ ...prev, equippedFinish: fin.id }))
                                    }
                                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                                      equipped
                                        ? 'bg-sky-500/15 border-sky-400'
                                        : 'bg-[#0b1224] border-slate-800 hover:border-slate-600'
                                    }`}
                                  >
                                    <div
                                      className="w-8 h-8 rounded-full shrink-0 border border-white/70"
                                      style={getFinishPreviewStyle(fin.id)}
                                    />
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-white truncate">
                                        {fin.name}
                                      </div>
                                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                        {equipped ? 'Equipped' : fin.desc}
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                              Paint Color (Free)
                            </h4>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                              {FREE_PAINTS.map((p) => {
                                const equipped = save.equippedPaint === p.id;
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() =>
                                      commitSave((prev) => ({
                                        ...prev,
                                        equippedPaint: p.id,
                                        equippedCarColors: {
                                          ...prev.equippedCarColors,
                                          [prev.equippedCar]: null,
                                        },
                                      }))
                                    }
                                    className={`p-3 rounded-lg border text-center transition-colors cursor-pointer ${
                                      equipped
                                        ? 'bg-sky-500/15 border-sky-400'
                                        : 'bg-[#0b1224] border-slate-800 hover:border-slate-600'
                                    }`}
                                  >
                                    <div
                                      className="w-8 h-8 rounded-full mx-auto mb-2 border-2 border-white/85"
                                      style={{ backgroundColor: hexToCss(p.hex) }}
                                    />
                                    <div className="text-xs font-semibold text-white truncate">
                                      {p.name}
                                    </div>
                                    <div className="text-[11px] text-slate-400 mt-0.5">
                                      {equipped ? 'Equipped' : 'Free'}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {invCategory === 'cars' && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {CARS_CATALOG.map((item) => {
                            const owned = save.unlockedCars.includes(item.id);
                            const equipped = save.equippedCar === item.id;
                            const isPreviewed = displayCarId === item.id && !equipped;
                            const isAlpha = item.rarity === 'Alpha';
                            const itemColors = save.unlockedCarColors?.[item.id] ?? [];
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  if (owned) {
                                    commitSave((prev) => ({ ...prev, equippedCar: item.id }));
                                    setPreviewCarId(null);
                                    setPreviewCarColorId(undefined);
                                  } else {
                                    setPreviewCarId(item.id);
                                    setPreviewCarColorId(undefined);
                                  }
                                }}
                                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                  isPreviewed
                                    ? 'bg-amber-500/12 border-amber-400/80 border-dashed'
                                    : equipped
                                      ? 'bg-sky-500/15 border-sky-400'
                                      : owned
                                        ? isAlpha
                                          ? 'bg-amber-500/10 border-amber-400/70 hover:border-amber-300'
                                          : 'bg-[#0b1224] border-slate-800 hover:border-slate-600'
                                        : isAlpha
                                          ? 'bg-[#120f06] border-amber-500/35 hover:border-amber-400/70 opacity-85'
                                          : 'bg-[#0a1020] border-slate-800/70 hover:border-slate-500 opacity-80'
                                }`}
                              >
                                <div
                                  className="text-[11px] font-bold tracking-wide"
                                  style={{ color: RARITY_COLORS[item.rarity] }}
                                >
                                  {item.rarity}
                                  <span className="text-slate-500 mx-1">·</span>
                                  <span className="text-slate-400 font-medium">{item.type}</span>
                                </div>
                                <div className="font-display font-bold text-sm text-white mt-1 flex items-center justify-between gap-2">
                                  <span className="truncate">{item.name}</span>
                                  {itemColors.length > 0 && (
                                    <span className="flex items-center gap-0.5 shrink-0">
                                      {itemColors.slice(0, 4).map((cid) => {
                                        const c = findVariantColor(cid);
                                        if (!c) return null;
                                        return (
                                          <span
                                            key={cid}
                                            className="w-2.5 h-2.5 rounded-full border border-white/75"
                                            style={{ backgroundColor: hexToCss(c.hex) }}
                                          />
                                        );
                                      })}
                                      {itemColors.length > 4 && (
                                        <span className="text-[9px] text-slate-400 ml-0.5">
                                          +{itemColors.length - 4}
                                        </span>
                                      )}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                                  {isPreviewed
                                    ? 'Previewing (Locked)'
                                    : equipped
                                      ? 'Equipped'
                                      : owned
                                        ? item.summary
                                        : isAlpha
                                          ? 'Locked · Click to Preview'
                                          : 'Locked · Click to Preview'}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Painted Color Variants Strip for Selected/Previewed Car */}
                        <div className="pt-3 border-t border-slate-800">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                              {displayCarObj.name} — Color Variants
                            </div>
                            <span className="text-[11px] text-slate-400">
                              50% chance in Crates · Click locked colors to preview
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (carBaseOwned) {
                                  commitSave((prev) => ({
                                    ...prev,
                                    equippedCarColors: {
                                      ...prev.equippedCarColors,
                                      [displayCarId]: null,
                                    },
                                  }));
                                  setPreviewCarColorId(undefined);
                                } else {
                                  setPreviewCarColorId(null);
                                }
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                !activeCarColorId
                                  ? 'bg-sky-500/15 border-sky-400 text-white'
                                  : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              Standard
                            </button>
                            {VARIANT_COLORS.map((vc) => {
                              const ownsColor = unlockedColorsForCar.includes(vc.id);
                              const canEquipColor = carBaseOwned && ownsColor;
                              const isSelected = activeCarColorId === vc.id;
                              return (
                                <button
                                  key={vc.id}
                                  type="button"
                                  onClick={() => {
                                    if (canEquipColor) {
                                      commitSave((prev) => ({
                                        ...prev,
                                        equippedCar: displayCarId,
                                        equippedCarColors: {
                                          ...prev.equippedCarColors,
                                          [displayCarId]: vc.id,
                                        },
                                      }));
                                      setPreviewCarId(null);
                                      setPreviewCarColorId(undefined);
                                    } else {
                                      setPreviewCarColorId(vc.id);
                                    }
                                  }}
                                  title={
                                    canEquipColor
                                      ? `Equip ${vc.name}`
                                      : `Preview ${vc.name} (Locked — unlock in Crates)`
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                    isSelected
                                      ? canEquipColor
                                        ? 'bg-sky-500/15 border-sky-400 text-white'
                                        : 'bg-amber-500/12 border-amber-400 border-dashed text-amber-200'
                                      : ownsColor
                                        ? 'bg-[#0b1224] border-slate-700 text-slate-200 hover:border-slate-500'
                                        : 'bg-[#090f1d] border-slate-800/70 border-dashed text-slate-400 hover:border-slate-600 opacity-75'
                                  }`}
                                >
                                  <span
                                    className="w-3 h-3 rounded-full border border-white/75 shrink-0"
                                    style={{ backgroundColor: hexToCss(vc.hex) }}
                                  />
                                  <span>{vc.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {invCategory === 'wheels' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {WHEELS_CATALOG.map((item) => {
                          const owned = save.unlockedWheels.includes(item.id);
                          const equipped = save.equippedWheel === item.id;
                          const isPreviewed = displayWheelId === item.id && !equipped;
                          const isAlpha = item.rarity === 'Alpha';
                          const swatchHex = item.glow ?? item.rim;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                if (owned) {
                                  commitSave((prev) => ({ ...prev, equippedWheel: item.id }));
                                  setPreviewWheelId(null);
                                } else {
                                  setPreviewWheelId(item.id);
                                }
                              }}
                              className={`p-3.5 rounded-lg border text-left transition-colors flex items-center gap-3 cursor-pointer ${
                                isPreviewed
                                  ? 'bg-amber-500/12 border-amber-400/80 border-dashed'
                                  : equipped
                                    ? 'bg-sky-500/15 border-sky-400'
                                    : owned
                                      ? isAlpha
                                        ? 'bg-amber-500/10 border-amber-400/70 hover:border-amber-300'
                                        : 'bg-[#0b1224] border-slate-800 hover:border-slate-600'
                                      : isAlpha
                                        ? 'bg-[#120f06] border-amber-500/35 hover:border-amber-400/70 opacity-85'
                                        : 'bg-[#0a1020] border-slate-800/70 hover:border-slate-500 opacity-80'
                              }`}
                            >
                              <div
                                className="w-8 h-8 rounded-full shrink-0 border-4 border-slate-900"
                                style={{
                                  backgroundColor: hexToCss(item.rim),
                                  boxShadow: item.glow ? `0 0 0 2px ${hexToCss(swatchHex)}` : '0 0 0 2px #475569',
                                }}
                              />
                              <div className="min-w-0">
                                <div
                                  className="text-[11px] font-bold"
                                  style={{ color: RARITY_COLORS[item.rarity] }}
                                >
                                  {item.rarity}
                                </div>
                                <div className="font-display font-bold text-sm text-white truncate">
                                  {item.name}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {isPreviewed
                                    ? 'Previewing (Locked)'
                                    : equipped
                                      ? 'Equipped'
                                      : owned
                                        ? 'Owned'
                                        : 'Locked · Click to Preview'}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {invCategory === 'boosts' && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {BOOSTS_CATALOG.map((item) => {
                            const owned = save.unlockedBoosts.includes(item.id);
                            const equipped = save.equippedBoost === item.id;
                            const isPreviewed = displayBoostId === item.id && !equipped;
                            const isAlpha = item.rarity === 'Alpha';
                            const itemColors = save.unlockedBoostColors?.[item.id] ?? [];
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  if (owned) {
                                    commitSave((prev) => ({ ...prev, equippedBoost: item.id }));
                                    setPreviewBoostId(null);
                                    setPreviewBoostColorId(undefined);
                                  } else {
                                    setPreviewBoostId(item.id);
                                    setPreviewBoostColorId(undefined);
                                  }
                                  setAutoBoostKey(`${item.id}-${Date.now()}`);
                                }}
                                className={`p-3.5 rounded-lg border text-left transition-colors flex items-center gap-3 cursor-pointer ${
                                  isPreviewed
                                    ? 'bg-amber-500/12 border-amber-400/80 border-dashed'
                                    : equipped
                                      ? 'bg-sky-500/15 border-sky-400'
                                      : owned
                                        ? isAlpha
                                          ? 'bg-amber-500/10 border-amber-400/70 hover:border-amber-300'
                                          : 'bg-[#0b1224] border-slate-800 hover:border-slate-600'
                                        : isAlpha
                                          ? 'bg-[#120f06] border-amber-500/35 hover:border-amber-400/70 opacity-85'
                                          : 'bg-[#0a1020] border-slate-800/70 hover:border-slate-500 opacity-80'
                                }`}
                              >
                                <div
                                  className="w-8 h-8 rounded-full shrink-0 border-2 border-white/60"
                                  style={{
                                    background: `radial-gradient(circle, ${hexToCss(item.core)} 18%, ${hexToCss(item.hex)} 80%)`,
                                  }}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span
                                      className="text-[11px] font-bold"
                                      style={{ color: RARITY_COLORS[item.rarity] }}
                                    >
                                      {item.rarity}
                                    </span>
                                    {itemColors.length > 0 && (
                                      <span className="flex items-center gap-0.5 shrink-0">
                                        {itemColors.slice(0, 3).map((cid) => {
                                          const c = findVariantColor(cid);
                                          if (!c) return null;
                                          return (
                                            <span
                                              key={cid}
                                              className="w-2.5 h-2.5 rounded-full border border-white/75"
                                              style={{ backgroundColor: hexToCss(c.hex) }}
                                            />
                                          );
                                        })}
                                        {itemColors.length > 3 && (
                                          <span className="text-[9px] text-slate-400 ml-0.5">
                                            +{itemColors.length - 3}
                                          </span>
                                        )}
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-display font-bold text-sm text-white truncate">
                                    {item.name}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {isPreviewed
                                      ? 'Previewing (Locked)'
                                      : equipped
                                        ? 'Equipped'
                                        : owned
                                          ? 'Owned'
                                          : 'Locked · Click to Preview'}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Painted Color Variants Strip for Selected/Previewed Boost */}
                        <div className="pt-3 border-t border-slate-800">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                              {displayBoostObj.name} — Color Variants
                            </div>
                            <span className="text-[11px] text-slate-400">
                              50% chance in Crates · Click locked colors to preview
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (boostBaseOwned) {
                                  commitSave((prev) => ({
                                    ...prev,
                                    equippedBoostColors: {
                                      ...prev.equippedBoostColors,
                                      [displayBoostId]: null,
                                    },
                                  }));
                                  setPreviewBoostColorId(undefined);
                                } else {
                                  setPreviewBoostColorId(null);
                                }
                                setAutoBoostKey(`${displayBoostId}-std-${Date.now()}`);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                !activeBoostColorId
                                  ? 'bg-sky-500/15 border-sky-400 text-white'
                                  : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              Standard
                            </button>
                            {VARIANT_COLORS.map((vc) => {
                              const ownsColor = unlockedColorsForBoost.includes(vc.id);
                              const canEquipColor = boostBaseOwned && ownsColor;
                              const isSelected = activeBoostColorId === vc.id;
                              return (
                                <button
                                  key={vc.id}
                                  type="button"
                                  onClick={() => {
                                    if (canEquipColor) {
                                      commitSave((prev) => ({
                                        ...prev,
                                        equippedBoost: displayBoostId,
                                        equippedBoostColors: {
                                          ...prev.equippedBoostColors,
                                          [displayBoostId]: vc.id,
                                        },
                                      }));
                                      setPreviewBoostId(null);
                                      setPreviewBoostColorId(undefined);
                                    } else {
                                      setPreviewBoostColorId(vc.id);
                                    }
                                    setAutoBoostKey(`${displayBoostId}-${vc.id}-${Date.now()}`);
                                  }}
                                  title={
                                    canEquipColor
                                      ? `Equip ${vc.name}`
                                      : `Preview ${vc.name} (Locked — unlock in Crates)`
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                    isSelected
                                      ? canEquipColor
                                        ? 'bg-sky-500/15 border-sky-400 text-white'
                                        : 'bg-amber-500/12 border-amber-400 border-dashed text-amber-200'
                                      : ownsColor
                                        ? 'bg-[#0b1224] border-slate-700 text-slate-200 hover:border-slate-500'
                                        : 'bg-[#090f1d] border-slate-800/70 border-dashed text-slate-400 hover:border-slate-600 opacity-75'
                                  }`}
                                >
                                  <span
                                    className="w-3 h-3 rounded-full border border-white/75 shrink-0"
                                    style={{
                                      background: `radial-gradient(circle, ${hexToCss(vc.core)} 18%, ${hexToCss(vc.hex)} 80%)`,
                                    }}
                                  />
                                  <span>{vc.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
                );
              })()}

              {/* CRATES TAB */}
              {activeTab === 'crates' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold text-white">Supply Crates</h2>
                      <p className="text-sm text-slate-400 mt-0.5">
                        Every crate can drop any Vehicle, Boost, or Wheels — including 0.01% Alpha Gold editions. Car and Boost drops have a 50% chance to be a painted color variant! Duplicate drops refund coins scaled by rarity.
                      </p>
                    </div>
                    <div className="text-xs text-slate-300 font-semibold tabular-nums">
                      Owned: Cars {save.unlockedCars.length}/{CARS_CATALOG.length} · Boosts{' '}
                      {save.unlockedBoosts.length}/{BOOSTS_CATALOG.length} · Wheels{' '}
                      {save.unlockedWheels.length}/{WHEELS_CATALOG.length}
                    </div>
                  </div>

                  {crateNotice && (
                    <div className="rounded-lg bg-amber-500/12 border border-amber-400/40 px-3.5 py-2 text-xs font-semibold text-amber-200">
                      {crateNotice}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {CRATE_TIERS.map((tier) => {
                      const canAfford = save.coins >= tier.cost;
                      const isBlackMarket = tier.id === 'black_market';
                      const isVelocity = tier.id === 'velocity';
                      const borderClass = isBlackMarket
                        ? 'border-amber-400/55 shadow-[0_0_28px_rgba(255,215,0,0.14)]'
                        : isVelocity
                          ? 'border-purple-400/45 shadow-[0_0_24px_rgba(184,85,255,0.12)]'
                          : 'border-sky-400/40 shadow-[0_0_20px_rgba(56,168,255,0.10)]';
                      const btnClass = !canAfford
                        ? 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                        : isBlackMarket
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950'
                          : isVelocity
                            ? 'bg-purple-500 hover:bg-purple-400 text-white'
                            : 'bg-sky-500 hover:bg-sky-400 text-slate-950';

                      return (
                        <div
                          key={tier.id}
                          className={`rounded-2xl bg-[#0d162c] border ${borderClass} p-5 flex flex-col justify-between relative overflow-hidden`}
                          style={{
                            backgroundImage: `radial-gradient(ellipse at top, ${tier.accentHex}22 0%, rgba(13,22,44,0) 62%)`,
                          }}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <div>
                                <h3
                                  className="font-display text-lg font-extrabold tracking-wide"
                                  style={{ color: isBlackMarket ? '#ffd700' : '#ffffff' }}
                                >
                                  {tier.name}
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                                  {tier.subtitle}
                                </p>
                              </div>
                              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950/70 border border-slate-700/80 text-amber-300 font-display font-bold text-sm tabular-nums shrink-0">
                                <Coins className="w-3.5 h-3.5" />
                                {tier.cost}
                              </div>
                            </div>

                            <div className="my-2">
                              <CrateArtwork tier={tier.id} />
                            </div>

                            <div className="flex items-center justify-center gap-3 text-[11px] font-semibold text-slate-300 pb-3 mb-3 border-b border-slate-800/90">
                              <span className="inline-flex items-center gap-1">
                                <Car className="w-3.5 h-3.5 text-sky-400" />
                                Vehicle
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Flame className="w-3.5 h-3.5 text-orange-400" />
                                Boost
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className="inline-flex items-center gap-1">
                                <CircleDot className="w-3.5 h-3.5 text-purple-400" />
                                Wheels
                              </span>
                            </div>

                            <div className="space-y-1.5 text-xs">
                              {tier.odds.map((o) => {
                                const isAlpha = o.rarity === 'Alpha';
                                return (
                                  <div
                                    key={o.rarity}
                                    className={`flex items-center justify-between font-semibold tabular-nums ${
                                      isAlpha ? 'pt-1 mt-1 border-t border-amber-500/25' : ''
                                    }`}
                                  >
                                    <span style={{ color: RARITY_COLORS[o.rarity] }}>
                                      {isAlpha ? 'Alpha / Gold' : o.rarity}
                                    </span>
                                    <span
                                      className={isAlpha ? 'font-bold' : 'text-slate-300'}
                                      style={isAlpha ? { color: '#ffd700' } : undefined}
                                    >
                                      {o.pct === 0.01 ? '0.01%' : `${o.pct}%`}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openCrate(tier.id)}
                            className={`mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${btnClass}`}
                          >
                            <Coins className="w-4 h-4" />
                            Open — {tier.cost} Coins
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* UPGRADER TAB */}
              {activeTab === 'upgrader' && (
                <UpgraderTab save={save} onResolveUpgrade={handleResolveUpgrade} />
              )}

              {/* CAMERA SETTINGS TAB */}
              {activeTab === 'camera' && (
                <section className="rounded-xl bg-[#101a32] border border-slate-800 p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-xl font-bold text-white inline-flex items-center gap-2">
                      <Camera className="w-5 h-5 text-sky-400" />
                      Camera Settings
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: 'default', label: 'Default' },
                          { id: 'pro', label: 'Pro Wide' },
                          { id: 'freestyle', label: 'Freestyler' },
                          { id: 'close', label: 'Close Dribble' },
                        ] as const
                      ).map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyCameraPreset(preset.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#0b1224] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4 max-w-2xl">
                    {[
                      {
                        label: 'Field of View (FOV)',
                        min: 65,
                        max: 125,
                        step: 1,
                        value: save.camera.fov,
                        display: `${save.camera.fov}°`,
                        onChange: (v: number) => updateCameraField('fov', v),
                      },
                      {
                        label: 'Distance',
                        min: 10,
                        max: 32,
                        step: 0.5,
                        value: save.camera.distance,
                        display: save.camera.distance.toFixed(1),
                        onChange: (v: number) => updateCameraField('distance', v),
                      },
                      {
                        label: 'Height',
                        min: 3,
                        max: 15,
                        step: 0.5,
                        value: save.camera.height,
                        display: save.camera.height.toFixed(1),
                        onChange: (v: number) => updateCameraField('height', v),
                      },
                      {
                        label: 'Angle (Pitch)',
                        min: -22,
                        max: 5,
                        step: 1,
                        value: save.camera.angle,
                        display: `${save.camera.angle}°`,
                        onChange: (v: number) => updateCameraField('angle', v),
                      },
                      {
                        label: 'Camera Stiffness',
                        min: 0.1,
                        max: 1.0,
                        step: 0.05,
                        value: save.camera.stiffness,
                        display: save.camera.stiffness.toFixed(2),
                        onChange: (v: number) => updateCameraField('stiffness', v),
                      },
                      {
                        label: 'Swivel / Transition Speed',
                        min: 0.3,
                        max: 2.0,
                        step: 0.1,
                        value: save.camera.swivel,
                        display: save.camera.swivel.toFixed(1),
                        onChange: (v: number) => updateCameraField('swivel', v),
                      },
                    ].map((slider) => (
                      <div
                        key={slider.label}
                        className="grid grid-cols-[180px_1fr_58px] items-center gap-4"
                      >
                        <label className="text-sm font-medium text-slate-200">{slider.label}</label>
                        <input
                          type="range"
                          className="arena-slider w-full"
                          min={slider.min}
                          max={slider.max}
                          step={slider.step}
                          value={slider.value}
                          onChange={(e) => slider.onChange(parseFloat(e.target.value))}
                        />
                        <div className="text-right font-display font-bold text-sm text-sky-400 tabular-nums">
                          {slider.display}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-3 border-t border-slate-800">
                    <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={save.camera.shake}
                        onChange={(e) => updateCameraField('shake', e.target.checked)}
                        className="w-4 h-4 accent-sky-400 cursor-pointer"
                      />
                      <span>Camera shake on goals & power flips</span>
                    </label>
                    <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={save.camera.invertAir}
                        onChange={(e) => updateCameraField('invertAir', e.target.checked)}
                        className="w-4 h-4 accent-sky-400 cursor-pointer"
                      />
                      <span>Invert air pitch (pull down for nose up)</span>
                    </label>
                  </div>
                </section>
              )}

              {/* CONTROLS & CONTROLLER TAB */}
              {activeTab === 'controls' && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#101a32] border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-2 font-semibold text-sm text-white">
                        <Gamepad2
                          className={`w-4 h-4 ${hud.padConnected ? 'text-emerald-400' : 'text-slate-400'}`}
                        />
                        <span>
                          {hud.padConnected
                            ? `Connected: ${hud.padFullName.slice(0, 48)}`
                            : 'No controller detected — plug in & press any button'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Click a keyboard or controller slot below, then press a key or gamepad button to rebind.
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-200">
                        <span>Deadzone</span>
                        <input
                          type="range"
                          className="arena-slider w-24"
                          min={0.05}
                          max={0.35}
                          step={0.01}
                          value={save.deadzone}
                          onChange={(e) =>
                            commitSave((prev) => ({
                              ...prev,
                              deadzone: parseFloat(e.target.value),
                            }))
                          }
                        />
                        <span className="font-display text-sky-400 tabular-nums w-8 text-right">
                          {save.deadzone.toFixed(2)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setRebindTarget(null);
                          commitSave((prev) => ({
                            ...prev,
                            binds: JSON.parse(JSON.stringify(DEFAULT_BINDS)),
                          }));
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0b1224] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
                      >
                        Reset Defaults
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(Object.keys(save.binds) as BindAction[]).map((action) => {
                      const info = save.binds[action];
                      const listeningKey =
                        rebindTarget?.action === action && rebindTarget?.type === 'key';
                      const listeningGp =
                        rebindTarget?.action === action && rebindTarget?.type === 'gp';

                      return (
                        <div
                          key={action}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#101a32] border border-slate-800"
                        >
                          <span className="text-sm font-medium text-slate-200 truncate">
                            {info.label}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setRebindTarget(listeningKey ? null : { action, type: 'key' })
                              }
                              className={`min-w-[88px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                                listeningKey
                                  ? 'bg-orange-500 border-orange-300 text-white'
                                  : 'bg-[#0b1224] border-slate-700 text-slate-100 hover:border-sky-400'
                              }`}
                            >
                              {listeningKey ? 'Press Key...' : prettyKey(info.key)}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRebindTarget(listeningGp ? null : { action, type: 'gp' })
                              }
                              className={`min-w-[96px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                                listeningGp
                                  ? 'bg-orange-500 border-orange-300 text-white'
                                  : 'bg-[#0b1224] border-emerald-500/35 text-emerald-300 hover:border-emerald-400'
                              }`}
                            >
                              {listeningGp ? 'Press Pad...' : info.gp}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Animated Supply Crate Modal */}
      <CrateModal
        roll={crateRoll}
        onEquipNow={handleEquipCrateReward}
        onClose={() => setCrateRoll(null)}
      />

      {/* Post-Match Summary Modal */}
      {hud.postMatch && (
        <PostMatchModal
          result={hud.postMatch}
          totalCoins={save.coins}
          onRematch={handleStartMatch}
          onMainMenu={handleReturnMenu}
        />
      )}
    </div>
  );
}
