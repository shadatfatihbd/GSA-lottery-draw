import { getDisplaySportName } from '../constants/sports';
import {
  LotteryDraw,
  Player,
  RemainderStrategy,
  SeniorJuniorDraw,
  SeniorJuniorPair,
  SeniorJuniorParticipant,
  Team,
  TeamCalculation,
  TeamSize,
  TournamentConfig,
} from '../types/tournament';

/**
 * Cryptographically uniform Fisher-Yates shuffle.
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

export function parsePlayerLines(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function parsePlayersFromFileText(content: string, fileName: string): string[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const isCsv = fileName.toLowerCase().endsWith('.csv') || lines[0].includes(',');
  const names: string[] = [];

  lines.forEach((line, index) => {
    if (isCsv) {
      const cols = line.split(',').map((c) => c.replace(/^["']|["']$/g, '').trim());
      if (index === 0 && /^(name|player|player\s*name|full\s*name)$/i.test(cols[0])) {
        return;
      }
      if (cols[0]) names.push(cols[0]);
    } else {
      if (index === 0 && /^(players|player\s*list|name)$/i.test(line)) {
        return;
      }
      names.push(line);
    }
  });

  return names;
}

export function calculateTeams(
  totalPlayers: number,
  playersPerTeam: TeamSize,
  remainderStrategy: RemainderStrategy
): TeamCalculation {
  if (totalPlayers === 0) {
    return {
      totalPlayers: 0,
      playersPerTeam,
      fullTeams: 0,
      remainder: 0,
      resultingTeamsCount: 0,
      isDivisible: true,
      canRun: false,
      summaryText: `Enter at least ${playersPerTeam} players to generate teams of ${playersPerTeam}.`,
      warningText: null,
    };
  }

  if (totalPlayers < playersPerTeam) {
    return {
      totalPlayers,
      playersPerTeam,
      fullTeams: 0,
      remainder: totalPlayers,
      resultingTeamsCount: 0,
      isDivisible: false,
      canRun: false,
      summaryText: `${totalPlayers} player${totalPlayers === 1 ? '' : 's'} entered — need at least ${playersPerTeam} players for 1 team.`,
      warningText: `Add ${playersPerTeam - totalPlayers} more player${playersPerTeam - totalPlayers === 1 ? '' : 's'} or reduce Players Per Team.`,
    };
  }

  const fullTeams = Math.floor(totalPlayers / playersPerTeam);
  const remainder = totalPlayers % playersPerTeam;
  const isDivisible = remainder === 0;

  let resultingTeamsCount = fullTeams;
  if (!isDivisible && remainderStrategy === 'extra_team') {
    resultingTeamsCount = fullTeams + 1;
  }

  let summaryText = `${totalPlayers} Players · ${playersPerTeam} Players Per Team → Automatically Generate ${fullTeams} Team${fullTeams === 1 ? '' : 's'}`;
  let warningText: string | null = null;

  if (!isDivisible) {
    if (remainderStrategy === 'reserve') {
      summaryText = `${totalPlayers} Players · ${playersPerTeam} Per Team → ${fullTeams} Team${fullTeams === 1 ? '' : 's'} + ${remainder} Reserve`;
      warningText = `${totalPlayers} is not evenly divisible by ${playersPerTeam}. ${remainder} remaining player${remainder === 1 ? '' : 's'} will be listed in the Reserve Pool (none removed).`;
    } else if (remainderStrategy === 'extra_team') {
      summaryText = `${totalPlayers} Players · ${playersPerTeam} Per Team → ${fullTeams + 1} Teams (${fullTeams} full + 1 partial)`;
      warningText = `${totalPlayers} is not evenly divisible by ${playersPerTeam}. Team ${String(fullTeams + 1).padStart(2, '0')} will receive the remaining ${remainder} player${remainder === 1 ? '' : 's'}.`;
    } else if (remainderStrategy === 'balance') {
      if (playersPerTeam >= 11) {
        summaryText = `${totalPlayers} Players · ${playersPerTeam} Per Team → ${fullTeams} Teams + ${remainder} Reserve`;
        warningText = `Maximum team size is strictly 11 players per team, so ${remainder} remaining player${remainder === 1 ? '' : 's'} will be placed in Reserve.`;
      } else {
        summaryText = `${totalPlayers} Players · Balanced across ${fullTeams} Teams (${playersPerTeam}–${playersPerTeam + 1} each)`;
        warningText = `${remainder} remaining player${remainder === 1 ? '' : 's'} will be evenly distributed (+1 player to ${remainder} team${remainder === 1 ? '' : 's'}) so everyone plays.`;
      }
    }
  }

  return {
    totalPlayers,
    playersPerTeam,
    fullTeams,
    remainder,
    resultingTeamsCount,
    isDivisible,
    canRun: fullTeams >= 1,
    summaryText,
    warningText,
  };
}

export function runAutomaticLottery(
  config: TournamentConfig,
  playerNames: string[]
): { draw: LotteryDraw | null; error: string | null } {
  const cleanNames = playerNames.map((n) => n.trim()).filter((n) => n.length > 0);
  const calc = calculateTeams(cleanNames.length, config.playersPerTeam, config.remainderStrategy);

  if (!calc.canRun) {
    return {
      draw: null,
      error: calc.warningText || `Please enter at least ${config.playersPerTeam} players.`,
    };
  }

  const players: Player[] = cleanNames.map((name, idx) => ({
    id: `p_${Date.now().toString(36)}_${idx + 1}`,
    name,
  }));

  const shuffled = shuffleArray(players);
  const teams: Team[] = [];
  let reservePlayers: Player[] = [];
  let cursor = 0;

  if (calc.isDivisible) {
    for (let t = 0; t < calc.fullTeams; t++) {
      const squad = shuffled.slice(cursor, cursor + config.playersPerTeam);
      cursor += config.playersPerTeam;
      const num = t + 1;
      teams.push({
        id: `team_${num}`,
        teamNumber: num,
        name: `TEAM ${String(num).padStart(2, '0')}`,
        players: squad,
      });
    }
  } else if (config.remainderStrategy === 'extra_team') {
    for (let t = 0; t < calc.fullTeams; t++) {
      const squad = shuffled.slice(cursor, cursor + config.playersPerTeam);
      cursor += config.playersPerTeam;
      const num = t + 1;
      teams.push({
        id: `team_${num}`,
        teamNumber: num,
        name: `TEAM ${String(num).padStart(2, '0')}`,
        players: squad,
      });
    }
    const remSquad = shuffled.slice(cursor);
    if (remSquad.length > 0) {
      const num = calc.fullTeams + 1;
      teams.push({
        id: `team_${num}`,
        teamNumber: num,
        name: `TEAM ${String(num).padStart(2, '0')}`,
        players: remSquad,
        isRemainderTeam: true,
      });
    }
  } else if (config.remainderStrategy === 'balance' && config.playersPerTeam < 11) {
    // Distribute remainder across the first `remainder` teams (each gets +1)
    //Wait: what if remainder > fullTeams (unlikely since remainder < playersPerTeam, unless playersPerTeam > fullTeams)?
    // Use floor/modulo distribution so teams stay strictly <= 11
    const total = shuffled.length;
    const base = Math.floor(total / calc.fullTeams);
    const extra = total % calc.fullTeams;

    for (let t = 0; t < calc.fullTeams; t++) {
      const sizeForTeam = Math.min(11, base + (t < extra ? 1 : 0));
      const squad = shuffled.slice(cursor, cursor + sizeForTeam);
      cursor += sizeForTeam;
      const num = t + 1;
      teams.push({
        id: `team_${num}`,
        teamNumber: num,
        name: `TEAM ${String(num).padStart(2, '0')}`,
        players: squad,
      });
    }
    if (cursor < shuffled.length) {
      reservePlayers = shuffled.slice(cursor);
    }
  } else {
    // 'reserve' (or balance when already at max 11)
    for (let t = 0; t < calc.fullTeams; t++) {
      const squad = shuffled.slice(cursor, cursor + config.playersPerTeam);
      cursor += config.playersPerTeam;
      const num = t + 1;
      teams.push({
        id: `team_${num}`,
        teamNumber: num,
        name: `TEAM ${String(num).padStart(2, '0')}`,
        players: squad,
      });
    }
    reservePlayers = shuffled.slice(cursor);
  }

  const now = new Date();
  const drawCode = `GSA-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  const draw: LotteryDraw = {
    id: `draw_${now.getTime().toString(36)}`,
    drawCode,
    tournamentName: config.tournamentName.trim() || 'Ghopkhali Sports Tournament',
    sportName: getDisplaySportName(config),
    lotteryTitle: config.lotteryTitle.trim(),
    dateFormatted: now.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }),
    createdAt: now.toISOString(),
    totalPlayers: cleanNames.length,
    playersPerTeam: config.playersPerTeam,
    totalTeams: teams.length,
    teams,
    reservePlayers,
  };

  return { draw, error: null };
}

export function runSeniorJuniorLottery(
  config: TournamentConfig,
  seniorNames: string[],
  juniorNames: string[]
): { draw: SeniorJuniorDraw | null; error: string | null } {
  const cleanSeniors = seniorNames.map((n) => n.trim()).filter((n) => n.length > 0);
  const cleanJuniors = juniorNames.map((n) => n.trim()).filter((n) => n.length > 0);

  if (cleanSeniors.length === 0 && cleanJuniors.length === 0) {
    return {
      draw: null,
      error: 'Please add participants to both the Senior List and Junior List before starting the draw.',
    };
  }
  if (cleanSeniors.length === 0) {
    return {
      draw: null,
      error: 'Senior List is empty. Add at least 1 Senior participant to run the draw.',
    };
  }
  if (cleanJuniors.length === 0) {
    return {
      draw: null,
      error: 'Junior List is empty. Add at least 1 Junior participant to run the draw.',
    };
  }

  const stamp = Date.now().toString(36);
  const seniors: SeniorJuniorParticipant[] = cleanSeniors.map((name, idx) => ({
    id: `sj_s_${stamp}_${idx + 1}`,
    name,
  }));
  const juniors: SeniorJuniorParticipant[] = cleanJuniors.map((name, idx) => ({
    id: `sj_j_${stamp}_${idx + 1}`,
    name,
  }));

  // Independently shuffle both lists with cryptographic randomness so pairings never follow list or alphabetical order
  const shuffledSeniors = shuffleArray(seniors);
  const shuffledJuniors = shuffleArray(juniors);

  const pairCount = Math.min(shuffledSeniors.length, shuffledJuniors.length);
  const pairs: SeniorJuniorPair[] = [];

  for (let i = 0; i < pairCount; i++) {
    pairs.push({
      id: `pair_${stamp}_${i + 1}`,
      pairNumber: i + 1,
      senior: shuffledSeniors[i],
      junior: shuffledJuniors[i],
    });
  }

  const unpairedSeniors = shuffledSeniors.slice(pairCount);
  const unpairedJuniors = shuffledJuniors.slice(pairCount);

  const now = new Date();
  const drawCode = `ECC-SJ-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  const draw: SeniorJuniorDraw = {
    id: `sjdraw_${now.getTime().toString(36)}`,
    drawCode,
    tournamentName: config.tournamentName.trim() || 'ECC Championship Cup',
    sportName: getDisplaySportName(config),
    lotteryTitle: config.lotteryTitle.trim() || 'Senior–Junior Official Pairing Draw',
    dateFormatted: now.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }),
    createdAt: now.toISOString(),
    seniorsCount: cleanSeniors.length,
    juniorsCount: cleanJuniors.length,
    pairs,
    unpairedSeniors,
    unpairedJuniors,
  };

  return { draw, error: null };
}
