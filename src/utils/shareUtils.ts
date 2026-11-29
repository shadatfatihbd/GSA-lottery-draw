import { getDisplaySportName } from '../constants/sports';
import { LotteryDraw } from '../types/tournament';
import { encodeDrawToShareHash } from './storage';

export function formatDrawShareText(draw: LotteryDraw): string {
  const snap = draw.tournamentSnapshot;
  const sport = getDisplaySportName(snap);

  const lines: string[] = [
    `*${snap.name.toUpperCase()}*`,
    `${snap.lotteryTitle}`,
    `Sport: ${sport} | Season: ${snap.season || 'Current'} | Date: ${snap.date}`,
    `Host: ${snap.organizer || 'Ghopkhali Sports Arena'}`,
    `Draw Ref: ${draw.drawCode}`,
    '',
  ];

  draw.teams.forEach((team) => {
    lines.push(`*TEAM ${String(team.teamNumber).padStart(2, '0')} — ${team.name}* (${team.players.length})`);
    team.players.forEach((p, idx) => {
      const capTag = p.id === team.captainId ? ' [CAPTAIN]' : '';
      const jerseyTag = p.jerseyNumber ? ` (#${p.jerseyNumber})` : '';
      lines.push(`  ${idx + 1}. ${p.name}${jerseyTag}${capTag}`);
    });
    lines.push('');
  });

  if (draw.reservePlayers.length > 0) {
    lines.push(`*Reserve Players (${draw.reservePlayers.length}):*`);
    lines.push(draw.reservePlayers.map((p, i) => `${i + 1}. ${p.name}`).join(', '));
    lines.push('');
  }

  lines.push('Hosted by Ghopkhali Sports Arena');
  lines.push('Website Developer: Shadat Fatih');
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

export function getTelegramShareUrl(draw: LotteryDraw): string {
  const text = encodeURIComponent(formatDrawShareText(draw));
  const shareUrl = encodeURIComponent(buildShareableDrawUrl(draw));
  return `https://t.me/share/url?url=${shareUrl}&text=${text}`;
}

export function getFacebookShareUrl(draw: LotteryDraw): string {
  const shareUrl = encodeURIComponent(buildShareableDrawUrl(draw));
  return `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`;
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
      title: `${draw.tournamentSnapshot.name} — Team Draw`,
      text: formatDrawShareText(draw),
      url: buildShareableDrawUrl(draw),
    });
    return true;
  } catch {
    return false;
  }
}
