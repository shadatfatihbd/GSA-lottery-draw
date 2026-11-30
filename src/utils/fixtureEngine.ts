import {
  ByeResult,
  FixtureConfig,
  FixtureMatch,
  GroupDistributionMethod,
  PointsRow,
  QualificationTieGroup,
  TieBreakGroupStatus,
  TieBreakPlayoffFormat,
  TieBreakRule,
  Top4QualificationAnalysis,
  TournamentGroup,
  TournamentStageStep,
  TournamentTeam,
  TournamentWorkspace,
} from '../types/tournamentSystem';
import { shuffleArray } from './lotteryEngine';

const BYE_ID = '__BYE__';

/**
 * Resolves the effective WIN/LOST outcome of a BYE fixture.
 */
export function resolveByeOutcome(match: FixtureMatch): ByeResult | null {
  if (!match.isBye) return null;
  if (match.byeResult === 'win' || match.byeResult === 'loss') {
    return match.byeResult;
  }
  if (match.status !== 'Completed') return null;
  const participantId = match.homeTeamId ?? match.awayTeamId;
  if (participantId && match.winnerTeamId === participantId) return 'win';
  return 'loss';
}

/**
 * Normalizes a BYE fixture so it always displays as "Participant Name vs BYE".
 */
export function getByeParticipantInfo(match: FixtureMatch): {
  participantId: string | null;
  participantName: string;
  participantLogoUrl?: string;
} {
  if (match.homeTeamId && match.homeTeamName.toUpperCase() !== 'BYE') {
    return {
      participantId: match.homeTeamId,
      participantName: match.homeTeamName,
      participantLogoUrl: match.homeLogoUrl,
    };
  }
  return {
    participantId: match.awayTeamId,
    participantName: match.awayTeamName.toUpperCase() === 'BYE' ? match.homeTeamName : match.awayTeamName,
    participantLogoUrl: match.awayLogoUrl ?? match.homeLogoUrl,
  };
}

/**
 * Removes blank names and deduplicates participant IDs/names before generating fixtures.
 */
export function sanitizeParticipants(teams: TournamentTeam[]): TournamentTeam[] {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const result: TournamentTeam[] = [];

  teams.forEach((team, idx) => {
    const cleanName = (team.name || '').trim();
    if (!cleanName) return;
    const nameKey = cleanName.toLowerCase();
    if (seenNames.has(nameKey)) return;
    seenNames.add(nameKey);

    let safeId = (team.id || `team_${idx + 1}`).trim();
    while (seenIds.has(safeId)) {
      safeId = `${safeId}_${idx + 1}`;
    }
    seenIds.add(safeId);

    result.push({
      ...team,
      id: safeId,
      name: cleanName,
      seed: team.seed || result.length + 1,
    });
  });

  return result;
}

export function addMinutesToDateTime(
  startDate: string,
  startTime: string,
  offsetMinutes: number
): { date: string; time: string } {
  const baseDate = startDate || new Date().toISOString().split('T')[0];
  const baseTime = startTime || '15:00';
  const [y, m, d] = baseDate.split('-').map((n) => parseInt(n, 10));
  const [hh, mm] = baseTime.split(':').map((n) => parseInt(n, 10));

  if ([y, m, d, hh, mm].some((n) => Number.isNaN(n))) {
    return { date: baseDate, time: baseTime };
  }

  const dt = new Date(y, m - 1, d, hh, mm, 0);
  dt.setMinutes(dt.getMinutes() + offsetMinutes);

  const outY = dt.getFullYear();
  const outM = String(dt.getMonth() + 1).padStart(2, '0');
  const outD = String(dt.getDate()).padStart(2, '0');
  const outH = String(dt.getHours()).padStart(2, '0');
  const outMin = String(dt.getMinutes()).padStart(2, '0');

  return {
    date: `${outY}-${outM}-${outD}`,
    time: `${outH}:${outMin}`,
  };
}

/**
 * Genuine Circle-Method Round Robin algorithm.
 * For 4 teams [T1, T2, T3, T4], Round 1 yields (T1 vs T4, T2 vs T3),
 * Round 2 yields (T1 vs T3, T4 vs T2), Round 3 yields (T1 vs T2, T3 vs T4).
 * Odd team counts automatically get a BYE slot.
 */
export function generateRoundRobinMatches(
  rawTeams: TournamentTeam[],
  config: FixtureConfig,
  options?: {
    doubleRound?: boolean;
    stage?: 'league' | 'group' | 'tiebreak';
    groupId?: string;
    groupName?: string;
    tieBreakGroupId?: string;
    tieBreakRound?: number;
    codePrefix?: string;
    startingMatchNumber?: number;
    startingSlotOffset?: number;
  }
): FixtureMatch[] {
  const teams = sanitizeParticipants(rawTeams);
  if (teams.length < 2) return [];

  const doubleRound = options?.doubleRound ?? false;
  const stage = options?.stage ?? 'league';
  const groupId = options?.groupId;
  const groupName = options?.groupName;
  const tieBreakGroupId = options?.tieBreakGroupId;
  const tieBreakRound = options?.tieBreakRound;
  const codePrefix = options?.codePrefix || (stage === 'tiebreak' ? 'TB' : 'M');
  let matchCounter = options?.startingMatchNumber ?? 1;
  let slotCounter = options?.startingSlotOffset ?? 0;

  const working: TournamentTeam[] = [...teams];
  if (working.length % 2 === 1) {
    working.push({ id: BYE_ID, name: 'BYE', seed: working.length + 1 });
  }

  const n = working.length;
  const totalRoundsFirstLeg = n - 1;
  const half = n / 2;

  const rotation = [...working];
  const leg1Matches: FixtureMatch[] = [];
  const seenLeg1Pairs = new Set<string>();

  for (let roundIdx = 0; roundIdx < totalRoundsFirstLeg; roundIdx++) {
    const roundNumber = roundIdx + 1;
    const roundLabel =
      stage === 'tiebreak'
        ? `Tie-Break Round ${tieBreakRound || roundNumber}`
        : groupName
        ? `${groupName} · Round ${roundNumber}`
        : `Round ${roundNumber}`;

    for (let i = 0; i < half; i++) {
      const tA = rotation[i];
      const tB = rotation[n - 1 - i];

      // Strict guard: never pair a participant against itself or duplicate a pairing in Leg 1
      if (tA.id === tB.id) continue;
      const isByeMatch = tA.id === BYE_ID || tB.id === BYE_ID;
      if (tA.id === BYE_ID && tB.id === BYE_ID) continue;

      if (!isByeMatch) {
        const pairKey = [tA.id, tB.id].sort().join('::');
        if (seenLeg1Pairs.has(pairKey)) continue;
        seenLeg1Pairs.add(pairKey);
      }

      const scheduled = addMinutesToDateTime(
        config.startDate,
        config.startTime,
        slotCounter * Math.max(15, config.intervalMinutes || 60)
      );

      if (!isByeMatch) {
        slotCounter++;
      }

      const realTeamIfBye = tA.id === BYE_ID ? tB : tB.id === BYE_ID ? tA : null;

      leg1Matches.push({
        id: `m_${Date.now().toString(36)}_${matchCounter}_${Math.random().toString(36).slice(2, 6)}`,
        matchNumber: matchCounter,
        roundNumber,
        roundLabel,
        matchCode: `${codePrefix}${String(matchCounter).padStart(2, '0')}`,
        stage,
        groupId,
        groupName,
        tieBreakGroupId,
        tieBreakRound,
        // Always display BYE fixtures as "Participant Name vs BYE"
        homeTeamId: isByeMatch && realTeamIfBye ? realTeamIfBye.id : tA.id === BYE_ID ? null : tA.id,
        homeTeamName: isByeMatch && realTeamIfBye ? realTeamIfBye.name : tA.name,
        homeLogoUrl: isByeMatch && realTeamIfBye ? realTeamIfBye.logoUrl : tA.logoUrl,
        awayTeamId: isByeMatch ? null : tB.id === BYE_ID ? null : tB.id,
        awayTeamName: isByeMatch ? 'BYE' : tB.name,
        awayLogoUrl: isByeMatch ? undefined : tB.logoUrl,
        homeScore: null,
        awayScore: null,
        winnerTeamId: null,
        isBye: isByeMatch,
        byeResult: null,
        date: scheduled.date,
        time: scheduled.time,
        venue: config.defaultVenue || 'Main Ground',
        status: 'Scheduled',
      });

      matchCounter++;
    }

    // Rotate indices 1..n-1 clockwise: last element moves to index 1
    const last = rotation.pop()!;
    rotation.splice(1, 0, last);
  }

  if (!doubleRound) {
    return leg1Matches;
  }

  const leg2Matches: FixtureMatch[] = leg1Matches.map((m) => {
    const roundNumber = m.roundNumber + totalRoundsFirstLeg;
    const roundLabel =
      stage === 'tiebreak'
        ? `Tie-Break Round ${(tieBreakRound || 1) + 1}`
        : groupName
        ? `${groupName} · Round ${roundNumber}`
        : `Round ${roundNumber}`;
    const swap = config.reverseSecondLeg && !m.isBye;
    const scheduled = addMinutesToDateTime(
      config.startDate,
      config.startTime,
      slotCounter * Math.max(15, config.intervalMinutes || 60)
    );
    if (!m.isBye) {
      slotCounter++;
    }

    const homeId = swap ? m.awayTeamId : m.homeTeamId;
    const homeName = swap ? m.awayTeamName : m.homeTeamName;
    const awayId = swap ? m.homeTeamId : m.awayTeamId;
    const awayName = swap ? m.homeTeamName : m.awayTeamName;
    const currentMatchNo = matchCounter++;

    return {
      ...m,
      id: `m_${Date.now().toString(36)}_${currentMatchNo}_${Math.random().toString(36).slice(2, 6)}`,
      matchNumber: currentMatchNo,
      roundNumber,
      roundLabel,
      matchCode: `${codePrefix}${String(currentMatchNo).padStart(2, '0')}`,
      homeTeamId: homeId,
      homeTeamName: homeName,
      awayTeamId: awayId,
      awayTeamName: awayName,
      homeScore: null,
      awayScore: null,
      winnerTeamId: null,
      byeResult: null,
      status: 'Scheduled',
      date: scheduled.date,
      time: scheduled.time,
    };
  });

  return [...leg1Matches, ...leg2Matches];
}

export function distributeTeamsIntoGroups(
  teams: TournamentTeam[],
  groupCount: number,
  method: GroupDistributionMethod
): { groups: TournamentGroup[]; updatedTeams: TournamentTeam[] } {
  const safeGroupCount = Math.max(2, Math.min(16, Math.floor(groupCount) || 2));
  const groupLetters = 'ABCDEFGHIJKLMNOP';

  const groups: TournamentGroup[] = Array.from({ length: safeGroupCount }, (_, idx) => ({
    id: `grp_${idx + 1}`,
    name: `Group ${groupLetters[idx] || idx + 1}`,
    teamIds: [],
  }));

  if (method === 'manual') {
    const updatedTeams = teams.map((team, idx) => {
      const validGroup = groups.find((g) => g.id === team.groupId);
      const targetGroup = validGroup || groups[idx % safeGroupCount];
      targetGroup.teamIds.push(team.id);
      return { ...team, groupId: targetGroup.id };
    });
    return { groups, updatedTeams };
  }

  const ordered =
    method === 'random'
      ? shuffleArray(teams)
      : [...teams].sort((a, b) => (a.seed || 0) - (b.seed || 0));

  const teamGroupMap = new Map<string, string>();
  ordered.forEach((team, idx) => {
    let grpIdx: number;
    if (method === 'balanced') {
      // Snake distribution: 0,1,2,3, 3,2,1,0...
      const cycle = Math.floor(idx / safeGroupCount);
      const pos = idx % safeGroupCount;
      grpIdx = cycle % 2 === 0 ? pos : safeGroupCount - 1 - pos;
    } else {
      grpIdx = idx % safeGroupCount;
    }
    groups[grpIdx].teamIds.push(team.id);
    teamGroupMap.set(team.id, groups[grpIdx].id);
  });

  const updatedTeams = teams.map((t) => ({
    ...t,
    groupId: teamGroupMap.get(t.id) || groups[0].id,
  }));

  return { groups, updatedTeams };
}

