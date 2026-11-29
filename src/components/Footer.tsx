import { resolvePublicAssetPath } from '../utils/router';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/[0.07] bg-white/[0.015] backdrop-blur-xl px-3 sm:px-6 py-5 sm:py-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-9 rounded-xl bg-white p-0.5 border border-[#D4AF37]/45 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={resolvePublicAssetPath('/assets/aistudio/file_000000005f0481faa61dace43004da16_72f569ec.png')}
              alt="ECC LD Tournament Logo"
              className="w-full h-full object-contain"
            />
          </span>
          <div className="space-y-1 min-w-0">
            <div className="font-display text-sm font-semibold text-white tracking-tight">
              ECC Sports Tournament Management
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-relaxed">
              <span>Elite Control Community (ECC)</span>
              <span aria-hidden="true">·</span>
              <span>Hosted by Ghopkhali Sports Arena</span>
              <span aria-hidden="true">·</span>
              <span>Website Design by Shadat Fatih</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:text-right shrink-0">
          <span>PDF & Image Credit: Shadat Fatih</span>
        </div>
      </div>
    </footer>
  );
}
