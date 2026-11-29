import { SportCategory, TeamColor, TeamLogoId, TeamSize, TournamentConfig, AppSettings } from '../types/tournament';

export const SPORT_CATEGORIES: SportCategory[] = [
  'Football',
  'Cricket',
  'Badminton',
  'Tennis',
  'Basketball',
  'Volleyball',
  'Esports',
  'Other Sports',
];

export const TEAM_SIZE_OPTIONS: TeamSize[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export const TEAM_COUNT_PRESETS: number[] = [2, 3, 4, 5, 6, 7, 8, 10, 12, 16];

export const ARENA_TEAM_PRESETS: string[] = [
  'Arena Lions',
  'Arena Warriors',
  'Arena Titans',
  'Arena Falcons',
  'Arena Strikers',
  'Arena United',
  'Arena Dragons',
  'Arena Legends',
  'Arena Gladiators',
  'Arena Royals',
  'Arena Panthers',
  'Arena Phoenix',
  'Arena Spartans',
  'Arena Mavericks',
  'Arena Wolves',
  'Arena Eagles',
  'Arena Knights',
  'Arena Rangers',
  'Arena Conquerors',
  'Arena Blazers',
];

export const RANDOM_TEAM_ADJECTIVES: string[] = [
  'Imperial',
  'Sovereign',
  'Vanguard',
  'Apex',
  'Crescent',
  'Monarch',
  'Iron',
  'Crimson',
  'Golden',
  'Obsidian',
  'Valor',
  'Dominion',
  'Summit',
  'Premier',
  'Royal',
  'Thunder',
];

export const RANDOM_TEAM_NOUNS: string[] = [
  'Strikers',
  'Falcons',
  'Titans',
  'Warriors',
  'Lions',
  'Dragons',
  'Legends',
  'United',
  'Rovers',
  'Athletic',
  'Dynasty',
  'Kings',
  'Eagles',
  'Hawks',
  'Spartans',
  'Knights',
];

export const TEAM_COLORS: TeamColor[] = [
  { id: 'gold', name: 'Championship Gold', hex: '#D4AF37', textOnColor: '#060911' },
  { id: 'crimson', name: 'Crimson Red', hex: '#DC2626', textOnColor: '#FFFFFF' },
  { id: 'cobalt', name: 'Royal Cobalt', hex: '#2563EB', textOnColor: '#FFFFFF' },
  { id: 'emerald', name: 'Pitch Emerald', hex: '#059669', textOnColor: '#FFFFFF' },
  { id: 'amber', name: 'Amber Forge', hex: '#D97706', textOnColor: '#060911' },
  { id: 'silver', name: 'Platinum Silver', hex: '#94A3B8', textOnColor: '#060911' },
  { id: 'teal', name: 'Oceanic Teal', hex: '#0D9488', textOnColor: '#FFFFFF' },
  { id: 'orange', name: 'Blaze Orange', hex: '#EA580C', textOnColor: '#FFFFFF' },
  { id: 'indigo', name: 'Deep Indigo', hex: '#4F46E5', textOnColor: '#FFFFFF' },
  { id: 'rose', name: 'Imperial Rose', hex: '#E11D48', textOnColor: '#FFFFFF' },
  { id: 'sky', name: 'Sky Blue', hex: '#0284C7', textOnColor: '#FFFFFF' },
  { id: 'bronze', name: 'Arena Bronze', hex: '#B45309', textOnColor: '#FFFFFF' },
];

export const TEAM_LOGO_IDS: TeamLogoId[] = [
  'shield',
  'crown',
  'flame',
  'bolt',
  'star',
  'swords',
  'compass',
  'diamond',
  'trophy',
  'target',
  'anchor',
  'hexagon',
];

export function generateDefaultTeamNames(count: number, mode: 'numeric' | 'arena' = 'numeric'): string[] {
  return Array.from({ length: count }, (_, idx) => {
    if (mode === 'arena') {
      return ARENA_TEAM_PRESETS[idx] || `Arena Squad ${String(idx + 1).padStart(2, '0')}`;
    }
    return `Team ${String(idx + 1).padStart(2, '0')}`;
  });
}

export function getDisplaySportName(config: Pick<TournamentConfig, 'sportCategory' | 'customSportName'>): string {
  if (config.sportCategory === 'Other Sports') {
    return config.customSportName.trim() || 'Custom Sport';
  }
  return config.sportCategory;
}

export function createDefaultTournament(namingMode: 'numeric' | 'arena' = 'numeric'): TournamentConfig {
  const today = new Date().toISOString().split('T')[0];
  const year = new Date().getFullYear();
  return {
    id: `trn_${Date.now().toString(36)}`,
    name: 'Ghopkhali Champions Cup',
    sportCategory: 'Football',
    customSportName: '',
    season: `Season ${year}`,
    date: today,
    organizer: 'Ghopkhali Sports Arena',
    lotteryTitle: 'Official Team Allocation Draw',
    totalTeams: 4,
    playersPerTeam: 5,
    teamNames: generateDefaultTeamNames(4, namingMode),
    description: 'Official randomized squad selection and captaincy draw conducted at Ghopkhali Sports Arena.',
    extraStrategy: 'reserve',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultOrganizer: 'Ghopkhali Sports Arena',
  confirmBeforeRedraw: true,
  animationSpeed: 'normal',
  defaultTeamNamingMode: 'numeric',
  autoSaveHistory: true,
};

export const SAMPLE_PLAYER_NAMES: string[] = [
  'Shadat',
  'Sohag',
  'Musa',
  'Al Amin',
  'Imran',
  'Sabbir',
  'Rakibul',
  'Tanvir',
  'Mehedi',
  'Farhan',
  'Naimur',
  'Shakib',
  'Ariful',
  'Mahmud',
  'Hasan',
  'Tariq',
  'Riyad',
  'Jubayer',
  'Ashraful',
  'Kamrul',
];
