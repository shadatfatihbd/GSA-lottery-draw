export type AppSection =
  | 'home'
  | 'lottery'
  | 'fixture_generator'
  | 'match_schedule'
  | 'points_table'
  | 'knockout_stage'
  | 'tournament_results'
  | 'announcements';

export type FixtureFormat =
  | 'round_robin'
  | 'single_round_robin'
  | 'double_round_robin'
  | 'group_stage'
  | 'league'
  | 'single_elimination'
  | 'double_elimination'
  | 'custom';

export type GroupDistributionMethod = 'random' | 'manual' | 'balanced';

export type MatchStatus =
  | 'Scheduled'
  | 'Live'
  | 'Completed'
  | 'Postponed'
  | 'Cancelled';

export type TieBreakRule =
  | 'points_gd_gf_wins'
  | 'points_wins_gd_gf'
  | 'points_gf_gd_wins';

export type TieResolutionMethod =
  | 'Extra Time'
  | 'Penalty Shootout'
  | 'Super Over'
  | 'Tiebreaker'
  | 'Manual Winner Confirmation';

export interface TournamentTeam {
  id: string;
  name: string;
  seed: number;
  groupId?: string;
  logoUrl?: string;
}

export interface TournamentGroup {
  id: string;
  name: string;
  teamIds: string[];
}

export interface PointRules {
  win: number;
  draw: number;
  loss: number;
}

export interface FixtureConfig {
  tournamentName: string;
  sportName: string;
  fixtureFormat: FixtureFormat;
  matchFormat: string;
  matchDuration: string;
  defaultVenue: string;
  startDate: string;
  startTime: string;
  intervalMinutes: number;
  groupCount: number;
  teamsPerGroup: number;
  qualifyPerGroup: number;
  groupDistribution: GroupDistributionMethod;
  reverseSecondLeg: boolean;
  includeThirdPlace: boolean;
  pointRules: PointRules;
  tieBreakRule: TieBreakRule;
  defaultTieResolution: TieResolutionMethod;
}

export type MatchStage =
  | 'league'
  | 'group'
  | 'knockout'
  | 'top4_playoff'
  | 'winners_bracket'
  | 'losers_bracket'
  | 'grand_final'
  | 'third_place';

export interface FixtureMatch {
  id: string;
  matchNumber: number;
  roundNumber: number;
  roundLabel: string;
  matchCode: string;
  stage: MatchStage;
  groupId?: string;
  groupName?: string;
  homeTeamId: string | null;
  homeTeamName: string;
  homeLogoUrl?: string;
  awayTeamId: string | null;
  awayTeamName: string;
  awayLogoUrl?: string;
  homeSourceLabel?: string;
  awaySourceLabel?: string;
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: string | null;
  tieResolutionMethod?: TieResolutionMethod;
  tieResolutionNote?: string;
  winnerPathLabel?: string;
  loserPathLabel?: string;
  isWalkover?: boolean;
  isBye?: boolean;
  date: string;
  time: string;
  venue: string;
  status: MatchStatus;
  nextWinnerMatchId?: string;
  nextWinnerSlot?: 'home' | 'away';
  nextLoserMatchId?: string;
  nextLoserSlot?: 'home' | 'away';
}

export interface PointsRow {
  position: number;
  teamId: string;
  teamName: string;
  logoUrl?: string;
  groupId?: string;
  groupName?: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  qualified?: boolean;
  qualificationLabel?: string;
}

export type KnockoutBracketFormat =
  | 'top4_playoff'
  | 'single_elimination'
  | 'double_elimination';

export interface TournamentWorkspace {
  config: FixtureConfig;
  teams: TournamentTeam[];
  groups: TournamentGroup[];
  leagueMatches: FixtureMatch[];
  leagueCompletedConfirmed: boolean;
  knockoutMatches: FixtureMatch[];
  knockoutFormat: KnockoutBracketFormat;
  knockoutSourceLabel: string;
  updatedAt: string;
}

export interface TournamentArchiveEntry {
  id: string;
  savedAt: string;
  workspace: TournamentWorkspace;
}

export interface TournamentStageStep {
  id:
    | 'league_stage'
    | 'top4_qualified'
    | 'qualifier_1'
    | 'eliminator'
    | 'qualifier_2'
    | 'grand_final'
    | 'champion';
  label: string;
  state: 'completed' | 'active' | 'pending';
  detail: string;
}

export type AnnouncementPriority = 'normal' | 'important' | 'urgent';

export interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: AnnouncementPriority;
  pinned?: boolean;
  createdAt: string;
  updatedAt?: string;
  author?: string;
}

export interface BoardMember {
  slot: number;
  id: string;
  name: string;
  designation: string;
  photoUrl: string;
  isReserved?: boolean;
}
