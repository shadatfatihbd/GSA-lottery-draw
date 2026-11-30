import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Share2,
  SlidersHorizontal,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  getEffectiveStatLabels,
  getGamePresetById,
  getTieBreakRuleLabel,
  inferGamePresetFromSportName,
} from '../constants/gamePresets';
import {
  FixtureConfig,
  FixtureMatch,
  KnockoutBracketFormat,
  MatchStatus,
  TieBreakPlayoffFormat,
  TieBreakRule,
  TournamentGroup,
  TournamentStageStep,
  TournamentTeam,
  TournamentWorkspace,
} from '../types/tournamentSystem';
import {
  analyzeTop4Qualification,
  computePointsTable,
  generateTieBreakMatches,
} from '../utils/fixtureEngine';
import { copyToClipboard } from '../utils/shareUtils';
import {
  exportPointsTablePdf,
  exportPointsTablePng,
  formatPointsTableText,
  NamedPointsTable,
} from '../utils/tournamentExports';
import { TournamentStatusBar } from './TournamentStatusBar';

interface PointsTableViewProps {
  config: FixtureConfig;
  teams: TournamentTeam[];
  groups: TournamentGroup[];
  leagueMatches: FixtureMatch[];
  tieBreakMatches?: FixtureMatch[];
  tieBreakFormat?: TieBreakPlayoffFormat;
  countTieBreakInLeague?: boolean;
  top4Finalized?: boolean;
  leagueCompletedConfirmed: boolean;
  progressSteps: TournamentStageStep[];
  championName: string | null;
  isAdmin: boolean;
  onUpdateConfig: (next: FixtureConfig) => void;
  onToggleLeagueConfirmed: (confirmed: boolean) => void;
  onCreateTieBreakMatches?: (
    matches: FixtureMatch[],
    format: TieBreakPlayoffFormat
  ) => void;
  onUpdateTieBreakMatch?: (matchId: string, patch: Partial<FixtureMatch>) => void;
  onResetTieBreakMatches?: (groupId?: string) => void;
  onUpdateWorkspaceTieBreakSettings?: (
    patch: Partial<
      Pick<
        TournamentWorkspace,
        'tieBreakFormat' | 'countTieBreakInLeague' | 'top4Finalized'
      >
    >
  ) => void;
  onFinalizeTop4?: (orderedTop4: TournamentTeam[]) => void;
  onQualifyToPlayoff: (
    qualifiedTeams: TournamentTeam[],
    format: KnockoutBracketFormat,
    sourceLabel: string
  ) => void;
  onGoToSchedule: () => void;
  onGoToKnockout?: () => void;
}

