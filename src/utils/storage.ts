import { DEFAULT_TOURNAMENT_CONFIG } from '../constants/sports';
import { LotteryDraw, TournamentConfig } from '../types/tournament';

const KEYS = {
  CONFIG: 'gsa_simple_config_v2',
  PLAYERS_TEXT: 'gsa_simple_players_text_v2',
  LATEST_DRAW: 'gsa_simple_latest_draw_v2',
  HISTORY: 'gsa_simple_history_v2',
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadConfig(): TournamentConfig {
  if (typeof window === 'undefined') return DEFAULT_TOURNAMENT_CONFIG;
  return {
    ...DEFAULT_TOURNAMENT_CONFIG,
    ...safeParse<Partial<TournamentConfig>>(localStorage.getItem(KEYS.CONFIG), {}),
  };
}

export function saveConfig(config: TournamentConfig): void {
  localStorage.setItem(KEYS.CONFIG, JSON.stringify(config));
}

export function loadPlayersText(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(KEYS.PLAYERS_TEXT) ?? '';
}

export function savePlayersText(text: string): void {
  localStorage.setItem(KEYS.PLAYERS_TEXT, text);
}

export function loadLatestDraw(): LotteryDraw | null {
  if (typeof window === 'undefined') return null;
  return safeParse<LotteryDraw | null>(localStorage.getItem(KEYS.LATEST_DRAW), null);
}

export function saveLatestDraw(draw: LotteryDraw | null): void {
  if (!draw) {
    localStorage.removeItem(KEYS.LATEST_DRAW);
    return;
  }
  localStorage.setItem(KEYS.LATEST_DRAW, JSON.stringify(draw));
}

export function loadDrawHistory(): LotteryDraw[] {
  if (typeof window === 'undefined') return [];
  return safeParse<LotteryDraw[]>(localStorage.getItem(KEYS.HISTORY), []);
}

export function saveDrawHistory(history: LotteryDraw[]): void {
  localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
}

export function encodeDrawToShareHash(draw: LotteryDraw): string {
  const compact = {
    dc: draw.drawCode,
    tn: draw.tournamentName,
    sn: draw.sportName,
    lt: draw.lotteryTitle,
    df: draw.dateFormatted,
    ca: draw.createdAt,
    tp: draw.totalPlayers,
    ppt: draw.playersPerTeam,
    tm: draw.teams.map((t) => ({
      n: t.teamNumber,
      nm: t.name,
      rm: t.isRemainderTeam ? 1 : 0,
      p: t.players.map((pl) => pl.name),
    })),
    res: draw.reservePlayers.map((r) => r.name),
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
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || !Array.isArray(data.tm)) return null;

    return {
      id: `shared_${Date.now().toString(36)}`,
      drawCode: data.dc || 'SHARED',
      tournamentName: data.tn || 'GSA Tournament',
      sportName: data.sn || 'Football',
      lotteryTitle: data.lt || '',
      dateFormatted: data.df || new Date().toLocaleDateString(),
      createdAt: data.ca || new Date().toISOString(),
      totalPlayers: data.tp || 0,
      playersPerTeam: data.ppt || 2,
      totalTeams: data.tm.length,
      teams: data.tm.map((t: any, idx: number) => ({
        id: `team_${t.n || idx + 1}`,
        teamNumber: t.n || idx + 1,
        name: t.nm || `TEAM ${String(idx + 1).padStart(2, '0')}`,
        isRemainderTeam: Boolean(t.rm),
        players: (t.p || []).map((name: string, pIdx: number) => ({
          id: `sp_${idx}_${pIdx}`,
          name,
        })),
      })),
      reservePlayers: (data.res || []).map((name: string, idx: number) => ({
        id: `sr_${idx}`,
        name,
      })),
    };
  } catch {
    return null;
  }
}
