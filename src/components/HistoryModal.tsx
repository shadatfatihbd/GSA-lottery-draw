import { FileText, FolderOpen, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { LotteryDraw } from '../types/tournament';
import { exportDrawToPng } from '../utils/imageExport';
import { exportDrawToPdf } from '../utils/pdfExport';

interface HistoryModalProps {
  open: boolean;
  history: LotteryDraw[];
  isAdmin?: boolean;
  onClose: () => void;
  onOpenDraw: (draw: LotteryDraw) => void;
  onDeleteDraw: (id: string) => void;
}

export function HistoryModal({
  open,
  history,
  isAdmin = false,
  onClose,
  onOpenDraw,
  onDeleteDraw,
}: HistoryModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
    >
      <div className="apple-glass w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl overflow-hidden animate-page-enter">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div>
            <h2 id="history-modal-title" className="font-display text-lg font-semibold text-white">
              Saved Lottery Draws ({history.length})
            </h2>
            <p className="text-xs text-slate-400">
              Re-open or export published lottery draw results.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved draws"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {history.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No saved draws yet. Run a lottery to automatically store results here.
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="apple-subcard rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#D4AF37]">
                    <span>{item.drawCode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-400">{item.dateFormatted}</span>
                  </div>
                  <div className="font-display text-base font-semibold text-white truncate">
                    {item.tournamentName}
                  </div>
                  <div className="text-xs text-slate-400">
                    {item.sportName} · {item.totalPlayers} Players · {item.totalTeams} Teams (
                    {item.playersPerTeam}/team)
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenDraw(item);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
                  >
                    <FolderOpen size={13} />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportDrawToPdf(item)}
                    title="Download PDF"
                    aria-label="Download PDF"
                    className="p-2 rounded-xl border border-white/10 text-slate-300 hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-colors"
                  >
                    <FileText size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => exportDrawToPng(item)}
                    title="Download Image"
                    aria-label="Download Image"
                    className="p-2 rounded-xl border border-white/10 text-slate-300 hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-colors"
                  >
                    <ImageIcon size={14} />
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteDraw(item.id)}
                      title="Delete saved draw"
                      aria-label="Delete saved draw"
                      className="p-2 rounded-xl border border-white/10 text-slate-400 hover:border-red-500/50 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
