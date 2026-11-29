import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  Info,
  Link2,
  Share2,
} from 'lucide-react';
import { getDisplaySportName } from '../constants/sports';
import { LotteryDraw } from '../types/tournament';
import { exportDrawToPng, renderDrawPosterCanvas } from '../utils/imageExport';
import { exportDrawToPdf } from '../utils/pdfExport';
import {
  buildShareableDrawUrl,
  copyToClipboard,
  formatDrawShareText,
  getFacebookShareUrl,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  triggerNativeShare,
} from '../utils/shareUtils';

interface ExportCenterViewProps {
  draw: LotteryDraw | null;
  onNavigateLottery: () => void;
}

export function ExportCenterView({ draw, onNavigateLottery }: ExportCenterViewProps) {
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!draw) {
      setPosterPreviewUrl(null);
      return;
    }
    const canvas = renderDrawPosterCanvas(draw);
    setPosterPreviewUrl(canvas.toDataURL('image/png', 0.92));
  }, [draw]);

  if (!draw) {
    return (
      <div className="rounded-md border border-slate-800 bg-[#0B1220] p-12 text-center space-y-4">
        <h2 className="font-display text-xl font-bold text-white">Export Center Ready</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Generate a tournament lottery draw first to unlock A4 PDF sheets, high-resolution PNG posters, and social sharing tools.
        </p>
        <button
          type="button"
          onClick={onNavigateLottery}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-sm font-semibold transition-colors"
        >
          <span>Open Lottery Engine</span>
        </button>
      </div>
    );
  }

  const snap = draw.tournamentSnapshot;
  const shareUrl = buildShareableDrawUrl(draw);
  const whatsAppUrl = getWhatsAppShareUrl(draw);
  const telegramUrl = getTelegramShareUrl(draw);
  const facebookUrl = getFacebookShareUrl(draw);

  const handleCopyText = async () => {
    const ok = await copyToClipboard(formatDrawShareText(draw));
    if (ok) {
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">Export & Share Center</h2>
        <p className="mt-1 text-sm text-slate-400">
          Download print-ready A4 PDF documents, international PNG posters, or distribute official results.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Export Controls */}
        <section className="lg:col-span-5 space-y-5">
          <div className="rounded-md border border-slate-800 bg-[#0B1220] p-5 space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <div className="font-mono text-xs text-[#D4AF37]">{draw.drawCode}</div>
              <h3 className="font-display text-lg font-bold text-white mt-0.5">{snap.name}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {getDisplaySportName(snap)} · {draw.teams.length} Teams × {snap.playersPerTeam}{' '}
                Players
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => exportDrawToPdf(draw)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-sm font-bold transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <FileText size={17} />
                  <span>Download Official A4 PDF</span>
                </span>
                <span className="font-mono text-[11px] uppercase">Vector</span>
              </button>

              <button
                type="button"
                onClick={() => exportDrawToPng(draw)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-sm font-semibold transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <ImageIcon size={17} />
                  <span>Download High-Res PNG Poster</span>
                </span>
                <span className="font-mono text-[11px] uppercase">2200px</span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
              <div>PDF Credit: Hosted by Ghopkhali Sports Arena · Shadat Fatih</div>
              <div>Image Credit: Ghopkhali Sports Arena · Shadat Fatih</div>
            </div>
          </div>

          {/* Share Tools */}
          <div className="rounded-md border border-slate-800 bg-[#0B1220] p-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">Share Results</h3>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyText}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                {copiedText ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                <span>{copiedText ? 'Copied Result' : 'Copy Result'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                {copiedLink ? <Check size={14} className="text-emerald-400" /> : <Link2 size={14} />}
                <span>{copiedLink ? 'Copied Link' : 'Copy Share Link'}</span>
              </button>

              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center px-3 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-emerald-500/50 text-xs font-medium text-slate-200 transition-colors"
              >
                WhatsApp
              </a>

              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center px-3 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-sky-500/50 text-xs font-medium text-slate-200 transition-colors"
              >
                Telegram
              </a>

              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center px-3 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-blue-500/50 text-xs font-medium text-slate-200 transition-colors"
              >
                Facebook
              </a>

              <button
                type="button"
                onClick={() => void triggerNativeShare(draw)}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors"
              >
                <Share2 size={13} />
                <span>Mobile Share</span>
              </button>
            </div>

            <div className="flex items-start gap-2 rounded border border-slate-800 bg-[#080D17] p-3 text-[11px] text-slate-400 leading-relaxed">
              <Info size={14} className="text-[#D4AF37] shrink-0 mt-0.5" />
              <span>
                Running without a backend: Share Links embed the complete draw in the URL hash. Short database-hosted links across devices require a hosted result storage server.
              </span>
            </div>
          </div>
        </section>

        {/* Live PNG Poster Preview */}
        <section className="lg:col-span-7 rounded-md border border-slate-800 bg-[#0B1220] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-display text-base font-semibold text-white">
              Live PNG Tournament Poster Preview
            </h3>
            <span className="font-mono text-xs text-slate-400">Gold / Black / White</span>
          </div>

          <div className="rounded-md border border-slate-800 bg-[#05080F] p-3 overflow-hidden">
            {posterPreviewUrl ? (
              <img
                src={posterPreviewUrl}
                alt={`${snap.name} PNG tournament poster preview`}
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded-sm block"
              />
            ) : (
              <div className="py-20 text-center text-xs text-slate-500">
                Rendering high-resolution poster preview...
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
