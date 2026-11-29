import { Trophy } from 'lucide-react';

interface HeaderProps {
  activeView: 'builder' | 'results';
  hasDraw: boolean;
  historyCount: number;
  onSelectView: (view: 'builder' | 'results') => void;
  onOpenHistory: () => void;
  onPrimaryAction: () => void;
}

export function Header({
  activeView,
  hasDraw,
  historyCount,
  onSelectView,
  onOpenHistory,
  onPrimaryAction,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#060911]/95 backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('builder')}
          className="flex items-center gap-2.5 text-left min-w-0 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded"
        >
          <Trophy size={18} className="text-[#D4AF37] shrink-0" />
          <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white truncate">
            Automatic Sports Lottery Generator
          </span>
        </button>

        {/* Zone 2: Concise single-line text navigation */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => onSelectView('builder')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
              activeView === 'builder'
                ? 'text-[#F5D76E] border-[#D4AF37]'
                : 'text-slate-300 border-transparent hover:text-white'
            }`}
          >
            Lottery Setup
          </button>

          {hasDraw && (
            <button
              type="button"
              onClick={() => onSelectView('results')}
              className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                activeView === 'results'
                  ? 'text-[#F5D76E] border-[#D4AF37]'
                  : 'text-slate-300 border-transparent hover:text-white'
              }`}
            >
              Lottery Results
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            className="whitespace-nowrap shrink-0 text-slate-300 hover:text-white transition-colors py-1 border-b-2 border-transparent"
          >
            Saved Draws{historyCount > 0 ? ` (${historyCount})` : ''}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-2 shrink-0">
          {hasDraw && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="md:hidden px-3 py-2 rounded-md border border-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
            >
              Saved ({historyCount})
            </button>
          )}
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
          >
            {activeView === 'results' ? 'Edit & New Draw' : hasDraw ? 'View Results' : 'Run Lottery'}
          </button>
        </div>
      </div>
    </header>
  );
}
