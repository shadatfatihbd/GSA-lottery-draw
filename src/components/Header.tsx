import { Trophy } from 'lucide-react';
import { AppSection } from '../types/tournamentSystem';

interface HeaderProps {
  activeSection: AppSection;
  lotteryView: 'builder' | 'results';
  hasDraw: boolean;
  historyCount: number;
  matchesCount: number;
  knockoutCount: number;
  onSelectSection: (section: AppSection) => void;
  onSelectLotteryView: (view: 'builder' | 'results') => void;
  onOpenHistory: () => void;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'lottery', label: 'Lottery' },
  { id: 'fixture_generator', label: 'Fixture Generator' },
  { id: 'match_schedule', label: 'Match Schedule' },
  { id: 'points_table', label: 'Points Table' },
  { id: 'knockout_stage', label: 'Playoff & Knockout' },
  { id: 'tournament_results', label: 'Tournament Results' },
];

export function Header({
  activeSection,
  lotteryView,
  hasDraw,
  historyCount,
  matchesCount,
  knockoutCount,
  onSelectSection,
  onSelectLotteryView,
  onOpenHistory,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#060911]/95 backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('lottery')}
          className="flex items-center gap-2.5 text-left min-w-0 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded"
        >
          <span className="px-2 py-0.5 rounded border border-[#D4AF37]/60 bg-[#D4AF37]/15 font-mono text-xs font-extrabold tracking-widest text-[#F5D76E] shrink-0">
            ECC
          </span>
          <Trophy size={16} className="text-[#D4AF37] shrink-0 hidden sm:block" />
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-bold tracking-tight text-white truncate">
              ECC Sports Tournament Management
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 hidden sm:block">
              Elite Control Community · Ghopkhali Sports Arena
            </div>
          </div>
        </button>

        {/* Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {activeSection === 'lottery' && hasDraw && (
            <button
              type="button"
              onClick={() =>
                onSelectLotteryView(lotteryView === 'results' ? 'builder' : 'results')
              }
              className="px-3 py-1.5 rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#F5D76E] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {lotteryView === 'results' ? 'Lottery Setup' : 'Lottery Results'}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            className="px-3 py-1.5 rounded-md border border-slate-700 bg-[#0B1220] hover:border-slate-500 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
          >
            Saved Draws{historyCount > 0 ? ` (${historyCount})` : ''}
          </button>
        </div>
      </div>

      {/* Clean Single-Line Tournament System Navigation Strip */}
      <div className="border-t border-slate-800/80 bg-[#080D17]">
        <nav
          aria-label="Tournament Navigation"
          className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            const countSuffix =
              item.id === 'match_schedule' && matchesCount > 0
                ? ` (${matchesCount})`
                : item.id === 'knockout_stage' && knockoutCount > 0
                ? ` (${knockoutCount})`
                : '';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`px-3 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#D4AF37] text-[#F5D76E]'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                {countSuffix}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
