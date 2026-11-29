import {
  ARENA_TEAM_PRESETS,
  RANDOM_TEAM_ADJECTIVES,
  RANDOM_TEAM_NOUNS,
  TEAM_COLORS,
  TEAM_LOGO_IDS,
  generateDefaultTeamNames,
} from '../constants/sports';
import {
  CapacityReport,
  ExtraPlayersStrategy,
  LotteryDraw,
  Player,
  Team,
  TeamSize,
  TournamentConfig,
} from '../types/tournament';

/**
 * Cryptographically uniform Fisher-Yates shuffle when Web Crypto is available.
 */
export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    let j: number;
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const rand = new Uint32Array(1);
      crypto.getRandomValues(rand);
      j = rand[0] % (i + 1);
    } else {
      j = Math.floor(Math.random() * (i + 1));
    }
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
  }
  return arr;
}

export function generateRandomTeamNames(count: number, excludeExisting: string[] = []): string[] {
  const pool: string[] = [];
  const shuffledAdj = shuffleArray(RANDOM_TEAM_ADJECTIVES);
  const shuffledNouns = shuffleArray(RANDOM_TEAM_NOUNS);
  const shuffledArena = shuffleArray(ARENA_TEAM_PRESETS);

  for (const arenaName of shuffledArena) {
    if (!pool.includes(arenaName) && !excludeExisting.includes(arenaName)) {
      pool.push(arenaName);
    }
  }

  for (let i = 0; i < shuffledAdj.length; i++) {
    const combo = `${shuffledAdj[i]} ${shuffledNouns[i % shuffledNouns.length]}`;
    if (!pool.includes(combo) && !excludeExisting.includes(combo)) {
      pool.push(combo);
    }
  }

  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(pool[i] || `Arena Squad ${String(i + 1).padStart(2, '0')}`);
  }
  return result;
}

export function analyzeCapacity(
  tournament: TournamentConfig,
  players: Player[]
): CapacityReport {
  const totalRegistered = players.length;
  const excludedCount = players.filter((p) => p.excluded).length;
  const eligibleCount = totalRegistered - excludedCount;
  const configuredTeams = Math.max(2, tournament.totalTeams);
  const configuredTeamSize = tournament.playersPerTeam;
  const requiredPlayers = configuredTeams * configuredTeamSize;

  const shortfall = Math.max(0, requiredPlayers - eligibleCount);
  const surplus = Math.max(0, eligibleCount - requiredPlayers);

  let effectiveTeams = configuredTeams;
  let effectiveTeamSize: TeamSize = configuredTeamSize;

  if (surplus > 0) {
    if (tournament.extraStrategy === 'extra_team') {
      const additionalFullTeams = Math.floor(surplus / configuredTeamSize);
      const remainder = surplus % configuredTeamSize;
      effectiveTeams = configuredTeams + additionalFullTeams + (remainder >= 2 ? 1 : 0);
    } else if (tournament.extraStrategy === 'adjust_size') {
      const idealSize = Math.ceil(eligibleCount / configuredTeams);
      effectiveTeamSize = Math.min(11, Math.max(2, idealSize)) as TeamSize;
    }
  }

  const warnings: string[] = [];

  if (eligibleCount === 0) {
    warnings.push('No eligible players registered. Add at least 2 players per team to run the draw.');
  } else if (shortfall > 0) {
    warnings.push(
      `Insufficient players: ${eligibleCount} eligible registered vs ${requiredPlayers} required (${shortfall} player${shortfall === 1 ? '' : 's'} short).`
    );
  }

  if (surplus > 0) {
    if (tournament.extraStrategy === 'reserve') {
      warnings.push(
        `${surplus} extra player${surplus === 1 ? '' : 's'} will be placed in the official Reserve Pool.`
      );
    } else if (tournament.extraStrategy === 'exclude') {
      warnings.push(
        `${surplus} extra player${surplus === 1 ? '' : 's'} will be marked unassigned / excluded from this draw.`
      );
    } else if (tournament.extraStrategy === 'extra_team') {
      const leftover = eligibleCount - configuredTeams * configuredTeamSize;
      const canMakeTeams = Math.floor(leftover / configuredTeamSize);
      const rem = leftover % configuredTeamSize;
      if (canMakeTeams === 0 && rem < 2) {
        warnings.push(
          `Only ${leftover} extra player available; minimum 2 players required for an extra team, so ${leftover} will stay in Reserve.`
        );
      } else {
        warnings.push(
          `Extra team mode active: total teams will expand to ${effectiveTeams} to accommodate surplus players.`
        );
      }
    } else if (tournament.extraStrategy === 'adjust_size') {
      const expandedCapacity = configuredTeams * effectiveTeamSize;
      if (eligibleCount > configuredTeams * 11) {
        warnings.push(
          `Team size capped at strict maximum of 11 players per team. Remaining ${eligibleCount - configuredTeams * 11} players will move to Reserve.`
        );
      } else {
        warnings.push(
          `Team size will auto-adjust from ${configuredTeamSize} to ${effectiveTeamSize} players per team (capacity ${expandedCapacity}).`
        );
      }
    }
  }

  const canGenerate = eligibleCount >= requiredPlayers && configuredTeams >= 2;

  return {
    totalRegistered,
    eligibleCount,
    excludedCount,
    configuredTeams,
    configuredTeamSize,
    requiredPlayers,
    shortfall,
    surplus,
    effectiveTeams,
    effectiveTeamSize,
    canGenerate,
    warnings,
  };
}