export function generateGroupStageMatches(
  teams: TournamentTeam[],
  groups: TournamentGroup[],
  config: FixtureConfig,
  doubleRound = false
): FixtureMatch[] {
  const groupMatchLists = groups.map((group) => {
    const groupTeams = teams.filter((t) => group.teamIds.includes(t.id));
    return generateRoundRobinMatches(groupTeams, config, {
      doubleRound,
      stage: 'group',
      groupId: group.id,
      groupName: group.name,
    });
  });

  // Interleave by round across groups so Match Schedule flows naturally round by round
  const maxRound = Math.max(
    0,
    ...groupMatchLists.flat().map((m) => m.roundNumber)
  );
  const interleaved: FixtureMatch[] = [];
  let matchNo = 1;
  let slotOffset = 0;

  for (let r = 1; r <= maxRound; r++) {
    groupMatchLists.forEach((list) => {
      list
        .filter((m) => m.roundNumber === r)
        .forEach((m) => {
          const scheduled = addMinutesToDateTime(
            config.startDate,
            config.startTime,
            slotOffset * Math.max(15, config.intervalMinutes || 60)
          );
          if (!m.isBye) slotOffset++;
          interleaved.push({
            ...m,
            matchNumber: matchNo,
            matchCode: `M${String(matchNo).padStart(2, '0')}`,
            date: scheduled.date,
            time: scheduled.time,
          });
          matchNo++;
        });
    });
  }

  return interleaved;
}

/**
 * Computes direct Head-to-Head points between two specific teams across completed matches.
 */
function computeHeadToHeadScore(
  teamAId: string,
  teamBId: string,
  matches: FixtureMatch[],
  winPts: number,
  drawPts: number,
  lossPts: number
): { ptsA: number; ptsB: number; diffA: number; diffB: number } {
  let ptsA = 0;
  let ptsB = 0;
  let diffA = 0;
  let diffB = 0;

  matches.forEach((m) => {
    const isAvB = m.homeTeamId === teamAId && m.awayTeamId === teamBId;
    const isBvA = m.homeTeamId === teamBId && m.awayTeamId === teamAId;
    if (!isAvB && !isBvA) return;
    if (m.homeScore === null || m.awayScore === null) return;

    const scoreA = isAvB ? m.homeScore : m.awayScore;
    const scoreB = isAvB ? m.awayScore : m.homeScore;
    diffA += scoreA - scoreB;
    diffB += scoreB - scoreA;

    if (scoreA > scoreB || (scoreA === scoreB && m.winnerTeamId === teamAId)) {
      ptsA += winPts;
      ptsB += lossPts;
    } else if (scoreB > scoreA || (scoreA === scoreB && m.winnerTeamId === teamBId)) {
      ptsB += winPts;
      ptsA += lossPts;
    } else {
      ptsA += drawPts;
      ptsB += drawPts;
    }
  });

  return { ptsA, ptsB, diffA, diffB };
}

/**
 * Pure Points Table calculation — never double counts, always recalculates
 * cleanly from completed, non-BYE matches. Supports Head-to-Head tiebreakers,
 * explicit tiebreaker winner resolution on drawless sports, and optional inclusion
 * of Tie-Break matches.
 */
export function computePointsTable(
  teams: TournamentTeam[],
  matches: FixtureMatch[],
  config: FixtureConfig,
  options?: {
    groupId?: string;
    groupName?: string;
    qualifyCount?: number;
    top4Labels?: boolean;
    tieBreakMatches?: FixtureMatch[];
  }
): PointsRow[] {
  const filteredTeams = options?.groupId
    ? teams.filter((t) => t.groupId === options.groupId)
    : teams;

  const statsMap = new Map<string, PointsRow>();

  filteredTeams.forEach((team, idx) => {
    statsMap.set(team.id, {
      position: idx + 1,
      teamId: team.id,
      teamName: team.name,
      logoUrl: team.logoUrl,
      groupId: options?.groupId,
      groupName: options?.groupName,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
      byeWins: 0,
      byeLosses: 0,
      byePoints: 0,
    });
  });

  const combinedSource = [
    ...matches,
    ...(options?.tieBreakMatches || []),
  ];

  const relevantMatches = combinedSource.filter(
    (m) =>
      m.status === 'Completed' &&
      !m.isBye &&
      m.homeTeamId &&
      m.awayTeamId &&
      ((m.homeScore !== null && m.awayScore !== null) || Boolean(m.winnerTeamId)) &&
      (!options?.groupId || m.groupId === options.groupId)
  );

  const completedByeMatches = combinedSource.filter(
    (m) =>
      m.status === 'Completed' &&
      Boolean(m.isBye) &&
      Boolean(m.homeTeamId || m.awayTeamId) &&
      (!options?.groupId || m.groupId === options.groupId)
  );

  const { win, draw, loss } = config.pointRules;
  const excludeByeFromPlayed = config.excludeByeFromPlayed !== false;

  relevantMatches.forEach((m) => {
    const home = statsMap.get(m.homeTeamId!);
    const away = statsMap.get(m.awayTeamId!);
    if (!home || !away) return;

    const hasNumericScores = m.homeScore !== null && m.awayScore !== null;
    const hs = m.homeScore ?? 0;
    const as = m.awayScore ?? 0;

    home.played += 1;
    away.played += 1;
    if (hasNumericScores) {
      home.gf = Number((home.gf + hs).toFixed(2));
      home.ga = Number((home.ga + as).toFixed(2));
      away.gf = Number((away.gf + as).toFixed(2));
      away.ga = Number((away.ga + hs).toFixed(2));
    }

    if (hs > as || (hs === as && m.winnerTeamId === home.teamId)) {
      home.wins += 1;
      home.points = Number((home.points + win).toFixed(2));
      away.losses += 1;
      away.points = Number((away.points + loss).toFixed(2));
    } else if (as > hs || (hs === as && m.winnerTeamId === away.teamId)) {
      away.wins += 1;
      away.points = Number((away.points + win).toFixed(2));
      home.losses += 1;
      home.points = Number((home.points + loss).toFixed(2));
    } else {
      home.draws += 1;
      away.draws += 1;
      home.points = Number((home.points + draw).toFixed(2));
      away.points = Number((away.points + draw).toFixed(2));
    }
  });

  // Apply completed BYE fixture outcomes (WIN / LOST) without forcing fake real-match stats when excluded
  completedByeMatches.forEach((m) => {
    const outcome = resolveByeOutcome(m);
    if (!outcome) return;
    const { participantId } = getByeParticipantInfo(m);
    if (!participantId) return;
    const team = statsMap.get(participantId);
    if (!team) return;

    if (outcome === 'win') {
      team.byeWins = (team.byeWins || 0) + 1;
      team.byePoints = Number(((team.byePoints || 0) + win).toFixed(2));
      team.points = Number((team.points + win).toFixed(2));
      if (!excludeByeFromPlayed) {
        team.played += 1;
        team.wins += 1;
      }
    } else {
      team.byeLosses = (team.byeLosses || 0) + 1;
      team.byePoints = Number(((team.byePoints || 0) + loss).toFixed(2));
      team.points = Number((team.points + loss).toFixed(2));
      if (!excludeByeFromPlayed) {
        team.played += 1;
        team.losses += 1;
      }
    }
  });

  const rows = Array.from(statsMap.values()).map((row) => ({
    ...row,
    gd: Number((row.gf - row.ga).toFixed(2)),
  }));

  const sortRows = (a: PointsRow, b: PointsRow, rule: TieBreakRule) => {
    if (b.points !== a.points) return b.points - a.points;

    if (rule === 'points_h2h_gd_wins' || rule === 'points_h2h_wins_gd') {
      const h2h = computeHeadToHeadScore(
        a.teamId,
        b.teamId,
        relevantMatches,
        win,
        draw,
        loss
      );
      if (h2h.ptsB !== h2h.ptsA) return h2h.ptsB - h2h.ptsA;
      if (h2h.diffB !== h2h.diffA) return h2h.diffB - h2h.diffA;
      if (rule === 'points_h2h_wins_gd') {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.gd !== a.gd) return b.gd - a.gd;
        if (b.gf !== a.gf) return b.gf - a.gf;
      } else {
        if (b.gd !== a.gd) return b.gd - a.gd;
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.gf !== a.gf) return b.gf - a.gf;
      }
    } else if (rule === 'points_wins_gd_gf') {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.gd !== a.gd) return b.gd - a.gd;
      if (b.gf !== a.gf) return b.gf - a.gf;
    } else if (rule === 'points_gf_gd_wins') {
      if (b.gf !== a.gf) return b.gf - a.gf;
      if (b.gd !== a.gd) return b.gd - a.gd;
      if (b.wins !== a.wins) return b.wins - a.wins;
    } else {
      // points_gd_gf_wins (Default)
      if (b.gd !== a.gd) return b.gd - a.gd;
      if (b.gf !== a.gf) return b.gf - a.gf;
      if (b.wins !== a.wins) return b.wins - a.wins;
    }
    return a.teamName.localeCompare(b.teamName);
  };

  rows.sort((a, b) => sortRows(a, b, config.tieBreakRule));

  const qCount = options?.qualifyCount ?? 0;
  return rows.map((row, idx) => {
    const pos = idx + 1;
    let qualificationLabel: string | undefined;
    if (options?.top4Labels) {
      if (pos === 1) qualificationLabel = '1st — QUALIFIER 1';
      else if (pos === 2) qualificationLabel = '2nd — QUALIFIER 1';
      else if (pos === 3) qualificationLabel = '3rd — ELIMINATOR';
      else if (pos === 4) qualificationLabel = '4th — ELIMINATOR';
    }
    return {
      ...row,
      position: pos,
      qualified: qCount > 0 && idx < qCount,
      qualificationLabel,
    };
  });
}

/**
 * Generates Tie-Break / Play-off matches for a group of tied teams/players.
 * Supports Single Match (single round-robin among tied group) and
 * Two-Match Tie-Break (home/away double round-robin among tied group).
 */
