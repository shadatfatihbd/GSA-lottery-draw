import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  FastForward,
  FileText,
  History,
  Image as ImageIcon,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  SeniorJuniorDraw,
  SeniorJuniorState,
  TournamentConfig,
} from '../types/tournament';
import {
  parsePlayersFromFileText,
  runSeniorJuniorLottery,
} from '../utils/lotteryEngine';
import {
  exportSeniorJuniorToPdf,
  exportSeniorJuniorToPng,
  formatSeniorJuniorShareText,
  getSeniorJuniorWhatsAppUrl,
} from '../utils/seniorJuniorExport';
import { copyToClipboard } from '../utils/shareUtils';

interface SeniorJuniorLotteryViewProps {
  config: TournamentConfig;
  state: SeniorJuniorState;
  isAdmin: boolean;
  isSyncing: boolean;
  onUpdateLists: (seniors: string[], juniors: string[]) => void;
  onCommitDraw: (draw: SeniorJuniorDraw) => void;
  onResetCurrentDraw: () => void;
  onSelectHistoryDraw: (draw: SeniorJuniorDraw) => void;
  onDeleteHistoryDraw: (drawId: string) => void;
  onSendPairsToFixtures?: (draw: SeniorJuniorDraw) => void;
  onRequestAdminLogin: () => void;
}

type PendingWarningAction =
  | { kind: 'new_draw'; instant: boolean }
  | { kind: 'reset_draw' }
  | { kind: 'clear_seniors' }
  | { kind: 'clear_juniors' }
  | { kind: 'delete_history'; drawId: string; drawCode: string }
  | null;

const SAMPLE_SENIORS = [
  'AL Amin',
  'Bone Amin',
  'Sagir Ahmed',
  'Hasan Mahmud',
  'Imran Raj',
  'Sohag Khan',
  'Ismail Hossain',
  'Omor Faruk',
];

const SAMPLE_JUNIORS = [
  'Rakib Jomaddar',
  'Sabbir Rahman',
  'Emran Howlader',
  'Tanvir Ahmed',
  'Hasan Ali',
  'Hasib Sayem',
  'Musa Jomaddar',
  'Shadat Fatih',
];

