import {
  GamePresetId,
  SportStatLabels,
  TieBreakRule,
  TieResolutionMethod,
} from '../types/tournamentSystem';

export interface GamePresetDefinition {
  id: GamePresetId;
  sportName: string;
  shortLabel: string;
  description: string;
  allowDraws: boolean;
  allowDecimalScores: boolean;
  defaultPointRules: {
    win: number;
    draw: number;
    loss: number;
  };
  defaultMatchFormat: string;
  defaultMatchDuration: string;
  defaultTieResolution: TieResolutionMethod;
  recommendedTieBreakRule: TieBreakRule;
  statLabels: SportStatLabels;
}

export const GAME_PRESETS: GamePresetDefinition[] = [
  {
    id: 'esports_ludo',
    sportName: 'eSports Ludo',
    shortLabel: 'eSports Ludo',
    description: 'Head-to-head digital board match without draws; tracks board/capture points.',
    allowDraws: false,
    allowDecimalScores: false,
    defaultPointRules: { win: 3, draw: 0, loss: 0 },
    defaultMatchFormat: '1v1 / 4-Board Match',
    defaultMatchDuration: '20 min',
    defaultTieResolution: 'Tiebreaker',
    recommendedTieBreakRule: 'points_wins_gd_gf',
    statLabels: {
      forShort: 'PF',
      forFull: 'Board Pts For',
      againstShort: 'PA',
      againstFull: 'Board Pts Against',
      diffShort: 'PD',
      diffFull: 'Net Point Diff',
      scoreLabel: 'Board Score',
    },
  },
  {
    id: 'carrom',
    sportName: 'Carrom',
    shortLabel: 'Carrom',
    description: 'Drawless board game; awards match points for wins and tracks board points.',
    allowDraws: false,
    allowDecimalScores: false,
    defaultPointRules: { win: 3, draw: 0, loss: 0 },
    defaultMatchFormat: 'Best of 3 Boards',
    defaultMatchDuration: '25 min',
    defaultTieResolution: 'Tiebreaker',
    recommendedTieBreakRule: 'points_wins_gd_gf',
    statLabels: {
      forShort: 'BF',
      forFull: 'Boards / Pts For',
      againstShort: 'BA',
      againstFull: 'Boards / Pts Against',
      diffShort: 'BD',
      diffFull: 'Board Diff',
      scoreLabel: 'Board Pts',
    },
  },
  {
    id: 'chess',
    sportName: 'Chess',
    shortLabel: 'Chess',
    description: 'Supports draws and decimal/integer match scores with Head-to-Head tie-break.',
    allowDraws: true,
    allowDecimalScores: true,
    defaultPointRules: { win: 3, draw: 1, loss: 0 },
    defaultMatchFormat: 'Rapid 15+10',
    defaultMatchDuration: '30 min',
    defaultTieResolution: 'Tiebreaker',
    recommendedTieBreakRule: 'points_h2h_wins_gd',
    statLabels: {
      forShort: 'PF',
      forFull: 'Game Pts For',
      againstShort: 'PA',
      againstFull: 'Game Pts Against',
      diffShort: 'PD',
      diffFull: 'Point Diff',
      scoreLabel: 'Game Score',
    },
  },
  {
    id: 'football',
    sportName: 'Football',
    shortLabel: 'Football',
    description: 'Classic 3/1/0 league scoring with Goals For, Goals Against, and Goal Difference.',
    allowDraws: true,
    allowDecimalScores: false,
    defaultPointRules: { win: 3, draw: 1, loss: 0 },
    defaultMatchFormat: 'Standard Match',
    defaultMatchDuration: '90 min',
    defaultTieResolution: 'Penalty Shootout',
    recommendedTieBreakRule: 'points_gd_gf_wins',
    statLabels: {
      forShort: 'GF',
      forFull: 'Goals For',
      againstShort: 'GA',
      againstFull: 'Goals Against',
      diffShort: 'GD',
      diffFull: 'Goal Difference',
      scoreLabel: 'Goals',
    },
  },
  {
    id: 'badminton',
    sportName: 'Badminton',
    shortLabel: 'Badminton',
    description: 'Drawless racket match scoring; tracks Sets/Points won and net differential.',
    allowDraws: false,
    allowDecimalScores: false,
    defaultPointRules: { win: 3, draw: 0, loss: 0 },
    defaultMatchFormat: 'Best of 3 Sets',
    defaultMatchDuration: '30 min',
    defaultTieResolution: 'Tiebreaker',
    recommendedTieBreakRule: 'points_gd_gf_wins',
    statLabels: {
      forShort: 'SF',
      forFull: 'Sets / Pts For',
      againstShort: 'SA',
      againstFull: 'Sets / Pts Against',
      diffShort: 'SD',
      diffFull: 'Net Set Diff',
      scoreLabel: 'Sets / Pts',
    },
  },
  {
    id: 'cricket',
    sportName: 'Cricket',
    shortLabel: 'Cricket',
    description: 'Supports runs scoring, ties/no-result draws, and Super Over playoff resolution.',
    allowDraws: true,
    allowDecimalScores: false,
    defaultPointRules: { win: 3, draw: 1, loss: 0 },
    defaultMatchFormat: 'Limited Overs',
    defaultMatchDuration: '60 min',
    defaultTieResolution: 'Super Over',
    recommendedTieBreakRule: 'points_gd_gf_wins',
    statLabels: {
      forShort: 'RF',
      forFull: 'Runs For',
      againstShort: 'RA',
      againstFull: 'Runs Against',
      diffShort: 'NRD',
      diffFull: 'Net Run Diff',
      scoreLabel: 'Runs',
    },
  },
  {
    id: 'other',
    sportName: 'Other',
    shortLabel: 'Custom Game',
    description: 'Customize game name, scoring rules, draws toggle, and standings columns.',
    allowDraws: true,
    allowDecimalScores: true,
    defaultPointRules: { win: 3, draw: 1, loss: 0 },
    defaultMatchFormat: 'Standard Match',
    defaultMatchDuration: '30 min',
    defaultTieResolution: 'Tiebreaker',
    recommendedTieBreakRule: 'points_gd_gf_wins',
    statLabels: {
      forShort: 'SF',
      forFull: 'Score For',
      againstShort: 'SA',
      againstFull: 'Score Against',
      diffShort: 'SD',
      diffFull: 'Net Diff',
      scoreLabel: 'Score',
    },
  },
];

