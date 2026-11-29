import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  FolderPlus,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ARENA_TEAM_PRESETS,
  SPORT_CATEGORIES,
  TEAM_COUNT_PRESETS,
  TEAM_SIZE_OPTIONS,
  createDefaultTournament,
  generateDefaultTeamNames,
  getDisplaySportName,
} from '../constants/sports';
import {
  CapacityReport,
  ExtraPlayersStrategy,
  SportCategory,
  TeamSize,
  TournamentConfig,
} from '../types/tournament';
import { generateRandomTeamNames, syncTeamNamesArray } from '../utils/lotteryEngine';

interface TournamentSetupViewProps {
  tournament: TournamentConfig;
  savedTournaments: TournamentConfig[];
  capacity: CapacityReport;
  defaultNamingMode: 'numeric' | 'arena';
  onUpdateTournament: (updated: TournamentConfig) => void;
  onSaveToLibrary: (tournament: TournamentConfig) => void;
  onLoadFromLibrary: (tournament: TournamentConfig) => void;
  onDeleteFromLibrary: (id: string) => void;
  onProceedToPlayers: () => void;
}

export function TournamentSetupView({
  tournament,
  savedTournaments,
  capacity,
  defaultNamingMode,
  onUpdateTournament,
  onSaveToLibrary,
  onLoadFromLibrary,
  onDeleteFromLibrary,
  onProceedToPlayers,
}: TournamentSetupViewProps) {
  const [customTeamInput, setCustomTeamInput] = useState(
    TEAM_COUNT_PRESETS.includes(tournament.totalTeams) ? '' : String(tournament.totalTeams)
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  const handleField = <K extends keyof TournamentConfig>(key: K, value: TournamentConfig[K]) => {
    onUpdateTournament({
      ...tournament,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleTotalTeamsChange = (count: number) => {
    const safeCount = Math.max(2, Math.min(64, Math.floor(count) || 2));
    onUpdateTournament({
      ...tournament,
      totalTeams: safeCount,
      teamNames: syncTeamNamesArray(tournament.teamNames, safeCount, defaultNamingMode),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleTeamNameChange = (index: number, value: string) => {
    const updated = [...tournament.teamNames];
    updated[index] = value;
    handleField('teamNames', updated);
  };

  const applyTeamPreset = (mode: 'numeric' | 'arena' | 'random') => {
    let names: string[];
    if (mode === 'random') {
      names = generateRandomTeamNames(tournament.totalTeams);
    } else if (mode === 'arena') {
      names = Array.from(
        { length: tournament.totalTeams },
        (_, i) => ARENA_TEAM_PRESETS[i] || `Arena Squad ${String(i + 1).padStart(2, '0')}`
      );
    } else {
      names = generateDefaultTeamNames(tournament.totalTeams, 'numeric');
    }
    handleField('teamNames', names);
  };

  const handleSaveTournament = () => {
    onSaveToLibrary(tournament);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleCreateNewTournament = () => {
    const fresh = createDefaultTournament(defaultNamingMode);
    onUpdateTournament(fresh);
    setCustomTeamInput('');
  };

  return (
    <div className="space-y-8">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Tournament Configuration</h2>
          <p className="mt-1 text-sm text-slate-400">
            Configure sport category, strict 2–11 team size, team count, and official naming.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCreateNewTournament}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-700 bg-[#0B1220] hover:border-slate-600 text-xs sm:text-sm font-medium text-slate-200 transition-colors whitespace-nowrap"
          >
            <Plus size={15} />
            <span>New Tournament</span>
          </button>
          <button
            type="button"
            onClick={handleSaveTournament}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {savedFeedback ? <Check size={15} /> : <Save size={15} />}
            <span>{savedFeedback ? 'Saved to Library' : 'Save Tournament'}</span>
          </button>
        </div>
      </div>

      {/* Live Capacity Telemetry Strip */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <div className="text-xs text-slate-400">Registered Players</div>
            <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {capacity.totalRegistered}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Required Players</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#F5D76E] tabular-nums">
              {capacity.requiredPlayers}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Total Teams</div>
            <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {tournament.totalTeams}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Players Per Team</div>
            <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {tournament.playersPerTeam}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Reserve / Extra</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
              {tournament.extraStrategy === 'reserve' ? capacity.surplus : 0}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">
              {capacity.shortfall > 0 ? 'Shortfall' : 'Unassigned'}
            </div>
            <div
              className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                capacity.shortfall > 0 ? 'text-amber-400' : 'text-slate-300'
              }`}
            >
              {capacity.shortfall > 0
                ? `-${capacity.shortfall}`
                : tournament.extraStrategy === 'exclude'
                ? capacity.surplus
                : 0}
            </div>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
          <div className="font-mono text-slate-300 tabular-nums">
            {tournament.totalTeams} Teams × {tournament.playersPerTeam} Players ={' '}
            <span className="text-[#F5D76E] font-semibold">
              {capacity.requiredPlayers} Players Required
            </span>
          </div>
          {capacity.warnings.length > 0 && (
            <div className="flex items-center gap-1.5 text-amber-400">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{capacity.warnings[0]}</span>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: General & Sport Details */}
        <section className="lg:col-span-7 rounded-md border border-slate-800 bg-[#0B1220] p-6 space-y-6">
          <h3 className="font-display text-base font-semibold text-white border-b border-slate-800 pb-3">
            Tournament Metadata & Sports Selection
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tournament Name
              </label>
              <input
                type="text"
                value={tournament.name}
                onChange={(e) => handleField('name', e.target.value)}
                placeholder="e.g., Ghopkhali Premier League"
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Sport Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SPORT_CATEGORIES.map((sport: SportCategory) => {
                  const selected = tournament.sportCategory === sport;
                  return (
                    <button
                      key={sport}
                      type="button"
                      onClick={() => handleField('sportCategory', sport)}
                      className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F5D76E]'
                          : 'border-slate-800 bg-[#080D17] text-slate-300 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      {sport}
                    </button>
                  );
                })}
              </div>
            </div>

            {tournament.sportCategory === 'Other Sports' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Custom Sport Name
                </label>
                <input
                  type="text"
                  value={tournament.customSportName}
                  onChange={(e) => handleField('customSportName', e.target.value)}
                  placeholder="Enter custom sport (e.g., Kabaddi, Futsal, Table Tennis)"
                  className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Lottery Title
              </label>
              <input
                type="text"
                value={tournament.lotteryTitle}
                onChange={(e) => handleField('lotteryTitle', e.target.value)}
                placeholder="Official Team Allocation Draw"
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Organizer / Host
              </label>
              <input
                type="text"
                value={tournament.organizer}
                onChange={(e) => handleField('organizer', e.target.value)}
                placeholder="Ghopkhali Sports Arena"
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Season
              </label>
              <input
                type="text"
                value={tournament.season}
                onChange={(e) => handleField('season', e.target.value)}
                placeholder="Season 2026"
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tournament Date
              </label>
              <input
                type="date"
                value={tournament.date}
                onChange={(e) => handleField('date', e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tournament Description
              </label>
              <textarea
                rows={3}
                value={tournament.description}
                onChange={(e) => handleField('description', e.target.value)}
                placeholder="Describe rules, format, venue, or special draw instructions..."
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none resize-y"
              />
            </div>
          </div>
        </section>

        {/* Right Column: Team Size (2-11) & Team Count */}
        <section className="lg:col-span-5 rounded-md border border-slate-800 bg-[#0B1220] p-6 space-y-6">
          <h3 className="font-display text-base font-semibold text-white border-b border-slate-800 pb-3">
            Squad Structure & Team Count
          </h3>

          {/* Strict 2 to 11 Players Per Team */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-300">
                Players Per Team (Strict 2–11 Limit)
              </label>
              <span className="font-mono text-xs text-[#F5D76E] tabular-nums">
                {tournament.playersPerTeam} vs {tournament.playersPerTeam}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
              {TEAM_SIZE_OPTIONS.map((size: TeamSize) => {
                const active = tournament.playersPerTeam === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => handleField('playersPerTeam', size)}
                    className={`flex items-center justify-between px-3 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F5D76E]'
                        : 'border-slate-800 bg-[#080D17] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <span>{size} Players Per Team</span>
                    <span className="font-mono text-[11px] opacity-75">
                      {size}v{size}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Total Teams Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-300">Total Teams</label>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {tournament.totalTeams} Teams
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {TEAM_COUNT_PRESETS.map((num) => {
                const active = tournament.totalTeams === num && customTeamInput === '';
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setCustomTeamInput('');
                      handleTotalTeamsChange(num);
                    }}
                    className={`py-2 rounded-md border font-mono text-xs font-semibold tabular-nums transition-colors ${
                      active
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F5D76E]'
                        : 'border-slate-800 bg-[#080D17] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <label htmlFor="custom-team-count" className="text-xs text-slate-400 whitespace-nowrap">
                Custom Teams:
              </label>
              <input
                id="custom-team-count"
                type="number"
                min={2}
                max={64}
                value={customTeamInput}
                placeholder="2–64"
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomTeamInput(val);
                  const parsed = parseInt(val, 10);
                  if (!Number.isNaN(parsed) && parsed >= 2 && parsed <= 64) {
                    handleTotalTeamsChange(parsed);
                  }
                }}
                className="w-28 rounded-md border border-slate-700 bg-[#080D17] px-3 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Surplus / Extra Players Strategy */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Extra Players Handling Policy
            </label>
            <select
              value={tournament.extraStrategy}
              onChange={(e) => handleField('extraStrategy', e.target.value as ExtraPlayersStrategy)}
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2.5 text-xs sm:text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="reserve">Keep extra players in Reserve Pool</option>
              <option value="exclude">Mark extra players as Unassigned / Excluded</option>
              <option value="extra_team">Auto-create extra team when sufficient players exist</option>
              <option value="adjust_size">Auto-adjust squad size (up to max 11 per team)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onProceedToPlayers}
            className="w-full py-2.5 rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-sm font-semibold text-[#F5D76E] transition-colors"
          >
            Continue to Player Registration
          </button>
        </section>
      </div>

      {/* Team Names Editor */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Team Names ({tournament.totalTeams} Teams)
            </h3>
            <p className="text-xs text-slate-400">
              Customize individual team names or apply professional sports presets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyTeamPreset('numeric')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-600 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <RefreshCw size={13} />
              <span>Default (Team 01…)</span>
            </button>
            <button
              type="button"
              onClick={() => applyTeamPreset('arena')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <Sparkles size={13} className="text-[#D4AF37]" />
              <span>Arena Presets</span>
            </button>
            <button
              type="button"
              onClick={() => applyTeamPreset('random')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-medium text-[#F5D76E] transition-colors whitespace-nowrap"
            >
              <Sparkles size={13} />
              <span>Random Team Names</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: tournament.totalTeams }, (_, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="font-mono text-xs text-slate-500 w-7 shrink-0 tabular-nums">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <input
                type="text"
                value={tournament.teamNames[idx] ?? `Team ${String(idx + 1).padStart(2, '0')}`}
                onChange={(e) => handleTeamNameChange(idx, e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Saved Tournaments Library */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
          <FolderPlus size={17} className="text-[#D4AF37]" />
          <h3 className="font-display text-base font-semibold text-white">
            Saved Tournaments ({savedTournaments.length})
          </h3>
        </div>

        {savedTournaments.length === 0 ? (
          <p className="text-xs text-slate-400">
            Click "Save Tournament" above to store tournament configurations for quick reuse or duplication.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedTournaments.map((item) => {
              const isCurrent = item.id === tournament.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-md border p-4 space-y-3 ${
                    isCurrent
                      ? 'border-[#D4AF37]/50 bg-[#D4AF37]/5'
                      : 'border-slate-800 bg-[#080D17]'
                  }`}
                >
                  <div>
                    <div className="font-display text-sm font-semibold text-white truncate">
                      {item.name}
                    </div>
                    <div className="mt-1 text-xs text-slate-400 truncate">
                      {getDisplaySportName(item)} · {item.totalTeams} Teams × {item.playersPerTeam}{' '}
                      Players
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => onLoadFromLibrary(item)}
                      className="text-xs font-medium text-[#D4AF37] hover:text-[#F5D76E] transition-colors"
                    >
                      {isCurrent ? 'Active Setup' : 'Load Setup'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFromLibrary(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="text-slate-500 hover:text-red-400 p-1 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