export function PointsTableView({
  config,
  teams,
  groups,
  leagueMatches,
  tieBreakMatches = [],
  tieBreakFormat = 'single',
  countTieBreakInLeague = false,
  top4Finalized = false,
  leagueCompletedConfirmed,
  progressSteps,
  championName,
  isAdmin,
  onUpdateConfig,
  onToggleLeagueConfirmed,
  onCreateTieBreakMatches,
  onUpdateTieBreakMatch,
  onResetTieBreakMatches,
  onUpdateWorkspaceTieBreakSettings,
  onFinalizeTop4,
  onQualifyToPlayoff,
  onGoToSchedule,
  onGoToKnockout,
}: PointsTableViewProps) {
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [qualificationNotice, setQualificationNotice] = useState<string | null>(null);
  const [tbDrafts, setTbDrafts] = useState<
    Record<
      string,
      {
        home: string;
        away: string;
        status: MatchStatus;
        winnerTeamId: string;
      }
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
  const participantLabel = config.participantMode === 'players' ? 'PLAYER' : 'TEAM';

  const analysis = useMemo(
    () =>
      analyzeTop4Qualification(teams, leagueMatches, tieBreakMatches, config, {
        leagueCompletedConfirmed,
        countTieBreakInLeague,
        top4Finalized,
      }),
    [
      teams,
      leagueMatches,
      tieBreakMatches,
      config,
      leagueCompletedConfirmed,
      countTieBreakInLeague,
      top4Finalized,
    ]
  );

  const overallStandings = analysis.standings;

  const tables: NamedPointsTable[] = useMemo(() => {
    if (teams.length === 0) return [];
    if (groups.length > 0) {
      return groups.map((g) => ({
        title: g.name,
        rows: computePointsTable(teams, leagueMatches, config, {
          groupId: g.id,
          groupName: g.name,
          qualifyCount: config.qualifyPerGroup,
          tieBreakMatches: countTieBreakInLeague ? tieBreakMatches : undefined,
        }),
      }));
    }
    return [
      {
        title: 'Overall Standings · ECC Top 4 Playoff Race',
        rows: overallStandings,
      },
    ];
  }, [
    teams,
    groups,
    leagueMatches,
    config,
    overallStandings,
    countTieBreakInLeague,
    tieBreakMatches,
  ]);

  const showDrawsCol = useMemo(
    () => allowDraws || overallStandings.some((r) => r.draws > 0),
    [allowDraws, overallStandings]
  );

  const showByeCol = useMemo(
    () =>
      leagueMatches.some((m) => Boolean(m.isBye)) ||
      overallStandings.some((r) => (r.byeWins || 0) + (r.byeLosses || 0) > 0),
    [leagueMatches, overallStandings]
  );

  const top4Rows = useMemo(() => overallStandings.slice(0, 4), [overallStandings]);
  const canLaunchTop4 = analysis.canFinalizeTop4;

  const getTbDraft = (m: FixtureMatch) =>
    tbDrafts[m.id] || {
      home: m.homeScore !== null ? String(m.homeScore) : '',
      away: m.awayScore !== null ? String(m.awayScore) : '',
      status: m.status,
      winnerTeamId: m.winnerTeamId || '',
    };

  const setTbDraft = (
    m: FixtureMatch,
    patch: Partial<{ home: string; away: string; status: MatchStatus; winnerTeamId: string }>
  ) => {
    setTbDrafts((prev) => ({
      ...prev,
      [m.id]: { ...getTbDraft(m), ...patch },
    }));
  };

  const handleSaveTbMatch = (m: FixtureMatch) => {
    if (!onUpdateTieBreakMatch) return;
    setQualificationNotice(null);
    const d = getTbDraft(m);
    const hasH = d.home.trim() !== '';
    const hasA = d.away.trim() !== '';
    const parseVal = (raw: string) => {
      const n = parseFloat(raw);
      return Number.isFinite(n) ? Math.max(0, Number(n.toFixed(2))) : 0;
    };
    const hs = hasH ? parseVal(d.home) : null;
    const as = hasA ? parseVal(d.away) : null;

    let nextStatus = d.status;
    if (hs !== null && as !== null && nextStatus === 'Scheduled') {
      nextStatus = 'Completed';
    }

    let winnerId: string | null = null;
    if (nextStatus === 'Completed') {
      if (hs === null || as === null) {
        if (d.winnerTeamId && (d.winnerTeamId === m.homeTeamId || d.winnerTeamId === m.awayTeamId)) {
          winnerId = d.winnerTeamId;
        } else {
          setQualificationNotice(
            `Enter scores for ${m.matchCode} or select the winning ${participantLabel.toLowerCase()} before saving.`
          );
          return;
        }
      } else if (hs > as) {
        winnerId = m.homeTeamId;
      } else if (as > hs) {
        winnerId = m.awayTeamId;
      } else if (!allowDraws) {
        if (d.winnerTeamId && (d.winnerTeamId === m.homeTeamId || d.winnerTeamId === m.awayTeamId)) {
          winnerId = d.winnerTeamId;
        } else {
          setQualificationNotice(
            `${config.sportName} is drawless. Scores for ${m.matchCode} are equal (${hs}-${as}) — select a Tiebreaker winner.`
          );
          return;
        }
      } else if (d.winnerTeamId && (d.winnerTeamId === m.homeTeamId || d.winnerTeamId === m.awayTeamId)) {
        winnerId = d.winnerTeamId;
      }
    }

    onUpdateTieBreakMatch(m.id, {
      homeScore: hs,
      awayScore: as,
      status: nextStatus,
      winnerTeamId: winnerId,
    });

    setTbDrafts((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
  };

  const handleResetTbMatch = (m: FixtureMatch) => {
    if (!onUpdateTieBreakMatch) return;
    onUpdateTieBreakMatch(m.id, {
      homeScore: null,
      awayScore: null,
      winnerTeamId: null,
      status: 'Scheduled',
    });
    setTbDrafts((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
  };

  const handleGenerateGroupTieBreak = (
    tg: (typeof analysis.tieGroups)[number],
    nextRoundNumber: number
  ) => {
    if (!onCreateTieBreakMatches) return;
    setQualificationNotice(null);
    const groupTeams: TournamentTeam[] = tg.teams.map((r, i) => ({
      id: r.teamId,
      name: r.teamName,
      logoUrl: r.logoUrl,
      seed: i + 1,
      groupId: r.groupId,
    }));
    const existingMax = Math.max(0, ...tieBreakMatches.map((m) => m.matchNumber));
    const generated = generateTieBreakMatches(groupTeams, tieBreakFormat, config, {
      tieBreakGroupId: tg.id,
      tieBreakRound: nextRoundNumber,
      startingMatchNumber: existingMax + 1,
    });
    onCreateTieBreakMatches(generated, tieBreakFormat);
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(formatPointsTableText(config, tables));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleShare = async () => {
    const text = formatPointsTableText(config, tables);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${config.tournamentName} — ECC Points Table`,
          text,
        });
        return;
      } catch {
        // Fallback
      }
    }
    await handleCopy();
  };

  const buildOrderedTop4Teams = (): TournamentTeam[] =>
    analysis.orderedTop4.map((row, idx) => ({
      id: row.teamId,
      name: row.teamName,
      logoUrl: row.logoUrl,
      seed: idx + 1,
    }));

  const handleFinalizeTop4Only = () => {
    setQualificationNotice(null);
    if (analysis.hasBlockingTie) {
      setQualificationNotice(
        'Resolve all qualification tie-break matches below before locking Top 4 standings.'
      );
      return;
    }
    if (!canLaunchTop4) {
      setQualificationNotice(
        'Complete all league matches or confirm completion before locking Top 4.'
      );
      return;
    }
    if (!leagueCompletedConfirmed) {
      onToggleLeagueConfirmed(true);
    }
    onFinalizeTop4?.(buildOrderedTop4Teams());
  };

  const handleGenerateTop4Playoff = () => {
    setQualificationNotice(null);
    if (teams.length < 4) {
      setQualificationNotice(
        `At least 4 ${participantLabel.toLowerCase()}s are required for the ECC Top 4 Playoff system.`
      );
      return;
    }
    if (analysis.hasBlockingTie) {
      setQualificationNotice(
        'Tie-Break Required: Cannot generate ECC Top 4 Playoff while Top 4 qualification or Qualifier 1 seeding is tied. Resolve tie-break matches first.'
      );
      return;
    }
    if (!leagueCompletedConfirmed && !analysis.allLeagueCompleted) {
      setQualificationNotice(
        'Please complete all league/group matches or check the administrator confirmation box below before qualifying Top 4.'
      );
      return;
    }

    const qualifiedTeams = buildOrderedTop4Teams();
    if (!leagueCompletedConfirmed) {
      onToggleLeagueConfirmed(true);
    }
    onFinalizeTop4?.(qualifiedTeams);

    onQualifyToPlayoff(
      qualifiedTeams,
      'top4_playoff',
      'ECC Top 4 Playoff (Confirmed Points Table Top 4)'
    );
  };

  const whatsAppUrl = `https://wa.me/?text=${encodeURIComponent(
    formatPointsTableText(config, tables)
  )}`;

  if (teams.length === 0) {
    return (
      <section className="apple-glass rounded-2xl p-8 text-center space-y-4">
        <Trophy size={32} className="mx-auto text-[#D4AF37]" />
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
          Points Table Not Available Yet
        </h1>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Add participants and generate a Round Robin, League, or Group Stage fixture first to track standings and qualify the Top 4 for ECC Playoffs.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Live ECC Tournament Status Tracker */}
      <TournamentStatusBar steps={progressSteps} championName={championName} />

      {/* Header & Controls */}
      <section className="apple-glass-gold rounded-2xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="text-xs font-medium text-[#D4AF37]">
              ECC Sports Tournament Management · {config.sportName} ·{' '}
              {allowDraws ? 'Standard Scoring' : 'Drawless Mode'}
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {config.tournamentName} — Points Table
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowRules((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
              >
                <SlidersHorizontal size={13} />
                <span>Scoring & Tie-Break Rules</span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoToSchedule}
              className="px-3.5 py-2 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              {isAdmin ? 'Enter Match Scores' : 'View Match Schedule'}
            </button>
          </div>
        </div>

        {/* Adjustable Scoring Rules Bar */}
        {isAdmin && showRules && (
          <div className="apple-subcard rounded-xl p-4 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Win Points</label>
                <input
                  type="number"
                  step="any"
                  value={config.pointRules.win}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      pointRules: {
                        ...config.pointRules,
                        win: parseFloat(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-white font-mono focus:border-[#D4AF37]/80 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Draw Points</label>
                <input
                  type="number"
                  step="any"
                  disabled={!allowDraws}
                  value={allowDraws ? config.pointRules.draw : 0}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      pointRules: {
                        ...config.pointRules,
                        draw: parseFloat(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-white font-mono disabled:opacity-40 focus:border-[#D4AF37]/80 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Loss Points</label>
                <input
                  type="number"
                  step="any"
                  value={config.pointRules.loss}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      pointRules: {
                        ...config.pointRules,
                        loss: parseFloat(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-white font-mono focus:border-[#D4AF37]/80 focus:outline-none"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-slate-400 mb-1">League Tie-Break Order</label>
                <select
                  value={config.tieBreakRule}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      tieBreakRule: e.target.value as TieBreakRule,
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-white focus:border-[#D4AF37]/80 focus:outline-none"
                >
                  {(
                    [
                      'points_gd_gf_wins',
                      'points_h2h_gd_wins',
                      'points_h2h_wins_gd',
                      'points_wins_gd_gf',
                      'points_gf_gd_wins',
                    ] as TieBreakRule[]
                  ).map((rule) => (
                    <option key={rule} value={rule}>
                      {getTieBreakRuleLabel(rule, statLabels)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.07]">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDraws}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        allowDraws: e.target.checked,
                        pointRules: {
                          ...config.pointRules,
                          draw: e.target.checked ? config.pointRules.draw || 1 : 0,
                        },
                      })
                    }
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  <span>Allow Drawn Matches in League Stage</span>
                </label>

                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.excludeByeFromPlayed !== false}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        excludeByeFromPlayed: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  <span>Exclude BYE from Real Played Matches (MP)</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-slate-400">Stat Labels:</span>
                <input
                  type="text"
                  maxLength={5}
                  value={statLabels.forShort}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      statLabels: { ...statLabels, forShort: e.target.value },
                    })
                  }
                  className="w-14 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-center font-mono text-white"
                  title="For short label"
                />
                <input
                  type="text"
                  maxLength={5}
                  value={statLabels.againstShort}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      statLabels: { ...statLabels, againstShort: e.target.value },
                    })
                  }
                  className="w-14 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-center font-mono text-white"
                  title="Against short label"
                />
                <input
                  type="text"
                  maxLength={5}
                  value={statLabels.diffShort}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      statLabels: { ...statLabels, diffShort: e.target.value },
                    })
                  }
                  className="w-14 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-center font-mono text-white"
                  title="Difference short label"
                />
              </div>
            </div>
          </div>
        )}

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportPointsTablePdf(config, tables)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <FileText size={14} />
            <span>Download Points PDF</span>
          </button>

          <button
            type="button"
            onClick={() => exportPointsTablePng(config, tables)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <ImageIcon size={14} />
            <span>Download Points PNG</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy Table'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <Share2 size={14} />
            <span>Share</span>
          </button>

          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.14] text-xs font-medium text-emerald-300 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <span>WhatsApp</span>
          </a>
        </div>
      </section>

      {/* ECC Top 4 Playoff Qualification Panel */}
      <section className="apple-glass-gold rounded-2xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/[0.08] pb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#F5D76E]">
                ECC Top 4 Playoff Qualification
              </h2>
              {analysis.hasBlockingTie && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-500/50 bg-amber-500/15 text-[11px] font-mono font-bold text-amber-300">
                  <AlertTriangle size={11} />
                  TIE-BREAK REQUIRED
                </span>
              )}
              {analysis.top4Finalized && !analysis.hasBlockingTie && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-500/45 bg-emerald-500/15 text-[11px] font-mono font-bold text-emerald-300">
                  <CheckCircle2 size={11} />
                  TOP 4 LOCKED
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              1st & 2nd qualify for Qualifier 1 · 3rd & 4th qualify for Eliminator. Equal-point ties affecting Top 4 qualification automatically trigger Tie-Break matches; mathematically eliminated teams below Top 4 are ranked by regular league rules.
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono text-xs text-slate-300 tabular-nums">
              League Matches: {analysis.completedLeagueCount}/{analysis.playableLeagueCount} Completed
            </div>
            {analysis.byeTotalCount > 0 && (
              <div className="font-mono text-[11px] text-sky-300 tabular-nums">
                BYE Fixtures: {analysis.byeCompletedCount}/{analysis.byeTotalCount} Settled
              </div>
            )}
          </div>
        </div>

        {/* Exact Top 4 Qualification Allocation Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((idx) => {
            const row = top4Rows[idx];
            const isTieBlocked = row?.qualificationStatus === 'tiebreak_required';
            const pathTag =
              idx === 0
                ? '1st — QUALIFIER 1'
                : idx === 1
                ? '2nd — QUALIFIER 1'
                : idx === 2
                ? '3rd — ELIMINATOR'
                : '4th — ELIMINATOR';
            return (
              <div
                key={pathTag}
                className={`rounded-xl border p-3.5 space-y-1 ${
                  isTieBlocked
                    ? 'border-amber-500/55 bg-amber-500/[0.12]'
                    : idx < 2
                    ? 'border-[#D4AF37]/45 bg-[#D4AF37]/10'
                    : 'border-emerald-500/35 bg-emerald-500/[0.07]'
                }`}
              >
                <div
                  className={`font-mono text-[11px] font-semibold ${
                    isTieBlocked
                      ? 'text-amber-300'
                      : idx < 2
                      ? 'text-[#F5D76E]'
                      : 'text-emerald-300'
                  }`}
                >
                  {isTieBlocked ? `POS #${idx + 1} · TIE-BREAK REQUIRED` : pathTag}
                </div>
                <div className="text-sm font-semibold text-white truncate">
                  {isTieBlocked ? 'Pending Tie-Break' : row ? row.teamName : 'Pending'}
                </div>
                <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {row
                    ? `${row.points} PTS · ${statLabels.diffShort} ${row.gd > 0 ? `+${row.gd}` : row.gd}`
                    : '-'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Admin Confirmation Gate */}
        {isAdmin ? (
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-2 border-t border-white/[0.08]">
            <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={leagueCompletedConfirmed || analysis.allLeagueCompleted}
                onChange={(e) => onToggleLeagueConfirmed(e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              <span>
                {analysis.allLeagueCompleted
                  ? 'All League / Group Stage Matches Completed'
                  : 'Confirm League Stage Completed (Enable Qualification Lock & Tie-Break Check)'}
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onFinalizeTop4 && !analysis.top4Finalized && (
                <button
                  type="button"
                  onClick={handleFinalizeTop4Only}
                  disabled={!canLaunchTop4}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 disabled:opacity-40 disabled:cursor-not-allowed text-[#F5D76E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  <CheckCircle2 size={14} />
                  <span>Lock Top 4</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleGenerateTop4Playoff}
                disabled={!canLaunchTop4}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 disabled:cursor-not-allowed text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
              >
                {canLaunchTop4 ? <GitBranch size={15} /> : <Lock size={15} />}
                <span>Generate ECC Top 4 Playoff Bracket</span>
              </button>

              {onGoToKnockout && analysis.top4Finalized && (
                <button
                  type="button"
                  onClick={onGoToKnockout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-white"
                >
                  <span>View Playoff Bracket</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="pt-2 border-t border-white/[0.08] flex items-center gap-2 text-xs text-slate-400">
            <Lock size={13} className="text-[#D4AF37] shrink-0" />
            <span>
              Standings update automatically from official match results. Admin login is required to modify scoring rules, run tie-breaks, or launch Playoffs.
            </span>
          </div>
        )}

        {qualificationNotice && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0 text-amber-400" />
            <span>{qualificationNotice}</span>
          </div>
        )}
      </section>

      {/* Qualification Tie-Break Play-Off Resolution Panel */}
      {(analysis.tieGroups.length > 0 || tieBreakMatches.length > 0) && (
        <section className="rounded-2xl border border-amber-500/45 bg-amber-500/[0.06] backdrop-blur-md p-5 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-amber-500/20 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-amber-300">
                <Swords size={15} />
                <span>QUALIFICATION TIE-BREAK PLAY-OFF SYSTEM</span>
              </div>
              <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-white">
                Equal-Points Qualification Tie Resolution
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Boundary-Only Rule: Only equal-point contenders affecting the Top 4 cutline or Qualifier 1 seeding trigger Tie-Break play-offs. Resolving all tie-breaks automatically confirms Top 4 and generates the Playoff bracket.
              </p>
            </div>

            {isAdmin && onUpdateWorkspaceTieBreakSettings && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-xs">
                <select
                  aria-label="Tie-break playoff format"
                  value={tieBreakFormat}
                  onChange={(e) =>
                    onUpdateWorkspaceTieBreakSettings({
                      tieBreakFormat: e.target.value as TieBreakPlayoffFormat,
                    })
                  }
                  className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="single">Format: Single Match Tie-Break</option>
                  <option value="two_match">Format: Two-Match Tie-Break (H/A)</option>
                </select>

                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-white/10 bg-black/40 text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={countTieBreakInLeague}
                    onChange={(e) =>
                      onUpdateWorkspaceTieBreakSettings({
                        countTieBreakInLeague: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 accent-[#D4AF37]"
                  />
                  <span>Count in League Table Stats</span>
                </label>
              </div>
            )}
          </div>

          {analysis.tieGroups.map((tg) => {
            const statusMeta =
              tg.status === 'resolved'
                ? {
                    label: 'Tie-Break Resolved',
                    cls: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300',
                  }
                : tg.status === 'still_tied'
                ? {
                    label: 'Still Tied · Extra Round Needed',
                    cls: 'border-red-500/45 bg-red-500/15 text-red-200',
                  }
                : tg.status === 'in_progress'
                ? {
                    label: 'Tie-Break In Progress',
                    cls: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
                  }
                : {
                    label: 'Tie-Break Matches Required',
                    cls: 'border-amber-500/50 bg-amber-500/20 text-amber-200',
                  };

            return (
              <div
                key={tg.id}
                className="apple-subcard rounded-2xl p-4 sm:p-5 space-y-4 border border-white/10"
              >
                {/* Tied Group Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/[0.08] pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-md border font-mono text-[11px] font-semibold ${statusMeta.cls}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="font-mono text-xs text-[#F5D76E] font-bold">
                        {tg.points} PTS · Positions #{tg.rankStart}–#{tg.rankEnd}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-white">
                      {tg.teams.map((t) => t.teamName).join(', ')} tied at {tg.points} pts — affects{' '}
                      <span className="text-amber-300">{tg.reason}</span>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {tg.matches.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => handleGenerateGroupTieBreak(tg, 1)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98]"
                        >
                          <Swords size={13} />
                          <span>Generate Tie-Break Matches</span>
                        </button>
                      ) : (
                        <>
                          {tg.status === 'still_tied' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleGenerateGroupTieBreak(tg, (tg.latestRound || 1) + 1)
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all"
                            >
                              <Plus size={13} />
                              <span>Generate Round {(tg.latestRound || 1) + 1}</span>
                            </button>
                          )}
                          {onResetTieBreakMatches && (
                            <button
                              type="button"
                              onClick={() => onResetTieBreakMatches(tg.id)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs text-red-200"
                            >
                              <RotateCcw size={12} />
                              <span>Reset Tie-Break</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Tie-Break Matches List + Mini Standings */}
                {tg.matches.length > 0 && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    <div className="xl:col-span-7 space-y-2.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Tie-Break Matches ({tg.matches.filter((m) => m.status === 'Completed').length}/
                        {tg.matches.length} Completed)
                      </div>

                      {tg.matches.map((m) => {
                        const d = getTbDraft(m);
                        const isTiedVal =
                          d.home.trim() !== '' &&
                          d.away.trim() !== '' &&
                          parseFloat(d.home) === parseFloat(d.away);

                        return (
                          <div
                            key={m.id}
                            className="rounded-xl border border-white/[0.08] bg-black/45 p-3 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                              <div>
                                <span className="text-[#F5D76E] font-bold mr-2">
                                  {m.matchCode}
                                </span>
                                <span>{m.roundLabel}</span>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded border ${
                                  m.status === 'Completed'
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                    : 'border-white/10 text-slate-300'
                                }`}
                              >
                                {m.status}
                              </span>
                            </div>

                            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                              <div
                                className={`text-right text-xs sm:text-sm font-semibold truncate ${
                                  m.winnerTeamId === m.homeTeamId ? 'text-[#F5D76E]' : 'text-white'
                                }`}
                              >
                                {m.homeTeamName}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isAdmin ? (
                                  <>
                                    <input
                                      type="number"
                                      min={0}
                                      step={allowDecimals ? 'any' : 1}
                                      aria-label={`${m.matchCode} ${m.homeTeamName} score`}
                                      value={d.home}
                                      onChange={(e) => setTbDraft(m, { home: e.target.value })}
                                      placeholder="-"
                                      className="w-12 h-8 rounded-lg border border-white/15 bg-black/60 text-center font-mono text-xs font-bold text-white tabular-nums focus:border-[#D4AF37] focus:outline-none"
                                    />
                                    <span className="font-mono text-xs text-slate-500">:</span>
                                    <input
                                      type="number"
                                      min={0}
                                      step={allowDecimals ? 'any' : 1}
                                      aria-label={`${m.matchCode} ${m.awayTeamName} score`}
                                      value={d.away}
                                      onChange={(e) => setTbDraft(m, { away: e.target.value })}
                                      placeholder="-"
                                      className="w-12 h-8 rounded-lg border border-white/15 bg-black/60 text-center font-mono text-xs font-bold text-white tabular-nums focus:border-[#D4AF37] focus:outline-none"
                                    />
                                  </>
                                ) : (
                                  <>
                                    <span className="w-10 h-8 rounded-lg border border-white/10 bg-black/50 inline-flex items-center justify-center font-mono text-xs font-bold text-white">
                                      {m.homeScore !== null ? m.homeScore : '-'}
                                    </span>
                                    <span className="font-mono text-xs text-slate-500">:</span>
                                    <span className="w-10 h-8 rounded-lg border border-white/10 bg-black/50 inline-flex items-center justify-center font-mono text-xs font-bold text-white">
                                      {m.awayScore !== null ? m.awayScore : '-'}
                                    </span>
                                  </>
                                )}
                              </div>

                              <div
                                className={`text-left text-xs sm:text-sm font-semibold truncate ${
                                  m.winnerTeamId === m.awayTeamId ? 'text-[#F5D76E]' : 'text-white'
                                }`}
                              >
                                {m.awayTeamName}
                              </div>
                            </div>

                            {isAdmin && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    aria-label={`${m.matchCode} status`}
                                    value={d.status}
                                    onChange={(e) =>
                                      setTbDraft(m, { status: e.target.value as MatchStatus })
                                    }
                                    className="rounded-lg border border-white/10 bg-black/50 px-2 py-1 text-[11px] text-slate-200"
                                  >
                                    <option value="Scheduled">Scheduled</option>
                                    <option value="Live">Live</option>
                                    <option value="Completed">Completed</option>
                                  </select>

                                  {(isTiedVal || !allowDraws || d.winnerTeamId) && (
                                    <select
                                      aria-label={`${m.matchCode} tiebreaker winner`}
                                      value={d.winnerTeamId}
                                      onChange={(e) =>
                                        setTbDraft(m, { winnerTeamId: e.target.value })
                                      }
                                      className="rounded-lg border border-amber-500/35 bg-black/50 px-2 py-1 text-[11px] text-amber-200"
                                    >
                                      <option value="">
                                        {!allowDraws && isTiedVal
                                          ? 'Select Tiebreaker Winner*'
                                          : 'Optional Tiebreaker Winner'}
                                      </option>
                                      {m.homeTeamId && (
                                        <option value={m.homeTeamId}>
                                          Winner: {m.homeTeamName}
                                        </option>
                                      )}
                                      {m.awayTeamId && (
                                        <option value={m.awayTeamId}>
                                          Winner: {m.awayTeamName}
                                        </option>
                                      )}
                                    </select>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveTbMatch(m)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-[11px] font-bold"
                                  >
                                    <Save size={11} />
                                    <span>Save</span>
                                  </button>
                                  {(m.status === 'Completed' || m.homeScore !== null) && (
                                    <button
                                      type="button"
                                      onClick={() => handleResetTbMatch(m)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:text-white"
                                    >
                                      <RotateCcw size={11} />
                                      <span>Reset</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Tie-Break Mini-Standings */}
                    <div className="xl:col-span-5 space-y-2.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Tie-Break Mini-Standings
                      </div>
                      <div className="rounded-xl border border-white/[0.08] bg-black/45 overflow-hidden">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-white/[0.08] bg-black/40 font-mono text-[10px] text-slate-400">
                              <th className="py-2 px-3">#</th>
                              <th className="py-2 px-2">{participantLabel}</th>
                              <th className="py-2 px-2 text-right">MP</th>
                              <th className="py-2 px-2 text-right">W</th>
                              <th className="py-2 px-2 text-right">{statLabels.diffShort}</th>
                              <th className="py-2 px-3 text-right text-[#F5D76E]">PTS</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {tg.miniStandings.map((ms, idx) => {
                              const overallPos = tg.rankStart + idx;
                              const qualifiesTop4 = overallPos <= 4 && tg.status === 'resolved';
                              return (
                                <tr
                                  key={ms.teamId}
                                  className={qualifiesTop4 ? 'bg-emerald-500/[0.08]' : ''}
                                >
                                  <td className="py-2 px-3 font-mono text-slate-400">
                                    #{overallPos}
                                  </td>
                                  <td className="py-2 px-2 font-semibold text-white truncate max-w-[140px]">
                                    {ms.teamName}
                                  </td>
                                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                                    {ms.played}
                                  </td>
                                  <td className="py-2 px-2 text-right font-mono text-emerald-300">
                                    {ms.wins}
                                  </td>
                                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                                    {ms.gd > 0 ? `+${ms.gd}` : ms.gd}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold text-[#F5D76E]">
                                    {ms.points}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {countTieBreakInLeague
                          ? 'Tie-break results are also included in the main league table stats.'
                          : 'Tie-break results determine qualification ranking only; main league table stats stay untouched.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Standings Tables */}
      <div className="space-y-6">
        {tables.map((tbl) => (
          <section key={tbl.title} className="apple-glass rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-white/[0.025] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#F5D76E]">
                {tbl.title}
              </h2>
              <span className="font-mono text-xs text-slate-400">
                Win {config.pointRules.win}
                {allowDraws ? ` · Draw ${config.pointRules.draw}` : ' · No Draws'} · Loss{' '}
                {config.pointRules.loss}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-black/30 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4 w-12">POS</th>
                    <th className="py-3 px-4 min-w-[200px]">{participantLabel}</th>
                    <th className="py-3 px-3 text-right">MP</th>
                    <th className="py-3 px-3 text-right">W</th>
                    {showDrawsCol && <th className="py-3 px-3 text-right">D</th>}
                    <th className="py-3 px-3 text-right">L</th>
                    {showByeCol && (
                      <th
                        className="py-3 px-3 text-right text-sky-300"
                        title="BYE Fixture Win/Loss Results"
                      >
                        BYE
                      </th>
                    )}
                    <th className="py-3 px-3 text-right" title={statLabels.forFull}>
                      {statLabels.forShort}
                    </th>
                    <th className="py-3 px-3 text-right" title={statLabels.againstFull}>
                      {statLabels.againstShort}
                    </th>
                    <th className="py-3 px-3 text-right" title={statLabels.diffFull}>
                      {statLabels.diffShort}
                    </th>
                    <th className="py-3 px-4 text-right text-[#D4AF37]">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {tbl.rows.map((row) => {
                    const isTieBlocked = row.qualificationStatus === 'tiebreak_required';
                    return (
                      <tr
                        key={row.teamId}
                        className={
                          isTieBlocked
                            ? 'bg-amber-500/[0.08] hover:bg-amber-500/[0.13] transition-colors'
                            : row.qualified
                            ? 'bg-[#D4AF37]/[0.07] hover:bg-[#D4AF37]/[0.12] transition-colors'
                            : 'hover:bg-white/[0.025] transition-colors'
                        }
                      >
                        <td className="py-3 px-4 font-mono text-xs text-slate-400 tabular-nums">
                          {String(row.position).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4 font-semibold text-white">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate">{row.teamName}</span>
                            {row.qualificationLabel ? (
                              <span
                                className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${
                                  isTieBlocked
                                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                                    : row.qualificationStatus === 'eliminated'
                                    ? 'border-slate-600/50 bg-slate-800/70 text-slate-400'
                                    : row.position <= 2
                                    ? 'border-[#D4AF37]/50 text-[#F5D76E]'
                                    : 'border-emerald-500/45 text-emerald-300'
                                }`}
                              >
                                {row.qualificationLabel}
                              </span>
                            ) : (
                              row.qualified && (
                                <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md border border-[#D4AF37]/45 text-[#F5D76E]">
                                  Q
                                </span>
                              )
                            )}
                            {row.tieBreakPlayed ? (
                              <span className="font-mono text-[10px] text-slate-400">
                                (TB: {row.tieBreakPoints ?? 0} pts)
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-200 tabular-nums">
                          {row.played}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-300 tabular-nums">
                          {row.wins}
                        </td>
                        {showDrawsCol && (
                          <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">
                            {row.draws}
                          </td>
                        )}
                        <td className="py-3 px-3 text-right font-mono text-red-300 tabular-nums">
                          {row.losses}
                        </td>
                        {showByeCol && (
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                            {(row.byeWins || 0) > 0 || (row.byeLosses || 0) > 0 ? (
                              <span className="text-sky-300">
                                {row.byeWins ? `${row.byeWins}W` : ''}
                                {row.byeWins && row.byeLosses ? ' / ' : ''}
                                {row.byeLosses ? `${row.byeLosses}L` : ''}
                              </span>
                            ) : (
                              <span className="text-slate-600">-</span>
                            )}
                          </td>
                        )}
                        <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">
                          {row.gf}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">
                          {row.ga}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-200 tabular-nums">
                          {row.gd > 0 ? `+${row.gd}` : row.gd}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#F5D76E] tabular-nums">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        {/* Combined overall standings when Group Stage is used */}
        {groups.length > 0 && overallStandings.length > 0 && (
          <section className="apple-glass rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-white/[0.025] border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                Combined Overall Rankings (Top 4 Playoff Seeding)
              </h2>
              <span className="text-xs font-medium text-[#D4AF37]">ECC Playoff Seed Order</span>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {overallStandings.map((row) => (
                <div
                  key={row.teamId}
                  className="px-5 py-3 flex items-center justify-between text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-slate-500 w-6 tabular-nums">
                      #{row.position}
                    </span>
                    <span className="font-semibold text-white truncate">{row.teamName}</span>
                    {row.qualificationLabel && (
                      <span
                        className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${
                          row.qualificationStatus === 'tiebreak_required'
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                            : row.qualificationStatus === 'eliminated'
                            ? 'border-slate-600/50 bg-slate-800/70 text-slate-400'
                            : 'border-[#D4AF37]/45 text-[#F5D76E]'
                        }`}
                      >
                        {row.qualificationLabel}
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                    {row.points} PTS · {statLabels.diffShort} {row.gd > 0 ? `+${row.gd}` : row.gd}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
