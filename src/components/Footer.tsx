export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/[0.07] bg-white/[0.015] backdrop-blur-xl px-3 sm:px-6 py-5 sm:py-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 text-xs text-slate-400">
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:text-right shrink-0">
          <span>PDF & Image Credit: Shadat Fatih</span>
        </div>
      </div>
    </footer>
  );
}
