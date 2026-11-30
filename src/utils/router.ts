import { LotteryMode } from '../types/tournament';
import { AppSection } from '../types/tournamentSystem';

export type HomeScrollTarget = 'top' | 'board-members' | 'official-notices' | 'contact';
export type AdminRouteTarget = 'login' | 'settings' | 'board';

export type ParsedRoute =
  | {
      kind: 'section';
      section: AppSection;
      lotteryView?: 'builder' | 'results';
      lotteryMode?: LotteryMode;
      scrollTarget?: HomeScrollTarget;
      matchCode?: string;
      adminModal?: AdminRouteTarget;
      canonicalPath: string;
    }
  | {
      kind: 'not_found';
      pathname: string;
    };

function getBasePath(): string {
  const raw = import.meta.env?.BASE_URL || '/';
  if (raw === './' || raw === '.') return '/';
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  return normalized.endsWith('/') ? normalized : `${normalized}/`;
}

export function stripBasePath(fullPathname: string): string {
  const base = getBasePath();
  let path = fullPathname || '/';
  if (base !== '/' && path.startsWith(base.slice(0, -1))) {
    path = path.slice(base.length - 1) || '/';
  }
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return path;
}

export function withBasePath(appPath: string): string {
  const base = getBasePath();
  const clean = appPath.startsWith('/') ? appPath : `/${appPath}`;
  if (base === '/') return clean;
  if (clean === '/') return base.slice(0, -1) || '/';
  return `${base.slice(0, -1)}${clean}`;
}

export function resolvePublicAssetPath(assetPath: string): string {
  if (!assetPath) return '';
  if (
    assetPath.startsWith('data:') ||
    assetPath.startsWith('http://') ||
    assetPath.startsWith('https://')
  ) {
    return assetPath;
  }
  return withBasePath(assetPath);
}