export function generateTieBreakMatches(
  tiedTeams: TournamentTeam[],
  format: TieBreakPlayoffFormat,
  config: FixtureConfig,
  options?: {
    tieBreakGroupId?: string;
    tieBreakRound?: number;
    startingMatchNumber?: number;
  }
): FixtureMatch[] {
  const cleanTeams = sanitizeParticipants(tiedTeams);
  if (cleanTeams.length < 2) return [];

  const tieBreakGroupId =
    options?.tieBreakGroupId ||
    `tb_${cleanTeams
      .map((t) => t.id)
      .sort()
      .join('_')}`;
  const tieBreakRound = options?.tieBreakRound || 1;
  const startNo = options?.startingMatchNumber || 1;

  const generated = generateRoundRobinMatches(cleanTeams, config, {
    doubleRound: format === 'two_match',
    stage: 'tiebreak',
    tieBreakGroupId,
    tieBreakRound,
    codePrefix: 'TB',
    startingMatchNumber: startNo,
    startingSlotOffset: 0,
  });

  // Never include BYE rows inside Tie-Break match lists (e.g., 3-team round robin has 3 real matches, omit BYE rows)
  let seq = startNo;
  return generated
    .filter((m) => !m.isBye)
    .map((m, idx) => {
      const num = seq++;
      return {
        ...m,
        matchNumber: num,
        matchCode: `TB${String(num).padStart(2, '0')}`,
        roundNumber: tieBreakRound,
        roundLabel: `Qualification Tie-Break · Round ${tieBreakRound}${
          generated.filter((x) => !x.isBye).length > 1 ? ` (Match ${idx + 1})` : ''
        }`,
      };
    });
}

/**
 * Analyzes Top-4 Qualification and detects any equal-points ties that affect
 * Top-4 qualification or Qualifier 1 vs Eliminator seeding.
 * Never randomly selects qualifiers or eliminates anyone silently when a tie affects Top 4.
 */
export function analyzeTop4Qualification(
  teams: TournamentTeam[],
  leagueMatches: FixtureMatch[],
  tieBreakMatches: FixtureMatch[],
  config: FixtureConfig,
  options?: {
    leagueCompletedConfirmed?: boolean;
    countTieBreakInLeague?: boolean;
    top4Finalized?: boolean;
  }
): Top4QualificationAnalysis {
  const realLeagueMatches = leagueMatches.filter((m) => !m.isBye);
  const completedRealLeague = realLeagueMatches.filter((m) => m.status === 'Completed');
  const byeLeagueMatches = leagueMatches.filter((m) => Boolean(m.isBye));
  const completedByeLeague = byeLeagueMatches.filter((m) => m.status === 'Completed');

  const excludeByeFromPlayed = config.excludeByeFromPlayed !== false;
  const statDenominator = excludeByeFromPlayed ? realLeagueMatches : leagueMatches;
  const statCompleted = excludeByeFromPlayed ? completedRealLeague : leagueMatches.filter((m) => m.status === 'Completed');

  // All regular league fixtures (real matches + BYE fixtures awaiting WIN/LOST selection) must settle
  const allLeagueCompleted =
    leagueMatches.length > 0 &&
    leagueMatches.every((m) => m.status === 'Completed' || m.status === 'Cancelled');

  const leagueReadyForQualification =
    allLeagueCompleted || Boolean(options?.leagueCompletedConfirmed);

  const leagueOnlyStandings = computePointsTable(teams, leagueMatches, config, {});
  const baseStandings = options?.countTieBreakInLeague
    ? computePointsTable(teams, leagueMatches, config, { tieBreakMatches })
    : leagueOnlyStandings;

  // Mathematical Top-4 reachability per participant based on remaining regular league & unresolved BYE fixtures
  const remainingRealByTeam = new Map<string, number>();
  const remainingByeByTeam = new Map<string, number>();
  leagueMatches.forEach((m) => {
    if (m.status === 'Completed' || m.status === 'Cancelled') return;
    if (m.isBye) {
      const { participantId } = getByeParticipantInfo(m);
      if (participantId) {
        remainingByeByTeam.set(
          participantId,
          (remainingByeByTeam.get(participantId) || 0) + 1
        );
      }
      return;
    }
    if (m.homeTeamId) {
      remainingRealByTeam.set(
        m.homeTeamId,
        (remainingRealByTeam.get(m.homeTeamId) || 0) + 1
      );
    }
    if (m.awayTeamId) {
      remainingRealByTeam.set(
        m.awayTeamId,
        (remainingRealByTeam.get(m.awayTeamId) || 0) + 1
      );
    }
  });

  const maxWinGain = Math.max(
    config.pointRules.win,
    config.pointRules.draw,
    config.pointRules.loss
  );
  const minPointGain = Math.min(
    config.pointRules.win,
    config.pointRules.draw,
    config.pointRules.loss
  );
  const maxByeGain = Math.max(config.pointRules.win, config.pointRules.loss);
  const minByeGain = Math.min(config.pointRules.win, config.pointRules.loss);

  const mathMeta = baseStandings.map((row) => {
    const remReal = remainingRealByTeam.get(row.teamId) || 0;
    const remBye = remainingByeByTeam.get(row.teamId) || 0;
    const remainingMatches = remReal + remBye;
    const maxPossiblePoints = Number(
      (row.points + remReal * maxWinGain + remBye * maxByeGain).toFixed(2)
    );
    const minGuaranteedPoints = Number(
      (row.points + remReal * minPointGain + remBye * minByeGain).toFixed(2)
    );
    return {
      teamId: row.teamId,
      remainingMatches,
      maxPossiblePoints,
      minGuaranteedPoints,
    };
  });

  const mathById = new Map<
    string,
    {
      remainingMatches: number;
      maxPossiblePoints: number;
      minGuaranteedPoints: number;
      canMathematicallyReachTop4: boolean;
    }
  >();

  mathMeta.forEach((item, idx) => {
    const strictlyAheadCount = mathMeta.filter(
      (other, oIdx) => oIdx !== idx && other.minGuaranteedPoints > item.maxPossiblePoints
    ).length;
    const canMathematicallyReachTop4 =
      baseStandings.length < 4 ? true : strictlyAheadCount < 4;
    mathById.set(item.teamId, {
      ...item,
      canMathematicallyReachTop4,
    });
  });

  const enrichedLeagueStandings = leagueOnlyStandings.map((r) => {
    const mm = mathById.get(r.teamId);
    return mm ? { ...r, ...mm } : r;
  });

  const finalStandings = baseStandings.map((r) => {
    const mm = mathById.get(r.teamId);
    return mm ? { ...r, ...mm } : { ...r };
  });

  // Group teams by identical regular league points (descending order)
  const bands: Array<{
    points: number;
    rankStart: number;
    rankEnd: number;
    rows: PointsRow[];
  }> = [];

  enrichedLeagueStandings.forEach((row, idx) => {
    const rank = idx + 1;
    const prev = bands[bands.length - 1];
    if (prev && prev.points === row.points) {
      prev.rows.push(row);
      prev.rankEnd = rank;
    } else {
      bands.push({
        points: row.points,
        rankStart: rank,
        rankEnd: rank,
        rows: [row],
      });
    }
  });

  const tieGroups: QualificationTieGroup[] = [];

  bands.forEach((band) => {
    if (band.rows.length < 2) return;

    // Boundary-Only Rule: only trigger when equal points cross Top 4 cutline (#4/#5)
    // or Qualifier 1 vs Eliminator seeding boundary (#2/#3).
    const affectsCutline = band.rankStart <= 4 && band.rankEnd > 4;
    const affectsSeedingBoundary = band.rankStart <= 2 && band.rankEnd > 2;
    if (!affectsCutline && !affectsSeedingBoundary) return;

    // Strictly exclude mathematically eliminated participants from tie-break play-offs
    const eligibleRows = band.rows.filter(
      (r) => r.canMathematicallyReachTop4 !== false
    );
    if (eligibleRows.length < 2) return;

    const eligibleTeamIds = new Set(eligibleRows.map((r) => r.teamId));
    const groupId = `tb_${band.points}_${eligibleRows
      .map((r) => r.teamId)
      .sort()
      .join('_')}`;

    const groupTeams: TournamentTeam[] = eligibleRows.map((r, i) => ({
      id: r.teamId,
      name: r.teamName,
      seed: i + 1,
      logoUrl: r.logoUrl,
      groupId: r.groupId,
    }));

    const groupMatches = tieBreakMatches.filter(
      (m) =>
        !m.isBye &&
        m.stage === 'tiebreak' &&
        (m.tieBreakGroupId === groupId ||
          (m.homeTeamId &&
            m.awayTeamId &&
            eligibleTeamIds.has(m.homeTeamId) &&
            eligibleTeamIds.has(m.awayTeamId)))
    );

    const miniStandings = computePointsTable(groupTeams, groupMatches, config, {});
    const miniById = new Map(miniStandings.map((ms) => [ms.teamId, ms]));

    // Attach tie-break stats onto standings rows for display transparency
    finalStandings.forEach((target) => {
      if (!eligibleTeamIds.has(target.teamId)) return;
      const ms = miniById.get(target.teamId);
      if (ms) {
        target.tieBreakPlayed = ms.played;
        target.tieBreakPoints = ms.points;
        target.tieBreakDiff = ms.gd;
      }
    });

    const latestRound = Math.max(
      0,
      ...groupMatches.map((m) => m.tieBreakRound || m.roundNumber || 1)
    );

    let status: TieBreakGroupStatus = 'needs_matches';
    if (groupMatches.length > 0) {
      const allDone = groupMatches.every((m) => m.status === 'Completed');
      if (!allDone) {
        status = 'in_progress';
      } else {
        // Check if tie-break standings unambiguously break critical boundaries
        let boundaryStillTied = false;
        const criticalSplitIndices: number[] = [];
        if (affectsCutline) criticalSplitIndices.push(4 - band.rankStart);
        if (affectsSeedingBoundary) criticalSplitIndices.push(2 - band.rankStart);

        criticalSplitIndices.forEach((splitIdx) => {
          if (splitIdx >= 0 && splitIdx < miniStandings.length - 1) {
            const upper = miniStandings[splitIdx];
            const lower = miniStandings[splitIdx + 1];
            const h2h = computeHeadToHeadScore(
              upper.teamId,
              lower.teamId,
              groupMatches,
              config.pointRules.win,
              config.pointRules.draw,
              config.pointRules.loss
            );
            const sameTbPts = upper.points === lower.points;
            const sameTbDiff = upper.gd === lower.gd;
            const sameTbFor = upper.gf === lower.gf;
            const sameH2H = h2h.ptsA === h2h.ptsB && h2h.diffA === h2h.diffB;
            if (sameTbPts && sameTbDiff && sameTbFor && sameH2H) {
              boundaryStillTied = true;
            }
          }
        });

        status = boundaryStillTied ? 'still_tied' : 'resolved';
      }
    }

    // Apply miniStandings ordering inside finalStandings for the eligible tied slots
    // (when tie-break points aren't already merged directly into league points)
    if (
      !options?.countTieBreakInLeague &&
      groupMatches.some((m) => m.status === 'Completed')
    ) {
      const orderedGroupRows = miniStandings
        .map((ms) => finalStandings.find((fs) => fs.teamId === ms.teamId)!)
        .filter(Boolean);
      const targetIndices: number[] = [];
      finalStandings.forEach((fs, idx) => {
        if (eligibleTeamIds.has(fs.teamId)) targetIndices.push(idx);
      });
      if (orderedGroupRows.length === targetIndices.length) {
        targetIndices.forEach((fsIdx, k) => {
          finalStandings[fsIdx] = orderedGroupRows[k];
        });
      }
    }

    const reasonParts: string[] = [];
    if (affectsCutline) reasonParts.push('Top 4 Qualification Cutline');
    if (affectsSeedingBoundary) reasonParts.push('Qualifier 1 vs Eliminator Seeding');

    tieGroups.push({
      id: groupId,
      points: band.points,
      rankStart: band.rankStart,
      rankEnd: band.rankStart + eligibleRows.length - 1,
      affectsCutline,
      affectsSeedingBoundary,
      reason: reasonParts.join(' & '),
      teams: eligibleRows,
      matches: groupMatches,
      miniStandings,
      status,
      latestRound,
    });
  });

  // Only block qualification if league stage is completed (or confirmed) OR active unresolved tie-break matches exist
  const blockingTieGroups = tieGroups.filter((tg) => {
    if (tg.status === 'resolved') return false;
    if (tg.matches.length > 0) return true;
    return leagueReadyForQualification;
  });

  const hasBlockingTie = blockingTieGroups.length > 0;
  const blockedTeamIds = new Set<string>();
  blockingTieGroups.forEach((tg) =>
    tg.teams.forEach((t) => blockedTeamIds.add(t.teamId))
  );

  const annotatedStandings = finalStandings.map((row, idx) => {
    const pos = idx + 1;
    const isBlocked = blockedTeamIds.has(row.teamId);

    let qualificationLabel: string | undefined;
    let qualificationStatus: PointsRow['qualificationStatus'] = 'pending';

    if (isBlocked) {
      qualificationLabel = 'TIE-BREAK REQUIRED';
      qualificationStatus = 'tiebreak_required';
    } else if (pos <= 2) {
      qualificationLabel =
        pos === 1 ? '1st — QUALIFIER 1' : '2nd — QUALIFIER 1';
      qualificationStatus = 'qualified_q1';
    } else if (pos <= 4) {
      qualificationLabel =
        pos === 3 ? '3rd — ELIMINATOR' : '4th — ELIMINATOR';
      qualificationStatus = 'qualified_elim';
    } else if (row.canMathematicallyReachTop4 === false || leagueReadyForQualification) {
      qualificationStatus = 'eliminated';
      qualificationLabel = 'ELIMINATED';
    } else {
      qualificationStatus = 'pending';
    }

    return {
      ...row,
      position: pos,
      qualified: !isBlocked && pos <= 4,
      qualificationLabel,
      qualificationStatus,
    };
  });

  const canFinalizeTop4 =
    annotatedStandings.length >= 4 &&
    leagueReadyForQualification &&
    !hasBlockingTie;

  return {
    allLeagueCompleted,
    playableLeagueCount: statDenominator.length,
    completedLeagueCount: statCompleted.length,
    byeTotalCount: byeLeagueMatches.length,
    byeCompletedCount: completedByeLeague.length,
    standings: annotatedStandings,
    tieGroups,
    blockingTieGroups,
    hasBlockingTie,
    canFinalizeTop4,
    top4Finalized: Boolean(options?.top4Finalized) && !hasBlockingTie,
    orderedTop4:
      annotatedStandings.length >= 4 && !hasBlockingTie
        ? annotatedStandings.slice(0, 4)
        : [],
  };
}

