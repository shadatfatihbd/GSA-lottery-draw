import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  Building2,
  Calendar,
  ChevronDown,
  ChevronUp,
  Compass,
  Edit3,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Pin,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { Announcement, AppSection, BoardMember } from '../types/tournamentSystem';
import { HomeScrollTarget, resolvePublicAssetPath } from '../utils/router';

interface HomePageProps {
  boardMembers: BoardMember[];
  announcements: Announcement[];
  isAdmin: boolean;
  adminUsername?: string;
  isLoadingCloud: boolean;
  cloudError: string | null;
  initialScrollTarget?: HomeScrollTarget | null;
  onSelectHomeTarget?: (target: HomeScrollTarget) => void;
  onNavigateSection: (section: AppSection) => void;
  onRefreshCloud: () => void;
  onOpenAdminLogin: () => void;
  onOpenBoardManager: (focusSlot?: number) => void;
  onOpenAdminSettings: () => void;
  onLogout: () => void;
}

type BoardFilter = 'all' | 'executive' | 'operations' | 'directors' | 'reserved';

function getMemberInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'EC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatNoticeDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function classifyBoardMember(member: BoardMember): BoardFilter {
  if (member.isReserved) return 'reserved';
  const des = member.designation.toLowerCase();
  if (
    des.includes('president') ||
    des.includes('chief executive') ||
    des.includes('finance')
  ) {
    return 'executive';
  }
  if (des.includes('operations') || des.includes('corporate') || des.includes('digital')) {
    return 'operations';
  }
  return 'directors';
}

function MemberPortrait({
  member,
  isExecutive = false,
}: {
  member: BoardMember;
  isExecutive?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [member.photoUrl]);

  const resolvedUrl = resolvePublicAssetPath(member.photoUrl);
  const hasValidPhoto = Boolean(resolvedUrl && resolvedUrl.trim()) && !imgFailed;
  const initials = getMemberInitials(member.name);

  if (hasValidPhoto) {
    return (
      <img
        src={resolvedUrl}
        alt={`${member.name} — ${member.designation}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center relative overflow-hidden ${
        member.isReserved
          ? 'bg-gradient-to-b from-slate-50 via-slate-50 to-slate-100'
          : 'bg-gradient-to-br from-[#F7FAFF] via-white to-[#EDF3FC]'
      }`}
    >
      {/* Subtle architectural concentric Navy & Gold seal frame */}
      <div
        aria-hidden="true"
        className={`relative flex items-center justify-center rounded-full border ${
          isExecutive ? 'w-28 h-28' : 'w-24 h-24'
        } ${
          member.isReserved
            ? 'border-slate-200 bg-white/90'
            : 'border-[#0A192F]/15 bg-white shadow-[0_8px_24px_-12px_rgba(10,25,47,0.22)]'
        }`}
      >
        {!member.isReserved && (
          <span
            aria-hidden="true"
            className="absolute inset-1.5 rounded-full border border-[#C89B2B]/45"
          />
        )}
        {member.isReserved ? (
          <UserRound size={32} strokeWidth={1.35} className="text-slate-400" />
        ) : (
          <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A192F]">
            {initials}
          </span>
        )}
      </div>
      <span
        className={`mt-3 text-[10px] font-semibold uppercase tracking-[0.18em] ${
          member.isReserved ? 'text-slate-400' : 'text-[#9E7718]'
        }`}
      >
        {member.isReserved ? 'Reserved Seat' : 'Official Member'}
      </span>
    </div>
  );
}

