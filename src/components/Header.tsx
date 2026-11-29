import {
  LogIn,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { AppSection } from '../types/tournamentSystem';
import { resolvePublicAssetPath } from '../utils/router';

interface HeaderProps {
  activeSection: AppSection;
  lotteryView: 'builder' | 'results';
  hasDraw: boolean;
  isDrawing?: boolean;
  historyCount: number;
  matchesCount: number;
  knockoutCount: number;
  announcementsCount: number;
  isAdmin: boolean;
  adminUsername?: string;
  isLoadingCloud?: boolean;
  isSyncing?: boolean;
  onSelectSection: (section: AppSection) => void;
  onSelectLotteryView: (view: 'builder' | 'results') => void;
  onOpenHistory: () => void;
  onRefreshCloud: () => void;
  onOpenAdminLogin: () => void;
  onOpenAdminSettings: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'lottery', label: 'Lottery' },
  { id: 'fixture_generator', label: 'Fixture Generator' },
  { id: 'match_schedule', label: 'Match Schedule' },
  { id: 'points_table', label: 'Points Table' },
  { id: 'knockout_stage', label: 'Playoff & Knockout' },
  { id: 'tournament_results', label: 'Tournament Results' },
  { id: 'announcements', label: 'Announcements' },
];

export function Header({
  activeSection,
  lotteryView,
  hasDraw,
  isDrawing = false,
  historyCount,
  matchesCount,
  knockoutCount,
  announcementsCount,
  isAdmin,
  adminUsername,
  isLoadingCloud = false,
  isSyncing = false,
  onSelectSection,
  onSelectLotteryView,
  onOpenHistory,
  onRefreshCloud,
  onOpenAdminLogin,
  onOpenAdminSettings,
  onLogout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#05070E]/85 backdrop-blur-2xl">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('home')}
          className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0 shrink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-lg"
        >
          <span className="w-10 h-9 sm:w-11 sm:h-10 rounded-xl bg-white p-0.5 border border-[#D4AF37]/50 shadow-[0_4px_14px_-4px_rgba(212,175,55,0.35)] flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={resolvePublicAssetPath('/assets/aistudio/file_000000005f0481faa61dace43004da16_72f569ec.png')}
              alt="ECC LD Tournament Logo"
              className="w-full h-full object-contain"
            />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[13px] min-[380px]:text-sm sm:text-base font-semibold tracking-tight text-white truncate">
              <span className="sm:hidden">ECC Tournament</span>
              <span className="hidden sm:inline">ECC Sports Tournament Management</span>
            </div>
            <div className="text-[11px] text-slate-400 hidden sm:block truncate">
              Elite Control Community · Ghopkhali Sports Arena
            </div>
          </div>
        </button>

        {/* Quick Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {activeSection === 'lottery' && hasDraw && !isDrawing && (
            <button
              type="button"
              onClick={() =>
                onSelectLotteryView(lotteryView === 'results' ? 'builder' : 'results')
              }
              className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-[11px] sm:text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">
                {lotteryView === 'results' ? 'Setup' : 'Results'}
              </span>
              <span className="hidden sm:inline">
                {lotteryView === 'results' ? 'Lottery Setup' : 'Lottery Results'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-[11px] sm:text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <span className="sm:hidden">
              Draws{historyCount > 0 ? ` (${historyCount})` : ''}
            </span>
            <span className="hidden sm:inline">
              Saved Draws{historyCount > 0 ? ` (${historyCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={onRefreshCloud}
            disabled={isLoadingCloud || isSyncing}
            title="Refresh latest data from Google Sheets"
            aria-label="Refresh latest data from Google Sheets"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 transition-all active:scale-[0.98] disabled:opacity-40 shrink-0"
          >
            <RefreshCw
              size={14}
              className={isLoadingCloud || isSyncing ? 'animate-spin text-[#F5D76E]' : ''}
            />
          </button>

          {isAdmin ? (
            <>
              <span
                title={`Signed in as ${adminUsername || 'Admin'}`}
                className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-[11px] font-semibold text-emerald-300 whitespace-nowrap"
              >
                <ShieldCheck size={13} />
                <span>Admin</span>
              </span>

              <button
                type="button"
                onClick={onOpenAdminSettings}
                title="Tournament Settings & Sync"
                aria-label="Tournament Settings"
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 transition-all active:scale-[0.98] shrink-0"
              >
                <Settings size={14} />
              </button>

              <button
                type="button"
                onClick={onLogout}
                title="Sign out of Admin"
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:border-red-500/40 hover:text-red-300 text-[11px] sm:text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <LogOut size={13} />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#F5D76E] text-[11px] sm:text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <LogIn size={13} />
              <span className="sm:hidden">Admin</span>
              <span className="hidden sm:inline">Admin Login</span>
            </button>
          )}
        </div>
      </div>

      {/* Clean Single-Line Tournament System Navigation Strip */}
      <div className="border-t border-white/[0.06] bg-white/[0.015]">
        <nav
          aria-label="Tournament Navigation"
          className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-0.5 sm:gap-2 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            const countSuffix =
              item.id === 'match_schedule' && matchesCount > 0
                ? ` (${matchesCount})`
                : item.id === 'knockout_stage' && knockoutCount > 0
                ? ` (${knockoutCount})`
                : item.id === 'announcements' && announcementsCount > 0
                ? ` (${announcementsCount})`
                : '';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`px-2.5 sm:px-3 py-2 sm:py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#D4AF37] text-[#F5D76E]'
                    : 'border-transparent text-slate-400 hover:text-white'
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