/**
 * Standard seeded bracket pair ordering for power-of-2 sizes.
 * For 8 teams, returns [1, 8, 4, 5, 2, 7, 3, 6] => QF1 (1v8), QF2 (4v5), QF3 (2v7), QF4 (3v6).
 */
export function buildBracketSeedOrder(bracketSize: number): number[] {
  let seeds = [1, 2];
  while (seeds.length < bracketSize) {
    const nextTotal = seeds.length * 2 + 1;
    const expanded: number[] = [];
    for (const s of seeds) {
      expanded.push(s, nextTotal - s);
    }
    seeds = expanded;
  }
  return seeds;
}

export function getKnockoutRoundMeta(matchesInRound: number): {
  label: string;
  prefix: string;
} {
  if (matchesInRound === 1) return { label: 'Final', prefix: 'F' };
  if (matchesInRound === 2) return { label: 'Semi-Finals', prefix: 'SF' };
  if (matchesInRound === 4) return { label: 'Quarter-Finals', prefix: 'QF' };
  if (matchesInRound === 8) return { label: 'Round of 16', prefix: 'R16' };
  if (matchesInRound === 16) return { label: 'Round of 32', prefix: 'R32' };
  if (matchesInRound === 32) return { label: 'Round of 64', prefix: 'R64' };
  return { label: `Round of ${matchesInRound * 2}`, prefix: `R${matchesInRound * 2}` };
}

function nextPowerOfTwo(n: number): number {
  let p = 2;
  while (p < n) p *= 2;
  return p;
}

export function generateSingleEliminationBracket(
  rawTeams: TournamentTeam[],
  config: FixtureConfig
): FixtureMatch[] {
  const teams = sanitizeParticipants(rawTeams);
  if (teams.length < 2) return [];

  const bracketSize = nextPowerOfTwo(teams.length);
  const totalRounds = Math.log2(bracketSize);
  const seedOrder = buildBracketSeedOrder(bracketSize);

  const seedToTeam = new Map<number, TournamentTeam>();
  teams.forEach((team, idx) => {
    seedToTeam.set(idx + 1, team);
  });

  const allMatches: FixtureMatch[] = [];
  const roundsMatches: FixtureMatch[][] = [];
  let matchCounter = 1;
  let slotOffset = 0;

  // Create rounds from Round 1 up to Final
  for (let r = 1; r <= totalRounds; r++) {
    const count = bracketSize / Math.pow(2, r);
    const { label, prefix } = getKnockoutRoundMeta(count);
    const roundList: FixtureMatch[] = [];

    for (let i = 0; i < count; i++) {
      const code = count === 1 ? 'FINAL' : `${prefix}${i + 1}`;
      const matchId = `ko_${r}_${i + 1}`;

      let homeTeamId: string | null = null;
      let homeTeamName = 'TBD';
      let awayTeamId: string | null = null;
      let awayTeamName = 'TBD';
      let homeSourceLabel: string | undefined;
      let awaySourceLabel: string | undefined;
      let isBye = false;
      let winnerTeamId: string | null = null;
      let status: FixtureMatch['status'] = 'Scheduled';

      if (r === 1) {
        const s1 = seedOrder[i * 2];
        const s2 = seedOrder[i * 2 + 1];
        const t1 = seedToTeam.get(s1);
        const t2 = seedToTeam.get(s2);

        homeTeamId = t1 ? t1.id : null;
        homeTeamName = t1 ? t1.name : 'BYE';
        awayTeamId = t2 ? t2.id : null;
        awayTeamName = t2 ? t2.name : 'BYE';

        if (!t1 || !t2) {
          isBye = true;
          status = 'Completed';
          winnerTeamId = t1?.id ?? t2?.id ?? null;
        }
      } else {
        const prevA = roundsMatches[r - 2][i * 2];
        const prevB = roundsMatches[r - 2][i * 2 + 1];
        homeSourceLabel = `Winner ${prevA.matchCode}`;
        awaySourceLabel = `Winner ${prevB.matchCode}`;
        homeTeamName = homeSourceLabel;
        awayTeamName = awaySourceLabel;
      }

      const scheduled = addMinutesToDateTime(
        config.startDate,
        config.startTime,
        slotOffset * Math.max(15, config.intervalMinutes || 60)
      );
      if (!isBye) slotOffset++;

      const matchObj: FixtureMatch = {
        id: matchId,
        matchNumber: matchCounter++,
        roundNumber: r,
        roundLabel: label,
        matchCode: code,
        stage: 'knockout',
        homeTeamId,
        homeTeamName,
        awayTeamId,
        awayTeamName,
        homeSourceLabel,
        awaySourceLabel,
        homeScore: null,
        awayScore: null,
        winnerTeamId,
        isBye,
        date: scheduled.date,
        time: scheduled.time,
        venue: config.defaultVenue || 'Main Ground',
        status,
      };

      roundList.push(matchObj);
      allMatches.push(matchObj);
    }

    roundsMatches.push(roundList);
  }

  // Link nextWinnerMatchId across rounds
  for (let r = 0; r < roundsMatches.length - 1; r++) {
    const currentRound = roundsMatches[r];
    const nextRound = roundsMatches[r + 1];
    currentRound.forEach((m, idx) => {
      const target = nextRound[Math.floor(idx / 2)];
      m.nextWinnerMatchId = target.id;
      m.nextWinnerSlot = idx % 2 === 0 ? 'home' : 'away';
    });
  }

  // Optional Third Place Match when >= 4 teams (Semi-Finals exist)
  if (config.includeThirdPlace && totalRounds >= 2) {
    const sfRound = roundsMatches[totalRounds - 2];
    const finalMatch = roundsMatches[totalRounds - 1][0];
    if (sfRound.length === 2) {
      const scheduled = addMinutesToDateTime(
        config.startDate,
        config.startTime,
        Math.max(0, slotOffset - 1) * Math.max(15, config.intervalMinutes || 60)
      );

      const thirdPlaceMatch: FixtureMatch = {
        id: 'ko_third_place',
        matchNumber: finalMatch.matchNumber,
        roundNumber: totalRounds,
        roundLabel: 'Third Place Match',
        matchCode: '3RD',
        stage: 'third_place',
        homeTeamId: null,
        homeTeamName: `Loser ${sfRound[0].matchCode}`,
        awayTeamId: null,
        awayTeamName: `Loser ${sfRound[1].matchCode}`,
        homeSourceLabel: `Loser ${sfRound[0].matchCode}`,
        awaySourceLabel: `Loser ${sfRound[1].matchCode}`,
        homeScore: null,
        awayScore: null,
        winnerTeamId: null,
        date: scheduled.date,
        time: scheduled.time,
        venue: config.defaultVenue || 'Main Ground',
        status: 'Scheduled',
      };

      // Put Final after 3rd Place Match chronologically
      finalMatch.matchNumber = matchCounter;
      finalMatch.matchCode = 'FINAL';
      sfRound[0].nextLoserMatchId = thirdPlaceMatch.id;
      sfRound[0].nextLoserSlot = 'home';
      sfRound[1].nextLoserMatchId = thirdPlaceMatch.id;
      sfRound[1].nextLoserSlot = 'away';

      // Insert 3rd place match right before Final
      const finalIdx = allMatches.findIndex((m) => m.id === finalMatch.id);
      allMatches.splice(finalIdx, 0, thirdPlaceMatch);
    }
  }

  return recalculateKnockoutProgression(allMatches);
}

/**
 * Generates a true Double Elimination bracket:
 * - Winners Bracket (WB R1 -> ... -> WB Final)
 * - Losers Bracket (alternating drop-in & consolidation rounds -> LB Final)
 * - Grand Final (WB Champion vs LB Champion)
 */