export function HomePage({
  boardMembers,
  announcements,
  isAdmin,
  adminUsername,
  isLoadingCloud,
  cloudError,
  initialScrollTarget = null,
  onSelectHomeTarget,
  onNavigateSection,
  onRefreshCloud,
  onOpenAdminLogin,
  onOpenBoardManager,
  onOpenAdminSettings,
  onLogout,
}: HomePageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [boardFilter, setBoardFilter] = useState<BoardFilter>('all');
  const [expandedNoticeIds, setExpandedNoticeIds] = useState<Record<string, boolean>>({});
  const [animatedCount, setAnimatedCount] = useState<number>(25);
  const [statsTriggered, setStatsTriggered] = useState(false);
  const [boardVisible, setBoardVisible] = useState(false);
  const statsSectionRef = useRef<HTMLElement | null>(null);
  const boardSectionRef = useRef<HTMLElement | null>(null);

  // Handle direct route anchor scroll (e.g. refreshing /board-members, /notices, /contact)
  useEffect(() => {
    if (!initialScrollTarget) return;
    if (initialScrollTarget === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const timer = window.setTimeout(() => {
      const target = document.getElementById(initialScrollTarget);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (initialScrollTarget === 'board-members') {
        setBoardVisible(true);
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [initialScrollTarget]);

  // Scroll-triggered staggered reveal for ECC Board Members section
  useEffect(() => {
    if (typeof window === 'undefined') {
      setBoardVisible(true);
      return;
    }
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setBoardVisible(true);
      return;
    }
    const el = boardSectionRef.current;
    if (!el) {
      setBoardVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setBoardVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: '80px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Scroll-triggered count-up for Board Statistics (25 positions), respecting reduced motion
  useEffect(() => {
    const target = boardMembers.length || 25;
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedCount(target);
      setStatsTriggered(true);
      return;
    }

    const el = statsSectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setAnimatedCount(target);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStatsTriggered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [boardMembers.length]);

  useEffect(() => {
    const target = boardMembers.length || 25;
    if (!statsTriggered) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedCount(target);
      return;
    }

    let frame = 0;
    const duration = 680;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedCount(Math.max(1, Math.round(eased * target)));
      if (progress < 1) {
        frame = window.requestAnimationFrame(step);
      }
    };

    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [statsTriggered, boardMembers.length]);

  const filterCounts = useMemo(() => {
    const counts = {
      all: boardMembers.length,
      executive: 0,
      operations: 0,
      directors: 0,
      reserved: 0,
    };
    boardMembers.forEach((m) => {
      counts[classifyBoardMember(m)] += 1;
    });
    return counts;
  }, [boardMembers]);

  const filteredBoardMembers = useMemo(() => {
    if (boardFilter === 'all') return boardMembers;
    return boardMembers.filter((m) => classifyBoardMember(m) === boardFilter);
  }, [boardMembers, boardFilter]);

  const scrollToElement = (id: HomeScrollTarget) => {
    setMobileMenuOpen(false);
    onSelectHomeTarget?.(id);
    if (id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (id === 'board-members') {
      setBoardVisible(true);
    }
  };

  const toggleNoticeExpand = (id: string) => {
    setExpandedNoticeIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0A192F] selection:bg-[#0A4DFF]/15 selection:text-[#0A4DFF]">
      {/* ================================================================== */}
      {/* A. OFFICIAL ECC HEADER                                             */}
      {/* ================================================================== */}
      <header className="sticky top-0 z-30 border-b border-slate-200/85 bg-white/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-3">
          {/* Official Brand Lockup */}
          <button
            type="button"
            onClick={() => scrollToElement('top')}
            className="flex items-center gap-3 text-left min-w-0 shrink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A4DFF] rounded-lg"
          >
            <img
              src={resolvePublicAssetPath('/assets/aistudio/file_000000009e448211a3f92a9de3b129d7_6ca79c76.png')}
              alt="Elite Control Community of GSA Official Seal"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-contain bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-base font-bold tracking-tight text-[#0A192F] truncate">
                <span className="sm:hidden">ECC · GSA</span>
                <span className="hidden sm:inline">Elite Control Community of GSA</span>
              </div>
              <div className="text-[11px] font-medium text-slate-500 hidden sm:block truncate">
                Ghopkhali Sports Arena · Official Governing Council
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Official ECC Navigation"
            className="hidden md:flex items-center gap-6 lg:gap-7"
          >
            <button
              type="button"
              onClick={() => scrollToElement('top')}
              className="text-sm font-semibold text-[#0A4DFF] border-b-2 border-[#0A4DFF] py-1 whitespace-nowrap"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToElement('board-members')}
              className="text-sm font-medium text-slate-600 hover:text-[#0A192F] py-1 transition-colors whitespace-nowrap"
            >
              Board Members
            </button>
            <button
              type="button"
              onClick={() => scrollToElement('official-notices')}
              className="text-sm font-medium text-slate-600 hover:text-[#0A192F] py-1 transition-colors whitespace-nowrap"
            >
              Notices
              {announcements.length > 0 ? ` (${announcements.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateSection('lottery');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-sm font-medium text-slate-600 hover:text-[#0A4DFF] py-1 transition-colors whitespace-nowrap"
            >
              Tournament
            </button>
            <button
              type="button"
              onClick={() => scrollToElement('contact')}
              className="text-sm font-medium text-slate-600 hover:text-[#0A192F] py-1 transition-colors whitespace-nowrap"
            >
              Contact
            </button>
          </nav>

          {/* Right Utilities & Admin Session */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefreshCloud}
              disabled={isLoadingCloud}
              title="Refresh latest notices and board updates"
              aria-label="Refresh live data"
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-[#0A4DFF] transition-colors disabled:opacity-40"
            >
              <RefreshCw
                size={15}
                className={isLoadingCloud ? 'animate-spin text-[#0A4DFF]' : ''}
              />
            </button>

            {isAdmin ? (
              <>
                <span
                  title={`Signed in as ${adminUsername || 'Admin'}`}
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-50 text-[#0A4DFF] text-xs font-semibold whitespace-nowrap"
                >
                  <ShieldCheck size={14} />
                  <span>Admin</span>
                </span>
                <button
                  type="button"
                  onClick={onOpenAdminSettings}
                  title="Settings & Board Photos"
                  aria-label="Settings and Board Photos"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0A4DFF]/40 hover:text-[#0A4DFF] text-xs font-semibold text-[#0A192F] transition-colors whitespace-nowrap"
                >
                  <Settings size={14} />
                  <span className="hidden sm:inline">Settings</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Sign out of Admin"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-red-300 hover:text-red-600 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
                >
                  <LogOut size={14} />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0A4DFF] hover:text-[#0A4DFF] text-xs font-semibold text-[#0A192F] transition-colors whitespace-nowrap"
              >
                <LogIn size={14} />
                <span className="hidden sm:inline">Admin Login</span>
                <span className="sm:hidden">Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-xl border border-slate-200 bg-white text-[#0A192F] hover:bg-slate-50"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 shadow-lg"
          >
            <button
              type="button"
              onClick={() => scrollToElement('top')}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0A4DFF] bg-blue-50/70"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToElement('board-members')}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#0A192F] hover:bg-slate-50"
            >
              Board Members (25)
            </button>
            <button
              type="button"
              onClick={() => scrollToElement('official-notices')}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#0A192F] hover:bg-slate-50"
            >
              Official Notices
              {announcements.length > 0 ? ` (${announcements.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateSection('lottery');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0A4DFF] hover:bg-blue-50/60"
            >
              <span>Tournament Suite</span>
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => scrollToElement('contact')}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#0A192F] hover:bg-slate-50"
            >
              Contact & Host Info
            </button>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* ================================================================== */}
        {/* B. OFFICIAL HERO SECTION                                           */}
        {/* ================================================================== */}
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
          {/* Subtle animated light-blue ambient gradients */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-[-10%] w-[520px] h-[520px] rounded-full bg-gradient-to-br from-blue-100/80 via-sky-100/50 to-transparent blur-3xl animate-blue-aura"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-36 left-[-8%] w-[440px] h-[440px] rounded-full bg-gradient-to-tr from-blue-50/90 via-indigo-50/50 to-transparent blur-3xl animate-blue-aura"
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6 animate-page-enter">
                <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#0A4DFF]">
                  <span className="w-2 h-2 rounded-full bg-[#0A4DFF]" aria-hidden="true" />
                  <span>Ghopkhali Sports Arena · Official Portal</span>
                </div>

                <div className="space-y-2.5">
                  <h1 className="font-display text-3xl min-[400px]:text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[#0A192F] leading-[1.06]">
                    ELITE CONTROL COMMUNITY
                  </h1>
                  <p className="font-display text-lg sm:text-2xl font-semibold text-[#1D4ED8] tracking-tight">
                    Ghopkhali Sports Arena
                  </p>
                </div>

                <p className="text-base sm:text-[17px] text-slate-600 leading-relaxed max-w-2xl">
                  The official governing and administrative community responsible for sports
                  coordination, management, administration and organizational development of
                  Ghopkhali Sports Arena.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToElement('board-members')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#0A4DFF] hover:bg-[#0039CC] text-white text-sm font-semibold shadow-[0_12px_26px_-10px_rgba(10,77,255,0.6)] transition-all active:scale-[0.98]"
                  >
                    <span>Explore Board</span>
                    <ArrowRight size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToElement('official-notices')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl border border-slate-300 bg-white hover:border-[#0A4DFF] hover:text-[#0A4DFF] text-[#0A192F] text-sm font-semibold transition-all active:scale-[0.98]"
                  >
                    <Bell size={15} />
                    <span>Official Notices</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigateSection('lottery');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 min-h-[48px] rounded-xl text-sm font-semibold text-[#1D4ED8] hover:bg-blue-50/70 transition-colors"
                  >
                    <Trophy size={15} />
                    <span>Tournament Management</span>
                  </button>
                </div>
              </div>

              {/* Official Institutional Seal & Mandate Panel */}
              <div className="lg:col-span-5">
                <div className="rounded-3xl border border-blue-100 bg-gradient-to-br from-white via-[#F8FAFF] to-blue-50/75 p-6 sm:p-8 shadow-[0_24px_60px_-28px_rgba(10,77,255,0.2)] space-y-6">
                  <div className="flex items-start justify-between gap-4 border-b border-blue-100/90 pb-5">
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0A4DFF]">
                        Governing Charter
                      </div>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-[#0A192F]">
                        Elite Control Community of GSA (ECC)
                      </h2>
                    </div>
                    <img
                      src={resolvePublicAssetPath('/assets/aistudio/file_000000009e448211a3f92a9de3b129d7_6ca79c76.png')}
                      alt="Elite Control Community of GSA Official Seal"
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-contain bg-white border border-blue-100 p-0.5 shadow-[0_10px_22px_-8px_rgba(10,77,255,0.28)] shrink-0"
                    />
                  </div>

                  <dl className="grid grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                      <dt className="text-[11px] font-medium text-slate-500">
                        Total Council Seats
                      </dt>
                      <dd className="font-display text-2xl font-bold text-[#0A192F] tabular-nums mt-1">
                        {boardMembers.length}
                      </dd>
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                      <dt className="text-[11px] font-medium text-slate-500">
                        Published Notices
                      </dt>
                      <dd className="font-display text-2xl font-bold text-[#0A4DFF] tabular-nums mt-1">
                        {announcements.length}
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-2.5 text-xs sm:text-[13px] text-slate-600">
                    <div className="flex items-center gap-2.5">
                      <Building2 size={15} className="text-[#0A4DFF] shrink-0" />
                      <span>Official Host: Ghopkhali Sports Arena</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Compass size={15} className="text-[#0A4DFF] shrink-0" />
                      <span>Sports Coordination, Operations & Tournament Governance</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-blue-100/90 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500">
                      ECC Sports Tournament Suite
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateSection('lottery');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A4DFF] hover:text-[#0039CC] transition-colors"
                    >
                      <span>Open Portal</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================== */}
        {/* C. OFFICIAL NOTICE BOARD                                           */}
        {/* ================================================================== */}
        <section
          id="official-notices"
          className="scroll-mt-20 border-b border-slate-200/80 bg-gradient-to-b from-[#F8FAFF] via-white to-white py-14 sm:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200/90 pb-5">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0A4DFF]">
                  Official Communications
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A192F]">
                  Official Notice Board
                </h2>
                <p className="text-sm text-slate-600 max-w-2xl">
                  Verified governance notices, tournament bulletins, and official announcements
                  published by the Elite Control Community of Ghopkhali Sports Arena.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateSection('announcements');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0A4DFF] hover:bg-[#0039CC] text-white text-xs font-semibold transition-colors"
                  >
                    <Edit3 size={14} />
                    <span>Manage Notices</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onNavigateSection('announcements');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#0A4DFF] hover:text-[#0A4DFF] text-xs font-semibold text-[#0A192F] transition-colors"
                >
                  <span>Full Notice Archive</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>

            {cloudError && (
              <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-red-900">
                <div className="flex items-center gap-2.5">
                  <AlertCircle size={17} className="text-red-600 shrink-0" />
                  <span>{cloudError}</span>
                </div>
                <button
                  type="button"
                  onClick={onRefreshCloud}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-300 bg-white text-xs font-semibold text-red-700 hover:bg-red-50 self-start sm:self-auto"
                >
                  <RefreshCw size={13} />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {isLoadingCloud ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
                <Loader2 size={26} className="mx-auto text-[#0A4DFF] animate-spin" />
                <p className="text-sm font-medium text-slate-600">
                  Loading official ECC notices...
                </p>
              </div>
            ) : announcements.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 sm:p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0A4DFF] flex items-center justify-center mx-auto">
                  <Bell size={22} strokeWidth={1.7} />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#0A192F]">
                  No Official Notices Published
                </h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                  There are currently no published administrative notices on the ECC board.
                  Verified updates will appear here immediately once published.
                </p>
                {isAdmin && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateSection('announcements');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0A4DFF] hover:bg-[#0039CC] text-white text-xs font-semibold transition-colors"
                    >
                      <span>Publish First Official Notice</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {announcements.map((notice, idx) => {
                  const isUrgent = notice.priority === 'urgent';
                  const isImportant = notice.priority === 'important';
                  const isLong = notice.message.length > 220 || notice.message.includes('\n');
                  const isExpanded = Boolean(expandedNoticeIds[notice.id]);

                  return (
                    <article
                      key={notice.id}
                      style={{ animationDelay: `${Math.min(idx, 7) * 55}ms` }}
                      className={`animate-home-card rounded-2xl border bg-white p-5 sm:p-6 transition-all duration-200 hover:-translate-y-0.5 ${
                        isUrgent
                          ? 'border-blue-300 shadow-[0_14px_34px_-16px_rgba(10,77,255,0.22)] bg-gradient-to-b from-blue-50/45 to-white'
                          : 'border-slate-200/90 shadow-[0_4px_18px_-8px_rgba(10,25,47,0.08)] hover:border-blue-200 hover:shadow-[0_16px_32px_-16px_rgba(10,77,255,0.16)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0">
                          {/* Clean unboxed typographic metadata */}
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-500">
                            <span className="inline-flex items-center gap-1 text-[#0A192F] font-semibold">
                              <Calendar size={12} className="text-[#0A4DFF]" />
                              {formatNoticeDate(notice.createdAt)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-semibold">Published</span>
                            {notice.pinned && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-[#0A4DFF] font-semibold">
                                  <Pin size={11} />
                                  Pinned
                                </span>
                              </>
                            )}
                            {(isUrgent || isImportant) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold ${
                                    isUrgent ? 'text-[#0A4DFF]' : 'text-[#1D4ED8]'
                                  }`}
                                >
                                  {isUrgent ? 'Urgent Notice' : 'Important Notice'}
                                </span>
                              </>
                            )}
                          </div>

                          <h3 className="font-display text-lg font-bold text-[#0A192F] leading-snug">
                            {notice.title}
                          </h3>
                        </div>
                      </div>

                      <div className="mt-3 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {isLong && !isExpanded
                          ? `${notice.message.slice(0, 220).trimEnd()}...`
                          : notice.message}
                      </div>

                      <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-400 font-medium truncate">
                          Issued by {notice.author || 'ECC Governing Council'}
                        </span>

                        {isLong && (
                          <button
                            type="button"
                            onClick={() => toggleNoticeExpand(notice.id)}
                            className="inline-flex items-center gap-1 font-semibold text-[#0A4DFF] hover:text-[#0039CC] shrink-0"
                          >
                            <span>{isExpanded ? 'Show Less' : 'Read Full Notice'}</span>
                            {isExpanded ? (
                              <ChevronUp size={14} />
                            ) : (
                              <ChevronDown size={14} />
                            )}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* ================================================================== */}
        {/* D. ECC BOARD MEMBERS (25 MEMBERS) & E. PHOTO SYSTEM                */}
        {/* ================================================================== */}
        <section
          ref={boardSectionRef}
          id="board-members"
          className="scroll-mt-20 bg-white py-14 sm:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-slate-200/90 pb-6">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9E7718]">
                  Official Council Directory
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A192F] tracking-tight">
                  ECC Board Members
                </h2>
                <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
                  The 22 appointed council officials and 3 reserved board positions forming the
                  25-member Elite Control Community of Ghopkhali Sports Arena.
                </p>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onOpenBoardManager()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#142C52] text-white text-xs font-semibold transition-colors self-start lg:self-auto shrink-0"
                >
                  <Edit3 size={14} className="text-[#E5C158]" />
                  <span>Manage Board Photos & Seats</span>
                </button>
              )}
            </div>

            {/* Clean Category Filter Bar */}
            <div
              role="tablist"
              aria-label="Filter board members by role"
              className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar border-b border-slate-200 pb-px"
            >
              {(
                [
                  { id: 'all', label: `All Members (${filterCounts.all})` },
                  { id: 'executive', label: `Executive Leadership (${filterCounts.executive})` },
                  {
                    id: 'operations',
                    label: `Operations & Corporate (${filterCounts.operations})`,
                  },
                  { id: 'directors', label: `Directors & Members (${filterCounts.directors})` },
                  { id: 'reserved', label: `Reserved Positions (${filterCounts.reserved})` },
                ] as const
              ).map((tab) => {
                const active = boardFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setBoardFilter(tab.id)}
                    className={`px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0A192F] text-[#0A192F] font-semibold'
                        : 'border-transparent text-slate-500 hover:text-[#0A192F]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Prominent Executive Leadership Tier (Board President & Chief Executive Director) */}
            {boardFilter === 'all' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0A192F]">
                    Executive Leadership
                  </h3>
                  <span className="text-xs text-slate-500 font-medium">
                    Presiding Council Officers
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredBoardMembers
                    .filter((m) => m.slot <= 2)
                    .map((member, index) => (
                      <article
                        key={member.id}
                        style={{ transitionDelay: `${index * 75}ms` }}
                        className={`group relative flex flex-col sm:flex-row rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-white via-[#FAFBFD] to-[#F1F6FD] overflow-hidden shadow-[0_10px_32px_-16px_rgba(10,25,47,0.18)] hover:border-[#C89B2B]/80 hover:shadow-[0_22px_44px_-16px_rgba(10,25,47,0.22)] hover:-translate-y-1 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          boardVisible
                            ? 'opacity-100 translate-y-0'
                            : 'opacity-0 translate-y-4'
                        }`}
                      >
                        {/* Architectural Navy & Gold Top Rule */}
                        <div
                          aria-hidden="true"
                          className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#0A192F] via-[#C89B2B] to-[#0A192F] z-10"
                        />

                        {/* Featured Executive Portrait Frame */}
                        <div className="sm:w-48 md:w-52 aspect-[4/5] sm:aspect-auto sm:min-h-[248px] relative overflow-hidden border-b sm:border-b-0 sm:border-r border-slate-200/80 bg-[#F7FAFF] shrink-0">
                          <MemberPortrait member={member} isExecutive />

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onOpenBoardManager(member.slot)}
                              title={`Edit portrait or details for ${member.name}`}
                              className="absolute top-3 right-3 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/95 backdrop-blur-md border border-slate-200 text-[11px] font-semibold text-[#0A192F] hover:text-[#9E7718] shadow-sm transition-all"
                            >
                              <Edit3 size={11} />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>

                        {/* Executive Identity Content */}
                        <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9E7718] tabular-nums">
                              <span>Executive Seat {String(member.slot).padStart(2, '0')}</span>
                              <span className="font-mono text-[#0A192F]/70">
                                ECC-{String(member.slot).padStart(2, '0')}
                              </span>
                            </div>

                            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0A192F] tracking-tight leading-snug">
                              {member.name}
                            </h3>

                            <p className="text-sm sm:text-[15px] font-semibold text-[#153E75]">
                              {member.designation}
                            </p>
                          </div>

                          <div className="pt-3.5 border-t border-slate-200/80 text-xs text-slate-500 flex items-center justify-between gap-2">
                            <span>Elite Control Community of GSA</span>
                            <span className="text-[11px] font-medium text-[#0A192F]">
                              Presiding Office
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                </div>
              </div>
            )}

            {/* Council Members, Operations & Reserved Positions Grid */}
            <div className="space-y-4">
              {boardFilter === 'all' && (
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Council Directors, Operations & Reserved Positions
                  </h3>
                  <span className="text-xs text-slate-400 font-medium tabular-nums">
                    Seats 03 – 25
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                {(boardFilter === 'all'
                  ? filteredBoardMembers.filter((m) => m.slot > 2)
                  : filteredBoardMembers
                ).map((member, index) => {
                  const isTopOfficer = member.slot <= 2;
                  return (
                    <article
                      key={member.id}
                      style={{ transitionDelay: `${Math.min(index, 14) * 35}ms` }}
                      className={`group relative flex flex-col rounded-xl border overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 ${
                        boardVisible
                          ? 'opacity-100 translate-y-0'
                          : 'opacity-0 translate-y-4'
                      } ${
                        isTopOfficer
                          ? 'border-[#D4AF37]/45 bg-gradient-to-b from-white to-[#F4F8FF] shadow-[0_8px_26px_-12px_rgba(10,25,47,0.18)] hover:border-[#C89B2B]/80 hover:shadow-[0_18px_36px_-14px_rgba(10,25,47,0.22)]'
                          : member.isReserved
                          ? 'border-slate-200 bg-slate-50/50 shadow-[0_2px_10px_-6px_rgba(10,25,47,0.06)] hover:border-slate-300'
                          : 'border-slate-200/95 bg-white shadow-[0_4px_18px_-10px_rgba(10,25,47,0.12)] hover:border-[#0A192F]/35 hover:shadow-[0_18px_34px_-14px_rgba(10,25,47,0.2)]'
                      }`}
                    >
                      {/* Architectural Navy & Gold Accent Bar */}
                      <div
                        aria-hidden="true"
                        className={`w-full ${
                          member.isReserved
                            ? 'h-[2px] bg-slate-200'
                            : isTopOfficer
                            ? 'h-[3px] bg-gradient-to-r from-[#0A192F] via-[#C89B2B] to-[#0A192F]'
                            : 'h-[2.5px] bg-gradient-to-r from-[#0A192F] via-[#1E3A8A] to-[#C89B2B]'
                        }`}
                      />

                      {/* Portrait Frame (4:5) */}
                      <div className="aspect-[4/5] w-full relative overflow-hidden border-b border-slate-100 bg-[#F8FAFF]">
                        <MemberPortrait member={member} isExecutive={isTopOfficer} />

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onOpenBoardManager(member.slot)}
                            title={`Edit portrait or details for ${member.name}`}
                            className="absolute top-2.5 right-2.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/95 backdrop-blur-md border border-slate-200 text-[11px] font-semibold text-[#0A192F] hover:text-[#9E7718] shadow-sm transition-all"
                          >
                            <Edit3 size={11} />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>

                      {/* Clean Federation Identity Block */}
                      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] tabular-nums">
                            <span
                              className={
                                isTopOfficer
                                  ? 'text-[#9E7718]'
                                  : member.isReserved
                                  ? 'text-slate-400'
                                  : 'text-slate-400'
                              }
                            >
                              {isTopOfficer
                                ? `Executive Seat ${String(member.slot).padStart(2, '0')}`
                                : `Seat ${String(member.slot).padStart(2, '0')}`}
                            </span>
                            {!member.isReserved && (
                              <span className="font-mono text-[10px] text-slate-400">
                                ECC-{String(member.slot).padStart(2, '0')}
                              </span>
                            )}
                          </div>
                          <h3
                            className={`font-display font-bold leading-snug mt-1 ${
                              isTopOfficer
                                ? 'text-base sm:text-[17px] text-[#0A192F]'
                                : member.isReserved
                                ? 'text-[15px] text-slate-500'
                                : 'text-[15px] sm:text-base text-[#0A192F]'
                            }`}
                          >
                            {member.name}
                          </h3>
                        </div>

                        <p
                          className={`text-xs leading-snug pt-2 border-t border-slate-100 ${
                            member.isReserved
                              ? 'text-slate-400 font-medium'
                              : isTopOfficer
                              ? 'text-[#9E7718] font-semibold'
                              : 'text-[#153E75] font-medium'
                          }`}
                        >
                          {member.designation}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================== */}
        {/* F. BOARD STATISTICS SECTION                                        */}
        {/* ================================================================== */}
        <section
          ref={statsSectionRef}
          className="border-y border-blue-100/90 bg-gradient-to-b from-[#F4F8FF] via-[#F8FAFF] to-white py-14 sm:py-18"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0A4DFF]">
                  Governance Overview
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A192F] mt-1">
                  Institutional Structure & Mandate
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500">
                Official Sports Governance · Ghopkhali Sports Arena
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_6px_24px_-12px_rgba(10,77,255,0.14)] space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0A4DFF] flex items-center justify-center">
                  <Users size={20} strokeWidth={1.8} />
                </div>
                <div>
                  <div className="font-display text-3xl sm:text-4xl font-bold text-[#0A192F] tabular-nums">
                    {animatedCount}
                  </div>
                  <div className="text-sm font-semibold text-[#1D4ED8] mt-1">
                    Board Member Positions
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Structured 25-seat official governing council directory
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_6px_24px_-12px_rgba(10,77,255,0.14)] space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0A4DFF] flex items-center justify-center">
                  <ShieldCheck size={20} strokeWidth={1.8} />
                </div>
                <div>
                  <div className="font-display text-xl font-bold text-[#0A192F]">
                    Official ECC Board
                  </div>
                  <div className="text-sm font-semibold text-[#1D4ED8] mt-1">
                    Elite Control Community
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Executive oversight, discipline, and tournament coordination
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_6px_24px_-12px_rgba(10,77,255,0.14)] space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0A4DFF] flex items-center justify-center">
                  <MapPin size={20} strokeWidth={1.8} />
                </div>
                <div>
                  <div className="font-display text-xl font-bold text-[#0A192F]">
                    Ghopkhali Sports Arena
                  </div>
                  <div className="text-sm font-semibold text-[#1D4ED8] mt-1">
                    Official Host Venue
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Central sporting ground for regional tournaments & events
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_6px_24px_-12px_rgba(10,77,255,0.14)] space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0A4DFF] flex items-center justify-center">
                  <Award size={20} strokeWidth={1.8} />
                </div>
                <div>
                  <div className="font-display text-xl font-bold text-[#0A192F] leading-snug">
                    Sports Administration & Management
                  </div>
                  <div className="text-sm font-semibold text-[#1D4ED8] mt-1">
                    Organizational Development
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Transparent draw systems, fixtures, standings & official records
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ================================================================== */}
      {/* G. OFFICIAL WHITE & BLUE FOOTER                                    */}
      {/* ================================================================== */}
      <footer
        id="contact"
        className="scroll-mt-20 bg-gradient-to-b from-white to-[#F4F8FF] border-t border-slate-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-slate-200/80">
            <div className="md:col-span-6 space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src={resolvePublicAssetPath('/assets/aistudio/file_000000009e448211a3f92a9de3b129d7_6ca79c76.png')}
                  alt="Elite Control Community of GSA Official Seal"
                  className="w-11 h-11 rounded-full object-contain bg-white shrink-0"
                />
                <div>
                  <div className="font-display text-base font-bold text-[#0A192F]">
                    Elite Control Community of GSA (ECC)
                  </div>
                  <div className="text-xs font-medium text-[#1D4ED8]">
                    Elite Control Community of Ghopkhali Sports Arena
                  </div>
                </div>
              </div>
              <p className="text-sm text-slate-600 max-w-md leading-relaxed">
                The official governing and administrative community responsible for sports
                coordination, management, administration and organizational development of
                Ghopkhali Sports Arena.
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0A4DFF]">
                Quick Navigation
              </div>
              <ul className="space-y-2 text-sm text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToElement('top')}
                    className="hover:text-[#0A4DFF] transition-colors"
                  >
                    Home
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToElement('board-members')}
                    className="hover:text-[#0A4DFF] transition-colors"
                  >
                    Board Members
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToElement('official-notices')}
                    className="hover:text-[#0A4DFF] transition-colors"
                  >
                    Official Notices
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateSection('lottery');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-[#0A4DFF] transition-colors font-medium text-[#0A192F]"
                  >
                    Tournament Management
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0A4DFF]">
                Official Host & Credits
              </div>
              <div className="space-y-2 text-sm text-slate-600">
                <div>
                  <span className="text-slate-400 text-xs block">Hosted by</span>
                  <span className="font-semibold text-[#0A192F]">Ghopkhali Sports Arena</span>
                </div>
                <div>
                  <span className="text-slate-400 text-xs block">Website Developer</span>
                  <span className="font-semibold text-[#0A192F]">Shadat Fatih</span>
                </div>
                {!isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdminLogin}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A4DFF] hover:text-[#0039CC] pt-1"
                  >
                    <LogIn size={13} />
                    <span>Official Admin Login</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 text-center sm:text-left">
            <div>
              © {new Date().getFullYear()} Elite Control Community of GSA (ECC) · Hosted by{' '}
              <span className="font-semibold text-[#0A192F]">Ghopkhali Sports Arena</span>
            </div>
            <div>
              Website Developer:{' '}
              <span className="font-semibold text-[#0A192F]">Shadat Fatih</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
