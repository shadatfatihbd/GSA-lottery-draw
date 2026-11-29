import { FormEvent, useEffect, useState } from 'react';
import { Check, CloudUpload, RefreshCw, Settings, X } from 'lucide-react';
import { SPORT_CATEGORIES, TEAM_SIZE_OPTIONS } from '../constants/sports';
import { SportCategory, TeamSize, TournamentConfig } from '../types/tournament';
import {
  FixtureConfig,
  TieBreakRule,
  TieResolutionMethod,
} from '../types/tournamentSystem';

interface AdminSettingsModalProps {
  open: boolean;
  lotteryConfig: TournamentConfig;
  fixtureConfig: FixtureConfig;
  isSyncing: boolean;
  onClose: () => void;
  onSaveSettings: (
    nextLotteryConfig: TournamentConfig,
    nextFixtureConfig: FixtureConfig
  ) => Promise<void>;
  onSyncAll: () => Promise<void>;
  onRefreshFromCloud: () => Promise<void>;
}

export function AdminSettingsModal({
  open,
  lotteryConfig,
  fixtureConfig,
  isSyncing,
  onClose,
  onSaveSettings,
  onSyncAll,
  onRefreshFromCloud,
}: AdminSettingsModalProps) {
  const [tournamentName, setTournamentName] = useState(fixtureConfig.tournamentName);
  const [lotteryTitle, setLotteryTitle] = useState(lotteryConfig.lotteryTitle);
  const [sportCategory, setSportCategory] = useState<SportCategory>(
    lotteryConfig.sportCategory
  );
  const [customSportName, setCustomSportName] = useState(lotteryConfig.customSportName);
  const [playersPerTeam, setPlayersPerTeam] = useState<TeamSize>(
    lotteryConfig.playersPerTeam
  );
  const [defaultVenue, setDefaultVenue] = useState(fixtureConfig.defaultVenue);
  const [winPts, setWinPts] = useState(fixtureConfig.pointRules.win);
  const [drawPts, setDrawPts] = useState(fixtureConfig.pointRules.draw);
  const [lossPts, setLossPts] = useState(fixtureConfig.pointRules.loss);
  const [tieBreakRule, setTieBreakRule] = useState<TieBreakRule>(
    fixtureConfig.tieBreakRule
  );
  const [defaultTieResolution, setDefaultTieResolution] = useState<TieResolutionMethod>(
    fixtureConfig.defaultTieResolution
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTournamentName(fixtureConfig.tournamentName);
    setLotteryTitle(lotteryConfig.lotteryTitle);
    setSportCategory(lotteryConfig.sportCategory);
    setCustomSportName(lotteryConfig.customSportName);
    setPlayersPerTeam(lotteryConfig.playersPerTeam);
    setDefaultVenue(fixtureConfig.defaultVenue);
    setWinPts(fixtureConfig.pointRules.win);
    setDrawPts(fixtureConfig.pointRules.draw);
    setLossPts(fixtureConfig.pointRules.loss);
    setTieBreakRule(fixtureConfig.tieBreakRule);
    setDefaultTieResolution(fixtureConfig.defaultTieResolution);
    setSavedNotice(null);
  }, [open, lotteryConfig, fixtureConfig]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedSport =
      sportCategory === 'Other'
        ? customSportName.trim() || 'Other Sport'
        : sportCategory;

    const nextLottery: TournamentConfig = {
      ...lotteryConfig,
      tournamentName: tournamentName.trim() || lotteryConfig.tournamentName,
      lotteryTitle: lotteryTitle.trim(),
      sportCategory,
      customSportName: customSportName.trim(),
      playersPerTeam,
    };

    const nextFixture: FixtureConfig = {
      ...fixtureConfig,
      tournamentName: tournamentName.trim() || fixtureConfig.tournamentName,
      sportName: resolvedSport,
      defaultVenue: defaultVenue.trim() || 'Ghopkhali Sports Arena',
      pointRules: {
        win: Number.isFinite(winPts) ? winPts : 3,
        draw: Number.isFinite(drawPts) ? drawPts : 1,
        loss: Number.isFinite(lossPts) ? lossPts : 0,
      },
      tieBreakRule,
      defaultTieResolution,
    };

    await onSaveSettings(nextLottery, nextFixture);
    setSavedNotice('Settings saved to Google Sheets.');
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-settings-title"
    >
      <div className="apple-glass w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl overflow-hidden animate-page-enter">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 flex items-center justify-center shrink-0">
              <Settings size={16} className="text-[#F5D76E]" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-settings-title"
                className="font-display text-base sm:text-lg font-semibold text-white truncate"
              >
                ECC Tournament Settings & Sync
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Changes save directly to your Google Sheets database
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {savedNotice && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
              <Check size={14} className="text-emerald-400 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tournament Name
              </label>
              <input
                type="text"
                value={tournamentName}
                onChange={(e) => setTournamentName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Lottery Title
              </label>
              <input
                type="text"
                value={lotteryTitle}
                onChange={(e) => setLotteryTitle(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Default Sport
              </label>
              <select
                value={sportCategory}
                onChange={(e) => setSportCategory(e.target.value as SportCategory)}
                className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
              >
                {SPORT_CATEGORIES.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
              {sportCategory === 'Other' && (
                <input
                  type="text"
                  value={customSportName}
                  onChange={(e) => setCustomSportName(e.target.value)}
                  placeholder="Enter custom sport..."
                  className="mt-2 w-full min-h-[40px] rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Default Players Per Team
              </label>
              <select
                value={playersPerTeam}
                onChange={(e) =>
                  setPlayersPerTeam(parseInt(e.target.value, 10) as TeamSize)
                }
                className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
              >
                {TEAM_SIZE_OPTIONS.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} Players Per Team
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Host / Default Match Venue
              </label>
              <input
                type="text"
                value={defaultVenue}
                onChange={(e) => setDefaultVenue(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
              />
            </div>
          </div>

          <div className="apple-subcard rounded-xl p-4 space-y-3">
            <div className="text-xs font-semibold text-[#F5D76E]">
              Points Table & Playoff Defaults
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Win Pts</label>
                <input
                  type="number"
                  value={winPts}
                  onChange={(e) => setWinPts(parseInt(e.target.value, 10) || 0)}
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Draw Pts</label>
                <input
                  type="number"
                  value={drawPts}
                  onChange={(e) => setDrawPts(parseInt(e.target.value, 10) || 0)}
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Loss Pts</label>
                <input
                  type="number"
                  value={lossPts}
                  onChange={(e) => setLossPts(parseInt(e.target.value, 10) || 0)}
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Tie-Break Order</label>
                <select
                  value={tieBreakRule}
                  onChange={(e) => setTieBreakRule(e.target.value as TieBreakRule)}
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white"
                >
                  <option value="points_gd_gf_wins">PTS → GD → GF → W</option>
                  <option value="points_wins_gd_gf">PTS → W → GD → GF</option>
                  <option value="points_gf_gd_wins">PTS → GF → GD → W</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Playoff Tie Rule</label>
                <select
                  value={defaultTieResolution}
                  onChange={(e) =>
                    setDefaultTieResolution(e.target.value as TieResolutionMethod)
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white"
                >
                  <option value="Penalty Shootout">Penalty Shootout</option>
                  <option value="Extra Time">Extra Time</option>
                  <option value="Super Over">Super Over</option>
                  <option value="Tiebreaker">Tiebreaker</option>
                  <option value="Manual Winner Confirmation">
                    Manual Winner Confirmation
                  </option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/[0.08]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSyncing}
                onClick={onSyncAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-semibold text-[#F5D76E] disabled:opacity-40"
              >
                <CloudUpload size={14} />
                <span>Sync All Sheets Now</span>
              </button>
              <button
                type="button"
                disabled={isSyncing}
                onClick={onRefreshFromCloud}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 disabled:opacity-40"
              >
                <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
                <span>Reload from Sheets</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={isSyncing}
              className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold disabled:opacity-50"
            >
              {isSyncing ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