export function generateDoubleEliminationBracket(
  rawTeams: TournamentTeam[],
  config: FixtureConfig
): FixtureMatch[] {
  const teams = sanitizeParticipants(rawTeams);
  if (teams.length < 2) return [];

  const bracketSize = Math.max(4, nextPowerOfTwo(teams.length));
  const wbRoundCount = Math.log2(bracketSize);
  const seedOrder = buildBracketSeedOrder(bracketSize);

  const seedToTeam = new Map<number, TournamentTeam>();
  teams.forEach((team, idx) => seedToTeam.set(idx + 1, team));

  const allMatches: FixtureMatch[] = [];
  const wbRounds: FixtureMatch[][] = [];
  let matchCounter = 1;
  let slotOffset = 0;

  const nextSchedule = (isBye = false) => {
    const s = addMinutesToDateTime(
      config.startDate,
      config.startTime,
      slotOffset * Math.max(15, config.intervalMinutes || 60)
    );
    if (!isBye) slotOffset++;
    return s;
  };

  // 1. Winners Bracket
  for (let r = 1; r <= wbRoundCount; r++) {
    const count = bracketSize / Math.pow(2, r);
    const label = r === wbRoundCount ? 'Winners Final' : `Winners Round ${r}`;
    const roundList: FixtureMatch[] = [];

    for (let i = 0; i < count; i++) {
      const code = r === wbRoundCount ? 'WBF' : `WB${r}-${i + 1}`;
      let homeTeamId: string | null = null;
      let homeTeamName = 'TBD';
      let awayTeamId: string | null = null;
      let awayTeamName = 'TBD';
      let homeSourceLabel: string | undefined;
      let awaySourceLabel: string | undefined;
      let isBye = false;
      let winnerTeamId: string | null = null;
      let status: FixtureMatch['status'] = 'Scheduled';

      if (r === 1) {
        const t1 = seedToTeam.get(seedOrder[i * 2]);
        const t2 = seedToTeam.get(seedOrder[i * 2 + 1]);
        homeTeamId = t1?.id ?? null;
        homeTeamName = t1?.name ?? 'BYE';
        awayTeamId = t2?.id ?? null;
        awayTeamName = t2?.name ?? 'BYE';
        if (!t1 || !t2) {
          isBye = true;
          status = 'Completed';
          winnerTeamId = t1?.id ?? t2?.id ?? null;
        }
      } else {
        const pA = wbRounds[r - 2][i * 2];
        const pB = wbRounds[r - 2][i * 2 + 1];
        homeSourceLabel = `Winner ${pA.matchCode}`;
        awaySourceLabel = `Winner ${pB.matchCode}`;
        homeTeamName = homeSourceLabel;
        awayTeamName = awaySourceLabel;
      }

      const sched = nextSchedule(isBye);
      const matchObj: FixtureMatch = {
        id: `wb_${r}_${i + 1}`,
        matchNumber: matchCounter++,
        roundNumber: r,
        roundLabel: label,
        matchCode: code,
        stage: 'winners_bracket',
        homeTeamId,
        homeTeamName,
        awayTeamId,
        awayTeamName,
        homeSourceLabel,
        awaySourceLabel,
        homeScore: null,
        awayScore: null,
        winnerTeamId,
        isBye,
        date: sched.date,
        time: sched.time,
        venue: config.defaultVenue || 'Main Ground',
        status,
      };
      roundList.push(matchObj);
      allMatches.push(matchObj);
    }
    wbRounds.push(roundList);
  }

  for (let r = 0; r < wbRounds.length - 1; r++) {
    wbRounds[r].forEach((m, idx) => {
      const target = wbRounds[r + 1][Math.floor(idx / 2)];
      m.nextWinnerMatchId = target.id;
      m.nextWinnerSlot = idx % 2 === 0 ? 'home' : 'away';
    });
  }

  // 2. Losers Bracket: 2 * (wbRoundCount - 1) rounds
  const lbRounds: FixtureMatch[][] = [];
  const totalLbRounds = 2 * (wbRoundCount - 1);

  for (let lr = 1; lr <= totalLbRounds; lr++) {
    const isDropInRound = lr % 2 === 1;
    const label = lr === totalLbRounds ? 'Losers Final' : `Losers Round ${lr}`;
    const roundList: FixtureMatch[] = [];

    if (lr === 1) {
      // Pairs losers of WB Round 1
      const wb1 = wbRounds[0];
      const count = wb1.length / 2;
      for (let i = 0; i < count; i++) {
        const srcA = wb1[i * 2];
        const srcB = wb1[i * 2 + 1];
        const sched = nextSchedule(false);
        const matchObj: FixtureMatch = {
          id: `lb_${lr}_${i + 1}`,
          matchNumber: matchCounter++,
          roundNumber: lr,
          roundLabel: label,
          matchCode: `LB${lr}-${i + 1}`,
          stage: 'losers_bracket',
          homeTeamId: null,
          homeTeamName: `Loser ${srcA.matchCode}`,
          awayTeamId: null,
          awayTeamName: `Loser ${srcB.matchCode}`,
          homeSourceLabel: `Loser ${srcA.matchCode}`,
          awaySourceLabel: `Loser ${srcB.matchCode}`,
          homeScore: null,
          awayScore: null,
          winnerTeamId: null,
          date: sched.date,
          time: sched.time,
          venue: config.defaultVenue || 'Main Ground',
          status: 'Scheduled',
        };
        srcA.nextLoserMatchId = matchObj.id;
        srcA.nextLoserSlot = 'home';
        srcB.nextLoserMatchId = matchObj.id;
        srcB.nextLoserSlot = 'away';
        roundList.push(matchObj);
        allMatches.push(matchObj);
      }
    } else if (isDropInRound) {
      // Takes Winners of previous LB round vs Losers of WB round (Math.ceil(lr / 2) + 1)
      const prevLb = lbRounds[lr - 2];
      const wbDropIdx = Math.floor(lr / 2); // wbRounds index (1..wbRoundCount-2)
      const wbDropRound = wbRounds[wbDropIdx];
      const count = prevLb.length / 2;

      for (let i = 0; i < count; i++) {
        const lbWinnerA = prevLb[i * 2];
        const lbWinnerB = prevLb[i * 2 + 1];
        //Wait: prevLb.length === wbDropRound.length! Each match takes 1 LB survivor + 1 WB loser!
        // Let's handle count = prevLb.length
        void lbWinnerA;
        void lbWinnerB;
      }

      for (let i = 0; i < prevLb.length; i++) {
        const lbPrevMatch = prevLb[i];
        const wbDropMatch = wbDropRound[wbDropRound.length - 1 - i] || wbDropRound[i];
        const code = lr === totalLbRounds ? 'LBF' : `LB${lr}-${i + 1}`;
        const sched = nextSchedule(false);
        const matchObj: FixtureMatch = {
          id: `lb_${lr}_${i + 1}`,
          matchNumber: matchCounter++,
          roundNumber: lr,
          roundLabel: label,
          matchCode: code,
          stage: 'losers_bracket',
          homeTeamId: null,
          homeTeamName: `Winner ${lbPrevMatch.matchCode}`,
          awayTeamId: null,
          awayTeamName: `Loser ${wbDropMatch.matchCode}`,
          homeSourceLabel: `Winner ${lbPrevMatch.matchCode}`,
          awaySourceLabel: `Loser ${wbDropMatch.matchCode}`,
          homeScore: null,
          awayScore: null,
          winnerTeamId: null,
          date: sched.date,
          time: sched.time,
          venue: config.defaultVenue || 'Main Ground',
          status: 'Scheduled',
        };
        lbPrevMatch.nextWinnerMatchId = matchObj.id;
        lbPrevMatch.nextWinnerSlot = 'home';
        wbDropMatch.nextLoserMatchId = matchObj.id;
        wbDropMatch.nextLoserSlot = 'away';
        roundList.push(matchObj);
        allMatches.push(matchObj);
      }
    } else {
      // Even LB round: consolidation of previous LB round winners (halves count) or WB Final drop-in at last LB round
      const prevLb = lbRounds[lr - 2];
      if (lr === totalLbRounds && prevLb.length === 1) {
        // LB Final: Winner of prevLb vs Loser of Winners Final
        const wbFinal = wbRounds[wbRounds.length - 1][0];
        const lbPrevMatch = prevLb[0];
        const sched = nextSchedule(false);
        const matchObj: FixtureMatch = {
          id: `lb_${lr}_1`,
          matchNumber: matchCounter++,
          roundNumber: lr,
          roundLabel: 'Losers Final',
          matchCode: 'LBF',
          stage: 'losers_bracket',
          homeTeamId: null,
          homeTeamName: `Winner ${lbPrevMatch.matchCode}`,
          awayTeamId: null,
          awayTeamName: `Loser ${wbFinal.matchCode}`,
          homeSourceLabel: `Winner ${lbPrevMatch.matchCode}`,
          awaySourceLabel: `Loser ${wbFinal.matchCode}`,
          homeScore: null,
          awayScore: null,
          winnerTeamId: null,
          date: sched.date,
          time: sched.time,
          venue: config.defaultVenue || 'Main Ground',
          status: 'Scheduled',
        };
        lbPrevMatch.nextWinnerMatchId = matchObj.id;
        lbPrevMatch.nextWinnerSlot = 'home';
        wbFinal.nextLoserMatchId = matchObj.id;
        wbFinal.nextLoserSlot = 'away';
        roundList.push(matchObj);
        allMatches.push(matchObj);
      } else {
        const count = prevLb.length / 2;
        for (let i = 0; i < count; i++) {
          const srcA = prevLb[i * 2];
          const srcB = prevLb[i * 2 + 1];
          const sched = nextSchedule(false);
          const matchObj: FixtureMatch = {
            id: `lb_${lr}_${i + 1}`,
            matchNumber: matchCounter++,
            roundNumber: lr,
            roundLabel: label,
            matchCode: `LB${lr}-${i + 1}`,
            stage: 'losers_bracket',
            homeTeamId: null,
            homeTeamName: `Winner ${srcA.matchCode}`,
            awayTeamId: null,
            awayTeamName: `Winner ${srcB.matchCode}`,
            homeSourceLabel: `Winner ${srcA.matchCode}`,
            awaySourceLabel: `Winner ${srcB.matchCode}`,
            homeScore: null,
            awayScore: null,
            winnerTeamId: null,
            date: sched.date,
            time: sched.time,
            venue: config.defaultVenue || 'Main Ground',
            status: 'Scheduled',
          };
          srcA.nextWinnerMatchId = matchObj.id;
          srcA.nextWinnerSlot = 'home';
          srcB.nextWinnerMatchId = matchObj.id;
          srcB.nextWinnerSlot = 'away';
          roundList.push(matchObj);
          allMatches.push(matchObj);
        }
      }
    }

    lbRounds.push(roundList);
  }

  // Wait: When lr === totalLbRounds is even AND wbFinal drops into LBF, let's check for bracketSize = 4 (wbRoundCount = 2):
  // totalLbRounds = 2 * (2 - 1) = 2.
  // lr = 1 (odd): LB1-1 pairs Loser WB1-1 vs Loser WB1-2 -> 1 match.
  // lr = 2 (even): prevLb has 1 match (LB1-1), lr === totalLbRounds, so LBF = Winner LB1-1 vs Loser WBF!
  // What about bracketSize = 8 (wbRoundCount = 3)?
  // totalLbRounds = 2 * (3 - 1) = 4.
  // lr = 1 (odd): WB1 has 4 matches -> LB1 has 2 matches (LB1-1, LB1-2).
  // lr = 2 (even, NOT totalLbRounds): WB2 (index 1) drops in! Wait: in standard 8-team DE:
  // LB2 should be drop-in from WB2 (2 matches)! Then LB3 is consolidation (1 match), then LB4 (LBF) takes Loser WBF!
  // Let's verify our loop for wbRoundCount = 3:
  // If lr = 2 was consolidation, prevLb (2) -> 1 match, then lr = 3 (isDropInRound) would have prevLb.length (1) vs wbDropRound.length (2) — mismatch!
  // GREAT CATCH! Let's fix the LB pairing pattern cleanly:
  // In standard Double Elimination:
  // - LB Round 1: Losers of WB1 paired together (count = WB1.length / 2)
  // - LB Round 2: Winners of LB1 vs Losers of WB2 (1-to-1 drop-in, count = WB2.length)
  // - LB Round 3: Consolidation of LB2 winners (count = LB2.length / 2)
  // - LB Round 4: Winners of LB3 vs Losers of WB3 (1-to-1 drop-in, count = WB3.length)
  // ...
  // So EVEN LB rounds (2, 4, 6...) are ALWAYS drop-in rounds from WB round `(lr / 2) + 1`,
  // and ODD LB rounds after Round 1 (3, 5, 7...) are ALWAYS consolidation rounds!
  // Let's double check!
  // For bracketSize = 4 (wbRoundCount = 2):
  //   WB1 (2), WB2/WBF (1). totalLbRounds = 2.
  //   LB1 (odd): Losers WB1 (1 match).
  //   LB2 (even): Winners LB1 (1) vs Losers WB2/WBF (1) -> 1 match (LBF)!
  // For bracketSize = 8 (wbRoundCount = 3):
  //   WB1 (4), WB2 (2), WB3/WBF (1). totalLbRounds = 4.
  //   LB1 (odd): Losers WB1 -> 2 matches.
  //   LB2 (even): Winners LB1 (2) vs Losers WB2 (2) -> 2 matches.
  //   LB3 (odd): Consolidation LB2 -> 1 match.
  //   LB4 (even): Winners LB3 (1) vs Losers WB3/WBF (1) -> 1 match (LBF)!
  // For bracketSize = 16 (wbRoundCount = 4):
  //   WB1 (8), WB2 (4), WB3 (2), WB4/WBF (1). totalLbRounds = 6.
  //   LB1: 4 matches (Losers WB1)
  //   LB2: 4 matches (Winners LB1 vs Losers WB2)
  //   LB3: 2 matches (Consolidation LB2)
  //   LB4: 2 matches (Winners LB3 vs Losers WB3)
  //   LB5: 1 match (Consolidation LB4)
  //   LB6: 1 match (Winners LB5 vs Losers WB4/WBF -> LBF)!
  // THAT WORKS PERFECTLY FOR ALL POWERS OF 2 (4, 8, 16, 32, 64)!

  // Rebuild LB with exact Even=Drop-In, Odd=Consolidation logic cleanly:
  // Remove previous LB entries from allMatches and rebuild cleanly
  allMatches.splice(
    allMatches.findIndex((m) => m.stage === 'losers_bracket'),
    allMatches.length
  );
  // Reset matchCounter & WB loser links cleanly
  wbRounds.forEach((rnd) =>
    rnd.forEach((m) => {
      m.nextLoserMatchId = undefined;
      m.nextLoserSlot = undefined;
    })
  );
  matchCounter = allMatches.length + 1;

  const cleanLbRounds: FixtureMatch[][] = [];

  for (let lr = 1; lr <= totalLbRounds; lr++) {
    const isFinalLb = lr === totalLbRounds;
    const label = isFinalLb ? 'Losers Final' : `Losers Round ${lr}`;
    const roundList: FixtureMatch[] = [];

    if (lr === 1) {
      const wb1 = wbRounds[0];
      const count = wb1.length / 2;
      for (let i = 0; i < count; i++) {
        const srcA = wb1[i * 2];
        const srcB = wb1[i * 2 + 1];
        const sched = nextSchedule(false);
        const matchObj: FixtureMatch = {
          id: `lb_${lr}_${i + 1}`,
          matchNumber: matchCounter++,
          roundNumber: lr,
          roundLabel: label,
          matchCode: `LB${lr}-${i + 1}`,
          stage: 'losers_bracket',
          homeTeamId: null,
          homeTeamName: `Loser ${srcA.matchCode}`,
          awayTeamId: null,
          awayTeamName: `Loser ${srcB.matchCode}`,
          homeSourceLabel: `Loser ${srcA.matchCode}`,
          awaySourceLabel: `Loser ${srcB.matchCode}`,
          homeScore: null,
          awayScore: null,
          winnerTeamId: null,
          date: sched.date,
          time: sched.time,
          venue: config.defaultVenue || 'Main Ground',
          status: 'Scheduled',
        };
        srcA.nextLoserMatchId = matchObj.id;
        srcA.nextLoserSlot = 'home';
        srcB.nextLoserMatchId = matchObj.id;
        srcB.nextLoserSlot = 'away';
        roundList.push(matchObj);
        allMatches.push(matchObj);
      }
    } else if (lr % 2 === 0) {
      // EVEN LB round: Drop-in from WB round (lr / 2) + 1 (0-based index: lr / 2)
      const prevLb = cleanLbRounds[lr - 2];
      const wbDropRound = wbRounds[lr / 2];
      for (let i = 0; i < prevLb.length; i++) {
        const lbPrev = prevLb[i];
        const wbDrop = wbDropRound[wbDropRound.length - 1 - i] || wbDropRound[i];
        const code = isFinalLb ? 'LBF' : `LB${lr}-${i + 1}`;
        const sched = nextSchedule(false);
        const matchObj: FixtureMatch = {
          id: `lb_${lr}_${i + 1}`,
          matchNumber: matchCounter++,
          roundNumber: lr,
          roundLabel: label,
          matchCode: code,
          stage: 'losers_bracket',
          homeTeamId: null,
          homeTeamName: `Winner ${lbPrev.matchCode}`,
          awayTeamId: null,
          awayTeamName: `Loser ${wbDrop.matchCode}`,
          homeSourceLabel: `Winner ${lbPrev.matchCode}`,
          awaySourceLabel: `Loser ${wbDrop.matchCode}`,
          homeScore: null,
          awayScore: null,
          winnerTeamId: null,
          date: sched.date,
          time: sched.time,
          venue: config.defaultVenue || 'Main Ground',
          status: 'Scheduled',
        };
        lbPrev.nextWinnerMatchId = matchObj.id;
        lbPrev.nextWinnerSlot = 'home';
        wbDrop.nextLoserMatchId = matchObj.id;
        wbDrop.nextLoserSlot = 'away';
        roundList.push(matchObj);
        allMatches.push(matchObj);
      }
    } else {
      // ODD LB round > 1: Consolidation of previous LB round winners
      const prevLb = cleanLbRounds[lr - 2];
      const count = prevLb.length / 2;
      for (let i = 0; i < count; i++) {
        const srcA = prevLb[i * 2];
        const srcB = prevLb[i * 2 + 1];
        const sched = nextSchedule(false);
        const matchObj: FixtureMatch = {
          id: `lb_${lr}_${i + 1}`,
          matchNumber: matchCounter++,
          roundNumber: lr,
          roundLabel: label,
          matchCode: `LB${lr}-${i + 1}`,
          stage: 'losers_bracket',
          homeTeamId: null,
          homeTeamName: `Winner ${srcA.matchCode}`,
          awayTeamId: null,
          awayTeamName: `Winner ${srcB.matchCode}`,
          homeSourceLabel: `Winner ${srcA.matchCode}`,
          awaySourceLabel: `Winner ${srcB.matchCode}`,
          homeScore: null,
          awayScore: null,
          winnerTeamId: null,
          date: sched.date,
          time: sched.time,
          venue: config.defaultVenue || 'Main Ground',
          status: 'Scheduled',
        };
        srcA.nextWinnerMatchId = matchObj.id;
        srcA.nextWinnerSlot = 'home';
        srcB.nextWinnerMatchId = matchObj.id;
        srcB.nextWinnerSlot = 'away';
        roundList.push(matchObj);
        allMatches.push(matchObj);
      }
    }

    cleanLbRounds.push(roundList);
  }

  // 3. Grand Final (WB Final Winner vs LB Final Winner)
  const wbFinalMatch = wbRounds[wbRounds.length - 1][0];
  const lbFinalMatch = cleanLbRounds[cleanLbRounds.length - 1][0];
  const gfSched = nextSchedule(false);
  const grandFinal: FixtureMatch = {
    id: 'de_grand_final',
    matchNumber: matchCounter++,
    roundNumber: wbRoundCount + 1,
    roundLabel: 'Grand Final',
    matchCode: 'GF',
    stage: 'grand_final',
    homeTeamId: null,
    homeTeamName: `Winner ${wbFinalMatch.matchCode}`,
    awayTeamId: null,
    awayTeamName: `Winner ${lbFinalMatch.matchCode}`,
    homeSourceLabel: `Winner ${wbFinalMatch.matchCode}`,
    awaySourceLabel: `Winner ${lbFinalMatch.matchCode}`,
    homeScore: null,
    awayScore: null,
    winnerTeamId: null,
    date: gfSched.date,
    time: gfSched.time,
    venue: config.defaultVenue || 'Main Ground',
    status: 'Scheduled',
  };

  wbFinalMatch.nextWinnerMatchId = grandFinal.id;
  wbFinalMatch.nextWinnerSlot = 'home';
  lbFinalMatch.nextWinnerMatchId = grandFinal.id;
  lbFinalMatch.nextWinnerSlot = 'away';
  allMatches.push(grandFinal);

  return recalculateKnockoutProgression(allMatches);
}

