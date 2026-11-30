import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CloudCheck,
  Database,
  Loader2,
  Megaphone,
  RefreshCw,
} from 'lucide-react';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { AnnouncementsView } from './components/AnnouncementsView';
import { FixtureGeneratorView } from './components/FixtureGeneratorView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HistoryModal } from './components/HistoryModal';
import { HomePage } from './components/HomePage';
import { KnockoutStageView } from './components/KnockoutStageView';
import { LotteryBuilder } from './components/LotteryBuilder';
import { LotteryDrawStage } from './components/LotteryDrawStage';
import { LotteryResults } from './components/LotteryResults';
import { MatchScheduleView } from './components/MatchScheduleView';
import { NotFoundView } from './components/NotFoundView';
import { PointsTableView } from './components/PointsTableView';
import { SeniorJuniorLotteryView } from './components/SeniorJuniorLotteryView';
import { TournamentResultsView } from './components/TournamentResultsView';
import { DEFAULT_BOARD_MEMBERS } from './constants/boardMembers';
import { DEFAULT_TOURNAMENT_CONFIG } from './constants/sports';
import {
  AdminSession,
  fetchPublicDatabase,
  GasAuthError,
  hydrateStateFromSheets,
  logoutAdmin,
  syncAllSheets,
  syncAnnouncementsSheet,
  syncFixturesAndResultsSheets,
  syncKnockoutSheet,
  syncLotterySheet,
  syncPlayersSheet,
  syncSettingsSheet,
  syncTeamsSheet,
} from './services/gasApi';
import {
  LotteryDraw,
  LotteryMode,
  SeniorJuniorDraw,
  SeniorJuniorState,
  TournamentConfig,
} from './types/tournament';
import {
  Announcement,
  AppSection,
  BoardMember,
  FixtureConfig,
  FixtureMatch,
  KnockoutBracketFormat,
  TieBreakPlayoffFormat,
  TournamentArchiveEntry,
  TournamentTeam,
  TournamentWorkspace,
} from './types/tournamentSystem';
import {
  computeTournamentProgress,
  generateDoubleEliminationBracket,
  generateSingleEliminationBracket,
  generateTop4PlayoffBracket,
  recalculateKnockoutProgression,
  reconcileTournamentProgression,
} from './utils/fixtureEngine';
import { parsePlayerLines, runAutomaticLottery } from './utils/lotteryEngine';
import {
  AdminRouteTarget,
  getPathForSection,
  HomeScrollTarget,
  ParsedRoute,
  parseRoute,
  pushAppUrl,
} from './utils/router';
import { decodeDrawFromShareHash } from './utils/storage';
import { createDefaultWorkspace } from './utils/tournamentStorage';

