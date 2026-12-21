import { Coins, Home, Package, RotateCcw, Trophy } from 'lucide-react';
import { CRATE_TIERS, TRAINING_WIN_REWARDS } from '../game/catalogs';
import { PostMatchResult } from '../game/types';

interface PostMatchModalProps {
  result: PostMatchResult;
  totalCoins: number;
  onRematch: () => void;
  onMainMenu: () => void;
}

function formatRaceTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec - Math.floor(sec)) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${d}`;
}

export function PostMatchModal({ result, totalCoins, onRematch, onMainMenu }: PostMatchModalProps) {
  const diffLabel = result.diff === 'allstar' ? 'All-Star' : result.diff === 'pro' ? 'Pro' : 'Rookie';

  if (result.isRace) {
    const place = result.racePlace ?? 4;
    const suffix = place === 1 ? 'ST' : place === 2 ? 'ND' : place === 3 ? 'RD' : 'TH';
    const titleColor =
      place === 1 ? 'text-amber-300' : place === 2 ? 'text-slate-200' : place === 3 ? 'text-orange-400' : 'text-slate-400';

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-4">
        <div className="w-full max-w-[490px] rounded-2xl bg-[#0e172c] border border-slate-700/80 p-7 text-center shadow-2xl">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 mb-3">
            <Trophy className="w-6 h-6" />
          </div>
          <h2 className={`font-display text-4xl font-extrabold tracking-wide ${titleColor}`}>
            {place}
            {suffix} PLACE
          </h2>
          <div className="text-sm font-semibold text-slate-300 mt-1.5 tabular-nums flex items-center justify-center gap-2">
            <span>Time {formatRaceTime(result.raceTime ?? 0)}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            {result.isTraining ? (
              <span>Obstacles Hit {result.obstaclesHit ?? 0}</span>
            ) : (
              <span>Rings Hit {result.ringsHit ?? 0} / {result.ringsTotal ?? 0}</span>
            )}
          </div>

          {result.standings && result.standings.length > 0 && (
            <div className="mt-4 max-h-[260px] overflow-y-auto arena-scroll rounded-xl bg-[#091124] border border-slate-800 divide-y divide-slate-800/80 text-left">
              {result.standings.map((r) => (
                <div
                  key={r.id}
                  className={`flex items-center justify-between px-3.5 py-2 text-xs font-semibold ${
                    r.isPlayer ? 'bg-sky-500/10 text-white' : 'text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-sm font-bold w-6 text-slate-400 tabular-nums">
                      #{r.place}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: r.color }}
                    />
                    <span>{r.name}</span>
                  </div>
                  <span className="tabular-nums text-slate-400">
                    {result.isTraining
                      ? r.place === 1
                        ? 'Winner'
                        : `#${r.place}`
                      : r.finishTime !== null
                        ? formatRaceTime(r.finishTime)
                        : 'Racing...'}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/40 text-amber-300 font-display font-bold text-lg tabular-nums">
            <Coins className="w-5 h-5" />
            {result.isTraining && result.earned === 0
              ? `0 Coins — Finish 1st for +${TRAINING_WIN_REWARDS[result.diff] ?? 3} Coins`
              : `+${result.earned} ${result.earned === 1 ? 'Coin' : 'Coins'}`}
          </div>

          {result.dropEarned && (() => {
            const tierCfg = CRATE_TIERS.find((t) => t.id === result.dropEarned!.tier);
            const accent = tierCfg?.accentHex ?? '#38a8ff';
            return (
              <div
                className="mt-2.5 flex items-center justify-center gap-2 text-sm font-bold"
                style={{ color: accent }}
              >
                <Package className="w-4 h-4 shrink-0" />
                <span>+1 {result.dropEarned.name} added to Inventory</span>
              </div>
            );
          })()}

          <p className="text-xs text-slate-400 mt-3 tabular-nums">
            Total Balance: {totalCoins} {totalCoins === 1 ? 'Coin' : 'Coins'}
          </p>

          <div className="flex items-center justify-center gap-3 mt-6">
            <button
              type="button"
              onClick={onRematch}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Race Again
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-600/60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4">
      <div className="w-full max-w-[460px] rounded-2xl bg-[#0e172c] border border-slate-700/80 p-7 text-center shadow-2xl">
        <h2
          className={`font-display text-4xl font-extrabold tracking-wide ${
            result.won ? 'text-sky-400' : 'text-orange-400'
          }`}
        >
          {result.won ? 'VICTORY' : 'DEFEAT'}
        </h2>
        <div className="font-display text-2xl font-bold text-slate-100 mt-2 tabular-nums">
          BLUE {result.blueScore} — {result.orangeScore} ORANGE
        </div>
        {result.overtime && (
          <p className="text-xs font-semibold text-amber-400 mt-1">Decided in Overtime</p>
        )}

        <div className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/40 text-amber-300 font-display font-bold text-lg tabular-nums">
          <Coins className="w-5 h-5" />
          {result.earned > 0
            ? `+${result.earned} ${result.earned === 1 ? 'Coin' : 'Coins'} (${result.blueScore} ${result.blueScore === 1 ? 'Goal' : 'Goals'} · ${diffLabel})`
            : `0 Coins — Score goals for coins (${diffLabel})`}
        </div>

        {result.dropEarned && (() => {
          const tierCfg = CRATE_TIERS.find((t) => t.id === result.dropEarned!.tier);
          const accent = tierCfg?.accentHex ?? '#38a8ff';
          return (
            <div
              className="mt-2.5 flex items-center justify-center gap-2 text-sm font-bold"
              style={{ color: accent }}
            >
              <Package className="w-4 h-4 shrink-0" />
              <span>+1 {result.dropEarned.name} added to Inventory</span>
            </div>
          );
        })()}

        <p className="text-xs text-slate-400 mt-3 tabular-nums">
          Total Balance: {totalCoins} {totalCoins === 1 ? 'Coin' : 'Coins'}
        </p>

        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            type="button"
            onClick={onRematch}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-600/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
