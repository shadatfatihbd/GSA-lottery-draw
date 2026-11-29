import { CheckCircle2, CircleDot, Trophy } from 'lucide-react';
import { TournamentStageStep } from '../types/tournamentSystem';

interface TournamentStatusBarProps {
  steps: TournamentStageStep[];
  championName: string | null;
}

export function TournamentStatusBar({
  steps,
  championName,
}: TournamentStatusBarProps) {
  return (
    <section className="rounded-md border border-slate-800 bg-[#0B1220] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37]">
          ECC Tournament Progression Status
        </div>
        {championName ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5D76E]">
            <Trophy size={13} />
            <span>Champion: {championName}</span>
          </div>
        ) : (
          <span className="text-xs font-mono text-slate-400">Live Status Tracker</span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {steps.map((step) => {
          const isCompleted = step.state === 'completed';
          const isActive = step.state === 'active';
          return (
            <div
              key={step.id}
              className={`rounded border px-3 py-2.5 space-y-1 ${
                isCompleted
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/10'
                  : isActive
                  ? 'border-emerald-500/40 bg-emerald-500/5'
                  : 'border-slate-800 bg-[#080D17]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`text-[11px] font-bold truncate ${
                    isCompleted
                      ? 'text-[#F5D76E]'
                      : isActive
                      ? 'text-emerald-300'
                      : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
                {isCompleted ? (
                  <CheckCircle2 size={12} className="text-[#D4AF37] shrink-0" />
                ) : isActive ? (
                  <CircleDot size={12} className="text-emerald-400 shrink-0" />
                ) : null}
              </div>
              <div className="font-mono text-[10px] text-slate-300 truncate">
                {step.detail}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
