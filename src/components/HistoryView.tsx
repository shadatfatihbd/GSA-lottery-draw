import { useState } from 'react';
import {
  Copy,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { getDisplaySportName } from '../constants/sports';
import { LotteryDraw, TournamentConfig } from '../types/tournament';
import { exportDrawToPng } from '../utils/imageExport';
import { exportDrawToPdf } from '../utils/pdfExport';
import { ConfirmModal } from './ConfirmModal';

interface HistoryViewProps {
  history: LotteryDraw[];
  savedTournaments: TournamentConfig[];
  onOpenDraw: (draw: LotteryDraw) => void;
  onEditTournamentFromDraw: (draw: LotteryDraw) => void;
  onDuplicateTournament: (config: TournamentConfig) => void;
  onRerunLotteryFromDraw: (draw: LotteryDraw) => void;
  onDeleteHistoryItem: (drawId: string) => void;
  onClearHistory: () => void;
}

export function HistoryView({
  history,
  savedTournaments,
  onOpenDraw,
  onEditTournamentFromDraw,
  onDuplicateTournament,
  onRerunLotteryFromDraw,
  onDeleteHistoryItem,
  onClearHistory,
}: HistoryViewProps) {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Lottery History & Saved Setups
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Re-open past draws, export historical PDF or PNG posters, duplicate tournaments, or re-run draws.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-300 transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <Trash2 size={14} />
            <span>Clear All History</span>
          </button>
        )}
      </div>

      {/* Saved Lottery Draws */}
      <section className="space-y-4">
        <h3 className="font-display text-base font-semibold text-white">
          Completed Lottery Draws ({history.length})
        </h3>

        {history.length === 0 ? (
          <div className="rounded-md border border-slate-800 bg-[#0B1220] p-10 text-center text-sm text-slate-400">
            No lottery draws have been saved yet. Every generated draw is automatically stored here in Local Storage.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {history.map((draw) => {
              const snap = draw.tournamentSnapshot;
              const sportName = getDisplaySportName(snap);
              const totalPlayers = draw.teams.reduce((s, t) => s + t.players.length, 0);

              return (
                <article
                  key={draw.id}
                  className="rounded-md border border-slate-800 bg-[#0B1220] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#D4AF37] font-mono">
                      <span>{draw.drawCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-400">
                        {new Date(draw.createdAt).toLocaleString()}
                      </span>
                      {draw.locked && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Lock size={11} /> Locked
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="font-display text-lg font-bold text-white truncate">
                      {snap.name}
                    </h4>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                      <span>{sportName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{snap.season}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {draw.teams.length} Teams × {snap.playersPerTeam} Players ({totalPlayers} assigned)
                      </span>
                      {draw.reservePlayers.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{draw.reservePlayers.length} Reserve</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenDraw(draw)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <FolderOpen size={14} />
                      <span>Open Results</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRerunLotteryFromDraw(draw)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                    >
                      <RefreshCw size={13} />
                      <span>Re-run</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditTournamentFromDraw(draw)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                    >
                      <SlidersHorizontal size={13} />
                      <span>Edit Setup</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateTournament(snap)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                    >
                      <Copy size={13} />
                      <span>Duplicate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportDrawToPdf(draw)}
                      title="Export PDF"
                      aria-label="Export PDF"
                      className="p-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37] text-slate-300 hover:text-[#D4AF37] transition-colors"
                    >
                      <FileText size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => exportDrawToPng(draw)}
                      title="Export PNG"
                      aria-label="Export PNG"
                      className="p-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37] text-slate-300 hover:text-[#D4AF37] transition-colors"
                    >
                      <ImageIcon size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHistoryItem(draw.id)}
                      title="Delete History Entry"
                      aria-label="Delete History Entry"
                      className="p-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-red-500 text-slate-400 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Tournament Templates */}
      {savedTournaments.length > 0 && (
        <section className="space-y-4">
          <h3 className="font-display text-base font-semibold text-white">
            Saved Tournament Templates ({savedTournaments.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedTournaments.map((t) => (
              <div
                key={t.id}
                className="rounded-md border border-slate-800 bg-[#0B1220] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="font-display text-base font-semibold text-white truncate">
                    {t.name}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {getDisplaySportName(t)} · {t.totalTeams} Teams × {t.playersPerTeam} Players
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDuplicateTournament(t)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors"
                >
                  <Copy size={13} />
                  <span>Duplicate & Use Setup</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear All Lottery History?"
        description="This will permanently delete all saved historical lottery draws from your browser storage."
        confirmLabel="Clear History"
        destructive
        onConfirm={() => {
          onClearHistory();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
