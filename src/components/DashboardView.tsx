import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileText,
  History,
  Image as ImageIcon,
  Shuffle,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { getDisplaySportName } from '../constants/sports';
import {
  CapacityReport,
  LotteryDraw,
  NavSection,
  TournamentConfig,
} from '../types/tournament';
import { exportDrawToPng } from '../utils/imageExport';
import { exportDrawToPdf } from '../utils/pdfExport';

interface DashboardViewProps {
  tournament: TournamentConfig;
  savedTournamentsCount: number;
  capacity: CapacityReport;
  activeDraw: LotteryDraw | null;
  history: LotteryDraw[];
  onNavigate: (section: NavSection) => void;
  onOpenHistoryDraw: (draw: LotteryDraw) => void;
}

export function DashboardView({
  tournament,
  savedTournamentsCount,
  capacity,
  activeDraw,
  history,
  onNavigate,
  onOpenHistoryDraw,
}: DashboardViewProps) {
  const sportName = getDisplaySportName(tournament);
  const totalTournaments = Math.max(1, savedTournamentsCount);
  const readinessPercent =
    capacity.requiredPlayers > 0
      ? Math.min(100, Math.round((capacity.eligibleCount / capacity.requiredPlayers) * 100))
      : 0;

  const stats = [
    {
      label: 'Total Tournaments',
      value: String(totalTournaments),
      detail: 'Active & archived setups',
    },
    {
      label: 'Registered Players',
      value: String(capacity.totalRegistered),
      detail: `${capacity.eligibleCount} eligible · ${capacity.excludedCount} excluded`,
    },
    {
      label: 'Total Teams',
      value: String(tournament.totalTeams),
      detail: `${tournament.playersPerTeam} players per team (${capacity.requiredPlayers} req.)`,
    },
    {
      label: 'Previous Draws',
      value: String(history.length),
      detail: activeDraw ? `Latest: ${activeDraw.drawCode}` : 'No saved draw yet',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Tournament Command Header */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-medium tracking-wider uppercase text-[#D4AF37]">
              {tournament.organizer || 'Ghopkhali Sports Arena'}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              {tournament.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-400">
              <span>{sportName}</span>
              <span aria-hidden="true">·</span>
              <span>{tournament.season}</span>
              <span aria-hidden="true">·</span>
              <span>{tournament.date}</span>
              <span aria-hidden="true">·</span>
              <span>
                {tournament.totalTeams} Teams × {tournament.playersPerTeam} Players
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('players')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-600 text-sm font-medium text-slate-100 transition-colors whitespace-nowrap"
            >
              <Users size={16} className="text-slate-300" />
              <span>Manage Players</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('lottery')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <Shuffle size={16} strokeWidth={2.2} />
              <span>Open Lottery Engine</span>
            </button>
          </div>
        </div>

        {/* Squad Readiness Bar */}
        <div className="mt-6 pt-6 border-t border-slate-800/90">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs mb-2">
            <div className="flex items-center gap-2 text-slate-300 font-medium">
              <CheckCircle2
                size={14}
                className={capacity.canGenerate ? 'text-emerald-400' : 'text-amber-400'}
              />
              <span>
                {capacity.canGenerate
                  ? `Ready for lottery generation (${capacity.eligibleCount} eligible players for ${capacity.requiredPlayers} slots${
                      capacity.surplus > 0 ? `, ${capacity.surplus} reserve/surplus` : ''
                    })`
                  : `Add ${capacity.shortfall} more eligible player${
                      capacity.shortfall === 1 ? '' : 's'
                    } to reach ${capacity.requiredPlayers} required slots`}
              </span>
            </div>
            <span className="font-mono tabular-nums text-slate-400">
              {capacity.eligibleCount} / {capacity.requiredPlayers} ({readinessPercent}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-sm bg-slate-900 overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                capacity.canGenerate ? 'bg-[#D4AF37]' : 'bg-amber-500'
              }`}
              style={{ width: `${readinessPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* 4-Column KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-md border border-slate-800 bg-[#0B1220] p-5 space-y-1.5"
          >
            <div className="text-xs font-medium text-slate-400">{stat.label}</div>
            <div className="font-display text-3xl font-bold text-white tabular-nums">
              {stat.value}
            </div>
            <div className="text-xs text-slate-500 truncate">{stat.detail}</div>
          </div>
        ))}
      </section>

      {/* Quick Actions */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-white">Quick Actions</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="group text-left rounded-md border border-slate-800 bg-[#0B1220] hover:border-[#D4AF37]/50 p-5 transition-colors"
          >
            <div className="flex items-center justify-between">
              <SlidersHorizontal size={18} className="text-[#D4AF37]" />
              <ArrowRight
                size={15}
                className="text-slate-500 group-hover:text-[#D4AF37] transition-colors"
              />
            </div>
            <div className="mt-3 font-display text-base font-semibold text-white">
              Tournament Setup
            </div>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Configure sport, team count, 2–11 squad size, and team names.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('players')}
            className="group text-left rounded-md border border-slate-800 bg-[#0B1220] hover:border-[#D4AF37]/50 p-5 transition-colors"
          >
            <div className="flex items-center justify-between">
              <Users size={18} className="text-[#D4AF37]" />
              <ArrowRight
                size={15}
                className="text-slate-500 group-hover:text-[#D4AF37] transition-colors"
              />
            </div>
            <div className="mt-3 font-display text-base font-semibold text-white">
              Register Players
            </div>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Add individually, paste multi-line names, or import CSV / TXT files.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('results')}
            className="group text-left rounded-md border border-slate-800 bg-[#0B1220] hover:border-[#D4AF37]/50 p-5 transition-colors"
          >
            <div className="flex items-center justify-between">
              <Award size={18} className="text-[#D4AF37]" />
              <ArrowRight
                size={15}
                className="text-slate-500 group-hover:text-[#D4AF37] transition-colors"
              />
            </div>
            <div className="mt-3 font-display text-base font-semibold text-white">
              Team Results
            </div>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Reveal teams, assign captains, transfer players, and lock draws.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('export')}
            className="group text-left rounded-md border border-slate-800 bg-[#0B1220] hover:border-[#D4AF37]/50 p-5 transition-colors"
          >
            <div className="flex items-center justify-between">
              <FileText size={18} className="text-[#D4AF37]" />
              <ArrowRight
                size={15}
                className="text-slate-500 group-hover:text-[#D4AF37] transition-colors"
              />
            </div>
            <div className="mt-3 font-display text-base font-semibold text-white">
              Export Center
            </div>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Download A4 PDF sheets, high-res PNG posters, or share on WhatsApp.
            </p>
          </button>
        </div>
      </section>

      {/* Recent Lottery History */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <History size={17} className="text-[#D4AF37]" />
            <h3 className="font-display text-base font-semibold text-white">Recent Lottery Draws</h3>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-[#D4AF37] hover:text-[#F5D76E] transition-colors whitespace-nowrap"
            >
              View All History
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-400">
              No saved lottery draws yet. Configure your tournament, add players, and run your first official draw.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('lottery')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors"
            >
              <Shuffle size={14} />
              <span>Go to Lottery Engine</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080D17] text-xs font-medium text-slate-400">
                  <th className="px-5 py-3">Draw Ref</th>
                  <th className="px-5 py-3">Tournament</th>
                  <th className="px-5 py-3">Sport</th>
                  <th className="px-5 py-3 text-right">Format</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {history.slice(0, 5).map((draw) => (
                  <tr key={draw.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs text-[#F5D76E] tabular-nums whitespace-nowrap">
                      {draw.drawCode}
                    </td>
                    <td className="px-5 py-3 font-medium text-white max-w-[220px] truncate">
                      {draw.tournamentSnapshot.name}
                    </td>
                    <td className="px-5 py-3 text-slate-300 whitespace-nowrap">
                      {getDisplaySportName(draw.tournamentSnapshot)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                      {draw.teams.length} × {draw.tournamentSnapshot.playersPerTeam}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(draw.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenHistoryDraw(draw)}
                          className="px-2.5 py-1 rounded border border-slate-700 hover:border-[#D4AF37] text-xs font-medium text-slate-200 hover:text-white transition-colors"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => exportDrawToPdf(draw)}
                          title="Download PDF"
                          aria-label="Download PDF"
                          className="p-1.5 rounded border border-slate-700 hover:border-[#D4AF37] text-slate-300 hover:text-[#D4AF37] transition-colors"
                        >
                          <FileText size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => exportDrawToPng(draw)}
                          title="Download PNG"
                          aria-label="Download PNG"
                          className="p-1.5 rounded border border-slate-700 hover:border-[#D4AF37] text-slate-300 hover:text-[#D4AF37] transition-colors"
                        >
                          <ImageIcon size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
