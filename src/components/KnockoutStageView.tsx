import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  Copy,
  Edit3,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  Save,
  Share2,
  Trophy,
} from 'lucide-react';
import {
  getGamePresetById,
  inferGamePresetFromSportName,
} from '../constants/gamePresets';
import { LotteryDraw } from '../types/tournament';
import {
  FixtureConfig,
  FixtureMatch,
  KnockoutBracketFormat,
  MatchStatus,
  TieResolutionMethod,
  TournamentGroup,
  TournamentStageStep,
  TournamentTeam,
} from '../types/tournamentSystem';
import {
  analyzeTop4Qualification,
  computePointsTable,
  generateDoubleEliminationBracket,
  generateSingleEliminationBracket,
  generateTop4PlayoffBracket,
} from '../utils/fixtureEngine';
import { copyToClipboard } from '../utils/shareUtils';
import {
  exportBracketPdf,
  exportBracketPng,
  exportTop4PlayoffPdf,
  exportTop4PlayoffPng,
  formatBracketText,
} from '../utils/tournamentExports';
import { TournamentStatusBar } from './TournamentStatusBar';

interface KnockoutStageViewProps {
  config: FixtureConfig;
  teams: TournamentTeam[];
  groups: TournamentGroup[];
  leagueMatches: FixtureMatch[];
  tieBreakMatches?: FixtureMatch[];
  countTieBreakInLeague?: boolean;
  top4Finalized?: boolean;
  leagueCompletedConfirmed: boolean;
  knockoutMatches: FixtureMatch[];
  knockoutFormat: KnockoutBracketFormat;
  knockoutSourceLabel: string;
  progressSteps: TournamentStageStep[];
  championName: string | null;
  runnerUpName: string | null;
  latestLotteryDraw: LotteryDraw | null;
  isAdmin: boolean;
  onToggleLeagueConfirmed: (confirmed: boolean) => void;
  onGenerateBracket: (payload: {
    matches: FixtureMatch[];
    format: KnockoutBracketFormat;
    sourceLabel: string;
  }) => void;
  onUpdateKnockoutMatch: (matchId: string, patch: Partial<FixtureMatch>) => void;
  onGoToPointsTable?: () => void;
  onRequestAdminLogin?: () => void;
}

const TIE_RESOLUTION_OPTIONS: TieResolutionMethod[] = [
  'Extra Time',
  'Penalty Shootout',
  'Super Over',
  'Tiebreaker',
  'Manual Winner Confirmation',
];

function TeamLogoBadge({ name, logoUrl }: { name: string; logoUrl?: string }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'TM';

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={name}
        className="w-6 h-6 rounded-lg object-cover border border-white/15 shrink-0"
      />
    );
  }
  return (
    <span className="w-6 h-6 rounded-lg border border-white/15 bg-white/[0.04] text-[10px] font-mono font-bold text-[#D4AF37] inline-flex items-center justify-center shrink-0">
      {initials}
    </span>
  );
}

