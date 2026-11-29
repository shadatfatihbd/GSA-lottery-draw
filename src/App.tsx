import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { FixtureGeneratorView } from './components/FixtureGeneratorView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HistoryModal } from './components/HistoryModal';
import { KnockoutStageView } from './components/KnockoutStageView';
import { LotteryBuilder } from './components/LotteryBuilder';
import { LotteryDrawStage } from './components/LotteryDrawStage';
import { LotteryResults } from './components/LotteryResults';
import { MatchScheduleView } from './components/MatchScheduleView';
import { PointsTableView } from './components/PointsTableView';
import { TournamentResultsView } from './components/TournamentResultsView';
import { LotteryDraw, TournamentConfig } from './types/tournament';
import {
  AppSection,
  FixtureConfig,
  FixtureMatch,
  KnockoutBracketFormat,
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
} from './utils/fixtureEngine';
import { parsePlayerLines, runAutomaticLottery } from './utils/lotteryEngine';
import {
  decodeDrawFromShareHash,
  loadConfig,
  loadDrawHistory,
  loadLatestDraw,
  loadPlayersText,
  saveConfig,
  saveDrawHistory,
  saveLatestDraw,
  savePlayersText,
} from './utils/storage';
import {
  loadTournamentArchive,
  loadTournamentWorkspace,
  saveTournamentArchive,
  saveTournamentWorkspace,
} from './utils/tournamentStorage';

