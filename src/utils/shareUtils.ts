import { LotteryDraw } from '../types/tournament';
import { encodeDrawToShareHash } from './storage';

export function formatDrawShareText(draw: LotteryDraw): string {
  const lines: string[] = [
    `TOURNAMENT: ${draw.tournamentName.toUpperCase()}`,
    ...(draw.lotteryTitle ? [draw.lotteryTitle] : []),
    `Sport: ${draw.sportName}`,
    `Date: ${draw.dateFormatted}`,
    `Total Players: ${draw.totalPlayers} | Team Size: ${draw.playersPerTeam} | Total Teams: ${draw.totalTeams}`,
    `Draw Ref: ${draw.drawCode}`,
    '',
    '━━━━━━━━━━━━━━━━━━━━',
    '',
  ];

  draw.teams.forEach((team) => {
    lines.push(team.name);
    team.players.forEach((player) => {
      lines.push(player.name);
    });
    lines.push('');
    lines.push('━━━━━━━━━━━━━━━━━━━━');
    lines.push('');
  });

  if (draw.reservePlayers.length > 0) {
    lines.push(`RESERVE PLAYERS (${draw.reservePlayers.length})`);
    draw.reservePlayers.forEach((p, idx) => {
      lines.push(`${idx + 1}. ${p.name}`);
    });
    lines.push('');
  }

  lines.push('ECC Sports Tournament Management (Elite Control Community)');
  lines.push('Hosted by Ghopkhali Sports Arena · Website Design & Credits: Shadat Fatih');
  return lines.join('\n');
}

export function buildShareableDrawUrl(draw: LotteryDraw): string {
  if (typeof window === 'undefined') return '';
  const encoded = encodeDrawToShareHash(draw);
  const baseUrl = window.location.href.split('#')[0];
  return `${baseUrl}#draw=${encoded}`;
}

export function getWhatsAppShareUrl(draw: LotteryDraw): string {
  const text = encodeURIComponent(formatDrawShareText(draw));
  return `https://wa.me/?text=${text}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  }
}

export async function triggerNativeShare(draw: LotteryDraw): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.share) {
    return false;
  }
  try {
    await navigator.share({
      title: `${draw.tournamentName} — Team Lottery Results`,
      text: formatDrawShareText(draw),
      url: buildShareableDrawUrl(draw),
    });
    return true;
  } catch {
    return false;
  }
}
