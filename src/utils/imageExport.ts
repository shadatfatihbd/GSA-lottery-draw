import { getDisplaySportName } from '../constants/sports';
import { LotteryDraw } from '../types/tournament';

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

export function renderDrawPosterCanvas(draw: LotteryDraw): HTMLCanvasElement {
  const snap = draw.tournamentSnapshot;
  const sportName = getDisplaySportName(snap);
  const teams = draw.teams;

  const width = 2200;
  const padX = 80;
  const contentW = width - padX * 2;
  const cols = teams.length <= 2 ? 2 : teams.length <= 4 ? 2 : 3;
  const gap = 36;
  const cardW = (contentW - gap * (cols - 1)) / cols;

  const headerHeight = 320;
  const footerHeight = 140;
  const cardHeaderH = 112;
  const rowH = 52;
  const cardBottomPad = 28;

  // Compute row heights per row of cards
  const rows: typeof teams[] = [];
  for (let i = 0; i < teams.length; i += cols) {
    rows.push(teams.slice(i, i + cols));
  }

  const rowHeights = rows.map((row) => {
    const maxPlayers = Math.max(...row.map((t) => Math.max(1, t.players.length)));
    return cardHeaderH + 26 + maxPlayers * rowH + cardBottomPad;
  });

  const reserveBlockH = draw.reservePlayers.length > 0 ? 120 + Math.ceil(draw.reservePlayers.length / 4) * 44 : 0;
  const gridTotalH = rowHeights.reduce((acc, h) => acc + h, 0) + Math.max(0, rows.length - 1) * gap;
  const height = headerHeight + 50 + gridTotalH + (reserveBlockH > 0 ? reserveBlockH + 40 : 0) + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Obsidian / Deep Navy solid background
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < width; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }

  // Outer gold frame border
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.38)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Top header band
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(26, 26, width - 52, headerHeight - 26);

  // Gold horizontal divider below header
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(26, headerHeight, width - 52, 4);

  // Host Organization Eyebrow
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 24px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText((snap.organizer || 'GHOPKHALI SPORTS ARENA').toUpperCase(), padX, 88);

  // Draw ID on top right
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`OFFICIAL DRAW · ${draw.drawCode}`, width - padX, 88);

  // Tournament Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 62px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, snap.name.toUpperCase(), contentW - 40), padX, 165);

  // Lottery Title
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, snap.lotteryTitle || 'Official Team Allocation Draw', contentW - 40), padX, 215);

  // Metadata strip
  const metaParts = [
    `SPORT: ${sportName.toUpperCase()}`,
    `SEASON: ${(snap.season || 'CURRENT').toUpperCase()}`,
    `DATE: ${snap.date || new Date(draw.createdAt).toLocaleDateString()}`,
    `TEAMS: ${teams.length}`,
    `SQUAD SIZE: ${snap.playersPerTeam}`,
  ];
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(metaParts.join('   ·   '), padX, 274);

  // Team Cards Grid
  let currentY = headerHeight + 50;

  rows.forEach((row, rIdx) => {
    const cardH = rowHeights[rIdx];
    row.forEach((team, cIdx) => {
      const x = padX + cIdx * (cardW + gap);
      const y = currentY;

      // Card surface
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(x, y, cardW, cardH);

      // Card border
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cardW, cardH);

      // Team color top accent stripe
      ctx.fillStyle = team.color.hex;
      ctx.fillRect(x, y, cardW, 7);

      // Card header background
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + 2, y + 7, cardW - 4, cardHeaderH - 7);

      // Header bottom hairline
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x, y + cardHeaderH, cardW, 2);

      // Team number label
      ctx.textAlign = 'left';
      ctx.fillStyle = '#D4AF37';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(`TEAM ${String(team.teamNumber).padStart(2, '0')}`, x + 28, y + 46);

      // Squad count on right
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(`${team.players.length} PLAYERS`, x + cardW - 28, y + 46);

      // Team Name
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 34px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, team.name, cardW - 56), x + 28, y + 90);

      // Players list
      let py = y + cardHeaderH + 48;
      if (team.players.length === 0) {
        ctx.fillStyle = '#64748B';
        ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('No players assigned', x + 28, py);
      } else {
        team.players.forEach((player, pIdx) => {
          const isCaptain = player.id === team.captainId;

          if (pIdx % 2 === 1) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
            ctx.fillRect(x + 12, py - 34, cardW - 24, rowH);
          }

          // Slot index
          ctx.textAlign = 'left';
          ctx.fillStyle = '#64748B';
          ctx.font = '600 20px "JetBrains Mono", monospace';
          ctx.fillText(String(pIdx + 1).padStart(2, '0'), x + 28, py);

          // Player Name
          ctx.fillStyle = isCaptain ? '#F5D76E' : '#F1F5F9';
          ctx.font = isCaptain ? '700 25px "Plus Jakarta Sans", sans-serif' : '500 25px "Plus Jakarta Sans", sans-serif';
          const reservedRight = (player.jerseyNumber ? 70 : 0) + (isCaptain ? 120 : 0) + 84;
          ctx.fillText(truncateText(ctx, player.name, cardW - reservedRight), x + 76, py);

          // Right metadata
          ctx.textAlign = 'right';
          let rightX = x + cardW - 28;
          if (isCaptain) {
            ctx.fillStyle = '#D4AF37';
            ctx.font = '700 18px "JetBrains Mono", monospace';
            ctx.fillText('CAPTAIN', rightX, py);
            rightX -= 105;
          }
          if (player.jerseyNumber) {
            ctx.fillStyle = '#94A3B8';
            ctx.font = '600 20px "JetBrains Mono", monospace';
            ctx.fillText(`#${player.jerseyNumber}`, rightX, py);
          }

          py += rowH;
        });
      }
    });

    currentY += cardH + gap;
  });

  // Reserve pool block if present
  if (draw.reservePlayers.length > 0) {
    const ry = currentY + 10;
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(padX, ry, contentW, reserveBlockH);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, ry, contentW, reserveBlockH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#D4AF37';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(`OFFICIAL RESERVE POOL (${draw.reservePlayers.length})`, padX + 28, ry + 48);

    const rColW = (contentW - 56) / 4;
    draw.reservePlayers.forEach((p, idx) => {
      const col = idx % 4;
      const rRow = Math.floor(idx / 4);
      const rx = padX + 28 + col * rColW;
      const ppy = ry + 96 + rRow * 44;
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      const txt = `${idx + 1}. ${p.name}${p.jerseyNumber ? ` (#${p.jerseyNumber})` : ''}`;
      ctx.fillText(truncateText(ctx, txt, rColW - 20), rx, ppy);
    });
  }

  // Footer band
  const footerY = height - footerHeight;
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(26, footerY, width - 52, footerHeight - 26);
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(26, footerY, width - 52, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Ghopkhali Sports Arena', padX, footerY + 62);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Automatic Sports Lottery Generator', padX, footerY + 96);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Image Design & Credit: Shadat Fatih', width - padX, footerY + 76);

  return canvas;
}

export function exportDrawToPng(draw: LotteryDraw): void {
  const canvas = renderDrawPosterCanvas(draw);
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const link = document.createElement('a');
  const safeSlug = draw.tournamentSnapshot.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.download = `${safeSlug || 'sports-lottery'}-${draw.drawCode}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