/**
 * ECC Top 4 Playoff Bracket Generator (IPL / Pro Sports Page Playoff System)
 * Match 1 — Qualifier 1: 1st Position vs 2nd Position
 *   - Winner -> Grand Final (home)
 *   - Loser  -> Qualifier 2 (home)
 * Match 2 — Eliminator: 3rd Position vs 4th Position
 *   - Winner -> Qualifier 2 (away)
 *   - Loser  -> Eliminated
 * Match 3 — Qualifier 2: Qualifier 1 Loser vs Eliminator Winner
 *   - Winner -> Grand Final (away)
 *   - Loser  -> Eliminated
 * Match 4 — Grand Final: Qualifier 1 Winner vs Qualifier 2 Winner
 *   - Winner -> Tournament Champion
 */
export function generateTop4PlayoffBracket(
  top4Teams: TournamentTeam[],
  config: FixtureConfig
): FixtureMatch[] {
  if (top4Teams.length < 4) return [];

  const [first, second, third, fourth] = top4Teams;
  const interval = Math.max(15, config.intervalMinutes || 60);
  const venue = config.defaultVenue || 'Ghopkhali Sports Arena';

  const s1 = addMinutesToDateTime(config.startDate, config.startTime, 0);
  const s2 = addMinutesToDateTime(config.startDate, config.startTime, interval);
  const s3 = addMinutesToDateTime(config.startDate, config.startTime, interval * 2);
  const s4 = addMinutesToDateTime(config.startDate, config.startTime, interval * 3);

  const qualifier1: FixtureMatch = {
    id: 'ecc_q1',
    matchNumber: 1,
    roundNumber: 1,
    roundLabel: 'Qualifier 1',
    matchCode: 'QUALIFIER 1',
    stage: 'top4_playoff',
    homeTeamId: first.id,
    homeTeamName: first.name,
    homeLogoUrl: first.logoUrl,
    awayTeamId: second.id,
    awayTeamName: second.name,
    awayLogoUrl: second.logoUrl,
    homeScore: null,
    awayScore: null,
    winnerTeamId: null,
    winnerPathLabel: 'Winner → Grand Final',
    loserPathLabel: 'Loser → Qualifier 2',
    date: s1.date,
    time: s1.time,
    venue,
    status: 'Scheduled',
    nextWinnerMatchId: 'ecc_gf',
    nextWinnerSlot: 'home',
    nextLoserMatchId: 'ecc_q2',
    nextLoserSlot: 'home',
  };

  const eliminator: FixtureMatch = {
    id: 'ecc_elim',
    matchNumber: 2,
    roundNumber: 1,
    roundLabel: 'Eliminator',
    matchCode: 'ELIMINATOR',
    stage: 'top4_playoff',
    homeTeamId: third.id,
    homeTeamName: third.name,
    homeLogoUrl: third.logoUrl,
    awayTeamId: fourth.id,
    awayTeamName: fourth.name,
    awayLogoUrl: fourth.logoUrl,
    homeScore: null,
    awayScore: null,
    winnerTeamId: null,
    winnerPathLabel: 'Winner → Qualifier 2',
    loserPathLabel: 'Loser → Eliminated',
    date: s2.date,
    time: s2.time,
    venue,
    status: 'Scheduled',
    nextWinnerMatchId: 'ecc_q2',
    nextWinnerSlot: 'away',
  };

  const qualifier2: FixtureMatch = {
    id: 'ecc_q2',
    matchNumber: 3,
    roundNumber: 2,
    roundLabel: 'Qualifier 2',
    matchCode: 'QUALIFIER 2',
    stage: 'top4_playoff',
    homeTeamId: null,
    homeTeamName: 'Qualifier 1 Loser',
    awayTeamId: null,
    awayTeamName: 'Eliminator Winner',
    homeSourceLabel: 'Qualifier 1 Loser',
    awaySourceLabel: 'Eliminator Winner',
    homeScore: null,
    awayScore: null,
    winnerTeamId: null,
    winnerPathLabel: 'Winner → Grand Final',
    loserPathLabel: 'Loser → Eliminated',
    date: s3.date,
    time: s3.time,
    venue,
    status: 'Scheduled',
    nextWinnerMatchId: 'ecc_gf',
    nextWinnerSlot: 'away',
  };

  const grandFinal: FixtureMatch = {
    id: 'ecc_gf',
    matchNumber: 4,
    roundNumber: 3,
    roundLabel: 'Grand Final',
    matchCode: 'GRAND FINAL',
    stage: 'grand_final',
    homeTeamId: null,
    homeTeamName: 'Qualifier 1 Winner',
    awayTeamId: null,
    awayTeamName: 'Qualifier 2 Winner',
    homeSourceLabel: 'Qualifier 1 Winner',
    awaySourceLabel: 'Qualifier 2 Winner',
    homeScore: null,
    awayScore: null,
    winnerTeamId: null,
    winnerPathLabel: 'Winner → Tournament Champion',
    loserPathLabel: 'Loser → Runner-Up',
    date: s4.date,
    time: s4.time,
    venue,
    status: 'Scheduled',
  };

  return recalculateKnockoutProgression([
    qualifier1,
    eliminator,
    qualifier2,
    grandFinal,
  ]);
}

