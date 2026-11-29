import { DEFAULT_SETTINGS, createDefaultTournament } from '../constants/sports';
import { AppSettings, LotteryDraw, Player, TournamentConfig } from '../types/tournament';

const KEYS = {
  ACTIVE_TOURNAMENT: 'gsa_lottery_active_tournament_v1',
  PLAYERS: 'gsa_lottery_players_v1',
  TOURNAMENTS: 'gsa_lottery_tournaments_v1',
  HISTORY: 'gsa_lottery_history_v1',
  ACTIVE_DRAW: 'gsa_lottery_active_draw_v1',
  SETTINGS: 'gsa_lottery_settings_v1',
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  const saved = safeParse<Partial<AppSettings>>(localStorage.getItem(KEYS.SETTINGS), {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export function loadActiveTournament(namingMode: 'numeric' | 'arena' = 'numeric'): TournamentConfig {
  if (typeof window === 'undefined') return createDefaultTournament(namingMode);
  const saved = safeParse<TournamentConfig | null>(localStorage.getItem(KEYS.ACTIVE_TOURNAMENT), null);
  return saved ?? createDefaultTournament(namingMode);
}

export function saveActiveTournament(tournament: TournamentConfig): void {
  localStorage.setItem(KEYS.ACTIVE_TOURNAMENT, JSON.stringify(tournament));
}

export function loadPlayers(): Player[] {
  if (typeof window === 'undefined') return [];
  return safeParse<Player[]>(localStorage.getItem(KEYS.PLAYERS), []);
}

export function savePlayers(players: Player[]): void {
  localStorage.setItem(KEYS.PLAYERS, JSON.stringify(players));
}

export function loadSavedTournaments(): TournamentConfig[] {
  if (typeof window === 'undefined') return [];
  return safeParse<TournamentConfig[]>(localStorage.getItem(KEYS.TOURNAMENTS), []);
}

export function saveTournamentsList(tournaments: TournamentConfig[]): void {
  localStorage.setItem(KEYS.TOURNAMENTS, JSON.stringify(tournaments));
}

export function loadLotteryHistory(): LotteryDraw[] {
  if (typeof window === 'undefined') return [];
  return safeParse<LotteryDraw[]>(localStorage.getItem(KEYS.HISTORY), []);
}

export function saveLotteryHistory(history: LotteryDraw[]): void {
  localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
}

export function loadActiveDraw(): LotteryDraw | null {
  if (typeof window === 'undefined') return null;
  return safeParse<LotteryDraw | null>(localStorage.getItem(KEYS.ACTIVE_DRAW), null);
}

export function saveActiveDraw(draw: LotteryDraw | null): void {
  if (!draw) {
    localStorage.removeItem(KEYS.ACTIVE_DRAW);
    return;
  }
  localStorage.setItem(KEYS.ACTIVE_DRAW, JSON.stringify(draw));
}

export function exportFullBackupJson(): string {
  const payload = {
    app: 'Automatic Sports Lottery Generator',
    host: 'Ghopkhali Sports Arena',
    exportedAt: new Date().toISOString(),
    activeTournament: loadActiveTournament(),
    players: loadPlayers(),
    savedTournaments: loadSavedTournaments(),
    history: loadLotteryHistory(),
    settings: loadSettings(),
  };
  return JSON.stringify(payload, null, 2);
}

export function clearAllLocalData(): void {
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
}

/**
 * Encodes a draw into a UTF-8 safe base64 URL hash payload so share links
 * can open directly in the same client-side application without a backend.
 */
export function encodeDrawToShareHash(draw: LotteryDraw): string {
  const compact = {
    dc: draw.drawCode,
    ca: draw.createdAt,
    t: {
      n: draw.tournamentSnapshot.name,
      sc: draw.tournamentSnapshot.sportCategory,
      cs: draw.tournamentSnapshot.customSportName,
      s: draw.tournamentSnapshot.season,
      d: draw.tournamentSnapshot.date,
      o: draw.tournamentSnapshot.organizer,
      lt: draw.tournamentSnapshot.lotteryTitle,
      tt: draw.tournamentSnapshot.totalTeams,
      ppt: draw.tournamentSnapshot.playersPerTeam,
      desc: draw.tournamentSnapshot.description,
    },
    tm: draw.teams.map((team) => ({
      num: team.teamNumber,
      n: team.name,
      c: team.color,
      l: team.logo,
      cap: team.captainId,
      p: team.players.map((p) => ({
        id: p.id,
        pc: p.playerCode,
        n: p.name,
        jn: p.jerseyNumber,
      })),
    })),
    res: draw.reservePlayers.map((p) => ({
      id: p.id,
      pc: p.playerCode,
      n: p.name,
      jn: p.jerseyNumber,
    })),
  };

  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeDrawFromShareHash(hashValue: string): LotteryDraw | null {
  try {
    const clean = hashValue.replace(/^#?draw=/, '').trim();
    if (!clean) return null;
    const base64 = clean.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const binary = atob(base64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const data = JSON.parse(json);
    if (!data || !Array.isArray(data.tm)) return null;

    const now = new Date().toISOString();
    const tournamentSnapshot: TournamentConfig = {
      id: `shared_${Date.now().toString(36)}`,
      name: data.t.n || 'Shared Tournament',
      sportCategory: data.t.sc || 'Football',
      customSportName: data.t.cs || '',
      season: data.t.s || '',
      date: data.t.d || '',
      organizer: data.t.o || 'Ghopkhali Sports Arena',
      lotteryTitle: data.t.lt || 'Official Team Allocation Draw',
      totalTeams: data.t.tt || data.tm.length,
      playersPerTeam: data.t.ppt || 5,
      teamNames: data.tm.map((x: { n: string }) => x.n),
      description: data.t.desc || '',
      extraStrategy: 'reserve',
      createdAt: data.ca || now,
      updatedAt: now,
    };

    return {
      id: `shared_draw_${Date.now().toString(36)}`,
      drawCode: data.dc || 'SHARED',
      tournamentId: tournamentSnapshot.id,
      tournamentSnapshot,
      teams: data.tm.map((t: any, idx: number) => ({
        id: `team_shared_${idx + 1}`,
        teamNumber: t.num || idx + 1,
        name: t.n,
        color: t.c,
        logo: t.l || 'shield',
        captainId: t.cap || null,
        tournamentName: tournamentSnapshot.name,
        revealed: true,
        players: (t.p || []).map((p: any) => ({
          id: p.id,
          playerCode: p.pc,
          name: p.n,
          jerseyNumber: p.jn || '',
          excluded: false,
          createdAt: now,
        })),
      })),
      reservePlayers: (data.res || []).map((p: any) => ({
        id: p.id,
        playerCode: p.pc,
        name: p.n,
        jerseyNumber: p.jn || '',
        excluded: false,
        createdAt: now,
      })),
      excludedPlayers: [],
      unassignedPlayers: [],
      locked: true,
      createdAt: data.ca || now,
      updatedAt: now,
    };
  } catch {
    return null;
  }
}
