import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Gamepad2,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  GAME_PRESETS,
  getEffectiveStatLabels,
  getGamePresetById,
  getTieBreakRuleLabel,
  inferGamePresetFromSportName,
} from '../constants/gamePresets';
import { LotteryDraw } from '../types/tournament';
import {
  FixtureConfig,
  FixtureFormat,
  FixtureMatch,
  GamePresetId,
  GroupDistributionMethod,
  KnockoutBracketFormat,
  ParticipantMode,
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
  sanitizeParticipants,
} from '../utils/fixtureEngine';
import { parsePlayerLines, shuffleArray } from '../utils/lotteryEngine';

interface FixtureGeneratorViewProps {
  config: FixtureConfig;
  teams: TournamentTeam[];
  groups: TournamentGroup[];
  leagueMatches: FixtureMatch[];
  latestLotteryDraw: LotteryDraw | null;
  playersText?: string;
  hasExistingKnockoutMatches?: boolean;
  isAdmin: boolean;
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
  onRequestAdminLogin?: () => void;
}

type GeneratedPayload = Parameters<FixtureGeneratorViewProps['onGenerateFixtures']>[0];

interface DraftFixturePreview {
  payload: GeneratedPayload;
  previewMatches: FixtureMatch[];
  totalPlayable: number;
  roundCount: number;
  willOverwriteLeague: boolean;
  willOverwriteKnockout: boolean;
  generationKey: number;
}