export function SeniorJuniorLotteryView({
  config,
  state,
  isAdmin,
  isSyncing,
  onUpdateLists,
  onCommitDraw,
  onResetCurrentDraw,
  onSelectHistoryDraw,
  onDeleteHistoryDraw,
  onSendPairsToFixtures,
  onRequestAdminLogin,
}: SeniorJuniorLotteryViewProps) {
  const { seniors, juniors, currentDraw, history } = state;

  // Participant list management states
  const [seniorInput, setSeniorInput] = useState('');
  const [juniorInput, setJuniorInput] = useState('');
  const [editingSeniorIdx, setEditingSeniorIdx] = useState<number | null>(null);
  const [editingSeniorVal, setEditingSeniorVal] = useState('');
  const [editingJuniorIdx, setEditingJuniorIdx] = useState<number | null>(null);
  const [editingJuniorVal, setEditingJuniorVal] = useState('');
  const [bulkSide, setBulkSide] = useState<'senior' | 'junior' | null>(null);
  const [bulkText, setBulkText] = useState('');
  const seniorFileRef = useRef<HTMLInputElement | null>(null);
  const juniorFileRef = useRef<HTMLInputElement | null>(null);

  // Draw & animation states
  const [drawError, setDrawError] = useState<string | null>(null);
  const [pendingWarning, setPendingWarning] = useState<PendingWarningAction>(null);
  const [animatingDraw, setAnimatingDraw] = useState<SeniorJuniorDraw | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [spinTick, setSpinTick] = useState(0);
  const [justCompleted, setJustCompleted] = useState(false);

  // Export & History UI states
  const [copiedText, setCopiedText] = useState(false);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Derived pairing counts
  const expectedPairsCount = Math.min(seniors.length, juniors.length);
  const unpairedSeniorsDiff = Math.max(0, seniors.length - juniors.length);
  const unpairedJuniorsDiff = Math.max(0, juniors.length - seniors.length);
  const canStartDraw = seniors.length >= 1 && juniors.length >= 1 && !animatingDraw;

  // Commit helper to finish animation safely without duplicate saves
  const committedDrawIdRef = useRef<string | null>(null);

  const finalizeAnimatedDraw = (draw: SeniorJuniorDraw) => {
    if (committedDrawIdRef.current === draw.id) return;
    committedDrawIdRef.current = draw.id;
    setAnimatingDraw(null);
    setRevealedCount(draw.pairs.length);
    setJustCompleted(true);
    onCommitDraw(draw);
  };

  // Sequential one-by-one reveal timer during active animation
  useEffect(() => {
    if (!animatingDraw) return;

    const total = animatingDraw.pairs.length;
    if (total === 0) {
      finalizeAnimatedDraw(animatingDraw);
      return;
    }

    const spinTimer = window.setInterval(() => {
      setSpinTick((t) => t + 1);
    }, 85);

    // Reveal each pair smoothly one by one (~700ms step, capped slightly on very large pools)
    const stepMs = total > 14 ? 460 : 720;
    const stepTimers: number[] = [];

    for (let i = 1; i <= total; i++) {
      stepTimers.push(
        window.setTimeout(() => {
          setRevealedCount(i);
        }, i * stepMs)
      );
    }

    const doneTimer = window.setTimeout(() => {
      finalizeAnimatedDraw(animatingDraw);
    }, total * stepMs + 550);

    return () => {
      window.clearInterval(spinTimer);
      stepTimers.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(doneTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animatingDraw]);

  const activeSpinSlot = useMemo(() => {
    if (!animatingDraw) return null;
    const nextPair = animatingDraw.pairs[revealedCount];
    if (!nextPair) return null;
    const sPool = seniors.length > 0 ? seniors : [nextPair.senior.name];
    const jPool = juniors.length > 0 ? juniors : [nextPair.junior.name];
    return {
      pairNumber: nextPair.pairNumber,
      spinningSenior: sPool[spinTick % sPool.length],
      spinningJunior: jPool[(spinTick * 3 + 1) % jPool.length],
    };
  }, [animatingDraw, revealedCount, spinTick, seniors, juniors]);

  // CRUD handlers for Senior & Junior lists (Admin-only)
  const handleAddSenior = (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const clean = seniorInput.trim();
    if (!clean) return;
    setDrawError(null);
    onUpdateLists([...seniors, clean], juniors);
    setSeniorInput('');
  };

  const handleAddJunior = (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const clean = juniorInput.trim();
    if (!clean) return;
    setDrawError(null);
    onUpdateLists(seniors, [...juniors, clean]);
    setJuniorInput('');
  };

  const handleSaveSeniorEdit = (idx: number) => {
    if (!isAdmin) return;
    const clean = editingSeniorVal.trim();
    if (!clean) return;
    const next = seniors.map((name, i) => (i === idx ? clean : name));
    onUpdateLists(next, juniors);
    setEditingSeniorIdx(null);
  };

  const handleSaveJuniorEdit = (idx: number) => {
    if (!isAdmin) return;
    const clean = editingJuniorVal.trim();
    if (!clean) return;
    const next = juniors.map((name, i) => (i === idx ? clean : name));
    onUpdateLists(seniors, next);
    setEditingJuniorIdx(null);
  };

  const handleDeleteSenior = (idx: number) => {
    if (!isAdmin) return;
    onUpdateLists(
      seniors.filter((_, i) => i !== idx),
      juniors
    );
    if (editingSeniorIdx === idx) setEditingSeniorIdx(null);
  };

  const handleDeleteJunior = (idx: number) => {
    if (!isAdmin) return;
    onUpdateLists(
      seniors,
      juniors.filter((_, i) => i !== idx)
    );
    if (editingJuniorIdx === idx) setEditingJuniorIdx(null);
  };

  const handleImportFile = async (
    e: ChangeEvent<HTMLInputElement>,
    side: 'senior' | 'junior'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isAdmin) return;
    const text = await file.text();
    const names = parsePlayersFromFileText(text, file.name);
    if (names.length === 0) return;
    if (side === 'senior') {
      onUpdateLists([...seniors, ...names], juniors);
    } else {
      onUpdateLists(seniors, [...juniors, ...names]);
    }
  };

  const handleApplyBulkAdd = () => {
    if (!isAdmin || !bulkSide) return;
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setBulkSide(null);
      return;
    }
    if (bulkSide === 'senior') {
      onUpdateLists([...seniors, ...lines], juniors);
    } else {
      onUpdateLists(seniors, [...juniors, ...lines]);
    }
    setBulkText('');
    setBulkSide(null);
  };

  const handleLoadSampleLists = () => {
    if (!isAdmin) return;
    setDrawError(null);
    onUpdateLists(SAMPLE_SENIORS, SAMPLE_JUNIORS);
  };

  // Start draw execution (after optional overwrite warning)
  const triggerStartDraw = (instant: boolean, bypassWarning = false) => {
    if (!isAdmin) {
      onRequestAdminLogin();
      return;
    }
    if (animatingDraw) return;
    setDrawError(null);

    if (currentDraw && !bypassWarning) {
      setPendingWarning({ kind: 'new_draw', instant });
      return;
    }

    const { draw, error } = runSeniorJuniorLottery(config, seniors, juniors);
    if (error || !draw) {
      setDrawError(error || 'Unable to start Senior–Junior lottery draw.');
      return;
    }

    setPendingWarning(null);
    committedDrawIdRef.current = null;

    if (instant) {
      finalizeAnimatedDraw(draw);
    } else {
      setJustCompleted(false);
      setRevealedCount(0);
      setSpinTick(0);
      setAnimatingDraw(draw);
    }
  };

  const handleConfirmWarning = () => {
    if (!pendingWarning || !isAdmin) return;
    const action = pendingWarning;
    setPendingWarning(null);

    if (action.kind === 'new_draw') {
      triggerStartDraw(action.instant, true);
    } else if (action.kind === 'reset_draw') {
      setAnimatingDraw(null);
      setJustCompleted(false);
      onResetCurrentDraw();
    } else if (action.kind === 'clear_seniors') {
      onUpdateLists([], juniors);
      setEditingSeniorIdx(null);
    } else if (action.kind === 'clear_juniors') {
      onUpdateLists(seniors, []);
      setEditingJuniorIdx(null);
    } else if (action.kind === 'delete_history') {
      onDeleteHistoryDraw(action.drawId);
    }
  };

  const handleCopyResults = async (draw: SeniorJuniorDraw) => {
    const ok = await copyToClipboard(formatSeniorJuniorShareText(draw));
    if (ok) {
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 2200);
    }
  };

  const handleDownloadPng = (draw: SeniorJuniorDraw) => {
    const parts = exportSeniorJuniorToPng(draw);
    if (parts > 1) {
      setImageNotice(`Exported ${parts} high-resolution PNG pages.`);
      window.setTimeout(() => setImageNotice(null), 3500);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-page-enter">
      {/* Header Intro */}
      <section className="no-print space-y-1.5">
        <div className="text-[11px] sm:text-xs font-medium text-[#D4AF37]">
          ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena
        </div>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              Senior–Junior Lottery Draw
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mt-1 leading-relaxed">
              {isAdmin
                ? 'Manage separate Senior and Junior participant lists, then randomly pair each Senior with one unique Junior.'
                : 'Public read-only view of Senior and Junior participant lists and official completed pairing results.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                showHistory
                  ? 'border-[#D4AF37]/70 bg-[#D4AF37]/15 text-[#F5D76E]'
                  : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200'
              }`}
            >
              <History size={14} />
              <span>Previous Draws ({history.length})</span>
            </button>

            {isAdmin && seniors.length === 0 && juniors.length === 0 && (
              <button
                type="button"
                onClick={handleLoadSampleLists}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-semibold text-[#F5D76E] transition-colors whitespace-nowrap"
              >
                <Sparkles size={14} />
                <span>Load Sample Lists (8+8)</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Public Read-Only Banner */}
      {!isAdmin && (
        <section className="no-print apple-glass rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-200">
            <Lock size={15} className="text-[#D4AF37] shrink-0" />
            <span>
              Public Read-Only Mode — Sign in as Admin to edit participant lists or start the Senior–Junior draw.
            </span>
          </div>
          <button
            type="button"
            onClick={onRequestAdminLogin}
            className="px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            Admin Sign In
          </button>
        </section>
      )}

      {/* Previous Senior–Junior Draws Drawer */}
      {showHistory && (
        <section className="no-print apple-glass rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                Previous Senior–Junior Draw Results ({history.length})
              </h2>
              <p className="text-xs text-slate-400">
                Select any saved draw to view or export its pairings.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              aria-label="Close previous draws"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08]"
            >
              <X size={16} />
            </button>
          </div>

          {history.length === 0 ? (
            <div className="py-6 text-center text-xs sm:text-sm text-slate-400">
              No completed Senior–Junior draws saved yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
              {history.map((item) => {
                const isActive = currentDraw?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`apple-subcard rounded-xl p-3.5 flex items-center justify-between gap-3 ${
                      isActive ? 'border-[#D4AF37]/60' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#F5D76E]">
                        <span>{item.drawCode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-400">{item.dateFormatted}</span>
                        {isActive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400">Active</span>
                          </>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-white truncate">
                        {item.tournamentName}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {item.seniorsCount} Seniors · {item.juniorsCount} Juniors ·{' '}
                        {item.pairs.length} Pairs
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setJustCompleted(false);
                          onSelectHistoryDraw(item);
                          setShowHistory(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold whitespace-nowrap"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => exportSeniorJuniorToPdf(item)}
                        title="Download PDF"
                        aria-label="Download PDF"
                        className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:border-[#D4AF37]/50 hover:text-[#F5D76E]"
                      >
                        <FileText size={13} />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingWarning({
                              kind: 'delete_history',
                              drawId: item.id,
                              drawCode: item.drawCode,
                            })
                          }
                          title="Delete saved draw"
                          aria-label="Delete saved draw"
                          className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:border-red-500/50 hover:text-red-400"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Inline Warning Confirmation Bar (Reset / Overwrite / Clear) */}
      {pendingWarning && isAdmin && (
        <section
          role="alert"
          className="no-print rounded-2xl border border-amber-500/45 bg-amber-500/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-100">
            <AlertTriangle size={17} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              {pendingWarning.kind === 'new_draw' && (
                <span>
                  A completed Senior–Junior draw (<strong>{currentDraw?.drawCode}</strong>) is currently active. Running a new draw will replace the active result (saved history remains intact).
                </span>
              )}
              {pendingWarning.kind === 'reset_draw' && (
                <span>
                  Reset the current active draw display (<strong>{currentDraw?.drawCode}</strong>)? The participant lists will stay intact and previous draws remain in history.
                </span>
              )}
              {pendingWarning.kind === 'clear_seniors' && (
                <span>
                  Clear all {seniors.length} participants from the Senior List? This change saves immediately to Google Sheets.
                </span>
              )}
              {pendingWarning.kind === 'clear_juniors' && (
                <span>
                  Clear all {juniors.length} participants from the Junior List? This change saves immediately to Google Sheets.
                </span>
              )}
              {pendingWarning.kind === 'delete_history' && (
                <span>
                  Permanently delete saved draw record <strong>{pendingWarning.drawCode}</strong> from Google Sheets?
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setPendingWarning(null)}
              className="px-3.5 py-2 rounded-xl border border-white/15 bg-black/30 hover:bg-black/50 text-xs font-medium text-slate-200 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmWarning}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#05070E] text-xs font-bold whitespace-nowrap"
            >
              Confirm
            </button>
          </div>
        </section>
      )}

      {/* Bulk Paste Drawer (Admin Only) */}
      {isAdmin && bulkSide && (
        <section className="no-print apple-glass rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-white">
              Bulk Add to {bulkSide === 'senior' ? 'Senior List' : 'Junior List'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setBulkSide(null);
                setBulkText('');
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
          <p className="text-xs text-slate-400">
            Paste one participant name per line to append them to the{' '}
            {bulkSide === 'senior' ? 'Senior' : 'Junior'} list.
          </p>
          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={5}
            placeholder={'Player Name 1\nPlayer Name 2\nPlayer Name 3'}
            className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setBulkSide(null);
                setBulkText('');
              }}
              className="px-3.5 py-2 rounded-xl border border-white/10 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApplyBulkAdd}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold"
            >
              Add Names
            </button>
          </div>
        </section>
      )}

      {/* Two Separate Participant Lists: Senior List & Junior List */}
      <section className="no-print grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-stretch">
        {/* SENIOR PARTICIPANTS PANEL */}
        <div className="apple-glass rounded-2xl p-4 sm:p-5 flex flex-col space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                Senior Participants
              </h2>
              <p className="text-[11px] text-slate-400">
                Senior List · Paired 1-to-1 with Juniors
              </p>
            </div>
            <div className="font-mono text-xs sm:text-sm font-semibold text-[#F5D76E] tabular-nums">
              {seniors.length} Senior{seniors.length === 1 ? '' : 's'}
            </div>
          </div>

          {isAdmin && (
            <>
              <form onSubmit={handleAddSenior} className="flex gap-2">
                <input
                  type="text"
                  value={seniorInput}
                  onChange={(e) => setSeniorInput(e.target.value)}
                  placeholder="Enter Senior participant name..."
                  aria-label="Add Senior participant"
                  className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!seniorInput.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 text-[#05070E] text-xs font-bold whitespace-nowrap shrink-0"
                >
                  <Plus size={14} />
                  <span>Add</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBulkSide('senior');
                      setBulkText('');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-medium text-slate-200 whitespace-nowrap"
                  >
                    <Edit3 size={12} />
                    <span>Bulk Paste</span>
                  </button>

                  <input
                    ref={seniorFileRef}
                    type="file"
                    accept=".csv,.txt,text/csv,text/plain"
                    onChange={(e) => void handleImportFile(e, 'senior')}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => seniorFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-medium text-slate-200 whitespace-nowrap"
                  >
                    <Upload size={12} />
                    <span>Import CSV/TXT</span>
                  </button>
                </div>

                {seniors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPendingWarning({ kind: 'clear_seniors' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/25 bg-red-500/[0.08] hover:bg-red-500/[0.16] text-[11px] font-medium text-red-300 whitespace-nowrap"
                  >
                    <Trash2 size={12} />
                    <span>Clear Senior List</span>
                  </button>
                )}
              </div>
            </>
          )}

          {seniors.length === 0 ? (
            <div className="flex-1 min-h-[180px] rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center p-6 text-center text-xs sm:text-sm text-slate-400">
              <Users size={22} className="text-slate-600 mb-2" />
              <span>No Senior participants added yet.</span>
            </div>
          ) : (
            <div className="flex-1 max-h-72 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.08] rounded-xl bg-black/25">
              {seniors.map((name, idx) => (
                <div
                  key={`s-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="font-mono text-xs text-[#D4AF37] w-6 shrink-0 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {isAdmin && editingSeniorIdx === idx ? (
                      <input
                        type="text"
                        value={editingSeniorVal}
                        onChange={(e) => setEditingSeniorVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveSeniorEdit(idx);
                          } else if (e.key === 'Escape') {
                            setEditingSeniorIdx(null);
                          }
                        }}
                        autoFocus
                        className="flex-1 min-w-0 rounded-lg border border-[#D4AF37] bg-black/60 px-2.5 py-1 text-xs sm:text-sm text-white focus:outline-none"
                      />
                    ) : (
                      <span className="text-slate-100 font-medium truncate">{name}</span>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {editingSeniorIdx === idx ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSaveSeniorEdit(idx)}
                            className="px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#05070E] text-[11px] font-bold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSeniorIdx(null)}
                            className="px-2 py-1 rounded-lg border border-white/10 text-slate-300 text-[11px]"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSeniorIdx(idx);
                              setEditingSeniorVal(name);
                            }}
                            aria-label={`Edit ${name}`}
                            className="px-2 py-1 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:text-white"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSenior(idx)}
                            aria-label={`Delete ${name}`}
                            className="px-2 py-1 rounded-lg border border-white/10 text-[11px] text-slate-400 hover:border-red-500/40 hover:text-red-300"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* JUNIOR PARTICIPANTS PANEL */}
        <div className="apple-glass rounded-2xl p-4 sm:p-5 flex flex-col space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                Junior Participants
              </h2>
              <p className="text-[11px] text-slate-400">
                Junior List · Randomly Assigned to Seniors
              </p>
            </div>
            <div className="font-mono text-xs sm:text-sm font-semibold text-sky-300 tabular-nums">
              {juniors.length} Junior{juniors.length === 1 ? '' : 's'}
            </div>
          </div>

          {isAdmin && (
            <>
              <form onSubmit={handleAddJunior} className="flex gap-2">
                <input
                  type="text"
                  value={juniorInput}
                  onChange={(e) => setJuniorInput(e.target.value)}
                  placeholder="Enter Junior participant name..."
                  aria-label="Add Junior participant"
                  className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400/80 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!juniorInput.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-[#05070E] text-xs font-bold whitespace-nowrap shrink-0"
                >
                  <Plus size={14} />
                  <span>Add</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBulkSide('junior');
                      setBulkText('');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-medium text-slate-200 whitespace-nowrap"
                  >
                    <Edit3 size={12} />
                    <span>Bulk Paste</span>
                  </button>

                  <input
                    ref={juniorFileRef}
                    type="file"
                    accept=".csv,.txt,text/csv,text/plain"
                    onChange={(e) => void handleImportFile(e, 'junior')}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => juniorFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-medium text-slate-200 whitespace-nowrap"
                  >
                    <Upload size={12} />
                    <span>Import CSV/TXT</span>
                  </button>
                </div>

                {juniors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPendingWarning({ kind: 'clear_juniors' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/25 bg-red-500/[0.08] hover:bg-red-500/[0.16] text-[11px] font-medium text-red-300 whitespace-nowrap"
                  >
                    <Trash2 size={12} />
                    <span>Clear Junior List</span>
                  </button>
                )}
              </div>
            </>
          )}

          {juniors.length === 0 ? (
            <div className="flex-1 min-h-[180px] rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center p-6 text-center text-xs sm:text-sm text-slate-400">
              <Users size={22} className="text-slate-600 mb-2" />
              <span>No Junior participants added yet.</span>
            </div>
          ) : (
            <div className="flex-1 max-h-72 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.08] rounded-xl bg-black/25">
              {juniors.map((name, idx) => (
                <div
                  key={`j-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="font-mono text-xs text-sky-400 w-6 shrink-0 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {isAdmin && editingJuniorIdx === idx ? (
                      <input
                        type="text"
                        value={editingJuniorVal}
                        onChange={(e) => setEditingJuniorVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveJuniorEdit(idx);
                          } else if (e.key === 'Escape') {
                            setEditingJuniorIdx(null);
                          }
                        }}
                        autoFocus
                        className="flex-1 min-w-0 rounded-lg border border-sky-400 bg-black/60 px-2.5 py-1 text-xs sm:text-sm text-white focus:outline-none"
                      />
                    ) : (
                      <span className="text-slate-100 font-medium truncate">{name}</span>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {editingJuniorIdx === idx ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSaveJuniorEdit(idx)}
                            className="px-2.5 py-1 rounded-lg bg-sky-400 text-[#05070E] text-[11px] font-bold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingJuniorIdx(null)}
                            className="px-2 py-1 rounded-lg border border-white/10 text-slate-300 text-[11px]"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingJuniorIdx(idx);
                              setEditingJuniorVal(name);
                            }}
                            aria-label={`Edit ${name}`}
                            className="px-2 py-1 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:text-white"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteJunior(idx)}
                            aria-label={`Delete ${name}`}
                            className="px-2 py-1 rounded-lg border border-white/10 text-[11px] text-slate-400 hover:border-red-500/40 hover:text-red-300"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Balance Summary & Draw Launch Controls */}
      <section className="no-print apple-glass-gold rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="apple-subcard rounded-xl px-4 py-3">
            <div className="text-[11px] text-slate-400">Seniors Registered</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-white tabular-nums">
              {seniors.length}
            </div>
          </div>
          <div className="apple-subcard rounded-xl px-4 py-3">
            <div className="text-[11px] text-slate-400">Juniors Registered</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-sky-300 tabular-nums">
              {juniors.length}
            </div>
          </div>
          <div className="rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-4 py-3">
            <div className="text-[11px] text-[#F5D76E]">Unique Pairs Possible</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-[#F5D76E] tabular-nums">
              {expectedPairsCount}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs sm:text-sm text-slate-200">
          <CheckCircle2
            size={16}
            className={`shrink-0 mt-0.5 ${
              expectedPairsCount > 0 ? 'text-emerald-400' : 'text-slate-500'
            }`}
          />
          <span>
            {expectedPairsCount === 0
              ? 'Add at least 1 Senior and 1 Junior participant to enable the Senior–Junior Lottery Draw.'
              : seniors.length === juniors.length
              ? `Balanced lists (${seniors.length} Seniors and ${juniors.length} Juniors) — every participant will receive exactly one unique partner.`
              : unpairedJuniorsDiff > 0
              ? `${expectedPairsCount} random Senior–Junior pair${expectedPairsCount === 1 ? '' : 's'} will be formed. ${unpairedJuniorsDiff} Junior participant${unpairedJuniorsDiff === 1 ? '' : 's'} will remain unpaired.`
              : `${expectedPairsCount} random Senior–Junior pair${expectedPairsCount === 1 ? '' : 's'} will be formed. ${unpairedSeniorsDiff} Senior participant${unpairedSeniorsDiff === 1 ? '' : 's'} will remain unpaired.`}
          </span>
        </div>

        {drawError && (
          <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300 flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0" />
            <span>{drawError}</span>
          </div>
        )}

        {isAdmin ? (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={!canStartDraw || isSyncing}
              onClick={() => triggerStartDraw(false)}
              className="flex-1 min-h-[48px] py-3 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 disabled:cursor-not-allowed text-[#05070E] font-display text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.99] whitespace-nowrap"
            >
              <Shuffle size={18} className={animatingDraw ? 'animate-spin' : ''} />
              <span>
                {animatingDraw
                  ? 'Draw in Progress...'
                  : currentDraw
                  ? 'Start New Animated Draw'
                  : 'Start Lottery Draw'}
              </span>
            </button>

            <button
              type="button"
              disabled={!canStartDraw || isSyncing}
              onClick={() => triggerStartDraw(true)}
              className="min-h-[48px] py-3 px-4 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 disabled:opacity-40 disabled:cursor-not-allowed text-[#F5D76E] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
            >
              <FastForward size={16} />
              <span>Draw & Reveal All at Once</span>
            </button>

            {currentDraw && !animatingDraw && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => setPendingWarning({ kind: 'reset_draw' })}
                className="min-h-[48px] py-3 px-4 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw size={14} />
                <span>Reset Draw</span>
              </button>
            )}
          </div>
        ) : (
          <div className="text-xs text-slate-400">
            Only authenticated ECC Administrators can start or reset the Senior–Junior lottery draw.
          </div>
        )}
      </section>

      {/* LIVE ANIMATED PAIRING REVEAL STAGE */}
      {animatingDraw && (
        <section
          aria-live="polite"
          className="no-print apple-glass-gold rounded-2xl p-4 sm:p-7 space-y-5 animate-page-enter"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div>
              <div className="text-xs font-medium text-[#D4AF37]">
                Live Random Pairing Sequence · {animatingDraw.drawCode}
              </div>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-white mt-0.5">
                Revealing Senior–Junior Pairings ({Math.min(revealedCount, animatingDraw.pairs.length)} /{' '}
                {animatingDraw.pairs.length})
              </h2>
            </div>

            <button
              type="button"
              onClick={() => finalizeAnimatedDraw(animatingDraw)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-white hover:bg-slate-200 text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap self-start sm:self-auto"
            >
              <FastForward size={14} />
              <span>Reveal All at Once</span>
            </button>
          </div>

          {/* Active Slot Spinner for Upcoming Pair */}
          {activeSpinSlot && (
            <div className="apple-subcard rounded-2xl p-4 sm:p-6 space-y-3 border border-[#D4AF37]/30">
              <div className="text-center font-mono text-xs text-[#F5D76E] tracking-wider uppercase">
                Drawing Pair {String(activeSpinSlot.pairNumber).padStart(2, '0')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-3">
                <div className="rounded-xl border border-[#D4AF37]/30 bg-black/50 px-4 py-3 text-center">
                  <div className="text-[11px] text-slate-400">Senior</div>
                  <div className="text-base sm:text-lg font-bold text-[#F5D76E] truncate animate-slot-tick mt-0.5">
                    {activeSpinSlot.spinningSenior}
                  </div>
                </div>
                <div className="text-center font-display text-sm font-semibold text-slate-400">
                  Randomizing Partner
                </div>
                <div className="rounded-xl border border-sky-400/30 bg-black/50 px-4 py-3 text-center">
                  <div className="text-[11px] text-slate-400">Junior</div>
                  <div className="text-base sm:text-lg font-bold text-sky-300 truncate animate-slot-tick mt-0.5">
                    {activeSpinSlot.spinningJunior}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* One-by-One Revealed Pairs So Far */}
          {revealedCount > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {animatingDraw.pairs.slice(0, revealedCount).map((pair) => (
                <article
                  key={pair.id}
                  className="apple-subcard rounded-xl p-4 border border-[#D4AF37]/35 animate-team-reveal space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-mono text-[#F5D76E]">
                    <span>PAIR {String(pair.pairNumber).padStart(2, '0')}</span>
                    <span className="text-emerald-400">Locked</span>
                  </div>
                  <div className="space-y-1.5">
                    <div>
                      <div className="text-[11px] text-slate-400">Senior</div>
                      <div className="text-sm sm:text-base font-bold text-white truncate">
                        {pair.senior.name}
                      </div>
                    </div>
                    <div className="border-t border-white/[0.06] pt-1.5">
                      <div className="text-[11px] text-sky-400">Junior Partner</div>
                      <div className="text-sm sm:text-base font-bold text-sky-200 truncate">
                        {pair.junior.name}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* COMPLETED FINAL PAIRING RESULTS */}
      {!animatingDraw && currentDraw && (
        <div className="space-y-5">
          {justCompleted && (
            <div className="no-print animate-celebration apple-glass-gold rounded-2xl px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-white">
                <CheckCircle2 size={17} className="text-[#F5D76E] shrink-0" />
                <span>
                  Senior–Junior Draw Completed — {currentDraw.pairs.length} unique pairings verified and saved to Google Sheets.
                </span>
              </div>
              <span className="font-mono text-xs text-[#F5D76E]">
                {currentDraw.drawCode}
              </span>
            </div>
          )}

          <section className="sj-print-surface apple-glass-gold rounded-2xl p-4 sm:p-7 space-y-5">
            {/* Official Header */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="space-y-1 min-w-0">
                <div className="text-[11px] sm:text-xs font-medium text-[#D4AF37]">
                  ECC Sports Tournament Management · Ghopkhali Sports Arena ·{' '}
                  {currentDraw.drawCode}
                </div>
                <h2 className="font-display text-xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                  {currentDraw.tournamentName}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300">
                  {currentDraw.lotteryTitle || 'Senior–Junior Official Pairing Draw'}
                </p>
              </div>
            </div>

            {/* Metadata Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
              <div className="apple-subcard rounded-xl px-3 py-2.5 min-w-0">
                <div className="text-[11px] text-slate-400">Sport</div>
                <div className="mt-0.5 text-xs sm:text-sm font-semibold text-[#F5D76E] truncate">
                  {currentDraw.sportName}
                </div>
              </div>
              <div className="apple-subcard rounded-xl px-3 py-2.5 min-w-0">
                <div className="text-[11px] text-slate-400">Draw Date</div>
                <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-white tabular-nums truncate">
                  {currentDraw.dateFormatted}
                </div>
              </div>
              <div className="apple-subcard rounded-xl px-3 py-2.5 min-w-0">
                <div className="text-[11px] text-slate-400">Seniors</div>
                <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-white tabular-nums">
                  {currentDraw.seniorsCount}
                </div>
              </div>
              <div className="apple-subcard rounded-xl px-3 py-2.5 min-w-0">
                <div className="text-[11px] text-slate-400">Juniors</div>
                <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-sky-300 tabular-nums">
                  {currentDraw.juniorsCount}
                </div>
              </div>
              <div className="apple-subcard rounded-xl px-3 py-2.5 min-w-0 col-span-2 sm:col-span-1">
                <div className="text-[11px] text-slate-400">Total Pairs</div>
                <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-[#F5D76E] tabular-nums">
                  {currentDraw.pairs.length}
                </div>
              </div>
            </div>

            {/* Export & Print Toolbar */}
            <div className="no-print pt-3 border-t border-white/[0.08] flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[40px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold whitespace-nowrap"
              >
                <Printer size={14} />
                <span>Print Results</span>
              </button>

              <button
                type="button"
                onClick={() => exportSeniorJuniorToPdf(currentDraw)}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[40px] rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-xs font-semibold whitespace-nowrap"
              >
                <FileText size={14} />
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadPng(currentDraw)}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[40px] rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-100 text-xs font-medium whitespace-nowrap"
              >
                <ImageIcon size={14} />
                <span>Download Image</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyResults(currentDraw)}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[40px] rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-100 text-xs font-medium whitespace-nowrap"
              >
                {copiedText ? (
                  <Check size={14} className="text-emerald-400" />
                ) : (
                  <Copy size={14} />
                )}
                <span>{copiedText ? 'Copied Text' : 'Copy Results'}</span>
              </button>

              <a
                href={getSeniorJuniorWhatsAppUrl(currentDraw)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[40px] rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.14] text-xs font-medium text-emerald-300 whitespace-nowrap"
              >
                <span>Share via WhatsApp</span>
              </a>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => triggerStartDraw(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[40px] rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-white whitespace-nowrap ml-auto"
                >
                  <RefreshCw size={13} />
                  <span>Conduct New Draw</span>
                </button>
              )}
            </div>

            {imageNotice && (
              <div className="no-print text-xs text-[#F5D76E]">{imageNotice}</div>
            )}

            {/* Final Pairings Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 pt-2">
              {currentDraw.pairs.map((pair) => (
                <article
                  key={pair.id}
                  className="apple-subcard rounded-2xl overflow-hidden flex flex-col border border-white/[0.09]"
                >
                  <div className="h-1 w-full bg-[#D4AF37]" />
                  <div className="px-4 py-2.5 bg-white/[0.025] border-b border-white/[0.07] flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#F5D76E] tabular-nums">
                      PAIR {String(pair.pairNumber).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Senior & Junior
                    </span>
                  </div>
                  <div className="p-4 space-y-3">
                    <div>
                      <div className="text-[11px] text-slate-400">Senior Partner</div>
                      <div className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                        {pair.senior.name}
                      </div>
                    </div>
                    <div className="border-t border-white/[0.06] pt-2.5">
                      <div className="text-[11px] text-sky-400">Junior Partner</div>
                      <div className="text-sm sm:text-base font-bold text-sky-200 truncate mt-0.5">
                        {pair.junior.name}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Unpaired Participants Section (shown whenever counts differed) */}
            {(currentDraw.unpairedSeniors.length > 0 ||
              currentDraw.unpairedJuniors.length > 0) && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-2.5">
                  <h3 className="font-display text-sm sm:text-base font-bold text-amber-200">
                    Unpaired Participants (
                    {currentDraw.unpairedSeniors.length +
                      currentDraw.unpairedJuniors.length}
                    )
                  </h3>
                  <span className="text-xs text-slate-300">
                    Remaining without a partner due to unequal list sizes
                  </span>
                </div>

                {currentDraw.unpairedSeniors.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#F5D76E]">
                      Unpaired Seniors ({currentDraw.unpairedSeniors.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {currentDraw.unpairedSeniors.map((person, idx) => (
                        <div
                          key={person.id}
                          className="apple-subcard rounded-xl px-3 py-2 text-xs sm:text-sm text-white flex items-center gap-2"
                        >
                          <span className="font-mono text-xs text-[#D4AF37] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="truncate">{person.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {currentDraw.unpairedJuniors.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-sky-300">
                      Unpaired Juniors ({currentDraw.unpairedJuniors.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {currentDraw.unpairedJuniors.map((person, idx) => (
                        <div
                          key={person.id}
                          className="apple-subcard rounded-xl px-3 py-2 text-xs sm:text-sm text-white flex items-center gap-2"
                        >
                          <span className="font-mono text-xs text-sky-400 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="truncate">{person.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Optional Fixture Integration CTA for Paired Doubles/Partners */}
          {isAdmin && onSendPairsToFixtures && currentDraw.pairs.length >= 2 && (
            <section className="no-print apple-glass rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-white">
                  Schedule Matches for These {currentDraw.pairs.length} Senior–Junior Pairs?
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Send paired duos directly to the Fixture Generator as competing teams while keeping your draw results saved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSendPairsToFixtures(currentDraw)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold whitespace-nowrap shrink-0"
              >
                <span>Send Pairs to Fixture Generator</span>
                <ArrowRight size={14} />
              </button>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
