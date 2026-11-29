import { LotteryDraw, Team } from '../types/tournament';

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

function renderPosterPageCanvas(
  draw: LotteryDraw,
  teamsSlice: Team[],
  partIndex: number,
  totalParts: number,
  includeReserve: boolean
): HTMLCanvasElement {
  const width = 2200;
  const padX = 80;
  const contentW = width - padX * 2;
  const cols = teamsSlice.length <= 2 ? 2 : 3;
  const gap = 36;
  const cardW = (contentW - gap * (cols - 1)) / cols;

  const headerHeight = 310;
  const footerHeight = 140;
  const cardHeaderH = 98;
  const rowH = 52;
  const cardBottomPad = 26;

  const rows: Team[][] = [];
  for (let i = 0; i < teamsSlice.length; i += cols) {
    rows.push(teamsSlice.slice(i, i + cols));
  }

  const rowHeights = rows.map((row) => {
    const maxPlayers = Math.max(...row.map((t) => Math.max(1, t.players.length)));
    return cardHeaderH + 24 + maxPlayers * rowH + cardBottomPad;
  });

  const showReserve = includeReserve && draw.reservePlayers.length > 0;
  const reserveBlockH = showReserve
    ? 110 + Math.ceil(draw.reservePlayers.length / 4) * 44
    : 0;
  const gridTotalH =
    rowHeights.reduce((acc, h) => acc + h, 0) + Math.max(0, rows.length - 1) * gap;
  const height =
    headerHeight + 50 + gridTotalH + (reserveBlockH > 0 ? reserveBlockH + 40 : 0) + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Obsidian / Deep Navy background
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < width; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }

  // Outer gold frame
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Header band
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(26, 26, width - 52, headerHeight - 26);

  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(26, headerHeight, width - 52, 4);

  // Eyebrow
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 24px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ECC SPORTS TOURNAMENT MANAGEMENT · ELITE CONTROL COMMUNITY', padX, 86);

  // Top-right ref + page part
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  const partSuffix = totalParts > 1 ? ` · PAGE ${partIndex + 1}/${totalParts}` : '';
  ctx.fillText(`REF: ${draw.drawCode}${partSuffix}`, width - padX, 86);

  // Tournament title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 60px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, draw.tournamentName.toUpperCase(), contentW - 40), padX, 162);

  // Lottery title
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    truncateText(ctx, draw.lotteryTitle || 'Official Random Team Lottery Results', contentW - 40),
    padX,
    210
  );

  // Metadata line
  const metaParts = [
    `SPORT: ${draw.sportName.toUpperCase()}`,
    `DATE: ${draw.dateFormatted.toUpperCase()}`,
    `PLAYERS: ${draw.totalPlayers}`,
    `TEAM SIZE: ${draw.playersPerTeam}`,
    `TEAMS: ${draw.totalTeams}`,
  ];
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText(metaParts.join('   ·   '), padX, 268);

  // Team Cards Grid
  let currentY = headerHeight + 50;

  rows.forEach((row, rIdx) => {
    const cardH = rowHeights[rIdx];
    row.forEach((team, cIdx) => {
      const x = padX + cIdx * (cardW + gap);
      const y = currentY;

      ctx.fillStyle = '#0B1220';
      ctx.fillRect(x, y, cardW, cardH);

      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cardW, cardH);

      // Gold top accent stripe
      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(x, y, cardW, 6);

      // Card header
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + 2, y + 6, cardW - 4, cardHeaderH - 6);

      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x, y + cardHeaderH, cardW, 2);

      // Team name (TEAM 01)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#D4AF37';
      ctx.font = '800 32px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(team.name, x + 28, y + 62);

      // Player count
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(
        `${team.players.length} PLAYER${team.players.length === 1 ? '' : 'S'}`,
        x + cardW - 28,
        y + 60
      );

      // Player rows
      let py = y + cardHeaderH + 46;
      team.players.forEach((player, pIdx) => {
        if (pIdx % 2 === 1) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
          ctx.fillRect(x + 12, py - 34, cardW - 24, rowH);
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = '#64748B';
        ctx.font = '600 20px "JetBrains Mono", monospace';
        ctx.fillText(String(pIdx + 1).padStart(2, '0'), x + 28, py);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(truncateText(ctx, player.name, cardW - 110), x + 78, py);

        py += rowH;
      });
    });

    currentY += cardH + gap;
  });

  // Reserve pool block
  if (showReserve) {
    const ry = currentY + 10;
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(padX, ry, contentW, reserveBlockH);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, ry, contentW, reserveBlockH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#D4AF37';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(`RESERVE PLAYERS (${draw.reservePlayers.length})`, padX + 28, ry + 48);

    const rColW = (contentW - 56) / 4;
    draw.reservePlayers.forEach((p, idx) => {
      const col = idx % 4;
      const rRow = Math.floor(idx / 4);
      const rx = padX + 28 + col * rColW;
      const ppy = ry + 94 + rRow * 44;
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, `${idx + 1}. ${p.name}`, rColW - 20), rx, ppy);
    });
  }

  // Footer
  const footerY = height - footerHeight;
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(26, footerY, width - 52, footerHeight - 26);
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(26, footerY, width - 52, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena', padX, footerY + 60);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Elite Control Community (ECC) · Website Design by Shadat Fatih', padX, footerY + 94);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PDF & Image Credit: Shadat Fatih', width - padX, footerY + 75);

  return canvas;
}

/**
 * Generates one crisp PNG poster when <= 12 teams, or automatically splits
 * into readable multi-part PNG images when > 12 teams so no player is ever omitted.
 */
export function exportDrawToPng(draw: LotteryDraw): number {
  const teamsPerImage = 12;
  const totalParts = Math.max(1, Math.ceil(draw.teams.length / teamsPerImage));
  const safeSlug = draw.tournamentName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  for (let part = 0; part < totalParts; part++) {
    const slice = draw.teams.slice(part * teamsPerImage, (part + 1) * teamsPerImage);
    const isLast = part === totalParts - 1;
    const canvas = renderPosterPageCanvas(draw, slice, part, totalParts, isLast);
    const dataUrl = canvas.toDataURL('image/png', 1.0);
    const link = document.createElement('a');
    const partLabel = totalParts > 1 ? `-part-${part + 1}` : '';
    link.download = `${safeSlug || 'lottery-results'}-${draw.drawCode}${partLabel}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return totalParts;
}
