import { jsPDF } from 'jspdf';
import { getDisplaySportName } from '../constants/sports';
import { LotteryDraw } from '../types/tournament';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [212, 175, 55];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function exportDrawToPdf(draw: LotteryDraw): void {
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

  const snap = draw.tournamentSnapshot;
  const sportName = getDisplaySportName(snap);
  const totalAssigned = draw.teams.reduce((sum, t) => sum + t.players.length, 0);

  const drawPageChrome = (isContinuation: boolean) => {
    // Crisp dark navy/obsidian top header banner
    doc.setFillColor(8, 13, 23);
    doc.rect(0, 0, pageWidth, isContinuation ? 22 : 42, 'F');

    // Gold accent line at bottom of header
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(0.7);
    doc.line(0, isContinuation ? 22 : 42, pageWidth, isContinuation ? 22 : 42);

    if (isContinuation) {
      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text((snap.organizer || 'GHOPKHALI SPORTS ARENA').toUpperCase(), margin, 9);

      doc.setTextColor(248, 250, 252);
      doc.setFontSize(12);
      doc.text(snap.name, margin, 16);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`${sportName}  |  Draw ID: ${draw.drawCode}`, pageWidth - margin, 16, { align: 'right' });
    } else {
      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text((snap.organizer || 'GHOPKHALI SPORTS ARENA').toUpperCase(), margin, 11);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`DRAW REF: ${draw.drawCode}`, pageWidth - margin, 11, { align: 'right' });

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      const titleLines = doc.splitTextToSize(snap.name, contentWidth - 10);
      doc.text(titleLines[0] || snap.name, margin, 21);

      doc.setTextColor(203, 213, 225);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(snap.lotteryTitle || 'Official Team Allocation Draw', margin, 28.5);

      doc.setTextColor(148, 163, 184);
      doc.setFontSize(8.5);
      const metaLine = `Sport: ${sportName}   |   Season: ${snap.season || 'Current'}   |   Date: ${snap.date || new Date(draw.createdAt).toLocaleDateString()}   |   Organizer: ${snap.organizer || 'Ghopkhali Sports Arena'}`;
      doc.text(metaLine, margin, 36);
    }
  };

  drawPageChrome(false);

  // Summary bar
  let cursorY = 48;
  doc.setFillColor(244, 246, 249);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.rect(margin, cursorY, contentWidth, 13, 'FD');

  const summaryCols = [
    { label: 'TOTAL TEAMS', value: String(draw.teams.length) },
    { label: 'PLAYERS / TEAM', value: String(snap.playersPerTeam) },
    { label: 'ASSIGNED PLAYERS', value: String(totalAssigned) },
    { label: 'RESERVE POOL', value: String(draw.reservePlayers.length) },
  ];
  const colW = contentWidth / summaryCols.length;
  summaryCols.forEach((col, i) => {
    const x = margin + i * colW + 4;
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(col.label, x, cursorY + 4.8);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(col.value, x, cursorY + 10.2);

    if (i > 0) {
      doc.setDrawColor(203, 213, 225);
      doc.line(margin + i * colW, cursorY + 2, margin + i * colW, cursorY + 11);
    }
  });

  cursorY += 19;

  // 2-Column Team Card Grid with dynamic heights & zero card overlap
  const gap = 6;
  const cardWidth = (contentWidth - gap) / 2;
  const cardHeaderH = 12;
  const rowH = 6.2;
  const cardBottomPad = 4;

  const calculateCardHeight = (playerCount: number) => {
    const rows = Math.max(1, playerCount);
    return cardHeaderH + 4 + rows * rowH + cardBottomPad;
  };

  for (let i = 0; i < draw.teams.length; i += 2) {
    const leftTeam = draw.teams[i];
    const rightTeam = draw.teams[i + 1];

    const leftH = calculateCardHeight(leftTeam.players.length);
    const rightH = rightTeam ? calculateCardHeight(rightTeam.players.length) : 0;
    const rowBlockHeight = Math.max(leftH, rightH);

    if (cursorY + rowBlockHeight > maxContentY) {
      doc.addPage();
      drawPageChrome(true);
      cursorY = 28;
    }

    const pair = rightTeam ? [leftTeam, rightTeam] : [leftTeam];
    pair.forEach((team, colIndex) => {
      const x = margin + colIndex * (cardWidth + gap);
      const y = cursorY;
      const h = rowBlockHeight;

      // Card outer border
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.35);
      doc.rect(x, y, cardWidth, h, 'FD');

      // Dark header strip
      doc.setFillColor(12, 19, 34);
      doc.rect(x, y, cardWidth, cardHeaderH, 'F');

      // Team color swatch bar at top edge of card
      const [r, g, b] = hexToRgb(team.color.hex);
      doc.setFillColor(r, g, b);
      doc.rect(x, y, cardWidth, 1.8, 'F');

      // Team number & name
      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(`TEAM ${String(team.teamNumber).padStart(2, '0')}`, x + 4, y + 6.2);

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      const maxNameWidth = cardWidth - 26;
      const truncatedName = doc.splitTextToSize(team.name, maxNameWidth)[0] || team.name;
      doc.text(truncatedName, x + 4, y + 10.3);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(`${team.players.length} Players`, x + cardWidth - 4, y + 10.1, { align: 'right' });

      // Players list
      let py = y + cardHeaderH + 5.5;
      if (team.players.length === 0) {
        doc.setTextColor(148, 163, 184);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.text('No players assigned', x + 4, py);
      } else {
        team.players.forEach((player, pIdx) => {
          const isCaptain = player.id === team.captainId;

          if (pIdx % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(x + 1, py - 4, cardWidth - 2, rowH, 'F');
          }

          doc.setTextColor(100, 116, 139);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.text(String(pIdx + 1).padStart(2, '0'), x + 4, py);

          doc.setTextColor(15, 23, 42);
          doc.setFont('helvetica', isCaptain ? 'bold' : 'normal');
          doc.setFontSize(9);
          const nameAllowance = cardWidth - 36;
          const safeName = doc.splitTextToSize(player.name, nameAllowance)[0] || player.name;
          doc.text(safeName, x + 11, py);

          // Right metadata: Jersey # and Captain tag
          const metaParts: string[] = [];
          if (player.jerseyNumber) metaParts.push(`#${player.jerseyNumber}`);
          if (isCaptain) metaParts.push('CAPTAIN');

          if (metaParts.length > 0) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.2);
            if (isCaptain) {
              doc.setTextColor(161, 118, 10);
            } else {
              doc.setTextColor(100, 116, 139);
            }
            doc.text(metaParts.join('  '), x + cardWidth - 4, py, { align: 'right' });
          }

          py += rowH;
        });
      }
    });

    cursorY += rowBlockHeight + gap;
  }

  // Reserve & Excluded sections if present
  const drawSupplementaryList = (title: string, list: typeof draw.reservePlayers) => {
    if (list.length === 0) return;
    const neededH = 14 + Math.ceil(list.length / 3) * 6;
    if (cursorY + Math.min(neededH, 40) > maxContentY) {
      doc.addPage();
      drawPageChrome(true);
      cursorY = 28;
    }

    doc.setFillColor(244, 246, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, cursorY, contentWidth, 8, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`${title} (${list.length})`, margin + 4, cursorY + 5.3);
    cursorY += 12;

    const colSpan = contentWidth / 3;
    list.forEach((p, idx) => {
      const col = idx % 3;
      if (col === 0 && cursorY + 6 > maxContentY) {
        doc.addPage();
        drawPageChrome(true);
        cursorY = 28;
      }
      const px = margin + col * colSpan + 3;
      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const label = `${idx + 1}. ${p.name}${p.jerseyNumber ? ` (#${p.jerseyNumber})` : ''}`;
      doc.text(doc.splitTextToSize(label, colSpan - 6)[0] || label, px, cursorY);

      if (col === 2 || idx === list.length - 1) {
        cursorY += 5.5;
      }
    });
    cursorY += 4;
  };

  drawSupplementaryList('RESERVE PLAYERS', draw.reservePlayers);
  drawSupplementaryList('EXCLUDED / UNASSIGNED PLAYERS', [
    ...draw.excludedPlayers,
    ...draw.unassignedPlayers,
  ]);

  // Mandatory official footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const fy = pageHeight - 14;
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(0.4);
    doc.line(margin, fy - 2, pageWidth - margin, fy - 2);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('Hosted by Ghopkhali Sports Arena', margin, fy + 2.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.8);
    doc.text('Website Design by Shadat Fatih   |   PDF Credit: Shadat Fatih', margin, fy + 7);

    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, fy + 2.5, { align: 'right' });
  }

  const safeSlug = snap.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${safeSlug || 'sports-lottery'}-${draw.drawCode}.pdf`);
}