export function parseRoute(
  fullPathname = typeof window !== 'undefined' ? window.location.pathname : '/',
  hash = typeof window !== 'undefined' ? window.location.hash : ''
): ParsedRoute {
  const path = stripBasePath(fullPathname);
  const lower = path.toLowerCase();

  // Shared lottery draw hash always resolves cleanly to lottery results
  if (hash && hash.startsWith('#draw=') && (lower === '/' || lower === '/tournament/lottery' || lower === '/tournament/lottery/results' || lower === '/lottery')) {
    return {
      kind: 'section',
      section: 'lottery',
      lotteryView: 'results',
      canonicalPath: path,
    };
  }

  // Home & Community anchors
  if (lower === '/' || lower === '/home') {
    return {
      kind: 'section',
      section: 'home',
      scrollTarget: 'top',
      canonicalPath: '/',
    };
  }

  if (lower === '/board' || lower === '/board-members' || lower === '/members') {
    return {
      kind: 'section',
      section: 'home',
      scrollTarget: 'board-members',
      canonicalPath: '/board-members',
    };
  }

  if (lower === '/notices' || lower === '/official-notices') {
    return {
      kind: 'section',
      section: 'home',
      scrollTarget: 'official-notices',
      canonicalPath: '/notices',
    };
  }

  if (lower === '/contact') {
    return {
      kind: 'section',
      section: 'home',
      scrollTarget: 'contact',
      canonicalPath: '/contact',
    };
  }

  // Tournament Suite routes (both /tournament/... and direct aliases)
  if (
    lower === '/tournament' ||
    lower === '/tournament/lottery' ||
    lower === '/tournament/lottery/setup' ||
    lower === '/lottery'
  ) {
    return {
      kind: 'section',
      section: 'lottery',
      lotteryView: 'builder',
      canonicalPath: '/tournament/lottery',
    };
  }

  if (lower === '/tournament/lottery/results' || lower === '/lottery/results') {
    return {
      kind: 'section',
      section: 'lottery',
      lotteryView: 'results',
      lotteryMode: 'team',
      canonicalPath: '/tournament/lottery/results',
    };
  }

  if (
    lower === '/tournament/lottery/senior-junior' ||
    lower === '/lottery/senior-junior' ||
    lower === '/senior-junior-lottery'
  ) {
    return {
      kind: 'section',
      section: 'lottery',
      lotteryMode: 'senior_junior',
      canonicalPath: '/tournament/lottery/senior-junior',
    };
  }

  if (
    lower === '/tournament/fixtures' ||
    lower === '/tournament/fixture-generator' ||
    lower === '/fixtures' ||
    lower === '/fixture-generator'
  ) {
    return {
      kind: 'section',
      section: 'fixture_generator',
      canonicalPath: '/tournament/fixtures',
    };
  }

  if (
    lower === '/tournament/schedule' ||
    lower === '/tournament/match-schedule' ||
    lower === '/schedule' ||
    lower === '/match-schedule' ||
    lower === '/matches'
  ) {
    return {
      kind: 'section',
      section: 'match_schedule',
      canonicalPath: '/tournament/schedule',
    };
  }

  // Nested match detail route e.g. /tournament/schedule/M01 or /tournament/match/M01
  const matchNested = path.match(
    /^\/(?:tournament\/(?:schedule|match-schedule|match|matches)|matches|schedule)\/([^/]+)$/i
  );
  if (matchNested && matchNested[1]) {
    const code = decodeURIComponent(matchNested[1]).trim();
    return {
      kind: 'section',
      section: 'match_schedule',
      matchCode: code,
      canonicalPath: `/tournament/schedule/${encodeURIComponent(code)}`,
    };
  }

  if (
    lower === '/tournament/points-table' ||
    lower === '/tournament/standings' ||
    lower === '/points-table' ||
    lower === '/standings'
  ) {
    return {
      kind: 'section',
      section: 'points_table',
      canonicalPath: '/tournament/points-table',
    };
  }

  if (
    lower === '/tournament/knockout' ||
    lower === '/tournament/playoff' ||
    lower === '/tournament/playoffs' ||
    lower === '/knockout' ||
    lower === '/playoff'
  ) {
    return {
      kind: 'section',
      section: 'knockout_stage',
      canonicalPath: '/tournament/knockout',
    };
  }

  if (
    lower === '/tournament/results' ||
    lower === '/tournament-results' ||
    lower === '/results'
  ) {
    return {
      kind: 'section',
      section: 'tournament_results',
      canonicalPath: '/tournament/results',
    };
  }

  if (lower === '/tournament/announcements' || lower === '/announcements') {
    return {
      kind: 'section',
      section: 'announcements',
      canonicalPath: '/tournament/announcements',
    };
  }

  // Admin routes
  if (lower === '/admin' || lower === '/admin/login') {
    return {
      kind: 'section',
      section: 'lottery',
      adminModal: 'login',
      canonicalPath: lower,
    };
  }

  if (lower === '/admin/settings') {
    return {
      kind: 'section',
      section: 'lottery',
      adminModal: 'settings',
      canonicalPath: '/admin/settings',
    };
  }

  if (lower === '/admin/board' || lower === '/admin/board-members') {
    return {
      kind: 'section',
      section: 'home',
      adminModal: 'board',
      canonicalPath: '/admin/board',
    };
  }

  return {
    kind: 'not_found',
    pathname: path,
  };
}

export function getPathForSection(
  section: AppSection,
  options?: {
    lotteryView?: 'builder' | 'results';
    lotteryMode?: LotteryMode;
    scrollTarget?: HomeScrollTarget;
    matchCode?: string;
  }
): string {
  switch (section) {
    case 'home':
      if (options?.scrollTarget === 'board-members') return '/board-members';
      if (options?.scrollTarget === 'official-notices') return '/notices';
      if (options?.scrollTarget === 'contact') return '/contact';
      return '/';
    case 'lottery':
      if (options?.lotteryMode === 'senior_junior') {
        return '/tournament/lottery/senior-junior';
      }
      return options?.lotteryView === 'results'
        ? '/tournament/lottery/results'
        : '/tournament/lottery';
    case 'fixture_generator':
      return '/tournament/fixtures';
    case 'match_schedule':
      return options?.matchCode
        ? `/tournament/schedule/${encodeURIComponent(options.matchCode)}`
        : '/tournament/schedule';
    case 'points_table':
      return '/tournament/points-table';
    case 'knockout_stage':
      return '/tournament/knockout';
    case 'tournament_results':
      return '/tournament/results';
    case 'announcements':
      return '/tournament/announcements';
    default:
      return '/';
  }
}

export function pushAppUrl(appPath: string, replace = false): void {
  if (typeof window === 'undefined') return;
  const target = withBasePath(appPath);
  const current = window.location.pathname;
  if (current === target && !window.location.hash.startsWith('#draw=')) return;
  const method = replace ? 'replaceState' : 'pushState';
  window.history[method]({ appPath }, '', target);
}