export interface LotteryExecutionOptions {
  randomizeTeamNames: boolean;
  randomizeColors: boolean;
  randomizeLogos: boolean;
  randomizeCaptains: boolean;
  extraStrategy: ExtraPlayersStrategy;
  startRevealed: boolean;
}

export function executeLotteryDraw(
  tournament: TournamentConfig,
  players: Player[],
  options: LotteryExecutionOptions
): { draw: LotteryDraw | null; error: string | null } {
  const effectiveTournament: TournamentConfig = {
    ...tournament,
    extraStrategy: options.extraStrategy,
  };
  const report = analyzeCapacity(effectiveTournament, players);

  if (!report.canGenerate) {
    return {
      draw: null,
      error:
        report.warnings[0] ||
        `Need ${report.requiredPlayers} eligible players, but only ${report.eligibleCount} available.`,
    };
  }

  const manuallyExcluded = players.filter((p) => p.excluded);
  const eligiblePlayers = players.filter((p) => !p.excluded);
  const shuffledPlayers = shuffleArray(eligiblePlayers);

  // Determine final team count & team size based on extraStrategy
  let teamCount = effectiveTournament.totalTeams;
  let teamSize: number = effectiveTournament.playersPerTeam;

  if (report.surplus > 0) {
    if (options.extraStrategy === 'adjust_size') {
      teamSize = Math.min(11, Math.max(2, Math.ceil(eligiblePlayers.length / teamCount)));
    } else if (options.extraStrategy === 'extra_team') {
      const fullExtraTeams = Math.floor(report.surplus / teamSize);
      const remainder = report.surplus % teamSize;
      teamCount = teamCount + fullExtraTeams + (remainder >= 2 ? 1 : 0);
    }
  }

  // Ensure zero duplicates via sequential slicing from shuffledPlayers
  const assignedIds = new Set<string>();
  const colorsPool = options.randomizeColors ? shuffleArray(TEAM_COLORS) : [...TEAM_COLORS];
  const logosPool = options.randomizeLogos ? shuffleArray(TEAM_LOGO_IDS) : [...TEAM_LOGO_IDS];

  const baseNames = [...effectiveTournament.teamNames];
  while (baseNames.length < teamCount) {
    baseNames.push(`Team ${String(baseNames.length + 1).padStart(2, '0')}`);
  }
  const finalTeamNames = options.randomizeTeamNames
    ? shuffleArray(baseNames.slice(0, teamCount))
    : baseNames.slice(0, teamCount);

  let cursor = 0;
  const teams: Team[] = [];

  for (let t = 0; t < teamCount; t++) {
    const squad: Player[] = [];
    // If adjust_size, distribute evenly so teams differ by at most 1 when not divisible
    let targetForThisTeam = teamSize;
    if (options.extraStrategy === 'adjust_size' && eligiblePlayers.length <= teamCount * 11) {
      const base = Math.floor(eligiblePlayers.length / teamCount);
      const rem = eligiblePlayers.length % teamCount;
      targetForThisTeam = Math.min(11, base + (t < rem ? 1 : 0));
    } else if (options.extraStrategy === 'extra_team' && t >= effectiveTournament.totalTeams) {
      // Last extra team takes remaining eligible players (at least 2, at most teamSize)
      const remaining = shuffledPlayers.length - cursor;
      targetForThisTeam = Math.min(teamSize, remaining);
    }

    for (let s = 0; s < targetForThisTeam && cursor < shuffledPlayers.length; s++) {
      const player = shuffledPlayers[cursor++];
      if (!assignedIds.has(player.id)) {
        assignedIds.add(player.id);
        squad.push(player);
      }
    }

    let captainId: string | null = null;
    if (squad.length > 0) {
      if (options.randomizeCaptains) {
        const capPick = shuffleArray(squad)[0];
        captainId = capPick.id;
      } else {
        captainId = squad[0].id;
      }
    }

    teams.push({
      id: `team_${Date.now().toString(36)}_${t + 1}`,
      teamNumber: t + 1,
      name: finalTeamNames[t] || `Team ${String(t + 1).padStart(2, '0')}`,
      color: colorsPool[t % colorsPool.length],
      logo: logosPool[t % logosPool.length],
      players: squad,
      captainId,
      tournamentName: effectiveTournament.name,
      revealed: options.startRevealed,
    });
  }

  const remainingEligible = shuffledPlayers.slice(cursor);
  let reservePlayers: Player[] = [];
  let unassignedPlayers: Player[] = [];

  if (remainingEligible.length > 0) {
    if (options.extraStrategy === 'exclude') {
      unassignedPlayers = remainingEligible;
    } else {
      reservePlayers = remainingEligible;
    }
  }

  const now = new Date().toISOString();
  const drawCode = `GSA-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${String(
    new Date().getHours()
  ).padStart(2, '0')}${String(new Date().getMinutes()).padStart(2, '0')}`;

  const snapshot: TournamentConfig = {
    ...effectiveTournament,
    totalTeams: teams.length,
    playersPerTeam: (Math.min(11, Math.max(2, teamSize)) as TeamSize),
    teamNames: teams.map((t) => t.name),
    updatedAt: now,
  };

  const draw: LotteryDraw = {
    id: `draw_${Date.now().toString(36)}`,
    drawCode,
    tournamentId: effectiveTournament.id,
    tournamentSnapshot: snapshot,
    teams,
    reservePlayers,
    excludedPlayers: manuallyExcluded,
    unassignedPlayers,
    locked: false,
    createdAt: now,
    updatedAt: now,
  };

  return { draw, error: null };
}

