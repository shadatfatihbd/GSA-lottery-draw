import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Download,
  Layers,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { LotteryDraw } from '../types/tournament';
import {
  FixtureConfig,
  FixtureFormat,
  FixtureMatch,
  GroupDistributionMethod,
  KnockoutBracketFormat,
  TieBreakRule,
  TieResolutionMethod,
  TournamentGroup,
  TournamentTeam,
} from '../types/tournamentSystem';
import {
  distributeTeamsIntoGroups,
  generateDoubleEliminationBracket,
  generateGroupStageMatches,
  generateRoundRobinMatches,
  generateSingleEliminationBracket,
} from '../utils/fixtureEngine';

interface FixtureGeneratorViewProps {
  config: FixtureConfig;
  teams: TournamentTeam[];
  groups: TournamentGroup[];
  leagueMatches: FixtureMatch[];
  latestLotteryDraw: LotteryDraw | null;
  onUpdateConfig: (next: FixtureConfig) => void;
  onUpdateTeams: (teams: TournamentTeam[]) => void;
  onGenerateFixtures: (payload: {
    config: FixtureConfig;
    teams: TournamentTeam[];
    groups: TournamentGroup[];
    leagueMatches: FixtureMatch[];
    knockoutMatches?: FixtureMatch[];
    knockoutFormat?: KnockoutBracketFormat;
    knockoutSourceLabel?: string;
    targetSection: 'match_schedule' | 'knockout_stage';
  }) => void;
  onAddCustomMatch: (match: Omit<FixtureMatch, 'id' | 'matchNumber' | 'matchCode'>) => void;
}

const FORMAT_OPTIONS: Array<{
  id: FixtureFormat;
  label: string;
  desc: string;
}> = [
  { id: 'single_round_robin', label: 'Single Round Robin', desc: 'Every team plays each other once' },
  { id: 'double_round_robin', label: 'Double Round Robin', desc: 'Home & Away legs (2x)' },
  { id: 'round_robin', label: 'Round Robin', desc: 'Standard circle-method rotation' },
  { id: 'group_stage', label: 'Group Stage', desc: 'Divide into groups + qualify top N' },
  { id: 'league', label: 'League Format', desc: 'Full season standings table' },
  { id: 'single_elimination', label: 'Single Elimination', desc: 'Knockout bracket + optional 3rd place' },
  { id: 'double_elimination', label: 'Double Elimination', desc: 'Winners + Losers brackets & Grand Final' },
  { id: 'custom', label: 'Custom Fixture', desc: 'Build custom matchups manually' },
];

const SPORTS_LIST = [
  'Football',
  'Cricket',
  'Badminton',
  'Tennis',
  'Basketball',
  'Volleyball',
  'Esports',
  'Other',
];

const SAMPLE_TEAMS = [
  'Team 01 — Strikers',
  'Team 02 — Titans',
  'Team 03 — Royals',
  'Team 04 — Falcons',
  'Team 05 — Warriors',
  'Team 06 — Phoenix',
  'Team 07 — United',
  'Team 08 — Legends',
];

