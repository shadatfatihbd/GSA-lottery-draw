export type AppSection =
  | 'home'
  | 'lottery'
  | 'fixture_generator'
  | 'match_schedule'
  | 'points_table'
  | 'knockout_stage'
  | 'tournament_results'
  | 'announcements';

export type GamePresetId =
  | 'esports_ludo'
  | 'carrom'
  | 'chess'
  | 'football'
  | 'badminton'
  | 'cricket'
  | 'other';

export type ParticipantMode = 'teams' | 'players';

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
  | 'Pending'
  | 'Scheduled'
  | 'Live'
  | 'Completed'
  | 'Postponed'
  | 'Cancelled';

export type MatchResultType = 'home_win' | 'away_win' | 'draw';

export type TieBreakRule =
  | 'points_gd_gf_wins'
  | 'points_wins_gd_gf'
  | 'points_gf_gd_wins'
  | 'points_h2h_gd_wins'
  | 'points_h2h_wins_gd';

export type TieResolutionMethod =
  | 'Extra Time'
  | 'Penalty Shootout'
  | 'Super Over'
  | 'Tiebreaker'
  | 'Manual Winner Confirmation';

export type TieBreakPlayoffFormat = 'single' | 'two_match';

export type ByeResult = 'win' | 'loss';

export interface SportStatLabels {
  forShort: string;
  forFull: string;
  againstShort: string;
  againstFull: string;
  diffShort: string;
  diffFull: string;
  scoreLabel: string;
}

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
  gamePresetId?: GamePresetId;
  participantMode?: ParticipantMode;
  allowDraws?: boolean;
  excludeByeFromPlayed?: boolean;
  statLabels?: Partial<SportStatLabels>;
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
  matchFrequency?: 1 | 2;
  includeThirdPlace: boolean;
  pointRules: PointRules;
  tieBreakRule: TieBreakRule;
  defaultTieResolution: TieResolutionMethod;
}

export type MatchStage =
  | 'league'
  | 'group'
  | 'tiebreak'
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
  tieBreakGroupId?: string;
  tieBreakRound?: number;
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
  resultType?: MatchResultType | null;
  tieResolutionMethod?: TieResolutionMethod;
  tieResolutionNote?: string;
  winnerPathLabel?: string;
  loserPathLabel?: string;
  isWalkover?: boolean;
  isBye?: boolean;
  byeResult?: ByeResult | null;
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
  byeWins?: number;
  byeLosses?: number;
  byePoints?: number;
  h2hPoints?: number;
  tieBreakPlayed?: number;
  tieBreakPoints?: number;
  tieBreakDiff?: number;
  remainingMatches?: number;
  maxPossiblePoints?: number;
  minGuaranteedPoints?: number;
  canMathematicallyReachTop4?: boolean;
  qualified?: boolean;
  qualificationLabel?: string;
  qualificationStatus?:
    | 'qualified_q1'
    | 'qualified_elim'
    | 'tiebreak_required'
    | 'eliminated'
    | 'pending';
}

export type TieBreakGroupStatus =
  | 'needs_matches'
  | 'in_progress'
  | 'still_tied'
  | 'resolved';

export interface QualificationTieGroup {
  id: string;
  points: number;
  rankStart: number;
  rankEnd: number;
  affectsCutline: boolean;
  affectsSeedingBoundary: boolean;
  reason: string;
  teams: PointsRow[];
  matches: FixtureMatch[];
  miniStandings: PointsRow[];
  status: TieBreakGroupStatus;
  latestRound: number;
}

export interface Top4QualificationAnalysis {
  allLeagueCompleted: boolean;
  playableLeagueCount: number;
  completedLeagueCount: number;
  byeTotalCount: number;
  byeCompletedCount: number;
  standings: PointsRow[];
  tieGroups: QualificationTieGroup[];
  blockingTieGroups: QualificationTieGroup[];
  hasBlockingTie: boolean;
  canFinalizeTop4: boolean;
  top4Finalized: boolean;
  orderedTop4: PointsRow[];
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
  tieBreakMatches: FixtureMatch[];
  tieBreakFormat: TieBreakPlayoffFormat;
  countTieBreakInLeague: boolean;
  top4Finalized: boolean;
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
