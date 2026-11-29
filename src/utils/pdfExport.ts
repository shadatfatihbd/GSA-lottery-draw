import { jsPDF } from 'jspdf';
import { LotteryDraw } from '../types/tournament';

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
      doc.text('ECC SPORTS TOURNAMENT MANAGEMENT', margin, 9);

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
      doc.text('ECC SPORTS TOURNAMENT MANAGEMENT  ·  ELITE CONTROL COMMUNITY', margin, 11);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`REF: ${draw.drawCode}`, pageWidth - margin, 11, { align: 'right' });

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      const titleLine = doc.splitTextToSize(draw.tournamentName.toUpperCase(), contentWidth - 10)[0];
      doc.text(titleLine || draw.tournamentName.toUpperCase(), margin, 21.5);

      doc.setTextColor(203, 213, 225);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(draw.lotteryTitle || 'Automatic Sports Team Allocation Draw', margin, 29);

      doc.setTextColor(148, 163, 184);
      doc.setFontSize(8.5);
      const meta = `Sport: ${draw.sportName}   |   Date: ${draw.dateFormatted}   |   Total Players: ${draw.totalPlayers}   |   Team Size: ${draw.playersPerTeam}   |   Total Teams: ${draw.totalTeams}`;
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

  const summaryCols = [
    { label: 'SPORT', value: draw.sportName },
    { label: 'TOTAL PLAYERS', value: String(draw.totalPlayers) },
    { label: 'TEAM SIZE', value: `${draw.playersPerTeam} / Team` },
    { label: 'TOTAL TEAMS', value: String(draw.totalTeams) },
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
    doc.setFontSize(9.5);
    doc.text(doc.splitTextToSize(col.value, colW - 8)[0] || col.value, x, cursorY + 10.2);

    if (i > 0) {
      doc.setDrawColor(203, 213, 225);
      doc.line(margin + i * colW, cursorY + 2, margin + i * colW, cursorY + 11);
    }
  });

  cursorY += 19;

  // 2-Column Team Cards with exact pagination & zero overlap
  const gap = 6;
  const cardWidth = (contentWidth - gap) / 2;
  const cardHeaderH = 11;
  const rowH = 6.2;
  const cardBottomPad = 4;

  const getCardHeight = (playerCount: number) =>
    cardHeaderH + 4.5 + Math.max(1, playerCount) * rowH + cardBottomPad;

  for (let i = 0; i < draw.teams.length; i += 2) {
    const leftTeam = draw.teams[i];
    const rightTeam = draw.teams[i + 1];

    const leftH = getCardHeight(leftTeam.players.length);
    const rightH = rightTeam ? getCardHeight(rightTeam.players.length) : 0;
    const rowBlockHeight = Math.max(leftH, rightH);

    if (cursorY + rowBlockHeight > maxContentY) {
      doc.addPage();
      drawHeader(true);
      cursorY = 28;
    }

    const pair = rightTeam ? [leftTeam, rightTeam] : [leftTeam];
    pair.forEach((team, colIdx) => {
      const x = margin + colIdx * (cardWidth + gap);
      const y = cursorY;

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.35);
      doc.rect(x, y, cardWidth, rowBlockHeight, 'FD');

      doc.setFillColor(12, 19, 34);
      doc.rect(x, y, cardWidth, cardHeaderH, 'F');

      doc.setFillColor(212, 175, 55);
      doc.rect(x, y, cardWidth, 1.6, 'F');

      doc.setTextColor(212, 175, 55);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(team.name, x + 4, y + 7.8);

      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.text(
        `${team.players.length} Player${team.players.length === 1 ? '' : 's'}`,
        x + cardWidth - 4,
        y + 7.8,
        { align: 'right' }
      );

      let py = y + cardHeaderH + 5.6;
      team.players.forEach((player, pIdx) => {
        if (pIdx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(x + 1, py - 4, cardWidth - 2, rowH, 'F');
        }

        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text(String(pIdx + 1).padStart(2, '0'), x + 4, py);

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        const safeName = doc.splitTextToSize(player.name, cardWidth - 16)[0] || player.name;
        doc.text(safeName, x + 12, py);

        py += rowH;
      });
    });

    cursorY += rowBlockHeight + gap;
  }

  // Reserve players section if present
  if (draw.reservePlayers.length > 0) {
    const rows = Math.ceil(draw.reservePlayers.length / 3);
    const blockH = 14 + rows * 6;
    if (cursorY + Math.min(blockH, 35) > maxContentY) {
      doc.addPage();
      drawHeader(true);
      cursorY = 28;
    }

    doc.setFillColor(244, 246, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, cursorY, contentWidth, 8, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`RESERVE PLAYERS (${draw.reservePlayers.length})`, margin + 4, cursorY + 5.3);
    cursorY += 12;

    const colSpan = contentWidth / 3;
    draw.reservePlayers.forEach((p, idx) => {
      const col = idx % 3;
      if (col === 0 && cursorY + 6 > maxContentY) {
        doc.addPage();
        drawHeader(true);
        cursorY = 28;
      }
      const px = margin + col * colSpan + 3;
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const label = `${idx + 1}. ${p.name}`;
      doc.text(doc.splitTextToSize(label, colSpan - 6)[0] || label, px, cursorY);
      if (col === 2 || idx === draw.reservePlayers.length - 1) {
        cursorY += 5.8;
      }
    });
  }

  // Footer on every page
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
    doc.text('ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena', margin, fy + 2.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.8);
    doc.text('Elite Control Community  |  Website Design: Shadat Fatih  |  PDF & Image Credit: Shadat Fatih', margin, fy + 7);

    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, fy + 2.5, { align: 'right' });
  }

  const safeSlug = draw.tournamentName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${safeSlug || 'lottery-results'}-${draw.drawCode}.pdf`);
}