export function createNextPlayerCode(existingPlayers: Player[]): string {
  const maxNum = existingPlayers.reduce((max, p) => {
    const match = p.playerCode.match(/(\d+)$/);
    const num = match ? parseInt(match[1], 10) : 0;
    return Math.max(max, num);
  }, 0);
  return `PLR-${String(maxNum + 1).padStart(3, '0')}`;
}

export function parseBulkPlayerNames(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function parsePlayersFromFileText(content: string, fileName: string): Array<{ name: string; jerseyNumber: string }> {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const isCsv = fileName.toLowerCase().endsWith('.csv') || lines[0].includes(',');
  const results: Array<{ name: string; jerseyNumber: string }> = [];

  lines.forEach((line, index) => {
    if (isCsv) {
      const cols = line.split(',').map((c) => c.replace(/^["']|["']$/g, '').trim());
      if (index === 0 && /^(name|player|player\s*name|full\s*name)$/i.test(cols[0])) {
        return; // skip CSV header row
      }
      if (cols[0]) {
        const jersey = cols[1] && /^\d{1,3}$/.test(cols[1]) ? cols[1] : '';
        results.push({ name: cols[0], jerseyNumber: jersey });
      }
    } else {
      if (index === 0 && /^(players|player\s*list|name)$/i.test(line)) {
        return;
      }
      results.push({ name: line, jerseyNumber: '' });
    }
  });

  return results;
}

export function syncTeamNamesArray(currentNames: string[], totalTeams: number, mode: 'numeric' | 'arena' = 'numeric'): string[] {
  const defaults = generateDefaultTeamNames(totalTeams, mode);
  return Array.from({ length: totalTeams }, (_, i) => {
    const existing = currentNames[i]?.trim();
    return existing || defaults[i];
  });
}