export function FixtureGeneratorView({
  config,
  teams,
  groups,
  leagueMatches,
  latestLotteryDraw,
  onUpdateConfig,
  onUpdateTeams,
  onGenerateFixtures,
  onAddCustomMatch,
}: FixtureGeneratorViewProps) {
  const [newTeamName, setNewTeamName] = useState('');
  const [bulkTeamsText, setBulkTeamsText] = useState('');
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Custom fixture builder form state
  const [customHomeId, setCustomHomeId] = useState('');
  const [customAwayId, setCustomAwayId] = useState('');
  const [customRound, setCustomRound] = useState('Round 1');
  const [customDate, setCustomDate] = useState(config.startDate);
  const [customTime, setCustomTime] = useState(config.startTime);
  const [customVenue, setCustomVenue] = useState(config.defaultVenue);

  const isGroupFormat = config.fixtureFormat === 'group_stage';
  const isDoubleRoundCapable =
    config.fixtureFormat === 'double_round_robin' ||
    config.fixtureFormat === 'league' ||
    config.fixtureFormat === 'group_stage';
  const isKnockoutFormat =
    config.fixtureFormat === 'single_elimination' ||
    config.fixtureFormat === 'double_elimination';
  const isCustomFormat = config.fixtureFormat === 'custom';

  const customSportSelected = !SPORTS_LIST.slice(0, -1).includes(config.sportName);

  const expectedMatchesSummary = useMemo(() => {
    const n = teams.length;
    if (n < 2) return 'Add at least 2 teams to calculate match count.';
    switch (config.fixtureFormat) {
      case 'round_robin':
      case 'single_round_robin':
        return `${(n * (n - 1)) / 2} total matches across ${n % 2 === 0 ? n - 1 : n} rounds.`;
      case 'double_round_robin':
        return `${n * (n - 1)} total matches across ${(n % 2 === 0 ? n - 1 : n) * 2} rounds (Home & Away).`;
      case 'league':
        return `${config.reverseSecondLeg ? n * (n - 1) : (n * (n - 1)) / 2} league matches.`;
      case 'group_stage': {
        const gc = Math.max(2, config.groupCount);
        const avgPerGroup = Math.ceil(n / gc);
        return `${gc} groups (~${avgPerGroup} teams/group). Top ${config.qualifyPerGroup} per group qualify for Knockout.`;
      }
      case 'single_elimination':
        return `${n - 1 + (config.includeThirdPlace && n >= 4 ? 1 : 0)} knockout matches (auto-BYEs if not power of 2).`;
      case 'double_elimination':
        return `Winners Bracket + Losers Bracket + Grand Final (2 losses to eliminate).`;
      case 'custom':
        return `${leagueMatches.length} custom match${leagueMatches.length === 1 ? '' : 'es'} scheduled so far.`;
    }
  }, [teams.length, config, leagueMatches.length]);

  const updateCfg = <K extends keyof FixtureConfig>(key: K, value: FixtureConfig[K]) => {
    onUpdateConfig({ ...config, [key]: value });
  };

  const showTempNotice = (msg: string) => {
    setErrorMsg(null);
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleImportFromLottery = () => {
    if (!latestLotteryDraw || latestLotteryDraw.teams.length === 0) {
      setErrorMsg('No completed lottery draw found yet. Run a draw in the Lottery tab first.');
      return;
    }
    const imported: TournamentTeam[] = latestLotteryDraw.teams.map((t, idx) => ({
      id: `team_${t.id}_${idx + 1}`,
      name: t.name,
      seed: t.teamNumber || idx + 1,
      groupId: 'grp_1',
    }));
    onUpdateTeams(imported);
    onUpdateConfig({
      ...config,
      tournamentName: latestLotteryDraw.tournamentName || config.tournamentName,
      sportName: latestLotteryDraw.sportName || config.sportName,
    });
    showTempNotice(
      `Imported ${imported.length} teams from "${latestLotteryDraw.tournamentName}" (${latestLotteryDraw.drawCode}).`
    );
  };

  const handleLoadSampleTeams = () => {
    const sample: TournamentTeam[] = SAMPLE_TEAMS.map((name, idx) => ({
      id: `sample_${idx + 1}_${Date.now().toString(36)}`,
      name,
      seed: idx + 1,
      groupId: idx < 4 ? 'grp_1' : 'grp_2',
    }));
    onUpdateTeams(sample);
    showTempNotice('Loaded 8 sample teams.');
  };

  const handleAddSingleTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTeamName.trim();
    if (!clean) return;
    const next: TournamentTeam = {
      id: `team_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      seed: teams.length + 1,
      groupId: `grp_${(teams.length % Math.max(2, config.groupCount)) + 1}`,
    };
    onUpdateTeams([...teams, next]);
    setNewTeamName('');
  };

  const handleBulkAdd = () => {
    const lines = bulkTeamsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const added: TournamentTeam[] = lines.map((name, idx) => ({
      id: `team_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      name,
      seed: teams.length + idx + 1,
      groupId: `grp_${((teams.length + idx) % Math.max(2, config.groupCount)) + 1}`,
    }));
    onUpdateTeams([...teams, ...added]);
    setBulkTeamsText('');
    setShowBulkAdd(false);
    showTempNotice(`Added ${added.length} teams.`);
  };

  const handleMoveTeam = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= teams.length) return;
    const copy = [...teams];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onUpdateTeams(copy.map((t, i) => ({ ...t, seed: i + 1 })));
  };

  const handleRemoveTeam = (id: string) => {
    onUpdateTeams(
      teams
        .filter((t) => t.id !== id)
        .map((t, i) => ({ ...t, seed: i + 1 }))
    );
  };

  const handleSaveTeamEdit = (id: string) => {
    const clean = editingTeamName.trim();
    if (!clean) return;
    onUpdateTeams(teams.map((t) => (t.id === id ? { ...t, name: clean } : t)));
    setEditingTeamId(null);
  };

  const handleAssignManualGroup = (teamId: string, groupId: string) => {
    onUpdateTeams(teams.map((t) => (t.id === teamId ? { ...t, groupId } : t)));
  };

  const handleAddCustomMatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const home = teams.find((t) => t.id === customHomeId);
    const away = teams.find((t) => t.id === customAwayId);
    if (!home || !away) {
      setErrorMsg('Please select both Home and Away teams for a custom match.');
      return;
    }
    if (home.id === away.id) {
      setErrorMsg('Home team and Away team cannot be the same.');
      return;
    }

    onAddCustomMatch({
      roundNumber: 1,
      roundLabel: customRound.trim() || 'Custom Matchday',
      stage: 'league',
      homeTeamId: home.id,
      homeTeamName: home.name,
      awayTeamId: away.id,
      awayTeamName: away.name,
      homeScore: null,
      awayScore: null,
      winnerTeamId: null,
      date: customDate || config.startDate,
      time: customTime || config.startTime,
      venue: customVenue.trim() || config.defaultVenue || 'Main Ground',
      status: 'Scheduled',
    });
    showTempNotice(`Added custom match: ${home.name} vs ${away.name}`);
  };

  const handleGenerate = () => {
    setErrorMsg(null);
    if (teams.length < 2) {
      setErrorMsg('Please add or import at least 2 teams before generating fixtures.');
      return;
    }

    if (config.fixtureFormat === 'group_stage') {
      const groupCount = Math.max(2, Math.min(teams.length, config.groupCount));
      const { groups: nextGroups, updatedTeams } = distributeTeamsIntoGroups(
        teams,
        groupCount,
        config.groupDistribution
      );
      const matches = generateGroupStageMatches(
        updatedTeams,
        nextGroups,
        config,
        config.reverseSecondLeg
      );
      onGenerateFixtures({
        config: { ...config, groupCount },
        teams: updatedTeams,
        groups: nextGroups,
        leagueMatches: matches,
        targetSection: 'match_schedule',
      });
      return;
    }

    if (config.fixtureFormat === 'single_elimination') {
      const bracket = generateSingleEliminationBracket(teams, config);
      onGenerateFixtures({
        config,
        teams,
        groups: [],
        leagueMatches: [],
        knockoutMatches: bracket,
        knockoutFormat: 'single_elimination',
        knockoutSourceLabel: `Direct (${teams.length} Teams)`,
        targetSection: 'knockout_stage',
      });
      return;
    }

    if (config.fixtureFormat === 'double_elimination') {
      const bracket = generateDoubleEliminationBracket(teams, config);
      onGenerateFixtures({
        config,
        teams,
        groups: [],
        leagueMatches: [],
        knockoutMatches: bracket,
        knockoutFormat: 'double_elimination',
        knockoutSourceLabel: `Double Elimination (${teams.length} Teams)`,
        targetSection: 'knockout_stage',
      });
      return;
    }

    if (config.fixtureFormat === 'custom') {
      onGenerateFixtures({
        config,
        teams,
        groups: [],
        leagueMatches,
        targetSection: 'match_schedule',
      });
      return;
    }

    // Round Robin, Single RR, Double RR, League
    const doubleRound =
      config.fixtureFormat === 'double_round_robin' ||
      (config.fixtureFormat === 'league' && config.reverseSecondLeg);

    const matches = generateRoundRobinMatches(teams, config, {
      doubleRound,
      stage: 'league',
    });

    onGenerateFixtures({
      config,
      teams,
      groups: [],
      leagueMatches: matches,
      targetSection: 'match_schedule',
    });
  };

  const groupLetters = 'ABCDEFGHIJKLMNOP';
  const availableManualGroups = Array.from(
    { length: Math.max(2, Math.min(16, config.groupCount)) },
    (_, i) => ({
      id: `grp_${i + 1}`,
      name: `Group ${groupLetters[i] || i + 1}`,
    })
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="border-b border-slate-800/90 pb-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-[#D4AF37]">
            ECC Sports Tournament Management · Ghopkhali Sports Arena
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Automatic Fixture Generator
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure tournament format, import teams from your latest lottery or add them manually, and generate schedules automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {latestLotteryDraw && (
            <button
              type="button"
              onClick={handleImportFromLottery}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E5C14D] text-[#060911] text-xs font-extrabold uppercase tracking-wide transition-colors whitespace-nowrap"
            >
              <Download size={14} />
              <span>Import {latestLotteryDraw.teams.length} Lottery Teams</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLoadSampleTeams}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-slate-700 bg-[#0B1220] hover:border-slate-500 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap"
          >
            <Sparkles size={14} className="text-[#D4AF37]" />
            <span>Load 8 Sample Teams</span>
          </button>
        </div>
      </section>

      {notice && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs sm:text-sm text-red-300">
          {errorMsg}
        </div>
      )}

      {/* 1. Format Selection */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Layers size={18} className="text-[#D4AF37]" />
            <span>1. Fixture Format</span>
          </h2>
          <span className="font-mono text-xs text-slate-400">{teams.length} Teams Loaded</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {FORMAT_OPTIONS.map((fmt) => {
            const active = config.fixtureFormat === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => updateCfg('fixtureFormat', fmt.id)}
                className={`text-left rounded-md border p-3.5 transition-colors ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/12 text-white'
                    : 'border-slate-800 bg-[#080D17] text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className={`text-xs sm:text-sm font-bold ${active ? 'text-[#F5D76E]' : 'text-white'}`}>
                  {fmt.label}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">{fmt.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Tournament & Schedule Settings */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Calendar size={18} className="text-[#D4AF37]" />
            <span>2. Tournament & Schedule Configuration</span>
          </h2>
          <span className="font-mono text-xs text-slate-400">Rules & Timing</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Tournament Name
            </label>
            <input
              type="text"
              value={config.tournamentName}
              onChange={(e) => updateCfg('tournamentName', e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Sport</label>
            <select
              value={customSportSelected ? 'Other' : config.sportName}
              onChange={(e) => {
                const v = e.target.value;
                updateCfg('sportName', v === 'Other' ? '' : v);
              }}
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {SPORTS_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {customSportSelected && (
              <input
                type="text"
                value={config.sportName}
                onChange={(e) => updateCfg('sportName', e.target.value)}
                placeholder="Custom sport name..."
                className="mt-2 w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Match Format / Duration (Optional)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={config.matchFormat}
                onChange={(e) => updateCfg('matchFormat', e.target.value)}
                placeholder="e.g., 7-a-side"
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
              <input
                type="text"
                value={config.matchDuration}
                onChange={(e) => updateCfg('matchDuration', e.target.value)}
                placeholder="e.g., 60 min"
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Default Match Venue
            </label>
            <input
              type="text"
              value={config.defaultVenue}
              onChange={(e) => updateCfg('defaultVenue', e.target.value)}
              placeholder="Ghopkhali Sports Arena"
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Start Date & Starting Time
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={config.startDate}
                onChange={(e) => updateCfg('startDate', e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white font-mono focus:border-[#D4AF37] focus:outline-none"
              />
              <input
                type="time"
                value={config.startTime}
                onChange={(e) => updateCfg('startTime', e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white font-mono focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Interval Between Matches (Minutes)
            </label>
            <input
              type="number"
              min={15}
              max={1440}
              step={15}
              value={config.intervalMinutes}
              onChange={(e) =>
                updateCfg('intervalMinutes', Math.max(15, parseInt(e.target.value, 10) || 60))
              }
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3 py-2 text-sm text-white font-mono focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
        </div>

        {/* Group Stage Specific Settings */}
        {isGroupFormat && (
          <div className="rounded-md border border-[#D4AF37]/30 bg-[#080D17] p-4 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#F5D76E]">
              Group Stage Configuration
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Number of Groups</label>
                <div className="flex items-center gap-2">
                  {[2, 3, 4].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => updateCfg('groupCount', cnt)}
                      className={`px-3 py-1.5 rounded border text-xs font-mono font-bold ${
                        config.groupCount === cnt
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-[#060911]'
                          : 'border-slate-700 bg-[#0B1220] text-slate-300'
                      }`}
                    >
                      {cnt} Groups
                    </button>
                  ))}
                  <input
                    type="number"
                    min={2}
                    max={16}
                    value={config.groupCount}
                    onChange={(e) =>
                      updateCfg(
                        'groupCount',
                        Math.max(2, Math.min(16, parseInt(e.target.value, 10) || 2))
                      )
                    }
                    className="w-16 rounded border border-slate-700 bg-[#0B1220] px-2 py-1.5 text-xs text-white font-mono focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Qualify Per Group (Knockout)
                </label>
                <select
                  value={config.qualifyPerGroup}
                  onChange={(e) => updateCfg('qualifyPerGroup', parseInt(e.target.value, 10) || 2)}
                  className="w-full rounded border border-slate-700 bg-[#0B1220] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value={1}>Top 1 Team Per Group</option>
                  <option value={2}>Top 2 Teams Per Group</option>
                  <option value={3}>Top 3 Teams Per Group</option>
                  <option value={4}>Top 4 Teams Per Group</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Group Distribution Method
                </label>
                <select
                  value={config.groupDistribution}
                  onChange={(e) =>
                    updateCfg('groupDistribution', e.target.value as GroupDistributionMethod)
                  }
                  className="w-full rounded border border-slate-700 bg-[#0B1220] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="balanced">Balanced Seed Distribution</option>
                  <option value="random">Random Draw</option>
                  <option value="manual">Manual Assignment</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Format Flags + Scoring Rules */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-800/80">
          {isDoubleRoundCapable && (
            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={config.reverseSecondLeg}
                onChange={(e) => updateCfg('reverseSecondLeg', e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              <span>Home / Away 2nd Leg (Double Match)</span>
            </label>
          )}

          {(isKnockoutFormat || isGroupFormat) && (
            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={config.includeThirdPlace}
                onChange={(e) => updateCfg('includeThirdPlace', e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              <span>Include Third Place Match</span>
            </label>
          )}

          <div className="sm:col-span-2 flex flex-wrap items-center gap-3 text-xs">
            <span className="text-slate-400">Points (W / D / L):</span>
            <input
              type="number"
              aria-label="Win points"
              value={config.pointRules.win}
              onChange={(e) =>
                updateCfg('pointRules', {
                  ...config.pointRules,
                  win: parseInt(e.target.value, 10) || 0,
                })
              }
              className="w-14 rounded border border-slate-700 bg-[#080D17] px-2 py-1 text-white font-mono text-center"
            />
            <input
              type="number"
              aria-label="Draw points"
              value={config.pointRules.draw}
              onChange={(e) =>
                updateCfg('pointRules', {
                  ...config.pointRules,
                  draw: parseInt(e.target.value, 10) || 0,
                })
              }
              className="w-14 rounded border border-slate-700 bg-[#080D17] px-2 py-1 text-white font-mono text-center"
            />
            <input
              type="number"
              aria-label="Loss points"
              value={config.pointRules.loss}
              onChange={(e) =>
                updateCfg('pointRules', {
                  ...config.pointRules,
                  loss: parseInt(e.target.value, 10) || 0,
                })
              }
              className="w-14 rounded border border-slate-700 bg-[#080D17] px-2 py-1 text-white font-mono text-center"
            />
            <select
              aria-label="Tie break rule"
              value={config.tieBreakRule}
              onChange={(e) => updateCfg('tieBreakRule', e.target.value as TieBreakRule)}
              className="rounded border border-slate-700 bg-[#080D17] px-2.5 py-1 text-xs text-slate-200 focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="points_gd_gf_wins">Tie-Break: PTS → GD → GF → W</option>
              <option value="points_wins_gd_gf">Tie-Break: PTS → W → GD → GF</option>
              <option value="points_gf_gd_wins">Tie-Break: PTS → GF → GD → W</option>
            </select>

            <select
              aria-label="Playoff tie resolution rule"
              value={config.defaultTieResolution}
              onChange={(e) =>
                updateCfg('defaultTieResolution', e.target.value as TieResolutionMethod)
              }
              className="rounded border border-slate-700 bg-[#080D17] px-2.5 py-1 text-xs text-slate-200 focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="Penalty Shootout">Playoff Tie Rule: Penalty Shootout</option>
              <option value="Extra Time">Playoff Tie Rule: Extra Time</option>
              <option value="Super Over">Playoff Tie Rule: Super Over</option>
              <option value="Tiebreaker">Playoff Tie Rule: Tiebreaker</option>
              <option value="Manual Winner Confirmation">Playoff Tie Rule: Manual Confirmation</option>
            </select>
          </div>
        </div>
      </section>

      {/* 3. Team List Management */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800 pb-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Users size={18} className="text-[#D4AF37]" />
            <span>3. Participating Teams ({teams.length})</span>
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBulkAdd((v) => !v)}
              className="px-3 py-1.5 rounded border border-slate-700 bg-[#080D17] hover:border-slate-500 text-xs font-medium text-slate-200"
            >
              {showBulkAdd ? 'Hide Bulk Paste' : 'Bulk Paste Teams'}
            </button>
            {teams.length > 0 && (
              <button
                type="button"
                onClick={() => onUpdateTeams([])}
                className="px-3 py-1.5 rounded border border-red-500/30 bg-red-500/10 text-xs font-medium text-red-300"
              >
                Clear Teams
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleAddSingleTeam} className="flex gap-2">
          <input
            type="text"
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            placeholder="Add team name (e.g., Team 09 — Challengers)"
            className="flex-1 rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-slate-100 hover:bg-white text-[#060911] text-xs font-bold whitespace-nowrap"
          >
            <Plus size={14} />
            <span>Add Team</span>
          </button>
        </form>

        {showBulkAdd && (
          <div className="rounded-md border border-slate-800 bg-[#080D17] p-4 space-y-2.5">
            <textarea
              rows={4}
              value={bulkTeamsText}
              onChange={(e) => setBulkTeamsText(e.target.value)}
              placeholder={'Paste one team name per line...\nTeam Alpha\nTeam Bravo\nTeam Charlie\nTeam Delta'}
              className="w-full rounded border border-slate-700 bg-[#0B1220] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleBulkAdd}
              className="px-4 py-2 rounded bg-[#D4AF37] text-[#060911] text-xs font-bold uppercase"
            >
              Append Teams
            </button>
          </div>
        )}

        {teams.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-800 bg-[#080D17] py-8 px-4 text-center text-xs sm:text-sm text-slate-400">
            No teams added yet. Import teams from your latest Lottery Draw above, load 8 sample teams, or type team names.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-md bg-[#080D17] max-h-80 overflow-y-auto">
            {teams.map((team, idx) => (
              <div
                key={team.id}
                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="font-mono text-xs text-slate-500 w-7 shrink-0 tabular-nums">
                    #{String(idx + 1).padStart(2, '0')}
                  </span>
                  {editingTeamId === team.id ? (
                    <input
                      type="text"
                      value={editingTeamName}
                      onChange={(e) => setEditingTeamName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveTeamEdit(team.id);
                        }
                      }}
                      className="flex-1 rounded border border-[#D4AF37] bg-[#0B1220] px-2 py-1 text-xs text-white focus:outline-none"
                    />
                  ) : (
                    <span className="font-medium text-white truncate">{team.name}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isGroupFormat && config.groupDistribution === 'manual' && (
                    <select
                      value={team.groupId || availableManualGroups[0].id}
                      onChange={(e) => handleAssignManualGroup(team.id, e.target.value)}
                      className="rounded border border-slate-700 bg-[#0B1220] px-2 py-1 text-xs text-[#F5D76E]"
                    >
                      {availableManualGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  )}

                  {groups.length > 0 && config.groupDistribution !== 'manual' && team.groupId && (
                    <span className="font-mono text-[11px] text-slate-400 px-1.5">
                      {groups.find((g) => g.id === team.groupId)?.name || ''}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveTeam(idx, -1)}
                    aria-label="Move team up"
                    className="p-1 rounded border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === teams.length - 1}
                    onClick={() => handleMoveTeam(idx, 1)}
                    aria-label="Move team down"
                    className="p-1 rounded border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30"
                  >
                    <ArrowDown size={13} />
                  </button>

                  {editingTeamId === team.id ? (
                    <button
                      type="button"
                      onClick={() => handleSaveTeamEdit(team.id)}
                      className="px-2 py-1 rounded bg-[#D4AF37] text-[#060911] text-xs font-bold"
                    >
                      Save
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTeamId(team.id);
                        setEditingTeamName(team.name);
                      }}
                      className="px-2 py-1 rounded border border-slate-700 text-xs text-slate-300 hover:text-white"
                    >
                      Edit
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveTeam(team.id)}
                    aria-label="Remove team"
                    className="p-1 rounded border border-slate-800 text-slate-400 hover:border-red-500 hover:text-red-400"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Custom Fixture Builder (visible when format === 'custom') */}
      {isCustomFormat && teams.length >= 2 && (
        <section className="rounded-md border border-[#D4AF37]/40 bg-[#0B1220] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#F5D76E]">
              Custom Match Builder
            </h2>
            <span className="font-mono text-xs text-slate-400">
              {leagueMatches.length} Match{leagueMatches.length === 1 ? '' : 'es'} Added
            </span>
          </div>

          <form onSubmit={handleAddCustomMatchSubmit} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <select
              value={customHomeId}
              onChange={(e) => setCustomHomeId(e.target.value)}
              className="rounded border border-slate-700 bg-[#080D17] px-3 py-2 text-xs text-white"
            >
              <option value="">Select Home Team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={customAwayId}
              onChange={(e) => setCustomAwayId(e.target.value)}
              className="rounded border border-slate-700 bg-[#080D17] px-3 py-2 text-xs text-white"
            >
              <option value="">Select Away Team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={customRound}
              onChange={(e) => setCustomRound(e.target.value)}
              placeholder="Round / Label"
              className="rounded border border-slate-700 bg-[#080D17] px-3 py-2 text-xs text-white"
            />

            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="rounded border border-slate-700 bg-[#080D17] px-3 py-2 text-xs text-white font-mono"
            />

            <input
              type="time"
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              className="rounded border border-slate-700 bg-[#080D17] px-3 py-2 text-xs text-white font-mono"
            />

            <button
              type="submit"
              className="rounded bg-[#D4AF37] hover:bg-[#E5C14D] text-[#060911] px-4 py-2 text-xs font-extrabold uppercase tracking-wide"
            >
              Add Match
            </button>
          </form>
        </section>
      )}

      {/* 4. Generate Trigger */}
      <section className="rounded-md border border-[#D4AF37]/40 bg-[#0B1220] p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm text-slate-300">
          <span>
            <strong className="text-white">Preview:</strong> {expectedMatchesSummary}
          </span>
          <span className="font-mono text-xs text-[#F5D76E]">
            {FORMAT_OPTIONS.find((f) => f.id === config.fixtureFormat)?.label}
          </span>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={teams.length < 2}
          className="w-full py-4 px-6 rounded-md bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 disabled:cursor-not-allowed text-[#060911] font-display text-base sm:text-lg font-extrabold uppercase tracking-wide inline-flex items-center justify-center gap-3 transition-colors"
        >
          <Shuffle size={19} strokeWidth={2.5} />
          <span>
            {isCustomFormat
              ? 'Open Match Schedule'
              : isKnockoutFormat
              ? 'Generate Knockout Bracket'
              : 'Generate Automatic Fixture'}
          </span>
        </button>
      </section>
    </div>
  );
}
