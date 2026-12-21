import { useEffect, useRef, useState } from 'react';
import { Car, Check, CircleDot, Flame, Sparkles } from 'lucide-react';
import { audioFX } from '../game/audio';
import { RARITY_COLORS } from '../game/catalogs';
import { CrateRollResult } from '../game/types';

interface CrateModalProps {
  roll: CrateRollResult | null;
  onEquipNow: (roll: CrateRollResult) => void;
  onClose: () => void;
}

export function CrateModal({ roll, onEquipNow, onClose }: CrateModalProps) {
  const [revealed, setRevealed] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const windowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!roll) {
      setRevealed(false);
      setOffsetX(0);
      return;
    }

    setRevealed(false);
    setOffsetX(0);

    const tileW = 136; // 128px + 8px margin
    const winW = windowRef.current?.clientWidth || 480;
    const jitter = (Math.random() - 0.5) * 34;
    const targetX = -(roll.winIndex * tileW + tileW / 2 - winW / 2 + jitter);

    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setOffsetX(targetX);
      });
    });

    let ticks = 0;
    const tickId = window.setInterval(() => {
      ticks++;
      audioFX.tick();
      if (ticks >= 20) window.clearInterval(tickId);
    }, 145);

    const doneId = window.setTimeout(() => {
      setRevealed(true);
      audioFX.coin();
      if (roll.winnerRarity === 'Alpha') {
        audioFX.goal();
      }
    }, 3350);

    return () => {
      cancelAnimationFrame(raf1);
      window.clearInterval(tickId);
      window.clearTimeout(doneId);
    };
  }, [roll]);

  if (!roll) return null;

  const winColor = RARITY_COLORS[roll.winnerRarity];
  const categoryLabel =
    roll.winnerCategory === 'cars' ? 'Vehicle' : roll.winnerCategory === 'boosts' ? 'Boost' : 'Wheels';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4">
      <div
        className="w-full max-w-[580px] rounded-2xl bg-[#0e172c] p-6 text-center shadow-2xl border"
        style={{ borderColor: revealed && roll.winnerRarity === 'Alpha' ? '#ffd700' : 'rgba(100,116,139,0.55)' }}
      >
        <h2 className="font-display text-2xl font-bold text-white tracking-wide">
          {revealed
            ? roll.winnerRarity === 'Alpha'
              ? 'ALPHA GOLD DROP!'
              : `${roll.crateName} Unlocked`
            : `Opening ${roll.crateName}...`}
        </h2>

        <div
          ref={windowRef}
          className="relative w-full h-[112px] overflow-hidden mt-5 rounded-xl bg-[#080e1b] border border-slate-700/75"
        >
          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[3px] bg-amber-400 z-10 shadow-[0_0_14px_rgba(251,191,36,0.95)]" />
          <div
            className="flex items-center h-full px-1 will-change-transform"
            style={{
              transform: `translateX(${offsetX}px)`,
              transition: offsetX === 0 ? 'none' : 'transform 3.25s cubic-bezier(0.11, 0.85, 0.16, 1)',
            }}
          >
            {roll.tiles.map((tile, idx) => {
              const Icon = tile.category === 'cars' ? Car : tile.category === 'boosts' ? Flame : CircleDot;
              return (
                <div
                  key={`${tile.id}-${idx}`}
                  className="shrink-0 w-[128px] h-[90px] mx-1 rounded-lg bg-slate-800/85 flex flex-col items-center justify-center px-2 border border-slate-700/50 relative"
                  style={{
                    borderBottom: `4px solid ${tile.color}`,
                    borderTop: tile.variantHex ? `3px solid ${tile.variantHex}` : undefined,
                    backgroundColor:
                      tile.rarity === 'Alpha' ? 'rgba(120, 82, 0, 0.45)' : 'rgba(30, 41, 59, 0.85)',
                  }}
                >
                  <div className="flex items-center gap-1 mb-1">
                    <Icon className="w-4 h-4" style={{ color: tile.color }} />
                    {tile.variantHex && (
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/80"
                        style={{ backgroundColor: tile.variantHex }}
                      />
                    )}
                  </div>
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: tile.color }}
                  >
                    {tile.rarity}
                  </span>
                  <span className="text-[11px] font-semibold text-white mt-0.5 line-clamp-2 leading-tight">
                    {tile.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {revealed ? (
          <div className="mt-5">
            <div className="text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2" style={{ color: winColor }}>
              {roll.winnerColorHex && (
                <span
                  className="w-3 h-3 rounded-full border border-white/85 inline-block"
                  style={{ backgroundColor: roll.winnerColorHex }}
                />
              )}
              <span>
                {roll.winnerColorName ? `${roll.winnerColorName} · ` : ''}
                {roll.winnerRarity} {categoryLabel}
              </span>
            </div>
            <h3
              className="font-display text-3xl font-extrabold mt-1"
              style={{ color: roll.winnerRarity === 'Alpha' ? '#ffd700' : '#ffffff' }}
            >
              {roll.winnerName}
            </h3>
            <p className="text-sm text-slate-300 mt-1.5 flex items-center justify-center gap-1.5">
              {roll.isDuplicate ? (
                <span>
                  Duplicate drop refunded +{roll.refundCoins}{' '}
                  {roll.refundCoins === 1 ? 'Coin' : 'Coins'}.
                </span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Added to your Inventory.</span>
                </>
              )}
            </p>
            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => onEquipNow(roll)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Equip Now
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-600/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400 mt-5">
            Rolling Vehicle, Boost & Wheel drops (0.01% Alpha Gold inside)...
          </p>
        )}
      </div>
    </div>
  );
}
