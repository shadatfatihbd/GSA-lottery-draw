export type SportCategory =
  | 'Football'
  | 'Cricket'
  | 'Badminton'
  | 'Tennis'
  | 'Basketball'
  | 'Volleyball'
  | 'Esports'
  | 'Other Sports';

export type TeamSize = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type ExtraPlayersStrategy =
  | 'reserve'
  | 'exclude'
  | 'extra_team'
  | 'adjust_size';

export type TeamLogoId =
  | 'shield'
  | 'crown'
  | 'flame'
  | 'bolt'
  | 'star'
  | 'swords'
  | 'compass'
  | 'diamond'
  | 'trophy'
  | 'target'
  | 'anchor'
  | 'hexagon';

export interface TeamColor {
  id: string;
  name: string;
  hex: string;
  textOnColor: string;
}

export interface Player {
  id: string;
  playerCode: string;
  name: string;
  jerseyNumber: string;
  excluded: boolean;
  createdAt: string;
}

export interface Team {
  id: string;
  teamNumber: number;
  name: string;
  color: TeamColor;
  logo: TeamLogoId;
  players: Player[];
  captainId: string | null;
  tournamentName: string;
  revealed: boolean;
}

export interface TournamentConfig {
  id: string;
  name: string;
  sportCategory: SportCategory;
  customSportName: string;
  season: string;
  date: string;
  organizer: string;
  lotteryTitle: string;
  totalTeams: number;
  playersPerTeam: TeamSize;
  teamNames: string[];
  description: string;
  extraStrategy: ExtraPlayersStrategy;
  createdAt: string;
  updatedAt: string;
}

export interface LotteryDraw {
  id: string;
  drawCode: string;
  tournamentId: string;
  tournamentSnapshot: TournamentConfig;
  teams: Team[];
  reservePlayers: Player[];
  excludedPlayers: Player[];
  unassignedPlayers: Player[];
  locked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CapacityReport {
  totalRegistered: number;
  eligibleCount: number;
  excludedCount: number;
  configuredTeams: number;
  configuredTeamSize: TeamSize;
  requiredPlayers: number;
  shortfall: number;
  surplus: number;
  effectiveTeams: number;
  effectiveTeamSize: number;
  canGenerate: boolean;
  warnings: string[];
}

export interface AppSettings {
  defaultOrganizer: string;
  confirmBeforeRedraw: boolean;
  animationSpeed: 'normal' | 'fast' | 'instant';
  defaultTeamNamingMode: 'numeric' | 'arena';
  autoSaveHistory: boolean;
}

export type NavSection =
  | 'dashboard'
  | 'setup'
  | 'players'
  | 'lottery'
  | 'results'
  | 'history'
  | 'export'
  | 'settings';
