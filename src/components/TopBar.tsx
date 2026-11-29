import { Menu, Shuffle } from 'lucide-react';
import { getDisplaySportName } from '../constants/sports';
import { NavSection, TournamentConfig } from '../types/tournament';

interface TopBarProps {
  activeSection: NavSection;
  tournament: TournamentConfig;
  onOpenMobileMenu: () => void;
  onQuickNavigateLottery: () => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  setup: 'Tournament Setup',
  players: 'Player Management',
  lottery: 'Automatic Lottery Engine',
  results: 'Team Results',
  history: 'Lottery History',
  export: 'Export & Share Center',
  settings: 'Settings',
};

export function TopBar({
  activeSection,
  tournament,
  onOpenMobileMenu,
  onQuickNavigateLottery,
}: TopBarProps) {
  const sportName = getDisplaySportName(tournament);

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#060911]/95 backdrop-blur-sm border-b border-slate-800/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: Mobile Menu + Breadcrumb Context */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-800 bg-[#0C121E] text-slate-200 hover:border-slate-700 hover:text-white transition-colors"
        >
          <Menu size={18} />
        </button>

        <div className="flex items-center gap-2 min-w-0 text-sm">
          <span className="hidden sm:inline font-medium text-slate-400 truncate max-w-[200px]">
            {tournament.name}
          </span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-semibold text-white truncate">
            {SECTION_TITLES[activeSection]}
          </h1>
          <span className="hidden md:inline text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap">
            {sportName}
          </span>
        </div>
      </div>

      {/* Right: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onQuickNavigateLottery}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Shuffle size={15} strokeWidth={2.2} />
          <span>Run Lottery</span>
        </button>
      </div>
    </header>
  );
}
