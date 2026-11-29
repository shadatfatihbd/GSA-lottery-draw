import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRightLeft,
  Crown,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  Unlock,
  UserPlus,
} from 'lucide-react';
import {
  TEAM_COLORS,
  TEAM_LOGO_IDS,
  getDisplaySportName,
} from '../constants/sports';
import { LotteryDraw, Player, Team, TeamLogoId } from '../types/tournament';
import { exportDrawToPng } from '../utils/imageExport';
import { generateRandomTeamNames } from '../utils/lotteryEngine';
import { exportDrawToPdf } from '../utils/pdfExport';
import { TeamLogoIcon } from './TeamLogoIcon';

interface TeamResultsViewProps {
  draw: LotteryDraw | null;
  onUpdateDraw: (updated: LotteryDraw) => void;
  onRedraw: () => void;
  onOpenShareModal: () => void;
  onNavigateLottery: () => void;
}

export function TeamResultsView({
  draw,
  onUpdateDraw,
  onRedraw,
  onOpenShareModal,
  onNavigateLottery,
}: TeamResultsViewProps) {
  const [editMode, setEditMode] = useState(false);
  const [transferSelection, setTransferSelection] = useState<{
    fromTeamId: string;
    playerId: string;
  } | null>(null);
  const [addReserveTeamId, setAddReserveTeamId] = useState<string | null>(null);

  if (!draw) {
    return (
      <div className="rounded-md border border-slate-800 bg-[#0B1220] p-12 text-center space-y-4">
        <h2 className="font-display text-xl font-bold text-white">No Lottery Results Generated</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Configure your tournament and players, then run the Automatic Lottery Engine to generate official teams.
        </p>
        <button
          type="button"
          onClick={onNavigateLottery}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-sm font-semibold transition-colors"
        >
          <span>Go to Lottery Engine</span>
        </button>
      </div>
    );
  }

  const snap = draw.tournamentSnapshot;
  const sportName = getDisplaySportName(snap);
  const unrevealedCount = draw.teams.filter((t) => !t.revealed).length;

  const updateTeams = (teams: Team[], reservePlayers: Player[] = draw.reservePlayers) => {
    onUpdateDraw({
      ...draw,
      teams,
      reservePlayers,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRevealAll = () => {
    updateTeams(draw.teams.map((t) => ({ ...t, revealed: true })));
  };

  const handleRevealOne = () => {
    const nextIdx = draw.teams.findIndex((t) => !t.revealed);
    if (nextIdx === -1) return;
    const updated = draw.teams.map((t, idx) => (idx === nextIdx ? { ...t, revealed: true } : t));
    updateTeams(updated);
  };

  const handleToggleLock = () => {
    const nextLocked = !draw.locked;
    if (nextLocked) setEditMode(false);
    onUpdateDraw({
      ...draw,
      locked: nextLocked,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRenameTeam = (teamId: string, name: string) => {
    updateTeams(draw.teams.map((t) => (t.id === teamId ? { ...t, name } : t)));
  };

  const handleChangeColor = (teamId: string, colorId: string) => {
    const color = TEAM_COLORS.find((c) => c.id === colorId) || TEAM_COLORS[0];
    updateTeams(draw.teams.map((t) => (t.id === teamId ? { ...t, color } : t)));
  };

  const handleChangeLogo = (teamId: string, logo: TeamLogoId) => {
    updateTeams(draw.teams.map((t) => (t.id === teamId ? { ...t, logo } : t)));
  };

  const handleRandomizeAllTeamNames = () => {
    const newNames = generateRandomTeamNames(draw.teams.length);
    updateTeams(draw.teams.map((t, idx) => ({ ...t, name: newNames[idx] })));
  };

  const handleSetCaptain = (teamId: string, playerId: string) => {
    updateTeams(
      draw.teams.map((t) => (t.id === teamId ? { ...t, captainId: playerId } : t))
    );
  };

  const handleRemovePlayerToReserve = (teamId: string, playerId: string) => {
    const sourceTeam = draw.teams.find((t) => t.id === teamId);
    const player = sourceTeam?.players.find((p) => p.id === playerId);
    if (!sourceTeam || !player) return;

    const updatedTeams = draw.teams.map((t) => {
      if (t.id !== teamId) return t;
      const remaining = t.players.filter((p) => p.id !== playerId);
      const nextCaptain =
        t.captainId === playerId ? (remaining[0]?.id ?? null) : t.captainId;
      return { ...t, players: remaining, captainId: nextCaptain };
    });

    updateTeams(updatedTeams, [...draw.reservePlayers, player]);
  };

  const handleTransferPlayer = (targetTeamId: string) => {
    if (!transferSelection) return;
    const { fromTeamId, playerId } = transferSelection;
    if (fromTeamId === targetTeamId) {
      setTransferSelection(null);
      return;
    }

    const fromTeam = draw.teams.find((t) => t.id === fromTeamId);
    const movingPlayer = fromTeam?.players.find((p) => p.id === playerId);
    if (!fromTeam || !movingPlayer) {
      setTransferSelection(null);
      return;
    }

    const updatedTeams = draw.teams.map((t) => {
      if (t.id === fromTeamId) {
        const remaining = t.players.filter((p) => p.id !== playerId);
        return {
          ...t,
          players: remaining,
          captainId: t.captainId === playerId ? remaining[0]?.id ?? null : t.captainId,
        };
      }
      if (t.id === targetTeamId) {
        return {
          ...t,
          players: [...t.players, movingPlayer],
          captainId: t.captainId ?? movingPlayer.id,
        };
      }
      return t;
    });

    updateTeams(updatedTeams);
    setTransferSelection(null);
  };

  const handleAddFromReserve = (teamId: string, playerId: string) => {
    const player = draw.reservePlayers.find((p) => p.id === playerId);
    if (!player) return;

    const updatedTeams = draw.teams.map((t) => {
      if (t.id !== teamId) return t;
      return {
        ...t,
        players: [...t.players, player],
        captainId: t.captainId ?? player.id,
      };
    });

    const updatedReserve = draw.reservePlayers.filter((p) => p.id !== playerId);
    updateTeams(updatedTeams, updatedReserve);
    setAddReserveTeamId(null);
  };

  return (
    <div className="space-y-6">
      {/* Tournament Results Header */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#D4AF37] font-medium">
              <span>{snap.organizer || 'Ghopkhali Sports Arena'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{draw.drawCode}</span>
              {draw.locked && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">Results Locked</span>
                </>
              )}
            </div>
            <h2 className="font-display text-2xl font-bold text-white">{snap.name}</h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
              <span>{snap.lotteryTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{sportName}</span>
              <span aria-hidden="true">·</span>
              <span>{snap.season}</span>
              <span aria-hidden="true">·</span>
              <span>{snap.date}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{draw.teams.length} Teams</span>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {unrevealedCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleRevealOne}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-xs font-semibold text-[#F5D76E] transition-colors whitespace-nowrap"
                >
                  <Eye size={14} />
                  <span>Reveal One Team ({unrevealedCount} left)</span>
                </button>
                <button
                  type="button"
                  onClick={handleRevealAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Sparkles size={14} />
                  <span>Reveal All Teams</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onRedraw}
              disabled={draw.locked}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <RefreshCw size={14} />
              <span>Re-draw</span>
            </button>

            <button
              type="button"
              onClick={handleToggleLock}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                draw.locked
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F5D76E]'
                  : 'border-slate-700 bg-[#080D17] hover:border-slate-600 text-slate-200'
              }`}
            >
              {draw.locked ? <Lock size={14} /> : <Unlock size={14} />}
              <span>{draw.locked ? 'Unlock Results' : 'Lock Results'}</span>
            </button>

            <button
              type="button"
              disabled={draw.locked}
              onClick={() => {
                setEditMode((v) => !v);
                setTransferSelection(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                editMode
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F5D76E]'
                  : 'border-slate-700 bg-[#080D17] hover:border-slate-600 text-slate-200'
              }`}
            >
              <Edit3 size={14} />
              <span>{editMode ? 'Done Editing' : 'Edit Teams'}</span>
            </button>

            <button
              type="button"
              onClick={() => exportDrawToPdf(draw)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <FileText size={14} className="text-[#D4AF37]" />
              <span>PDF</span>
            </button>

            <button
              type="button"
              onClick={() => exportDrawToPng(draw)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <ImageIcon size={14} className="text-[#D4AF37]" />
              <span>PNG</span>
            </button>

            <button
              type="button"
              onClick={onOpenShareModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Share2 size={14} />
              <span>Share</span>
            </button>
          </div>
        </div>

        {/* Edit Mode Utility Bar */}
        {editMode && !draw.locked && (
          <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-slate-300">
              {transferSelection
                ? 'Select a destination team card below to complete player transfer.'
                : 'Team Edit Mode active: rename teams, customize colors/emblems, assign captains, or transfer players.'}
            </div>
            <button
              type="button"
              onClick={handleRandomizeAllTeamNames}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F5D76E] font-medium hover:bg-[#D4AF37]/20 transition-colors whitespace-nowrap"
            >
              <Sparkles size={13} />
              <span>Randomize All Team Names</span>
            </button>
          </div>
        )}
      </section>

      {/* Team Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {draw.teams.map((team) => {
          const isTransferTarget =
            editMode &&
            transferSelection !== null &&
            transferSelection.fromTeamId !== team.id;

          if (!team.revealed) {
            return (
              <div
                key={team.id}
                className="rounded-md border border-slate-800 bg-[#0B1220] p-8 flex flex-col items-center justify-center text-center space-y-4 min-h-[240px]"
              >
                <div className="font-mono text-xs tracking-widest uppercase text-slate-500">
                  TEAM {String(team.teamNumber).padStart(2, '0')}
                </div>
                <div className="font-display text-lg font-semibold text-slate-300">
                  Sealed Draw Slot
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateTeams(
                      draw.teams.map((t) => (t.id === team.id ? { ...t, revealed: true } : t))
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-semibold text-[#F5D76E] transition-colors"
                >
                  <Eye size={14} />
                  <span>Reveal Team {String(team.teamNumber).padStart(2, '0')}</span>
                </button>
              </div>
            );
          }

          return (
            <motion.article
              key={team.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`rounded-md border bg-[#0B1220] overflow-hidden flex flex-col ${
                isTransferTarget
                  ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40'
                  : 'border-slate-800'
              }`}
            >
              {/* Top Color Accent Strip */}
              <div className="h-1.5 w-full" style={{ backgroundColor: team.color.hex }} />

              {/* Team Card Header */}
              <div className="px-5 py-4 bg-[#0E1628] border-b border-slate-800 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-[#080D17]"
                      style={{ borderColor: `${team.color.hex}55` }}
                    >
                      <TeamLogoIcon logo={team.logo} colorHex={team.color.hex} size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#D4AF37] uppercase tracking-wider">
                        <span>Team {String(team.teamNumber).padStart(2, '0')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-400">{team.players.length} Players</span>
                      </div>
                      {editMode && !draw.locked ? (
                        <input
                          type="text"
                          value={team.name}
                          onChange={(e) => handleRenameTeam(team.id, e.target.value)}
                          className="mt-1 w-full rounded border border-slate-700 bg-[#080D17] px-2.5 py-1 font-display text-base font-bold text-white focus:border-[#D4AF37] focus:outline-none"
                        />
                      ) : (
                        <h3 className="font-display text-lg font-bold text-white truncate">
                          {team.name}
                        </h3>
                      )}
                    </div>
                  </div>

                  {isTransferTarget && (
                    <button
                      type="button"
                      onClick={() => handleTransferPlayer(team.id)}
                      className="px-2.5 py-1.5 rounded bg-[#D4AF37] text-[#060911] text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      Move Here
                    </button>
                  )}
                </div>

                {/* Color & Logo Selectors in Edit Mode */}
                {editMode && !draw.locked && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80">
                    <select
                      value={team.color.id}
                      onChange={(e) => handleChangeColor(team.id, e.target.value)}
                      className="rounded border border-slate-700 bg-[#080D17] px-2 py-1 text-xs text-slate-200 focus:border-[#D4AF37] focus:outline-none"
                    >
                      {TEAM_COLORS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={team.logo}
                      onChange={(e) => handleChangeLogo(team.id, e.target.value as TeamLogoId)}
                      className="rounded border border-slate-700 bg-[#080D17] px-2 py-1 text-xs text-slate-200 capitalize focus:border-[#D4AF37] focus:outline-none"
                    >
                      {TEAM_LOGO_IDS.map((l) => (
                        <option key={l} value={l}>
                          Logo: {l}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Players List */}
              <div className="flex-1 divide-y divide-slate-800/70">
                {team.players.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-slate-500 text-center">
                    No players assigned to this team.
                  </div>
                ) : (
                  team.players.map((player, idx) => {
                    const isCaptain = player.id === team.captainId;
                    const isSelectedForTransfer =
                      transferSelection?.fromTeamId === team.id &&
                      transferSelection.playerId === player.id;

                    return (
                      <div
                        key={player.id}
                        className={`flex items-center justify-between gap-2 px-5 py-2.5 text-sm ${
                          isSelectedForTransfer ? 'bg-[#D4AF37]/12' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-xs text-slate-500 w-5 shrink-0 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span
                            className={`truncate ${
                              isCaptain ? 'font-semibold text-[#F5D76E]' : 'text-slate-100'
                            }`}
                          >
                            {player.name}
                          </span>
                          {player.jerseyNumber && (
                            <span className="font-mono text-xs text-slate-500 shrink-0 tabular-nums">
                              #{player.jerseyNumber}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isCaptain && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#D4AF37]">
                              <Crown size={12} />
                              <span>CPT</span>
                            </span>
                          )}

                          {editMode && !draw.locked && (
                            <>
                              {!isCaptain && (
                                <button
                                  type="button"
                                  title="Assign as Captain"
                                  onClick={() => handleSetCaptain(team.id, player.id)}
                                  className="p-1 rounded border border-slate-700 text-slate-400 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
                                >
                                  <Crown size={12} />
                                </button>
                              )}
                              <button
                                type="button"
                                title="Transfer Player to Another Team"
                                onClick={() =>
                                  setTransferSelection(
                                    isSelectedForTransfer
                                      ? null
                                      : { fromTeamId: team.id, playerId: player.id }
                                  )
                                }
                                className={`p-1 rounded border transition-colors ${
                                  isSelectedForTransfer
                                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#060911]'
                                    : 'border-slate-700 text-slate-400 hover:text-white'
                                }`}
                              >
                                <ArrowRightLeft size={12} />
                              </button>
                              <button
                                type="button"
                                title="Move Player to Reserve Pool"
                                onClick={() => handleRemovePlayerToReserve(team.id, player.id)}
                                className="p-1 rounded border border-slate-700 text-slate-400 hover:border-red-500 hover:text-red-400 transition-colors"
                              >
                                <Trash2 size={12} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add Player From Reserve in Edit Mode */}
              {editMode && !draw.locked && draw.reservePlayers.length > 0 && (
                <div className="px-5 py-3 border-t border-slate-800 bg-[#080D17]">
                  {addReserveTeamId === team.id ? (
                    <div className="flex items-center gap-2">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) handleAddFromReserve(team.id, e.target.value);
                        }}
                        className="flex-1 rounded border border-slate-700 bg-[#0B1220] px-2.5 py-1.5 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      >
                        <option value="" disabled>
                          Select reserve player...
                        </option>
                        {draw.reservePlayers.map((rp) => (
                          <option key={rp.id} value={rp.id}>
                            {rp.name} {rp.jerseyNumber ? `(#${rp.jerseyNumber})` : ''}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setAddReserveTeamId(null)}
                        className="text-xs text-slate-400 hover:text-white px-2"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddReserveTeamId(team.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4AF37] hover:text-[#F5D76E]"
                    >
                      <UserPlus size={13} />
                      <span>Add Player from Reserve ({draw.reservePlayers.length})</span>
                    </button>
                  )}
                </div>
              )}

              {/* Card Footer */}
              <div className="px-5 py-2.5 border-t border-slate-800/80 bg-[#080D17] flex items-center justify-between text-[11px] text-slate-500">
                <span className="truncate">{team.tournamentName}</span>
                <span className="font-mono shrink-0">{team.color.name}</span>
              </div>
            </motion.article>
          );
        })}
      </section>

      {/* Reserve & Excluded Pools */}
      {(draw.reservePlayers.length > 0 ||
        draw.excludedPlayers.length > 0 ||
        draw.unassignedPlayers.length > 0) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {draw.reservePlayers.length > 0 && (
            <div className="rounded-md border border-slate-800 bg-[#0B1220] p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <h3 className="font-display text-sm font-semibold text-white">
                  Official Reserve Pool ({draw.reservePlayers.length})
                </h3>
                <span className="text-xs text-slate-400">Available for substitution</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {draw.reservePlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3 py-2 rounded border border-slate-800 bg-[#080D17] text-xs text-slate-200"
                  >
                    <span className="truncate">
                      <span className="font-mono text-slate-500 mr-2">{idx + 1}.</span>
                      {p.name}
                    </span>
                    {p.jerseyNumber && (
                      <span className="font-mono text-slate-500 ml-2">#{p.jerseyNumber}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {(draw.excludedPlayers.length > 0 || draw.unassignedPlayers.length > 0) && (
            <div className="rounded-md border border-slate-800 bg-[#0B1220] p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <h3 className="font-display text-sm font-semibold text-white">
                  Excluded / Unassigned Players (
                  {draw.excludedPlayers.length + draw.unassignedPlayers.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[...draw.excludedPlayers, ...draw.unassignedPlayers].map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3 py-2 rounded border border-slate-800 bg-[#080D17] text-xs text-slate-400"
                  >
                    <span className="truncate">
                      <span className="font-mono text-slate-600 mr-2">{idx + 1}.</span>
                      {p.name}
                    </span>
                    <span className="text-[11px] text-slate-500">Not Drawn</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
