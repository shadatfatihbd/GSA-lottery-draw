import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  Check,
  CloudUpload,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Settings,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_BOARD_MEMBERS } from '../constants/boardMembers';
import {
  getEffectiveStatLabels,
  getTieBreakRuleLabel,
  inferGamePresetFromSportName,
} from '../constants/gamePresets';
import { SPORT_CATEGORIES, TEAM_SIZE_OPTIONS } from '../constants/sports';
import { SportCategory, TeamSize, TournamentConfig } from '../types/tournament';
import {
  BoardMember,
  FixtureConfig,
  TieBreakRule,
  TieResolutionMethod,
} from '../types/tournamentSystem';
import { resolvePublicAssetPath } from '../utils/router';

interface AdminSettingsModalProps {
  open: boolean;
  lotteryConfig: TournamentConfig;
  fixtureConfig: FixtureConfig;
  boardMembers: BoardMember[];
  initialTab?: 'tournament' | 'board';
  focusBoardSlot?: number | null;
  isSyncing: boolean;
  onClose: () => void;
  onSaveSettings: (
    nextLotteryConfig: TournamentConfig,
    nextFixtureConfig: FixtureConfig
  ) => Promise<void>;
  onSaveBoardMembers: (nextMembers: BoardMember[]) => Promise<void>;
  onSyncAll: () => Promise<void>;
  onRefreshFromCloud: () => Promise<void>;
}

function compressPortraitFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format selected.'));
      img.onload = () => {
        const targetMaxW = 280;
        const targetMaxH = 350;
        const ratio = Math.min(targetMaxW / img.width, targetMaxH / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function AdminSettingsModal({
  open,
  lotteryConfig,
  fixtureConfig,
  boardMembers,
  initialTab = 'tournament',
  focusBoardSlot = null,
  isSyncing,
  onClose,
  onSaveSettings,
  onSaveBoardMembers,
  onSyncAll,
  onRefreshFromCloud,
}: AdminSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'tournament' | 'board'>(initialTab);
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
  const [allowDraws, setAllowDraws] = useState<boolean>(
    fixtureConfig.allowDraws ??
      inferGamePresetFromSportName(fixtureConfig.sportName).allowDraws
  );
  const [excludeByeFromPlayed, setExcludeByeFromPlayed] = useState<boolean>(
    fixtureConfig.excludeByeFromPlayed !== false
  );
  const [winPts, setWinPts] = useState(fixtureConfig.pointRules.win);
  const [drawPts, setDrawPts] = useState(fixtureConfig.pointRules.draw);
  const [lossPts, setLossPts] = useState(fixtureConfig.pointRules.loss);
  const [tieBreakRule, setTieBreakRule] = useState<TieBreakRule>(
    fixtureConfig.tieBreakRule
  );
  const [defaultTieResolution, setDefaultTieResolution] = useState<TieResolutionMethod>(
    fixtureConfig.defaultTieResolution
  );

  const [draftMembers, setDraftMembers] = useState<BoardMember[]>(boardMembers);
  const [selectedSlot, setSelectedSlot] = useState<number>(focusBoardSlot || 1);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setTournamentName(fixtureConfig.tournamentName);
    setLotteryTitle(lotteryConfig.lotteryTitle);
    setSportCategory(lotteryConfig.sportCategory);
    setCustomSportName(lotteryConfig.customSportName);
    setPlayersPerTeam(lotteryConfig.playersPerTeam);
    setDefaultVenue(fixtureConfig.defaultVenue);
    setAllowDraws(
      fixtureConfig.allowDraws ??
        inferGamePresetFromSportName(fixtureConfig.sportName).allowDraws
    );
    setExcludeByeFromPlayed(fixtureConfig.excludeByeFromPlayed !== false);
    setWinPts(fixtureConfig.pointRules.win);
    setDrawPts(fixtureConfig.pointRules.draw);
    setLossPts(fixtureConfig.pointRules.loss);
    setTieBreakRule(fixtureConfig.tieBreakRule);
    setDefaultTieResolution(fixtureConfig.defaultTieResolution);
    setDraftMembers(boardMembers);
    setSelectedSlot(focusBoardSlot || 1);
    setUploadError(null);
    setSavedNotice(null);
  }, [open, lotteryConfig, fixtureConfig, boardMembers, initialTab, focusBoardSlot]);

  if (!open) return null;

  const activeMember =
    draftMembers.find((m) => m.slot === selectedSlot) || draftMembers[0];

  const updateMemberField = (
    slot: number,
    patch: Partial<Pick<BoardMember, 'name' | 'designation' | 'photoUrl'>>
  ) => {
    setDraftMembers((prev) =>
      prev.map((m) => {
        if (m.slot !== slot) return m;
        const nextName = patch.name !== undefined ? patch.name : m.name;
        const nextDes =
          patch.designation !== undefined ? patch.designation : m.designation;
        const defaultDef = DEFAULT_BOARD_MEMBERS.find((d) => d.slot === slot);
        const isStillReserved =
          Boolean(defaultDef?.isReserved) &&
          nextName.trim() === 'Board Member' &&
          nextDes.trim() === 'Reserved Board Position';
        return {
          ...m,
          ...patch,
          isReserved: isStillReserved,
        };
      })
    );
  };

  const handleUploadPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeMember) return;
    setUploadError(null);
    try {
      const compressed = await compressPortraitFile(file);
      if (compressed.length > 42000) {
        setUploadError('Portrait image is too large. Please pick a smaller portrait photo.');
        return;
      }
      updateMemberField(activeMember.slot, { photoUrl: compressed });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to process portrait photo.'
      );
    }
  };

  const handleSubmitTournament = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedSport =
      sportCategory === 'Other'
        ? customSportName.trim() || 'Other Sport'
        : sportCategory;
    const preset = inferGamePresetFromSportName(resolvedSport);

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
      gamePresetId: preset.id,
      allowDraws,
      excludeByeFromPlayed,
      statLabels:
        resolvedSport === fixtureConfig.sportName && fixtureConfig.statLabels
          ? fixtureConfig.statLabels
          : { ...preset.statLabels },
      defaultVenue: defaultVenue.trim() || 'Ghopkhali Sports Arena',
      pointRules: {
        win: Number.isFinite(winPts) ? winPts : 3,
        draw: allowDraws && Number.isFinite(drawPts) ? drawPts : 0,
        loss: Number.isFinite(lossPts) ? lossPts : 0,
      },
      tieBreakRule,
      defaultTieResolution,
    };

    await onSaveSettings(nextLottery, nextFixture);
    setSavedNotice('Tournament settings saved to Google Sheets.');
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleSaveBoard = async () => {
    const cleaned = draftMembers.map((m) => {
      const def = DEFAULT_BOARD_MEMBERS.find((d) => d.slot === m.slot);
      const name = m.name.trim() || def?.name || 'Board Member';
      const designation =
        m.designation.trim() || def?.designation || 'Reserved Board Position';
      const photoUrl = (m.photoUrl || '').trim();
      const isReserved =
        Boolean(def?.isReserved) &&
        name === 'Board Member' &&
        designation === 'Reserved Board Position';
      return {
        ...m,
        name,
        designation,
        photoUrl,
        isReserved,
      };
    });
    await onSaveBoardMembers(cleaned);
    setSavedNotice('ECC Board members and portraits saved to Google Sheets.');
    window.setTimeout(() => setSavedNotice(null), 2800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-settings-title"
    >
      <div className="apple-glass w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden animate-page-enter">
        {/* Header */}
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
                ECC Administration, Board & Sync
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

        {/* Clean Tab Bar */}
        <div className="flex items-center gap-2 px-5 sm:px-6 pt-3 border-b border-white/[0.08] bg-white/[0.015]">
          <button
            type="button"
            onClick={() => {
              setSavedNotice(null);
              setActiveTab('tournament');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'tournament'
                ? 'border-[#D4AF37] text-[#F5D76E]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Settings size={13} />
            <span>Tournament Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSavedNotice(null);
              setActiveTab('board');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'board'
                ? 'border-[#D4AF37] text-[#F5D76E]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Users size={13} />
            <span>ECC Board Members & Photos (25)</span>
          </button>
        </div>

        {activeTab === 'tournament' ? (
          <form
            onSubmit={handleSubmitTournament}
            className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
          >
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
                  onChange={(e) => {
                    const nextCat = e.target.value as SportCategory;
                    setSportCategory(nextCat);
                    const preset = inferGamePresetFromSportName(nextCat);
                    setAllowDraws(preset.allowDraws);
                    setWinPts(preset.defaultPointRules.win);
                    setDrawPts(preset.defaultPointRules.draw);
                    setLossPts(preset.defaultPointRules.loss);
                    setTieBreakRule(preset.recommendedTieBreakRule);
                    setDefaultTieResolution(preset.defaultTieResolution);
                  }}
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#F5D76E]">
                  Points Table & Playoff Defaults
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowDraws}
                      onChange={(e) => {
                        setAllowDraws(e.target.checked);
                        if (!e.target.checked) setDrawPts(0);
                      }}
                      className="h-3.5 w-3.5 accent-[#D4AF37]"
                    />
                    <span>Allow Draws in League</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={excludeByeFromPlayed}
                      onChange={(e) => setExcludeByeFromPlayed(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#D4AF37]"
                    />
                    <span>Exclude BYE from Played (MP)</span>
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Win Pts</label>
                  <input
                    type="number"
                    step="any"
                    value={winPts}
                    onChange={(e) => setWinPts(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Draw Pts</label>
                  <input
                    type="number"
                    step="any"
                    disabled={!allowDraws}
                    value={allowDraws ? drawPts : 0}
                    onChange={(e) => setDrawPts(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white font-mono disabled:opacity-40"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Loss Pts</label>
                  <input
                    type="number"
                    step="any"
                    value={lossPts}
                    onChange={(e) => setLossPts(parseFloat(e.target.value) || 0)}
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
                    {(
                      [
                        'points_gd_gf_wins',
                        'points_h2h_gd_wins',
                        'points_h2h_wins_gd',
                        'points_wins_gd_gf',
                        'points_gf_gd_wins',
                      ] as TieBreakRule[]
                    ).map((rule) => (
                      <option key={rule} value={rule}>
                        {getTieBreakRuleLabel(
                          rule,
                          getEffectiveStatLabels(
                            sportCategory === 'Other' ? customSportName : sportCategory
                          )
                        )}
                      </option>
                    ))}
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
        ) : (
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {savedNotice && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
                <Check size={14} className="text-emerald-400 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            )}

            {uploadError && (
              <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                {uploadError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* 25-Seat Selector List */}
              <div className="md:col-span-5 apple-subcard rounded-xl p-2.5 max-h-[340px] overflow-y-auto space-y-1">
                {draftMembers.map((member) => {
                  const active = member.slot === selectedSlot;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedSlot(member.slot)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition-colors ${
                        active
                          ? 'bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-white'
                          : 'border border-transparent text-slate-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          <span className="font-mono text-[#F5D76E] mr-1.5">
                            #{String(member.slot).padStart(2, '0')}
                          </span>
                          {member.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {member.designation}
                        </div>
                      </div>
                      {member.photoUrl ? (
                        <span className="text-[10px] font-medium text-emerald-300 shrink-0">
                          Photo
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Active Member Editor */}
              {activeMember && (
                <div className="md:col-span-7 apple-subcard rounded-xl p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[#F5D76E]">
                        Seat {String(activeMember.slot).padStart(2, '0')} of 25
                      </div>
                      <h3 className="font-display text-sm font-semibold text-white">
                        {activeMember.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const def = DEFAULT_BOARD_MEMBERS.find(
                          (d) => d.slot === activeMember.slot
                        );
                        if (def) {
                          updateMemberField(activeMember.slot, {
                            name: def.name,
                            designation: def.designation,
                            photoUrl: def.photoUrl,
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:text-white hover:bg-white/[0.06]"
                    >
                      <RotateCcw size={11} />
                      <span>Reset Default</span>
                    </button>
                  </div>

                  {/* Portrait Preview + Upload / Remove */}
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="w-24 h-28 rounded-xl border border-white/15 bg-black/50 overflow-hidden flex items-center justify-center shrink-0">
                      {activeMember.photoUrl ? (
                        <img
                          src={resolvePublicAssetPath(activeMember.photoUrl)}
                          alt={activeMember.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <UserRound size={28} className="text-slate-500" />
                      )}
                    </div>

                    <div className="flex-1 w-full space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-xs font-semibold text-[#F5D76E]">
                          <ImagePlus size={14} />
                          <span>Upload Portrait</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleUploadPhoto}
                            className="hidden"
                          />
                        </label>

                        {activeMember.photoUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updateMemberField(activeMember.slot, { photoUrl: '' })
                            }
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-white/10 text-xs text-slate-300 hover:text-red-300 hover:border-red-500/35"
                          >
                            <Trash2 size={13} />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Or Paste Direct Image URL
                        </label>
                        <input
                          type="url"
                          value={
                            activeMember.photoUrl.startsWith('data:')
                              ? ''
                              : activeMember.photoUrl
                          }
                          onChange={(e) =>
                            updateMemberField(activeMember.slot, {
                              photoUrl: e.target.value,
                            })
                          }
                          placeholder={
                            activeMember.photoUrl.startsWith('data:')
                              ? 'Uploaded portrait image active'
                              : 'https://example.com/member-photo.jpg'
                          }
                          className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white focus:border-[#D4AF37]/80 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={activeMember.name}
                        onChange={(e) =>
                          updateMemberField(activeMember.slot, { name: e.target.value })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white focus:border-[#D4AF37]/80 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Official Designation
                      </label>
                      <input
                        type="text"
                        value={activeMember.designation}
                        onChange={(e) =>
                          updateMemberField(activeMember.slot, {
                            designation: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white focus:border-[#D4AF37]/80 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
              <p className="text-[11px] text-slate-400">
                Portraits and member assignments sync securely to your Google Sheets Settings tab.
              </p>
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSaveBoard}
                className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold disabled:opacity-50 shrink-0"
              >
                {isSyncing ? 'Saving...' : 'Save Board Members'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