/**
 * Pure deterministic progression across Top 4 Playoff, Knockout & Double Elimination brackets:
 * Clears downstream propagated teams first, then walks matches in order to
 * propagate valid winners/losers (from Completed scores, Tiebreakers, Walkovers, or BYEs).
 */
export function recalculateKnockoutProgression(
  matches: FixtureMatch[]
): FixtureMatch[] {
  const cloned = matches.map((m) => ({ ...m }));
  const byId = new Map<string, FixtureMatch>();
  cloned.forEach((m) => byId.set(m.id, m));

  // Clear propagated team slots (matches that have source labels)
  cloned.forEach((m) => {
    if (m.homeSourceLabel) {
      m.homeTeamId = null;
      m.homeTeamName = m.homeSourceLabel;
      m.homeLogoUrl = undefined;
    }
    if (m.awaySourceLabel) {
      m.awayTeamId = null;
      m.awayTeamName = m.awaySourceLabel;
      m.awayLogoUrl = undefined;
    }
  });

  // Multiple passes ensure cascading BYE & Double Elimination / Playoff dependencies settle cleanly
  for (let pass = 0; pass < cloned.length; pass++) {
    let changed = false;

    cloned.forEach((m) => {
      // Auto-resolve BYE if a downstream LB/WB slot gets one real team + one BYE
      if (
        (m.homeTeamName === 'BYE' && m.awayTeamId) ||
        (m.awayTeamName === 'BYE' && m.homeTeamId)
      ) {
        const realId = m.homeTeamId ?? m.awayTeamId;
        if (!m.isBye || m.winnerTeamId !== realId) {
          m.isBye = true;
          m.status = 'Completed';
          m.winnerTeamId = realId;
          changed = true;
        }
      } else if (m.homeTeamName === 'BYE' && m.awayTeamName === 'BYE') {
        if (!m.isBye) {
          m.isBye = true;
          m.status = 'Completed';
          m.winnerTeamId = null;
          changed = true;
        }
      }

      // Determine winner & loser for completed matches
      let winnerId: string | null = null;
      let winnerName = 'BYE';
      let winnerLogo: string | undefined;
      let loserId: string | null = null;
      let loserName = 'BYE';
      let loserLogo: string | undefined;

      if (m.isBye) {
        if (m.homeTeamId) {
          winnerId = m.homeTeamId;
          winnerName = m.homeTeamName;
          winnerLogo = m.homeLogoUrl;
          loserId = null;
          loserName = 'BYE';
        } else if (m.awayTeamId) {
          winnerId = m.awayTeamId;
          winnerName = m.awayTeamName;
          winnerLogo = m.awayLogoUrl;
          loserId = null;
          loserName = 'BYE';
        }
      } else if (m.status === 'Completed' && m.homeTeamId && m.awayTeamId) {
        if (
          m.isWalkover &&
          m.winnerTeamId &&
          (m.winnerTeamId === m.homeTeamId || m.winnerTeamId === m.awayTeamId)
        ) {
          winnerId = m.winnerTeamId;
          if (winnerId === m.homeTeamId) {
            winnerName = m.homeTeamName;
            winnerLogo = m.homeLogoUrl;
            loserId = m.awayTeamId;
            loserName = m.awayTeamName;
            loserLogo = m.awayLogoUrl;
          } else {
            winnerName = m.awayTeamName;
            winnerLogo = m.awayLogoUrl;
            loserId = m.homeTeamId;
            loserName = m.homeTeamName;
            loserLogo = m.homeLogoUrl;
          }
        } else if (m.homeScore !== null && m.awayScore !== null) {
          if (m.homeScore > m.awayScore) {
            winnerId = m.homeTeamId;
            winnerName = m.homeTeamName;
            winnerLogo = m.homeLogoUrl;
            loserId = m.awayTeamId;
            loserName = m.awayTeamName;
            loserLogo = m.awayLogoUrl;
          } else if (m.awayScore > m.homeScore) {
            winnerId = m.awayTeamId;
            winnerName = m.awayTeamName;
            winnerLogo = m.awayLogoUrl;
            loserId = m.homeTeamId;
            loserName = m.homeTeamName;
            loserLogo = m.homeLogoUrl;
          } else if (
            m.winnerTeamId &&
            (m.winnerTeamId === m.homeTeamId || m.winnerTeamId === m.awayTeamId)
          ) {
            // Tiebreaker / Extra Time / Penalty Shootout / Super Over winner explicitly confirmed
            winnerId = m.winnerTeamId;
            if (winnerId === m.homeTeamId) {
              winnerName = m.homeTeamName;
              winnerLogo = m.homeLogoUrl;
              loserId = m.awayTeamId;
              loserName = m.awayTeamName;
              loserLogo = m.awayLogoUrl;
            } else {
              winnerName = m.awayTeamName;
              winnerLogo = m.awayLogoUrl;
              loserId = m.homeTeamId;
              loserName = m.homeTeamName;
              loserLogo = m.homeLogoUrl;
            }
          }
        }
      }

      if (m.winnerTeamId !== winnerId) {
        m.winnerTeamId = winnerId;
        changed = true;
      }

      if (winnerId && m.nextWinnerMatchId) {
        const nextM = byId.get(m.nextWinnerMatchId);
        if (nextM) {
          if (m.nextWinnerSlot === 'home' && nextM.homeTeamId !== winnerId) {
            nextM.homeTeamId = winnerId;
            nextM.homeTeamName = winnerName;
            nextM.homeLogoUrl = winnerLogo;
            changed = true;
          } else if (m.nextWinnerSlot === 'away' && nextM.awayTeamId !== winnerId) {
            nextM.awayTeamId = winnerId;
            nextM.awayTeamName = winnerName;
            nextM.awayLogoUrl = winnerLogo;
            changed = true;
          }
        }
      }

      if (m.nextLoserMatchId && m.status === 'Completed' && (winnerId || m.isBye)) {
        const nextL = byId.get(m.nextLoserMatchId);
        if (nextL) {
          if (
            m.nextLoserSlot === 'home' &&
            (nextL.homeTeamId !== loserId || nextL.homeTeamName !== loserName)
          ) {
            nextL.homeTeamId = loserId;
            nextL.homeTeamName = loserName;
            nextL.homeLogoUrl = loserLogo;
            changed = true;
          } else if (
            m.nextLoserSlot === 'away' &&
            (nextL.awayTeamId !== loserId || nextL.awayTeamName !== loserName)
          ) {
            nextL.awayTeamId = loserId;
            nextL.awayTeamName = loserName;
            nextL.awayLogoUrl = loserLogo;
            changed = true;
          }
        }
      }
    });

    if (!changed) break;
  }

  return cloned;
}

/**
 * Computes ECC Tournament Status progression across all 7 milestones:
 * League Stage -> Top 4 Qualified -> Qualifier 1 -> Eliminator -> Qualifier 2 -> Grand Final -> Champion
 */