export default function App() {
  const [config, setConfig] = useState<TournamentConfig>(() => loadConfig());
  const [playersText, setPlayersText] = useState<string>(() => loadPlayersText());
  const [currentDraw, setCurrentDraw] = useState<LotteryDraw | null>(() => loadLatestDraw());
  const [history, setHistory] = useState<LotteryDraw[]>(() => loadDrawHistory());
  const [activeView, setActiveView] = useState<'builder' | 'results'>('builder');
  const [activeSection, setActiveSection] = useState<AppSection>('lottery');
  const [isDrawing, setIsDrawing] = useState(false);
  const [pendingDraw, setPendingDraw] = useState<LotteryDraw | null>(null);
  const [revealAnimate, setRevealAnimate] = useState(false);
  const [justCompletedDraw, setJustCompletedDraw] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  // Tournament Fixture / Schedule / Points / Knockout Workspace
  const [workspace, setWorkspace] = useState<TournamentWorkspace>(() =>
    loadTournamentWorkspace()
  );
  const [archive, setArchive] = useState<TournamentArchiveEntry[]>(() =>
    loadTournamentArchive()
  );

  const tournamentProgress = useMemo(
    () => computeTournamentProgress(workspace),
    [workspace]
  );

  // Open shared URL hash draw (#draw=...) directly on Lottery Results page
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash.startsWith('#draw=')) {
        const decoded = decodeDrawFromShareHash(window.location.hash);
        if (decoded) {
          setCurrentDraw(decoded);
          setRevealAnimate(false);
          setJustCompletedDraw(false);
          setActiveView('results');
          setActiveSection('lottery');
        }
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  useEffect(() => {
    savePlayersText(playersText);
  }, [playersText]);

  useEffect(() => {
    saveLatestDraw(currentDraw);
  }, [currentDraw]);

  useEffect(() => {
    saveDrawHistory(history);
  }, [history]);

  useEffect(() => {
    saveTournamentWorkspace(workspace);
  }, [workspace]);

  useEffect(() => {
    saveTournamentArchive(archive);
  }, [archive]);

  const commitDrawResult = useCallback((draw: LotteryDraw, animateTeams: boolean) => {
    setCurrentDraw(draw);
    setHistory((prev) => [draw, ...prev].slice(0, 30));
    setPendingDraw(null);
    setIsDrawing(false);
    setRevealAnimate(animateTeams);
    setJustCompletedDraw(true);
    setActiveView('results');
    setActiveSection('lottery');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleFinishAnimation = useCallback(() => {
    if (!pendingDraw) return;
    commitDrawResult(pendingDraw, true);
  }, [pendingDraw, commitDrawResult]);

  const handleSkipAnimation = useCallback(() => {
    if (!pendingDraw) return;
    commitDrawResult(pendingDraw, false);
  }, [pendingDraw, commitDrawResult]);

  const executeDraw = () => {
    if (isDrawing) return; // Prevent duplicate executions during active animation
    setDrawError(null);
    const names = parsePlayerLines(playersText);
    const { draw, error } = runAutomaticLottery(config, names);
    if (error || !draw) {
      setDrawError(error || 'Unable to run lottery.');
      return;
    }

    // Store computed, verified draw BEFORE starting visualization
    setPendingDraw(draw);
    setIsDrawing(true);
    setJustCompletedDraw(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRedraw = () => {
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
    if (!currentDraw) return;
    const importedTeams: TournamentTeam[] = currentDraw.teams.map((t, idx) => ({
      id: `team_${t.id}_${idx + 1}`,
      name: t.name,
      seed: t.teamNumber || idx + 1,
      groupId: 'grp_1',
    }));

    setWorkspace((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        tournamentName: currentDraw.tournamentName || prev.config.tournamentName,
        sportName: currentDraw.sportName || prev.config.sportName,
      },
      teams: importedTeams,
      updatedAt: new Date().toISOString(),
    }));
    setActiveSection('fixture_generator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateWorkspaceConfig = (nextConfig: FixtureConfig) => {
    setWorkspace((prev) => ({
      ...prev,
      config: nextConfig,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateMatch = (matchId: string, patch: Partial<FixtureMatch>) => {
    setWorkspace((prev) => ({
      ...prev,
      leagueMatches: prev.leagueMatches.map((m) =>
        m.id === matchId ? { ...m, ...patch } : m
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateKnockoutMatch = (matchId: string, patch: Partial<FixtureMatch>) => {
    setWorkspace((prev) => {
      const updated = prev.knockoutMatches.map((m) =>
        m.id === matchId ? { ...m, ...patch } : m
      );
      return {
        ...prev,
        knockoutMatches: recalculateKnockoutProgression(updated),
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleToggleLeagueConfirmed = (confirmed: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      leagueCompletedConfirmed: confirmed,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleQualifyToPlayoff = (
    qualifiedTeams: TournamentTeam[],
    format: KnockoutBracketFormat,
    sourceLabel: string
  ) => {
    const bracket =
      format === 'top4_playoff'
        ? generateTop4PlayoffBracket(qualifiedTeams, workspace.config)
        : format === 'double_elimination'
        ? generateDoubleEliminationBracket(qualifiedTeams, workspace.config)
        : generateSingleEliminationBracket(qualifiedTeams, workspace.config);

    setWorkspace((prev) => ({
      ...prev,
      leagueCompletedConfirmed: true,
      knockoutMatches: bracket,
      knockoutFormat: format,
      knockoutSourceLabel: sourceLabel,
      updatedAt: new Date().toISOString(),
    }));
    setActiveSection('knockout_stage');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddCustomMatch = (
    matchData: Omit<FixtureMatch, 'id' | 'matchNumber' | 'matchCode'>
  ) => {
    setWorkspace((prev) => {
      const nextNo = prev.leagueMatches.length + 1;
      const newMatch: FixtureMatch = {
        ...matchData,
        id: `custom_${Date.now().toString(36)}_${nextNo}`,
        matchNumber: nextNo,
        matchCode: `M${String(nextNo).padStart(2, '0')}`,
      };
      return {
        ...prev,
        leagueMatches: [...prev.leagueMatches, newMatch],
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleSaveSnapshot = () => {
    const entry: TournamentArchiveEntry = {
      id: `arch_${Date.now().toString(36)}`,
      savedAt: new Date().toISOString(),
      workspace,
    };
    setArchive((prev) => [entry, ...prev].slice(0, 25));
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-[#05070E] text-slate-100 overflow-x-clip"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 85% 42% at 50% -8%, rgba(28, 48, 92, 0.34), transparent 72%)',
      }}
    >
      <Header
        activeSection={activeSection}
        lotteryView={activeView}
        hasDraw={Boolean(currentDraw)}
        isDrawing={isDrawing}
        historyCount={history.length}
        matchesCount={workspace.leagueMatches.filter((m) => !m.isBye).length}
        knockoutCount={workspace.knockoutMatches.filter((m) => !m.isBye).length}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectLotteryView={(view) => {
          setJustCompletedDraw(false);
          setRevealAnimate(false);
          setActiveView(view);
        }}
        onOpenHistory={() => setHistoryModalOpen(true)}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 lg:py-10">
        {activeSection === 'lottery' && (
          <>
            {isDrawing && pendingDraw ? (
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
                onChangeConfig={setConfig}
                onChangePlayersText={setPlayersText}
                onRunLottery={executeDraw}
                onSelectSection={(sec) => {
                  setActiveSection(sec);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            ) : currentDraw ? (
              <div className="space-y-6">
                <LotteryResults
                  draw={currentDraw}
                  isRedrawing={isDrawing}
                  animateReveal={revealAnimate}
                  justCompleted={justCompletedDraw}
                  onRedraw={handleRedraw}
                  onBackToSetup={() => {
                    setJustCompletedDraw(false);
                    setActiveView('builder');
                  }}
                />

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
              </div>
            ) : (
              <LotteryBuilder
                config={config}
                playersText={playersText}
                isDrawing={isDrawing}
                drawError={drawError}
                onChangeConfig={setConfig}
                onChangePlayersText={setPlayersText}
                onRunLottery={executeDraw}
                onSelectSection={(sec) => {
                  setActiveSection(sec);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
          </>
        )}

        {activeSection === 'fixture_generator' && (
          <div className="animate-page-enter">
            <FixtureGeneratorView
              config={workspace.config}
              teams={workspace.teams}
              groups={workspace.groups}
              leagueMatches={workspace.leagueMatches}
              latestLotteryDraw={currentDraw}
              onUpdateConfig={handleUpdateWorkspaceConfig}
              onUpdateTeams={(nextTeams) =>
                setWorkspace((prev) => ({
                  ...prev,
                  teams: nextTeams,
                  updatedAt: new Date().toISOString(),
                }))
              }
              onGenerateFixtures={(payload) => {
                setWorkspace((prev) => ({
                  ...prev,
                  config: payload.config,
                  teams: payload.teams,
                  groups: payload.groups,
                  leagueMatches: payload.leagueMatches,
                  leagueCompletedConfirmed:
                    payload.targetSection === 'match_schedule'
                      ? false
                      : prev.leagueCompletedConfirmed,
                  knockoutMatches:
                    payload.knockoutMatches !== undefined
                      ? payload.knockoutMatches
                      : prev.knockoutMatches,
                  knockoutFormat: payload.knockoutFormat || prev.knockoutFormat,
                  knockoutSourceLabel:
                    payload.knockoutSourceLabel || prev.knockoutSourceLabel,
                  updatedAt: new Date().toISOString(),
                }));
                setActiveSection(payload.targetSection);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onAddCustomMatch={handleAddCustomMatch}
            />
          </div>
        )}

        {activeSection === 'match_schedule' && (
          <div className="animate-page-enter">
            <MatchScheduleView
              config={workspace.config}
              groups={workspace.groups}
              matches={workspace.leagueMatches}
              onUpdateMatch={handleUpdateMatch}
              onGoToGenerator={() => setActiveSection('fixture_generator')}
              onGoToPointsTable={() => setActiveSection('points_table')}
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
              leagueCompletedConfirmed={workspace.leagueCompletedConfirmed}
              progressSteps={tournamentProgress.steps}
              championName={tournamentProgress.championName}
              onUpdateConfig={handleUpdateWorkspaceConfig}
              onToggleLeagueConfirmed={handleToggleLeagueConfirmed}
              onQualifyToPlayoff={handleQualifyToPlayoff}
              onGoToSchedule={() => setActiveSection('match_schedule')}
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
              leagueCompletedConfirmed={workspace.leagueCompletedConfirmed}
              knockoutMatches={workspace.knockoutMatches}
              knockoutFormat={workspace.knockoutFormat}
              knockoutSourceLabel={workspace.knockoutSourceLabel}
              progressSteps={tournamentProgress.steps}
              championName={tournamentProgress.championName}
              runnerUpName={tournamentProgress.runnerUpName}
              latestLotteryDraw={currentDraw}
              onToggleLeagueConfirmed={handleToggleLeagueConfirmed}
              onGenerateBracket={(payload) =>
                setWorkspace((prev) => ({
                  ...prev,
                  knockoutMatches: payload.matches,
                  knockoutFormat: payload.format,
                  knockoutSourceLabel: payload.sourceLabel,
                  updatedAt: new Date().toISOString(),
                }))
              }
              onUpdateKnockoutMatch={handleUpdateKnockoutMatch}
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
              onSaveSnapshot={handleSaveSnapshot}
              onLoadArchive={(entry) => {
                setWorkspace(entry.workspace);
                setActiveSection('match_schedule');
              }}
              onDeleteArchive={(id) =>
                setArchive((prev) => prev.filter((item) => item.id !== id))
              }
            />
          </div>
        )}
      </main>

      <Footer />

      <HistoryModal
        open={historyModalOpen}
        history={history}
        onClose={() => setHistoryModalOpen(false)}
        onOpenDraw={(draw) => {
          setCurrentDraw(draw);
          setRevealAnimate(false);
          setJustCompletedDraw(false);
          setActiveView('results');
          setActiveSection('lottery');
        }}
        onDeleteDraw={(id) => setHistory((prev) => prev.filter((item) => item.id !== id))}
      />
    </div>
  );
}