export function KnockoutStageView({
  config,
  teams,
  groups,
  leagueMatches,
  tieBreakMatches = [],
  countTieBreakInLeague = false,
  top4Finalized = false,
  leagueCompletedConfirmed,
  knockoutMatches,
  knockoutFormat,
  knockoutSourceLabel,
  progressSteps,
  championName,
  runnerUpName,
  latestLotteryDraw,
  isAdmin,
  onToggleLeagueConfirmed,
  onGenerateBracket,
  onUpdateKnockoutMatch,
  onGoToPointsTable,
  onRequestAdminLogin,
}: KnockoutStageViewProps) {
  const [selectedFormat, setSelectedFormat] =
    useState<KnockoutBracketFormat>(knockoutFormat);
  const [sourceMode, setSourceMode] = useState<'standings' | 'groups' | 'teams' | 'lottery'>(
    teams.length >= 4 ? 'standings' : groups.length > 0 ? 'groups' : 'lottery'
  );
  const [teamCountLimit, setTeamCountLimit] = useState<number>(8);
  const [includeThirdPlace, setIncludeThirdPlace] = useState<boolean>(config.includeThirdPlace);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        home: string;
        away: string;
        status: MatchStatus;
        tieBreakWinnerId: string;
        tieResolutionMethod: TieResolutionMethod;
        tieResolutionNote: string;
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
  const allowDecimals = activePreset.allowDecimalScores || activePreset.id === 'other';

  const top4Analysis = useMemo(
    () =>
      teams.length >= 4
        ? analyzeTop4Qualification(teams, leagueMatches, tieBreakMatches, config, {
            leagueCompletedConfirmed,
            countTieBreakInLeague,
            top4Finalized,
          })
        : null,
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

  const playableLeague = useMemo(
    () => leagueMatches.filter((m) => !m.isBye),
    [leagueMatches]
  );
  const allLeagueCompleted =
    playableLeague.length > 0 &&
    playableLeague.every((m) => m.status === 'Completed');

  const getDraft = (m: FixtureMatch) =>
    drafts[m.id] || {
      home: m.homeScore !== null ? String(m.homeScore) : '',
      away: m.awayScore !== null ? String(m.awayScore) : '',
      status: m.status,
      tieBreakWinnerId: m.winnerTeamId || '',
      tieResolutionMethod:
        m.tieResolutionMethod || config.defaultTieResolution || 'Penalty Shootout',
      tieResolutionNote: m.tieResolutionNote || '',
    };

  const setDraft = (
    m: FixtureMatch,
    patch: Partial<{
      home: string;
      away: string;
      status: MatchStatus;
      tieBreakWinnerId: string;
      tieResolutionMethod: TieResolutionMethod;
      tieResolutionNote: string;
    }>
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [m.id]: { ...getDraft(m), ...patch },
    }));
  };

  const handleSaveBracketMatch = (m: FixtureMatch) => {
    setErrorMsg(null);
    const d = getDraft(m);
    const hasH = d.home.trim() !== '';
    const hasA = d.away.trim() !== '';
    const parseScore = (raw: string) => {
      const n = parseFloat(raw);
      return Number.isFinite(n) ? Math.max(0, Number(n.toFixed(2))) : 0;
    };
    const hs = hasH ? parseScore(d.home) : null;
    const as = hasA ? parseScore(d.away) : null;

    let nextStatus = d.status;
    if (hs !== null && as !== null && (nextStatus === 'Pending' || nextStatus === 'Scheduled')) {
      nextStatus = 'Completed';
    }

    let winnerId: string | null = null;
    let isWalkover = false;
    let resolutionNote = d.tieResolutionNote.trim();

    if (nextStatus === 'Completed') {
      if (!m.homeTeamId || !m.awayTeamId) {
        setErrorMsg(`${m.matchCode} does not have both teams confirmed yet.`);
        return;
      }
      if (hs !== null && as !== null) {
        if (hs > as) {
          winnerId = m.homeTeamId;
        } else if (as > hs) {
          winnerId = m.awayTeamId;
        } else {
          if (
            d.tieBreakWinnerId &&
            (d.tieBreakWinnerId === m.homeTeamId || d.tieBreakWinnerId === m.awayTeamId)
          ) {
            winnerId = d.tieBreakWinnerId;
            if (!resolutionNote) {
              const winName =
                winnerId === m.homeTeamId ? m.homeTeamName : m.awayTeamName;
              resolutionNote = `${winName} (${d.tieResolutionMethod})`;
            }
          } else {
            setErrorMsg(
              `${m.matchCode} (${m.homeTeamName} vs ${m.awayTeamName}) ended ${hs}-${as}. Select tie resolution (${d.tieResolutionMethod}) and confirm the advancing winner.`
            );
            return;
          }
        }
      } else if (
        d.tieBreakWinnerId &&
        (d.tieBreakWinnerId === m.homeTeamId || d.tieBreakWinnerId === m.awayTeamId)
      ) {
        winnerId = d.tieBreakWinnerId;
        isWalkover = true;
        if (!resolutionNote) {
          const winName = winnerId === m.homeTeamId ? m.homeTeamName : m.awayTeamName;
          resolutionNote = `${winName} (${d.tieResolutionMethod})`;
        }
      } else {
        setErrorMsg(
          `Enter scores for both teams or confirm a winner via ${d.tieResolutionMethod} before marking ${m.matchCode} completed.`
        );
        return;
      }
    }

    const resultType =
      nextStatus === 'Completed'
        ? winnerId === m.homeTeamId
          ? 'home_win'
          : winnerId === m.awayTeamId
          ? 'away_win'
          : null
        : null;

    onUpdateKnockoutMatch(m.id, {
      homeScore: hs,
      awayScore: as,
      status: nextStatus,
      winnerTeamId: winnerId,
      resultType,
      isWalkover,
      tieResolutionMethod: d.tieResolutionMethod,
      tieResolutionNote: resolutionNote || undefined,
    });

    setDrafts((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
  };

  const handleResetMatch = (m: FixtureMatch) => {
    setErrorMsg(null);
    onUpdateKnockoutMatch(m.id, {
      homeScore: null,
      awayScore: null,
      status: 'Pending',
      winnerTeamId: null,
      resultType: null,
      isWalkover: false,
      tieResolutionNote: undefined,
    });
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
  };

  const handleBuildBracket = () => {
    setErrorMsg(null);

    if (
      selectedFormat === 'top4_playoff' &&
      sourceMode === 'standings' &&
      playableLeague.length > 0 &&
      !leagueCompletedConfirmed &&
      !allLeagueCompleted
    ) {
      setErrorMsg(
        'Top 4 qualification cannot be generated until the League/Group stage is completed or confirmed by the administrator.'
      );
      return;
    }

    if (
      selectedFormat === 'top4_playoff' &&
      sourceMode === 'standings' &&
      top4Analysis?.hasBlockingTie
    ) {
      setErrorMsg(
        'Qualification Tie-Break Required: Resolve equal-points qualification ties in the Points Table Tie-Break panel before generating the ECC Top 4 Playoff.'
      );
      return;
    }

    let selectedTeams: TournamentTeam[] = [];
    let label = '';

    if (sourceMode === 'groups' && groups.length > 0) {
      const perGroup = Math.max(1, config.qualifyPerGroup);
      for (let rank = 0; rank < perGroup; rank++) {
        groups.forEach((g) => {
          const rows = computePointsTable(teams, leagueMatches, config, {
            groupId: g.id,
            groupName: g.name,
            qualifyCount: perGroup,
            tieBreakMatches: countTieBreakInLeague ? tieBreakMatches : undefined,
          });
          const row = rows[rank];
          if (row) {
            selectedTeams.push({
              id: row.teamId,
              name: row.teamName,
              logoUrl: row.logoUrl,
              seed: selectedTeams.length + 1,
            });
          }
        });
      }
      label = `Group Qualifiers (${selectedTeams.length} Teams)`;
    } else if (sourceMode === 'standings' && teams.length >= 2) {
      const rows =
        top4Analysis && top4Analysis.orderedTop4.length >= 4 && selectedFormat === 'top4_playoff'
          ? top4Analysis.orderedTop4
          : top4Analysis?.standings ||
            computePointsTable(teams, leagueMatches, config, {
              top4Labels: true,
              tieBreakMatches: countTieBreakInLeague ? tieBreakMatches : undefined,
            });
      const limit = selectedFormat === 'top4_playoff' ? 4 : teamCountLimit;
      selectedTeams = rows.slice(0, limit).map((r, idx) => ({
        id: r.teamId,
        name: r.teamName,
        logoUrl: r.logoUrl,
        seed: idx + 1,
      }));
      label =
        selectedFormat === 'top4_playoff'
          ? 'ECC Top 4 Playoff (Confirmed Points Table Top 4)'
          : `Points Table Top ${selectedTeams.length}`;
    } else if (sourceMode === 'lottery' && latestLotteryDraw && latestLotteryDraw.teams.length >= 2) {
      const limit = selectedFormat === 'top4_playoff' ? 4 : teamCountLimit;
      selectedTeams = latestLotteryDraw.teams.slice(0, limit).map((t, idx) => ({
        id: `lot_${t.id}`,
        name: t.name,
        seed: idx + 1,
      }));
      label = `Lottery Draw (${selectedTeams.length} Teams)`;
    } else {
      const limit = selectedFormat === 'top4_playoff' ? 4 : teamCountLimit;
      selectedTeams = teams.slice(0, limit).map((t, idx) => ({
        ...t,
        seed: idx + 1,
      }));
      label = `Direct Teams (${selectedTeams.length} Teams)`;
    }

    if (selectedFormat === 'top4_playoff') {
      if (selectedTeams.length < 4) {
        setErrorMsg('At least 4 teams are required for the ECC Top 4 Playoff system.');
        return;
      }
      if (!leagueCompletedConfirmed) {
        onToggleLeagueConfirmed(true);
      }
      const matches = generateTop4PlayoffBracket(selectedTeams.slice(0, 4), config);
      onGenerateBracket({
        matches,
        format: 'top4_playoff',
        sourceLabel: label,
      });
      return;
    }

    if (selectedTeams.length < 2) {
      setErrorMsg('At least 2 teams are required to build a knockout bracket.');
      return;
    }

    const bracketConfig: FixtureConfig = {
      ...config,
      includeThirdPlace,
    };

    const matches =
      selectedFormat === 'double_elimination'
        ? generateDoubleEliminationBracket(selectedTeams, bracketConfig)
        : generateSingleEliminationBracket(selectedTeams, bracketConfig);

    onGenerateBracket({
      matches,
      format: selectedFormat,
      sourceLabel: label,
    });
  };

  const isTop4Active =
    knockoutMatches.some((m) => m.id === 'ecc_q1') &&
    knockoutMatches.some((m) => m.id === 'ecc_gf');

  const q1 = knockoutMatches.find((m) => m.id === 'ecc_q1');
  const elim = knockoutMatches.find((m) => m.id === 'ecc_elim');
  const q2 = knockoutMatches.find((m) => m.id === 'ecc_q2');
  const gf = knockoutMatches.find((m) => m.id === 'ecc_gf');

  const groupedColumns = useMemo(() => {
    const map = new Map<string, { title: string; stage: string; items: FixtureMatch[] }>();
    knockoutMatches.forEach((m) => {
      const key = `${m.stage}__${m.roundLabel}`;
      if (!map.has(key)) {
        map.set(key, { title: m.roundLabel, stage: m.stage, items: [] });
      }
      map.get(key)!.items.push(m);
    });
    return Array.from(map.values());
  }, [knockoutMatches]);

  const formatTitle =
    knockoutFormat === 'top4_playoff'
      ? 'ECC Top 4 Playoff System'
      : knockoutFormat === 'double_elimination'
      ? 'Double Elimination'
      : 'Single Elimination';

  const handleCopy = async () => {
    const ok = await copyToClipboard(formatBracketText(config, knockoutMatches, formatTitle));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleShare = async () => {
    const text = formatBracketText(config, knockoutMatches, formatTitle);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${config.tournamentName} — ${formatTitle}`,
          text,
        });
        return;
      } catch {
        // Fallback
      }
    }
    await handleCopy();
  };

  const handlePdfExport = () => {
    if (isTop4Active) {
      exportTop4PlayoffPdf(config, knockoutMatches);
    } else {
      exportBracketPdf(config, knockoutMatches, formatTitle);
    }
  };

  const handlePngExport = () => {
    if (isTop4Active) {
      exportTop4PlayoffPng(config, knockoutMatches);
    } else {
      exportBracketPng(config, knockoutMatches, formatTitle);
    }
  };

  const whatsAppUrl = `https://wa.me/?text=${encodeURIComponent(
    formatBracketText(config, knockoutMatches, formatTitle)
  )}`;

  const renderMatchCard = (
    m: FixtureMatch,
    badgeSubtitle?: string,
    accentFinal = false
  ) => {
    const d = getDraft(m);
    const homeWon = m.winnerTeamId && m.winnerTeamId === m.homeTeamId;
    const awayWon = m.winnerTeamId && m.winnerTeamId === m.awayTeamId;
    const isReady = Boolean(m.homeTeamId && m.awayTeamId) && !m.isBye;
    const isTiedInput =
      d.home.trim() !== '' &&
      d.away.trim() !== '' &&
      parseFloat(d.home) === parseFloat(d.away);
    const isEditingMeta = editingMetaId === m.id;

    return (
      <article
        key={m.id}
        className={`rounded-2xl border p-4 space-y-3 bg-black/40 backdrop-blur-md transition-colors ${
          accentFinal || m.stage === 'grand_final' || m.matchCode === 'FINAL'
            ? 'border-[#D4AF37]/70'
            : 'border-white/[0.09]'
        }`}
      >
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2 border-b border-white/[0.07] pb-2">
          <div>
            <div className="font-mono text-xs font-bold text-[#F5D76E]">
              MATCH {m.matchNumber} — {m.roundLabel.toUpperCase()}
            </div>
            <div className="text-[11px] text-slate-400">
              {badgeSubtitle || config.tournamentName}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`px-2 py-0.5 rounded-lg border text-[10px] font-mono font-semibold ${
                m.status === 'Completed'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : m.status === 'Live'
                  ? 'border-amber-500/45 bg-amber-500/10 text-amber-300'
                  : 'border-white/10 bg-white/[0.04] text-slate-300'
              }`}
            >
              {m.status}
            </span>
            {isAdmin && !m.isBye && (
              <button
                type="button"
                onClick={() => setEditingMetaId(isEditingMeta ? null : m.id)}
                title="Edit Date, Time & Venue"
                className="p-1 rounded-lg border border-white/10 text-slate-400 hover:text-white"
              >
                <Edit3 size={11} />
              </button>
            )}
          </div>
        </div>

        {/* Date / Time / Venue Metadata */}
        <div className="font-mono text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>{m.date}</span>
          <span>·</span>
          <span>{m.time}</span>
          <span>·</span>
          <span className="font-sans text-slate-300 truncate">{m.venue}</span>
        </div>

        {isAdmin && isEditingMeta && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/50 p-2.5">
            <input
              type="date"
              value={m.date}
              onChange={(e) => onUpdateKnockoutMatch(m.id, { date: e.target.value })}
              className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-white font-mono"
            />
            <input
              type="time"
              value={m.time}
              onChange={(e) => onUpdateKnockoutMatch(m.id, { time: e.target.value })}
              className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-white font-mono"
            />
            <input
              type="text"
              value={m.venue}
              onChange={(e) => onUpdateKnockoutMatch(m.id, { venue: e.target.value })}
              placeholder="Venue"
              className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-white"
            />
          </div>
        )}

        {/* Home Team Row */}
        <div
          className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 border ${
            homeWon
              ? 'border-[#D4AF37]/50 bg-[#D4AF37]/10'
              : 'border-white/[0.07] bg-white/[0.025]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <TeamLogoBadge name={m.homeTeamName} logoUrl={m.homeLogoUrl} />
            <span
              className={`text-xs sm:text-sm truncate ${
                homeWon
                  ? 'font-bold text-[#F5D76E]'
                  : m.homeTeamId
                  ? 'font-semibold text-white'
                  : 'text-slate-400 italic'
              }`}
            >
              {m.homeTeamName}
            </span>
            {homeWon && (
              <span className="font-mono text-[10px] font-bold text-emerald-300 shrink-0">
                WIN
              </span>
            )}
          </div>
          {!m.isBye &&
            (isAdmin ? (
              <input
                type="number"
                min={0}
                step={allowDecimals ? 'any' : 1}
                disabled={!isReady}
                aria-label={`${m.matchCode} Team 1 score`}
                value={d.home}
                onChange={(e) => setDraft(m, { home: e.target.value })}
                placeholder="-"
                className="w-12 h-8 rounded-lg border border-white/10 bg-black/45 text-center font-mono text-xs font-bold text-white disabled:opacity-40 tabular-nums shrink-0 focus:border-[#D4AF37] focus:outline-none"
              />
            ) : (
              <span className="w-11 h-8 rounded-lg border border-white/10 bg-black/45 inline-flex items-center justify-center font-mono text-xs font-bold text-white tabular-nums shrink-0">
                {m.homeScore !== null ? m.homeScore : '-'}
              </span>
            ))}
        </div>

        {/* Away Team Row */}
        <div
          className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 border ${
            awayWon
              ? 'border-[#D4AF37]/50 bg-[#D4AF37]/10'
              : 'border-white/[0.07] bg-white/[0.025]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <TeamLogoBadge name={m.awayTeamName} logoUrl={m.awayLogoUrl} />
            <span
              className={`text-xs sm:text-sm truncate ${
                awayWon
                  ? 'font-bold text-[#F5D76E]'
                  : m.awayTeamId
                  ? 'font-semibold text-white'
                  : 'text-slate-400 italic'
              }`}
            >
              {m.awayTeamName}
            </span>
            {awayWon && (
              <span className="font-mono text-[10px] font-bold text-emerald-300 shrink-0">
                WIN
              </span>
            )}
          </div>
          {!m.isBye &&
            (isAdmin ? (
              <input
                type="number"
                min={0}
                step={allowDecimals ? 'any' : 1}
                disabled={!isReady}
                aria-label={`${m.matchCode} Team 2 score`}
                value={d.away}
                onChange={(e) => setDraft(m, { away: e.target.value })}
                placeholder="-"
                className="w-12 h-8 rounded-lg border border-white/10 bg-black/45 text-center font-mono text-xs font-bold text-white disabled:opacity-40 tabular-nums shrink-0 focus:border-[#D4AF37] focus:outline-none"
              />
            ) : (
              <span className="w-11 h-8 rounded-lg border border-white/10 bg-black/45 inline-flex items-center justify-center font-mono text-xs font-bold text-white tabular-nums shrink-0">
                {m.awayScore !== null ? m.awayScore : '-'}
              </span>
            ))}
        </div>

        {/* Qualification Path Labels */}
        {(m.winnerPathLabel || m.loserPathLabel) && (
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-slate-400">
            <span className="text-emerald-300">{m.winnerPathLabel}</span>
            <span className="text-slate-400">{m.loserPathLabel}</span>
          </div>
        )}

        {m.tieResolutionNote && (
          <div className="text-[11px] font-mono text-[#F5D76E] bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-lg px-2.5 py-1">
            Tie Resolution: {m.tieResolutionNote}
          </div>
        )}

        {/* Match Result Status & Tiebreaker Controls (Admin Only) */}
        {isAdmin && isReady && (
          <div className="pt-2 border-t border-white/[0.07] space-y-2">
            {(isTiedInput || d.tieBreakWinnerId || m.tieResolutionMethod) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <select
                  aria-label={`${m.matchCode} tie resolution rule`}
                  value={d.tieResolutionMethod}
                  onChange={(e) =>
                    setDraft(m, { tieResolutionMethod: e.target.value as TieResolutionMethod })
                  }
                  className="rounded-lg border border-white/10 bg-black/45 px-2 py-1 text-[11px] text-slate-200"
                >
                  {TIE_RESOLUTION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={`${m.matchCode} confirmed winner`}
                  value={d.tieBreakWinnerId}
                  onChange={(e) => setDraft(m, { tieBreakWinnerId: e.target.value })}
                  className="rounded-lg border border-amber-500/40 bg-black/45 px-2 py-1 text-[11px] text-amber-200"
                >
                  <option value="">Select Confirmed Winner...</option>
                  {m.homeTeamId && (
                    <option value={m.homeTeamId}>Advance: {m.homeTeamName}</option>
                  )}
                  {m.awayTeamId && (
                    <option value={m.awayTeamId}>Advance: {m.awayTeamName}</option>
                  )}
                </select>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                aria-label={`${m.matchCode} status`}
                value={d.status}
                onChange={(e) => setDraft(m, { status: e.target.value as MatchStatus })}
                className="rounded-lg border border-white/10 bg-black/45 px-2 py-1 text-[11px] text-slate-200"
              >
                <option value="Pending">Pending</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Live">Live</option>
                <option value="Completed">Completed</option>
                <option value="Postponed">Postponed</option>
                <option value="Cancelled">Cancelled</option>
              </select>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSaveBracketMatch(m)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-[11px] font-bold transition-all active:scale-[0.98]"
                >
                  <Save size={11} />
                  <span>Save Result</span>
                </button>

                {(m.status === 'Completed' || m.homeScore !== null) && (
                  <button
                    type="button"
                    onClick={() => handleResetMatch(m)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:text-white"
                  >
                    <RotateCcw size={11} />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-6">
      <TournamentStatusBar steps={progressSteps} championName={championName} />

      {/* Header & Generator Controls */}
      <section className="apple-glass-gold rounded-2xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="text-xs font-medium text-[#D4AF37]">
              ECC Sports Tournament Management · {formatTitle}
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {config.tournamentName} — Playoff & Knockout Stage
            </h1>
            <p className="mt-1 text-xs text-slate-400">{knockoutSourceLabel}</p>
          </div>

          {championName && (
            <div className="rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/15 px-4 py-2.5 flex items-center gap-3 shrink-0">
              <Trophy size={20} className="text-[#F5D76E]" />
              <div>
                <div className="text-[10px] font-medium text-[#D4AF37]">
                  ECC Tournament Champion
                </div>
                <div className="text-sm sm:text-base font-bold text-white">
                  {championName}
                </div>
                {runnerUpName && (
                  <div className="text-[10px] font-mono text-slate-300">
                    Runner-Up: {runnerUpName}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Playoff / Bracket Builder Bar (Admin Only) */}
        {isAdmin ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Playoff Format</label>
              <select
                value={selectedFormat}
                onChange={(e) =>
                  setSelectedFormat(e.target.value as KnockoutBracketFormat)
                }
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
              >
                <option value="top4_playoff">ECC Top 4 Playoff (Q1 / Elim / Q2 / GF)</option>
                <option value="single_elimination">Single Elimination</option>
                <option value="double_elimination">Double Elimination</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Qualifying Source</label>
              <select
                value={sourceMode}
                onChange={(e) =>
                  setSourceMode(e.target.value as 'standings' | 'groups' | 'teams' | 'lottery')
                }
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
              >
                {teams.length >= 2 && (
                  <option value="standings">Points Table Standings (Top 4)</option>
                )}
                {groups.length > 0 && <option value="groups">Group Stage Qualifiers</option>}
                {teams.length >= 2 && <option value="teams">Workspace Team List</option>}
                {latestLotteryDraw && latestLotteryDraw.teams.length >= 2 && (
                  <option value="lottery">Latest Lottery Draw Teams</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Teams Count</label>
              <select
                value={selectedFormat === 'top4_playoff' ? 4 : teamCountLimit}
                onChange={(e) => setTeamCountLimit(parseInt(e.target.value, 10) || 8)}
                disabled={selectedFormat === 'top4_playoff' || sourceMode === 'groups'}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white disabled:opacity-40"
              >
                <option value={4}>Top 4 Teams</option>
                <option value={2}>2 Teams</option>
                <option value={8}>Up to 8 Teams</option>
                <option value={16}>Up to 16 Teams</option>
                <option value={32}>Up to 32 Teams</option>
                <option value={64}>Up to 64 Teams</option>
              </select>
            </div>

            {selectedFormat === 'single_elimination' ? (
              <label className="flex items-center gap-2 text-xs text-slate-200 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeThirdPlace}
                  onChange={(e) => setIncludeThirdPlace(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Include 3rd Place Match</span>
              </label>
            ) : (
              <label className="flex items-center gap-2 text-xs text-slate-200 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={leagueCompletedConfirmed || allLeagueCompleted}
                  onChange={(e) => onToggleLeagueConfirmed(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>League Completed Confirmed</span>
              </label>
            )}

            <button
              type="button"
              onClick={handleBuildBracket}
              disabled={
                selectedFormat === 'top4_playoff' &&
                sourceMode === 'standings' &&
                Boolean(top4Analysis?.hasBlockingTie)
              }
              className="w-full rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-45 disabled:cursor-not-allowed text-[#05070E] px-4 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              {selectedFormat === 'top4_playoff' &&
              sourceMode === 'standings' &&
              (Boolean(top4Analysis?.hasBlockingTie) ||
                (playableLeague.length > 0 &&
                  !leagueCompletedConfirmed &&
                  !allLeagueCompleted)) ? (
                <Lock size={14} />
              ) : (
                <GitBranch size={14} />
              )}
              <span>
                {selectedFormat === 'top4_playoff'
                  ? 'Generate ECC Top 4 Playoff'
                  : 'Generate Bracket'}
              </span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Lock size={13} className="text-[#D4AF37] shrink-0" />
              <span>Public Read-Only Bracket · Sign in as Admin to generate brackets or update playoff results.</span>
            </div>
            {onRequestAdminLogin && (
              <button
                type="button"
                onClick={onRequestAdminLogin}
                className="px-3 py-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#F5D76E] font-semibold"
              >
                Admin Sign In
              </button>
            )}
          </div>
        )}

        {/* Export Actions */}
        {knockoutMatches.length > 0 && (
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePdfExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <FileText size={14} />
              <span>Download Playoff Bracket PDF</span>
            </button>

            <button
              type="button"
              onClick={handlePngExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <ImageIcon size={14} />
              <span>Download Playoff Bracket PNG</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? 'Copied Bracket' : 'Copy Bracket'}</span>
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
        )}

        {top4Analysis?.hasBlockingTie && (
          <div className="rounded-xl border border-amber-500/45 bg-amber-500/12 px-4 py-3 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0 text-amber-400" />
              <span>
                <strong>Qualification Tie-Break Pending:</strong>{' '}
                {top4Analysis.blockingTieGroups
                  .map((g) => `${g.teams.map((t) => t.teamName).join(', ')} (${g.points} pts)`)
                  .join(' · ')}{' '}
                must be resolved before locking ECC Top 4 Playoffs.
              </span>
            </div>
            {onGoToPointsTable && (
              <button
                type="button"
                onClick={onGoToPointsTable}
                className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] font-bold whitespace-nowrap self-start sm:self-auto"
              >
                Open Tie-Break Panel
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-amber-400" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Playoff / Bracket Visual Interface */}
      {knockoutMatches.length === 0 ? (
        <section className="apple-glass rounded-2xl p-8 text-center space-y-3">
          <GitBranch size={30} className="mx-auto text-[#D4AF37]" />
          <h2 className="font-display text-lg font-semibold text-white">
            ECC Top 4 Playoff Bracket Ready
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
            Confirm league stage completion and click <strong>Generate ECC Top 4 Playoff</strong> to seed 1st vs 2nd into Qualifier 1 and 3rd vs 4th into Eliminator with automatic winner/loser progression.
          </p>
        </section>
      ) : isTop4Active && q1 && elim && q2 && gf ? (
        <section className="apple-glass rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/[0.08] pb-3.5">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#F5D76E]">
              ECC Top 4 Playoff Bracket Progression
            </h2>
            <div className="font-mono text-[11px] text-slate-400 flex flex-wrap gap-3">
              <span className="text-[#F5D76E]">━━ Winner Path</span>
              <span className="text-slate-400">┄┄ Qualifier 1 Loser → Qualifier 2</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_44px_1fr_44px_1fr] gap-4 lg:gap-0 items-center">
            <div className="space-y-6">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#D4AF37] mb-2">
                  Qualifier 1 · 1st vs 2nd
                </div>
                {renderMatchCard(q1, '1st Position vs 2nd Position')}
              </div>
              <div>
                <div className="text-[11px] font-mono font-semibold text-emerald-400 mb-2">
                  Eliminator · 3rd vs 4th
                </div>
                {renderMatchCard(elim, '3rd Position vs 4th Position')}
              </div>
            </div>

            <div className="hidden lg:flex h-full items-center justify-center">
              <svg viewBox="0 0 44 420" className="w-11 h-[420px]" aria-hidden="true">
                <path d="M0 95 H44" fill="none" stroke="#D4AF37" strokeWidth="2.5" />
                <path
                  d="M0 140 H20 V215 H44"
                  fill="none"
                  stroke="#64748B"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
                <path d="M0 330 H20 V260 H44" fill="none" stroke="#34D399" strokeWidth="2.5" />
              </svg>
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#F5D76E] mb-2">
                  Qualifier 2 · Virtual Semi-Final
                </div>
                {renderMatchCard(q2, 'Q1 Loser vs Eliminator Winner')}
              </div>
            </div>

            <div className="hidden lg:flex h-full items-center justify-center">
              <svg viewBox="0 0 44 420" className="w-11 h-[420px]" aria-hidden="true">
                <path d="M0 95 H22 V170 H44" fill="none" stroke="#D4AF37" strokeWidth="2.5" />
                <path d="M0 235 H22 V215 H44" fill="none" stroke="#D4AF37" strokeWidth="2.5" />
              </svg>
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#F5D76E] mb-2">
                  Grand Final · Championship Match
                </div>
                {renderMatchCard(gf, 'Qualifier 1 Winner vs Qualifier 2 Winner', true)}
              </div>

              <div className="rounded-2xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 p-4 text-center space-y-1">
                <div className="text-[11px] font-medium text-[#D4AF37] flex items-center justify-center gap-1.5">
                  <Award size={14} />
                  <span>ECC Tournament Champion</span>
                </div>
                <div className="font-display text-lg sm:text-xl font-bold text-white">
                  {championName || 'Awaiting Grand Final Result'}
                </div>
                {runnerUpName && (
                  <div className="font-mono text-xs text-slate-300">
                    Runner-Up: {runnerUpName}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-5 min-w-max items-start">
            {groupedColumns.map((col) => (
              <section
                key={`${col.stage}-${col.title}`}
                className="w-80 shrink-0 apple-glass rounded-2xl overflow-hidden"
              >
                <div className="px-4 py-3 bg-white/[0.025] border-b border-white/[0.08] flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-[#F5D76E]">
                    {col.title}
                  </h2>
                  <span className="font-mono text-[11px] text-slate-400">
                    {col.items.length} Match{col.items.length === 1 ? '' : 'es'}
                  </span>
                </div>

                <div className="p-3.5 space-y-3.5">
                  {col.items.map((m) => renderMatchCard(m))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
