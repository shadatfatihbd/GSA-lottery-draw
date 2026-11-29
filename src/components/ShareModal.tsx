import { useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  Info,
  Link2,
  Share2,
  X,
} from 'lucide-react';
import { LotteryDraw } from '../types/tournament';
import { exportDrawToPng } from '../utils/imageExport';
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

interface ShareModalProps {
  open: boolean;
  draw: LotteryDraw | null;
  onClose: () => void;
}

export function ShareModal({ open, draw, onClose }: ShareModalProps) {
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open || !draw) return null;

  const shareUrl = buildShareableDrawUrl(draw);
  const whatsAppUrl = getWhatsAppShareUrl(draw);
  const telegramUrl = getTelegramShareUrl(draw);
  const facebookUrl = getFacebookShareUrl(draw);

  const handleCopyResult = async () => {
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

  const handleNativeShare = async () => {
    const shared = await triggerNativeShare(draw);
    if (!shared) {
      await handleCopyResult();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-lg rounded-md border border-slate-800 bg-[#0C121E] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 id="share-modal-title" className="font-display text-lg font-bold text-white">
              Share & Export Results
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {draw.tournamentSnapshot.name} · Draw {draw.drawCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="text-slate-400 hover:text-white p-1 rounded transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => exportDrawToPdf(draw)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <FileText size={16} />
            <span>Download A4 PDF</span>
          </button>

          <button
            type="button"
            onClick={() => exportDrawToPng(draw)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D76E] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <ImageIcon size={16} />
            <span>Download PNG Poster</span>
          </button>

          <button
            type="button"
            onClick={handleCopyResult}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap"
          >
            {copiedText ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
            <span>{copiedText ? 'Result Copied' : 'Copy Result Text'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap"
          >
            {copiedLink ? <Check size={16} className="text-emerald-400" /> : <Link2 size={16} />}
            <span>{copiedLink ? 'Link Copied' : 'Copy Share Link'}</span>
          </button>
        </div>

        {/* Social & Mobile Channels */}
        <div className="mt-5 pt-4 border-t border-slate-800">
          <div className="text-xs font-medium text-slate-400 mb-3">
            Share via Messaging & Social Platforms
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center px-3 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-emerald-500/50 hover:text-emerald-300 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              WhatsApp
            </a>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center px-3 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-sky-500/50 hover:text-sky-300 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              Telegram
            </a>
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center px-3 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-blue-500/50 hover:text-blue-300 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              Facebook
            </a>
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 hover:text-[#F5D76E] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <Share2 size={13} />
              <span>Mobile Share</span>
            </button>
          </div>
        </div>

        {/* Transparent Share Link Architecture Note */}
        <div className="mt-5 flex items-start gap-2.5 rounded-md border border-slate-800 bg-[#080D17] p-3 text-xs text-slate-400 leading-relaxed">
          <Info size={15} className="text-[#D4AF37] shrink-0 mt-0.5" />
          <span>
            Share links encode the draw payload directly in the URL hash so they open immediately without a backend. Short, persistent database-backed links across different devices require a hosted result storage server.
          </span>
        </div>
      </div>
    </div>
  );
}
