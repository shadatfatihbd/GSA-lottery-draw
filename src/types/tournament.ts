export type SportCategory =
  | 'eSports Ludo'
  | 'Carrom'
  | 'Chess'
  | 'Football'
  | 'Cricket'
  | 'Badminton'
  | 'Esports'
  | 'Other';

export type TeamSize = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type RemainderStrategy = 'reserve' | 'extra_team' | 'balance';

export interface Player {
  id: string;
  name: string;
}

export interface Team {
  id: string;
  teamNumber: number;
  name: string;
  players: Player[];
  isRemainderTeam?: boolean;
}

export interface TournamentConfig {
  tournamentName: string;
  sportCategory: SportCategory;
  customSportName: string;
  lotteryTitle: string;
  playersPerTeam: TeamSize;
  remainderStrategy: RemainderStrategy;
}

export interface TeamCalculation {
  totalPlayers: number;
  playersPerTeam: TeamSize;
  fullTeams: number;
  remainder: number;
  resultingTeamsCount: number;
  isDivisible: boolean;
  canRun: boolean;
  summaryText: string;
  warningText: string | null;
}

export interface LotteryDraw {
  id: string;
  drawCode: string;
  tournamentName: string;
  sportName: string;
  lotteryTitle: string;
  dateFormatted: string;
  createdAt: string;
  totalPlayers: number;
  playersPerTeam: TeamSize;
  totalTeams: number;
  teams: Team[];
  reservePlayers: Player[];
}
