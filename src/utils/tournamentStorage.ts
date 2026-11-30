import { inferGamePresetFromSportName } from '../constants/gamePresets';
import {
  FixtureConfig,
  TournamentArchiveEntry,
  TournamentWorkspace,
} from '../types/tournamentSystem';

const KEYS = {
  WORKSPACE: 'gsa_tournament_workspace_v1',
  ARCHIVE: 'gsa_tournament_archive_v1',
};

export function createDefaultFixtureConfig(
  tournamentName = 'ECC Championship Cup',
  sportName = 'Football'
): FixtureConfig {
  const today = new Date().toISOString().split('T')[0];
  const preset = inferGamePresetFromSportName(sportName);
  return {
    tournamentName,
    sportName,
    gamePresetId: preset.id,
    participantMode: 'teams',
    allowDraws: preset.allowDraws,
    excludeByeFromPlayed: true,
    statLabels: { ...preset.statLabels },
    fixtureFormat: 'single_round_robin',
    matchFormat: preset.defaultMatchFormat,
    matchDuration: preset.defaultMatchDuration,
    defaultVenue: 'Ghopkhali Sports Arena',
    startDate: today,
    startTime: '15:00',
    intervalMinutes: 60,
    groupCount: 2,
    teamsPerGroup: 4,
    qualifyPerGroup: 2,
    groupDistribution: 'balanced',
    reverseSecondLeg: true,
    includeThirdPlace: true,
    pointRules: { ...preset.defaultPointRules },
    tieBreakRule: preset.recommendedTieBreakRule,
    defaultTieResolution: preset.defaultTieResolution,
  };
}

export function createDefaultWorkspace(
  tournamentName = 'ECC Championship Cup',
  sportName = 'Football'
): TournamentWorkspace {
  return {
    config: createDefaultFixtureConfig(tournamentName, sportName),
    teams: [],
    groups: [],
    leagueMatches: [],
    tieBreakMatches: [],
    tieBreakFormat: 'single',
    countTieBreakInLeague: false,
    top4Finalized: false,
    leagueCompletedConfirmed: false,
    knockoutMatches: [],
    knockoutFormat: 'top4_playoff',
    knockoutSourceLabel: 'ECC Top 4 Playoff (Points Table Top 4)',
    updatedAt: new Date().toISOString(),
  };
}

export function loadTournamentWorkspace(): TournamentWorkspace {
  if (typeof window === 'undefined') return createDefaultWorkspace();
  try {
    const raw = localStorage.getItem(KEYS.WORKSPACE);
    if (!raw) return createDefaultWorkspace();
    const parsed = JSON.parse(raw) as Partial<TournamentWorkspace>;
    const defaults = createDefaultWorkspace();
    return {
      ...defaults,
      ...parsed,
      config: { ...defaults.config, ...(parsed.config || {}) },
      teams: Array.isArray(parsed.teams) ? parsed.teams : [],
      groups: Array.isArray(parsed.groups) ? parsed.groups : [],
      leagueMatches: Array.isArray(parsed.leagueMatches) ? parsed.leagueMatches : [],
      tieBreakMatches: Array.isArray(parsed.tieBreakMatches) ? parsed.tieBreakMatches : [],
      tieBreakFormat: parsed.tieBreakFormat === 'two_match' ? 'two_match' : 'single',
      countTieBreakInLeague: Boolean(parsed.countTieBreakInLeague),
      top4Finalized: Boolean(parsed.top4Finalized),
      leagueCompletedConfirmed: Boolean(parsed.leagueCompletedConfirmed),
      knockoutMatches: Array.isArray(parsed.knockoutMatches) ? parsed.knockoutMatches : [],
    };
  } catch {
    return createDefaultWorkspace();
  }
}

export function saveTournamentWorkspace(workspace: TournamentWorkspace): void {
  localStorage.setItem(KEYS.WORKSPACE, JSON.stringify(workspace));
}

export function loadTournamentArchive(): TournamentArchiveEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KEYS.ARCHIVE);
    return raw ? (JSON.parse(raw) as TournamentArchiveEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveTournamentArchive(entries: TournamentArchiveEntry[]): void {
  localStorage.setItem(KEYS.ARCHIVE, JSON.stringify(entries));
}