const FORMAT_OPTIONS: Array<{
  id: FixtureFormat;
  label: string;
  desc: string;
}> = [
  { id: 'single_round_robin', label: 'Single Round Robin', desc: 'Every team plays each other once (No BYE)' },
  { id: 'double_round_robin', label: 'Double Round Robin', desc: 'Every team plays twice · Cycle 2 reversed' },
  { id: 'round_robin', label: 'Round Robin', desc: 'Complete schedule · 1x or 2x frequency' },
  { id: 'group_stage', label: 'Group Stage', desc: 'Round-robin groups + qualify top N' },
  { id: 'league', label: 'League Format', desc: 'Full league season standings table' },
  { id: 'single_elimination', label: 'Single Elimination', desc: 'Knockout bracket + optional 3rd place' },
  { id: 'double_elimination', label: 'Double Elimination', desc: 'Winners + Losers brackets & Grand Final' },
  { id: 'custom', label: 'Custom Fixture', desc: 'Build custom matchups manually' },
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

const SAMPLE_PLAYERS = [
  'Shadat Fatih',
  'Sohag Khan',
  'Imran Hossain Raj',
  'Al Amin',
  'Bone Amin',
  'Hasib Sayem',
  'Musa Jomaddar',
  'Tanvir Ahmed',
];

export function FixtureGeneratorView({
  config,
  teams,
  groups,
  leagueMatches,
  latestLotteryDraw,
  playersText = '',
  hasExistingKnockoutMatches = false,
  isAdmin,
  onUpdateConfig,
  onUpdateTeams,
  onGenerateFixtures,
  onAddCustomMatch,
  onRequestAdminLogin,
}: FixtureGeneratorViewProps) {
  const [newTeamName, setNewTeamName] = useState('');
  const [bulkTeamsText, setBulkTeamsText] = useState('');
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [customHomeId, setCustomHomeId] = useState('');
  const [customAwayId, setCustomAwayId] = useState('');
  const [customRound, setCustomRound] = useState('Round 1');
  const [customDate, setCustomDate] = useState(config.startDate);
  const [customTime, setCustomTime] = useState(config.startTime);
  const [customVenue, setCustomVenue] = useState(config.defaultVenue);

  const [previewDraft, setPreviewDraft] = useState<DraftFixturePreview | null>(null);
  const [overwriteConfirmed, setOverwriteConfirmed] = useState(false);

  const participantMode: ParticipantMode = config.participantMode || 'teams';
  const entitySingular = participantMode === 'players' ? 'Player' : 'Team';
  const entityPlural = participantMode === 'players' ? 'Players' : 'Teams';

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

  const isGroupFormat = config.fixtureFormat === 'group_stage';
  const effectiveMatchFrequency: 1 | 2 =
    config.fixtureFormat === 'double_round_robin' ||
    (config.fixtureFormat !== 'single_round_robin' &&
      (config.matchFrequency === 2 ||
        ((config.fixtureFormat === 'league' || config.fixtureFormat === 'group_stage') &&
          config.matchFrequency === undefined &&
          config.reverseSecondLeg)))
      ? 2
      : 1;
  const isRoundRobinCapable =
    config.fixtureFormat === 'round_robin' ||
    config.fixtureFormat === 'single_round_robin' ||
    config.fixtureFormat === 'double_round_robin' ||
    config.fixtureFormat === 'league' ||
    config.fixtureFormat === 'group_stage';
  const isKnockoutFormat =
    config.fixtureFormat === 'single_elimination' ||
    config.fixtureFormat === 'double_elimination';
  const isCustomFormat = config.fixtureFormat === 'custom';

  const parsedLotterySetupPlayers = useMemo(
    () => parsePlayerLines(playersText),
    [playersText]
  );

  const latestDrawPlayerNames = useMemo(() => {
    if (!latestLotteryDraw) return [];
    const seen = new Set<string>();
    const names: string[] = [];
    [
      ...latestLotteryDraw.teams.flatMap((t) => t.players.map((p) => p.name)),
      ...latestLotteryDraw.reservePlayers.map((p) => p.name),
    ].forEach((n) => {
      const clean = n.trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        names.push(clean);
      }
    });
    return names;
  }, [latestLotteryDraw]);

  const duplicateCount = useMemo(() => {
    const clean = sanitizeParticipants(teams);
    return Math.max(0, teams.length - clean.length);
  }, [teams]);

  const expectedMatchesSummary = useMemo(() => {
    const cleanCount = sanitizeParticipants(teams).length;
    if (cleanCount < 2) {
      return `Add at least 2 unique ${entityPlural.toLowerCase()} to calculate match count.`;
    }
    const baseRounds = cleanCount % 2 === 0 ? cleanCount - 1 : cleanCount;
    const isDouble = effectiveMatchFrequency === 2;
    switch (config.fixtureFormat) {
      case 'single_round_robin':
        return `${(cleanCount * (cleanCount - 1)) / 2} Pending matches across ${baseRounds} rounds (every ${entitySingular.toLowerCase()} plays once · No BYE).`;
      case 'double_round_robin':
        return `${cleanCount * (cleanCount - 1)} Pending matches across ${
          baseRounds * 2
        } rounds (every ${entitySingular.toLowerCase()} plays twice · No BYE).`;
      case 'round_robin':
      case 'league':
        return `${
          isDouble
            ? cleanCount * (cleanCount - 1)
            : (cleanCount * (cleanCount - 1)) / 2
        } Pending ${isDouble ? 'double' : 'single'} round-robin matches across ${
          isDouble ? baseRounds * 2 : baseRounds
        } rounds (No BYE).`;
      case 'group_stage': {
        const gc = Math.max(2, Math.min(cleanCount, config.groupCount));
        const avgPerGroup = Math.ceil(cleanCount / gc);
        return `${gc} groups (~${avgPerGroup} ${entityPlural.toLowerCase()}/group · ${
          isDouble ? '2x Double' : '1x Single'
        }). Top ${config.qualifyPerGroup} qualify for Knockout.`;
      }
      case 'single_elimination':
        return `${
          cleanCount - 1 + (config.includeThirdPlace && cleanCount >= 4 ? 1 : 0)
        } Pending knockout matches (top seeds advance directly if not power of 2 · No BYE).`;
      case 'double_elimination':
        return `Winners Bracket + Losers Bracket + Grand Final (No BYE · 2 losses to eliminate).`;
      case 'custom':
        return `${leagueMatches.length} custom match${leagueMatches.length === 1 ? '' : 'es'} scheduled so far.`;
    }
  }, [teams, config, effectiveMatchFrequency, leagueMatches.length, entityPlural, entitySingular]);

  const updateCfg = <K extends keyof FixtureConfig>(key: K, value: FixtureConfig[K]) => {
    onUpdateConfig({ ...config, [key]: value });
  };

  const applyGamePreset = (presetId: GamePresetId) => {
    const preset = getGamePresetById(presetId);
    onUpdateConfig({
      ...config,
      gamePresetId: preset.id,
      sportName:
        preset.id === 'other'
          ? config.gamePresetId === 'other' && config.sportName.trim()
            ? config.sportName
            : ''
          : preset.sportName,
      allowDraws: preset.allowDraws,
      pointRules: { ...preset.defaultPointRules },
      matchFormat: preset.defaultMatchFormat,
      matchDuration: preset.defaultMatchDuration,
      defaultTieResolution: preset.defaultTieResolution,
      tieBreakRule: preset.recommendedTieBreakRule,
      statLabels: { ...preset.statLabels },
      // Individual board/mind games often default to Individual Players if no teams loaded yet
      participantMode:
        teams.length === 0 &&
        (preset.id === 'esports_ludo' || preset.id === 'carrom' || preset.id === 'chess')
          ? 'players'
          : config.participantMode || 'teams',
    });
    showTempNotice(
      `Applied ${preset.shortLabel} preset (${
        preset.allowDraws ? 'Draws Allowed' : 'Drawless · No Draws'
      }, ${preset.statLabels.forShort}/${preset.statLabels.againstShort}/${preset.statLabels.diffShort}).`
    );
  };

  const showTempNotice = (msg: string) => {
    setErrorMsg(null);
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3600);
  };

  const handleImportFromLottery = () => {
    if (!latestLotteryDraw || latestLotteryDraw.teams.length === 0) {
      setErrorMsg('No completed lottery draw found yet. Run a draw in the Lottery tab first.');
      return;
    }
    const imported: TournamentTeam[] = sanitizeParticipants(
      latestLotteryDraw.teams.map((t, idx) => ({
        id: `team_${t.id}_${idx + 1}`,
        name: t.name,
        seed: t.teamNumber || idx + 1,
        groupId: 'grp_1',
      }))
    );
    onUpdateTeams(imported);
    const inferred = inferGamePresetFromSportName(latestLotteryDraw.sportName || config.sportName);
    onUpdateConfig({
      ...config,
      participantMode: 'teams',
      tournamentName: latestLotteryDraw.tournamentName || config.tournamentName,
      sportName: latestLotteryDraw.sportName || config.sportName,
      gamePresetId: inferred.id,
    });
    showTempNotice(
      `Imported ${imported.length} teams from "${latestLotteryDraw.tournamentName}" (${latestLotteryDraw.drawCode}).`
    );
  };

  const handleImportPlayersFromLotterySetup = () => {
    if (parsedLotterySetupPlayers.length < 2) {
      setErrorMsg('Add at least 2 player names in the Lottery Setup tab first.');
      return;
    }
    const imported = sanitizeParticipants(
      parsedLotterySetupPlayers.map((name, idx) => ({
        id: `player_setup_${idx + 1}_${Date.now().toString(36)}`,
        name,
        seed: idx + 1,
        groupId: `grp_${(idx % Math.max(2, config.groupCount)) + 1}`,
      }))
    );
    onUpdateTeams(imported);
    onUpdateConfig({ ...config, participantMode: 'players' });
    showTempNotice(
      `Imported ${imported.length} individual players from Lottery Setup.`
    );
  };

  const handleImportPlayersFromLatestDraw = () => {
    if (latestDrawPlayerNames.length < 2) {
      setErrorMsg('No players found in the latest Lottery Draw.');
      return;
    }
    const imported = sanitizeParticipants(
      latestDrawPlayerNames.map((name, idx) => ({
        id: `player_draw_${idx + 1}_${Date.now().toString(36)}`,
        name,
        seed: idx + 1,
        groupId: `grp_${(idx % Math.max(2, config.groupCount)) + 1}`,
      }))
    );
    onUpdateTeams(imported);
    onUpdateConfig({ ...config, participantMode: 'players' });
    showTempNotice(
      `Imported ${imported.length} individual players from "${latestLotteryDraw?.tournamentName}".`
    );
  };

  const handleLoadSampleParticipants = () => {
    const list = participantMode === 'players' ? SAMPLE_PLAYERS : SAMPLE_TEAMS;
    const sample: TournamentTeam[] = list.map((name, idx) => ({
      id: `sample_${idx + 1}_${Date.now().toString(36)}`,
      name,
      seed: idx + 1,
      groupId: idx < 4 ? 'grp_1' : 'grp_2',
    }));
    onUpdateTeams(sample);
    showTempNotice(`Loaded 8 sample ${entityPlural.toLowerCase()}.`);
  };

  const handleAddSingleTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTeamName.trim();
    if (!clean) return;
    const exists = teams.some((t) => t.name.trim().toLowerCase() === clean.toLowerCase());
    if (exists) {
      setErrorMsg(`${entitySingular} "${clean}" is already in the list.`);
      return;
    }
    setErrorMsg(null);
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

    const existingNames = new Set(teams.map((t) => t.name.trim().toLowerCase()));
    const added: TournamentTeam[] = [];
    let skippedDupes = 0;

    lines.forEach((name, idx) => {
      const key = name.toLowerCase();
      if (existingNames.has(key)) {
        skippedDupes++;
        return;
      }
      existingNames.add(key);
      added.push({
        id: `team_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        name,
        seed: teams.length + added.length + 1,
        groupId: `grp_${((teams.length + added.length) % Math.max(2, config.groupCount)) + 1}`,
      });
    });

    onUpdateTeams([...teams, ...added]);
    setBulkTeamsText('');
    setShowBulkAdd(false);
    showTempNotice(
      skippedDupes > 0
        ? `Added ${added.length} ${entityPlural.toLowerCase()} (${skippedDupes} duplicate${skippedDupes === 1 ? '' : 's'} skipped).`
        : `Added ${added.length} ${entityPlural.toLowerCase()}.`
    );
  };

  const handleRemoveDuplicates = () => {
    const cleaned = sanitizeParticipants(teams).map((t, i) => ({ ...t, seed: i + 1 }));
    const removed = teams.length - cleaned.length;
    onUpdateTeams(cleaned);
    showTempNotice(`Removed ${removed} duplicate or blank entr${removed === 1 ? 'y' : 'ies'}.`);
  };

  const handleMoveTeam = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= teams.length) return;
    const copy = [...teams];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onUpdateTeams(copy.map((t, i) => ({ ...t, seed: i + 1 })));
  };

  const handleShuffleParticipants = () => {
    const shuffled = shuffleArray(sanitizeParticipants(teams)).map((t, i) => ({
      ...t,
      seed: i + 1,
    }));
    onUpdateTeams(shuffled);
    showTempNotice(`Shuffled ${shuffled.length} ${entityPlural.toLowerCase()} randomly.`);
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
      setErrorMsg(`Please select both Home and Away ${entityPlural.toLowerCase()} for a custom match.`);
      return;
    }
    if (home.id === away.id) {
      setErrorMsg(`Home and Away ${entitySingular.toLowerCase()} cannot be the same.`);
      return;
    }

    const pairKey = [home.id, away.id].sort().join('::');
    const existingPairCount = leagueMatches.filter(
      (m) => m.homeTeamId && m.awayTeamId && [m.homeTeamId, m.awayTeamId].sort().join('::') === pairKey
    ).length;
    if (existingPairCount >= effectiveMatchFrequency) {
      setErrorMsg(
        `Duplicate prevented: ${home.name} vs ${away.name} has already reached the maximum ${effectiveMatchFrequency}x match frequency.`
      );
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
      resultType: null,
      isBye: false,
      byeResult: null,
      date: customDate || config.startDate,
      time: customTime || config.startTime,
      venue: customVenue.trim() || config.defaultVenue || 'Main Ground',
      status: 'Pending',
    });
    showTempNotice(`Added custom match: ${home.name} vs ${away.name} (Pending)`);
  };

  const buildDraftPayload = (shuffleOrder = false): DraftFixturePreview | null => {
    const cleanParticipants = sanitizeParticipants(teams);
    if (cleanParticipants.length < 2) {
      setErrorMsg(`Please add at least 2 unique ${entityPlural.toLowerCase()} before generating fixtures.`);
      return null;
    }

    const orderedParticipants = shuffleOrder
      ? shuffleArray(cleanParticipants).map((t, i) => ({ ...t, seed: i + 1 }))
      : cleanParticipants.map((t, i) => ({ ...t, seed: i + 1 }));

    const effectiveConfig: FixtureConfig = {
      ...config,
      sportName: config.sportName.trim() || activePreset.sportName,
      gamePresetId: activePreset.id,
      allowDraws,
      statLabels,
      participantMode,
      matchFrequency: effectiveMatchFrequency,
    };

    let payload: GeneratedPayload;
    let previewMatches: FixtureMatch[] = [];

    if (effectiveConfig.fixtureFormat === 'group_stage') {
      const groupCount = Math.max(2, Math.min(orderedParticipants.length, effectiveConfig.groupCount));
      const { groups: nextGroups, updatedTeams } = distributeTeamsIntoGroups(
        orderedParticipants,
        groupCount,
        effectiveConfig.groupDistribution
      );
      const matches = generateGroupStageMatches(
        updatedTeams,
        nextGroups,
        effectiveConfig,
        effectiveMatchFrequency === 2
      );
      previewMatches = matches;
      payload = {
        config: { ...effectiveConfig, groupCount },
        teams: updatedTeams,
        groups: nextGroups,
        leagueMatches: matches,
        targetSection: 'match_schedule',
      };
    } else if (effectiveConfig.fixtureFormat === 'single_elimination') {
      const bracket = generateSingleEliminationBracket(orderedParticipants, effectiveConfig);
      previewMatches = bracket;
      payload = {
        config: effectiveConfig,
        teams: orderedParticipants,
        groups: [],
        leagueMatches: [],
        knockoutMatches: bracket,
        knockoutFormat: 'single_elimination',
        knockoutSourceLabel: `Direct (${orderedParticipants.length} ${entityPlural})`,
        targetSection: 'knockout_stage',
      };
    } else if (effectiveConfig.fixtureFormat === 'double_elimination') {
      const bracket = generateDoubleEliminationBracket(orderedParticipants, effectiveConfig);
      previewMatches = bracket;
      payload = {
        config: effectiveConfig,
        teams: orderedParticipants,
        groups: [],
        leagueMatches: [],
        knockoutMatches: bracket,
        knockoutFormat: 'double_elimination',
        knockoutSourceLabel: `Double Elimination (${orderedParticipants.length} ${entityPlural})`,
        targetSection: 'knockout_stage',
      };
    } else {
      const doubleRound = effectiveMatchFrequency === 2;

      const matches = generateRoundRobinMatches(orderedParticipants, effectiveConfig, {
        doubleRound,
        stage: 'league',
      });
      previewMatches = matches;
      payload = {
        config: effectiveConfig,
        teams: orderedParticipants,
        groups: [],
        leagueMatches: matches,
        targetSection: 'match_schedule',
      };
    }

    const totalPlayable = previewMatches.length;
    const roundCount = new Set(previewMatches.map((m) => m.roundLabel)).size;
    const willOverwriteLeague =
      payload.targetSection === 'match_schedule' && leagueMatches.length > 0;
    const willOverwriteKnockout =
      payload.targetSection === 'knockout_stage' && hasExistingKnockoutMatches;

    return {
      payload,
      previewMatches,
      totalPlayable,
      roundCount,
      willOverwriteLeague,
      willOverwriteKnockout,
      generationKey: Date.now() + Math.floor(Math.random() * 10000),
    };
  };

  const handleGenerate = () => {
    setErrorMsg(null);
    if (teams.length < 2) {
      setErrorMsg(`Please add or import at least 2 ${entityPlural.toLowerCase()} before generating fixtures.`);
      return;
    }

    if (config.fixtureFormat === 'custom') {
      onGenerateFixtures({
        config: { ...config, participantMode, allowDraws, statLabels },
        teams: sanitizeParticipants(teams),
        groups: [],
        leagueMatches,
        targetSection: 'match_schedule',
      });
      return;
    }

    const draft = buildDraftPayload(false);
    if (!draft) return;
    setOverwriteConfirmed(false);
    setPreviewDraft(draft);
  };

  const handleRegeneratePreview = (shuffleOrder: boolean) => {
    if (shuffleOrder) {
      const shuffled = shuffleArray(sanitizeParticipants(teams)).map((t, i) => ({
        ...t,
        seed: i + 1,
      }));
      onUpdateTeams(shuffled);
    }
    const draft = buildDraftPayload(shuffleOrder);
    if (draft) {
      setPreviewDraft(draft);
    }
  };

  const handleConfirmSavePreview = () => {
    if (!previewDraft) return;
    const needsOverwriteAck =
      previewDraft.willOverwriteLeague || previewDraft.willOverwriteKnockout;
    if (needsOverwriteAck && !overwriteConfirmed) return;

    const toSave = previewDraft.payload;
    setPreviewDraft(null);
    setOverwriteConfirmed(false);
    onGenerateFixtures(toSave);
  };

  const previewGroupedRounds = useMemo(() => {
    if (!previewDraft) return [];
    const map = new Map<string, FixtureMatch[]>();
    previewDraft.previewMatches.forEach((m) => {
      const label = m.roundLabel || `Round ${m.roundNumber}`;
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(m);
    });
    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
  }, [previewDraft]);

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
      <section className="pb-2 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#D4AF37]">
            ECC Sports Tournament Management · Ghopkhali Sports Arena
          </div>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Automatic Fixture Generator
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Select your game category, configure Team or Individual Player mode, preview generated rounds, and publish schedules to Google Sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin ? (
            <>
              {latestLotteryDraw && (
                <button
                  type="button"
                  onClick={handleImportFromLottery}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  <Download size={14} />
                  <span>Import {latestLotteryDraw.teams.length} Lottery Teams</span>
                </button>
              )}
              {parsedLotterySetupPlayers.length >= 2 && (
                <button
                  type="button"
                  onClick={handleImportPlayersFromLotterySetup}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/12 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  <User size={14} />
                  <span>Import {parsedLotterySetupPlayers.length} Players (Setup)</span>
                </button>
              )}
              {latestDrawPlayerNames.length >= 2 && (
                <button
                  type="button"
                  onClick={handleImportPlayersFromLatestDraw}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  <User size={14} className="text-[#D4AF37]" />
                  <span>Import {latestDrawPlayerNames.length} Draw Players</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleLoadSampleParticipants}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
              >
                <Sparkles size={14} className="text-[#D4AF37]" />
                <span>Load 8 Sample {entityPlural}</span>
              </button>
            </>
          ) : (
            onRequestAdminLogin && (
              <button
                type="button"
                onClick={onRequestAdminLogin}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#F5D76E] text-xs font-semibold transition-all whitespace-nowrap"
              >
                <Lock size={13} />
                <span>Read-Only · Admin Sign In</span>
              </button>
            )
          )}
        </div>
      </section>

      {!isAdmin && (
        <div className="space-y-5">
          <section className="apple-glass rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-base font-semibold text-white">
                Published Tournament Configuration
              </h2>
              <span className="font-mono text-xs text-[#F5D76E]">
                {FORMAT_OPTIONS.find((f) => f.id === config.fixtureFormat)?.label || config.fixtureFormat}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="apple-subcard rounded-xl p-3">
                <div className="text-slate-400">Tournament</div>
                <div className="mt-1 font-semibold text-white truncate">{config.tournamentName}</div>
              </div>
              <div className="apple-subcard rounded-xl p-3">
                <div className="text-slate-400">Game / Sport</div>
                <div className="mt-1 font-semibold text-[#F5D76E] truncate">
                  {config.sportName} · {participantMode === 'players' ? 'Individual' : 'Teams'}
                </div>
              </div>
              <div className="apple-subcard rounded-xl p-3">
                <div className="text-slate-400">Venue</div>
                <div className="mt-1 font-semibold text-white truncate">{config.defaultVenue}</div>
              </div>
              <div className="apple-subcard rounded-xl p-3">
                <div className="text-slate-400">Points (W/D/L)</div>
                <div className="mt-1 font-mono font-semibold text-white">
                  {config.pointRules.win} / {allowDraws ? config.pointRules.draw : '—'} / {config.pointRules.loss}
                </div>
              </div>
            </div>
          </section>

          <section className="apple-glass rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <Users size={16} className="text-[#D4AF37]" />
                <span>Participating {entityPlural} ({teams.length})</span>
              </h2>
              <span className="text-xs text-slate-400">Read-Only</span>
            </div>
            {teams.length === 0 ? (
              <div className="py-8 text-center text-xs sm:text-sm text-slate-400">
                No {entityPlural.toLowerCase()} published yet. Sign in as administrator to import or configure fixtures.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {teams.map((t, i) => (
                  <div
                    key={t.id}
                    className="apple-subcard rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs text-slate-500">
                        #{String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="font-medium text-white truncate">{t.name}</span>
                    </div>
                    {groups.length > 0 && t.groupId && (
                      <span className="font-mono text-[11px] text-[#F5D76E] shrink-0">
                        {groups.find((g) => g.id === t.groupId)?.name || ''}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {isAdmin && (
        <>
          {notice && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-200 flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />
              <span>{notice}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs sm:text-sm text-red-300 flex items-center gap-2">
              <AlertTriangle size={16} className="shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Multi-Sport / eSports Game Preset & Mode Selection */}
          <section className="apple-glass rounded-2xl p-5 sm:p-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white flex items-center gap-2">
                <Gamepad2 size={18} className="text-[#D4AF37]" />
                <span>1. Select Game / Sport Category</span>
              </h2>

              <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => updateCfg('participantMode', 'teams')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    participantMode === 'teams'
                      ? 'bg-[#D4AF37] text-[#05070E]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Users size={13} />
                  <span>Team Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateCfg('participantMode', 'players')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    participantMode === 'players'
                      ? 'bg-[#D4AF37] text-[#05070E]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <User size={13} />
                  <span>Individual Player Mode</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {GAME_PRESETS.map((preset) => {
                const active = activePreset.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyGamePreset(preset.id)}
                    className={`text-left rounded-xl border p-3.5 transition-all active:scale-[0.98] ${
                      active
                        ? 'border-[#D4AF37]/80 bg-[#D4AF37]/14 text-white'
                        : 'border-white/[0.08] bg-black/30 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs sm:text-sm font-semibold ${active ? 'text-[#F5D76E]' : 'text-white'}`}>
                        {preset.shortLabel}
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300">
                        {preset.allowDraws ? 'W/D/L' : 'Drawless'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                      {preset.description}
                    </div>
                  </button>
                );
              })}
            </div>

            {activePreset.id === 'other' && (
              <div className="apple-subcard rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-slate-300 font-medium mb-1">
                    Custom Game / Sport Name
                  </label>
                  <input
                    type="text"
                    value={config.sportName}
                    onChange={(e) => updateCfg('sportName', e.target.value)}
                    placeholder="e.g., Table Tennis, FIFA, Valorant, Kabaddi..."
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Score Metric Short (For / Against / Diff)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      maxLength={5}
                      value={statLabels.forShort}
                      onChange={(e) =>
                        updateCfg('statLabels', { ...statLabels, forShort: e.target.value })
                      }
                      placeholder="SF"
                      className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-center font-mono text-white"
                    />
                    <input
                      type="text"
                      maxLength={5}
                      value={statLabels.againstShort}
                      onChange={(e) =>
                        updateCfg('statLabels', { ...statLabels, againstShort: e.target.value })
                      }
                      placeholder="SA"
                      className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-center font-mono text-white"
                    />
                    <input
                      type="text"
                      maxLength={5}
                      value={statLabels.diffShort}
                      onChange={(e) =>
                        updateCfg('statLabels', { ...statLabels, diffShort: e.target.value })
                      }
                      placeholder="SD"
                      className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-center font-mono text-white"
                    />
                  </div>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allowDraws}
                      onChange={(e) => updateCfg('allowDraws', e.target.checked)}
                      className="h-4 w-4 accent-[#D4AF37]"
                    />
                    <span>Allow Draws in League</span>
                  </label>
                </div>
              </div>
            )}
          </section>

          {/* 2. Format Selection */}
          <section className="apple-glass rounded-2xl p-5 sm:p-7 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white flex items-center gap-2">
                <Layers size={18} className="text-[#D4AF37]" />
                <span>2. Fixture Format</span>
              </h2>
              <span className="font-mono text-xs text-slate-400">
                {teams.length} {entityPlural} Loaded
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {FORMAT_OPTIONS.map((fmt) => {
                const active = config.fixtureFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => {
                      if (fmt.id === 'single_round_robin') {
                        onUpdateConfig({
                          ...config,
                          fixtureFormat: fmt.id,
                          matchFrequency: 1,
                        });
                      } else if (fmt.id === 'double_round_robin') {
                        onUpdateConfig({
                          ...config,
                          fixtureFormat: fmt.id,
                          matchFrequency: 2,
                          reverseSecondLeg: true,
                        });
                      } else {
                        updateCfg('fixtureFormat', fmt.id);
                      }
                    }}
                    className={`text-left rounded-xl border p-3.5 transition-all active:scale-[0.98] ${
                      active
                        ? 'border-[#D4AF37]/75 bg-[#D4AF37]/12 text-white'
                        : 'border-white/[0.08] bg-black/30 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className={`text-xs sm:text-sm font-semibold ${active ? 'text-[#F5D76E]' : 'text-white'}`}>
                      {fmt.label}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{fmt.desc}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Tournament & Schedule Settings */}
          <section className="apple-glass rounded-2xl p-5 sm:p-7 space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white flex items-center gap-2">
                <Calendar size={18} className="text-[#D4AF37]" />
                <span>3. Tournament & Schedule Configuration</span>
              </h2>
              <span className="text-xs text-slate-400">
                {activePreset.shortLabel} Rules · {allowDraws ? 'Draws Enabled' : 'No Draws'}
              </span>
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
                  className="w-full rounded-xl border border-white/[0.1] bg-black/35 px-3.5 py-2.5 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Match Format / Duration
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={config.matchFormat}
                    onChange={(e) => updateCfg('matchFormat', e.target.value)}
                    placeholder={activePreset.defaultMatchFormat}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/35 px-3 py-2.5 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={config.matchDuration}
                    onChange={(e) => updateCfg('matchDuration', e.target.value)}
                    placeholder={activePreset.defaultMatchDuration}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/35 px-3 py-2.5 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Default Match Venue / Arena
                </label>
                <input
                  type="text"
                  value={config.defaultVenue}
                  onChange={(e) => updateCfg('defaultVenue', e.target.value)}
                  placeholder="Ghopkhali Sports Arena"
                  className="w-full rounded-xl border border-white/[0.1] bg-black/35 px-3.5 py-2.5 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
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
                    className="w-full rounded-xl border border-white/[0.1] bg-black/35 px-3 py-2.5 text-sm text-white font-mono focus:border-[#D4AF37]/80 focus:outline-none"
                  />
                  <input
                    type="time"
                    value={config.startTime}
                    onChange={(e) => updateCfg('startTime', e.target.value)}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/35 px-3 py-2.5 text-sm text-white font-mono focus:border-[#D4AF37]/80 focus:outline-none"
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
                  className="w-full rounded-xl border border-white/[0.1] bg-black/35 px-3.5 py-2.5 text-sm text-white font-mono focus:border-[#D4AF37]/80 focus:outline-none"
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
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
              </div>
            </div>

            {/* Group Stage Specific Settings */}
            {isGroupFormat && (
              <div className="apple-subcard rounded-xl p-4 space-y-4">
                <div className="text-xs font-semibold text-[#F5D76E]">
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
                          className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-bold ${
                            config.groupCount === cnt
                              ? 'border-[#D4AF37] bg-[#D4AF37] text-[#05070E]'
                              : 'border-white/10 bg-black/40 text-slate-300'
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
                        className="w-16 rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-xs text-white font-mono focus:border-[#D4AF37] focus:outline-none"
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
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value={1}>Top 1 {entitySingular} Per Group</option>
                      <option value={2}>Top 2 {entityPlural} Per Group</option>
                      <option value={3}>Top 3 {entityPlural} Per Group</option>
                      <option value={4}>Top 4 {entityPlural} Per Group</option>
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
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="balanced">Balanced Seed Distribution</option>
                      <option value="random">Random Draw</option>
                      <option value="manual">Manual Assignment</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Round-Robin Frequency, Reversal & Playoff Flags */}
            <div className="space-y-4 pt-3 border-t border-white/[0.08]">
              {isRoundRobinCapable && (
                <div className="apple-subcard rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F5D76E]">
                      Round-Robin Match Frequency & Cycle Order
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      Zero BYEs · Duplicate Guard Active ({effectiveMatchFrequency}x max per pair)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          matchFrequency: 1,
                          fixtureFormat:
                            config.fixtureFormat === 'double_round_robin'
                              ? 'single_round_robin'
                              : config.fixtureFormat,
                        })
                      }
                      className={`text-left rounded-xl border px-3.5 py-2.5 text-xs transition-all ${
                        effectiveMatchFrequency === 1
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white'
                          : 'border-white/10 bg-black/35 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-semibold text-[#F5D76E]">
                        1x Single Round-Robin
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Every {entitySingular.toLowerCase()} plays every opponent strictly once
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          matchFrequency: 2,
                          fixtureFormat:
                            config.fixtureFormat === 'single_round_robin'
                              ? 'double_round_robin'
                              : config.fixtureFormat,
                          reverseSecondLeg: true,
                        })
                      }
                      className={`text-left rounded-xl border px-3.5 py-2.5 text-xs transition-all ${
                        effectiveMatchFrequency === 2
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white'
                          : 'border-white/10 bg-black/35 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-semibold text-[#F5D76E]">
                        2x Double Round-Robin
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Every {entitySingular.toLowerCase()} plays every opponent twice (Cycle 1 + Cycle 2)
                      </div>
                    </button>
                  </div>

                  {effectiveMatchFrequency === 2 && (
                    <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none pt-1">
                      <input
                        type="checkbox"
                        checked={config.reverseSecondLeg}
                        onChange={(e) => updateCfg('reverseSecondLeg', e.target.checked)}
                        className="h-4 w-4 accent-[#D4AF37]"
                      />
                      <span>
                        Reverse Home / Away in 2nd Cycle (uncheck to reverse fixture order instead)
                      </span>
                    </label>
                  )}
                </div>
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

              <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3 text-xs">
                <span className="text-slate-400">Points (W / D / L):</span>
                <input
                  type="number"
                  step="any"
                  aria-label="Win points"
                  value={config.pointRules.win}
                  onChange={(e) =>
                    updateCfg('pointRules', {
                      ...config.pointRules,
                      win: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-16 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white font-mono text-center"
                />
                <input
                  type="number"
                  step="any"
                  disabled={!allowDraws}
                  aria-label="Draw points"
                  value={allowDraws ? config.pointRules.draw : 0}
                  onChange={(e) =>
                    updateCfg('pointRules', {
                      ...config.pointRules,
                      draw: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-16 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white font-mono text-center disabled:opacity-40"
                />
                <input
                  type="number"
                  step="any"
                  aria-label="Loss points"
                  value={config.pointRules.loss}
                  onChange={(e) =>
                    updateCfg('pointRules', {
                      ...config.pointRules,
                      loss: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-16 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white font-mono text-center"
                />

                <select
                  aria-label="Tie break rule"
                  value={config.tieBreakRule}
                  onChange={(e) => updateCfg('tieBreakRule', e.target.value as TieBreakRule)}
                  className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-slate-200 focus:border-[#D4AF37] focus:outline-none"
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
                      Tie-Break: {getTieBreakRuleLabel(rule, statLabels)}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Playoff tie resolution rule"
                  value={config.defaultTieResolution}
                  onChange={(e) =>
                    updateCfg('defaultTieResolution', e.target.value as TieResolutionMethod)
                  }
                  className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-slate-200 focus:border-[#D4AF37] focus:outline-none"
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

          {/* 4. Participant List Management */}
          <section className="apple-glass rounded-2xl p-5 sm:p-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white flex items-center gap-2">
                {participantMode === 'players' ? (
                  <User size={18} className="text-[#D4AF37]" />
                ) : (
                  <Users size={18} className="text-[#D4AF37]" />
                )}
                <span>
                  4. Participating {entityPlural} ({teams.length})
                </span>
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkAdd((v) => !v)}
                  className="px-3.5 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-colors"
                >
                  {showBulkAdd ? 'Hide Bulk Paste' : `Bulk Paste ${entityPlural}`}
                </button>
                {teams.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleShuffleParticipants}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-colors"
                  >
                    <Shuffle size={12} className="text-[#D4AF37]" />
                    <span>Shuffle Seeds</span>
                  </button>
                )}
                {teams.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdateTeams([])}
                    className="px-3.5 py-1.5 rounded-xl border border-red-500/25 bg-red-500/[0.08] text-xs font-medium text-red-300"
                  >
                    Clear {entityPlural}
                  </button>
                )}
              </div>
            </div>

            {duplicateCount > 0 && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={14} className="text-amber-400 shrink-0" />
                  <span>
                    Detected {duplicateCount} duplicate or blank {entitySingular.toLowerCase()} entr
                    {duplicateCount === 1 ? 'y' : 'ies'}. Duplicates are automatically excluded when generating matches.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveDuplicates}
                  className="px-3 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-100 font-semibold"
                >
                  Remove Duplicates
                </button>
              </div>
            )}

            <form onSubmit={handleAddSingleTeam} className="flex gap-2">
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder={
                  participantMode === 'players'
                    ? 'Add player name (e.g., Shadat Fatih)'
                    : 'Add team name (e.g., Team 09 — Challengers)'
                }
                className="flex-1 rounded-xl border border-white/[0.1] bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-200 text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
              >
                <Plus size={14} />
                <span>Add {entitySingular}</span>
              </button>
            </form>

            {showBulkAdd && (
              <div className="apple-subcard rounded-xl p-4 space-y-2.5">
                <textarea
                  rows={4}
                  value={bulkTeamsText}
                  onChange={(e) => setBulkTeamsText(e.target.value)}
                  placeholder={
                    participantMode === 'players'
                      ? 'Paste one player name per line...\nSohag Khan\nImran Raj\nShadat Fatih\nAl Amin'
                      : 'Paste one team name per line...\nTeam Alpha\nTeam Bravo\nTeam Charlie\nTeam Delta'
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleBulkAdd}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#05070E] text-xs font-bold"
                >
                  Append {entityPlural}
                </button>
              </div>
            )}

            {teams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-black/25 py-8 px-4 text-center text-xs sm:text-sm text-slate-400">
                No {entityPlural.toLowerCase()} added yet. Import from your Lottery Draw or Lottery Setup above, load 8 samples, or enter names manually.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-xl bg-black/30 max-h-80 overflow-y-auto">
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
                          className="flex-1 rounded-lg border border-[#D4AF37] bg-black/50 px-2.5 py-1 text-xs text-white focus:outline-none"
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
                          className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-xs text-[#F5D76E]"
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
                        aria-label={`Move ${entitySingular.toLowerCase()} up`}
                        className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === teams.length - 1}
                        onClick={() => handleMoveTeam(idx, 1)}
                        aria-label={`Move ${entitySingular.toLowerCase()} down`}
                        className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown size={13} />
                      </button>

                      {editingTeamId === team.id ? (
                        <button
                          type="button"
                          onClick={() => handleSaveTeamEdit(team.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#05070E] text-xs font-bold"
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
                          className="px-2.5 py-1 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
                        >
                          Edit
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveTeam(team.id)}
                        aria-label={`Remove ${entitySingular.toLowerCase()}`}
                        className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:border-red-500/50 hover:text-red-400"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Custom Fixture Builder */}
          {isCustomFormat && teams.length >= 2 && (
            <section className="apple-glass-gold rounded-2xl p-5 sm:p-7 space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#F5D76E]">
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
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
                >
                  <option value="">Select Home {entitySingular}</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>

                <select
                  value={customAwayId}
                  onChange={(e) => setCustomAwayId(e.target.value)}
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
                >
                  <option value="">Select Away {entitySingular}</option>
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
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white"
                />

                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white font-mono"
                />

                <input
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white font-mono"
                />

                <button
                  type="submit"
                  className="rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] px-4 py-2 text-xs font-bold transition-all active:scale-[0.98]"
                >
                  Add Match
                </button>
              </form>
            </section>
          )}

          {/* 5. Generate Trigger */}
          <section className="apple-glass-gold rounded-2xl p-5 sm:p-7 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm text-slate-300">
              <span>
                <strong className="text-white">Summary:</strong> {expectedMatchesSummary}
              </span>
              <span className="font-mono text-xs text-[#F5D76E]">
                {activePreset.shortLabel} · {FORMAT_OPTIONS.find((f) => f.id === config.fixtureFormat)?.label}
              </span>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={sanitizeParticipants(teams).length < 2}
              className="w-full py-4 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 disabled:cursor-not-allowed text-[#05070E] font-display text-base sm:text-lg font-bold tracking-tight inline-flex items-center justify-center gap-3 transition-all active:scale-[0.99]"
            >
              <Shuffle size={19} strokeWidth={2.3} />
              <span>
                {isCustomFormat
                  ? 'Open Match Schedule'
                  : isKnockoutFormat
                  ? 'Preview & Generate Knockout Bracket'
                  : 'Preview & Generate Automatic Fixture'}
              </span>
            </button>
          </section>
        </>
      )}

      {/* Animated Fixture Preview & Overwrite Confirmation Modal */}
      {previewDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fixture-preview-title"
        >
          <div className="apple-glass w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl overflow-hidden border border-[#D4AF37]/40 animate-page-enter">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#D4AF37]">
                  Fixture Preview · {previewDraft.payload.config.sportName || activePreset.sportName} ·{' '}
                  {participantMode === 'players' ? 'Individual Players' : 'Teams'}
                </div>
                <h2
                  id="fixture-preview-title"
                  className="font-display text-lg sm:text-xl font-bold text-white mt-0.5"
                >
                  {previewDraft.payload.config.tournamentName} — Review Generated Schedule
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  All generated matches start with <span className="text-sky-300 font-semibold">Pending</span> status and zero auto-assigned results. Verify pairings before publishing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDraft(null)}
                aria-label="Close preview"
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08]"
              >
                <X size={18} />
              </button>
            </div>

            {/* Summary Strip */}
            <div className="px-5 sm:px-6 py-3 border-b border-white/[0.07] bg-black/30 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-slate-300">
                  <strong className="font-mono text-[#F5D76E]">{previewDraft.totalPlayable}</strong>{' '}
                  Pending Match{previewDraft.totalPlayable === 1 ? '' : 'es'}
                </span>
                <span className="text-slate-300">
                  <strong className="font-mono text-white">{previewDraft.roundCount}</strong>{' '}
                  Round{previewDraft.roundCount === 1 ? '' : 's'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRegeneratePreview(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-white transition-all active:scale-[0.98]"
                >
                  <RefreshCw size={12} />
                  <span>Regenerate</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRegeneratePreview(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/12 hover:bg-[#D4AF37]/20 text-xs font-semibold text-[#F5D76E] transition-all active:scale-[0.98]"
                >
                  <Shuffle size={12} />
                  <span>Shuffle & Regenerate</span>
                </button>
              </div>
            </div>

            {/* Scrollable Animated Rounds Preview */}
            <div
              key={previewDraft.generationKey}
              className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
            >
              {previewGroupedRounds.map((round, rIdx) => (
                <div key={round.label} className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs border-b border-white/[0.07] pb-1.5">
                    <span className="font-display font-semibold text-[#F5D76E]">
                      {round.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {round.items.length} Match{round.items.length === 1 ? '' : 'es'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {round.items.map((m, mIdx) => {
                      const delayMs = Math.min((rIdx * 4 + mIdx) * 40, 480);
                      return (
                        <div
                          key={m.id}
                          style={{ animationDelay: `${delayMs}ms` }}
                          className="animate-page-enter rounded-xl border border-white/[0.1] bg-black/40 text-white px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                              <span className="text-[#D4AF37] font-bold">{m.matchCode}</span>
                              <span>·</span>
                              <span>
                                {m.date} {m.time}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 truncate">
                              <span className="font-semibold truncate">{m.homeTeamName}</span>
                              <span className="font-mono text-[10px] text-[#D4AF37] shrink-0">
                                vs
                              </span>
                              <span className="font-semibold truncate">{m.awayTeamName}</span>
                            </div>
                          </div>

                          <span className="px-2 py-0.5 rounded-md border border-sky-400/35 bg-sky-500/10 text-sky-300 font-mono text-[10px] shrink-0">
                            Pending
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Overwrite Warning & Footer Confirm */}
            <div className="px-5 sm:px-6 py-4 border-t border-white/[0.08] bg-black/40 space-y-3">
              {(previewDraft.willOverwriteLeague || previewDraft.willOverwriteKnockout) && (
                <div className="rounded-xl border border-amber-500/45 bg-amber-500/12 p-3 space-y-2 text-xs text-amber-200">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-amber-100">Existing Fixtures Detected:</strong> Saving
                      this schedule will overwrite your existing{' '}
                      {previewDraft.willOverwriteLeague
                        ? `${leagueMatches.length} scheduled/completed league matches`
                        : 'knockout bracket matches'}{' '}
                      and reset qualification lock state.
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none pl-6 text-amber-100 font-medium">
                    <input
                      type="checkbox"
                      checked={overwriteConfirmed}
                      onChange={(e) => setOverwriteConfirmed(e.target.checked)}
                      className="h-4 w-4 accent-amber-400"
                    />
                    <span>I confirm replacing existing fixtures with this new schedule</span>
                  </label>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewDraft(null)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    (previewDraft.willOverwriteLeague || previewDraft.willOverwriteKnockout) &&
                    !overwriteConfirmed
                  }
                  onClick={handleConfirmSavePreview}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 disabled:cursor-not-allowed text-[#05070E] text-xs font-bold transition-all active:scale-[0.98]"
                >
                  <Check size={14} />
                  <span>
                    {previewDraft.willOverwriteLeague || previewDraft.willOverwriteKnockout
                      ? 'Confirm & Replace Existing Fixtures'
                      : 'Confirm & Save Fixtures'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