export function getGamePresetById(id?: GamePresetId): GamePresetDefinition {
  return GAME_PRESETS.find((p) => p.id === id) || GAME_PRESETS[3]; // Football default
}

export function inferGamePresetFromSportName(sportName: string): GamePresetDefinition {
  const lower = (sportName || '').trim().toLowerCase();
  if (lower.includes('ludo')) return getGamePresetById('esports_ludo');
  if (lower.includes('carrom')) return getGamePresetById('carrom');
  if (lower.includes('chess')) return getGamePresetById('chess');
  if (lower.includes('football') || lower.includes('soccer') || lower.includes('futsal')) {
    return getGamePresetById('football');
  }
  if (lower.includes('badminton')) return getGamePresetById('badminton');
  if (lower.includes('cricket')) return getGamePresetById('cricket');
  return getGamePresetById('other');
}

export function getEffectiveStatLabels(
  sportName: string,
  gamePresetId?: GamePresetId,
  customLabels?: Partial<SportStatLabels>
): SportStatLabels {
  const base = gamePresetId
    ? getGamePresetById(gamePresetId).statLabels
    : inferGamePresetFromSportName(sportName).statLabels;
  return {
    forShort: customLabels?.forShort?.trim() || base.forShort,
    forFull: customLabels?.forFull?.trim() || base.forFull,
    againstShort: customLabels?.againstShort?.trim() || base.againstShort,
    againstFull: customLabels?.againstFull?.trim() || base.againstFull,
    diffShort: customLabels?.diffShort?.trim() || base.diffShort,
    diffFull: customLabels?.diffFull?.trim() || base.diffFull,
    scoreLabel: customLabels?.scoreLabel?.trim() || base.scoreLabel,
  };
}

export function getTieBreakRuleLabel(
  rule: TieBreakRule,
  statLabels: SportStatLabels
): string {
  switch (rule) {
    case 'points_wins_gd_gf':
      return `PTS → W → ${statLabels.diffShort} → ${statLabels.forShort}`;
    case 'points_gf_gd_wins':
      return `PTS → ${statLabels.forShort} → ${statLabels.diffShort} → W`;
    case 'points_h2h_gd_wins':
      return `PTS → H2H → ${statLabels.diffShort} → W`;
    case 'points_h2h_wins_gd':
      return `PTS → H2H → W → ${statLabels.diffShort}`;
    case 'points_gd_gf_wins':
    default:
      return `PTS → ${statLabels.diffShort} → ${statLabels.forShort} → W`;
  }
}
