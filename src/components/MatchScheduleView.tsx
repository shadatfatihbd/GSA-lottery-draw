import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  Edit3,
  FileText,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  Save,
  Share2,
  Swords,
  Trash2,
} from 'lucide-react';
import {
  getEffectiveStatLabels,
  getGamePresetById,
  inferGamePresetFromSportName,
} from '../constants/gamePresets';
import {
  FixtureConfig,
  FixtureMatch,
  MatchResultType,
  MatchStatus,
  TournamentGroup,
} from '../types/tournamentSystem';
import { copyToClipboard } from '../utils/shareUtils';
import {
  exportFixturePdf,
  exportFixturePng,
  formatFixtureText,
} from '../utils/tournamentExports';

interface MatchScheduleViewProps {
  config: FixtureConfig;
  groups: TournamentGroup[];
  matches: FixtureMatch[];
  tieBreakMatches?: FixtureMatch[];
  highlightedMatchCode?: string | null;
  isAdmin: boolean;
  onUpdateMatch: (matchId: string, patch: Partial<FixtureMatch>) => void;
  onDeleteMatch?: (matchId: string) => void;
  onSelectMatchCode?: (matchCode: string | null) => void;
  onGoToGenerator: () => void;
  onGoToPointsTable: () => void;
  onRequestAdminLogin?: () => void;
}

const STATUS_OPTIONS: MatchStatus[] = [
  'Pending',
  'Scheduled',
  'Live',
  'Completed',
  'Postponed',
  'Cancelled',
];

const STATUS_COLOR: Record<MatchStatus, string> = {
  Pending: 'text-sky-200 border-sky-400/35 bg-sky-500/10',
  Scheduled: 'text-slate-300 border-white/10 bg-black/35',
  Live: 'text-amber-300 border-amber-500/45 bg-amber-500/10',
  Completed: 'text-emerald-300 border-emerald-500/45 bg-emerald-500/10',
  Postponed: 'text-orange-300 border-orange-500/35 bg-orange-500/10',
  Cancelled: 'text-red-300 border-red-500/35 bg-red-500/10',
};

