import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Car, CircleDot, Coins, Flame, Sparkles, TrendingUp } from 'lucide-react';
import { audioFX } from '../game/audio';
import {
  RARITY_COLORS,
  RARITY_VALUE,
  getAllNonStarterItems,
  hexToCss,
} from '../game/catalogs';
import { AnyCatalogItem, ItemCategory, Rarity, SaveData } from '../game/types';

interface UpgraderTabProps {
  save: SaveData;
  onResolveUpgrade: (outcome: {
    won: boolean;
    stakeType: 'coins' | 'item';
    stakeCoins: number;
    stakeItem?: AnyCatalogItem;
    targetType: 'coins' | 'item';
    targetCoins: number;
    targetItem?: AnyCatalogItem;
  }) => void;
}

const TARGET_RARITIES: Array<Exclude<Rarity, 'Starter'>> = ['Common', 'Rare', 'Epic', 'Exotic', 'Alpha'];

export function UpgraderTab({ save, onResolveUpgrade }: UpgraderTabProps) {
  const allItems = useMemo(() => getAllNonStarterItems(), []);

  // Stake selection: coins or owned non-starter item
  const [stakeMode, setStakeMode] = useState<'coins' | 'item'>('coins');
  const [stakeCoins, setStakeCoins] = useState<number>(2);
  const [stakeItemKey, setStakeItemKey] = useState<string>('');

  // Target selection: item (specific or rarity randomizer) or coin multiplier
  const [targetMode, setTargetMode] = useState<'rarity' | 'item' | 'coins'>('rarity');
  const [targetRarity, setTargetRarity] = useState<Exclude<Rarity, 'Starter'>>('Epic');
  const [targetCategory, setTargetCategory] = useState<'any' | ItemCategory>('any');
  const [targetItemKey, setTargetItemKey] = useState<string>('cars:viper');
  const [targetCoinMult, setTargetCoinMult] = useState<number>(2);

  // Spin state
  const [spinning, setSpinning] = useState(false);
  const [pointerAngle, setPointerAngle] = useState(0);
  const [resultMsg, setResultMsg] = useState<{
    won: boolean;
    title: string;
    detail: string;
  } | null>(null);
  const spinTimeoutRef = useRef<number | null>(null);
  const tickIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current !== null) window.clearTimeout(spinTimeoutRef.current);
      if (tickIntervalRef.current !== null) window.clearInterval(tickIntervalRef.current);
    };
  }, []);

  const ownedNonStarterItems = useMemo(() => {
    return allItems.filter((item) => {
      if (item.category === 'cars') return save.unlockedCars.includes(item.id);
      if (item.category === 'boosts') return save.unlockedBoosts.includes(item.id);
      return save.unlockedWheels.includes(item.id);
    });
  }, [allItems, save.unlockedCars, save.unlockedBoosts, save.unlockedWheels]);

  const selectedStakeItem = useMemo(() => {
    if (!stakeItemKey) return ownedNonStarterItems[0] ?? null;
    return ownedNonStarterItems.find((i) => `${i.category}:${i.id}` === stakeItemKey) ?? ownedNonStarterItems[0] ?? null;
  }, [ownedNonStarterItems, stakeItemKey]);

  const selectedTargetItem = useMemo(() => {
    return allItems.find((i) => `${i.category}:${i.id}` === targetItemKey) ?? allItems[0];
  }, [allItems, targetItemKey]);

  // Compute stake value in Coins
  const stakeValue = useMemo(() => {
    if (stakeMode === 'coins') return Math.max(0, stakeCoins);
    return selectedStakeItem ? RARITY_VALUE[selectedStakeItem.rarity] : 0;
  }, [stakeMode, stakeCoins, selectedStakeItem]);

  // Compute target value in Coins
  const targetValue = useMemo(() => {
    if (targetMode === 'rarity') return RARITY_VALUE[targetRarity];
    if (targetMode === 'item') return RARITY_VALUE[selectedTargetItem.rarity];
    return Math.max(1, Math.round(stakeValue * targetCoinMult));
  }, [targetMode, targetRarity, selectedTargetItem, stakeValue, targetCoinMult]);

  // Exact chance calculation (so 2 coins -> Epic (10) = 20.0%!)
  const chancePct = useMemo(() => {
    if (stakeValue <= 0 || targetValue <= 0) return 0;
    const raw = (stakeValue / targetValue) * 100;
    return Math.max(0.5, Math.min(85, Number(raw.toFixed(1))));
  }, [stakeValue, targetValue]);

  const canStake =
    stakeMode === 'coins'
      ? stakeCoins >= 1 && save.coins >= stakeCoins
      : !!selectedStakeItem;

  const isValidUpgrade =
    canStake &&
    targetValue > stakeValue &&
    !(stakeMode === 'item' && targetMode === 'item' && selectedStakeItem && `${selectedStakeItem.category}:${selectedStakeItem.id}` === `${selectedTargetItem.category}:${selectedTargetItem.id}`);

  // SVG Radial Wheel math
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const winArcLength = circumference * (chancePct / 100);

  const handleSpin = () => {
    if (spinning || !isValidUpgrade) return;

    setResultMsg(null);
    setSpinning(true);

    // Pick actual reward item if targeting rarity/item
    let resolvedTargetItem: AnyCatalogItem | undefined;
    if (targetMode === 'item') {
      resolvedTargetItem = selectedTargetItem;
    } else if (targetMode === 'rarity') {
      const pool = allItems.filter(
        (i) => i.rarity === targetRarity && (targetCategory === 'any' || i.category === targetCategory),
      );
      resolvedTargetItem = pool[Math.floor(Math.random() * pool.length)] ?? allItems[0];
    }

    const roll = Math.random() * 100; // 0..100
    const won = roll < chancePct;

    // Pick landing angle strictly inside winning wedge [0..winDeg] or losing wedge [winDeg..360]
    const winDeg = (chancePct / 100) * 360;
    const landingDeg = won
      ? 2 + Math.random() * Math.max(0.5, winDeg - 4)
      : Math.min(358, winDeg + 2 + Math.random() * Math.max(1, 356 - winDeg));

    // Rotate 5 full turns + align landingDeg relative to current base
    const baseTurn = Math.ceil(pointerAngle / 360) * 360;
    const finalAngle = baseTurn + 360 * 5 + landingDeg;
    setPointerAngle(finalAngle);

    let ticks = 0;
    tickIntervalRef.current = window.setInterval(() => {
      ticks++;
      audioFX.tick();
      if (ticks >= 20 && tickIntervalRef.current !== null) {
        window.clearInterval(tickIntervalRef.current);
      }
    }, 135);

    spinTimeoutRef.current = window.setTimeout(() => {
      setSpinning(false);
      onResolveUpgrade({
        won,
        stakeType: stakeMode,
        stakeCoins: stakeMode === 'coins' ? stakeCoins : 0,
        stakeItem: stakeMode === 'item' ? (selectedStakeItem ?? undefined) : undefined,
        targetType: targetMode === 'coins' ? 'coins' : 'item',
        targetCoins: targetMode === 'coins' ? targetValue : 0,
        targetItem: resolvedTargetItem,
      });

      if (won) {
        audioFX.coin();
        if (resolvedTargetItem?.rarity === 'Alpha') {
          audioFX.goal();
        }
        setResultMsg({
          won: true,
          title:
            targetMode === 'coins'
              ? `Won ${targetValue} Coins!`
              : `Upgraded to ${resolvedTargetItem?.name}!`,
          detail:
            targetMode === 'coins'
              ? `Rolled ${roll.toFixed(1)}% (needed under ${chancePct.toFixed(1)}%).`
              : `${resolvedTargetItem?.rarity} ${resolvedTargetItem?.subLabel} added to your Inventory.`,
        });
      } else {
        audioFX.hit(18);
        setResultMsg({
          won: false,
          title: 'Upgrade Missed',
          detail: `Rolled ${roll.toFixed(1)}% (needed under ${chancePct.toFixed(1)}%). ${
            stakeMode === 'coins'
              ? `Lost ${stakeCoins} ${stakeCoins === 1 ? 'Coin' : 'Coins'}.`
              : `Lost ${selectedStakeItem?.name}.`
          }`,
        });
      }
    }, 3050);
  };

  const renderCategoryIcon = (cat: ItemCategory) => {
    if (cat === 'cars') return <Car className="w-3.5 h-3.5" />;
    if (cat === 'boosts') return <Flame className="w-3.5 h-3.5" />;
    return <CircleDot className="w-3.5 h-3.5" />;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold text-white inline-flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            Item & Coin Upgrader
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Stake coins or an owned item to roll for a higher rarity Vehicle, Boost, Wheels, or Coin multiplier.
          </p>
        </div>
        <div className="text-xs text-slate-400 tabular-nums">
          Example: 2 Coins → Epic (10) = <span className="text-emerald-300 font-semibold">20.0% chance</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_250px_1fr] gap-4 items-stretch">
        {/* LEFT: YOUR STAKE */}
        <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4 flex flex-col">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            1. Your Stake
          </h3>

          <div className="grid grid-cols-2 gap-1.5 mb-3">
            <button
              type="button"
              disabled={spinning}
              onClick={() => setStakeMode('coins')}
              className={`py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                stakeMode === 'coins'
                  ? 'bg-sky-500/15 border-sky-400 text-white'
                  : 'bg-[#0b1224] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Stake Coins
            </button>
            <button
              type="button"
              disabled={spinning}
              onClick={() => setStakeMode('item')}
              className={`py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                stakeMode === 'item'
                  ? 'bg-sky-500/15 border-sky-400 text-white'
                  : 'bg-[#0b1224] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Stake Item ({ownedNonStarterItems.length})
            </button>
          </div>

          {stakeMode === 'coins' ? (
            <div className="space-y-3 flex-1">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-300 font-medium">Coins to stake</span>
                  <span className="text-amber-300 font-display font-bold tabular-nums">
                    Balance: {save.coins}
                  </span>
                </div>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, save.coins)}
                  value={stakeCoins}
                  disabled={spinning}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(999, parseInt(e.target.value || '1', 10)));
                    setStakeCoins(v);
                  }}
                  className="w-full rounded-lg bg-[#0b1224] border border-slate-700 px-3 py-2.5 text-base font-display font-bold text-amber-300 tabular-nums outline-none focus:border-sky-400"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 5, 10].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={spinning}
                    onClick={() => setStakeCoins(amt)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border tabular-nums cursor-pointer ${
                      stakeCoins === amt
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
              </div>
              {save.coins < stakeCoins && (
                <p className="text-xs text-orange-400 font-medium">
                  Not enough coins for this stake.
                </p>
              )}
            </div>
          ) : ownedNonStarterItems.length === 0 ? (
            <div className="flex-1 flex items-center justify-center rounded-lg bg-[#0b1224] border border-slate-800 p-4 text-center text-xs text-slate-400">
              No unlocked crate items yet. Open a crate or stake Coins instead.
            </div>
          ) : (
            <div className="flex-1 max-h-[210px] overflow-y-auto arena-scroll space-y-1.5 pr-1">
              {ownedNonStarterItems.map((item) => {
                const key = `${item.category}:${item.id}`;
                const active = selectedStakeItem && `${selectedStakeItem.category}:${selectedStakeItem.id}` === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={spinning}
                    onClick={() => setStakeItemKey(key)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span style={{ color: RARITY_COLORS[item.rarity] }}>
                        {renderCategoryIcon(item.category)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                        <div className="text-[10px] font-medium" style={{ color: RARITY_COLORS[item.rarity] }}>
                          {item.rarity}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-display font-bold text-amber-300 tabular-nums shrink-0">
                      {RARITY_VALUE[item.rarity]}c
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400">Stake Value</span>
            <span className="font-display font-bold text-amber-300 tabular-nums">
              {stakeValue} {stakeValue === 1 ? 'Coin' : 'Coins'}
            </span>
          </div>
        </section>

        {/* CENTER: ANIMATED PROBABILITY DIAL */}
        <section className="rounded-xl bg-[#0b1224] border border-slate-800 p-4 flex flex-col items-center justify-between text-center">
          <div className="relative w-[196px] h-[196px] flex items-center justify-center my-1">
            <svg viewBox="0 0 200 200" className="w-[196px] h-[196px]">
              {/* Full losing ring */}
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="#0f172a"
                stroke="#334155"
                strokeWidth="16"
              />
              {/* Winning emerald sector starting at 12 o'clock */}
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke={resultMsg ? (resultMsg.won ? '#34d399' : '#f97316') : '#10b981'}
                strokeWidth="16"
                strokeDasharray={`${winArcLength} ${circumference}`}
                transform="rotate(-90 100 100)"
                strokeLinecap="butt"
              />
            </svg>

            {/* Rotating Pointer Needle */}
            <div
              className="absolute inset-0 pointer-events-none will-change-transform"
              style={{
                transform: `rotate(${pointerAngle}deg)`,
                transition: spinning ? 'transform 3.0s cubic-bezier(0.11, 0.85, 0.16, 1)' : 'none',
              }}
            >
              <div className="w-0 h-0 mx-auto mt-[2px] border-l-[8px] border-r-[8px] border-t-[14px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow" />
            </div>

            <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
              <span className="font-display text-3xl font-extrabold text-white tabular-nums leading-none">
                {chancePct.toFixed(1)}%
              </span>
              <span className="text-[11px] font-semibold text-slate-400 mt-1">Win Chance</span>
            </div>
          </div>

          <div className="w-full space-y-2">
            {resultMsg && (
              <div
                className={`text-xs font-semibold px-2.5 py-2 rounded-lg border ${
                  resultMsg.won
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-orange-500/15 border-orange-400/40 text-orange-200'
                }`}
              >
                <div className="font-display font-bold text-sm">{resultMsg.title}</div>
                <div className="text-[11px] opacity-90 mt-0.5">{resultMsg.detail}</div>
              </div>
            )}

            <button
              type="button"
              disabled={!isValidUpgrade || spinning}
              onClick={handleSpin}
              className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold text-sm tracking-wide transition-colors cursor-pointer ${
                isValidUpgrade && !spinning
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              {spinning ? 'Rolling...' : 'Roll Upgrade'}
            </button>

            {!isValidUpgrade && !spinning && canStake && (
              <p className="text-[11px] text-amber-300">
                Choose a target worth more than your stake.
              </p>
            )}
          </div>
        </section>

        {/* RIGHT: TARGET REWARD */}
        <section className="rounded-xl bg-[#101a32] border border-slate-800 p-4 flex flex-col">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            2. Target Reward
          </h3>

          <div className="grid grid-cols-3 gap-1.5 mb-3">
            {(
              [
                { id: 'rarity', label: 'By Rarity' },
                { id: 'item', label: 'Exact Item' },
                { id: 'coins', label: 'Coins' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={spinning}
                onClick={() => setTargetMode(opt.id)}
                className={`py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                  targetMode === opt.id
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-[#0b1224] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {targetMode === 'rarity' && (
            <div className="space-y-3 flex-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {TARGET_RARITIES.map((rar) => (
                  <button
                    key={rar}
                    type="button"
                    disabled={spinning}
                    onClick={() => setTargetRarity(rar)}
                    className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      targetRarity === rar
                        ? 'bg-slate-800 border-emerald-400'
                        : 'bg-[#0b1224] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold" style={{ color: RARITY_COLORS[rar] }}>
                      {rar}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                      Value {RARITY_VALUE[rar]}c
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1.5">Item Type</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'any', label: 'Any' },
                      { id: 'cars', label: 'Car' },
                      { id: 'boosts', label: 'Boost' },
                      { id: 'wheels', label: 'Wheels' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={spinning}
                      onClick={() => setTargetCategory(cat.id)}
                      className={`py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                        targetCategory === cat.id
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-[#0b1224] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {targetMode === 'item' && (
            <div className="flex-1 max-h-[210px] overflow-y-auto arena-scroll space-y-1.5 pr-1">
              {allItems.map((item) => {
                const key = `${item.category}:${item.id}`;
                const active = targetItemKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={spinning}
                    onClick={() => setTargetItemKey(key)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {item.swatchHex !== undefined ? (
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/50"
                          style={{ backgroundColor: hexToCss(item.swatchHex) }}
                        />
                      ) : (
                        <span style={{ color: RARITY_COLORS[item.rarity] }}>
                          {renderCategoryIcon(item.category)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                        <div className="text-[10px] font-medium" style={{ color: RARITY_COLORS[item.rarity] }}>
                          {item.rarity} · {item.subLabel}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-display font-bold text-amber-300 tabular-nums shrink-0">
                      {RARITY_VALUE[item.rarity]}c
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {targetMode === 'coins' && (
            <div className="space-y-3 flex-1">
              <div className="text-xs text-slate-300 font-medium">Choose Coin Multiplier</div>
              <div className="grid grid-cols-3 gap-2">
                {[1.5, 2, 3, 5, 10, 20].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    disabled={spinning}
                    onClick={() => setTargetCoinMult(mult)}
                    className={`p-2.5 rounded-lg border text-center transition-colors cursor-pointer ${
                      targetCoinMult === mult
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-display font-bold text-sm tabular-nums">{mult}×</div>
                    <div className="text-[10px] text-amber-300 tabular-nums mt-0.5">
                      {Math.round(stakeValue * mult)}c
                    </div>
                  </button>
                ))}
              </div>
              <div className="rounded-lg bg-[#0b1224] border border-slate-800 px-3 py-2.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  {stakeValue}c
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                </span>
                <span className="font-display font-bold text-emerald-300 text-sm tabular-nums">
                  {targetValue} Coins
                </span>
              </div>
            </div>
          )}

          <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400">Target Value</span>
            <span className="font-display font-bold text-emerald-300 tabular-nums">
              {targetValue} {targetValue === 1 ? 'Coin' : 'Coins'}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
