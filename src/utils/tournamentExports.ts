import { jsPDF } from 'jspdf';
import { getEffectiveStatLabels } from '../constants/gamePresets';
import {
  FixtureConfig,
  FixtureMatch,
  PointsRow,
  TournamentWorkspace,
} from '../types/tournamentSystem';

const CREDIT_LINE =
  'ECC Sports Tournament Management (Elite Control Community)  |  Hosted by Ghopkhali Sports Arena  |  Website Design, PDF & Image Credit: Shadat Fatih';

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tournament'
  );
}

function truncateCtx(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}...`).width > maxW) {
    s = s.slice(0, -1);
  }
  return `${s}...`;
}

function drawPdfBanner(
  doc: jsPDF,
  pageW: number,
  margin: number,
  title: string,
  subtitle: string,
  meta: string,
  isContinuation = false
) {
  const h = isContinuation ? 20 : 38;
  doc.setFillColor(8, 13, 23);
  doc.rect(0, 0, pageW, h, 'F');
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.75);
  doc.line(0, h, pageW, h);

  if (isContinuation) {
    doc.setTextColor(212, 175, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('ECC SPORTS TOURNAMENT MANAGEMENT', margin, 8);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.text(title, margin, 15);
    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(subtitle, pageW - margin, 15, { align: 'right' });
  } else {
    doc.setTextColor(212, 175, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('ECC SPORTS TOURNAMENT MANAGEMENT  ·  ELITE CONTROL COMMUNITY', margin, 10);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(17);
    doc.text(doc.splitTextToSize(title.toUpperCase(), pageW - margin * 2)[0] || title, margin, 20);

    doc.setTextColor(203, 213, 225);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(subtitle, margin, 27);

    doc.setTextColor(148, 163, 184);
    doc.setFontSize(8.2);
    doc.text(meta, margin, 33.5);
  }
}

function drawPdfFooters(doc: jsPDF, pageW: number, pageH: number, margin: number) {
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    const fy = pageH - 13;
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(0.4);
    doc.line(margin, fy - 2, pageW - margin, fy - 2);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.text('ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena', margin, fy + 2.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.4);
    doc.text(
      'Elite Control Community (ECC)  |  Website Design by Shadat Fatih  |  PDF & Image Credit: Shadat Fatih',
      margin,
      fy + 6.8
    );

    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${p} of ${total}`, pageW - margin, fy + 2.5, { align: 'right' });
  }
}

function drawCanvasHeader(
  ctx: CanvasRenderingContext2D,
  width: number,
  padX: number,
  headerH: number,
  title: string,
  subtitle: string,
  meta: string,
  rightBadge: string
) {
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(26, 26, width - 52, headerH - 26);

  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(26, headerH, width - 52, 4);

  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 24px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ECC SPORTS TOURNAMENT MANAGEMENT · ELITE CONTROL COMMUNITY', padX, 82);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(rightBadge, width - padX, 82);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 54px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateCtx(ctx, title.toUpperCase(), width - padX * 2), padX, 154);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateCtx(ctx, subtitle, width - padX * 2), padX, 202);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText(truncateCtx(ctx, meta, width - padX * 2), padX, 254);
}

function drawCanvasFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  padX: number,
  footerH: number
) {
  const fy = height - footerH;
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(26, fy, width - 52, footerH - 26);
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(26, fy, width - 52, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena', padX, fy + 58);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Elite Control Community (ECC) · Website Design by Shadat Fatih', padX, fy + 92);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PDF & Image Credit: Shadat Fatih', width - padX, fy + 74);
}