export function MatchScheduleView({
  config,
  groups,
  matches,
  tieBreakMatches = [],
  highlightedMatchCode = null,
  isAdmin,
  onUpdateMatch,
  onDeleteMatch,
  onSelectMatchCode,
  onGoToGenerator,
  onGoToPointsTable,
  onRequestAdminLogin,
}: MatchScheduleViewProps) {
  const [layoutMode, setLayoutMode] = useState<'rounds' | 'cards' | 'groups'>(
    groups.length > 0 ? 'groups' : 'rounds'
  );
  const [filterRound, setFilterRound] = useState<string>('ALL');
  const [filterGroup, setFilterGroup] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [copiedText, setCopiedText] = useState(false);
  const [pngNotice, setPngNotice] = useState<string | null>(null);
  const [scoreNotice, setScoreNotice] = useState<string | null>(null);

  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [scoreDrafts, setScoreDrafts] = useState<
    Record<
      string,
      { home: string; away: string; status: MatchStatus; winnerTeamId: string }
    >
  >({});

  const activePreset = useMemo(
    () =>
      config.gamePresetId
        ? getGamePresetById(config.gamePresetId)
        : inferGamePresetFromSportName(config.sportName),
    [config.gamePresetId, config.sportName]
  );
  const statLabels = useMemo(
    () => getEffectiveStatLabels(config.sportName, config.gamePresetId, config.statLabels),
    [config.sportName, config.gamePresetId, config.statLabels]
  );
  const allowDraws = config.allowDraws ?? activePreset.allowDraws;
  const allowDecimals = activePreset.allowDecimalScores || activePreset.id === 'other';

  const roundLabels = useMemo(() => {
    const seen = new Set<string>();
    matches.forEach((m) => seen.add(m.roundLabel));
    return Array.from(seen);
  }, [matches]);

  const normalizedHighlight = highlightedMatchCode
    ? highlightedMatchCode.trim().toUpperCase()
    : null;

  const focusedMatch = useMemo(
    () =>
      normalizedHighlight
        ? matches.find((m) => m.matchCode.toUpperCase() === normalizedHighlight) || null
        : null,
    [matches, normalizedHighlight]
  );

  useEffect(() => {
    if (!focusedMatch) return;
    const el = document.getElementById(`match-card-${focusedMatch.matchCode.toUpperCase()}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedMatch]);

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (filterRound !== 'ALL' && m.roundLabel !== filterRound) return false;
      if (filterGroup !== 'ALL' && m.groupId !== filterGroup) return false;
      if (filterStatus !== 'ALL' && m.status !== filterStatus) return false;
      return true;
    });
  }, [matches, filterRound, filterGroup, filterStatus]);

  const statMatches = useMemo(() => matches.filter((m) => !m.isBye), [matches]);
  const completedCount = useMemo(
    () => statMatches.filter((m) => m.status === 'Completed').length,
    [statMatches]
  );
  const playableCount = statMatches.length;

  const resolveDisplayedOutcome = (m: FixtureMatch): MatchResultType | null => {
    if (m.status !== 'Completed') return null;
    if (m.resultType) return m.resultType;
    if (m.winnerTeamId && m.homeTeamId && m.winnerTeamId === m.homeTeamId) return 'home_win';
    if (m.winnerTeamId && m.awayTeamId && m.winnerTeamId === m.awayTeamId) return 'away_win';
    if (m.homeScore !== null && m.awayScore !== null) {
      if (m.homeScore > m.awayScore) return 'home_win';
      if (m.awayScore > m.homeScore) return 'away_win';
      return 'draw';
    }
    return null;
  };

  const handleQuickResult = (m: FixtureMatch, resultType: MatchResultType) => {
    if (!isAdmin) return;
    setScoreNotice(null);
    const winnerTeamId =
      resultType === 'home_win'
        ? m.homeTeamId
        : resultType === 'away_win'
        ? m.awayTeamId
        : null;

    onUpdateMatch(m.id, {
      status: 'Completed',
      winnerTeamId,
      resultType,
      homeScore: null,
      awayScore: null,
    });

    setScoreDrafts((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
  };

  const getDraft = (m: FixtureMatch) => {
    return (
      scoreDrafts[m.id] || {
        home: m.homeScore !== null ? String(m.homeScore) : '',
        away: m.awayScore !== null ? String(m.awayScore) : '',
        status: m.status,
        winnerTeamId: m.winnerTeamId || '',
      }
    );
  };

  const setDraft = (
    m: FixtureMatch,
    patch: Partial<{ home: string; away: string; status: MatchStatus; winnerTeamId: string }>
  ) => {
    const current = getDraft(m);
    setScoreDrafts((prev) => ({
      ...prev,
      [m.id]: { ...current, ...patch },
    }));
  };

  const handleSaveMatchResult = (m: FixtureMatch) => {
    setScoreNotice(null);
    const draft = getDraft(m);
    const hasHome = draft.home.trim() !== '';
    const hasAway = draft.away.trim() !== '';
    const parseVal = (raw: string) => {
      const n = parseFloat(raw);
      return Number.isFinite(n) ? Math.max(0, Number(n.toFixed(2))) : 0;
    };
    const hs = hasHome ? parseVal(draft.home) : null;
    const as = hasAway ? parseVal(draft.away) : null;

    let nextStatus = draft.status;
    if (hs !== null && as !== null && (nextStatus === 'Pending' || nextStatus === 'Scheduled')) {
      nextStatus = 'Completed';
    }

    let winnerTeamId: string | null = null;
    let resultType: MatchResultType | null = m.resultType ?? null;

    if (nextStatus === 'Completed') {
      if (hs !== null && as !== null) {
        if (hs > as) {
          winnerTeamId = m.homeTeamId;
          resultType = 'home_win';
        } else if (as > hs) {
          winnerTeamId = m.awayTeamId;
          resultType = 'away_win';
        } else if (!allowDraws) {
          if (
            draft.winnerTeamId &&
            (draft.winnerTeamId === m.homeTeamId || draft.winnerTeamId === m.awayTeamId)
          ) {
            winnerTeamId = draft.winnerTeamId;
            resultType = winnerTeamId === m.homeTeamId ? 'home_win' : 'away_win';
          } else {
            setScoreNotice(
              `${m.matchCode}: ${config.sportName} is set to drawless mode. Select the Tiebreaker winner before saving equal scores (${hs}-${as}).`
            );
            return;
          }
        } else if (
          draft.winnerTeamId &&
          (draft.winnerTeamId === m.homeTeamId || draft.winnerTeamId === m.awayTeamId)
        ) {
          winnerTeamId = draft.winnerTeamId;
          resultType = winnerTeamId === m.homeTeamId ? 'home_win' : 'away_win';
        } else {
          winnerTeamId = null;
          resultType = 'draw';
        }
      } else if (
        draft.winnerTeamId &&
        (draft.winnerTeamId === m.homeTeamId || draft.winnerTeamId === m.awayTeamId)
      ) {
        winnerTeamId = draft.winnerTeamId;
        resultType = winnerTeamId === m.homeTeamId ? 'home_win' : 'away_win';
      } else if (m.resultType === 'draw' && allowDraws) {
        winnerTeamId = null;
        resultType = 'draw';
      } else {
        setScoreNotice(
          `${m.matchCode}: Use WIN / LOST${allowDraws ? ' / DRAW' : ''} buttons or enter both scores before saving Completed status.`
        );
        return;
      }
    } else {
      resultType = null;
    }

    onUpdateMatch(m.id, {
      homeScore: hs,
      awayScore: as,
      status: nextStatus,
      winnerTeamId,
      resultType,
    });

    setScoreDrafts((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
  };

  const handleResetMatch = (m: FixtureMatch) => {
    onUpdateMatch(m.id, {
      homeScore: null,
      awayScore: null,
      winnerTeamId: null,
      resultType: null,
      status: 'Pending',
    });
    setScoreDrafts((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
  };

  const handleCopyFixture = async () => {
    const ok = await copyToClipboard(formatFixtureText(config, filteredMatches));
    if (ok) {
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    const text = formatFixtureText(config, filteredMatches);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${config.tournamentName} — Match Schedule`,
          text,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyFixture();
  };

  const handleExportPng = () => {
    const parts = exportFixturePng(config, filteredMatches);
    if (parts > 1) {
      setPngNotice(`Exported ${parts} high-resolution fixture PNG files.`);
      window.setTimeout(() => setPngNotice(null), 4000);
    }
  };

  const whatsAppUrl = `https://wa.me/?text=${encodeURIComponent(
    formatFixtureText(config, filteredMatches)
  )}`;

  const sections = useMemo(() => {
    if (layoutMode === 'cards') {
      return [{ title: 'All Fixtures', items: filteredMatches }];
    }
    if (layoutMode === 'groups' && groups.length > 0) {
      const map = new Map<string, FixtureMatch[]>();
      groups.forEach((g) => map.set(g.name, []));
      filteredMatches.forEach((m) => {
        const key = m.groupName || 'Matches';
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(m);
      });
      return Array.from(map.entries())
        .filter(([, items]) => items.length > 0)
        .map(([title, items]) => ({ title, items }));
    }

    const map = new Map<string, FixtureMatch[]>();
    filteredMatches.forEach((m) => {
      const key = m.roundLabel || `Round ${m.roundNumber}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(m);
    });
    return Array.from(map.entries()).map(([title, items]) => ({ title, items }));
  }, [layoutMode, filteredMatches, groups]);

  if (matches.length === 0) {
    return (
      <section className="apple-glass rounded-2xl p-8 text-center space-y-4">
        <Calendar size={32} className="mx-auto text-[#D4AF37]" />
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
          No Match Schedule Generated Yet
        </h1>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          {isAdmin
            ? 'Go to Fixture Generator to select Round Robin, Group Stage, League, or Custom matches for your teams.'
            : 'Match fixtures have not been published yet. An administrator can sign in to generate and publish the schedule.'}
        </p>
        {isAdmin ? (
          <button
            type="button"
            onClick={onGoToGenerator}
            className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98]"
          >
            Open Fixture Generator
          </button>
        ) : (
          onRequestAdminLogin && (
            <button
              type="button"
              onClick={onRequestAdminLogin}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#F5D76E] text-xs font-semibold transition-all"
            >
              <Lock size={13} />
              <span>Admin Sign In</span>
            </button>
          )
        )}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Progress */}
      <section className="apple-glass-gold rounded-2xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="text-xs font-medium text-[#D4AF37]">
              {config.sportName} · {config.defaultVenue} · Score Metric: {statLabels.scoreLabel}
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {config.tournamentName} — Match Schedule
            </h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="apple-subcard rounded-xl px-3.5 py-2 text-right">
              <div className="text-[11px] text-slate-400">Matches Completed</div>
              <div className="font-mono text-sm font-bold text-[#F5D76E] tabular-nums">
                {completedCount} / {playableCount}
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToPointsTable}
              className="px-4 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-semibold text-[#F5D76E] transition-all active:scale-[0.98] whitespace-nowrap"
            >
              View Points Table
            </button>
          </div>
        </div>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportFixturePdf(config, filteredMatches)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <FileText size={14} />
            <span>Download Fixture PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <ImageIcon size={14} />
            <span>Download Fixture PNG</span>
          </button>

          <button
            type="button"
            onClick={handleCopyFixture}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            {copiedText ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copiedText ? 'Copied Schedule' : 'Copy Fixture'}</span>
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <Share2 size={14} />
            <span>Share Fixture</span>
          </button>

          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.14] text-xs font-medium text-emerald-300 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <span>WhatsApp Share</span>
          </a>
        </div>

        {pngNotice && <div className="text-xs text-[#F5D76E]">{pngNotice}</div>}
        {scoreNotice && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0 text-amber-400" />
            <span>{scoreNotice}</span>
          </div>
        )}
      </section>

      {/* Active Tie-Break Notice Banner */}
      {tieBreakMatches.length > 0 && (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-100">
            <Swords size={15} className="text-amber-400 shrink-0" />
            <span>
              <strong>{tieBreakMatches.length} Qualification Tie-Break Match{tieBreakMatches.length === 1 ? '' : 'es'}</strong>{' '}
              active ({tieBreakMatches.filter((t) => t.status === 'Completed').length}/{tieBreakMatches.length} Completed).
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToPointsTable}
            className="px-3.5 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] font-bold"
          >
            Manage Tie-Break in Points Table
          </button>
        </section>
      )}

      {/* Filters & Layout Switcher */}
      <section className="apple-glass rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['rounds', 'cards', ...(groups.length > 0 ? ['groups'] : [])] as Array<
            'rounds' | 'cards' | 'groups'
          >).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setLayoutMode(mode)}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold capitalize transition-all whitespace-nowrap ${
                layoutMode === mode
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#05070E]'
                  : 'border-white/10 bg-black/30 text-slate-300 hover:text-white'
              }`}
            >
              {mode === 'rounds'
                ? 'Round-Based View'
                : mode === 'groups'
                ? 'Group-Based View'
                : 'Match Cards'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by round"
            value={filterRound}
            onChange={(e) => setFilterRound(e.target.value)}
            className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-slate-200 focus:border-[#D4AF37]/80 focus:outline-none"
          >
            <option value="ALL">All Rounds</option>
            {roundLabels.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          {groups.length > 0 && (
            <select
              aria-label="Filter by group"
              value={filterGroup}
              onChange={(e) => setFilterGroup(e.target.value)}
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-slate-200 focus:border-[#D4AF37]/80 focus:outline-none"
            >
              <option value="ALL">All Groups</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-slate-200 focus:border-[#D4AF37]/80 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Direct Match Route Banner (/tournament/schedule/:matchCode) */}
      {normalizedHighlight && (
        <section className="rounded-2xl border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          {focusedMatch ? (
            <div className="text-slate-100">
              <span className="font-mono font-bold text-[#F5D76E] mr-2">
                {focusedMatch.matchCode}
              </span>
              <span>
                {focusedMatch.homeTeamName} vs {focusedMatch.awayTeamName} ·{' '}
                {focusedMatch.roundLabel} · {focusedMatch.date} {focusedMatch.time}
              </span>
            </div>
          ) : (
            <div className="text-amber-200">
              Match code <span className="font-mono font-bold">{normalizedHighlight}</span> was
              not found in the current schedule.
            </div>
          )}
          {onSelectMatchCode && (
            <button
              type="button"
              onClick={() => onSelectMatchCode(null)}
              className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/40 bg-black/30 hover:bg-black/50 text-[#F5D76E] font-semibold transition-colors"
            >
              Show All Schedule
            </button>
          )}
        </section>
      )}

      {/* Matches List */}
      <div className="space-y-6">
        {sections.map((section) => (
          <section key={section.title} className="apple-glass rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-white/[0.025] border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#F5D76E]">
                {section.title}
              </h2>
              <span className="font-mono text-xs text-slate-400">
                {section.items.length} Match{section.items.length === 1 ? '' : 'es'}
              </span>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {section.items.map((m) => {
                const draft = getDraft(m);
                const isEditingMeta = editingMetaId === m.id;
                const isHighlighted =
                  normalizedHighlight !== null &&
                  m.matchCode.toUpperCase() === normalizedHighlight;
                return (
                  <article
                    key={m.id}
                    id={`match-card-${m.matchCode.toUpperCase()}`}
                    className={`p-4 sm:p-5 space-y-3 transition-colors ${
                      isHighlighted
                        ? 'bg-[#D4AF37]/[0.07] ring-1 ring-inset ring-[#D4AF37]/50'
                        : ''
                    }`}
                  >
                    {/* Top Metadata Line */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 text-slate-400 font-mono">
                        {onSelectMatchCode ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectMatchCode(isHighlighted ? null : m.matchCode)
                            }
                            title={`Open direct link for ${m.matchCode}`}
                            className="font-bold text-[#D4AF37] hover:text-[#F5D76E] hover:underline"
                          >
                            {m.matchCode}
                          </button>
                        ) : (
                          <span className="font-bold text-[#D4AF37]">{m.matchCode}</span>
                        )}
                        <span>·</span>
                        <span>{m.date}</span>
                        <span>·</span>
                        <span>{m.time}</span>
                        <span>·</span>
                        <span className="font-sans text-slate-300">{m.venue}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-medium ${STATUS_COLOR[m.status]}`}
                        >
                          {m.status}
                        </span>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMetaId(isEditingMeta ? null : m.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:text-white transition-colors"
                            >
                              <Edit3 size={11} />
                              <span>{isEditingMeta ? 'Done' : 'Schedule'}</span>
                            </button>
                            {onDeleteMatch &&
                              (confirmDeleteId === m.id ? (
                                <span className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeleteId(null);
                                      onDeleteMatch(m.id);
                                    }}
                                    className="px-2 py-0.5 rounded-lg bg-red-500 text-white text-[11px] font-bold hover:bg-red-600 transition-colors"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-0.5 rounded-lg border border-white/15 text-[11px] text-slate-300 hover:text-white transition-colors"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(m.id)}
                                  title="Delete Fixture"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-white/10 text-[11px] text-slate-400 hover:border-red-500/40 hover:text-red-300 transition-colors"
                                >
                                  <Trash2 size={11} />
                                </button>
                              ))}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Editable Schedule Metadata Row */}
                    {isAdmin && isEditingMeta && (
                      <div className="apple-subcard grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl p-3">
                        <input
                          type="date"
                          value={m.date}
                          onChange={(e) => onUpdateMatch(m.id, { date: e.target.value })}
                          className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-white font-mono"
                        />
                        <input
                          type="time"
                          value={m.time}
                          onChange={(e) => onUpdateMatch(m.id, { time: e.target.value })}
                          className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-white font-mono"
                        />
                        <input
                          type="text"
                          value={m.venue}
                          onChange={(e) => onUpdateMatch(m.id, { venue: e.target.value })}
                          placeholder="Venue"
                          className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    )}

                    {/* Main Matchup & Score Row */}
                    {(() => {
                      const outcome = resolveDisplayedOutcome(m);
                      const homeWon = outcome === 'home_win';
                      const awayWon = outcome === 'away_win';
                      const isDraw = outcome === 'draw';
                      return (
                        <div className="space-y-3">
                          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                            <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                              <div className="flex items-center justify-end gap-2 min-w-0">
                                {outcome && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                                      homeWon
                                        ? 'border border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                                        : isDraw
                                        ? 'border border-sky-400/40 bg-sky-500/10 text-sky-300'
                                        : 'border border-red-500/35 bg-red-500/10 text-red-300'
                                    }`}
                                  >
                                    {homeWon ? 'WIN' : isDraw ? 'DRAW' : 'LOST'}
                                  </span>
                                )}
                                <span
                                  className={`text-right text-sm sm:text-base font-semibold truncate ${
                                    homeWon
                                      ? 'text-[#F5D76E]'
                                      : awayWon
                                      ? 'text-slate-400'
                                      : 'text-white'
                                  }`}
                                >
                                  {m.homeTeamName}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isAdmin ? (
                                  <>
                                    <input
                                      type="number"
                                      min={0}
                                      step={allowDecimals ? 'any' : 1}
                                      aria-label={`${m.homeTeamName} score`}
                                      value={draft.home}
                                      onChange={(e) => setDraft(m, { home: e.target.value })}
                                      placeholder="-"
                                      className="w-12 h-9 rounded-xl border border-white/10 bg-black/40 text-center font-mono text-sm font-bold text-white focus:border-[#D4AF37] focus:outline-none tabular-nums"
                                    />
                                    <span className="font-mono text-xs text-slate-500">:</span>
                                    <input
                                      type="number"
                                      min={0}
                                      step={allowDecimals ? 'any' : 1}
                                      aria-label={`${m.awayTeamName} score`}
                                      value={draft.away}
                                      onChange={(e) => setDraft(m, { away: e.target.value })}
                                      placeholder="-"
                                      className="w-12 h-9 rounded-xl border border-white/10 bg-black/40 text-center font-mono text-sm font-bold text-white focus:border-[#D4AF37] focus:outline-none tabular-nums"
                                    />
                                  </>
                                ) : (
                                  <>
                                    <span className="w-11 h-9 rounded-xl border border-white/10 bg-black/40 inline-flex items-center justify-center font-mono text-sm font-bold text-white tabular-nums">
                                      {m.homeScore !== null ? m.homeScore : '-'}
                                    </span>
                                    <span className="font-mono text-xs text-slate-500">:</span>
                                    <span className="w-11 h-9 rounded-xl border border-white/10 bg-black/40 inline-flex items-center justify-center font-mono text-sm font-bold text-white tabular-nums">
                                      {m.awayScore !== null ? m.awayScore : '-'}
                                    </span>
                                  </>
                                )}
                              </div>

                              <div className="flex items-center justify-start gap-2 min-w-0">
                                <span
                                  className={`text-left text-sm sm:text-base font-semibold truncate ${
                                    awayWon
                                      ? 'text-[#F5D76E]'
                                      : homeWon
                                      ? 'text-slate-400'
                                      : 'text-white'
                                  }`}
                                >
                                  {m.awayTeamName}
                                </span>
                                {outcome && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                                      awayWon
                                        ? 'border border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                                        : isDraw
                                        ? 'border border-sky-400/40 bg-sky-500/10 text-sky-300'
                                        : 'border border-red-500/35 bg-red-500/10 text-red-300'
                                    }`}
                                  >
                                    {awayWon ? 'WIN' : isDraw ? 'DRAW' : 'LOST'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {isAdmin && (
                              <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                                {((!allowDraws &&
                                  draft.home.trim() !== '' &&
                                  draft.away.trim() !== '' &&
                                  parseFloat(draft.home) === parseFloat(draft.away)) ||
                                  draft.winnerTeamId) && (
                                  <select
                                    aria-label={`${m.matchCode} tiebreaker winner`}
                                    value={draft.winnerTeamId}
                                    onChange={(e) =>
                                      setDraft(m, { winnerTeamId: e.target.value })
                                    }
                                    className="rounded-xl border border-amber-500/40 bg-black/40 px-2.5 py-1.5 text-xs text-amber-200 focus:border-[#D4AF37]/80 focus:outline-none"
                                  >
                                    <option value="">
                                      {!allowDraws ? 'Select Winner*' : 'Tiebreaker Winner'}
                                    </option>
                                    {m.homeTeamId && (
                                      <option value={m.homeTeamId}>W: {m.homeTeamName}</option>
                                    )}
                                    {m.awayTeamId && (
                                      <option value={m.awayTeamId}>W: {m.awayTeamName}</option>
                                    )}
                                  </select>
                                )}

                                <select
                                  aria-label="Match status"
                                  value={draft.status}
                                  onChange={(e) =>
                                    setDraft(m, { status: e.target.value as MatchStatus })
                                  }
                                  className="rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-slate-200 focus:border-[#D4AF37]/80 focus:outline-none"
                                >
                                  {STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  onClick={() => handleSaveMatchResult(m)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
                                >
                                  <Save size={13} />
                                  <span>Save Result</span>
                                </button>

                                {(m.status === 'Completed' ||
                                  m.homeScore !== null ||
                                  m.awayScore !== null ||
                                  Boolean(m.resultType)) && (
                                  <button
                                    type="button"
                                    onClick={() => handleResetMatch(m)}
                                    title="Reset Match"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-white/10 text-xs text-slate-300 hover:border-red-500/40 hover:text-red-300 transition-colors"
                                  >
                                    <RotateCcw size={12} />
                                    <span>Reset</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Admin Quick Result Selection Bar (WIN / LOST / DRAW) */}
                          {isAdmin && (
                            <div className="apple-subcard rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 border border-white/[0.06]">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-medium text-slate-400 mr-1 truncate max-w-[140px]">
                                  {m.homeTeamName}:
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQuickResult(m, 'home_win')}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all active:scale-[0.98] ${
                                    homeWon
                                      ? 'border-emerald-400 bg-emerald-500 text-[#05070E]'
                                      : 'border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/25 text-emerald-200'
                                  }`}
                                >
                                  WIN
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQuickResult(m, 'away_win')}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all active:scale-[0.98] ${
                                    awayWon
                                      ? 'border-red-400 bg-red-500 text-white'
                                      : 'border-red-500/40 bg-red-500/12 hover:bg-red-500/25 text-red-200'
                                  }`}
                                >
                                  LOST
                                </button>
                              </div>

                              {allowDraws && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickResult(m, 'draw')}
                                  className={`px-3 py-1 rounded-lg border text-[11px] font-bold transition-all active:scale-[0.98] ${
                                    isDraw
                                      ? 'border-sky-400 bg-sky-500 text-[#05070E]'
                                      : 'border-sky-400/40 bg-sky-500/12 hover:bg-sky-500/25 text-sky-200'
                                  }`}
                                >
                                  DRAW
                                </button>
                              )}

                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-medium text-slate-400 mr-1 truncate max-w-[140px]">
                                  {m.awayTeamName}:
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQuickResult(m, 'away_win')}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all active:scale-[0.98] ${
                                    awayWon
                                      ? 'border-emerald-400 bg-emerald-500 text-[#05070E]'
                                      : 'border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/25 text-emerald-200'
                                  }`}
                                >
                                  WIN
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQuickResult(m, 'home_win')}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all active:scale-[0.98] ${
                                    homeWon
                                      ? 'border-red-400 bg-red-500 text-white'
                                      : 'border-red-500/40 bg-red-500/12 hover:bg-red-500/25 text-red-200'
                                  }`}
                                >
                                  LOST
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
