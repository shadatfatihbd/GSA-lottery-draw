import {
  BOARD_MEMBERS_SCHEMA_VERSION,
  mergeBoardMembersWithDefaults,
} from '../constants/boardMembers';
import { DEFAULT_TOURNAMENT_CONFIG } from '../constants/sports';
import {
  LotteryDraw,
  Player,
  RemainderStrategy,
  SeniorJuniorDraw,
  SeniorJuniorState,
  SportCategory,
  Team,
  TeamSize,
  TournamentConfig,
} from '../types/tournament';
import {
  Announcement,
  AnnouncementPriority,
  BoardMember,
  FixtureConfig,
  FixtureFormat,
  FixtureMatch,
  GamePresetId,
  GroupDistributionMethod,
  KnockoutBracketFormat,
  MatchResultType,
  MatchStage,
  MatchStatus,
  ParticipantMode,
  SportStatLabels,
  TieBreakPlayoffFormat,
  TieBreakRule,
  TieResolutionMethod,
  TournamentArchiveEntry,
  TournamentGroup,
  TournamentTeam,
  TournamentWorkspace,
} from '../types/tournamentSystem';
import { getGamePresetById, inferGamePresetFromSportName } from '../constants/gamePresets';
import { computePointsTable } from '../utils/fixtureEngine';
import { parsePlayerLines } from '../utils/lotteryEngine';
import {
  createDefaultFixtureConfig,
  createDefaultWorkspace,
} from '../utils/tournamentStorage';

export const GAS_WEB_APP_URL =
  import.meta.env?.VITE_GAS_WEB_APP_URL ||
  'https://script.google.com/macros/s/AKfycbxu23NhKxk87TGUmsX3AQkE5fraXl0plpy8yy2uVyvx8QiBl9kHeetTa_miqoXWzetLPw/exec';

export const SHEET_NAMES = [
  'Players',
  'LotteryResults',
  'Teams',
  'Fixtures',
  'MatchResults',
  'PointsTable',
  'Knockout',
  'Announcements',
  'Settings',
] as const;

export type SheetName = (typeof SHEET_NAMES)[number];
export type SheetRow = Record<string, unknown>;

export interface RawSheetsData {
  Players: SheetRow[];
  LotteryResults: SheetRow[];
  Teams: SheetRow[];
  Fixtures: SheetRow[];
  MatchResults: SheetRow[];
  PointsTable: SheetRow[];
  Knockout: SheetRow[];
  Announcements: SheetRow[];
  Settings: SheetRow[];
}

export interface AdminSession {
  token: string;
  username: string;
  expiresAt?: string;
}

export interface HydratedBackendState {
  lotteryConfig: TournamentConfig;
  playersText: string;
  currentDraw: LotteryDraw | null;
  history: LotteryDraw[];
  seniorJuniorState: SeniorJuniorState;
  workspace: TournamentWorkspace;
  archive: TournamentArchiveEntry[];
  announcements: Announcement[];
  boardMembers: BoardMember[];
  isDatabaseEmpty: boolean;
}

export class GasApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'GasApiError';
    this.status = status;
  }
}

export class GasAuthError extends GasApiError {
  constructor(message = 'Admin session expired or unauthorized. Please sign in again.') {
    super(message, 401);
    this.name = 'GasAuthError';
  }
}

interface GasEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  token?: string;
  sessionToken?: string;
  username?: string;
  expiresAt?: string;
}

const REQUEST_TIMEOUT_MS = 18000;

function isAuthFailureMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('unauthorized') ||
    lower.includes('access denied') ||
    lower.includes('invalid token') ||
    lower.includes('expired') ||
    lower.includes('not authenticated') ||
    lower.includes('session invalid')
  );
}

async function parseGasResponse<T>(res: Response): Promise<GasEnvelope<T>> {
  const rawText = await res.text();
  if (!res.ok) {
    throw new GasApiError(`Backend HTTP ${res.status}: Unable to reach database service.`, res.status);
  }
  const trimmed = rawText.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    throw new GasApiError(
      'Received an unexpected response from the Google Apps Script service. Please verify deployment access.'
    );
  }
  try {
    return JSON.parse(trimmed) as GasEnvelope<T>;
  } catch {
    throw new GasApiError('Failed to parse backend JSON response.');
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      redirect: 'follow',
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new GasApiError('Backend request timed out. Please check your connection and try again.');
    }
    throw new GasApiError(
      err instanceof Error ? `Network error: ${err.message}` : 'Network error connecting to backend.'
    );
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function requestGet<T>(params?: Record<string, string>): Promise<GasEnvelope<T>> {
  const url = new URL(GAS_WEB_APP_URL);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') url.searchParams.set(k, v);
    });
  }
  const res = await fetchWithTimeout(url.toString(), { method: 'GET' });
  const json = await parseGasResponse<T>(res);
  if (!json.success) {
    const errMsg = json.error || json.message || 'Backend read request failed.';
    if (isAuthFailureMessage(errMsg)) {
      throw new GasAuthError(errMsg);
    }
    throw new GasApiError(errMsg);
  }
  return json;
}

