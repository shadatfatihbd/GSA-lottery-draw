import { useEffect, useMemo, useState } from 'react';
import { FastForward, Shuffle, Users } from 'lucide-react';
import { LotteryDraw } from '../types/tournament';

interface LotteryDrawStageProps {
  draw: LotteryDraw;
  onComplete: () => void;
  onSkip: () => void;
}

type AnimationPhase = 'countdown' | 'shuffling' | 'locking';

const COUNTDOWN_STEPS = ['3', '2', '1', 'DRAW'] as const;

export function LotteryDrawStage({
  draw,
  onComplete,
  onSkip,
}: LotteryDrawStageProps) {
  const [phase, setPhase] = useState<AnimationPhase>('countdown');
  const [countdownIdx, setCountdownIdx] = useState(0);
  const [tickIndex, setTickIndex] = useState(0);
  const [revealedTeamCount, setRevealedTeamCount] = useState(0);

  const playerPool = useMemo(() => {
    const names = [
      ...draw.teams.flatMap((t) => t.players.map((p) => p.name)),
      ...draw.reservePlayers.map((p) => p.name),
    ];
    return names.length > 0 ? names : ['Player 1', 'Player 2'];
  }, [draw]);

  useEffect(() => {
    const timers: number[] = [];

    COUNTDOWN_STEPS.forEach((_, idx) => {
      if (idx > 0) {
        timers.push(
          window.setTimeout(() => {
            setCountdownIdx(idx);
          }, idx * 540)
        );
      }
    });

    const shuffleStartMs = COUNTDOWN_STEPS.length * 540;

    timers.push(
      window.setTimeout(() => {
        setPhase('shuffling');
      }, shuffleStartMs)
    );

    const lockStartMs = shuffleStartMs + 2000;
    timers.push(
      window.setTimeout(() => {
        setPhase('locking');
      }, lockStartMs)
    );

    const previewCount = Math.min(draw.teams.length, 6);
    for (let i = 1; i <= previewCount; i++) {
      timers.push(
        window.setTimeout(() => {
          setRevealedTeamCount(i);
        }, lockStartMs + i * 130)
      );
    }

    const finishMs = lockStartMs + previewCount * 130 + 380;
    timers.push(
      window.setTimeout(() => {
        onComplete();
      }, finishMs)
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [draw, onComplete]);

  useEffect(() => {
    if (phase !== 'shuffling') return;
    const interval = window.setInterval(() => {
      setTickIndex((prev) => prev + 1);
    }, 85);
    return () => window.clearInterval(interval);
  }, [phase]);

  const laneNames = useMemo(() => {
    const len = playerPool.length;
    return [0, 1, 2].map((lane) => {
      const idx = (tickIndex * 3 + lane * 7) % len;
      const nextIdx = (idx + 1) % len;
      const prevIdx = (idx - 1 + len) % len;
      return {
        prev: playerPool[prevIdx],
        curr: playerPool[idx],
        next: playerPool[nextIdx],
      };
    });
  }, [playerPool, tickIndex]);

  const currentCountdownLabel = COUNTDOWN_STEPS[countdownIdx];

  return (
    <section
      aria-live="polite"
      className="apple-glass-gold rounded-2xl p-4 sm:p-8 lg:p-10 space-y-6 sm:space-y-8 animate-page-enter"
    >
      {/* Top Status & Skip Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 border-b border-white/[0.08] pb-4 sm:pb-5">
        <div className="space-y-1 min-w-0">
          <div className="text-xs font-medium text-[#D4AF37] truncate">
            {draw.tournamentName} · {draw.sportName}
          </div>
          <h1 className="font-display text-lg sm:text-2xl font-bold text-white flex items-center gap-2.5">
            <Shuffle size={18} className="text-[#F5D76E] animate-spin shrink-0" />
            <span>
              {phase === 'countdown'
                ? 'Drawing...'
                : phase === 'shuffling'
                ? 'Shuffling Players...'
                : 'Locking Teams...'}
            </span>
          </h1>
          <p className="text-xs text-slate-400">
            Assigning {draw.totalPlayers} players fairly into {draw.totalTeams} teams ({draw.playersPerTeam} players/team)
          </p>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white transition-all active:scale-[0.98] whitespace-nowrap self-stretch sm:self-auto"
        >
          <FastForward size={14} className="text-[#F5D76E]" />
          <span>Skip Animation</span>
        </button>
      </div>

      {/* Interactive Stage Body */}
      {phase === 'countdown' && (
        <div className="py-10 sm:py-16 flex flex-col items-center justify-center text-center space-y-3 sm:space-y-4">
          <div className="text-xs uppercase tracking-widest text-slate-400 font-medium">
            Official ECC Random Draw
          </div>
          <div
            key={currentCountdownLabel}
            className={`animate-countdown-pop font-display font-extrabold tracking-tight select-none ${
              currentCountdownLabel === 'DRAW'
                ? 'text-5xl sm:text-7xl text-[#F5D76E]'
                : 'text-6xl sm:text-8xl text-white tabular-nums'
            }`}
          >
            {currentCountdownLabel}
          </div>
          <div className="text-xs sm:text-sm text-slate-400">
            Preparing randomized pool of {draw.totalPlayers} players...
          </div>
        </div>
      )}

      {phase === 'shuffling' && (
        <div className="space-y-5 py-2 sm:py-4">
          <div className="text-center space-y-1">
            <div className="text-xs font-medium text-[#F5D76E]">
              Live Player Shuffle Sequence
            </div>
            <div className="text-xs text-slate-400">
              Cycling verified participants before final team assignment
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {laneNames.map((lane, i) => (
              <div
                key={i}
                className="apple-subcard rounded-2xl p-3.5 sm:p-4 overflow-hidden text-center space-y-1.5 relative"
              >
                <div className="text-[11px] font-mono text-slate-500">
                  Slot {String(i + 1).padStart(2, '0')}
                </div>
                <div className="space-y-1.5 py-1.5 animate-slot-tick">
                  <div className="text-xs text-slate-500 truncate opacity-60">
                    {lane.prev}
                  </div>
                  <div className="text-sm sm:text-lg font-bold text-[#F5D76E] truncate px-2 py-1.5 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/25">
                    {lane.curr}
                  </div>
                  <div className="text-xs text-slate-500 truncate opacity-60">
                    {lane.next}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === 'locking' && (
        <div className="space-y-4 sm:space-y-5 py-2">
          <div className="flex items-center justify-between text-xs text-slate-300 gap-2">
            <span className="inline-flex items-center gap-2 font-medium text-[#F5D76E] truncate">
              <Users size={14} className="shrink-0" />
              <span className="truncate">Assigning players into {draw.totalTeams} teams...</span>
            </span>
            <span className="font-mono text-slate-400 tabular-nums shrink-0">
              {Math.min(revealedTeamCount, draw.teams.length)} / {draw.teams.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {draw.teams.slice(0, Math.min(draw.teams.length, 6)).map((team, idx) => {
              const visible = idx < revealedTeamCount;
              return (
                <div
                  key={team.id}
                  className={`apple-subcard rounded-2xl p-3.5 sm:p-4 transition-all duration-300 ${
                    visible
                      ? 'opacity-100 translate-y-0 border-[#D4AF37]/30'
                      : 'opacity-25 translate-y-2'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.07] pb-2 mb-2">
                    <span className="font-display text-sm font-bold text-[#F5D76E] truncate">
                      {team.name}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {team.players.length}p
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-slate-200">
                    {team.players.slice(0, 3).map((p) => (
                      <div key={p.id} className="truncate">
                        {visible ? p.name : '••••••••'}
                      </div>
                    ))}
                    {team.players.length > 3 && (
                      <div className="text-[11px] text-slate-500">
                        +{team.players.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
