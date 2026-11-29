import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  Share2,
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
  onRedraw: () => void;
  onBackToSetup: () => void;
}

export function LotteryResults({
  draw,
  isRedrawing,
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
      setImageExportNotice(`Exported ${parts} high-resolution PNG pages to include every team cleanly.`);
      setTimeout(() => setImageExportNotice(null), 4000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Return & Re-Draw Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          onClick={onBackToSetup}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white transition-colors self-start"
        >
          <ArrowLeft size={15} />
          <span>Back to Setup & Players</span>
        </button>

        <button
          type="button"
          disabled={isRedrawing}
          onClick={onRedraw}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] disabled:opacity-50 text-[#060911] text-xs sm:text-sm font-extrabold tracking-wide uppercase transition-colors whitespace-nowrap"
        >
          <RefreshCw size={15} className={isRedrawing ? 'animate-spin' : ''} />
          <span>{isRedrawing ? 'RE-SHUFFLING...' : 'RE-DRAW LOTTERY'}</span>
        </button>
      </div>

      {/* Official Tournament Results Header Card */}
      <section className="rounded-md border border-[#D4AF37]/40 bg-[#0B1220] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-1.5">
            <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[#D4AF37]">
              ECC · Ghopkhali Sports Arena · Draw Ref {draw.drawCode}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
              TOURNAMENT: {draw.tournamentName}
            </h1>
            {draw.lotteryTitle && (
              <p className="text-sm text-slate-300">{draw.lotteryTitle}</p>
            )}
          </div>
        </div>

        {/* Required Result Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <div className="text-xs text-slate-400">Tournament Name</div>
            <div className="mt-0.5 text-sm font-semibold text-white truncate">
              {draw.tournamentName}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Sport Name</div>
            <div className="mt-0.5 text-sm font-semibold text-[#F5D76E]">
              {draw.sportName}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Lottery Date</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
              {draw.dateFormatted}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Total Players</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
              {draw.totalPlayers}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Team Size</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
              {draw.playersPerTeam} Players
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Total Teams</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[#F5D76E] tabular-nums">
              {draw.totalTeams}
            </div>
          </div>
        </div>

        {/* Export & Share Action Buttons */}
        <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportDrawToPdf(draw)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs font-bold uppercase tracking-wide transition-colors whitespace-nowrap"
          >
            <FileText size={15} />
            <span>DOWNLOAD LOTTERY PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadImage}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-xs font-bold uppercase tracking-wide transition-colors whitespace-nowrap"
          >
            <ImageIcon size={15} />
            <span>DOWNLOAD LOTTERY IMAGE</span>
          </button>

          <button
            type="button"
            onClick={handleCopyResults}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-500 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap"
          >
            {copiedResults ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copiedResults ? 'COPIED RESULTS' : 'COPY LOTTERY RESULTS'}</span>
          </button>

          <button
            type="button"
            onClick={handleShareLottery}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-500 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap"
          >
            <Share2 size={14} />
            <span>SHARE LOTTERY</span>
          </button>

          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-emerald-500/50 text-xs font-semibold text-emerald-300 transition-colors whitespace-nowrap"
          >
            <span>SHARE VIA WHATSAPP</span>
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-500 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap"
          >
            {copiedLink ? <Check size={14} className="text-emerald-400" /> : <Link2 size={14} />}
            <span>{copiedLink ? 'LINK COPIED' : 'COPY LINK'}</span>
          </button>
        </div>

        {imageExportNotice && (
          <div className="text-xs text-[#F5D76E]">{imageExportNotice}</div>
        )}
      </section>

      {/* Generated Teams Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {draw.teams.map((team, idx) => (
          <motion.article
            key={`${draw.id}-${team.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.4) }}
            className="rounded-md border border-slate-800 bg-[#0B1220] overflow-hidden flex flex-col"
          >
            <div className="h-1.5 w-full bg-[#D4AF37]" />
            <div className="px-5 py-3.5 bg-[#0E1628] border-b border-slate-800 flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-[#F5D76E] tracking-wide">
                {team.name}
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {team.players.length} Player{team.players.length === 1 ? '' : 's'}
                {team.isRemainderTeam ? ' · Remainder' : ''}
              </span>
            </div>

            <ul className="divide-y divide-slate-800/70 flex-1">
              {team.players.map((player, pIdx) => (
                <li
                  key={player.id}
                  className="px-5 py-3 flex items-center gap-3 text-sm text-white"
                >
                  <span className="font-mono text-xs text-slate-500 w-6 shrink-0 tabular-nums">
                    {String(pIdx + 1).padStart(2, '0')}
                  </span>
                  <span className="font-medium truncate">{player.name}</span>
                </li>
              ))}
            </ul>
          </motion.article>
        ))}
      </section>

      {/* Reserve Players Pool (if any remainder players were kept in reserve) */}
      {draw.reservePlayers.length > 0 && (
        <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="font-display text-base font-bold text-[#F5D76E]">
              Reserve Players ({draw.reservePlayers.length})
            </h3>
            <span className="text-xs text-slate-400">Not assigned to active teams</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {draw.reservePlayers.map((player, idx) => (
              <div
                key={player.id}
                className="rounded border border-slate-800 bg-[#080D17] px-3.5 py-2.5 text-sm text-slate-200 flex items-center gap-2.5"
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