async function requestPost<T>(body: Record<string, unknown>): Promise<GasEnvelope<T>> {
  const res = await fetchWithTimeout(GAS_WEB_APP_URL, {
    method: 'POST',
    // text/plain avoids CORS OPTIONS preflight against Google Apps Script web apps
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  const json = await parseGasResponse<T>(res);
  if (!json.success) {
    const errMsg = json.error || json.message || 'Backend action failed.';
    if (isAuthFailureMessage(errMsg)) {
      throw new GasAuthError(errMsg);
    }
    throw new GasApiError(errMsg);
  }
  return json;
}

// ============================================================================
// LOW-LEVEL GAS API CALLS
// ============================================================================

export async function fetchPublicDatabase(): Promise<RawSheetsData> {
  const envelope = await requestGet<Partial<RawSheetsData>>({ action: 'public' });
  const raw = envelope.data || {};
  return {
    Players: Array.isArray(raw.Players) ? raw.Players : [],
    LotteryResults: Array.isArray(raw.LotteryResults) ? raw.LotteryResults : [],
    Teams: Array.isArray(raw.Teams) ? raw.Teams : [],
    Fixtures: Array.isArray(raw.Fixtures) ? raw.Fixtures : [],
    MatchResults: Array.isArray(raw.MatchResults) ? raw.MatchResults : [],
    PointsTable: Array.isArray(raw.PointsTable) ? raw.PointsTable : [],
    Knockout: Array.isArray(raw.Knockout) ? raw.Knockout : [],
    Announcements: Array.isArray(raw.Announcements) ? raw.Announcements : [],
    Settings: Array.isArray(raw.Settings) ? raw.Settings : [],
  };
}

export async function readSheet(sheet: SheetName, token?: string): Promise<SheetRow[]> {
  const params: Record<string, string> = { action: 'read', sheet };
  if (token) params.token = token;
  const envelope = await requestGet<SheetRow[]>(params);
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function loginAdmin(username: string, password: string): Promise<AdminSession> {
  const cleanUser = username.trim();
  const payload: Record<string, unknown> = {
    action: 'login',
    password,
  };
  if (cleanUser) {
    payload.username = cleanUser;
  }

  const envelope = await requestPost<{
    token?: string;
    sessionToken?: string;
    username?: string;
    expiresAt?: string;
  }>(payload);

  const token =
    envelope.token ||
    envelope.sessionToken ||
    envelope.data?.token ||
    envelope.data?.sessionToken;

  if (!token || typeof token !== 'string') {
    throw new GasApiError('Authentication succeeded but no session token was returned.');
  }

  return {
    token,
    username: envelope.username || envelope.data?.username || cleanUser || 'Admin',
    expiresAt: envelope.expiresAt || envelope.data?.expiresAt,
  };
}

export async function logoutAdmin(token: string): Promise<void> {
  if (!token) return;
  try {
    await requestPost({ action: 'logout', token });
  } catch {
    // Clearing client memory session still proceeds safely on network/logout errors
  }
}

export async function writeSheet(
  token: string,
  sheet: SheetName,
  rows: SheetRow[],
  mode: 'replace' | 'append' = 'replace'
): Promise<void> {
  if (!token) {
    throw new GasAuthError('Admin authentication required before saving changes.');
  }
  await requestPost({
    action: 'write',
    token,
    sheet,
    mode,
    data: rows,
    rows,
  });
}

export async function deleteFromSheet(
  token: string,
  sheet: SheetName,
  options: { id?: string; clearAll?: boolean } = {}
): Promise<void> {
  if (!token) {
    throw new GasAuthError('Admin authentication required before deleting records.');
  }
  await requestPost({
    action: 'delete',
    token,
    sheet,
    ...(options.id ? { id: options.id } : {}),
    ...(options.clearAll ? { clearAll: true } : {}),
  });
}

// ============================================================================
// DEFENSIVE FIELD NORMALIZATION HELPERS (GOOGLE SHEETS <-> APP TYPES)
// ============================================================================

function getField(row: SheetRow, ...candidates: string[]): unknown {
  for (const key of candidates) {
    if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
      return row[key];
    }
  }
  const lowerMap = new Map<string, unknown>();
  Object.entries(row).forEach(([k, v]) => {
    lowerMap.set(k.toLowerCase().replace(/[\s_-]+/g, ''), v);
  });
  for (const key of candidates) {
    const normalized = key.toLowerCase().replace(/[\s_-]+/g, '');
    const found = lowerMap.get(normalized);
    if (found !== undefined && found !== null && found !== '') {
      return found;
    }
  }
  return undefined;
}

function asString(val: unknown, fallback = ''): string {
  if (val === undefined || val === null) return fallback;
  return String(val);
}

function asNumber(val: unknown, fallback: number | null = null): number | null {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function asBoolean(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const clean = val.trim().toLowerCase();
    if (clean === 'true' || clean === '1' || clean === 'yes') return true;
    if (clean === 'false' || clean === '0' || clean === 'no') return false;
  }
  return fallback;
}

function safeJsonParse<T>(val: unknown, fallback: T): T {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'object') return val as T;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function parseTeamSize(val: unknown, fallback: TeamSize = 2): TeamSize {
  const n = asNumber(val, fallback);
  if (n && n >= 2 && n <= 11) return Math.round(n) as TeamSize;
  return fallback;
}

function parseSettingsMap(rows: SheetRow[]): Map<string, string> {
  const map = new Map<string, string>();
  rows.forEach((row) => {
    const k = getField(row, 'key', 'settingKey', 'name', 'Key');
    const v = getField(row, 'value', 'settingValue', 'val', 'Value');
    if (k !== undefined) {
      map.set(String(k), v !== undefined ? String(v) : '');
    }
    // Also support direct object-column format on Settings sheet
    Object.entries(row).forEach(([col, cell]) => {
      if (
        col !== 'key' &&
        col !== 'value' &&
        col !== 'Key' &&
        col !== 'Value' &&
        cell !== undefined &&
        cell !== null &&
        cell !== ''
      ) {
        map.set(col, typeof cell === 'object' ? JSON.stringify(cell) : String(cell));
      }
    });
  });
  return map;
}

function parsePlayersFromRows(rows: SheetRow[]): string {
  if (!rows.length) return '';
  const sorted = [...rows].sort((a, b) => {
    const oa = asNumber(getField(a, 'order', 'index', 'serial', 'sl'), 0) ?? 0;
    const ob = asNumber(getField(b, 'order', 'index', 'serial', 'sl'), 0) ?? 0;
    return oa - ob;
  });
  return sorted
    .map((r) =>
      asString(getField(r, 'name', 'playerName', 'Player Name', 'player', 'fullName')).trim()
    )
    .filter(Boolean)
    .join('\n');
}

function parseLotteryDrawsFromRows(rows: SheetRow[]): LotteryDraw[] {
  if (!rows.length) return [];
  const draws: LotteryDraw[] = [];

  rows.forEach((row, idx) => {
    const embeddedJson = getField(row, 'drawJson', 'json', 'payload');
    if (embeddedJson) {
      const parsed = safeJsonParse<LotteryDraw | null>(embeddedJson, null);
      if (parsed && Array.isArray(parsed.teams)) {
        draws.push(parsed);
        return;
      }
    }

    const teamsRaw = safeJsonParse<Team[]>(getField(row, 'teamsJson', 'teams'), []);
    const reserveRaw = safeJsonParse<Player[]>(
      getField(row, 'reservePlayersJson', 'reservePlayers', 'reserves'),
      []
    );
    const id = asString(getField(row, 'id', 'drawId'), `draw_${idx + 1}`);
    const drawCode = asString(getField(row, 'drawCode', 'code'), `ECC-${idx + 1}`);
    const tournamentName = asString(
      getField(row, 'tournamentName', 'tournament'),
      'ECC Tournament'
    );
    const sportName = asString(getField(row, 'sportName', 'sport'), 'Football');
    const lotteryTitle = asString(getField(row, 'lotteryTitle', 'title'), '');
    const createdAt = asString(getField(row, 'createdAt', 'timestamp'), new Date().toISOString());
    const dateFormatted = asString(
      getField(row, 'dateFormatted', 'date'),
      new Date(createdAt).toLocaleDateString()
    );
    const playersPerTeam = parseTeamSize(getField(row, 'playersPerTeam', 'teamSize'), 2);
    const totalPlayers = asNumber(getField(row, 'totalPlayers'), 0) ?? 0;
    const totalTeams = asNumber(getField(row, 'totalTeams'), teamsRaw.length) ?? teamsRaw.length;

    if (teamsRaw.length > 0 || totalPlayers > 0) {
      draws.push({
        id,
        drawCode,
        tournamentName,
        sportName,
        lotteryTitle,
        dateFormatted,
        createdAt,
        totalPlayers,
        playersPerTeam,
        totalTeams,
        teams: teamsRaw,
        reservePlayers: reserveRaw,
      });
    }
  });

  return draws.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function parseTeamsFromRows(rows: SheetRow[]): TournamentTeam[] {
  return rows
    .map((row, idx): TournamentTeam | null => {
      const name = asString(getField(row, 'name', 'teamName', 'Team Name')).trim();
      if (!name) return null;
      return {
        id: asString(getField(row, 'id', 'teamId'), `team_${idx + 1}`),
        name,
        seed: asNumber(getField(row, 'seed', 'order', 'teamNumber'), idx + 1) ?? idx + 1,
        groupId: asString(getField(row, 'groupId', 'group'), '') || undefined,
        logoUrl: asString(getField(row, 'logoUrl', 'logo'), '') || undefined,
      };
    })
    .filter((t): t is TournamentTeam => Boolean(t))
    .sort((a, b) => a.seed - b.seed);
}

function parseMatchesFromRows(
  rows: SheetRow[],
  defaultStage: MatchStage = 'league'
): FixtureMatch[] {
  return rows
    .map((row, idx): FixtureMatch | null => {
      const homeTeamName = asString(
        getField(row, 'homeTeamName', 'homeTeam', 'Home Team', 'team1', 'home')
      ).trim();
      const awayTeamName = asString(
        getField(row, 'awayTeamName', 'awayTeam', 'Away Team', 'team2', 'away')
      ).trim();
      if (!homeTeamName && !awayTeamName) return null;

      // Filter out any legacy BYE fixtures — BYE system has been permanently removed
      const isBye = asBoolean(getField(row, 'isBye'), false);
      if (
        isBye ||
        homeTeamName.toUpperCase() === 'BYE' ||
        awayTeamName.toUpperCase() === 'BYE'
      ) {
        return null;
      }

      const matchNumber = asNumber(getField(row, 'matchNumber', 'no'), idx + 1) ?? idx + 1;
      const roundNumber = asNumber(getField(row, 'roundNumber', 'round'), 1) ?? 1;
      const statusRaw = asString(getField(row, 'status'), 'Pending') as MatchStatus;
      const validStatuses: MatchStatus[] = [
        'Pending',
        'Scheduled',
        'Live',
        'Completed',
        'Postponed',
        'Cancelled',
      ];
      const status = validStatuses.includes(statusRaw) ? statusRaw : 'Pending';

      const homeTeamId = asString(getField(row, 'homeTeamId'), '') || null;
      const homeLogoUrl = asString(getField(row, 'homeLogoUrl'), '') || undefined;
      const awayTeamId = asString(getField(row, 'awayTeamId'), '') || null;
      const awayLogoUrl = asString(getField(row, 'awayLogoUrl'), '') || undefined;
      const winnerTeamId = asString(getField(row, 'winnerTeamId'), '') || null;
      const homeScore = asNumber(getField(row, 'homeScore'), null);
      const awayScore = asNumber(getField(row, 'awayScore'), null);

      const rawResultType = asString(getField(row, 'resultType'), '').toLowerCase();
      let resultType: MatchResultType | null =
        rawResultType === 'home_win' ||
        rawResultType === 'away_win' ||
        rawResultType === 'draw'
          ? (rawResultType as MatchResultType)
          : null;

      if (!resultType && status === 'Completed') {
        if (winnerTeamId && homeTeamId && winnerTeamId === homeTeamId) {
          resultType = 'home_win';
        } else if (winnerTeamId && awayTeamId && winnerTeamId === awayTeamId) {
          resultType = 'away_win';
        } else if (homeScore !== null && awayScore !== null) {
          if (homeScore > awayScore) resultType = 'home_win';
          else if (awayScore > homeScore) resultType = 'away_win';
          else resultType = 'draw';
        }
      }

      return {
        id: asString(getField(row, 'id', 'matchId'), `match_${idx + 1}`),
        matchNumber,
        roundNumber,
        roundLabel: asString(getField(row, 'roundLabel'), `Round ${roundNumber}`),
        matchCode: asString(
          getField(row, 'matchCode', 'code'),
          `M${String(matchNumber).padStart(2, '0')}`
        ),
        stage: (asString(getField(row, 'stage'), defaultStage) as MatchStage) || defaultStage,
        groupId: asString(getField(row, 'groupId'), '') || undefined,
        groupName: asString(getField(row, 'groupName'), '') || undefined,
        tieBreakGroupId: asString(getField(row, 'tieBreakGroupId'), '') || undefined,
        tieBreakRound: asNumber(getField(row, 'tieBreakRound'), null) ?? undefined,
        homeTeamId,
        homeTeamName: homeTeamName || 'TBD',
        homeLogoUrl,
        awayTeamId,
        awayTeamName: awayTeamName || 'TBD',
        awayLogoUrl,
        homeSourceLabel: asString(getField(row, 'homeSourceLabel'), '') || undefined,
        awaySourceLabel: asString(getField(row, 'awaySourceLabel'), '') || undefined,
        homeScore,
        awayScore,
        winnerTeamId,
        resultType,
        tieResolutionMethod:
          (asString(getField(row, 'tieResolutionMethod'), '') as TieResolutionMethod) ||
          undefined,
        tieResolutionNote: asString(getField(row, 'tieResolutionNote'), '') || undefined,
        winnerPathLabel: asString(getField(row, 'winnerPathLabel'), '') || undefined,
        loserPathLabel: asString(getField(row, 'loserPathLabel'), '') || undefined,
        isWalkover: asBoolean(getField(row, 'isWalkover'), false),
        isBye: false,
        byeResult: null,
        date: asString(getField(row, 'date'), new Date().toISOString().split('T')[0]),
        time: asString(getField(row, 'time'), '15:00'),
        venue: asString(getField(row, 'venue'), 'Ghopkhali Sports Arena'),
        status,
        nextWinnerMatchId: asString(getField(row, 'nextWinnerMatchId'), '') || undefined,
        nextWinnerSlot:
          (asString(getField(row, 'nextWinnerSlot'), '') as 'home' | 'away') || undefined,
        nextLoserMatchId: asString(getField(row, 'nextLoserMatchId'), '') || undefined,
        nextLoserSlot:
          (asString(getField(row, 'nextLoserSlot'), '') as 'home' | 'away') || undefined,
      };
    })
    .filter((m): m is FixtureMatch => Boolean(m))
    .sort((a, b) => a.matchNumber - b.matchNumber);
}

function parseAnnouncementsFromRows(rows: SheetRow[]): Announcement[] {
  return rows
    .map((row, idx): Announcement | null => {
      const title = asString(getField(row, 'title', 'headline', 'Title')).trim();
      const message = asString(getField(row, 'message', 'body', 'content', 'Message')).trim();
      if (!title && !message) return null;
      const priorityRaw = asString(getField(row, 'priority', 'level'), 'normal').toLowerCase();
      const priority: AnnouncementPriority =
        priorityRaw === 'urgent' || priorityRaw === 'important' ? priorityRaw : 'normal';
      return {
        id: asString(getField(row, 'id'), `ann_${idx + 1}`),
        title: title || 'Tournament Notice',
        message,
        priority,
        pinned: asBoolean(getField(row, 'pinned'), false),
        createdAt: asString(getField(row, 'createdAt', 'date'), new Date().toISOString()),
        updatedAt: asString(getField(row, 'updatedAt'), '') || undefined,
        author: asString(getField(row, 'author', 'postedBy'), 'ECC Tournament Admin'),
      };
    })
    .filter((a): a is Announcement => Boolean(a))
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
}

export function hydrateStateFromSheets(raw: RawSheetsData): HydratedBackendState {
  const settingsMap = parseSettingsMap(raw.Settings);

  const sportCategoryRaw = settingsMap.get('sportCategory') as SportCategory | undefined;
  const validCategories: SportCategory[] = [
    'Football',
    'Cricket',
    'Badminton',
    'eSports Ludo',
    'Carrom',
    'Chess',
    'Esports',
    'Other',
  ];
  const sportCategory: SportCategory =
    sportCategoryRaw && validCategories.includes(sportCategoryRaw)
      ? sportCategoryRaw
      : DEFAULT_TOURNAMENT_CONFIG.sportCategory;

  const remainderRaw = settingsMap.get('remainderStrategy') as RemainderStrategy | undefined;
  const remainderStrategy: RemainderStrategy =
    remainderRaw === 'extra_team' || remainderRaw === 'balance' ? remainderRaw : 'reserve';

  const lotteryConfig: TournamentConfig = {
    tournamentName:
      settingsMap.get('lotteryTournamentName') ||
      settingsMap.get('tournamentName') ||
      DEFAULT_TOURNAMENT_CONFIG.tournamentName,
    sportCategory,
    customSportName: settingsMap.get('customSportName') || '',
    lotteryTitle: settingsMap.get('lotteryTitle') || DEFAULT_TOURNAMENT_CONFIG.lotteryTitle,
    playersPerTeam: parseTeamSize(settingsMap.get('playersPerTeam'), 2),
    remainderStrategy,
  };

  const playersText = parsePlayersFromRows(raw.Players);
  const history = parseLotteryDrawsFromRows(raw.LotteryResults);
  const currentDraw = history[0] || null;

  const hydratedSportName =
    settingsMap.get('sportName') ||
    (lotteryConfig.sportCategory === 'Other'
      ? lotteryConfig.customSportName || 'Football'
      : lotteryConfig.sportCategory);

  const defaultFixtureCfg = createDefaultFixtureConfig(
    settingsMap.get('tournamentName') || lotteryConfig.tournamentName,
    hydratedSportName
  );

  const rawPresetId = settingsMap.get('gamePresetId') as GamePresetId | undefined;
  const inferredPreset = rawPresetId
    ? getGamePresetById(rawPresetId)
    : inferGamePresetFromSportName(hydratedSportName);

  const savedStatLabels = safeJsonParse<Partial<SportStatLabels>>(
    settingsMap.get('statLabelsJson'),
    {}
  );

  const participantModeRaw = settingsMap.get('participantMode');
  const participantMode: ParticipantMode =
    participantModeRaw === 'players' ? 'players' : 'teams';

  const hydratedFormat =
    (settingsMap.get('fixtureFormat') as FixtureFormat) || defaultFixtureCfg.fixtureFormat;
  const rawMatchFrequency = asNumber(settingsMap.get('matchFrequency'), null);
  const matchFrequency: 1 | 2 =
    rawMatchFrequency === 2 || hydratedFormat === 'double_round_robin' ? 2 : 1;

  const fixtureConfig: FixtureConfig = {
    ...defaultFixtureCfg,
    tournamentName: settingsMap.get('tournamentName') || defaultFixtureCfg.tournamentName,
    sportName: hydratedSportName,
    gamePresetId: inferredPreset.id,
    participantMode,
    allowDraws: settingsMap.has('allowDraws')
      ? asBoolean(settingsMap.get('allowDraws'), inferredPreset.allowDraws)
      : inferredPreset.allowDraws,
    excludeByeFromPlayed: true,
    statLabels: { ...inferredPreset.statLabels, ...savedStatLabels },
    fixtureFormat: hydratedFormat,
    matchFrequency,
    matchFormat: settingsMap.get('matchFormat') || defaultFixtureCfg.matchFormat,
    matchDuration: settingsMap.get('matchDuration') || defaultFixtureCfg.matchDuration,
    defaultVenue: settingsMap.get('defaultVenue') || defaultFixtureCfg.defaultVenue,
    startDate: settingsMap.get('startDate') || defaultFixtureCfg.startDate,
    startTime: settingsMap.get('startTime') || defaultFixtureCfg.startTime,
    intervalMinutes:
      asNumber(settingsMap.get('intervalMinutes'), defaultFixtureCfg.intervalMinutes) ?? 60,
    groupCount: asNumber(settingsMap.get('groupCount'), defaultFixtureCfg.groupCount) ?? 2,
    teamsPerGroup: asNumber(settingsMap.get('teamsPerGroup'), defaultFixtureCfg.teamsPerGroup) ?? 4,
    qualifyPerGroup:
      asNumber(settingsMap.get('qualifyPerGroup'), defaultFixtureCfg.qualifyPerGroup) ?? 2,
    groupDistribution:
      (settingsMap.get('groupDistribution') as GroupDistributionMethod) ||
      defaultFixtureCfg.groupDistribution,
    reverseSecondLeg: settingsMap.has('reverseSecondLeg')
      ? asBoolean(settingsMap.get('reverseSecondLeg'), defaultFixtureCfg.reverseSecondLeg)
      : defaultFixtureCfg.reverseSecondLeg,
    includeThirdPlace: settingsMap.has('includeThirdPlace')
      ? asBoolean(settingsMap.get('includeThirdPlace'), defaultFixtureCfg.includeThirdPlace)
      : defaultFixtureCfg.includeThirdPlace,
    pointRules: {
      win: asNumber(settingsMap.get('pointsWin'), inferredPreset.defaultPointRules.win) ?? 3,
      draw: asNumber(settingsMap.get('pointsDraw'), inferredPreset.defaultPointRules.draw) ?? 1,
      loss: asNumber(settingsMap.get('pointsLoss'), inferredPreset.defaultPointRules.loss) ?? 0,
    },
    tieBreakRule:
      (settingsMap.get('tieBreakRule') as TieBreakRule) || defaultFixtureCfg.tieBreakRule,
    defaultTieResolution:
      (settingsMap.get('defaultTieResolution') as TieResolutionMethod) ||
      defaultFixtureCfg.defaultTieResolution,
  };

  let teams = parseTeamsFromRows(raw.Teams);
  const allFixtureMatches = parseMatchesFromRows(raw.Fixtures, 'league');

  // Overlay latest MatchResults onto Fixtures (both league & tie-break) by id or matchCode
  if (raw.MatchResults.length > 0 && allFixtureMatches.length > 0) {
    const resultById = new Map<string, SheetRow>();
    const resultByCode = new Map<string, SheetRow>();
    raw.MatchResults.forEach((r) => {
      const id = asString(getField(r, 'id', 'matchId'));
      const code = asString(getField(r, 'matchCode', 'code'));
      if (id) resultById.set(id, r);
      if (code) resultByCode.set(code, r);
    });
    allFixtureMatches.forEach((m) => {
      const resRow = resultById.get(m.id) || resultByCode.get(m.matchCode);
      if (resRow) {
        const hs = asNumber(getField(resRow, 'homeScore'), m.homeScore);
        const as = asNumber(getField(resRow, 'awayScore'), m.awayScore);
        const st = asString(getField(resRow, 'status'), m.status) as MatchStatus;
        const winId = asString(getField(resRow, 'winnerTeamId'), m.winnerTeamId || '');
        const winnerName = asString(getField(resRow, 'winnerName'), '').trim().toLowerCase();
        const resTypeRaw = asString(getField(resRow, 'resultType'), '').trim().toLowerCase();

        m.homeScore = hs;
        m.awayScore = as;
        m.status = st;
        m.winnerTeamId = winId || null;

        if (
          resTypeRaw === 'home_win' ||
          resTypeRaw === 'away_win' ||
          resTypeRaw === 'draw'
        ) {
          m.resultType = resTypeRaw as MatchResultType;
        } else if (st === 'Completed') {
          if (winnerName === 'draw') {
            m.resultType = 'draw';
          } else if (winId && m.homeTeamId && winId === m.homeTeamId) {
            m.resultType = 'home_win';
          } else if (winId && m.awayTeamId && winId === m.awayTeamId) {
            m.resultType = 'away_win';
          } else if (hs !== null && as !== null) {
            m.resultType = hs > as ? 'home_win' : as > hs ? 'away_win' : 'draw';
          }
        }
      }
    });
  }

  const leagueMatches = allFixtureMatches.filter((m) => m.stage !== 'tiebreak');
  const tieBreakMatchesFromFixtures = allFixtureMatches.filter((m) => m.stage === 'tiebreak');
  const tieBreakMatchesFallback = safeJsonParse<FixtureMatch[]>(
    settingsMap.get('tieBreakMatchesJson'),
    []
  );
  const tieBreakMatches =
    tieBreakMatchesFromFixtures.length > 0
      ? tieBreakMatchesFromFixtures
      : tieBreakMatchesFallback;

  // Fallback: if Teams sheet is empty but PointsTable has teams, restore teams cleanly
  if (teams.length === 0 && raw.PointsTable.length > 0) {
    teams = raw.PointsTable.map((r, idx): TournamentTeam | null => {
      const name = asString(getField(r, 'teamName', 'name', 'Team')).trim();
      if (!name) return null;
      return {
        id: asString(getField(r, 'teamId', 'id'), `team_${idx + 1}`),
        name,
        seed: asNumber(getField(r, 'position', 'seed'), idx + 1) ?? idx + 1,
        groupId: asString(getField(r, 'groupId'), '') || undefined,
      };
    }).filter((t): t is TournamentTeam => Boolean(t));
  }

  const groups = safeJsonParse<TournamentGroup[]>(settingsMap.get('groupsJson'), []);
  const knockoutMatches = parseMatchesFromRows(raw.Knockout, 'knockout');
  const archive = safeJsonParse<TournamentArchiveEntry[]>(settingsMap.get('archiveJson'), []);
  const announcements = parseAnnouncementsFromRows(raw.Announcements);
  const savedBoard = safeJsonParse<Partial<BoardMember>[] | null>(
    settingsMap.get('boardMembersJson'),
    null
  );
  const hydratedBoardWithPhotos = (savedBoard || []).map((item) => {
    const slotNum = typeof item?.slot === 'number' ? item.slot : undefined;
    const perSlotPhoto = slotNum ? settingsMap.get(`boardPhoto_${slotNum}`) : undefined;
    return {
      ...item,
      photoUrl:
        typeof perSlotPhoto === 'string' && perSlotPhoto.trim()
          ? perSlotPhoto.trim()
          : item.photoUrl || '',
    };
  });
  // Also apply any boardPhoto_<slot> entries even if boardMembersJson has not been saved yet
  for (let slot = 1; slot <= 25; slot += 1) {
    const photo = settingsMap.get(`boardPhoto_${slot}`);
    if (photo && !hydratedBoardWithPhotos.some((b) => b.slot === slot)) {
      hydratedBoardWithPhotos.push({ slot, photoUrl: photo.trim() });
    }
  }
  const boardSchemaVersion = settingsMap.get('boardMembersSchemaVersion');
  const boardMembers = mergeBoardMembersWithDefaults(
    hydratedBoardWithPhotos.length > 0 ? hydratedBoardWithPhotos : null,
    boardSchemaVersion
  );

  const defaultWs = createDefaultWorkspace(fixtureConfig.tournamentName, fixtureConfig.sportName);
  const tieBreakFormatRaw = settingsMap.get('tieBreakFormat');
  const tieBreakFormat: TieBreakPlayoffFormat =
    tieBreakFormatRaw === 'two_match' ? 'two_match' : 'single';

  const workspace: TournamentWorkspace = {
    ...defaultWs,
    config: fixtureConfig,
    teams,
    groups,
    leagueMatches,
    tieBreakMatches,
    tieBreakFormat,
    countTieBreakInLeague: asBoolean(settingsMap.get('countTieBreakInLeague'), false),
    top4Finalized: asBoolean(settingsMap.get('top4Finalized'), false),
    leagueCompletedConfirmed: asBoolean(settingsMap.get('leagueCompletedConfirmed'), false),
    knockoutMatches,
    knockoutFormat:
      (settingsMap.get('knockoutFormat') as KnockoutBracketFormat) || defaultWs.knockoutFormat,
    knockoutSourceLabel:
      settingsMap.get('knockoutSourceLabel') || defaultWs.knockoutSourceLabel,
    updatedAt: settingsMap.get('updatedAt') || defaultWs.updatedAt,
  };

  const isDatabaseEmpty =
    raw.Players.length === 0 &&
    raw.LotteryResults.length === 0 &&
    raw.Teams.length === 0 &&
    raw.Fixtures.length === 0 &&
    raw.MatchResults.length === 0 &&
    raw.PointsTable.length === 0 &&
    raw.Knockout.length === 0 &&
    raw.Announcements.length === 0 &&
    raw.Settings.length === 0;

  const rawSjSeniors = safeJsonParse<unknown>(
    settingsMap.get('seniorJuniorSeniorsJson'),
    []
  );
  const rawSjJuniors = safeJsonParse<unknown>(
    settingsMap.get('seniorJuniorJuniorsJson'),
    []
  );
  const rawSjHistory = safeJsonParse<unknown>(
    settingsMap.get('seniorJuniorHistoryJson'),
    []
  );
  const sjSeniors = Array.isArray(rawSjSeniors)
    ? rawSjSeniors.map((n) => String(n).trim()).filter(Boolean)
    : [];
  const sjJuniors = Array.isArray(rawSjJuniors)
    ? rawSjJuniors.map((n) => String(n).trim()).filter(Boolean)
    : [];
  const sjHistory: SeniorJuniorDraw[] = Array.isArray(rawSjHistory)
    ? rawSjHistory
        .filter(
          (d): d is SeniorJuniorDraw =>
            Boolean(d && typeof d === 'object' && Array.isArray((d as SeniorJuniorDraw).pairs))
        )
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];
  const sjCurrentId = settingsMap.get('seniorJuniorCurrentId') || '';
  const sjCurrentDraw =
    sjCurrentId === '__NONE__'
      ? null
      : sjHistory.find((d) => d.id === sjCurrentId) || sjHistory[0] || null;

  const seniorJuniorState: SeniorJuniorState = {
    seniors: sjSeniors,
    juniors: sjJuniors,
    currentDraw: sjCurrentDraw,
    history: sjHistory,
  };

  return {
    lotteryConfig,
    playersText,
    currentDraw,
    history,
    seniorJuniorState,
    workspace,
    archive,
    announcements,
    boardMembers,
    isDatabaseEmpty,
  };
}

// ============================================================================
// DOMAIN SERIALIZERS & PROTECTED ADMIN SHEET SYNC CALLS
// ============================================================================

export function serializePlayersRows(
  playersText: string,
  config: TournamentConfig
): SheetRow[] {
  const names = parsePlayerLines(playersText);
  const now = new Date().toISOString();
  const sportName =
    config.sportCategory === 'Other'
      ? config.customSportName.trim() || 'Other Sport'
      : config.sportCategory;
  return names.map((name, idx) => ({
    id: `pl_${idx + 1}`,
    order: idx + 1,
    name,
    tournamentName: config.tournamentName,
    sportName,
    updatedAt: now,
  }));
}

export function serializeLotteryDrawsRows(history: LotteryDraw[]): SheetRow[] {
  return history.slice(0, 30).map((d) => ({
    id: d.id,
    drawCode: d.drawCode,
    tournamentName: d.tournamentName,
    sportName: d.sportName,
    lotteryTitle: d.lotteryTitle,
    dateFormatted: d.dateFormatted,
    createdAt: d.createdAt,
    totalPlayers: d.totalPlayers,
    playersPerTeam: d.playersPerTeam,
    totalTeams: d.totalTeams,
    teamsSummary: d.teams.map((t) => `${t.name}: ${t.players.map((p) => p.name).join(', ')}`).join(' | '),
    teamsJson: JSON.stringify(d.teams),
    reservePlayersJson: JSON.stringify(d.reservePlayers),
  }));
}

export function serializeTeamsRows(
  teams: TournamentTeam[],
  groups: TournamentGroup[]
): SheetRow[] {
  const groupNameById = new Map(groups.map((g) => [g.id, g.name]));
  return teams.map((t) => ({
    id: t.id,
    seed: t.seed,
    name: t.name,
    groupId: t.groupId || '',
    groupName: t.groupId ? groupNameById.get(t.groupId) || '' : '',
    logoUrl: t.logoUrl || '',
  }));
}

export function serializeMatchRows(matches: FixtureMatch[]): SheetRow[] {
  return matches
    .filter((m) => !m.isBye)
    .map((m) => ({
      id: m.id,
      matchNumber: m.matchNumber,
      roundNumber: m.roundNumber,
      roundLabel: m.roundLabel,
      matchCode: m.matchCode,
      stage: m.stage,
      groupId: m.groupId || '',
      groupName: m.groupName || '',
      tieBreakGroupId: m.tieBreakGroupId || '',
      tieBreakRound: m.tieBreakRound !== undefined ? m.tieBreakRound : '',
      homeTeamId: m.homeTeamId || '',
      homeTeamName: m.homeTeamName,
      homeSourceLabel: m.homeSourceLabel || '',
      awayTeamId: m.awayTeamId || '',
      awayTeamName: m.awayTeamName,
      awaySourceLabel: m.awaySourceLabel || '',
      homeScore: m.homeScore !== null ? m.homeScore : '',
      awayScore: m.awayScore !== null ? m.awayScore : '',
      winnerTeamId: m.winnerTeamId || '',
      resultType: m.resultType || '',
      tieResolutionMethod: m.tieResolutionMethod || '',
      tieResolutionNote: m.tieResolutionNote || '',
      winnerPathLabel: m.winnerPathLabel || '',
      loserPathLabel: m.loserPathLabel || '',
      isWalkover: Boolean(m.isWalkover),
      isBye: false,
      byeResult: '',
      date: m.date,
      time: m.time,
      venue: m.venue,
      status: m.status,
      nextWinnerMatchId: m.nextWinnerMatchId || '',
      nextWinnerSlot: m.nextWinnerSlot || '',
      nextLoserMatchId: m.nextLoserMatchId || '',
      nextLoserSlot: m.nextLoserSlot || '',
    }));
}

export function serializeMatchResultsRows(matches: FixtureMatch[]): SheetRow[] {
  const now = new Date().toISOString();
  return matches
    .filter(
      (m) =>
        !m.isBye &&
        (m.status === 'Completed' ||
          m.status === 'Live' ||
          m.homeScore !== null ||
          m.awayScore !== null ||
          Boolean(m.resultType))
    )
    .map((m) => {
      const winnerName =
        m.resultType === 'draw'
          ? 'Draw'
          : m.resultType === 'home_win' || (m.winnerTeamId && m.winnerTeamId === m.homeTeamId)
          ? m.homeTeamName
          : m.resultType === 'away_win' || (m.winnerTeamId && m.winnerTeamId === m.awayTeamId)
          ? m.awayTeamName
          : m.status === 'Completed' &&
            m.homeScore !== null &&
            m.awayScore !== null &&
            m.homeScore === m.awayScore
          ? 'Draw'
          : '';
      return {
        id: m.id,
        matchNumber: m.matchNumber,
        matchCode: m.matchCode,
        roundLabel: m.roundLabel,
        stage: m.stage,
        groupName: m.groupName || '',
        homeTeamId: m.homeTeamId || '',
        homeTeamName: m.homeTeamName,
        awayTeamId: m.awayTeamId || '',
        awayTeamName: m.awayTeamName,
        homeScore: m.homeScore !== null ? m.homeScore : '',
        awayScore: m.awayScore !== null ? m.awayScore : '',
        winnerTeamId: m.winnerTeamId || '',
        winnerName,
        resultType: m.resultType || '',
        byeResult: '',
        status: m.status,
        date: m.date,
        time: m.time,
        venue: m.venue,
        updatedAt: now,
      };
    });
}

export function serializePointsTableRows(workspace: TournamentWorkspace): SheetRow[] {
  if (workspace.teams.length === 0) return [];
  const overall = computePointsTable(
    workspace.teams,
    workspace.leagueMatches,
    workspace.config,
    {
      top4Labels: true,
      tieBreakMatches: workspace.countTieBreakInLeague
        ? workspace.tieBreakMatches
        : undefined,
    }
  );
  return overall.map((row) => ({
    position: row.position,
    teamId: row.teamId,
    teamName: row.teamName,
    groupId: row.groupId || '',
    groupName: row.groupName || '',
    played: row.played,
    wins: row.wins,
    draws: row.draws,
    losses: row.losses,
    gf: row.gf,
    ga: row.ga,
    gd: row.gd,
    points: row.points,
    qualified: Boolean(row.qualified),
    qualificationLabel: row.qualificationLabel || '',
  }));
}

export function serializeAnnouncementsRows(announcements: Announcement[]): SheetRow[] {
  return announcements.map((a) => ({
    id: a.id,
    title: a.title,
    message: a.message,
    priority: a.priority,
    pinned: Boolean(a.pinned),
    createdAt: a.createdAt,
    updatedAt: a.updatedAt || a.createdAt,
    author: a.author || 'ECC Tournament Admin',
  }));
}

function capJsonArrayByLength<T>(items: T[], maxChars = 42000): string {
  const sliced = items.slice(0, 20);
  while (sliced.length > 1 && JSON.stringify(sliced).length > maxChars) {
    sliced.pop();
  }
  return JSON.stringify(sliced);
}

export function serializeSettingsRows(
  lotteryConfig: TournamentConfig,
  workspace: TournamentWorkspace,
  archive: TournamentArchiveEntry[],
  boardMembers?: BoardMember[],
  seniorJuniorState?: SeniorJuniorState
): SheetRow[] {
  const entries: Array<[string, string | number | boolean]> = [
    ['lotteryTournamentName', lotteryConfig.tournamentName],
    ['sportCategory', lotteryConfig.sportCategory],
    ['customSportName', lotteryConfig.customSportName],
    ['lotteryTitle', lotteryConfig.lotteryTitle],
    ['playersPerTeam', lotteryConfig.playersPerTeam],
    ['remainderStrategy', lotteryConfig.remainderStrategy],
    ['tournamentName', workspace.config.tournamentName],
    ['sportName', workspace.config.sportName],
    ['gamePresetId', workspace.config.gamePresetId || 'football'],
    ['participantMode', workspace.config.participantMode || 'teams'],
    ['allowDraws', workspace.config.allowDraws ?? true],
    ['excludeByeFromPlayed', true],
    ['statLabelsJson', JSON.stringify(workspace.config.statLabels || {})],
    ['fixtureFormat', workspace.config.fixtureFormat],
    [
      'matchFrequency',
      workspace.config.matchFrequency ||
        (workspace.config.fixtureFormat === 'double_round_robin' ? 2 : 1),
    ],
    ['matchFormat', workspace.config.matchFormat],
    ['matchDuration', workspace.config.matchDuration],
    ['defaultVenue', workspace.config.defaultVenue],
    ['startDate', workspace.config.startDate],
    ['startTime', workspace.config.startTime],
    ['intervalMinutes', workspace.config.intervalMinutes],
    ['groupCount', workspace.config.groupCount],
    ['teamsPerGroup', workspace.config.teamsPerGroup],
    ['qualifyPerGroup', workspace.config.qualifyPerGroup],
    ['groupDistribution', workspace.config.groupDistribution],
    ['reverseSecondLeg', workspace.config.reverseSecondLeg],
    ['includeThirdPlace', workspace.config.includeThirdPlace],
    ['pointsWin', workspace.config.pointRules.win],
    ['pointsDraw', workspace.config.pointRules.draw],
    ['pointsLoss', workspace.config.pointRules.loss],
    ['tieBreakRule', workspace.config.tieBreakRule],
    ['defaultTieResolution', workspace.config.defaultTieResolution],
    ['leagueCompletedConfirmed', workspace.leagueCompletedConfirmed],
    ['tieBreakFormat', workspace.tieBreakFormat || 'single'],
    ['countTieBreakInLeague', Boolean(workspace.countTieBreakInLeague)],
    ['top4Finalized', Boolean(workspace.top4Finalized)],
    ['tieBreakMatchesJson', JSON.stringify(workspace.tieBreakMatches || [])],
    ['knockoutFormat', workspace.knockoutFormat],
    ['knockoutSourceLabel', workspace.knockoutSourceLabel],
    ['groupsJson', JSON.stringify(workspace.groups)],
    ['archiveJson', JSON.stringify(archive.slice(0, 20))],
    ...(seniorJuniorState
      ? [
          [
            'seniorJuniorSeniorsJson',
            JSON.stringify(seniorJuniorState.seniors || []),
          ] as [string, string],
          [
            'seniorJuniorJuniorsJson',
            JSON.stringify(seniorJuniorState.juniors || []),
          ] as [string, string],
          [
            'seniorJuniorHistoryJson',
            capJsonArrayByLength(seniorJuniorState.history || []),
          ] as [string, string],
          [
            'seniorJuniorCurrentId',
            seniorJuniorState.currentDraw?.id || '__NONE__',
          ] as [string, string],
        ]
      : []),
    ...(boardMembers && boardMembers.length > 0
      ? [
          ['boardMembersSchemaVersion', BOARD_MEMBERS_SCHEMA_VERSION] as [string, string],
          [
            'boardMembersJson',
            JSON.stringify(
              boardMembers.map(({ slot, id, name, designation, isReserved }) => ({
                slot,
                id,
                name,
                designation,
                isReserved: Boolean(isReserved),
              }))
            ),
          ] as [string, string],
          ...boardMembers
            .filter((m) => Boolean(m.photoUrl && m.photoUrl.trim()))
            .map((m) => [`boardPhoto_${m.slot}`, m.photoUrl.trim()] as [string, string]),
        ]
      : []),
    ['updatedAt', workspace.updatedAt || new Date().toISOString()],
  ];

  return entries.map(([key, value]) => ({
    key,
    value: String(value),
  }));
}

export async function syncPlayersSheet(
  token: string,
  playersText: string,
  config: TournamentConfig
): Promise<void> {
  await writeSheet(token, 'Players', serializePlayersRows(playersText, config), 'replace');
}

export async function syncLotterySheet(
  token: string,
  history: LotteryDraw[]
): Promise<void> {
  await writeSheet(token, 'LotteryResults', serializeLotteryDrawsRows(history), 'replace');
}

export async function syncTeamsSheet(
  token: string,
  teams: TournamentTeam[],
  groups: TournamentGroup[]
): Promise<void> {
  await writeSheet(token, 'Teams', serializeTeamsRows(teams, groups), 'replace');
}

export async function syncFixturesAndResultsSheets(
  token: string,
  workspace: TournamentWorkspace
): Promise<void> {
  const combinedMatches = [
    ...workspace.leagueMatches,
    ...(workspace.tieBreakMatches || []),
  ];
  await Promise.all([
    writeSheet(token, 'Fixtures', serializeMatchRows(combinedMatches), 'replace'),
    writeSheet(
      token,
      'MatchResults',
      serializeMatchResultsRows(combinedMatches),
      'replace'
    ),
    writeSheet(token, 'PointsTable', serializePointsTableRows(workspace), 'replace'),
  ]);
}

export async function syncKnockoutSheet(
  token: string,
  knockoutMatches: FixtureMatch[]
): Promise<void> {
  await writeSheet(token, 'Knockout', serializeMatchRows(knockoutMatches), 'replace');
}

export async function syncAnnouncementsSheet(
  token: string,
  announcements: Announcement[]
): Promise<void> {
  await writeSheet(
    token,
    'Announcements',
    serializeAnnouncementsRows(announcements),
    'replace'
  );
}

export async function syncSettingsSheet(
  token: string,
  lotteryConfig: TournamentConfig,
  workspace: TournamentWorkspace,
  archive: TournamentArchiveEntry[],
  boardMembers?: BoardMember[],
  seniorJuniorState?: SeniorJuniorState
): Promise<void> {
  await writeSheet(
    token,
    'Settings',
    serializeSettingsRows(
      lotteryConfig,
      workspace,
      archive,
      boardMembers,
      seniorJuniorState
    ),
    'replace'
  );
}

export async function syncAllSheets(
  token: string,
  state: {
    lotteryConfig: TournamentConfig;
    playersText: string;
    history: LotteryDraw[];
    seniorJuniorState?: SeniorJuniorState;
    workspace: TournamentWorkspace;
    archive: TournamentArchiveEntry[];
    announcements: Announcement[];
    boardMembers?: BoardMember[];
  }
): Promise<void> {
  await Promise.all([
    syncPlayersSheet(token, state.playersText, state.lotteryConfig),
    syncLotterySheet(token, state.history),
    syncTeamsSheet(token, state.workspace.teams, state.workspace.groups),
    syncFixturesAndResultsSheets(token, state.workspace),
    syncKnockoutSheet(token, state.workspace.knockoutMatches),
    syncAnnouncementsSheet(token, state.announcements),
    syncSettingsSheet(
      token,
      state.lotteryConfig,
      state.workspace,
      state.archive,
      state.boardMembers,
      state.seniorJuniorState
    ),
  ]);
}
