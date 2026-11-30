import { useMemo, useState } from 'react';
import {
  Archive,
  Award,
  Check,
  Copy,
  FileText,
  FolderOpen,
  Trash2,
  Trophy,
} from 'lucide-react';
import { getEffectiveStatLabels } from '../constants/gamePresets';
import {
  TournamentArchiveEntry,
  TournamentStageStep,
  TournamentWorkspace,
} from '../types/tournamentSystem';
import { analyzeTop4Qualification, computePointsTable } from '../utils/fixtureEngine';
import { copyToClipboard } from '../utils/shareUtils';
import {
  exportBracketPdf,
  exportFixturePdf,
  exportPointsTablePdf,
  exportTournamentSummaryPdf,
  getPodiumFromWorkspace,
  NamedPointsTable,
} from '../utils/tournamentExports';
import { TournamentStatusBar } from './TournamentStatusBar';

interface TournamentResultsViewProps {
  workspace: TournamentWorkspace;
  progressSteps: TournamentStageStep[];
  championName: string | null;
  archive: TournamentArchiveEntry[];
  isAdmin: boolean;
  onSaveSnapshot: () => void;
  onLoadArchive: (entry: TournamentArchiveEntry) => void;
  onDeleteArchive: (id: string) => void;
}

export function TournamentResultsView({
  workspace,
  progressSteps,
  championName,
  archive,
  isAdmin,
  onSaveSnapshot,
  onLoadArchive,
  onDeleteArchive,
}: TournamentResultsViewProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const statLabels = useMemo(
    () =>
      getEffectiveStatLabels(
        workspace.config.sportName,
        workspace.config.gamePresetId,
        workspace.config.statLabels
      ),
    [workspace.config.sportName, workspace.config.gamePresetId, workspace.config.statLabels]
  );

  const tables: NamedPointsTable[] = useMemo(() => {
    if (workspace.teams.length === 0) return [];
    const tbMatches = workspace.tieBreakMatches || [];
    if (workspace.groups.length > 0) {
      return workspace.groups.map((g) => ({
        title: g.name,
        rows: computePointsTable(workspace.teams, workspace.leagueMatches, workspace.config, {
          groupId: g.id,
          groupName: g.name,
          qualifyCount: workspace.config.qualifyPerGroup,
          tieBreakMatches: workspace.countTieBreakInLeague ? tbMatches : undefined,
        }),
      }));
    }
    const analysis = analyzeTop4Qualification(
      workspace.teams,
      workspace.leagueMatches,
      tbMatches,
      workspace.config,
      {
        leagueCompletedConfirmed: workspace.leagueCompletedConfirmed,
        countTieBreakInLeague: workspace.countTieBreakInLeague,
        top4Finalized: workspace.top4Finalized,
      }
    );
    return [
      {
        title: 'Overall Standings',
        rows: analysis.standings,
      },
    ];
  }, [workspace]);

  const podium = useMemo(() => getPodiumFromWorkspace(workspace), [workspace]);

  const stats = useMemo(() => {
    const excludeBye = workspace.config.excludeByeFromPlayed !== false;
    const rawMatches = [
      ...workspace.leagueMatches,
      ...(workspace.tieBreakMatches || []),
      ...workspace.knockoutMatches,
    ];
    const countedMatches = excludeBye ? rawMatches.filter((m) => !m.isBye) : rawMatches;
    const completed = countedMatches.filter((m) => m.status === 'Completed');
    const goals = completed
      .filter((m) => !m.isBye)
      .reduce((sum, m) => sum + (m.homeScore || 0) + (m.awayScore || 0), 0);
    return {
      totalTeams: workspace.teams.length,
      totalMatches: countedMatches.length,
      completedMatches: completed.length,
      totalGoals: Number(goals.toFixed(2)),
    };
  }, [workspace]);

  const summaryShareText = useMemo(() => {
    const lines = [
      `*${workspace.config.tournamentName.toUpperCase()} — ECC TOURNAMENT RESULTS*`,
      `Organization: Elite Control Community (ECC)`,
      `Host: Ghopkhali Sports Arena`,
      `Sport: ${workspace.config.sportName}`,
      `Champion: ${podium.champion || 'Pending Final'}`,
      `Runner-Up: ${podium.runnerUp || 'Pending'}`,
      ...(podium.thirdPlace ? [`Third Place: ${podium.thirdPlace}`] : []),
      '',
      `Matches Completed: ${stats.completedMatches}/${stats.totalMatches}`,
      `Total Goals / Points Scored: ${stats.totalGoals}`,
      '',
      'ECC Sports Tournament Management · Website Design & PDF/Image Credit: Shadat Fatih',
    ];
    return lines.join('\n');
  }, [workspace.config, podium, stats]);

  const handleCopySummary = async () => {
    const ok = await copyToClipboard(summaryShareText);
    if (ok) {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2200);
    }
  };

  const handleSave = () => {
    onSaveSnapshot();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const whatsAppUrl = `https://wa.me/?text=${encodeURIComponent(summaryShareText)}`;

  return (
    <div className="space-y-6">
      <TournamentStatusBar steps={progressSteps} championName={championName} />

      {/* Honors & Summary Banner */}
      <section className="apple-glass-gold rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div>
            <div className="text-xs font-medium text-[#D4AF37]">
              ECC Sports Tournament Management · Elite Control Community
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {workspace.config.tournamentName}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              {workspace.config.sportName} · {workspace.config.defaultVenue}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-semibold text-[#F5D76E] transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {savedNotice ? <Check size={14} className="text-emerald-400" /> : <Archive size={14} />}
              <span>{savedNotice ? 'Saved to Archive' : 'Save Tournament Snapshot'}</span>
            </button>
          )}
        </div>

        {/* Podium Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/10 p-4 space-y-1">
            <div className="text-[11px] font-medium text-[#D4AF37] flex items-center gap-1.5">
              <Trophy size={13} />
              <span>Champion</span>
            </div>
            <div className="font-display text-lg font-bold text-white truncate">
              {podium.champion || 'Pending Final Result'}
            </div>
          </div>

          <div className="apple-subcard rounded-xl p-4 space-y-1">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Award size={13} />
              <span>Runner-Up</span>
            </div>
            <div className="font-display text-lg font-bold text-slate-100 truncate">
              {podium.runnerUp || 'Pending'}
            </div>
          </div>

          <div className="apple-subcard rounded-xl p-4 space-y-1">
            <div className="text-[11px] font-medium text-slate-400">
              Third Place / Leader
            </div>
            <div className="font-display text-lg font-bold text-slate-200 truncate">
              {podium.thirdPlace || tables[0]?.rows[0]?.teamName || 'Pending'}
            </div>
          </div>
        </div>

        {/* Stat Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="apple-subcard rounded-xl p-3.5">
            <div className="text-xs text-slate-400">
              {workspace.config.participantMode === 'players' ? 'Players' : 'Teams'}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {stats.totalTeams}
            </div>
          </div>
          <div className="apple-subcard rounded-xl p-3.5">
            <div className="text-xs text-slate-400">Matches Completed</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#F5D76E] tabular-nums">
              {stats.completedMatches}/{stats.totalMatches}
            </div>
          </div>
          <div className="apple-subcard rounded-xl p-3.5">
            <div className="text-xs text-slate-400">Total {statLabels.scoreLabel}</div>
            <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {stats.totalGoals}
            </div>
          </div>
          <div className="apple-subcard rounded-xl p-3.5">
            <div className="text-xs text-slate-400">Archive Count</div>
            <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {archive.length}
            </div>
          </div>
        </div>

        {/* Complete Export Bar */}
        <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportTournamentSummaryPdf(workspace, tables)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <FileText size={14} />
            <span>Download Full Results PDF</span>
          </button>

          {workspace.leagueMatches.length > 0 && (
            <button
              type="button"
              onClick={() => exportFixturePdf(workspace.config, workspace.leagueMatches)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <FileText size={14} />
              <span>Fixture PDF</span>
            </button>
          )}

          {tables.length > 0 && (
            <button
              type="button"
              onClick={() => exportPointsTablePdf(workspace.config, tables)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <FileText size={14} />
              <span>Points Table PDF</span>
            </button>
          )}

          {workspace.knockoutMatches.length > 0 && (
            <button
              type="button"
              onClick={() =>
                exportBracketPdf(
                  workspace.config,
                  workspace.knockoutMatches,
                  workspace.knockoutFormat === 'double_elimination'
                    ? 'Double Elimination'
                    : 'Single Elimination'
                )
              }
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <FileText size={14} />
              <span>Bracket PDF</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            {copiedSummary ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copiedSummary ? 'Copied Summary' : 'Copy Summary'}</span>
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
      </section>

      {/* Standings Snapshot */}
      {tables.length > 0 && tables[0].rows.length > 0 && (
        <section className="apple-glass rounded-2xl p-5 sm:p-6 space-y-3.5">
          <h2 className="font-display text-base font-semibold text-[#F5D76E]">
            Top Standings Snapshot
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tables.map((t) => (
              <div
                key={t.title}
                className="apple-subcard rounded-xl overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-white/[0.03] border-b border-white/[0.07] text-xs font-semibold text-white">
                  {t.title}
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {t.rows.slice(0, 5).map((r) => (
                    <div
                      key={r.teamId}
                      className="px-4 py-2.5 flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-200 font-medium truncate">
                        <span className="font-mono text-slate-500 mr-2">{r.position}.</span>
                        {r.teamName}
                      </span>
                      <span className="font-mono font-semibold text-[#F5D76E] tabular-nums shrink-0">
                        {r.points} pts · {statLabels.diffShort} {r.gd > 0 ? `+${r.gd}` : r.gd}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Saved Tournament Snapshots Archive */}
      <section className="apple-glass rounded-2xl p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <h2 className="font-display text-base font-semibold text-white">
            Saved Tournament Snapshots ({archive.length})
          </h2>
          <span className="text-xs text-slate-400">Synced with Google Sheets</span>
        </div>

        {archive.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            {isAdmin
              ? 'No tournament snapshots saved yet. Click "Save Tournament Snapshot" above to archive this tournament.'
              : 'No archived tournament snapshots published yet.'}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-xl bg-black/30">
            {archive.map((entry) => (
              <div
                key={entry.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-white text-sm">
                    {entry.workspace.config.tournamentName}
                  </div>
                  <div className="font-mono text-slate-400">
                    {entry.workspace.config.sportName} · {entry.workspace.teams.length} Teams · Saved{' '}
                    {new Date(entry.savedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadArchive(entry)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] font-bold transition-all active:scale-[0.98]"
                  >
                    <FolderOpen size={13} />
                    <span>Load</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteArchive(entry.id)}
                      aria-label="Delete archived tournament"
                      className="p-1.5 rounded-xl border border-white/10 text-slate-400 hover:border-red-500/50 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
