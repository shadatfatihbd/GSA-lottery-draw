import { SportCategory, TeamSize, TournamentConfig } from '../types/tournament';

export const SPORT_CATEGORIES: SportCategory[] = [
  'Football',
  'Cricket',
  'Badminton',
  'eSports Ludo',
  'Carrom',
  'Chess',
  'Esports',
  'Other',
];

export const TEAM_SIZE_OPTIONS: TeamSize[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export const DEFAULT_TOURNAMENT_CONFIG: TournamentConfig = {
  tournamentName: 'GSA Football Challenge',
  sportCategory: 'Football',
  customSportName: '',
  lotteryTitle: 'Official Team Allocation Draw',
  playersPerTeam: 2,
  remainderStrategy: 'reserve',
};

export const SAMPLE_PLAYER_NAMES: string[] = [
  'Shadat Fatih',
  'Sohag Khan',
  'Musa Jomaddar',
  'Al Amin',
  'Imran Raj',
  'Sabbir Rahman',
  'Mizan Gazi',
  'Afan',
  'Bony Amin',
  'Hasan Ali',
  'Rifat',
  'Rakib',
];

export function getDisplaySportName(
  config: Pick<TournamentConfig, 'sportCategory' | 'customSportName'>
): string {
  if (config.sportCategory === 'Other') {
    return config.customSportName.trim() || 'Other Sport';
  }
  return config.sportCategory;
}
