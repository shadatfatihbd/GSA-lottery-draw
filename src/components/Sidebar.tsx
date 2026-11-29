import {
  Award,
  Download,
  History,
  LayoutDashboard,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { NavSection } from '../types/tournament';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  playerCount: number;
  hasActiveDraw: boolean;
  historyCount: number;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}

export function Sidebar({
  activeSection,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  playerCount,
  hasActiveDraw,
  historyCount,
}: SidebarProps) {
  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'setup', label: 'Tournament Setup', icon: SlidersHorizontal },
    { id: 'players', label: 'Players', icon: Users, badge: String(playerCount) },
    { id: 'lottery', label: 'Lottery', icon: Shuffle },
    { id: 'results', label: 'Team Results', icon: Award, badge: hasActiveDraw ? 'Ready' : undefined },
    { id: 'history', label: 'History', icon: History, badge: historyCount > 0 ? String(historyCount) : undefined },
    { id: 'export', label: 'Export Center', icon: Download },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#090E1A] border-r border-slate-800/90">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/90">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#D4AF37]/12 border border-[#D4AF37]/40 text-[#D4AF37]">
            <Trophy size={18} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white truncate">
              Sports Lottery
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Ghopkhali Sports Arena
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                isActive
                  ? 'bg-[#D4AF37]/14 text-[#F5D76E] border border-[#D4AF37]/35'
                  : 'text-slate-300 border border-transparent hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  size={17}
                  strokeWidth={isActive ? 2.2 : 1.8}
                  className={isActive ? 'text-[#D4AF37] shrink-0' : 'text-slate-400 shrink-0'}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`font-mono text-xs tabular-nums ml-2 shrink-0 ${
                    isActive ? 'text-[#F5D76E]' : 'text-slate-500'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Attribution Block */}
      <div className="px-5 py-4 border-t border-slate-800/90 text-xs text-slate-400 space-y-1">
        <div className="font-medium text-slate-200 truncate">Ghopkhali Sports Arena</div>
        <div className="text-[11px] text-slate-500 truncate">Developed by Shadat Fatih</div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
