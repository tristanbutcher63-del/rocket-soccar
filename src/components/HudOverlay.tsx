import { Coins, Gamepad2, RotateCcw, Settings, Video, Volume2, VolumeX } from 'lucide-react';
import { MAPS, RACE_TRACKS, prettyKey } from '../game/catalogs';
import { GameHudSnapshot, KeyBinds } from '../game/types';

interface HudOverlayProps {
  hud: GameHudSnapshot;
  coins: number;
  binds: KeyBinds;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleBallCam: () => void;
  onResetBall?: () => void;
  onSkipReplay?: () => void;
}

export function HudOverlay({
  hud,
  coins,
  binds,
  muted,
  onPause,
  onToggleMute,
  onToggleBallCam,
  onResetBall,
  onSkipReplay,
}: HudOverlayProps) {
  const isRace = hud.mode === 'race';
  const isTraining = hud.mode === 'training';
  const isFreeplay = hud.mode === 'freeplay';
  const isTrack = isRace || isTraining;
  const isReplay = hud.phase === 'replay';
  const sec = Math.max(0, isRace || isFreeplay ? Math.floor(hud.timeLeft) : Math.ceil(hud.timeLeft));
  const min = Math.floor(sec / 60);
  const rem = String(sec % 60).padStart(2, '0');
  const clockStr = `${hud.overtime && !isTrack && !isFreeplay ? '+' : ''}${min}:${rem}`;

  const mapName = isTrack
    ? RACE_TRACKS.find((t) => t.id === hud.raceTrackId)?.name ?? 'Neo Skyline Circuit'
    : MAPS.find((m) => m.id === hud.mapId)?.name ?? 'DFH Classic';
  const diffLabel = hud.diff === 'allstar' ? 'All-Star' : hud.diff === 'pro' ? 'Pro' : 'Rookie';

  const placeSuffix = (p: number) => (p === 1 ? 'ST' : p === 2 ? 'ND' : p === 3 ? 'RD' : 'TH');
  const placeColor =
    hud.racePlace === 1
      ? 'from-amber-400 to-yellow-600 text-slate-950'
      : hud.racePlace === 2
        ? 'from-slate-300 to-slate-500 text-slate-950'
        : hud.racePlace === 3
          ? 'from-amber-600 to-orange-800 text-white'
          : 'from-slate-700 to-slate-900 text-slate-100';

  // Boost radial gauge math (r=44, circ=276.46, 270deg arc = 207.35)
  const circ = 276.46;
  const arcLen = 207.35;
  const dashOffset = circ - arcLen * (hud.boost / 100);

  return (
    <div className="fixed inset-0 pointer-events-none z-10 select-none">
      {/* Top-Center Scoreboard / Race Telemetry */}
      <div className="absolute top-3.5 left-1/2 -translate-x-1/2 flex flex-col items-center">
        {isTrack ? (
          <div className="flex items-stretch rounded-xl overflow-hidden border border-slate-500/35 bg-[#091020]/90 shadow-xl">
            <div className={`min-w-[78px] px-4 py-1.5 flex items-baseline justify-center gap-0.5 bg-gradient-to-br ${placeColor}`}>
              <span className="font-display text-3xl font-extrabold tabular-nums leading-none">
                {hud.racePlace}
              </span>
              <span className="font-display text-xs font-extrabold">{placeSuffix(hud.racePlace)}</span>
            </div>
            <div className="min-w-[116px] px-4 py-1.5 flex flex-col items-center justify-center bg-[#0a1224]">
              <span className="font-display text-2xl font-bold text-slate-100 tabular-nums leading-none tracking-wide">
                {clockStr}
              </span>
              <span className="text-[10px] font-bold tracking-[0.16em] text-sky-400 mt-0.5 tabular-nums">
                {isTraining ? `LAP ${hud.raceLap}` : `LAP ${hud.raceLap} / ${hud.raceTotalLaps}`}
              </span>
            </div>
            <div className="min-w-[92px] px-3.5 py-1.5 flex flex-col items-center justify-center bg-[#0d1730] border-l border-slate-700/70">
              <span
                className={`font-display text-xl font-extrabold tabular-nums leading-none ${
                  isTraining ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {isTraining ? hud.trainingObstaclesHit : hud.raceRingsHit}
              </span>
              <span className="text-[10px] font-bold tracking-[0.14em] text-slate-400 mt-0.5">
                {isTraining ? 'HITS' : 'RINGS'}
              </span>
            </div>
          </div>
        ) : isFreeplay ? (
          <div className="flex items-stretch rounded-xl overflow-hidden border border-emerald-400/40 bg-[#091020]/90 shadow-xl">
            <div className="min-w-[82px] px-4 py-1.5 flex flex-col items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-700">
              <span className="font-display text-2xl font-extrabold text-white tabular-nums leading-none">
                {hud.blueScore}
              </span>
              <span className="text-[9px] font-bold tracking-[0.16em] text-emerald-100 mt-0.5">
                GOALS
              </span>
            </div>
            <div className="min-w-[120px] px-4 py-1.5 flex flex-col items-center justify-center bg-[#0a1224]">
              <span className="font-display text-2xl font-bold text-slate-100 tabular-nums leading-none tracking-wide">
                {clockStr}
              </span>
              <span className="text-[10px] font-bold tracking-[0.14em] text-amber-300 mt-0.5">
                +1 / GOAL
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-stretch rounded-xl overflow-hidden border border-slate-500/35 bg-[#091020]/90 shadow-xl">
            <div className="min-w-[68px] px-4 py-1.5 flex items-center justify-center bg-gradient-to-br from-sky-500 to-blue-800">
              <span className="font-display text-3xl font-extrabold text-white tabular-nums leading-none">
                {hud.blueScore}
              </span>
            </div>
            <div className="min-w-[112px] px-4 py-1.5 flex flex-col items-center justify-center bg-[#0a1224]">
              <span className="font-display text-2xl font-bold text-slate-100 tabular-nums leading-none tracking-wide">
                {clockStr}
              </span>
              {hud.overtime && (
                <span className="text-[10px] font-bold tracking-[0.18em] text-amber-400 mt-0.5">
                  OVERTIME
                </span>
              )}
            </div>
            <div className="min-w-[68px] px-4 py-1.5 flex items-center justify-center bg-gradient-to-br from-orange-500 to-orange-800">
              <span className="font-display text-3xl font-extrabold text-white tabular-nums leading-none">
                {hud.orangeScore}
              </span>
            </div>
          </div>
        )}

        <div className="mt-1.5 text-[11px] font-semibold tracking-wider text-slate-200/85 drop-shadow flex items-center gap-1.5 whitespace-nowrap">
          <span>
            {isFreeplay
              ? 'FREEPLAY'
              : isTraining
                ? 'OBSTACLE RACE'
                : isRace
                  ? 'RING RACE'
                  : hud.mode.toUpperCase()}
          </span>
          <span aria-hidden="true">·</span>
          <span>{isFreeplay ? '∞ BOOST' : diffLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{mapName}</span>
        </div>

        {isRace && hud.raceInFlightZone && (
          <div className="mt-2 px-3.5 py-1 rounded-lg bg-[#091020]/90 border border-amber-400/60 text-xs font-display font-bold tracking-wider text-amber-300">
            AERIAL SECTION · HOLD BOOST &amp; STEER THROUGH RINGS
          </div>
        )}
      </div>

      {/* Top-Right Compact Actions */}
      <div className="absolute top-3.5 right-4 flex items-center gap-2 pointer-events-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#091020]/90 border border-amber-400/35 text-amber-300 font-display font-bold text-sm tabular-nums whitespace-nowrap shrink-0">
          <Coins className="w-4 h-4" />
          <span>{coins}</span>
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#091020]/90 hover:bg-slate-800 text-slate-200 border border-slate-600/50 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onPause}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#091020]/90 hover:bg-slate-800 text-slate-100 border border-slate-600/50 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          Settings (Esc)
        </button>
      </div>

      {/* Center Countdown / Goal / Lap Banner */}
      {hud.banner.visible && (
        <div className="absolute top-[33%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <div
            className="font-display text-6xl sm:text-7xl font-extrabold italic tracking-wider"
            style={{
              color: hud.banner.color,
              textShadow: '0 6px 28px rgba(0,0,0,0.85)',
            }}
          >
            {hud.banner.big}
          </div>
          {hud.banner.sub && (
            <div
              className="text-lg sm:text-xl font-bold text-slate-100 tracking-wide mt-1"
              style={{ textShadow: '0 2px 10px rgba(0,0,0,0.9)' }}
            >
              {hud.banner.sub}
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left Subtle Telemetry & Quick Hint */}
      <div className="absolute left-4 bottom-4 flex flex-col gap-1.5 pointer-events-auto">
        <div className="flex items-center gap-2">
          {!isTrack && (
            <button
              type="button"
              onClick={onToggleBallCam}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                hud.ballCam
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-[#091020]/85 border-slate-700 text-slate-300'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Ball Cam: {hud.ballCam ? 'On' : 'Off'}</span>
            </button>
          )}

          {isFreeplay && onResetBall && (
            <button
              type="button"
              onClick={onResetBall}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#091020]/85 hover:bg-slate-800 border border-slate-700 text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Ball</span>
            </button>
          )}

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap ${
              hud.padConnected
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : 'bg-[#091020]/85 border-slate-700 text-slate-400'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>{hud.padConnected ? hud.padName : 'No Controller'}</span>
          </div>
        </div>

        <div className="hidden sm:block text-[11px] font-medium text-slate-200/80 bg-[#091020]/75 border border-slate-700/50 px-2.5 py-1 rounded-md whitespace-nowrap">
          Drive {prettyKey(binds.throttle.key)}/{prettyKey(binds.brake.key)}/{prettyKey(binds.steerLeft.key)}/
          {prettyKey(binds.steerRight.key)}
          {!isTraining && (
            <>
              <span className="mx-1.5 text-slate-500">·</span>
              Jump/Flip {prettyKey(binds.jump.key)}
            </>
          )}
          <span className="mx-1.5 text-slate-500">·</span>
          {isTraining ? 'Boost' : 'Boost/Fly'} {prettyKey(binds.boost.key)}
          <span className="mx-1.5 text-slate-500">·</span>
          Drift {prettyKey(binds.drift.key)}
          {!isTraining && (
            <>
              <span className="mx-1.5 text-slate-500">·</span>
              Air Roll {prettyKey(binds.airRollLeft.key)}/{prettyKey(binds.airRollRight.key)}
            </>
          )}
          {!isTrack && (
            <>
              <span className="mx-1.5 text-slate-500">·</span>
              Cam {prettyKey(binds.ballCam.key)}
            </>
          )}
        </div>
      </div>

      {/* 3-Second Goal Replay Overlay with Live Ball Speed */}
      {isReplay && (
        <div className="fixed inset-x-0 bottom-5 flex flex-col items-center gap-2.5 pointer-events-auto px-4">
          <div className="flex flex-wrap items-center justify-center gap-4 rounded-2xl bg-[#091020]/92 border border-sky-400/50 px-5 py-3 shadow-2xl">
            <div className="flex flex-col items-start">
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-display font-extrabold tracking-[0.18em] ${
                    hud.replayScorer === 'orange'
                      ? 'text-orange-400'
                      : hud.replayScorer === 'blue'
                        ? isFreeplay
                          ? 'text-emerald-300'
                          : 'text-sky-300'
                        : 'text-sky-300'
                  }`}
                >
                  {isFreeplay
                    ? 'FREEPLAY REPLAY'
                    : hud.replayScorer === 'orange'
                      ? 'ORANGE GOAL REPLAY'
                      : 'BLUE GOAL REPLAY'}
                </span>
                <span className="text-[11px] font-bold text-slate-300 tabular-nums">
                  {hud.replayTimeLeft.toFixed(1)}s
                </span>
              </div>
              <div className="w-44 h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1.5">
                <div
                  className="h-full rounded-full bg-sky-400"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.replayTimeLeft / 3.0) * 100))}%`,
                    transition: 'width 50ms linear',
                  }}
                />
              </div>
            </div>

            <div className="h-9 w-px bg-slate-700/80 hidden sm:block" />

            <div className="flex items-center gap-5">
              <div className="flex flex-col items-center">
                <span className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300 tabular-nums leading-none">
                  {hud.replayBallSpeedKmh}
                </span>
                <span className="text-[10px] font-bold tracking-[0.14em] text-slate-400 mt-0.5">
                  BALL KM/H
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-display text-xl sm:text-2xl font-extrabold text-emerald-300 tabular-nums leading-none">
                  {hud.replayGoalSpeedKmh}
                </span>
                <span className="text-[10px] font-bold tracking-[0.14em] text-slate-400 mt-0.5">
                  SHOT KM/H
                </span>
              </div>
            </div>

            {onSkipReplay && (
              <button
                type="button"
                onClick={onSkipReplay}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600/70 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                Skip ({prettyKey(binds.jump.key)})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom-Right Flip Timer + Radial Boost Gauge + Speedometer */}
      {!isReplay && (
      <div className="absolute right-5 bottom-4 flex flex-col items-end gap-2">
        {!hud.grounded && (() => {
          const pct = hud.flipReady
            ? Math.max(0, Math.min(100, (hud.flipTimeLeft / Math.max(0.01, hud.flipMaxTime)) * 100))
            : 0;
          const barColor = !hud.flipReady
            ? 'bg-slate-600'
            : pct > 55
              ? 'bg-emerald-400'
              : pct > 25
                ? 'bg-amber-400'
                : 'bg-rose-500';
          return (
            <div className="w-[152px] rounded-lg bg-[#091020]/88 border border-slate-600/50 px-2.5 py-1.5 shadow-lg">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider mb-1">
                <span className={hud.flipReady ? 'text-emerald-300' : 'text-slate-400'}>
                  {hud.flipReady ? 'FLIP READY' : 'NO FLIP'}
                </span>
                <span className={`tabular-nums ${hud.flipReady ? 'text-white' : 'text-slate-500'}`}>
                  {hud.flipReady ? `${hud.flipTimeLeft.toFixed(1)}s` : '0.0s'}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor}`}
                  style={{ width: `${pct}%`, transition: 'width 45ms linear' }}
                />
              </div>
            </div>
          );
        })()}

        <div className="flex items-end gap-3">
        <div className="hidden sm:flex flex-col items-end pb-3">
          <span
            className={`font-display text-2xl font-bold tabular-nums leading-none ${
              hud.supersonic ? 'text-sky-300' : 'text-slate-100'
            }`}
            style={{ textShadow: '0 2px 8px rgba(0,0,0,0.75)' }}
          >
            {hud.speedKmh}
          </span>
          <span className="text-[10px] font-semibold tracking-widest text-slate-400 mt-0.5">
            {hud.supersonic ? 'SUPERSONIC' : 'KM/H'}
          </span>
        </div>

        <div className="relative w-[124px] h-[124px] flex items-center justify-center">
          <svg className="w-[124px] h-[124px] rotate-[135deg]" viewBox="0 0 112 112">
            <defs>
              <linearGradient id="arenaBoostGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#fde047" />
              </linearGradient>
            </defs>
            <circle
              cx="56"
              cy="56"
              r="44"
              fill="rgba(9, 16, 32, 0.85)"
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth="10"
              strokeDasharray={`${arcLen} ${circ}`}
              strokeLinecap="round"
            />
            <circle
              cx="56"
              cy="56"
              r="44"
              fill="none"
              stroke="url(#arenaBoostGrad)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 60ms linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
            <span className="font-display text-3xl font-extrabold text-amber-300 tabular-nums leading-none">
              {isFreeplay ? '∞' : hud.boost}
            </span>
            <span className="text-[10px] font-semibold tracking-[0.2em] text-slate-400 mt-1">
              BOOST
            </span>
          </div>
        </div>
        </div>
      </div>
      )}
    </div>
  );
}