function triggerCanvasPngDownload(canvas: HTMLCanvasElement, filename: string) {
  const url = canvas.toDataURL('image/png', 1.0);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/* ============================================================================
 * 1. POINTS TABLE EXPORTS (PDF, PNG, COPY TEXT)
 * ========================================================================== */

export interface NamedPointsTable {
  title: string;
  rows: PointsRow[];
}

export function exportPointsTablePdf(config: FixtureConfig, tables: NamedPointsTable[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;
  const maxY = pageH - 22;

  const statLabels = getEffectiveStatLabels(
    config.sportName,
    config.gamePresetId,
    config.statLabels
  );
  const participantHeader = config.participantMode === 'players' ? 'PLAYER' : 'TEAM';
  const allowDraws = config.allowDraws !== false;

  const meta = allowDraws
    ? `Sport: ${config.sportName}  |  Win: ${config.pointRules.win} pts  |  Draw: ${config.pointRules.draw} pt  |  Loss: ${config.pointRules.loss} pts`
    : `Sport: ${config.sportName}  |  Win: ${config.pointRules.win} pts  |  Loss: ${config.pointRules.loss} pts (No Draws)`;
  drawPdfBanner(doc, pageW, margin, config.tournamentName, 'Official Points Table Standings', meta);

  let y = 46;

  tables.forEach((table) => {
    const neededHeader = 18 + Math.min(table.rows.length, 4) * 7;
    if (y + neededHeader > maxY) {
      doc.addPage();
      drawPdfBanner(doc, pageW, margin, config.tournamentName, 'Points Table (Cont.)', meta, true);
      y = 28;
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(table.title, margin, y);
    y += 4;

    const cols = [
      { label: 'POS', w: 11, align: 'left' as const },
      { label: participantHeader, w: 66, align: 'left' as const },
      { label: 'MP', w: 12, align: 'right' as const },
      { label: 'W', w: 12, align: 'right' as const },
      { label: 'D', w: 12, align: 'right' as const },
      { label: 'L', w: 12, align: 'right' as const },
      { label: statLabels.forShort, w: 13, align: 'right' as const },
      { label: statLabels.againstShort, w: 13, align: 'right' as const },
      { label: statLabels.diffShort, w: 15, align: 'right' as const },
      { label: 'PTS', w: 16, align: 'right' as const },
    ];

    const drawTableHeader = () => {
      doc.setFillColor(12, 19, 34);
      doc.rect(margin, y, contentW, 8.5, 'F');
      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      let cx = margin + 3;
      cols.forEach((c) => {
        const tx = c.align === 'right' ? cx + c.w - 4 : cx;
        doc.text(c.label, tx, y + 5.7, { align: c.align });
        cx += c.w;
      });
      y += 8.5;
    };

    drawTableHeader();

    table.rows.forEach((row, idx) => {
      if (y + 7 > maxY) {
        doc.addPage();
        drawPdfBanner(doc, pageW, margin, config.tournamentName, 'Points Table (Cont.)', meta, true);
        y = 28;
        drawTableHeader();
      }

      if (row.qualified) {
        doc.setFillColor(254, 249, 231);
      } else if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
      } else {
        doc.setFillColor(255, 255, 255);
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentW, 7, 'FD');

      let cx = margin + 3;
      const values = [
        String(row.position).padStart(2, '0'),
        `${row.teamName}${row.qualified ? ' (Q)' : ''}`,
        String(row.played),
        String(row.wins),
        String(row.draws),
        String(row.losses),
        String(row.gf),
        String(row.ga),
        row.gd > 0 ? `+${row.gd}` : String(row.gd),
        String(row.points),
      ];

      cols.forEach((c, cIdx) => {
        doc.setFont('helvetica', cIdx === 1 || cIdx === 9 ? 'bold' : 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(cIdx === 9 ? 161 : 15, cIdx === 9 ? 118 : 23, cIdx === 9 ? 10 : 42);
        const val = doc.splitTextToSize(values[cIdx], c.w - 4)[0] || values[cIdx];
        const tx = c.align === 'right' ? cx + c.w - 4 : cx;
        doc.text(val, tx, y + 4.8, { align: c.align });
        cx += c.w;
      });

      y += 7;
    });

    y += 8;
  });

  drawPdfFooters(doc, pageW, pageH, margin);
  doc.save(`${slugify(config.tournamentName)}-points-table.pdf`);
}

export function exportPointsTablePng(config: FixtureConfig, tables: NamedPointsTable[]): void {
  const width = 2200;
  const padX = 80;
  const contentW = width - padX * 2;
  const headerH = 290;
  const footerH = 140;
  const rowH = 56;

  let bodyH = 0;
  tables.forEach((t) => {
    bodyH += 70 + 62 + Math.max(1, t.rows.length) * rowH + 46;
  });

  const height = headerH + 40 + bodyH + footerH;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  const statLabels = getEffectiveStatLabels(
    config.sportName,
    config.gamePresetId,
    config.statLabels
  );
  const participantHeader = config.participantMode === 'players' ? 'PLAYER' : 'TEAM';
  const allowDraws = config.allowDraws !== false;
  const meta = allowDraws
    ? `SPORT: ${config.sportName.toUpperCase()}   ·   WIN: ${config.pointRules.win}   ·   DRAW: ${config.pointRules.draw}   ·   LOSS: ${config.pointRules.loss}`
    : `SPORT: ${config.sportName.toUpperCase()}   ·   WIN: ${config.pointRules.win}   ·   LOSS: ${config.pointRules.loss}   ·   DRAWLESS`;
  drawCanvasHeader(
    ctx,
    width,
    padX,
    headerH,
    config.tournamentName,
    'Official Points Table Standings',
    meta,
    'POINTS TABLE'
  );

  let y = headerH + 45;
  const colOffsets = [30, 120, 860, 990, 1120, 1250, 1380, 1520, 1660, 1840, 2000];
  const colLabels = [
    'POS',
    participantHeader,
    'MP',
    'W',
    'D',
    'L',
    statLabels.forShort,
    statLabels.againstShort,
    statLabels.diffShort,
    'PTS',
  ];

  tables.forEach((table) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#D4AF37';
    ctx.font = '700 30px "Outfit", sans-serif';
    ctx.fillText(table.title.toUpperCase(), padX, y + 36);
    y += 58;

    // Table header bar
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(padX, y, contentW, 60);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, y, contentW, 60);

    ctx.fillStyle = '#D4AF37';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    colLabels.forEach((lbl, idx) => {
      ctx.textAlign = idx >= 2 ? 'right' : 'left';
      const x = idx >= 2 ? padX + colOffsets[idx + 1] - 24 : padX + colOffsets[idx];
      ctx.fillText(lbl, x, y + 38);
    });
    y += 60;

    table.rows.forEach((row, rIdx) => {
      ctx.fillStyle = row.qualified
        ? 'rgba(212, 175, 55, 0.08)'
        : rIdx % 2 === 1
        ? '#090F1C'
        : '#0B1220';
      ctx.fillRect(padX, y, contentW, rowH);
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1;
      ctx.strokeRect(padX, y, contentW, rowH);

      const vals = [
        String(row.position).padStart(2, '0'),
        `${row.teamName}${row.qualified ? '  [Q]' : ''}`,
        String(row.played),
        String(row.wins),
        String(row.draws),
        String(row.losses),
        String(row.gf),
        String(row.ga),
        row.gd > 0 ? `+${row.gd}` : String(row.gd),
        String(row.points),
      ];

      vals.forEach((val, idx) => {
        ctx.textAlign = idx >= 2 ? 'right' : 'left';
        ctx.fillStyle =
          idx === 9 ? '#F5D76E' : idx === 1 ? '#FFFFFF' : idx === 0 ? '#94A3B8' : '#E2E8F0';
        ctx.font =
          idx === 1 || idx === 9
            ? '700 24px "Plus Jakarta Sans", sans-serif'
            : '600 22px "JetBrains Mono", monospace';
        const x = idx >= 2 ? padX + colOffsets[idx + 1] - 24 : padX + colOffsets[idx];
        const safe = idx === 1 ? truncateCtx(ctx, val, 700) : val;
        ctx.fillText(safe, x, y + 36);
      });

      y += rowH;
    });

    y += 46;
  });

  drawCanvasFooter(ctx, width, height, padX, footerH);
  triggerCanvasPngDownload(canvas, `${slugify(config.tournamentName)}-points-table.png`);
}

export function formatPointsTableText(
  config: FixtureConfig,
  tables: NamedPointsTable[]
): string {
  const statLabels = getEffectiveStatLabels(
    config.sportName,
    config.gamePresetId,
    config.statLabels
  );
  const participantHeader = config.participantMode === 'players' ? 'PLAYER' : 'TEAM';
  const lines: string[] = [
    `*${config.tournamentName.toUpperCase()} — POINTS TABLE*`,
    `Sport: ${config.sportName}`,
    '',
  ];

  tables.forEach((table) => {
    lines.push(`*${table.title}*`);
    lines.push(
      `POS | ${participantHeader} | MP | W | D | L | ${statLabels.forShort} | ${statLabels.againstShort} | ${statLabels.diffShort} | PTS`
    );
    table.rows.forEach((r) => {
      const gd = r.gd > 0 ? `+${r.gd}` : String(r.gd);
      const q = r.qualified ? ' [Q]' : '';
      lines.push(
        `${String(r.position).padStart(2, '0')} | ${r.teamName}${q} | ${r.played} | ${r.wins} | ${r.draws} | ${r.losses} | ${r.gf} | ${r.ga} | ${gd} | ${r.points}`
      );
    });
    lines.push('');
  });

  lines.push(CREDIT_LINE);
  return lines.join('\n');
}

/* ============================================================================
 * 2. FIXTURE / MATCH SCHEDULE EXPORTS (PDF, PNG, COPY TEXT)
 * ========================================================================== */

export function exportFixturePdf(config: FixtureConfig, matches: FixtureMatch[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;
  const maxY = pageH - 22;

  const meta = `Sport: ${config.sportName}  |  Matches: ${matches.length}  |  Venue: ${config.defaultVenue || 'Main Ground'}`;
  drawPdfBanner(doc, pageW, margin, config.tournamentName, 'Official Match Fixture & Schedule', meta);

  let y = 46;

  // Group matches by roundLabel preserving order
  const groups = new Map<string, FixtureMatch[]>();
  matches.forEach((m) => {
    const key = m.roundLabel || `Round ${m.roundNumber}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  });

  groups.forEach((roundMatches, roundTitle) => {
    if (y + 22 > maxY) {
      doc.addPage();
      drawPdfBanner(doc, pageW, margin, config.tournamentName, 'Match Schedule (Cont.)', meta, true);
      y = 28;
    }

    doc.setFillColor(12, 19, 34);
    doc.rect(margin, y, contentW, 8.5, 'F');
    doc.setTextColor(212, 175, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text(roundTitle.toUpperCase(), margin + 4, y + 5.7);
    y += 10;

    roundMatches.forEach((m) => {
      if (y + 13 > maxY) {
        doc.addPage();
        drawPdfBanner(doc, pageW, margin, config.tournamentName, 'Match Schedule (Cont.)', meta, true);
        y = 28;
      }

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.rect(margin, y, contentW, 11.5, 'FD');

      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.text(`${m.matchCode}`, margin + 3.5, y + 4.8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.text(`${m.date} ${m.time}`, margin + 3.5, y + 9.2);

      const homeLabel = m.homeTeamName;
      const awayLabel = m.awayTeamName;
      const hasNumericScores =
        m.status === 'Completed' && m.homeScore !== null && m.awayScore !== null;
      const scoreText = hasNumericScores
        ? `${m.homeScore}  -  ${m.awayScore}`
        : m.status === 'Completed' && m.resultType === 'draw'
        ? 'DRAW'
        : 'vs';

      const centerX = margin + contentW * 0.52;
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(
        doc.splitTextToSize(homeLabel, 44)[0] || homeLabel,
        centerX - 10,
        y + 6.8,
        { align: 'right' }
      );

      doc.setTextColor(161, 118, 10);
      doc.text(scoreText, centerX, y + 6.8, { align: 'center' });

      doc.setTextColor(15, 23, 42);
      doc.text(
        doc.splitTextToSize(awayLabel, 44)[0] || awayLabel,
        centerX + 10,
        y + 6.8,
        { align: 'left' }
      );

      // Right: Venue & Status
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.text(doc.splitTextToSize(m.venue || 'TBD', 34)[0] || '', margin + contentW - 3, y + 4.8, {
        align: 'right',
      });
      doc.setFont('helvetica', 'bold');
      const statusText =
        m.status === 'Completed' && !hasNumericScores
          ? m.resultType === 'draw'
            ? 'DRAW'
            : m.winnerTeamId === m.homeTeamId || m.resultType === 'home_win'
            ? `WIN · ${m.homeTeamName.slice(0, 14).toUpperCase()}`
            : m.winnerTeamId === m.awayTeamId || m.resultType === 'away_win'
            ? `WIN · ${m.awayTeamName.slice(0, 14).toUpperCase()}`
            : 'COMPLETED'
          : m.status.toUpperCase();
      doc.text(statusText, margin + contentW - 3, y + 9.2, { align: 'right' });

      y += 12.8;
    });

    y += 4;
  });

  drawPdfFooters(doc, pageW, pageH, margin);
  doc.save(`${slugify(config.tournamentName)}-fixture-schedule.pdf`);
}

export function exportFixturePng(config: FixtureConfig, matches: FixtureMatch[]): number {
  const matchesPerImage = 24;
  const totalParts = Math.max(1, Math.ceil(matches.length / matchesPerImage));

  for (let part = 0; part < totalParts; part++) {
    const slice = matches.slice(part * matchesPerImage, (part + 1) * matchesPerImage);
    const width = 2200;
    const padX = 80;
    const contentW = width - padX * 2;
    const headerH = 290;
    const footerH = 140;
    const rowH = 86;
    const height = headerH + 40 + slice.length * (rowH + 14) + 30 + footerH;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#060911';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    const meta = `SPORT: ${config.sportName.toUpperCase()}   ·   MATCHES: ${matches.length}   ·   VENUE: ${(config.defaultVenue || 'MAIN GROUND').toUpperCase()}`;
    const badge = totalParts > 1 ? `FIXTURE · PAGE ${part + 1}/${totalParts}` : 'OFFICIAL FIXTURE';
    drawCanvasHeader(
      ctx,
      width,
      padX,
      headerH,
      config.tournamentName,
      'Official Match Schedule & Results',
      meta,
      badge
    );

    let y = headerH + 45;

    slice.forEach((m) => {
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(padX, y, contentW, rowH);
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.strokeRect(padX, y, contentW, rowH);

      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(padX, y, 6, rowH);

      // Left: Match Code & Round
      ctx.textAlign = 'left';
      ctx.fillStyle = '#D4AF37';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(m.matchCode, padX + 26, y + 36);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateCtx(ctx, m.roundLabel, 260), padX + 26, y + 66);

      // Center: Home vs Away
      const homeLabel = m.homeTeamName;
      const awayLabel = m.awayTeamName;
      const centerX = padX + contentW * 0.55;
      const hasNumericScores =
        m.status === 'Completed' && m.homeScore !== null && m.awayScore !== null;
      const scoreText = hasNumericScores
        ? `${m.homeScore}  :  ${m.awayScore}`
        : m.status === 'Completed' && m.resultType === 'draw'
        ? 'DRAW'
        : 'VS';

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 27px "Outfit", sans-serif';
      ctx.fillText(truncateCtx(ctx, homeLabel, 390), centerX - 70, y + 52);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#F5D76E';
      ctx.font = '700 24px "JetBrains Mono", monospace';
      ctx.fillText(scoreText, centerX, y + 52);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 27px "Outfit", sans-serif';
      ctx.fillText(truncateCtx(ctx, awayLabel, 390), centerX + 70, y + 52);

      // Right: Date/Time + Venue + Status
      ctx.textAlign = 'right';
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(`${m.date} · ${m.time}`, padX + contentW - 26, y + 36);

      const statusBadge =
        m.status === 'Completed' && !hasNumericScores
          ? m.resultType === 'draw'
            ? 'DRAW'
            : m.winnerTeamId === m.homeTeamId || m.resultType === 'home_win'
            ? `WIN · ${truncateCtx(ctx, m.homeTeamName, 140).toUpperCase()}`
            : m.winnerTeamId === m.awayTeamId || m.resultType === 'away_win'
            ? `WIN · ${truncateCtx(ctx, m.awayTeamName, 140).toUpperCase()}`
            : 'COMPLETED'
          : m.status.toUpperCase();
      ctx.fillStyle = m.status === 'Completed' ? '#34D399' : '#94A3B8';
      ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `${truncateCtx(ctx, m.venue, 210)} · ${statusBadge}`,
        padX + contentW - 26,
        y + 66
      );

      y += rowH + 14;
    });

    drawCanvasFooter(ctx, width, height, padX, footerH);
    const suffix = totalParts > 1 ? `-part-${part + 1}` : '';
    triggerCanvasPngDownload(canvas, `${slugify(config.tournamentName)}-fixture${suffix}.png`);
  }

  return totalParts;
}

export function formatFixtureText(config: FixtureConfig, matches: FixtureMatch[]): string {
  const lines: string[] = [
    `*${config.tournamentName.toUpperCase()} — MATCH FIXTURE*`,
    `Sport: ${config.sportName}`,
    '',
  ];

  let currentRound = '';
  matches.forEach((m) => {
    if (m.roundLabel !== currentRound) {
      currentRound = m.roundLabel;
      lines.push(`*${currentRound}*`);
    }
    const hasNumericScores =
      m.status === 'Completed' && m.homeScore !== null && m.awayScore !== null;
    const score = hasNumericScores ? `${m.homeScore}-${m.awayScore}` : 'vs';
    const resultSuffix =
      m.status === 'Completed' && !hasNumericScores
        ? m.resultType === 'draw'
          ? 'Completed - Draw'
          : m.winnerTeamId === m.homeTeamId || m.resultType === 'home_win'
          ? `Completed - WIN: ${m.homeTeamName}`
          : m.winnerTeamId === m.awayTeamId || m.resultType === 'away_win'
          ? `Completed - WIN: ${m.awayTeamName}`
          : m.status
        : m.status;
    lines.push(
      `${m.matchCode}: ${m.homeTeamName} ${score} ${m.awayTeamName} (${m.date} ${m.time}, ${m.venue}) [${resultSuffix}]`
    );
  });

  lines.push('');
  lines.push(CREDIT_LINE);
  return lines.join('\n');
}

/* ============================================================================
 * 3. KNOCKOUT BRACKET EXPORTS (PDF, PNG, COPY TEXT)
 * ========================================================================== */

function groupBracketStages(matches: FixtureMatch[]): Array<{ title: string; items: FixtureMatch[] }> {
  const ordered: Array<{ title: string; items: FixtureMatch[] }> = [];
  const map = new Map<string, FixtureMatch[]>();
  matches.forEach((m) => {
    const key = m.roundLabel;
    if (!map.has(key)) {
      const arr: FixtureMatch[] = [];
      map.set(key, arr);
      ordered.push({ title: key, items: arr });
    }
    map.get(key)!.push(m);
  });
  return ordered;
}

export function exportTop4PlayoffPdf(
  config: FixtureConfig,
  matches: FixtureMatch[]
): void {
  const q1 = matches.find((m) => m.id === 'ecc_q1');
  const elim = matches.find((m) => m.id === 'ecc_elim');
  const q2 = matches.find((m) => m.id === 'ecc_q2');
  const gf = matches.find((m) => m.id === 'ecc_gf');
  if (!q1 || !elim || !q2 || !gf) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const pageW = 297;
  const pageH = 210;
  const margin = 12;

  const champion =
    gf.status === 'Completed' && gf.winnerTeamId
      ? gf.winnerTeamId === gf.homeTeamId
        ? gf.homeTeamName
        : gf.awayTeamName
      : 'TBD';

  const meta = `Sport: ${config.sportName}  |  Playoff Date: ${config.startDate}  |  Venue: ${config.defaultVenue || 'Ghopkhali Sports Arena'}  |  Champion: ${champion}`;
  drawPdfBanner(
    doc,
    pageW,
    margin,
    config.tournamentName,
    'ECC TOP 4 PLAYOFF BRACKET',
    meta
  );

  // 3 Columns across Landscape A4 (273mm usable width)
  const colW = 74;
  const col1X = margin;
  const col2X = margin + colW + 25;
  const col3X = margin + (colW + 25) * 2;
  const cardH = 44;

  const drawCard = (m: FixtureMatch, x: number, y: number, tag: string, isFinal = false) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(isFinal ? 212 : 148, isFinal ? 175 : 163, isFinal ? 55 : 184);
    doc.setLineWidth(isFinal ? 0.8 : 0.45);
    doc.rect(x, y, colW, cardH, 'FD');

    // Header
    doc.setFillColor(11, 18, 32);
    doc.rect(x, y, colW, 10, 'F');
    doc.setFillColor(212, 175, 55);
    doc.rect(x, y, colW, 1.4, 'F');

    doc.setTextColor(245, 215, 110);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(`M${m.matchNumber} · ${tag}`, x + 3, y + 6.7);

    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(m.status.toUpperCase(), x + colW - 3, y + 6.7, { align: 'right' });

    const homeWon = m.winnerTeamId && m.winnerTeamId === m.homeTeamId;
    const awayWon = m.winnerTeamId && m.winnerTeamId === m.awayTeamId;

    // Team 1 row
    doc.setFillColor(homeWon ? 254 : 248, homeWon ? 249 : 250, homeWon ? 231 : 252);
    doc.rect(x + 1, y + 11.5, colW - 2, 10.5, 'F');
    doc.setFont('helvetica', homeWon ? 'bold' : 'normal');
    doc.setFontSize(9);
    doc.setTextColor(homeWon ? 161 : 15, homeWon ? 118 : 23, homeWon ? 10 : 42);
    doc.text(doc.splitTextToSize(m.homeTeamName, colW - 15)[0] || m.homeTeamName, x + 3.5, y + 18.2);
    doc.text(m.homeScore !== null ? String(m.homeScore) : '-', x + colW - 4, y + 18.2, {
      align: 'right',
    });

    // Team 2 row
    doc.setFillColor(awayWon ? 254 : 248, awayWon ? 249 : 250, awayWon ? 231 : 252);
    doc.rect(x + 1, y + 23.5, colW - 2, 10.5, 'F');
    doc.setFont('helvetica', awayWon ? 'bold' : 'normal');
    doc.setTextColor(awayWon ? 161 : 15, awayWon ? 118 : 23, awayWon ? 10 : 42);
    doc.text(doc.splitTextToSize(m.awayTeamName, colW - 15)[0] || m.awayTeamName, x + 3.5, y + 30.2);
    doc.text(m.awayScore !== null ? String(m.awayScore) : '-', x + colW - 4, y + 30.2, {
      align: 'right',
    });

    // Bottom info / path
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    const info =
      m.tieResolutionNote ||
      `${m.date} ${m.time} · ${m.winnerPathLabel || ''}`;
    doc.text(doc.splitTextToSize(info, colW - 6)[0] || info, x + 3, y + 40.5);
  };

  const q1Y = 50;
  const elimY = 122;
  const q2Y = 104;
  const gfY = 66;

  // Connector Lines (behind cards)
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.6);
  // Q1 Winner -> GF Home
  doc.line(col1X + colW, q1Y + 17, col3X, gfY + 17);
  // Q1 Loser -> Q2 Home
  doc.setDrawColor(148, 163, 184);
  doc.line(col1X + colW, q1Y + 32, col2X - 10, q1Y + 32);
  doc.line(col2X - 10, q1Y + 32, col2X - 10, q2Y + 16);
  doc.line(col2X - 10, q2Y + 16, col2X, q2Y + 16);
  // Eliminator Winner -> Q2 Away
  doc.setDrawColor(212, 175, 55);
  doc.line(col1X + colW, elimY + 22, col2X - 10, elimY + 22);
  doc.line(col2X - 10, elimY + 22, col2X - 10, q2Y + 28);
  doc.line(col2X - 10, q2Y + 28, col2X, q2Y + 28);
  // Q2 Winner -> GF Away
  doc.line(col2X + colW, q2Y + 22, col3X - 10, q2Y + 22);
  doc.line(col3X - 10, q2Y + 22, col3X - 10, gfY + 29);
  doc.line(col3X - 10, gfY + 29, col3X, gfY + 29);

  drawCard(q1, col1X, q1Y, 'QUALIFIER 1 (1st vs 2nd)');
  drawCard(elim, col1X, elimY, 'ELIMINATOR (3rd vs 4th)');
  drawCard(q2, col2X, q2Y, 'QUALIFIER 2');
  drawCard(gf, col3X, gfY, 'GRAND FINAL', true);

  // Champion Callout Box beneath Grand Final
  const champY = gfY + cardH + 14;
  doc.setFillColor(254, 249, 231);
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.75);
  doc.rect(col3X, champY, colW, 24, 'FD');
  doc.setTextColor(161, 118, 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('ECC TOURNAMENT CHAMPION', col3X + colW / 2, champY + 8, { align: 'center' });
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text(doc.splitTextToSize(champion, colW - 8)[0] || champion, col3X + colW / 2, champY + 17.5, {
    align: 'center',
  });

  drawPdfFooters(doc, pageW, pageH, margin);
  doc.save(`${slugify(config.tournamentName)}-ecc-top4-playoff-bracket.pdf`);
}

export function exportTop4PlayoffPng(
  config: FixtureConfig,
  matches: FixtureMatch[]
): void {
  const q1 = matches.find((m) => m.id === 'ecc_q1');
  const elim = matches.find((m) => m.id === 'ecc_elim');
  const q2 = matches.find((m) => m.id === 'ecc_q2');
  const gf = matches.find((m) => m.id === 'ecc_gf');
  if (!q1 || !elim || !q2 || !gf) return;

  const width = 2400;
  const height = 1380;
  const padX = 80;
  const headerH = 290;
  const footerH = 140;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  const champion =
    gf.status === 'Completed' && gf.winnerTeamId
      ? gf.winnerTeamId === gf.homeTeamId
        ? gf.homeTeamName
        : gf.awayTeamName
      : 'TBD';

  const meta = `SPORT: ${config.sportName.toUpperCase()}   ·   DATE: ${config.startDate}   ·   VENUE: ${(config.defaultVenue || 'GHOPKHALI SPORTS ARENA').toUpperCase()}`;
  drawCanvasHeader(
    ctx,
    width,
    padX,
    headerH,
    config.tournamentName,
    'ECC Top 4 Playoff Bracket · Qualifier 1, Eliminator, Qualifier 2 & Grand Final',
    meta,
    'TOP 4 PLAYOFF'
  );

  const cardW = 640;
  const cardH = 270;
  const col1X = padX;
  const col2X = padX + cardW + 160;
  const col3X = padX + (cardW + 160) * 2;

  const q1Y = headerH + 75;
  const elimY = headerH + 530;
  const q2Y = headerH + 420;
  const gfY = headerH + 145;

  // Connector lines
  ctx.lineWidth = 4;

  // Q1 Winner -> GF Home
  ctx.strokeStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(col1X + cardW, q1Y + 100);
  ctx.lineTo(col3X, gfY + 100);
  ctx.stroke();

  // Q1 Loser -> Q2 Home
  ctx.strokeStyle = '#64748B';
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(col1X + cardW, q1Y + 205);
  ctx.lineTo(col2X - 75, q1Y + 205);
  ctx.lineTo(col2X - 75, q2Y + 110);
  ctx.lineTo(col2X, q2Y + 110);
  ctx.stroke();
  ctx.setLineDash([]);

  // Eliminator Winner -> Q2 Away
  ctx.strokeStyle = '#34D399';
  ctx.beginPath();
  ctx.moveTo(col1X + cardW, elimY + 135);
  ctx.lineTo(col2X - 75, elimY + 135);
  ctx.lineTo(col2X - 75, q2Y + 190);
  ctx.lineTo(col2X, q2Y + 190);
  ctx.stroke();

  // Q2 Winner -> GF Away
  ctx.strokeStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(col2X + cardW, q2Y + 135);
  ctx.lineTo(col3X - 75, q2Y + 135);
  ctx.lineTo(col3X - 75, gfY + 195);
  ctx.lineTo(col3X, gfY + 195);
  ctx.stroke();

  const drawMatchBox = (m: FixtureMatch, x: number, y: number, title: string, isFinal = false) => {
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = isFinal ? '#D4AF37' : '#1E293B';
    ctx.lineWidth = isFinal ? 3 : 2;
    ctx.strokeRect(x, y, cardW, cardH);

    // Header
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x + 2, y + 2, cardW - 4, 62);
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(x, y, cardW, 5);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#F5D76E';
    ctx.font = '800 22px "Outfit", sans-serif';
    ctx.fillText(`MATCH ${m.matchNumber} · ${title}`, x + 22, y + 42);

    ctx.textAlign = 'right';
    ctx.fillStyle = m.status === 'Completed' ? '#34D399' : '#94A3B8';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(m.status.toUpperCase(), x + cardW - 22, y + 42);

    const homeWon = m.winnerTeamId && m.winnerTeamId === m.homeTeamId;
    const awayWon = m.winnerTeamId && m.winnerTeamId === m.awayTeamId;

    // Team 1 row
    ctx.fillStyle = homeWon ? 'rgba(212, 175, 55, 0.12)' : '#080D17';
    ctx.fillRect(x + 14, y + 76, cardW - 28, 66);
    ctx.textAlign = 'left';
    ctx.fillStyle = homeWon ? '#F5D76E' : '#FFFFFF';
    ctx.font = homeWon ? '800 26px "Plus Jakarta Sans", sans-serif' : '600 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(truncateCtx(ctx, m.homeTeamName, cardW - 140), x + 30, y + 118);

    ctx.textAlign = 'right';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText(m.homeScore !== null ? String(m.homeScore) : '-', x + cardW - 30, y + 118);

    // Team 2 row
    ctx.fillStyle = awayWon ? 'rgba(212, 175, 55, 0.12)' : '#080D17';
    ctx.fillRect(x + 14, y + 150, cardW - 28, 66);
    ctx.textAlign = 'left';
    ctx.fillStyle = awayWon ? '#F5D76E' : '#FFFFFF';
    ctx.font = awayWon ? '800 26px "Plus Jakarta Sans", sans-serif' : '600 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(truncateCtx(ctx, m.awayTeamName, cardW - 140), x + 30, y + 192);

    ctx.textAlign = 'right';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText(m.awayScore !== null ? String(m.awayScore) : '-', x + cardW - 30, y + 192);

    // Path footer
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    const note = m.tieResolutionNote
      ? `${m.tieResolutionNote} · ${m.date} ${m.time}`
      : `${m.winnerPathLabel || ''} · ${m.date} ${m.time}`;
    ctx.fillText(truncateCtx(ctx, note, cardW - 36), x + 22, y + 248);
  };

  drawMatchBox(q1, col1X, q1Y, 'QUALIFIER 1 (1ST VS 2ND)');
  drawMatchBox(elim, col1X, elimY, 'ELIMINATOR (3RD VS 4TH)');
  drawMatchBox(q2, col2X, q2Y, 'QUALIFIER 2');
  drawMatchBox(gf, col3X, gfY, 'GRAND FINAL', true);

  // Champion Card below Grand Final
  const champY = gfY + cardH + 75;
  ctx.fillStyle = 'rgba(212, 175, 55, 0.12)';
  ctx.fillRect(col3X, champY, cardW, 170);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 3;
  ctx.strokeRect(col3X, champY, cardW, 170);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('ECC TOURNAMENT CHAMPION', col3X + cardW / 2, champY + 56);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 38px "Outfit", sans-serif';
  ctx.fillText(truncateCtx(ctx, champion, cardW - 40), col3X + cardW / 2, champY + 120);

  drawCanvasFooter(ctx, width, height, padX, footerH);
  triggerCanvasPngDownload(canvas, `${slugify(config.tournamentName)}-ecc-top4-playoff-bracket.png`);
}

export function exportBracketPdf(
  config: FixtureConfig,
  matches: FixtureMatch[],
  formatLabel: string
): void {
  if (matches.some((m) => m.id === 'ecc_q1') && matches.some((m) => m.id === 'ecc_gf')) {
    exportTop4PlayoffPdf(config, matches);
    return;
  }
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const pageW = 297;
  const pageH = 210;
  const margin = 12;
  const contentW = pageW - margin * 2;
  const maxY = pageH - 20;

  const meta = `Sport: ${config.sportName}  |  Format: ${formatLabel}  |  Total Bracket Matches: ${matches.length}`;
  drawPdfBanner(doc, pageW, margin, config.tournamentName, 'Official Knockout Stage Bracket', meta);

  const stages = groupBracketStages(matches);
  let y = 44;

  // Render stages cleanly across columns (up to 4 stages per page row)
  const chunkSize = 4;
  for (let s = 0; s < stages.length; s += chunkSize) {
    if (s > 0) {
      doc.addPage();
      drawPdfBanner(
        doc,
        pageW,
        margin,
        config.tournamentName,
        'Knockout Bracket (Cont.)',
        meta,
        true
      );
      y = 26;
    }

    const slice = stages.slice(s, s + chunkSize);
    const colGap = 5;
    const colW = (contentW - colGap * (slice.length - 1)) / slice.length;

    slice.forEach((stage, cIdx) => {
      const x = margin + cIdx * (colW + colGap);
      let sy = y;

      doc.setFillColor(12, 19, 34);
      doc.rect(x, sy, colW, 8, 'F');
      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(stage.title.toUpperCase(), x + 3, sy + 5.3);
      sy += 10.5;

      stage.items.forEach((m) => {
        if (sy + 19 > maxY) {
          // Wrap into overflow info if extremely deep (e.g., 64-team R1)
          return;
        }
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.3);
        doc.rect(x, sy, colW, 17, 'FD');

        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.text(`${m.matchCode} · ${m.status}`, x + 2.5, sy + 3.8);

        const homeWon = m.winnerTeamId && m.winnerTeamId === m.homeTeamId;
        const awayWon = m.winnerTeamId && m.winnerTeamId === m.awayTeamId;

        doc.setFont('helvetica', homeWon ? 'bold' : 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(homeWon ? 161 : 15, homeWon ? 118 : 23, homeWon ? 10 : 42);
        doc.text(doc.splitTextToSize(m.homeTeamName, colW - 14)[0] || m.homeTeamName, x + 2.5, sy + 9.2);
        doc.text(m.homeScore !== null ? String(m.homeScore) : '-', x + colW - 3, sy + 9.2, {
          align: 'right',
        });

        doc.setDrawColor(241, 245, 249);
        doc.line(x + 2, sy + 10.8, x + colW - 2, sy + 10.8);

        doc.setFont('helvetica', awayWon ? 'bold' : 'normal');
        doc.setTextColor(awayWon ? 161 : 15, awayWon ? 118 : 23, awayWon ? 10 : 42);
        doc.text(doc.splitTextToSize(m.awayTeamName, colW - 14)[0] || m.awayTeamName, x + 2.5, sy + 15);
        doc.text(m.awayScore !== null ? String(m.awayScore) : '-', x + colW - 3, sy + 15, {
          align: 'right',
        });

        sy += 19.5;
      });
    });
  }

  drawPdfFooters(doc, pageW, pageH, margin);
  doc.save(`${slugify(config.tournamentName)}-knockout-bracket.pdf`);
}

export function exportBracketPng(
  config: FixtureConfig,
  matches: FixtureMatch[],
  formatLabel: string
): void {
  if (matches.some((m) => m.id === 'ecc_q1') && matches.some((m) => m.id === 'ecc_gf')) {
    exportTop4PlayoffPng(config, matches);
    return;
  }
  const stages = groupBracketStages(matches);
  const cols = Math.max(1, stages.length);
  const colW = 460;
  const colGap = 44;
  const padX = 70;
  const width = Math.max(1800, padX * 2 + cols * colW + (cols - 1) * colGap);

  const maxMatchesInStage = Math.max(1, ...stages.map((s) => s.items.length));
  const cardH = 114;
  const cardGap = 22;
  const headerH = 290;
  const footerH = 140;
  const height = Math.max(920, headerH + 130 + maxMatchesInStage * (cardH + cardGap) + footerH);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  const meta = `SPORT: ${config.sportName.toUpperCase()}   ·   FORMAT: ${formatLabel.toUpperCase()}   ·   MATCHES: ${matches.length}`;
  drawCanvasHeader(
    ctx,
    width,
    padX,
    headerH,
    config.tournamentName,
    'Official Knockout Stage Bracket',
    meta,
    'KNOCKOUT BRACKET'
  );

  stages.forEach((stage, sIdx) => {
    const x = padX + sIdx * (colW + colGap);
    const stageTop = headerH + 45;

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x, stageTop, colW, 54);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, stageTop, colW, 54);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F5D76E';
    ctx.font = '700 22px "Outfit", sans-serif';
    ctx.fillText(stage.title.toUpperCase(), x + colW / 2, stageTop + 35);

    let cy = stageTop + 78;
    stage.items.forEach((m) => {
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(x, cy, colW, cardH);
      ctx.strokeStyle = m.stage === 'grand_final' || m.matchCode === 'FINAL' ? '#D4AF37' : '#1E293B';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, cy, colW, cardH);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 17px "JetBrains Mono", monospace';
      ctx.fillText(`${m.matchCode} · ${m.status.toUpperCase()}`, x + 18, cy + 28);

      const homeWon = m.winnerTeamId && m.winnerTeamId === m.homeTeamId;
      const awayWon = m.winnerTeamId && m.winnerTeamId === m.awayTeamId;

      ctx.fillStyle = homeWon ? '#F5D76E' : '#F8FAFC';
      ctx.font = homeWon ? '700 23px "Plus Jakarta Sans", sans-serif' : '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateCtx(ctx, m.homeTeamName, colW - 85), x + 18, cy + 64);

      ctx.textAlign = 'right';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(m.homeScore !== null ? String(m.homeScore) : '-', x + colW - 18, cy + 64);

      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x + 14, cy + 74, colW - 28, 1);

      ctx.textAlign = 'left';
      ctx.fillStyle = awayWon ? '#F5D76E' : '#F8FAFC';
      ctx.font = awayWon ? '700 23px "Plus Jakarta Sans", sans-serif' : '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateCtx(ctx, m.awayTeamName, colW - 85), x + 18, cy + 101);

      ctx.textAlign = 'right';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(m.awayScore !== null ? String(m.awayScore) : '-', x + colW - 18, cy + 101);

      cy += cardH + cardGap;
    });
  });

  drawCanvasFooter(ctx, width, height, padX, footerH);
  triggerCanvasPngDownload(canvas, `${slugify(config.tournamentName)}-knockout-bracket.png`);
}

export function formatBracketText(
  config: FixtureConfig,
  matches: FixtureMatch[],
  formatLabel: string
): string {
  const lines: string[] = [
    `*${config.tournamentName.toUpperCase()} — KNOCKOUT BRACKET*`,
    `Sport: ${config.sportName} | Format: ${formatLabel}`,
    '',
  ];

  const stages = groupBracketStages(matches);
  stages.forEach((s) => {
    lines.push(`*${s.title.toUpperCase()}*`);
    s.items.forEach((m) => {
      const score =
        m.homeScore !== null && m.awayScore !== null
          ? `${m.homeScore}-${m.awayScore}`
          : 'vs';
      lines.push(`${m.matchCode}: ${m.homeTeamName} ${score} ${m.awayTeamName}`);
    });
    lines.push('');
  });

  lines.push(CREDIT_LINE);
  return lines.join('\n');
}

/* ============================================================================
 * 4. TOURNAMENT RESULTS SUMMARY EXPORTS
 * ========================================================================== */

export function getPodiumFromWorkspace(workspace: TournamentWorkspace): {
  champion: string | null;
  runnerUp: string | null;
  thirdPlace: string | null;
} {
  const finalMatch =
    workspace.knockoutMatches.find((m) => m.stage === 'grand_final') ||
    workspace.knockoutMatches.find((m) => m.matchCode === 'FINAL');
  const thirdMatch = workspace.knockoutMatches.find((m) => m.stage === 'third_place');

  let champion: string | null = null;
  let runnerUp: string | null = null;
  let thirdPlace: string | null = null;

  if (finalMatch && finalMatch.status === 'Completed' && finalMatch.winnerTeamId) {
    if (finalMatch.winnerTeamId === finalMatch.homeTeamId) {
      champion = finalMatch.homeTeamName;
      runnerUp = finalMatch.awayTeamName;
    } else {
      champion = finalMatch.awayTeamName;
      runnerUp = finalMatch.homeTeamName;
    }
  }

  if (thirdMatch && thirdMatch.status === 'Completed' && thirdMatch.winnerTeamId) {
    thirdPlace =
      thirdMatch.winnerTeamId === thirdMatch.homeTeamId
        ? thirdMatch.homeTeamName
        : thirdMatch.awayTeamName;
  }

  return { champion, runnerUp, thirdPlace };
}

export function exportTournamentSummaryPdf(
  workspace: TournamentWorkspace,
  tables: NamedPointsTable[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;
  const podium = getPodiumFromWorkspace(workspace);

  drawPdfBanner(
    doc,
    pageW,
    margin,
    workspace.config.tournamentName,
    'Official Tournament Results Summary',
    `Sport: ${workspace.config.sportName}  |  Teams: ${workspace.teams.length}  |  Matches: ${
      workspace.leagueMatches.length + workspace.knockoutMatches.length
    }`
  );

  let y = 46;

  // Podium Card
  doc.setFillColor(254, 249, 231);
  doc.setDrawColor(212, 175, 55);
  doc.rect(margin, y, contentW, 28, 'FD');

  doc.setTextColor(161, 118, 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('TOURNAMENT HONORS', margin + 5, y + 6.5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`Champion: ${podium.champion || 'Pending Final Result'}`, margin + 5, y + 13.5);
  doc.setFontSize(9.5);
  doc.text(`Runner-Up: ${podium.runnerUp || 'Pending'}`, margin + 5, y + 19.5);
  if (podium.thirdPlace) {
    doc.text(`Third Place: ${podium.thirdPlace}`, margin + 5, y + 25);
  }

  y += 35;

  // Standings Snapshot
  if (tables.length > 0 && tables[0].rows.length > 0) {
    const statLabels = getEffectiveStatLabels(
      workspace.config.sportName,
      workspace.config.gamePresetId,
      workspace.config.statLabels
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(tables[0].title, margin, y);
    y += 4;

    tables[0].rows.slice(0, 10).forEach((r) => {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentW, 7, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${r.position}. ${r.teamName}`, margin + 4, y + 4.8);
      doc.text(
        `MP ${r.played}  |  W ${r.wins}  D ${r.draws}  L ${r.losses}  |  ${statLabels.diffShort} ${r.gd}  |  PTS ${r.points}`,
        margin + contentW - 4,
        y + 4.8,
        { align: 'right' }
      );
      y += 7;
    });
  }

  drawPdfFooters(doc, pageW, pageH, margin);
  doc.save(`${slugify(workspace.config.tournamentName)}-tournament-results.pdf`);
}
