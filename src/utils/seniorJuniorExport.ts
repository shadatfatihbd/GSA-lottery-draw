import { jsPDF } from 'jspdf';
import { SeniorJuniorDraw, SeniorJuniorPair } from '../types/tournament';

export function formatSeniorJuniorShareText(draw: SeniorJuniorDraw): string {
  const lines: string[] = [
    `TOURNAMENT: ${draw.tournamentName.toUpperCase()}`,
    draw.lotteryTitle || 'Senior–Junior Lottery Draw',
    `Sport: ${draw.sportName}`,
    `Date: ${draw.dateFormatted}`,
    `Seniors: ${draw.seniorsCount} | Juniors: ${draw.juniorsCount} | Total Pairs: ${draw.pairs.length}`,
    `Draw Ref: ${draw.drawCode}`,
    '',
    '━━━━━━━━━━━━━━━━━━━━',
    'SENIOR–JUNIOR PAIRINGS',
    '━━━━━━━━━━━━━━━━━━━━',
    '',
  ];

  draw.pairs.forEach((p) => {
    lines.push(
      `PAIR ${String(p.pairNumber).padStart(2, '0')}: ${p.senior.name} (Senior)  ↔  ${p.junior.name} (Junior)`
    );
  });

  if (draw.unpairedSeniors.length > 0) {
    lines.push('');
    lines.push(`UNPAIRED SENIORS (${draw.unpairedSeniors.length})`);
    draw.unpairedSeniors.forEach((s, idx) => {
      lines.push(`${idx + 1}. ${s.name}`);
    });
  }

  if (draw.unpairedJuniors.length > 0) {
    lines.push('');
    lines.push(`UNPAIRED JUNIORS (${draw.unpairedJuniors.length})`);
    draw.unpairedJuniors.forEach((j, idx) => {
      lines.push(`${idx + 1}. ${j.name}`);
    });
  }

  lines.push('');
  lines.push('ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena');
  lines.push('Elite Control Community (ECC) · Developer: Shadat Fatih');
  return lines.join('\n');
}

export function getSeniorJuniorWhatsAppUrl(draw: SeniorJuniorDraw): string {
  return `https://wa.me/?text=${encodeURIComponent(formatSeniorJuniorShareText(draw))}`;
}

