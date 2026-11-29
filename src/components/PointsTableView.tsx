import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Image as ImageIcon,
  Lock,
  Share2,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import {
  FixtureConfig,
  FixtureMatch,
  KnockoutBracketFormat,
  TieBreakRule,
  TournamentGroup,
  TournamentStageStep,
  TournamentTeam,
} from '../types/tournamentSystem';
import { computePointsTable } from '../utils/fixtureEngine';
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
  leagueCompletedConfirmed: boolean;
  progressSteps: TournamentStageStep[];
  championName: string | null;
  isAdmin: boolean;
  onUpdateConfig: (next: FixtureConfig) => void;
  onToggleLeagueConfirmed: (confirmed: boolean) => void;
  onQualifyToPlayoff: (
    qualifiedTeams: TournamentTeam[],
    format: KnockoutBracketFormat,
    sourceLabel: string
  ) => void;
  onGoToSchedule: () => void;
}

export function PointsTableView({
  config,
  teams,
  groups,
  leagueMatches,
  leagueCompletedConfirmed,
  progressSteps,
  championName,
  isAdmin,
  onUpdateConfig,
  onToggleLeagueConfirmed,
  onQualifyToPlayoff,
  onGoToSchedule,
}: PointsTableViewProps) {
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [qualificationNotice, setQualificationNotice] = useState<string | null>(null);

  const playableMatches = useMemo(
    () => leagueMatches.filter((m) => !m.isBye),
    [leagueMatches]
  );
  const completedMatches = useMemo(
    () => playableMatches.filter((m) => m.status === 'Completed'),
    [playableMatches]
  );
  const allLeagueMatchesDone =
    playableMatches.length > 0 && completedMatches.length === playableMatches.length;

  const overallStandings = useMemo(
    () =>
      computePointsTable(teams, leagueMatches, config, {
        qualifyCount: Math.min(4, teams.length),
        top4Labels: true,
      }),
    [teams, leagueMatches, config]
  );

  const tables: NamedPointsTable[] = useMemo(() => {
    if (teams.length === 0) return [];
    if (groups.length > 0) {
      return groups.map((g) => ({
        title: g.name,
        rows: computePointsTable(teams, leagueMatches, config, {
          groupId: g.id,
          groupName: g.name,
          qualifyCount: config.qualifyPerGroup,
        }),
      }));
    }
    return [
      {
        title: 'Overall Standings · ECC Top 4 Playoff Race',
        rows: overallStandings,
      },
    ];
  }, [teams, groups, leagueMatches, config, overallStandings]);

  const top4Rows = useMemo(() => overallStandings.slice(0, 4), [overallStandings]);
  const canLaunchTop4 =
    teams.length >= 4 && (leagueCompletedConfirmed || allLeagueMatchesDone);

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

  const handleGenerateTop4Playoff = () => {
    setQualificationNotice(null);
    if (teams.length < 4) {
      setQualificationNotice('At least 4 teams are required for the ECC Top 4 Playoff system.');
      return;
    }
    if (!leagueCompletedConfirmed && !allLeagueMatchesDone) {
      setQualificationNotice(
        'Please complete all league/group matches or check the administrator confirmation box below before qualifying Top 4 teams.'
      );
      return;
    }

    const qualifiedTeams: TournamentTeam[] = top4Rows.map((row, idx) => ({
      id: row.teamId,
      name: row.teamName,
      logoUrl: row.logoUrl,
      seed: idx + 1,
    }));

    if (!leagueCompletedConfirmed) {
      onToggleLeagueConfirmed(true);
    }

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
          Add teams and generate a Round Robin, League, or Group Stage fixture first to track standings and qualify the Top 4 teams for ECC Playoffs.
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
              ECC Sports Tournament Management · {config.sportName}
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
                <span>Scoring Rules</span>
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
          <div className="apple-subcard rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Win Points</label>
              <input
                type="number"
                value={config.pointRules.win}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    pointRules: {
                      ...config.pointRules,
                      win: parseInt(e.target.value, 10) || 0,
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
                value={config.pointRules.draw}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    pointRules: {
                      ...config.pointRules,
                      draw: parseInt(e.target.value, 10) || 0,
                    },
                  })
                }
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-white font-mono focus:border-[#D4AF37]/80 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Loss Points</label>
              <input
                type="number"
                value={config.pointRules.loss}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    pointRules: {
                      ...config.pointRules,
                      loss: parseInt(e.target.value, 10) || 0,
                    },
                  })
                }
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-white font-mono focus:border-[#D4AF37]/80 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Tie-Break Order</label>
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
                <option value="points_gd_gf_wins">PTS → GD → GF → W</option>
                <option value="points_wins_gd_gf">PTS → W → GD → GF</option>
                <option value="points_gf_gd_wins">PTS → GF → GD → W</option>
              </select>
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
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#F5D76E]">
              ECC Top 4 Playoff Qualification
            </h2>
            <p className="text-xs text-slate-400">
              1st & 2nd qualify for Qualifier 1 · 3rd & 4th qualify for Eliminator. Confirm completion below to launch the ECC Top 4 Playoff Bracket.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-300 shrink-0 tabular-nums">
            League Matches: {completedMatches.length}/{playableMatches.length} Completed
          </span>
        </div>

        {/* Exact Top 4 Qualification Allocation Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((idx) => {
            const row = top4Rows[idx];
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
                  idx < 2
                    ? 'border-[#D4AF37]/45 bg-[#D4AF37]/10'
                    : 'border-emerald-500/35 bg-emerald-500/[0.07]'
                }`}
              >
                <div
                  className={`font-mono text-[11px] font-semibold ${
                    idx < 2 ? 'text-[#F5D76E]' : 'text-emerald-300'
                  }`}
                >
                  {pathTag}
                </div>
                <div className="text-sm font-semibold text-white truncate">
                  {row ? row.teamName : 'Pending'}
                </div>
                <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {row ? `${row.points} PTS · GD ${row.gd > 0 ? `+${row.gd}` : row.gd}` : '-'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Admin Confirmation Gate */}
        {isAdmin ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-white/[0.08]">
            <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={leagueCompletedConfirmed || allLeagueMatchesDone}
                onChange={(e) => onToggleLeagueConfirmed(e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              <span>
                {allLeagueMatchesDone
                  ? 'All League / Group Stage Matches Completed (Confirm Top 4 Standings)'
                  : 'Confirm League / Group Stage Completed & Lock Top 4 Qualification'}
              </span>
            </label>

            <button
              type="button"
              onClick={handleGenerateTop4Playoff}
              disabled={!canLaunchTop4}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 disabled:cursor-not-allowed text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {canLaunchTop4 ? <CheckCircle2 size={15} /> : <Lock size={15} />}
              <span>Generate ECC Top 4 Playoff Bracket</span>
            </button>
          </div>
        ) : (
          <div className="pt-2 border-t border-white/[0.08] flex items-center gap-2 text-xs text-slate-400">
            <Lock size={13} className="text-[#D4AF37] shrink-0" />
            <span>
              Standings update automatically from official match results. Admin login is required to modify scoring rules or launch Playoffs.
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

      {/* Standings Tables */}
      <div className="space-y-6">
        {tables.map((tbl) => (
          <section key={tbl.title} className="apple-glass rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-white/[0.025] border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#F5D76E]">
                {tbl.title}
              </h2>
              <span className="font-mono text-xs text-slate-400">
                Win {config.pointRules.win} · Draw {config.pointRules.draw} · Loss{' '}
                {config.pointRules.loss}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-black/30 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4 w-12">POS</th>
                    <th className="py-3 px-4 min-w-[200px]">TEAM</th>
                    <th className="py-3 px-3 text-right">MP</th>
                    <th className="py-3 px-3 text-right">W</th>
                    <th className="py-3 px-3 text-right">D</th>
                    <th className="py-3 px-3 text-right">L</th>
                    <th className="py-3 px-3 text-right">GF</th>
                    <th className="py-3 px-3 text-right">GA</th>
                    <th className="py-3 px-3 text-right">GD</th>
                    <th className="py-3 px-4 text-right text-[#D4AF37]">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {tbl.rows.map((row) => (
                    <tr
                      key={row.teamId}
                      className={
                        row.qualified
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
                                row.position <= 2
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
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-200 tabular-nums">
                        {row.played}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-300 tabular-nums">
                        {row.wins}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">
                        {row.draws}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-red-300 tabular-nums">
                        {row.losses}
                      </td>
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
                  ))}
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
                      <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md border border-[#D4AF37]/45 text-[#F5D76E]">
                        {row.qualificationLabel}
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                    {row.points} PTS · GD {row.gd > 0 ? `+${row.gd}` : row.gd}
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
