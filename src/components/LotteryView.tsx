import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Lock,
  RotateCcw,
  Shuffle,
  Unlock,
  Users,
} from 'lucide-react';
import { getDisplaySportName } from '../constants/sports';
import {
  AppSettings,
  CapacityReport,
  ExtraPlayersStrategy,
  LotteryDraw,
  Player,
  TournamentConfig,
} from '../types/tournament';
import {
  LotteryExecutionOptions,
  executeLotteryDraw,
  shuffleArray,
} from '../utils/lotteryEngine';
import { ConfirmModal } from './ConfirmModal';

interface LotteryViewProps {
  tournament: TournamentConfig;
  players: Player[];
  capacity: CapacityReport;
  activeDraw: LotteryDraw | null;
  settings: AppSettings;
  onUpdateStrategy: (strategy: ExtraPlayersStrategy) => void;
  onDrawGenerated: (draw: LotteryDraw) => void;
  onToggleLock: () => void;
  onResetDraw: () => void;
  onViewResults: () => void;
  onNavigatePlayers: () => void;
}

export function LotteryView({
  tournament,
  players,
  capacity,
  activeDraw,
  settings,
  onUpdateStrategy,
  onDrawGenerated,
  onToggleLock,
  onResetDraw,
  onViewResults,
  onNavigatePlayers,
}: LotteryViewProps) {
  const [randomizeTeamNames, setRandomizeTeamNames] = useState(false);
  const [randomizeColors, setRandomizeColors] = useState(true);
  const [randomizeLogos, setRandomizeLogos] = useState(true);
  const [randomizeCaptains, setRandomizeCaptains] = useState(true);
  const [startRevealed, setStartRevealed] = useState(true);

  const [isDrawing, setIsDrawing] = useState(false);
  const [stagePreviewName, setStagePreviewName] = useState('');
  const [stagePreviewTeam, setStagePreviewTeam] = useState('');
  const [stageProgress, setStageProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmRedrawOpen, setConfirmRedrawOpen] = useState(false);

  const eligiblePlayers = players.filter((p) => !p.excluded);

  useEffect(() => {
    return () => {
      // Cleanup handled inside runDrawAnimation
    };
  }, []);

  const performDraw = () => {
    setErrorMsg(null);
    const options: LotteryExecutionOptions = {
      randomizeTeamNames,
      randomizeColors,
      randomizeLogos,
      randomizeCaptains,
      extraStrategy: tournament.extraStrategy,
      startRevealed,
    };

    const { draw, error } = executeLotteryDraw(tournament, players, options);
    if (error || !draw) {
      setErrorMsg(error || 'Unable to generate lottery.');
      return;
    }

    if (settings.animationSpeed === 'instant') {
      onDrawGenerated(draw);
      onViewResults();
      return;
    }

    setIsDrawing(true);
    setStageProgress(0);
    const durationMs = settings.animationSpeed === 'fast' ? 950 : 1900;
    const stepMs = 80;
    const totalSteps = Math.max(8, Math.floor(durationMs / stepMs));
    let step = 0;

    const previewPool = shuffleArray(eligiblePlayers);
    const teamNamesPool = draw.teams.map((t) => t.name);

    const timer = window.setInterval(() => {
      step++;
      const p = previewPool[step % previewPool.length];
      const tn = teamNamesPool[step % teamNamesPool.length];
      setStagePreviewName(p ? p.name : 'Shuffling...');
      setStagePreviewTeam(tn || 'Allocating...');
      setStageProgress(Math.min(100, Math.round((step / totalSteps) * 100)));

      if (step >= totalSteps) {
        window.clearInterval(timer);
        setIsDrawing(false);
        onDrawGenerated(draw);
        onViewResults();
      }
    }, stepMs);
  };

  const handleTriggerGenerate = () => {
    if (activeDraw?.locked) {
      setErrorMsg('Current draw is locked. Unlock it first before running a re-draw.');
      return;
    }
    if (activeDraw && settings.confirmBeforeRedraw) {
      setConfirmRedrawOpen(true);
      return;
    }
    performDraw();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Automatic Lottery Engine</h2>
          <p className="mt-1 text-sm text-slate-400">
            Cryptographic Fisher-Yates shuffle with zero duplicate assignments and captain selection.
          </p>
        </div>

        {activeDraw && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleLock}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                activeDraw.locked
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F5D76E]'
                  : 'border-slate-700 bg-[#0B1220] text-slate-200 hover:border-slate-600'
              }`}
            >
              {activeDraw.locked ? <Lock size={14} /> : <Unlock size={14} />}
              <span>{activeDraw.locked ? 'Unlock Draw' : 'Lock Draw'}</span>
            </button>
            <button
              type="button"
              onClick={onViewResults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-700 bg-[#0B1220] hover:border-[#D4AF37]/50 text-xs font-medium text-white transition-colors whitespace-nowrap"
            >
              <Award size={14} className="text-[#D4AF37]" />
              <span>View Results</span>
            </button>
          </div>
        )}
      </div>

      {/* Draw Configuration & Validation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Lottery Controls */}
        <section className="lg:col-span-7 rounded-md border border-slate-800 bg-[#0B1220] p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-display text-base font-semibold text-white">
              Draw Parameters & Randomization
            </h3>
            <span className="font-mono text-xs text-slate-400">
              {getDisplaySportName(tournament)}
            </span>
          </div>

          {/* Toggle Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                label: 'Randomize Captain Selection',
                desc: 'Assign one random captain per team',
                checked: randomizeCaptains,
                onChange: setRandomizeCaptains,
              },
              {
                label: 'Randomize Team Colors',
                desc: 'Shuffle official tournament swatch colors',
                checked: randomizeColors,
                onChange: setRandomizeColors,
              },
              {
                label: 'Randomize Team Emblems',
                desc: 'Assign unique shield & crown emblems',
                checked: randomizeLogos,
                onChange: setRandomizeLogos,
              },
              {
                label: 'Shuffle Team Name Order',
                desc: 'Randomize team names across draw slots',
                checked: randomizeTeamNames,
                onChange: setRandomizeTeamNames,
              },
              {
                label: 'Reveal All Teams Immediately',
                desc: 'Uncheck to reveal teams one-by-one on results',
                checked: startRevealed,
                onChange: setStartRevealed,
              },
            ].map((opt) => (
              <label
                key={opt.label}
                className="flex items-start gap-3 rounded-md border border-slate-800 bg-[#080D17] p-3.5 cursor-pointer hover:border-slate-700 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => opt.onChange(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 accent-[#D4AF37]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">{opt.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                </div>
              </label>
            ))}
          </div>

          {/* Surplus Policy */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Extra / Leftover Players Handling
            </label>
            <select
              value={tournament.extraStrategy}
              onChange={(e) => onUpdateStrategy(e.target.value as ExtraPlayersStrategy)}
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="reserve">Keep extra players as official Reserve Players</option>
              <option value="exclude">Exclude extra players from this draw</option>
              <option value="extra_team">Assign extra players to an additional team</option>
              <option value="adjust_size">Adjust team size automatically (2–11 limit)</option>
            </select>
          </div>

          {errorMsg && (
            <div className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300 flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Primary Draw Trigger */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={!capacity.canGenerate || isDrawing || Boolean(activeDraw?.locked)}
              onClick={handleTriggerGenerate}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] disabled:opacity-40 disabled:cursor-not-allowed text-[#060911] text-sm font-bold transition-colors whitespace-nowrap"
            >
              <Shuffle size={17} strokeWidth={2.3} />
              <span>
                {isDrawing
                  ? 'Executing Official Draw...'
                  : activeDraw
                  ? 'Re-Draw Lottery'
                  : 'Generate Official Lottery'}
              </span>
            </button>

            {activeDraw && !activeDraw.locked && (
              <button
                type="button"
                onClick={onResetDraw}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-md border border-slate-700 bg-[#080D17] hover:border-red-500/40 hover:text-red-300 text-sm font-medium text-slate-300 transition-colors whitespace-nowrap"
              >
                <RotateCcw size={15} />
                <span>Reset Draw</span>
              </button>
            )}
          </div>
        </section>

        {/* Right: Live Stage & Pre-Draw Validation */}
        <section className="lg:col-span-5 rounded-md border border-slate-800 bg-[#0B1220] p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h3 className="font-display text-base font-semibold text-white border-b border-slate-800 pb-3">
              Pre-Draw Validation & Stage
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-800/70">
                <span className="text-slate-400">Tournament Structure</span>
                <span className="font-mono text-white tabular-nums">
                  {tournament.totalTeams} Teams × {tournament.playersPerTeam} Players
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-800/70">
                <span className="text-slate-400">Required Players</span>
                <span className="font-mono text-[#F5D76E] tabular-nums">
                  {capacity.requiredPlayers}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-800/70">
                <span className="text-slate-400">Eligible Registered</span>
                <span className="font-mono text-white tabular-nums">{capacity.eligibleCount}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-800/70">
                <span className="text-slate-400">Effective Draw Output</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {capacity.effectiveTeams} Teams × {capacity.effectiveTeamSize} Max
                </span>
              </div>
            </div>

            {capacity.warnings.length > 0 && (
              <div
                className={`rounded-md border p-3.5 text-xs leading-relaxed ${
                  capacity.canGenerate
                    ? 'border-slate-700 bg-[#080D17] text-slate-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    size={15}
                    className={`shrink-0 mt-0.5 ${
                      capacity.canGenerate ? 'text-[#D4AF37]' : 'text-amber-400'
                    }`}
                  />
                  <div className="space-y-1">
                    {capacity.warnings.map((w, idx) => (
                      <p key={idx}>{w}</p>
                    ))}
                    {!capacity.canGenerate && (
                      <button
                        type="button"
                        onClick={onNavigatePlayers}
                        className="mt-2 inline-flex items-center gap-1.5 font-semibold text-[#F5D76E] underline"
                      >
                        <Users size={13} />
                        <span>Add Players Now</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Animated Lottery Stage Box */}
          <div className="rounded-md border border-slate-800 bg-[#070B14] p-5 text-center space-y-3">
            {isDrawing ? (
              <motion.div
                initial={{ opacity: 0.6, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.15 }}
                className="space-y-3"
              >
                <div className="font-mono text-[11px] tracking-widest uppercase text-[#D4AF37]">
                  Allocating Squads · {stageProgress}%
                </div>
                <div className="font-display text-2xl font-bold text-white truncate">
                  {stagePreviewName}
                </div>
                <div className="text-xs text-slate-400">
                  Assigning to <span className="text-[#F5D76E] font-medium">{stagePreviewTeam}</span>
                </div>
                <div className="h-1.5 w-full rounded-sm bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-[#D4AF37] transition-all duration-75"
                    style={{ width: `${stageProgress}%` }}
                  />
                </div>
              </motion.div>
            ) : capacity.canGenerate ? (
              <div className="space-y-2 py-2">
                <CheckCircle2 size={24} className="mx-auto text-emerald-400" />
                <div className="font-display text-sm font-semibold text-white">
                  Lottery Engine Verified & Ready
                </div>
                <p className="text-xs text-slate-400">
                  {capacity.eligibleCount} players verified with zero duplicate slots.
                </p>
              </div>
            ) : (
              <div className="space-y-2 py-2">
                <Users size={24} className="mx-auto text-amber-400" />
                <div className="font-display text-sm font-semibold text-white">
                  Awaiting Required Players
                </div>
                <p className="text-xs text-slate-400">
                  Need {capacity.shortfall} more eligible player
                  {capacity.shortfall === 1 ? '' : 's'} to unlock the draw.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      <ConfirmModal
        open={confirmRedrawOpen}
        title="Re-Draw Official Lottery?"
        description="Running a new draw will replace the current team allocations with a fresh random shuffle."
        confirmLabel="Run Re-Draw"
        onConfirm={() => {
          setConfirmRedrawOpen(false);
          performDraw();
        }}
        onCancel={() => setConfirmRedrawOpen(false)}
      />
    </div>
  );
}