export function exportSeniorJuniorToPdf(draw: SeniorJuniorDraw): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const footerHeight = 16;
  const maxContentY = pageHeight - footerHeight - 6;

  const drawHeader = (isContinuation: boolean) => {
    doc.setFillColor(8, 13, 23);
    doc.rect(0, 0, pageWidth, isContinuation ? 22 : 42, 'F');

    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(0.75);
    doc.line(0, isContinuation ? 22 : 42, pageWidth, isContinuation ? 22 : 42);

    if (isContinuation) {
      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('ECC SPORTS TOURNAMENT MANAGEMENT · SENIOR–JUNIOR LOTTERY', margin, 9);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11.5);
      doc.text(draw.tournamentName, margin, 16);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`${draw.sportName}  |  Ref: ${draw.drawCode}`, pageWidth - margin, 16, {
        align: 'right',
      });
    } else {
      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('ECC SPORTS TOURNAMENT MANAGEMENT  ·  SENIOR–JUNIOR DRAW', margin, 11);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`REF: ${draw.drawCode}`, pageWidth - margin, 11, { align: 'right' });

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(17.5);
      const titleLine = doc.splitTextToSize(
        draw.tournamentName.toUpperCase(),
        contentWidth - 10
      )[0];
      doc.text(titleLine || draw.tournamentName.toUpperCase(), margin, 21.5);

      doc.setTextColor(203, 213, 225);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(
        draw.lotteryTitle || 'Senior–Junior Official Pairing Draw',
        margin,
        29
      );

      doc.setTextColor(148, 163, 184);
      doc.setFontSize(8.5);
      const meta = `Sport: ${draw.sportName}   |   Date: ${draw.dateFormatted}   |   Seniors: ${draw.seniorsCount}   |   Juniors: ${draw.juniorsCount}   |   Pairs: ${draw.pairs.length}`;
      doc.text(meta, margin, 36.5);
    }
  };

  drawHeader(false);
  let cursorY = 48;

  // Summary strip
  doc.setFillColor(244, 246, 249);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.rect(margin, cursorY, contentWidth, 13, 'FD');

  const unpairedTotal = draw.unpairedSeniors.length + draw.unpairedJuniors.length;
  const summaryCols = [
    { label: 'SPORT', value: draw.sportName },
    { label: 'SENIORS', value: String(draw.seniorsCount) },
    { label: 'JUNIORS', value: String(draw.juniorsCount) },
    { label: 'PAIRED', value: `${draw.pairs.length} Pairs` },
    { label: 'UNPAIRED', value: String(unpairedTotal) },
  ];
  const colW = contentWidth / summaryCols.length;
  summaryCols.forEach((col, i) => {
    const x = margin + i * colW + 3.5;
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(col.label, x, cursorY + 4.8);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text(doc.splitTextToSize(col.value, colW - 6)[0] || col.value, x, cursorY + 10.2);

    if (i > 0) {
      doc.setDrawColor(203, 213, 225);
      doc.line(margin + i * colW, cursorY + 2, margin + i * colW, cursorY + 11);
    }
  });

  cursorY += 18;

  // Table header
  const drawTableHeader = () => {
    doc.setFillColor(12, 19, 34);
    doc.rect(margin, cursorY, contentWidth, 8.5, 'F');
    doc.setFillColor(212, 175, 55);
    doc.rect(margin, cursorY, contentWidth, 1.3, 'F');

    doc.setTextColor(212, 175, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('PAIR #', margin + 4, cursorY + 5.8);
    doc.text('SENIOR PARTNER', margin + 26, cursorY + 5.8);
    doc.text('JUNIOR PARTNER', margin + 106, cursorY + 5.8);
    cursorY += 8.5;
  };

  drawTableHeader();

  const rowH = 8.2;
  draw.pairs.forEach((pair, idx) => {
    if (cursorY + rowH > maxContentY) {
      doc.addPage();
      drawHeader(true);
      cursorY = 28;
      drawTableHeader();
    }

    doc.setFillColor(idx % 2 === 1 ? 248 : 255, idx % 2 === 1 ? 250 : 255, idx % 2 === 1 ? 252 : 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.rect(margin, cursorY, contentWidth, rowH, 'FD');

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`PAIR ${String(pair.pairNumber).padStart(2, '0')}`, margin + 4, cursorY + 5.4);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    const sText = doc.splitTextToSize(pair.senior.name, 74)[0] || pair.senior.name;
    doc.text(sText, margin + 26, cursorY + 5.4);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('&', margin + 100, cursorY + 5.4);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    const jText = doc.splitTextToSize(pair.junior.name, 72)[0] || pair.junior.name;
    doc.text(jText, margin + 106, cursorY + 5.4);

    cursorY += rowH;
  });

  // Unpaired participants sections if present
  const renderUnpairedBlock = (title: string, items: { name: string }[]) => {
    if (items.length === 0) return;
    cursorY += 6;
    if (cursorY + 20 > maxContentY) {
      doc.addPage();
      drawHeader(true);
      cursorY = 28;
    }
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(245, 158, 11);
    doc.rect(margin, cursorY, contentWidth, 7.5, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(`${title.toUpperCase()} (${items.length})`, margin + 4, cursorY + 5.1);
    cursorY += 11;

    const colSpan = contentWidth / 3;
    items.forEach((p, idx) => {
      const col = idx % 3;
      if (col === 0 && cursorY + 6 > maxContentY) {
        doc.addPage();
        drawHeader(true);
        cursorY = 28;
      }
      const px = margin + col * colSpan + 3;
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      const label = `${idx + 1}. ${p.name}`;
      doc.text(doc.splitTextToSize(label, colSpan - 6)[0] || label, px, cursorY);
      if (col === 2 || idx === items.length - 1) {
        cursorY += 5.8;
      }
    });
  };

  renderUnpairedBlock('Unpaired Seniors', draw.unpairedSeniors);
  renderUnpairedBlock('Unpaired Juniors', draw.unpairedJuniors);

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const fy = pageHeight - 14;
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(0.45);
    doc.line(margin, fy - 2, pageWidth - margin, fy - 2);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(
      'ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena',
      margin,
      fy + 2.5
    );

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.8);
    doc.text(
      'Elite Control Community  |  Senior–Junior Lottery Draw  |  Developer: Shadat Fatih',
      margin,
      fy + 7
    );

    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, fy + 2.5, {
      align: 'right',
    });
  }

  const safeSlug = draw.tournamentName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${safeSlug || 'senior-junior-draw'}-${draw.drawCode}.pdf`);
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

function renderSeniorJuniorPosterCanvas(
  draw: SeniorJuniorDraw,
  pairsSlice: SeniorJuniorPair[],
  partIndex: number,
  totalParts: number,
  includeUnpaired: boolean
): HTMLCanvasElement {
  const width = 2200;
  const padX = 80;
  const contentW = width - padX * 2;
  const cols = pairsSlice.length <= 4 ? 2 : 3;
  const gap = 34;
  const cardW = (contentW - gap * (cols - 1)) / cols;

  const headerHeight = 310;
  const footerHeight = 140;
  const cardH = 215;

  const rows: SeniorJuniorPair[][] = [];
  for (let i = 0; i < pairsSlice.length; i += cols) {
    rows.push(pairsSlice.slice(i, i + cols));
  }

  const unpairedNames = [
    ...draw.unpairedSeniors.map((s) => `Senior: ${s.name}`),
    ...draw.unpairedJuniors.map((j) => `Junior: ${j.name}`),
  ];
  const showUnpaired = includeUnpaired && unpairedNames.length > 0;
  const unpairedBlockH = showUnpaired
    ? 110 + Math.ceil(unpairedNames.length / 3) * 44
    : 0;
  const gridTotalH = rows.length * cardH + Math.max(0, rows.length - 1) * gap;
  const height =
    headerHeight +
    50 +
    gridTotalH +
    (unpairedBlockH > 0 ? unpairedBlockH + 40 : 0) +
    footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.fillStyle = '#0B1220';
  ctx.fillRect(26, 26, width - 52, headerHeight - 26);

  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(26, headerHeight, width - 52, 4);

  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 24px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    'ECC SPORTS TOURNAMENT MANAGEMENT · SENIOR–JUNIOR LOTTERY DRAW',
    padX,
    86
  );

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  const partSuffix = totalParts > 1 ? ` · PAGE ${partIndex + 1}/${totalParts}` : '';
  ctx.fillText(`REF: ${draw.drawCode}${partSuffix}`, width - padX, 86);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 58px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, draw.tournamentName.toUpperCase(), contentW - 40), padX, 162);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    truncateText(
      ctx,
      draw.lotteryTitle || 'Senior–Junior Official Pairing Results',
      contentW - 40
    ),
    padX,
    210
  );

  const metaParts = [
    `SPORT: ${draw.sportName.toUpperCase()}`,
    `DATE: ${draw.dateFormatted.toUpperCase()}`,
    `SENIORS: ${draw.seniorsCount}`,
    `JUNIORS: ${draw.juniorsCount}`,
    `PAIRS: ${draw.pairs.length}`,
  ];
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText(metaParts.join('   ·   '), padX, 268);

  let currentY = headerHeight + 50;

  rows.forEach((row) => {
    row.forEach((pair, cIdx) => {
      const x = padX + cIdx * (cardW + gap);
      const y = currentY;

      ctx.fillStyle = '#0B1220';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cardW, cardH);

      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(x, y, cardW, 5);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#D4AF37';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(`PAIR ${String(pair.pairNumber).padStart(2, '0')}`, x + 26, y + 48);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('SENIOR', x + 26, y + 92);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, pair.senior.name, cardW - 52), x + 26, y + 125);

      ctx.fillStyle = '#38BDF8';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('JUNIOR PARTNER', x + 26, y + 162);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, pair.junior.name, cardW - 52), x + 26, y + 194);
    });
    currentY += cardH + gap;
  });

  if (showUnpaired) {
    const uy = currentY + 10;
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(padX, uy, contentW, unpairedBlockH);
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, uy, contentW, unpairedBlockH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FBBF24';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(`UNPAIRED PARTICIPANTS (${unpairedNames.length})`, padX + 28, uy + 48);

    const uColW = (contentW - 56) / 3;
    unpairedNames.forEach((label, idx) => {
      const col = idx % 3;
      const uRow = Math.floor(idx / 3);
      const ux = padX + 28 + col * uColW;
      const ppy = uy + 94 + uRow * 44;
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, `${idx + 1}. ${label}`, uColW - 20), ux, ppy);
    });
  }

  const footerY = height - footerHeight;
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(26, footerY, width - 52, footerHeight - 26);
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(26, footerY, width - 52, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena',
    padX,
    footerY + 60
  );

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'Elite Control Community (ECC) · Senior–Junior Lottery Draw',
    padX,
    footerY + 94
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Developer: Shadat Fatih', width - padX, footerY + 75);

  return canvas;
}

export function exportSeniorJuniorToPng(draw: SeniorJuniorDraw): number {
  const perImage = 21;
  const totalParts = Math.max(1, Math.ceil(draw.pairs.length / perImage));
  const safeSlug = draw.tournamentName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  for (let part = 0; part < totalParts; part++) {
    const slice = draw.pairs.slice(part * perImage, (part + 1) * perImage);
    const isLast = part === totalParts - 1;
    const canvas = renderSeniorJuniorPosterCanvas(draw, slice, part, totalParts, isLast);
    const dataUrl = canvas.toDataURL('image/png', 1.0);
    const link = document.createElement('a');
    const partLabel = totalParts > 1 ? `-part-${part + 1}` : '';
    link.download = `${safeSlug || 'senior-junior-draw'}-${draw.drawCode}${partLabel}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return totalParts;
}
