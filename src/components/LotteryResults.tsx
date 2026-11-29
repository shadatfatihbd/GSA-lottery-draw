import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  Share2,
  Sparkles,
} from 'lucide-react';
import { LotteryDraw } from '../types/tournament';
import { exportDrawToPng } from '../utils/imageExport';
import { exportDrawToPdf } from '../utils/pdfExport';
import {
  buildShareableDrawUrl,
  copyToClipboard,
  formatDrawShareText,
  getWhatsAppShareUrl,
  triggerNativeShare,
} from '../utils/shareUtils';

interface LotteryResultsProps {
  draw: LotteryDraw;
  isRedrawing: boolean;
  isAdmin: boolean;
  animateReveal?: boolean;
  justCompleted?: boolean;
  onRedraw: () => void;
  onBackToSetup: () => void;
}

const TEAM_ACCENTS = [
  { bar: 'bg-[#D4AF37]', title: 'text-[#F5D76E]', index: 'text-[#D4AF37]' },
  { bar: 'bg-sky-400/80', title: 'text-sky-200', index: 'text-sky-400/80' },
  { bar: 'bg-emerald-400/80', title: 'text-emerald-200', index: 'text-emerald-400/80' },
  { bar: 'bg-indigo-400/80', title: 'text-indigo-200', index: 'text-indigo-400/80' },
  { bar: 'bg-amber-400/80', title: 'text-amber-200', index: 'text-amber-400/80' },
  { bar: 'bg-rose-400/80', title: 'text-rose-200', index: 'text-rose-400/80' },
  { bar: 'bg-teal-400/80', title: 'text-teal-200', index: 'text-teal-400/80' },
  { bar: 'bg-violet-400/80', title: 'text-violet-200', index: 'text-violet-400/80' },
];