export function computeTournamentProgress(workspace: TournamentWorkspace): {
  steps: TournamentStageStep[];
  championName: string | null;
  runnerUpName: string | null;
} {
  const excludeByeFromPlayed = workspace.config.excludeByeFromPlayed !== false;
  const statLeague = excludeByeFromPlayed
    ? workspace.leagueMatches.filter((m) => !m.isBye)
    : workspace.leagueMatches;
  const completedStatLeague = statLeague.filter((m) => m.status === 'Completed');
  const allLeaguePlayed =
    workspace.leagueMatches.length > 0 &&
    workspace.leagueMatches.every(
      (m) => m.status === 'Completed' || m.status === 'Cancelled'
    );
  const leagueDone = workspace.leagueCompletedConfirmed || allLeaguePlayed;

  const analysis =
    workspace.groups.length === 0 && workspace.teams.length >= 4
      ? analyzeTop4Qualification(
          workspace.teams,
          workspace.leagueMatches,
          workspace.tieBreakMatches || [],
          workspace.config,
          {
            leagueCompletedConfirmed: workspace.leagueCompletedConfirmed,
            countTieBreakInLeague: workspace.countTieBreakInLeague,
            top4Finalized: workspace.top4Finalized,
          }
        )
      : null;

  const q1 = workspace.knockoutMatches.find((m) => m.id === 'ecc_q1');
  const elim = workspace.knockoutMatches.find((m) => m.id === 'ecc_elim');
  const q2 = workspace.knockoutMatches.find((m) => m.id === 'ecc_q2');
  const gf =
    workspace.knockoutMatches.find((m) => m.id === 'ecc_gf') ||
    workspace.knockoutMatches.find(
      (m) => m.stage === 'grand_final' || m.matchCode === 'FINAL'
    );

  const hasTop4Playoff = Boolean(q1 && elim && q2 && gf);
  const hasBlockingTie = Boolean(analysis?.hasBlockingTie);
  const top4Qualified =
    !hasBlockingTie &&
    Boolean(
      workspace.top4Finalized ||
        (workspace.leagueCompletedConfirmed && workspace.knockoutMatches.length > 0) ||
        hasTop4Playoff
    );

  const q1Done = Boolean(q1 && q1.status === 'Completed' && q1.winnerTeamId);
  const elimDone = Boolean(elim && elim.status === 'Completed' && elim.winnerTeamId);
  const q2Done = Boolean(q2 && q2.status === 'Completed' && q2.winnerTeamId);
  const gfDone = Boolean(gf && gf.status === 'Completed' && gf.winnerTeamId);

  let championName: string | null = null;
  let runnerUpName: string | null = null;
  if (gfDone && gf) {
    if (gf.winnerTeamId === gf.homeTeamId) {
      championName = gf.homeTeamName;
      runnerUpName = gf.awayTeamName;
    } else {
      championName = gf.awayTeamName;
      runnerUpName = gf.homeTeamName;
    }
  }

  const getWinnerLabel = (m?: FixtureMatch) => {
    if (!m || m.status !== 'Completed' || !m.winnerTeamId) return 'Pending';
    return m.winnerTeamId === m.homeTeamId ? m.homeTeamName : m.awayTeamName;
  };

  const steps: TournamentStageStep[] = [
    {
      id: 'league_stage',
      label: 'League Stage',
      state: leagueDone ? 'completed' : statLeague.length > 0 ? 'active' : 'pending',
      detail:
        statLeague.length > 0
          ? `${completedStatLeague.length}/${statLeague.length} Played${
              workspace.leagueCompletedConfirmed ? ' · Confirmed' : ''
            }`
          : 'No league matches',
    },
    {
      id: 'top4_qualified',
      label: 'Top 4 Qualified',
      state: hasBlockingTie
        ? 'active'
        : top4Qualified
        ? 'completed'
        : leagueDone
        ? 'active'
        : 'pending',
      detail: hasBlockingTie
        ? `Tie-Break Required (${analysis?.blockingTieGroups[0]?.teams.length || 2} tied)`
        : top4Qualified
        ? 'Top 4 Locked'
        : leagueDone
        ? 'Ready to Finalize'
        : 'Awaiting League',
    },
    {
      id: 'qualifier_1',
      label: 'Qualifier 1',
      state: q1Done ? 'completed' : q1?.homeTeamId ? 'active' : 'pending',
      detail: q1Done ? `W: ${getWinnerLabel(q1)}` : '1st vs 2nd',
    },
    {
      id: 'eliminator',
      label: 'Eliminator',
      state: elimDone ? 'completed' : elim?.homeTeamId ? 'active' : 'pending',
      detail: elimDone ? `W: ${getWinnerLabel(elim)}` : '3rd vs 4th',
    },
    {
      id: 'qualifier_2',
      label: 'Qualifier 2',
      state: q2Done ? 'completed' : q2?.homeTeamId && q2?.awayTeamId ? 'active' : 'pending',
      detail: q2Done ? `W: ${getWinnerLabel(q2)}` : 'Q1 Loser vs Elim Winner',
    },
    {
      id: 'grand_final',
      label: 'Grand Final',
      state: gfDone ? 'completed' : gf?.homeTeamId && gf?.awayTeamId ? 'active' : 'pending',
      detail: gfDone ? `Winner: ${championName}` : 'Q1 Winner vs Q2 Winner',
    },
    {
      id: 'champion',
      label: 'Champion',
      state: championName ? 'completed' : 'pending',
      detail: championName || 'TBD',
    },
  ];

  return { steps, championName, runnerUpName };
}

/**
 * Automatic Boundary-Only Top-4 Progression Engine:
 * Runs when regular league fixtures are completed (or confirmed):
 * 1. Detects equal-point ties strictly affecting the Top 4 cutline or Q1/Elim seeding
 *    (excluding mathematically eliminated contenders).
 * 2. Automatically generates Tie-Break matches (or next round if still tied).
 * 3. Once settled with no blocking ties, automatically finalizes Top 4 and generates
 *    the ECC Top 4 Playoff Bracket without overwriting already-played knockout matches.
 */
export function reconcileTournamentProgression(
  workspace: TournamentWorkspace,
  options?: {
    autoGenerateTieBreak?: boolean;
    autoCreateKnockout?: boolean;
  }
): {
  workspace: TournamentWorkspace;
  autoGeneratedTieBreak: boolean;
  autoGeneratedRound: number | null;
  autoFinalizedTop4: boolean;
  autoGeneratedKnockout: boolean;
} {
  const noChange = {
    workspace,
    autoGeneratedTieBreak: false,
    autoGeneratedRound: null,
    autoFinalizedTop4: false,
    autoGeneratedKnockout: false,
  };

  if (workspace.teams.length < 4 || workspace.groups.length > 0) {
    return noChange;
  }

  if (workspace.leagueMatches.length === 0) {
    return noChange;
  }

  const allLeagueCompleted = workspace.leagueMatches.every(
    (m) => m.status === 'Completed' || m.status === 'Cancelled'
  );
  const leagueReady = allLeagueCompleted || workspace.leagueCompletedConfirmed;

  const hasPlayedKnockout = workspace.knockoutMatches.some(
    (m) =>
      !m.isBye &&
      (m.status === 'Completed' || m.homeScore !== null || m.awayScore !== null)
  );

  if (!leagueReady) {
    const shouldClearStalePlayoff =
      !hasPlayedKnockout &&
      workspace.knockoutFormat === 'top4_playoff' &&
      workspace.knockoutMatches.length > 0;

    if (!workspace.top4Finalized && !shouldClearStalePlayoff) {
      return noChange;
    }

    return {
      ...noChange,
      workspace: {
        ...workspace,
        top4Finalized: false,
        knockoutMatches: shouldClearStalePlayoff ? [] : workspace.knockoutMatches,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const format: TieBreakPlayoffFormat = workspace.tieBreakFormat || 'single';
  const analysis = analyzeTop4Qualification(
    workspace.teams,
    workspace.leagueMatches,
    workspace.tieBreakMatches || [],
    workspace.config,
    {
      leagueCompletedConfirmed: leagueReady,
      countTieBreakInLeague: workspace.countTieBreakInLeague,
      top4Finalized: workspace.top4Finalized,
    }
  );

  if (analysis.hasBlockingTie) {
    let nextTieBreakMatches = [...(workspace.tieBreakMatches || [])];
    let autoGeneratedTieBreak = false;
    let autoGeneratedRound: number | null = null;

    if (options?.autoGenerateTieBreak !== false) {
      analysis.blockingTieGroups.forEach((tg) => {
        if (tg.status !== 'needs_matches' && tg.status !== 'still_tied') return;
        const eligible = tg.teams.filter(
          (r) => r.canMathematicallyReachTop4 !== false
        );
        if (eligible.length < 2) return;

        const nextRound =
          tg.status === 'still_tied' ? (tg.latestRound || 1) + 1 : 1;
        const existingMax = Math.max(
          0,
          ...nextTieBreakMatches.map((m) => m.matchNumber)
        );
        const groupTeams: TournamentTeam[] = eligible.map((r, i) => ({
          id: r.teamId,
          name: r.teamName,
          logoUrl: r.logoUrl,
          seed: i + 1,
          groupId: r.groupId,
        }));

        const generated = generateTieBreakMatches(groupTeams, format, workspace.config, {
          tieBreakGroupId: tg.id,
          tieBreakRound: nextRound,
          startingMatchNumber: existingMax + 1,
        });

        if (generated.length > 0) {
          nextTieBreakMatches = [...nextTieBreakMatches, ...generated];
          autoGeneratedTieBreak = true;
          autoGeneratedRound = nextRound;
        }
      });
    }

    // Clear stale unplayed Top 4 playoff bracket if a newly opened boundary tie blocks it
    const shouldClearStalePlayoff =
      !hasPlayedKnockout &&
      workspace.knockoutFormat === 'top4_playoff' &&
      workspace.knockoutMatches.length > 0;

    return {
      workspace: {
        ...workspace,
        leagueCompletedConfirmed: leagueReady,
        top4Finalized: false,
        tieBreakMatches: nextTieBreakMatches,
        knockoutMatches: shouldClearStalePlayoff ? [] : workspace.knockoutMatches,
        updatedAt: new Date().toISOString(),
      },
      autoGeneratedTieBreak,
      autoGeneratedRound,
      autoFinalizedTop4: false,
      autoGeneratedKnockout: false,
    };
  }

  // Qualification is completely settled — confirm Top 4 & auto-generate ECC Top 4 Playoff
  if (analysis.orderedTop4.length >= 4) {
    const orderedTop4Teams: TournamentTeam[] = analysis.orderedTop4.map((r, idx) => ({
      id: r.teamId,
      name: r.teamName,
      logoUrl: r.logoUrl,
      seed: idx + 1,
    }));

    const wasFinalized = Boolean(workspace.top4Finalized);
    let nextKnockoutMatches = workspace.knockoutMatches;
    let nextKnockoutFormat = workspace.knockoutFormat;
    let nextKnockoutSourceLabel = workspace.knockoutSourceLabel;
    let autoGeneratedKnockout = false;

    if (options?.autoCreateKnockout !== false && !hasPlayedKnockout) {
      const q1 = workspace.knockoutMatches.find((m) => m.id === 'ecc_q1');
      const elim = workspace.knockoutMatches.find((m) => m.id === 'ecc_elim');
      const sameSeededTop4 = Boolean(
        q1 &&
          elim &&
          q1.homeTeamId === orderedTop4Teams[0].id &&
          q1.awayTeamId === orderedTop4Teams[1].id &&
          elim.homeTeamId === orderedTop4Teams[2].id &&
          elim.awayTeamId === orderedTop4Teams[3].id
      );

      if (
        workspace.knockoutMatches.length === 0 ||
        (workspace.knockoutFormat === 'top4_playoff' && !sameSeededTop4)
      ) {
        nextKnockoutMatches = generateTop4PlayoffBracket(
          orderedTop4Teams,
          workspace.config
        );
        nextKnockoutFormat = 'top4_playoff';
        nextKnockoutSourceLabel =
          'ECC Top 4 Playoff (Auto-Confirmed League Standings)';
        autoGeneratedKnockout = true;
      }
    }

    return {
      workspace: {
        ...workspace,
        leagueCompletedConfirmed: true,
        top4Finalized: true,
        knockoutMatches: nextKnockoutMatches,
        knockoutFormat: nextKnockoutFormat,
        knockoutSourceLabel: nextKnockoutSourceLabel,
        updatedAt: new Date().toISOString(),
      },
      autoGeneratedTieBreak: false,
      autoGeneratedRound: null,
      autoFinalizedTop4: !wasFinalized,
      autoGeneratedKnockout,
    };
  }

  return noChange;
}

