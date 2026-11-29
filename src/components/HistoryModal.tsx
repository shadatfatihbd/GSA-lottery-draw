import { FileText, FolderOpen, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { LotteryDraw } from '../types/tournament';
import { exportDrawToPng } from '../utils/imageExport';
import { exportDrawToPdf } from '../utils/pdfExport';

interface HistoryModalProps {
  open: boolean;
  history: LotteryDraw[];
  onClose: () => void;
  onOpenDraw: (draw: LotteryDraw) => void;
  onDeleteDraw: (id: string) => void;
}

export function HistoryModal({
  open,
  history,
  onClose,
  onOpenDraw,
  onDeleteDraw,
}: HistoryModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-md border border-slate-800 bg-[#0B1220] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 id="history-modal-title" className="font-display text-lg font-bold text-white">
              Saved Lottery Draws ({history.length})
            </h2>
            <p className="text-xs text-slate-400">
              Re-open or export previous lottery results stored in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved draws"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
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
                className="rounded-md border border-slate-800 bg-[#080D17] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    <FolderOpen size={13} />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportDrawToPdf(item)}
                    title="Download PDF"
                    aria-label="Download PDF"
                    className="p-1.5 rounded border border-slate-700 text-slate-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
                  >
                    <FileText size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => exportDrawToPng(item)}
                    title="Download Image"
                    aria-label="Download Image"
                    className="p-1.5 rounded border border-slate-700 text-slate-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
                  >
                    <ImageIcon size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDraw(item.id)}
                    title="Delete saved draw"
                    aria-label="Delete saved draw"
                    className="p-1.5 rounded border border-slate-700 text-slate-400 hover:border-red-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