export function LotteryResults({
  draw,
  isRedrawing,
  isAdmin,
  animateReveal = true,
  justCompleted = false,
  onRedraw,
  onBackToSetup,
}: LotteryResultsProps) {
  const [copiedResults, setCopiedResults] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [imageExportNotice, setImageExportNotice] = useState<string | null>(null);

  const whatsAppUrl = getWhatsAppShareUrl(draw);
  const shareUrl = buildShareableDrawUrl(draw);

  const handleCopyResults = async () => {
    const ok = await copyToClipboard(formatDrawShareText(draw));
    if (ok) {
      setCopiedResults(true);
      setTimeout(() => setCopiedResults(false), 2200);
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleShareLottery = async () => {
    const shared = await triggerNativeShare(draw);
    if (!shared) {
      await handleCopyResults();
    }
  };

  const handleDownloadImage = () => {
    const parts = exportDrawToPng(draw);
    if (parts > 1) {
      setImageExportNotice(
        `Exported ${parts} high-resolution PNG pages to include every team cleanly.`
      );
      setTimeout(() => setImageExportNotice(null), 4000);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-page-enter">
      {/* Top Return & Re-Draw Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onBackToSetup}
          className="inline-flex items-center justify-center sm:justify-start gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-xs sm:text-sm font-medium text-slate-200 hover:text-white transition-all active:scale-[0.98]"
        >
          <ArrowLeft size={15} />
          <span>Back to Setup & Players</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            disabled={isRedrawing}
            onClick={onRedraw}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-50 disabled:cursor-not-allowed text-[#05070E] text-xs sm:text-sm font-bold tracking-tight transition-all active:scale-[0.98] whitespace-nowrap shadow-sm"
          >
            <RefreshCw size={15} className={isRedrawing ? 'animate-spin' : ''} />
            <span>{isRedrawing ? 'Drawing...' : 'Re-Draw Lottery'}</span>
          </button>
        )}
      </div>

      {/* Subtle Draw Complete Celebration Notice */}
      {justCompleted && (
        <div className="animate-celebration apple-glass-gold rounded-2xl px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-white">
            <CheckCircle2 size={17} className="text-[#F5D76E] shrink-0" />
            <span>
              Draw Complete — {draw.totalPlayers} players verified and randomized across{' '}
              {draw.totalTeams} teams.
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#F5D76E]">
            <Sparkles size={13} />
            <span>{draw.drawCode}</span>
          </span>
        </div>
      )}

      {/* Official Tournament Results Header Card */}
      <section className="apple-glass-gold rounded-2xl p-4 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-white/[0.08] pb-4 sm:pb-5">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] sm:text-xs font-medium text-[#D4AF37]">
              ECC Sports Tournament Management · Ghopkhali Sports Arena · {draw.drawCode}
            </div>
            <h1 className="font-display text-xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              {draw.tournamentName}
            </h1>
            {draw.lotteryTitle && (
              <p className="text-xs sm:text-sm text-slate-300">{draw.lotteryTitle}</p>
            )}
          </div>
        </div>

        {/* Result Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
          <div className="apple-subcard rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 min-w-0">
            <div className="text-[11px] text-slate-400">Tournament Name</div>
            <div className="mt-0.5 text-xs sm:text-sm font-semibold text-white truncate">
              {draw.tournamentName}
            </div>
          </div>
          <div className="apple-subcard rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 min-w-0">
            <div className="text-[11px] text-slate-400">Sport Name</div>
            <div className="mt-0.5 text-xs sm:text-sm font-semibold text-[#F5D76E] truncate">
              {draw.sportName}
            </div>
          </div>
          <div className="apple-subcard rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 min-w-0">
            <div className="text-[11px] text-slate-400">Lottery Date</div>
            <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-white tabular-nums truncate">
              {draw.dateFormatted}
            </div>
          </div>
          <div className="apple-subcard rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 min-w-0">
            <div className="text-[11px] text-slate-400">Total Players</div>
            <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-white tabular-nums">
              {draw.totalPlayers}
            </div>
          </div>
          <div className="apple-subcard rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 min-w-0">
            <div className="text-[11px] text-slate-400">Team Size</div>
            <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-white tabular-nums">
              {draw.playersPerTeam} Players
            </div>
          </div>
          <div className="apple-subcard rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 min-w-0">
            <div className="text-[11px] text-slate-400">Total Teams</div>
            <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-[#F5D76E] tabular-nums">
              {draw.totalTeams}
            </div>
          </div>
        </div>

        {/* Export & Share Action Buttons */}
        <div className="pt-4 border-t border-white/[0.08] grid grid-cols-1 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => exportDrawToPdf(draw)}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[42px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <FileText size={15} />
            <span>Download Lottery PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadImage}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[42px] rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <ImageIcon size={15} />
            <span>Download Lottery Image</span>
          </button>

          <button
            type="button"
            onClick={handleCopyResults}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-100 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            {copiedResults ? (
              <Check size={14} className="text-emerald-400" />
            ) : (
              <Copy size={14} />
            )}
            <span>{copiedResults ? 'Copied Results' : 'Copy Lottery Results'}</span>
          </button>

          <button
            type="button"
            onClick={handleShareLottery}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-100 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <Share2 size={14} />
            <span>Share Lottery</span>
          </button>

          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.14] text-xs font-medium text-emerald-300 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <span>Share via WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-100 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            {copiedLink ? (
              <Check size={14} className="text-emerald-400" />
            ) : (
              <Link2 size={14} />
            )}
            <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
          </button>
        </div>

        {imageExportNotice && (
          <div className="text-xs text-[#F5D76E]">{imageExportNotice}</div>
        )}
      </section>

      {/* Generated Teams Grid — Sequential Reveal & Subtle Per-Team Accent */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {draw.teams.map((team, idx) => {
          const accent = TEAM_ACCENTS[idx % TEAM_ACCENTS.length];
          return (
            <article
              key={`${draw.id}-${team.id}`}
              style={
                animateReveal
                  ? { animationDelay: `${Math.min(idx * 85, 720)}ms` }
                  : undefined
              }
              className={`apple-glass rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 ${
                animateReveal ? 'animate-team-reveal' : ''
              }`}
            >
              <div className={`h-1 w-full ${accent.bar}`} />
              <div className="px-4 sm:px-5 py-3.5 bg-white/[0.025] border-b border-white/[0.07] flex items-center justify-between gap-3">
                <h2 className={`font-display text-base sm:text-lg font-bold tracking-tight truncate ${accent.title}`}>
                  {team.name}
                </h2>
                <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                  {team.players.length} Player{team.players.length === 1 ? '' : 's'}
                  {team.isRemainderTeam ? ' · Remainder' : ''}
                </span>
              </div>

              <ul className="divide-y divide-white/[0.05] flex-1">
                {team.players.map((player, pIdx) => (
                  <li
                    key={player.id}
                    className="px-4 sm:px-5 py-2.5 sm:py-3 flex items-center gap-3 text-sm text-white hover:bg-white/[0.02] transition-colors"
                  >
                    <span
                      className={`font-mono text-xs w-6 shrink-0 tabular-nums ${accent.index}`}
                    >
                      {String(pIdx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-medium truncate">{player.name}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>

      {/* Reserve Players Pool */}
      {draw.reservePlayers.length > 0 && (
        <section className="apple-glass rounded-2xl p-4 sm:p-6 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <h3 className="font-display text-base font-bold text-[#F5D76E]">
              Reserve Players ({draw.reservePlayers.length})
            </h3>
            <span className="text-xs text-slate-400">Not assigned to active teams</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {draw.reservePlayers.map((player, idx) => (
              <div
                key={player.id}
                className="apple-subcard rounded-xl px-3.5 py-2.5 text-sm text-slate-200 flex items-center gap-2.5"
              >
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="truncate">{player.name}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