export default function App() {
  const [initialRoute] = useState<ParsedRoute>(() => parseRoute());
  const [notFoundPath, setNotFoundPath] = useState<string | null>(() =>
    initialRoute.kind === 'not_found' ? initialRoute.pathname : null
  );
  const [homeScrollTarget, setHomeScrollTarget] = useState<HomeScrollTarget | null>(() =>
    initialRoute.kind === 'section' ? initialRoute.scrollTarget ?? null : null
  );
  const [highlightedMatchCode, setHighlightedMatchCode] = useState<string | null>(() =>
    initialRoute.kind === 'section' ? initialRoute.matchCode ?? null : null
  );

  const [config, setConfig] = useState<TournamentConfig>(DEFAULT_TOURNAMENT_CONFIG);
  const [playersText, setPlayersText] = useState<string>('');
  const [currentDraw, setCurrentDraw] = useState<LotteryDraw | null>(null);
  const [history, setHistory] = useState<LotteryDraw[]>([]);
  const [activeView, setActiveView] = useState<'builder' | 'results'>(() =>
    initialRoute.kind === 'section' && initialRoute.lotteryView
      ? initialRoute.lotteryView
      : 'builder'
  );
  const [lotteryMode, setLotteryMode] = useState<LotteryMode>(() =>
    initialRoute.kind === 'section' && initialRoute.lotteryMode
      ? initialRoute.lotteryMode
      : 'team'
  );
  const [seniorJuniorState, setSeniorJuniorState] = useState<SeniorJuniorState>({
    seniors: [],
    juniors: [],
    currentDraw: null,
    history: [],
  });
  const [activeSection, setActiveSection] = useState<AppSection>(() =>
    initialRoute.kind === 'section' ? initialRoute.section : 'home'
  );
  const [isDrawing, setIsDrawing] = useState(false);
  const [pendingDraw, setPendingDraw] = useState<LotteryDraw | null>(null);
  const [revealAnimate, setRevealAnimate] = useState(false);
  const [justCompletedDraw, setJustCompletedDraw] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  // Tournament Fixture / Schedule / Points / Knockout / Announcements / ECC Board State
  const [workspace, setWorkspace] = useState<TournamentWorkspace>(() =>
    createDefaultWorkspace()
  );
  const [archive, setArchive] = useState<TournamentArchiveEntry[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [boardMembers, setBoardMembers] = useState<BoardMember[]>(
    DEFAULT_BOARD_MEMBERS
  );

  // Backend Session (in-memory only), Loading & Sync Status
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(() =>
    initialRoute.kind === 'section' && Boolean(initialRoute.adminModal)
  );
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'tournament' | 'board'>(() =>
    initialRoute.kind === 'section' && initialRoute.adminModal === 'board'
      ? 'board'
      : 'tournament'
  );
  const [focusBoardSlot, setFocusBoardSlot] = useState<number | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(() =>
    initialRoute.kind === 'section' && initialRoute.adminModal
      ? 'Administrator sign-in is required to access admin controls.'
      : null
  );
  const [isLoadingCloud, setIsLoadingCloud] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncStatusLabel, setSyncStatusLabel] = useState<string | null>(null);
  const [isDatabaseEmpty, setIsDatabaseEmpty] = useState(false);

  const isAdmin = Boolean(adminSession?.token);
  const playersDebounceRef = useRef<number | null>(null);
  const settingsDebounceRef = useRef<number | null>(null);
  const pendingAdminRouteRef = useRef<AdminRouteTarget | null>(
    initialRoute.kind === 'section' ? initialRoute.adminModal ?? null : null
  );
  const mutationQueueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const workspaceRef = useRef<TournamentWorkspace>(workspace);
  workspaceRef.current = workspace;
  const seniorJuniorRef = useRef<SeniorJuniorState>(seniorJuniorState);
  seniorJuniorRef.current = seniorJuniorState;

  const navigateToSection = useCallback(
    (
      sec: AppSection,
      options?: {
        lotteryView?: 'builder' | 'results';
        lotteryMode?: LotteryMode;
        scrollTarget?: HomeScrollTarget;
        matchCode?: string | null;
        replace?: boolean;
        skipScrollTop?: boolean;
      }
    ) => {
      setNotFoundPath(null);
      setActiveSection(sec);
      const nextLotteryView =
        options?.lotteryView ?? (sec === 'lottery' ? activeView : undefined);
      const nextLotteryMode =
        options?.lotteryMode ?? (sec === 'lottery' ? lotteryMode : undefined);
      if (options?.lotteryView) {
        setActiveView(options.lotteryView);
      }
      if (options?.lotteryMode) {
        setLotteryMode(options.lotteryMode);
      }
      setHomeScrollTarget(sec === 'home' ? options?.scrollTarget ?? 'top' : null);
      setHighlightedMatchCode(
        sec === 'match_schedule' ? options?.matchCode ?? null : null
      );

      const targetPath = getPathForSection(sec, {
        lotteryView: nextLotteryView,
        lotteryMode: nextLotteryMode,
        scrollTarget: options?.scrollTarget,
        matchCode: options?.matchCode || undefined,
      });
      pushAppUrl(targetPath, Boolean(options?.replace));

      const scrollingToHomeAnchor =
        sec === 'home' && options?.scrollTarget && options.scrollTarget !== 'top';
      if (!options?.skipScrollTop && !scrollingToHomeAnchor) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeView, lotteryMode]
  );

  const selectLotterySubView = useCallback((view: 'builder' | 'results') => {
    setJustCompletedDraw(false);
    setRevealAnimate(false);
    setNotFoundPath(null);
    setLotteryMode('team');
    setActiveView(view);
    setActiveSection('lottery');
    pushAppUrl(
      getPathForSection('lottery', { lotteryView: view, lotteryMode: 'team' })
    );
  }, []);

  const selectLotteryMode = useCallback(
    (mode: LotteryMode) => {
      setNotFoundPath(null);
      setLotteryMode(mode);
      setActiveSection('lottery');
      pushAppUrl(
        getPathForSection('lottery', {
          lotteryView: activeView,
          lotteryMode: mode,
        })
      );
    },
    [activeView]
  );

  const tournamentProgress = useMemo(
    () => computeTournamentProgress(workspace),
    [workspace]
  );

  const pinnedAnnouncement = useMemo(
    () =>
      announcements.find((a) => a.pinned || a.priority === 'urgent') ||
      announcements[0] ||
      null,
    [announcements]
  );

  // Fetch live published state from Google Apps Script / Google Sheets
  const loadFromBackend = useCallback(async () => {
    setIsLoadingCloud(true);
    setCloudError(null);
    try {
      const raw = await fetchPublicDatabase();
      const hydrated = hydrateStateFromSheets(raw);

      setConfig(hydrated.lotteryConfig);
      setPlayersText(hydrated.playersText);
      setHistory(hydrated.history);
      seniorJuniorRef.current = hydrated.seniorJuniorState;
      setSeniorJuniorState(hydrated.seniorJuniorState);
      setWorkspace(hydrated.workspace);
      setArchive(hydrated.archive);
      setAnnouncements(hydrated.announcements);
      setBoardMembers(hydrated.boardMembers);
      setIsDatabaseEmpty(hydrated.isDatabaseEmpty);

      if (!window.location.hash.startsWith('#draw=')) {
        setCurrentDraw(hydrated.currentDraw);
        // Preserve explicit URL route view; only auto-display results on /tournament/lottery/results
        const currentRoute = parseRoute();
        if (
          hydrated.currentDraw &&
          currentRoute.kind === 'section' &&
          currentRoute.section === 'lottery' &&
          currentRoute.lotteryView === 'results'
        ) {
          setActiveView('results');
        }
      }
    } catch (err) {
      setCloudError(
        err instanceof Error
          ? err.message
          : 'Unable to load tournament data from Google Sheets.'
      );
    } finally {
      setIsLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    void loadFromBackend();
  }, [loadFromBackend]);

  // Browser Back / Forward navigation sync
  useEffect(() => {
    const handlePopState = () => {
      if (window.location.hash.startsWith('#draw=')) {
        return;
      }
      const parsed = parseRoute();
      if (parsed.kind === 'not_found') {
        setNotFoundPath(parsed.pathname);
        setSettingsModalOpen(false);
        setLoginModalOpen(false);
        return;
      }
      setNotFoundPath(null);
      setActiveSection(parsed.section);
      if (parsed.lotteryView) {
        setActiveView(parsed.lotteryView);
      }
      if (parsed.lotteryMode) {
        setLotteryMode(parsed.lotteryMode);
      }
      setHomeScrollTarget(parsed.scrollTarget ?? null);
      setHighlightedMatchCode(parsed.matchCode ?? null);

      if (parsed.adminModal) {
        pendingAdminRouteRef.current = parsed.adminModal;
        if (isAdmin) {
          if (parsed.adminModal === 'settings') {
            setSettingsTab('tournament');
            setFocusBoardSlot(null);
            setSettingsModalOpen(true);
          } else if (parsed.adminModal === 'board') {
            setSettingsTab('board');
            setFocusBoardSlot(1);
            setSettingsModalOpen(true);
          }
        } else {
          setSettingsModalOpen(false);
          setSessionNotice('Administrator sign-in is required to access admin controls.');
          setLoginModalOpen(true);
        }
      } else {
        pendingAdminRouteRef.current = null;
        setSettingsModalOpen(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAdmin]);

  // Open shared URL hash draw (#draw=...) directly on Lottery Results page
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash.startsWith('#draw=')) {
        const decoded = decodeDrawFromShareHash(window.location.hash);
        if (decoded) {
          setNotFoundPath(null);
          setCurrentDraw(decoded);
          setRevealAnimate(false);
          setJustCompletedDraw(false);
          setLotteryMode('team');
          setActiveView('results');
          setActiveSection('lottery');
        }
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      if (playersDebounceRef.current) window.clearTimeout(playersDebounceRef.current);
      if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
    };
  }, []);

  const flashSyncStatus = useCallback((label: string) => {
    setSyncStatusLabel(label);
    window.setTimeout(() => {
      setSyncStatusLabel((curr) => (curr === label ? null : curr));
    }, 2600);
  }, []);

  const runAdminMutation = useCallback(
    (fn: (token: string) => Promise<void>, successMessage?: string): Promise<boolean> => {
      if (!adminSession?.token) {
        setSessionNotice('Administrator login is required to modify tournament data.');
        setLoginModalOpen(true);
        return Promise.resolve(false);
      }
      const token = adminSession.token;

      const task = async (): Promise<boolean> => {
        setIsSyncing(true);
        setSyncError(null);
        try {
          await fn(token);
          setIsDatabaseEmpty(false);
          if (successMessage) flashSyncStatus(successMessage);
          return true;
        } catch (err) {
          if (err instanceof GasAuthError) {
            setAdminSession(null);
            setSettingsModalOpen(false);
            setSessionNotice(
              'Your admin session expired or is unauthorized. Please sign in again.'
            );
            setLoginModalOpen(true);
          } else {
            setSyncError(
              err instanceof Error
                ? err.message
                : 'Failed to save changes to Google Sheets.'
            );
          }
          return false;
        } finally {
          setIsSyncing(false);
        }
      };

      const queued = mutationQueueRef.current.then(task, task);
      mutationQueueRef.current = queued.catch(() => false);
      return queued;
    },
    [adminSession, flashSyncStatus]
  );

  const handleLoginSuccess = async (session: AdminSession) => {
    setAdminSession(session);
    setSessionNotice(null);
    setSyncError(null);
    setLoginModalOpen(false);
    flashSyncStatus(`Signed in as ${session.username}`);

    const pendingAdmin = pendingAdminRouteRef.current;
    pendingAdminRouteRef.current = null;
    if (pendingAdmin === 'settings') {
      setSettingsTab('tournament');
      setFocusBoardSlot(null);
      setSettingsModalOpen(true);
    } else if (pendingAdmin === 'board') {
      setSettingsTab('board');
      setFocusBoardSlot(1);
      setSettingsModalOpen(true);
    } else if (pendingAdmin === 'login') {
      pushAppUrl(getPathForSection(activeSection, { lotteryView: activeView }), true);
    }

    await loadFromBackend();
  };

  const handleLogout = async () => {
    if (playersDebounceRef.current) window.clearTimeout(playersDebounceRef.current);
    if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
    const token = adminSession?.token || '';
    setAdminSession(null);
    setSettingsModalOpen(false);
    setSessionNotice(null);
    if (token) {
      await logoutAdmin(token);
    }
    flashSyncStatus('Signed out (Read-Only Mode)');
  };

  // Admin-only debounced persistence for Lottery Config & Players Text
  const handleChangeLotteryConfig = (next: TournamentConfig) => {
    if (!isAdmin) return;
    setConfig(next);
    if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
    settingsDebounceRef.current = window.setTimeout(() => {
      void runAdminMutation(
        (token) =>
          syncSettingsSheet(
            token,
            next,
            workspaceRef.current,
            archive,
            boardMembers,
            seniorJuniorRef.current
          ),
        'Settings saved'
      );
    }, 900);
  };

  const handleChangePlayersText = (nextText: string) => {
    if (!isAdmin) return;
    setPlayersText(nextText);
    if (playersDebounceRef.current) window.clearTimeout(playersDebounceRef.current);
    playersDebounceRef.current = window.setTimeout(() => {
      void runAdminMutation(
        (token) => syncPlayersSheet(token, nextText, config),
        'Players synced'
      );
    }, 950);
  };

  const commitDrawResult = useCallback(
    (draw: LotteryDraw, animateTeams: boolean) => {
      const nextHistory = [draw, ...history].slice(0, 30);
      setCurrentDraw(draw);
      setHistory(nextHistory);
      setPendingDraw(null);
      setIsDrawing(false);
      setRevealAnimate(animateTeams);
      setJustCompletedDraw(true);
      setNotFoundPath(null);
      setLotteryMode('team');
      setActiveView('results');
      setActiveSection('lottery');
      pushAppUrl(
        getPathForSection('lottery', { lotteryView: 'results', lotteryMode: 'team' })
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (adminSession?.token) {
        void runAdminMutation(async (token) => {
          await Promise.all([
            syncLotterySheet(token, nextHistory),
            syncPlayersSheet(token, playersText, config),
            syncSettingsSheet(
              token,
              config,
              workspaceRef.current,
              archive,
              boardMembers,
              seniorJuniorRef.current
            ),
          ]);
        }, 'Lottery draw saved to Google Sheets');
      }
    },
    [
      history,
      adminSession,
      runAdminMutation,
      playersText,
      config,
      workspace,
      archive,
      boardMembers,
    ]
  );

  const handleFinishAnimation = useCallback(() => {
    if (!pendingDraw) return;
    commitDrawResult(pendingDraw, true);
  }, [pendingDraw, commitDrawResult]);

  const handleSkipAnimation = useCallback(() => {
    if (!pendingDraw) return;
    commitDrawResult(pendingDraw, false);
  }, [pendingDraw, commitDrawResult]);

  const executeDraw = () => {
    if (!isAdmin) {
      setLoginModalOpen(true);
      return;
    }
    if (isDrawing) return;
    setDrawError(null);
    const names = parsePlayerLines(playersText);
    const { draw, error } = runAutomaticLottery(config, names);
    if (error || !draw) {
      setDrawError(error || 'Unable to run lottery.');
      return;
    }

    setPendingDraw(draw);
    setIsDrawing(true);
    setJustCompletedDraw(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRedraw = () => {
    if (!isAdmin) {
      setLoginModalOpen(true);
      return;
    }
    if (isDrawing) return;
    const currentNames = parsePlayerLines(playersText);
    if (currentNames.length >= config.playersPerTeam) {
      executeDraw();
      return;
    }

    if (currentDraw) {
      const recoveredNames = [
        ...currentDraw.teams.flatMap((t) => t.players.map((p) => p.name)),
        ...currentDraw.reservePlayers.map((p) => p.name),
      ];
      const { draw, error } = runAutomaticLottery(
        {
          ...config,
          tournamentName: currentDraw.tournamentName,
          lotteryTitle: currentDraw.lotteryTitle,
          playersPerTeam: currentDraw.playersPerTeam,
        },
        recoveredNames
      );
      if (error || !draw) {
        setDrawError(error || 'Unable to re-draw lottery.');
        return;
      }
      setPendingDraw(draw);
      setIsDrawing(true);
      setJustCompletedDraw(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSendLotteryToFixtures = () => {
    if (!isAdmin || !currentDraw) return;
    const importedTeams: TournamentTeam[] = currentDraw.teams.map((t, idx) => ({
      id: `team_${t.id}_${idx + 1}`,
      name: t.name,
      seed: t.teamNumber || idx + 1,
      groupId: 'grp_1',
    }));

    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      config: {
        ...workspace.config,
        tournamentName: currentDraw.tournamentName || workspace.config.tournamentName,
        sportName: currentDraw.sportName || workspace.config.sportName,
      },
      teams: importedTeams,
      updatedAt: new Date().toISOString(),
    };

    setWorkspace(nextWorkspace);
    navigateToSection('fixture_generator');

    void runAdminMutation(async (token) => {
      await Promise.all([
        syncTeamsSheet(token, nextWorkspace.teams, nextWorkspace.groups),
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      ]);
    }, 'Teams synced to Google Sheets');
  };

  // Senior–Junior Lottery Draw Handlers (Admin-protected persistence to Google Sheets)
  const handleUpdateSeniorJuniorLists = (seniors: string[], juniors: string[]) => {
    if (!isAdmin) return;
    const nextState: SeniorJuniorState = {
      ...seniorJuniorRef.current,
      seniors,
      juniors,
    };
    seniorJuniorRef.current = nextState;
    setSeniorJuniorState(nextState);
    void runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          config,
          workspaceRef.current,
          archive,
          boardMembers,
          nextState
        ),
      'Senior–Junior lists saved'
    );
  };

  const handleCommitSeniorJuniorDraw = (draw: SeniorJuniorDraw) => {
    if (!isAdmin) return;
    const prev = seniorJuniorRef.current;
    const nextHistory = [draw, ...prev.history].slice(0, 20);
    const nextState: SeniorJuniorState = {
      ...prev,
      currentDraw: draw,
      history: nextHistory,
    };
    seniorJuniorRef.current = nextState;
    setSeniorJuniorState(nextState);
    void runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          config,
          workspaceRef.current,
          archive,
          boardMembers,
          nextState
        ),
      'Senior–Junior draw saved to Google Sheets'
    );
  };

  const handleResetSeniorJuniorDraw = () => {
    if (!isAdmin) return;
    const nextState: SeniorJuniorState = {
      ...seniorJuniorRef.current,
      currentDraw: null,
    };
    seniorJuniorRef.current = nextState;
    setSeniorJuniorState(nextState);
    void runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          config,
          workspaceRef.current,
          archive,
          boardMembers,
          nextState
        ),
      'Active Senior–Junior draw cleared'
    );
  };

  const handleSelectSeniorJuniorHistoryDraw = (draw: SeniorJuniorDraw) => {
    const nextState: SeniorJuniorState = {
      ...seniorJuniorRef.current,
      currentDraw: draw,
    };
    seniorJuniorRef.current = nextState;
    setSeniorJuniorState(nextState);
    if (isAdmin) {
      void runAdminMutation(
        (token) =>
          syncSettingsSheet(
            token,
            config,
            workspaceRef.current,
            archive,
            boardMembers,
            nextState
          ),
        `Loaded draw ${draw.drawCode}`
      );
    }
  };

  const handleDeleteSeniorJuniorHistoryDraw = (drawId: string) => {
    if (!isAdmin) return;
    const prev = seniorJuniorRef.current;
    const nextHistory = prev.history.filter((d) => d.id !== drawId);
    const nextCurrent =
      prev.currentDraw?.id === drawId ? nextHistory[0] || null : prev.currentDraw;
    const nextState: SeniorJuniorState = {
      ...prev,
      currentDraw: nextCurrent,
      history: nextHistory,
    };
    seniorJuniorRef.current = nextState;
    setSeniorJuniorState(nextState);
    void runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          config,
          workspaceRef.current,
          archive,
          boardMembers,
          nextState
        ),
      'Saved Senior–Junior draw deleted'
    );
  };

  const handleSendSeniorJuniorPairsToFixtures = (draw: SeniorJuniorDraw) => {
    if (!isAdmin || draw.pairs.length === 0) return;
    const pairedTeams: TournamentTeam[] = draw.pairs.map((p, idx) => ({
      id: `sj_pair_${p.pairNumber}_${idx + 1}`,
      name: `${p.senior.name} & ${p.junior.name}`,
      seed: p.pairNumber,
      groupId: 'grp_1',
    }));

    const nextWorkspace: TournamentWorkspace = {
      ...workspaceRef.current,
      config: {
        ...workspaceRef.current.config,
        tournamentName: draw.tournamentName || workspaceRef.current.config.tournamentName,
        sportName: draw.sportName || workspaceRef.current.config.sportName,
      },
      teams: pairedTeams,
      updatedAt: new Date().toISOString(),
    };
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    navigateToSection('fixture_generator');

    void runAdminMutation(async (token) => {
      await Promise.all([
        syncTeamsSheet(token, nextWorkspace.teams, nextWorkspace.groups),
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      ]);
    }, 'Paired Senior–Junior teams sent to Fixture Generator');
  };

  const handleUpdateWorkspaceConfig = (nextConfig: FixtureConfig) => {
    if (!isAdmin) return;
    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      config: nextConfig,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace(nextWorkspace);

    if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
    settingsDebounceRef.current = window.setTimeout(() => {
      void runAdminMutation(async (token) => {
        await Promise.all([
          syncSettingsSheet(
            token,
            config,
            nextWorkspace,
            archive,
            boardMembers,
            seniorJuniorRef.current
          ),
          syncFixturesAndResultsSheets(token, nextWorkspace),
        ]);
      }, 'Tournament config saved');
    }, 900);
  };

  const handleUpdateTeams = (nextTeams: TournamentTeam[]) => {
    if (!isAdmin) return;
    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      teams: nextTeams,
      top4Finalized: false,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace(nextWorkspace);
    void runAdminMutation(
      (token) => syncTeamsSheet(token, nextWorkspace.teams, nextWorkspace.groups),
      'Teams saved'
    );
  };

  const handleUpdateMatch = (matchId: string, patch: Partial<FixtureMatch>) => {
    if (!isAdmin) return;
    const base = workspaceRef.current;
    const reopenedLeagueMatch =
      patch.status !== undefined &&
      patch.status !== 'Completed' &&
      patch.status !== 'Cancelled';
    const draftWorkspace: TournamentWorkspace = {
      ...base,
      leagueMatches: base.leagueMatches.map((m) =>
        m.id === matchId ? { ...m, ...patch } : m
      ),
      leagueCompletedConfirmed: reopenedLeagueMatch
        ? false
        : base.leagueCompletedConfirmed,
      top4Finalized: false,
      updatedAt: new Date().toISOString(),
    };

    const progressed = reconcileTournamentProgression(draftWorkspace);
    const nextWorkspace = progressed.workspace;
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);

    const statusMsg = progressed.autoGeneratedTieBreak
      ? `Match saved · Top-4 Tie-Break Round ${progressed.autoGeneratedRound || 1} auto-generated`
      : progressed.autoGeneratedKnockout
      ? 'League finished · Top 4 & Playoff bracket auto-generated'
      : 'Match result saved';

    void runAdminMutation(async (token) => {
      const tasks: Promise<void>[] = [
        syncFixturesAndResultsSheets(token, nextWorkspace),
      ];
      if (
        progressed.autoGeneratedKnockout ||
        nextWorkspace.knockoutMatches !== base.knockoutMatches
      ) {
        tasks.push(syncKnockoutSheet(token, nextWorkspace.knockoutMatches));
      }
      if (
        progressed.autoGeneratedTieBreak ||
        progressed.autoFinalizedTop4 ||
        progressed.autoGeneratedKnockout ||
        nextWorkspace.leagueCompletedConfirmed !== base.leagueCompletedConfirmed ||
        nextWorkspace.top4Finalized !== base.top4Finalized
      ) {
        tasks.push(
          syncSettingsSheet(
            token,
            config,
            nextWorkspace,
            archive,
            boardMembers,
            seniorJuniorRef.current
          )
        );
      }
      await Promise.all(tasks);
    }, statusMsg);
  };

  const handleDeleteMatch = (matchId: string) => {
    if (!isAdmin) return;
    const base = workspaceRef.current;
    const remaining = base.leagueMatches
      .filter((m) => m.id !== matchId)
      .map((m, idx) => ({
        ...m,
        matchNumber: idx + 1,
        matchCode: `M${String(idx + 1).padStart(2, '0')}`,
      }));

    const draftWorkspace: TournamentWorkspace = {
      ...base,
      leagueMatches: remaining,
      top4Finalized: false,
      leagueCompletedConfirmed:
        remaining.length === 0 ? false : base.leagueCompletedConfirmed,
      updatedAt: new Date().toISOString(),
    };

    const progressed = reconcileTournamentProgression(draftWorkspace);
    const nextWorkspace = progressed.workspace;
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);

    void runAdminMutation(async (token) => {
      const tasks: Promise<void>[] = [
        syncFixturesAndResultsSheets(token, nextWorkspace),
      ];
      if (nextWorkspace.knockoutMatches !== base.knockoutMatches) {
        tasks.push(syncKnockoutSheet(token, nextWorkspace.knockoutMatches));
      }
      if (
        nextWorkspace.leagueCompletedConfirmed !== base.leagueCompletedConfirmed ||
        nextWorkspace.top4Finalized !== base.top4Finalized ||
        progressed.autoGeneratedTieBreak ||
        progressed.autoFinalizedTop4 ||
        progressed.autoGeneratedKnockout
      ) {
        tasks.push(
          syncSettingsSheet(
            token,
            config,
            nextWorkspace,
            archive,
            boardMembers,
            seniorJuniorRef.current
          )
        );
      }
      await Promise.all(tasks);
    }, 'Fixture deleted & standings updated');
  };

  const handleCreateTieBreakMatches = (
    matches: FixtureMatch[],
    format: TieBreakPlayoffFormat
  ) => {
    if (!isAdmin) return;
    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      tieBreakMatches: [...(workspace.tieBreakMatches || []), ...matches],
      tieBreakFormat: format,
      top4Finalized: false,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace(nextWorkspace);

    void runAdminMutation(async (token) => {
      await Promise.all([
        syncFixturesAndResultsSheets(token, nextWorkspace),
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      ]);
    }, 'Tie-break matches created & saved');
  };

  const handleUpdateTieBreakMatch = (
    matchId: string,
    patch: Partial<FixtureMatch>
  ) => {
    if (!isAdmin) return;
    const draftWorkspace: TournamentWorkspace = {
      ...workspace,
      tieBreakMatches: (workspace.tieBreakMatches || []).map((m) =>
        m.id === matchId ? { ...m, ...patch } : m
      ),
      top4Finalized: false,
      updatedAt: new Date().toISOString(),
    };

    const progressed = reconcileTournamentProgression(draftWorkspace);
    const nextWorkspace = progressed.workspace;
    setWorkspace(nextWorkspace);

    const statusMsg = progressed.autoGeneratedTieBreak
      ? `Tie-break saved · Round ${progressed.autoGeneratedRound || 2} auto-generated`
      : progressed.autoGeneratedKnockout
      ? 'Tie-break resolved · Top 4 & Playoff bracket auto-generated'
      : 'Tie-break result saved';

    void runAdminMutation(async (token) => {
      const tasks: Promise<void>[] = [
        syncFixturesAndResultsSheets(token, nextWorkspace),
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      ];
      if (
        progressed.autoGeneratedKnockout ||
        nextWorkspace.knockoutMatches !== workspace.knockoutMatches
      ) {
        tasks.push(syncKnockoutSheet(token, nextWorkspace.knockoutMatches));
      }
      await Promise.all(tasks);
    }, statusMsg);
  };

  const handleResetTieBreakMatches = (groupId?: string) => {
    if (!isAdmin) return;
    const nextTieBreakMatches = groupId
      ? (workspace.tieBreakMatches || []).filter(
          (m) => m.tieBreakGroupId !== groupId
        )
      : [];
    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      tieBreakMatches: nextTieBreakMatches,
      top4Finalized: false,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace(nextWorkspace);

    void runAdminMutation(async (token) => {
      await Promise.all([
        syncFixturesAndResultsSheets(token, nextWorkspace),
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      ]);
    }, 'Tie-break matches reset');
  };

  const handleUpdateTieBreakSettings = (
    patch: Partial<
      Pick<
        TournamentWorkspace,
        'tieBreakFormat' | 'countTieBreakInLeague' | 'top4Finalized'
      >
    >
  ) => {
    if (!isAdmin) return;
    const existingTb = workspace.tieBreakMatches || [];
    const allTbUnplayed =
      existingTb.length > 0 &&
      existingTb.every(
        (m) =>
          (m.status === 'Pending' || m.status === 'Scheduled') &&
          m.homeScore === null &&
          m.awayScore === null &&
          !m.resultType
      );

    const baseDraft: TournamentWorkspace = {
      ...workspace,
      ...patch,
      // If admin changes format while all tie-break matches are still unplayed, regenerate them in the new format
      tieBreakMatches:
        patch.tieBreakFormat &&
        patch.tieBreakFormat !== workspace.tieBreakFormat &&
        allTbUnplayed
          ? []
          : existingTb,
      updatedAt: new Date().toISOString(),
    };

    const progressed = reconcileTournamentProgression(baseDraft);
    const nextWorkspace = progressed.workspace;
    setWorkspace(nextWorkspace);

    void runAdminMutation(async (token) => {
      const tasks: Promise<void>[] = [
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
        syncFixturesAndResultsSheets(token, nextWorkspace),
      ];
      if (
        progressed.autoGeneratedKnockout ||
        nextWorkspace.knockoutMatches !== workspace.knockoutMatches
      ) {
        tasks.push(syncKnockoutSheet(token, nextWorkspace.knockoutMatches));
      }
      await Promise.all(tasks);
    }, 'Tie-break configuration saved');
  };

  const handleFinalizeTop4 = () => {
    if (!isAdmin) return;
    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      leagueCompletedConfirmed: true,
      top4Finalized: true,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace(nextWorkspace);

    void runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      'Top 4 qualification locked'
    );
  };

  const handleUpdateKnockoutMatch = (matchId: string, patch: Partial<FixtureMatch>) => {
    if (!isAdmin) return;
    const updated = workspace.knockoutMatches.map((m) =>
      m.id === matchId ? { ...m, ...patch } : m
    );
    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      knockoutMatches: recalculateKnockoutProgression(updated),
      updatedAt: new Date().toISOString(),
    };
    setWorkspace(nextWorkspace);

    void runAdminMutation(
      (token) => syncKnockoutSheet(token, nextWorkspace.knockoutMatches),
      'Playoff result saved'
    );
  };

  const handleToggleLeagueConfirmed = (confirmed: boolean) => {
    if (!isAdmin) return;
    if (!confirmed) {
      const nextWorkspace: TournamentWorkspace = {
        ...workspace,
        leagueCompletedConfirmed: false,
        top4Finalized: false,
        updatedAt: new Date().toISOString(),
      };
      setWorkspace(nextWorkspace);
      void runAdminMutation(
        (token) =>
          syncSettingsSheet(
            token,
            config,
            nextWorkspace,
            archive,
            boardMembers,
            seniorJuniorRef.current
          ),
        'Stage confirmation saved'
      );
      return;
    }

    const draftWorkspace: TournamentWorkspace = {
      ...workspace,
      leagueCompletedConfirmed: true,
      updatedAt: new Date().toISOString(),
    };
    const progressed = reconcileTournamentProgression(draftWorkspace);
    const nextWorkspace = progressed.workspace;
    setWorkspace(nextWorkspace);

    const statusMsg = progressed.autoGeneratedTieBreak
      ? `Stage confirmed · Top-4 Tie-Break Round ${progressed.autoGeneratedRound || 1} auto-generated`
      : progressed.autoGeneratedKnockout
      ? 'Stage confirmed · Top 4 & Playoff bracket auto-generated'
      : 'Stage confirmation saved';

    void runAdminMutation(async (token) => {
      const tasks: Promise<void>[] = [
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      ];
      if (progressed.autoGeneratedTieBreak) {
        tasks.push(syncFixturesAndResultsSheets(token, nextWorkspace));
      }
      if (
        progressed.autoGeneratedKnockout ||
        nextWorkspace.knockoutMatches !== workspace.knockoutMatches
      ) {
        tasks.push(syncKnockoutSheet(token, nextWorkspace.knockoutMatches));
      }
      await Promise.all(tasks);
    }, statusMsg);
  };

  const handleQualifyToPlayoff = (
    qualifiedTeams: TournamentTeam[],
    format: KnockoutBracketFormat,
    sourceLabel: string
  ) => {
    if (!isAdmin) return;
    const bracket =
      format === 'top4_playoff'
        ? generateTop4PlayoffBracket(qualifiedTeams, workspace.config)
        : format === 'double_elimination'
        ? generateDoubleEliminationBracket(qualifiedTeams, workspace.config)
        : generateSingleEliminationBracket(qualifiedTeams, workspace.config);

    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      leagueCompletedConfirmed: true,
      top4Finalized: true,
      knockoutMatches: bracket,
      knockoutFormat: format,
      knockoutSourceLabel: sourceLabel,
      updatedAt: new Date().toISOString(),
    };

    setWorkspace(nextWorkspace);
    navigateToSection('knockout_stage');

    void runAdminMutation(async (token) => {
      await Promise.all([
        syncKnockoutSheet(token, nextWorkspace.knockoutMatches),
        syncSettingsSheet(
          token,
          config,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      ]);
    }, 'ECC Playoff bracket saved');
  };

  const handleAddCustomMatch = (
    matchData: Omit<FixtureMatch, 'id' | 'matchNumber' | 'matchCode'>
  ) => {
    if (!isAdmin) return;
    const nextNo = workspace.leagueMatches.length + 1;
    const newMatch: FixtureMatch = {
      ...matchData,
      id: `custom_${Date.now().toString(36)}_${nextNo}`,
      matchNumber: nextNo,
      matchCode: `M${String(nextNo).padStart(2, '0')}`,
    };
    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      leagueMatches: [...workspace.leagueMatches, newMatch],
      updatedAt: new Date().toISOString(),
    };
    setWorkspace(nextWorkspace);

    void runAdminMutation(
      (token) => syncFixturesAndResultsSheets(token, nextWorkspace),
      'Custom match saved'
    );
  };

  const handleSaveSnapshot = () => {
    if (!isAdmin) return;
    const entry: TournamentArchiveEntry = {
      id: `arch_${Date.now().toString(36)}`,
      savedAt: new Date().toISOString(),
      workspace,
    };
    const nextArchive = [entry, ...archive].slice(0, 25);
    setArchive(nextArchive);

    void runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          config,
          workspace,
          nextArchive,
          boardMembers,
          seniorJuniorRef.current
        ),
      'Snapshot archived to Google Sheets'
    );
  };

  const handleDeleteArchive = (id: string) => {
    if (!isAdmin) return;
    const nextArchive = archive.filter((item) => item.id !== id);
    setArchive(nextArchive);

    void runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          config,
          workspace,
          nextArchive,
          boardMembers,
          seniorJuniorRef.current
        ),
      'Snapshot deleted'
    );
  };

  const handleDeleteDrawHistory = (id: string) => {
    if (!isAdmin) return;
    const nextHistory = history.filter((item) => item.id !== id);
    setHistory(nextHistory);
    if (currentDraw?.id === id) {
      setCurrentDraw(nextHistory[0] || null);
    }

    void runAdminMutation(
      (token) => syncLotterySheet(token, nextHistory),
      'Lottery history updated'
    );
  };

  const handleSaveAnnouncements = async (next: Announcement[]) => {
    if (!isAdmin) return;
    setAnnouncements(next);
    await runAdminMutation(
      (token) => syncAnnouncementsSheet(token, next),
      'Announcements published'
    );
  };

  const handleSaveSettingsModal = async (
    nextLotteryCfg: TournamentConfig,
    nextFixtureCfg: FixtureConfig
  ) => {
    if (!isAdmin) return;
    const nextWorkspace: TournamentWorkspace = {
      ...workspace,
      config: nextFixtureCfg,
      updatedAt: new Date().toISOString(),
    };
    setConfig(nextLotteryCfg);
    setWorkspace(nextWorkspace);

    await runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          nextLotteryCfg,
          nextWorkspace,
          archive,
          boardMembers,
          seniorJuniorRef.current
        ),
      'Settings saved to Google Sheets'
    );
  };

  const handleSaveBoardMembers = async (nextMembers: BoardMember[]) => {
    if (!isAdmin) return;
    setBoardMembers(nextMembers);
    await runAdminMutation(
      (token) =>
        syncSettingsSheet(
          token,
          config,
          workspace,
          archive,
          nextMembers,
          seniorJuniorRef.current
        ),
      'ECC Board members saved to Google Sheets'
    );
  };

  const handleSyncAllNow = async () => {
    await runAdminMutation(
      (token) =>
        syncAllSheets(token, {
          lotteryConfig: config,
          playersText,
          history,
          seniorJuniorState: seniorJuniorRef.current,
          workspace,
          archive,
          announcements,
          boardMembers,
        }),
      'All 9 Google Sheets synced'
    );
  };

  const isHome = !notFoundPath && activeSection === 'home';

  return (
    <div
      className={
        isHome
          ? 'min-h-screen flex flex-col bg-white text-[#0A192F] overflow-x-clip'
          : 'min-h-screen flex flex-col bg-[#05070E] text-slate-100 overflow-x-clip'
      }
      style={
        isHome
          ? undefined
          : {
              backgroundImage:
                'radial-gradient(ellipse 85% 42% at 50% -8%, rgba(28, 48, 92, 0.34), transparent 72%)',
            }
      }
    >
      {notFoundPath ? (
        <NotFoundView
          pathname={notFoundPath}
          onGoHome={() => navigateToSection('home', { scrollTarget: 'top' })}
          onGoTournament={() =>
            navigateToSection('lottery', { lotteryView: 'builder' })
          }
          onGoBack={() => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              navigateToSection('home', { scrollTarget: 'top' });
            }
          }}
        />
      ) : isHome ? (
        <>
          {(syncStatusLabel || syncError) && (
            <div className="fixed bottom-4 right-4 z-40 max-w-sm">
              {syncError ? (
                <div className="rounded-xl border border-amber-300 bg-white px-4 py-2.5 shadow-lg text-xs text-amber-900 flex items-center justify-between gap-3">
                  <span>{syncError}</span>
                  <button
                    type="button"
                    onClick={() => setSyncError(null)}
                    className="font-semibold text-amber-700 hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-white px-4 py-2.5 shadow-lg text-xs text-emerald-800 flex items-center gap-2">
                  <CloudCheck size={14} className="text-emerald-600 shrink-0" />
                  <span>{syncStatusLabel}</span>
                </div>
              )}
            </div>
          )}
          <HomePage
            boardMembers={boardMembers}
            announcements={announcements}
            isAdmin={isAdmin}
            adminUsername={adminSession?.username}
            isLoadingCloud={isLoadingCloud}
            cloudError={cloudError}
            initialScrollTarget={homeScrollTarget}
            onSelectHomeTarget={(target) => {
              setHomeScrollTarget(target);
              pushAppUrl(getPathForSection('home', { scrollTarget: target }));
            }}
            onNavigateSection={(sec) => {
              navigateToSection(sec, {
                lotteryView: sec === 'lottery' ? activeView : undefined,
              });
            }}
            onRefreshCloud={() => void loadFromBackend()}
            onOpenAdminLogin={() => {
              setSessionNotice(null);
              setLoginModalOpen(true);
            }}
            onOpenBoardManager={(focusSlot) => {
              setSettingsTab('board');
              setFocusBoardSlot(focusSlot ?? 1);
              setSettingsModalOpen(true);
              pushAppUrl('/admin/board');
            }}
            onOpenAdminSettings={() => {
              setSettingsTab('tournament');
              setFocusBoardSlot(null);
              setSettingsModalOpen(true);
              pushAppUrl('/admin/settings');
            }}
            onLogout={() => void handleLogout()}
          />
        </>
      ) : (
        <>
      <Header
        activeSection={activeSection}
        lotteryView={activeView}
        hasDraw={Boolean(currentDraw)}
        isDrawing={isDrawing}
        historyCount={history.length}
        matchesCount={workspace.leagueMatches.filter((m) => !m.isBye).length}
        knockoutCount={workspace.knockoutMatches.filter((m) => !m.isBye).length}
        announcementsCount={announcements.length}
        isAdmin={isAdmin}
        adminUsername={adminSession?.username}
        isLoadingCloud={isLoadingCloud}
        isSyncing={isSyncing}
        onSelectSection={(sec) => {
          navigateToSection(sec, {
            lotteryView: sec === 'lottery' ? activeView : undefined,
          });
        }}
        onSelectLotteryView={(view) => {
          selectLotterySubView(view);
        }}
        onOpenHistory={() => setHistoryModalOpen(true)}
        onRefreshCloud={() => void loadFromBackend()}
        onOpenAdminLogin={() => {
          setSessionNotice(null);
          setLoginModalOpen(true);
        }}
        onOpenAdminSettings={() => {
          setSettingsTab('tournament');
          setFocusBoardSlot(null);
          setSettingsModalOpen(true);
          pushAppUrl('/admin/settings');
        }}
        onLogout={() => void handleLogout()}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 lg:py-10 space-y-5">
        {/* Global Backend Load / Sync / Announcement Notices */}
        {cloudError && (
          <div className="rounded-2xl border border-red-500/35 bg-red-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs sm:text-sm text-red-200">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-red-400 shrink-0" />
              <span>{cloudError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadFromBackend()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-red-400/40 hover:bg-red-500/20 text-xs font-semibold self-start sm:self-auto"
            >
              <RefreshCw size={12} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {syncError && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs sm:text-sm text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-400 shrink-0" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              className="px-3 py-1 rounded-lg border border-amber-400/40 text-xs font-semibold self-start sm:self-auto"
            >
              Dismiss
            </button>
          </div>
        )}

        {syncStatusLabel && !syncError && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] px-4 py-2 text-xs text-emerald-200 flex items-center gap-2">
            <CloudCheck size={14} className="text-emerald-400 shrink-0" />
            <span>{syncStatusLabel}</span>
          </div>
        )}

        {/* Highlighted Pinned / Latest Announcement Strip */}
        {pinnedAnnouncement && activeSection !== 'announcements' && (
          <button
            type="button"
            onClick={() => navigateToSection('announcements')}
            className="w-full text-left apple-glass-gold rounded-2xl px-4 py-3 flex items-center justify-between gap-3 hover:border-[#D4AF37]/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Megaphone size={15} className="text-[#F5D76E] shrink-0" />
              <div className="min-w-0 truncate text-xs sm:text-sm">
                <span className="font-semibold text-[#F5D76E] mr-2">
                  {pinnedAnnouncement.title}:
                </span>
                <span className="text-slate-200">{pinnedAnnouncement.message}</span>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#F5D76E] whitespace-nowrap shrink-0 inline-flex items-center gap-1">
              <span>View</span>
              <ArrowRight size={12} />
            </span>
          </button>
        )}

        {/* Initial Cloud Loading State */}
        {isLoadingCloud ? (
          <section className="apple-glass rounded-2xl p-10 text-center space-y-3">
            <Loader2 size={30} className="mx-auto text-[#D4AF37] animate-spin" />
            <h2 className="font-display text-lg font-semibold text-white">
              Loading ECC Tournament Data...
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Fetching published players, lottery draws, schedules, standings, and announcements from Google Sheets.
            </p>
          </section>
        ) : (
          <>
            {isDatabaseEmpty && !cloudError && activeSection === 'lottery' && !currentDraw && (
              <section className="apple-glass rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-300">
                  <Database size={16} className="text-[#D4AF37] shrink-0" />
                  <span>
                    The Google Sheets tournament database is currently empty.{' '}
                    {isAdmin
                      ? 'Add players, run the lottery, or configure fixtures to publish live data.'
                      : 'An administrator can sign in to publish tournament players, draws, and fixtures.'}
                  </span>
                </div>
              </section>
            )}

            {activeSection === 'lottery' && (
              <div className="space-y-5">
                {/* Lottery Mode Switcher: Preserves Team Allocation Lottery + Adds Senior-Junior Lottery Draw */}
                {!isDrawing && (
                  <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 apple-glass rounded-2xl p-2 sm:px-3 sm:py-2.5">
                    <div className="px-2 text-xs font-medium text-slate-300">
                      Lottery Mode
                    </div>
                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => selectLotteryMode('team')}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          lotteryMode === 'team'
                            ? 'bg-[#D4AF37] text-[#05070E] font-bold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Team Allocation Lottery
                      </button>
                      <button
                        type="button"
                        onClick={() => selectLotteryMode('senior_junior')}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          lotteryMode === 'senior_junior'
                            ? 'bg-[#D4AF37] text-[#05070E] font-bold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Senior–Junior Lottery Draw
                      </button>
                    </div>
                  </div>
                )}

                {lotteryMode === 'senior_junior' && !isDrawing ? (
                  <SeniorJuniorLotteryView
                    config={config}
                    state={seniorJuniorState}
                    isAdmin={isAdmin}
                    isSyncing={isSyncing}
                    onUpdateLists={handleUpdateSeniorJuniorLists}
                    onCommitDraw={handleCommitSeniorJuniorDraw}
                    onResetCurrentDraw={handleResetSeniorJuniorDraw}
                    onSelectHistoryDraw={handleSelectSeniorJuniorHistoryDraw}
                    onDeleteHistoryDraw={handleDeleteSeniorJuniorHistoryDraw}
                    onSendPairsToFixtures={handleSendSeniorJuniorPairsToFixtures}
                    onRequestAdminLogin={() => {
                      setSessionNotice(null);
                      setLoginModalOpen(true);
                    }}
                  />
                ) : isDrawing && pendingDraw ? (
                  <LotteryDrawStage
                    draw={pendingDraw}
                    onComplete={handleFinishAnimation}
                    onSkip={handleSkipAnimation}
                  />
                ) : activeView === 'builder' ? (
                  <LotteryBuilder
                    config={config}
                    playersText={playersText}
                    isDrawing={isDrawing}
                    drawError={drawError}
                    isAdmin={isAdmin}
                    hasPublishedDraw={Boolean(currentDraw)}
                    onChangeConfig={handleChangeLotteryConfig}
                    onChangePlayersText={handleChangePlayersText}
                    onRunLottery={executeDraw}
                    onSelectSection={(sec) => {
                      navigateToSection(sec);
                    }}
                    onViewPublishedResults={() => selectLotterySubView('results')}
                    onRequestAdminLogin={() => {
                      setSessionNotice(null);
                      setLoginModalOpen(true);
                    }}
                  />
                ) : currentDraw ? (
                  <div className="space-y-6">
                    <LotteryResults
                      draw={currentDraw}
                      isRedrawing={isDrawing}
                      isAdmin={isAdmin}
                      animateReveal={revealAnimate}
                      justCompleted={justCompletedDraw}
                      onRedraw={handleRedraw}
                      onBackToSetup={() => {
                        selectLotterySubView('builder');
                      }}
                    />

                    {isAdmin && (
                      <section className="apple-glass-gold rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                          <h3 className="font-display text-sm sm:text-base font-semibold text-white">
                            Ready to Schedule Matches for These {currentDraw.teams.length} Teams?
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Generate Round Robin, Group Stage, Points Table, or ECC Top 4 Playoff fixtures automatically using your drawn teams.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleSendLotteryToFixtures}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
                        >
                          <span>Send Teams to Fixture Generator</span>
                          <ArrowRight size={14} />
                        </button>
                      </section>
                    )}
                  </div>
                ) : (
                  <LotteryBuilder
                    config={config}
                    playersText={playersText}
                    isDrawing={isDrawing}
                    drawError={drawError}
                    isAdmin={isAdmin}
                    hasPublishedDraw={Boolean(currentDraw)}
                    onChangeConfig={handleChangeLotteryConfig}
                    onChangePlayersText={handleChangePlayersText}
                    onRunLottery={executeDraw}
                    onSelectSection={(sec) => {
                      navigateToSection(sec);
                    }}
                    onViewPublishedResults={() => selectLotterySubView('results')}
                    onRequestAdminLogin={() => {
                      setSessionNotice(null);
                      setLoginModalOpen(true);
                    }}
                  />
                )}
              </div>
            )}

            {activeSection === 'fixture_generator' && (
              <div className="animate-page-enter">
                <FixtureGeneratorView
                  config={workspace.config}
                  teams={workspace.teams}
                  groups={workspace.groups}
                  leagueMatches={workspace.leagueMatches}
                  latestLotteryDraw={currentDraw}
                  playersText={playersText}
                  hasExistingKnockoutMatches={workspace.knockoutMatches.length > 0}
                  isAdmin={isAdmin}
                  onUpdateConfig={handleUpdateWorkspaceConfig}
                  onUpdateTeams={handleUpdateTeams}
                  onGenerateFixtures={(payload) => {
                    if (!isAdmin) return;
                    const isReplacingSchedule = payload.targetSection === 'match_schedule';
                    const nextWorkspace: TournamentWorkspace = {
                      ...workspace,
                      config: payload.config,
                      teams: payload.teams,
                      groups: payload.groups,
                      leagueMatches: payload.leagueMatches,
                      tieBreakMatches: isReplacingSchedule ? [] : workspace.tieBreakMatches,
                      top4Finalized: false,
                      leagueCompletedConfirmed: isReplacingSchedule
                        ? false
                        : workspace.leagueCompletedConfirmed,
                      knockoutMatches:
                        payload.knockoutMatches !== undefined
                          ? payload.knockoutMatches
                          : workspace.knockoutMatches,
                      knockoutFormat: payload.knockoutFormat || workspace.knockoutFormat,
                      knockoutSourceLabel:
                        payload.knockoutSourceLabel || workspace.knockoutSourceLabel,
                      updatedAt: new Date().toISOString(),
                    };
                    setWorkspace(nextWorkspace);
                    navigateToSection(payload.targetSection);

                    void runAdminMutation(async (token) => {
                      await Promise.all([
                        syncTeamsSheet(token, nextWorkspace.teams, nextWorkspace.groups),
                        syncFixturesAndResultsSheets(token, nextWorkspace),
                        syncKnockoutSheet(token, nextWorkspace.knockoutMatches),
                        syncSettingsSheet(
                          token,
                          config,
                          nextWorkspace,
                          archive,
                          boardMembers,
                          seniorJuniorRef.current
                        ),
                      ]);
                    }, 'Fixtures generated & saved to Google Sheets');
                  }}
                  onAddCustomMatch={handleAddCustomMatch}
                  onRequestAdminLogin={() => {
                    setSessionNotice(null);
                    setLoginModalOpen(true);
                  }}
                />
              </div>
            )}

            {activeSection === 'match_schedule' && (
              <div className="animate-page-enter">
                <MatchScheduleView
                  config={workspace.config}
                  groups={workspace.groups}
                  matches={workspace.leagueMatches}
                  tieBreakMatches={workspace.tieBreakMatches || []}
                  highlightedMatchCode={highlightedMatchCode}
                  isAdmin={isAdmin}
                  onUpdateMatch={handleUpdateMatch}
                  onDeleteMatch={handleDeleteMatch}
                  onSelectMatchCode={(matchCode) => {
                    setHighlightedMatchCode(matchCode);
                    pushAppUrl(
                      getPathForSection('match_schedule', {
                        matchCode: matchCode || undefined,
                      })
                    );
                  }}
                  onGoToGenerator={() => navigateToSection('fixture_generator')}
                  onGoToPointsTable={() => navigateToSection('points_table')}
                  onRequestAdminLogin={() => {
                    setSessionNotice(null);
                    setLoginModalOpen(true);
                  }}
                />
              </div>
            )}

            {activeSection === 'points_table' && (
              <div className="animate-page-enter">
                <PointsTableView
                  config={workspace.config}
                  teams={workspace.teams}
                  groups={workspace.groups}
                  leagueMatches={workspace.leagueMatches}
                  tieBreakMatches={workspace.tieBreakMatches || []}
                  tieBreakFormat={workspace.tieBreakFormat || 'single'}
                  countTieBreakInLeague={Boolean(workspace.countTieBreakInLeague)}
                  top4Finalized={Boolean(workspace.top4Finalized)}
                  leagueCompletedConfirmed={workspace.leagueCompletedConfirmed}
                  progressSteps={tournamentProgress.steps}
                  championName={tournamentProgress.championName}
                  isAdmin={isAdmin}
                  onUpdateConfig={handleUpdateWorkspaceConfig}
                  onToggleLeagueConfirmed={handleToggleLeagueConfirmed}
                  onCreateTieBreakMatches={handleCreateTieBreakMatches}
                  onUpdateTieBreakMatch={handleUpdateTieBreakMatch}
                  onResetTieBreakMatches={handleResetTieBreakMatches}
                  onUpdateWorkspaceTieBreakSettings={handleUpdateTieBreakSettings}
                  onFinalizeTop4={handleFinalizeTop4}
                  onQualifyToPlayoff={handleQualifyToPlayoff}
                  onGoToSchedule={() => navigateToSection('match_schedule')}
                  onGoToKnockout={() => navigateToSection('knockout_stage')}
                />
              </div>
            )}

            {activeSection === 'knockout_stage' && (
              <div className="animate-page-enter">
                <KnockoutStageView
                  config={workspace.config}
                  teams={workspace.teams}
                  groups={workspace.groups}
                  leagueMatches={workspace.leagueMatches}
                  tieBreakMatches={workspace.tieBreakMatches || []}
                  countTieBreakInLeague={Boolean(workspace.countTieBreakInLeague)}
                  top4Finalized={Boolean(workspace.top4Finalized)}
                  leagueCompletedConfirmed={workspace.leagueCompletedConfirmed}
                  knockoutMatches={workspace.knockoutMatches}
                  knockoutFormat={workspace.knockoutFormat}
                  knockoutSourceLabel={workspace.knockoutSourceLabel}
                  progressSteps={tournamentProgress.steps}
                  championName={tournamentProgress.championName}
                  runnerUpName={tournamentProgress.runnerUpName}
                  latestLotteryDraw={currentDraw}
                  isAdmin={isAdmin}
                  onToggleLeagueConfirmed={handleToggleLeagueConfirmed}
                  onGenerateBracket={(payload) => {
                    if (!isAdmin) return;
                    const nextWorkspace: TournamentWorkspace = {
                      ...workspace,
                      knockoutMatches: payload.matches,
                      knockoutFormat: payload.format,
                      knockoutSourceLabel: payload.sourceLabel,
                      updatedAt: new Date().toISOString(),
                    };
                    setWorkspace(nextWorkspace);

                    void runAdminMutation(async (token) => {
                      await Promise.all([
                        syncKnockoutSheet(token, nextWorkspace.knockoutMatches),
                        syncSettingsSheet(
                          token,
                          config,
                          nextWorkspace,
                          archive,
                          boardMembers,
                          seniorJuniorRef.current
                        ),
                      ]);
                    }, 'Playoff bracket saved to Google Sheets');
                  }}
                  onUpdateKnockoutMatch={handleUpdateKnockoutMatch}
                  onGoToPointsTable={() => navigateToSection('points_table')}
                  onRequestAdminLogin={() => {
                    setSessionNotice(null);
                    setLoginModalOpen(true);
                  }}
                />
              </div>
            )}

            {activeSection === 'tournament_results' && (
              <div className="animate-page-enter">
                <TournamentResultsView
                  workspace={workspace}
                  progressSteps={tournamentProgress.steps}
                  championName={tournamentProgress.championName}
                  archive={archive}
                  isAdmin={isAdmin}
                  onSaveSnapshot={handleSaveSnapshot}
                  onLoadArchive={(entry) => {
                    const defaults = createDefaultWorkspace();
                    setWorkspace({
                      ...defaults,
                      ...entry.workspace,
                      config: {
                        ...defaults.config,
                        ...(entry.workspace.config || {}),
                      },
                      tieBreakMatches: Array.isArray(entry.workspace.tieBreakMatches)
                        ? entry.workspace.tieBreakMatches
                        : [],
                    });
                    navigateToSection('match_schedule');
                  }}
                  onDeleteArchive={handleDeleteArchive}
                />
              </div>
            )}

            {activeSection === 'announcements' && (
              <AnnouncementsView
                announcements={announcements}
                isAdmin={isAdmin}
                isSyncing={isSyncing}
                onSaveAnnouncements={handleSaveAnnouncements}
                onRequestAdminLogin={() => {
                  setSessionNotice(null);
                  setLoginModalOpen(true);
                }}
              />
            )}
          </>
        )}
      </main>

      <Footer />
        </>
      )}

      <HistoryModal
        open={historyModalOpen}
        history={history}
        isAdmin={isAdmin}
        onClose={() => setHistoryModalOpen(false)}
        onOpenDraw={(draw) => {
          setCurrentDraw(draw);
          setRevealAnimate(false);
          setJustCompletedDraw(false);
          navigateToSection('lottery', { lotteryView: 'results' });
        }}
        onDeleteDraw={handleDeleteDrawHistory}
      />

      <AdminLoginModal
        open={loginModalOpen}
        sessionNotice={sessionNotice}
        onClose={() => {
          setLoginModalOpen(false);
          if (pendingAdminRouteRef.current) {
            pendingAdminRouteRef.current = null;
            pushAppUrl(
              getPathForSection(activeSection, {
                lotteryView: activeView,
                scrollTarget: homeScrollTarget || undefined,
                matchCode: highlightedMatchCode || undefined,
              }),
              true
            );
          }
        }}
        onLoginSuccess={(session) => void handleLoginSuccess(session)}
      />

      <AdminSettingsModal
        open={settingsModalOpen && isAdmin}
        lotteryConfig={config}
        fixtureConfig={workspace.config}
        boardMembers={boardMembers}
        initialTab={settingsTab}
        focusBoardSlot={focusBoardSlot}
        isSyncing={isSyncing}
        onClose={() => {
          setSettingsModalOpen(false);
          pushAppUrl(
            getPathForSection(activeSection, {
              lotteryView: activeView,
              scrollTarget: homeScrollTarget || undefined,
              matchCode: highlightedMatchCode || undefined,
            })
          );
        }}
        onSaveSettings={handleSaveSettingsModal}
        onSaveBoardMembers={handleSaveBoardMembers}
        onSyncAll={handleSyncAllNow}
        onRefreshFromCloud={loadFromBackend}
      />
    </div>
  );
}
