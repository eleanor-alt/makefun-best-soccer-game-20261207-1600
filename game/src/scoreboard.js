// scoreboard.js — the HUD: scoreboard, clock, banners and the end screen.
// One clear job: what the match looks like from the stands. No rules here.

import { PITCH, TEAMS } from './config.js';

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, state) {
  const { score, secondsLeft, phase } = state;
  const cx = PITCH.width / 2;
  const w = 430;
  const h = 52;
  const x = cx - w / 2;
  const y = 8;

  ctx.fillStyle = 'rgba(10,16,22,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home kit chip + name + score.
  drawTeamCell(ctx, TEAMS.home, score.home, x + 96, y + h / 2, 'right');
  drawTeamCell(ctx, TEAMS.away, score.away, x + w - 96, y + h / 2, 'left');

  // The clock in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(formatClock(secondsLeft), cx, y + h / 2 - 2);
  ctx.fillStyle = phase === 'playing' ? '#7CFC00' : '#ffd23f';
  ctx.font = 'bold 10px system-ui, sans-serif';
  const label = phase === 'playing' ? 'LIVE' : phase === 'goal' ? 'GOAL!' : phase === 'fulltime' ? 'FULL TIME' : 'KICK OFF';
  ctx.fillText(label, cx, y + h - 12);
}

function drawTeamCell(ctx, team, goals, cx, cy, side) {
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = side === 'right' ? 'right' : 'left';
  ctx.fillText(team.short, side === 'right' ? cx - 18 : cx + 18, cy);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(String(goals), side === 'right' ? cx - 62 : cx + 62, cy);
  ctx.textAlign = 'center';
}

/** Big centre-screen banner, e.g. "GOAL! Ember Foxes lead 2–1". */
export function drawBanner(ctx, text, subtext) {
  const cx = PITCH.width / 2;
  const cy = PITCH.height / 2 - 60;
  ctx.fillStyle = 'rgba(10,16,22,0.82)';
  ctx.beginPath();
  ctx.roundRect(cx - 260, cy - 52, 520, 104, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(text, cx, cy - 12);
  if (subtext) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(subtext, cx, cy + 28);
  }
}

/** Title screen shown before kick-off: name, controls, how to play. */
export function drawTitleScreen(ctx) {
  ctx.fillStyle = 'rgba(8,14,10,0.72)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBER STRIKERS', PITCH.width / 2, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Ember Foxes vs Azure Herons — a 2-minute five-a-side match', PITCH.width / 2, 225);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#d7e5d7';
  const lines = [
    'Move: WASD or arrow keys — you control the Fox nearest the ball',
    'Hold Shift to sprint (watch stamina) · Space: tap to pass, hold to shoot',
    'Click the pitch to pass toward the mouse · R: restart · M: mute',
    '',
    'Win the ball, build the move, beat the keeper. First to the final whistle wins.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, PITCH.width / 2, 285 + i * 28));
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', PITCH.width / 2, 480);
}

/** Full-time screen: the result, scorers and restart. */
export function drawFullTime(ctx, score) {
  ctx.fillStyle = 'rgba(8,14,10,0.9)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const winner =
    score.home > score.away ? 'Ember Foxes win!' : score.away > score.home ? 'Azure Herons win!' : 'It ends level!';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('FULL TIME', PITCH.width / 2, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(winner, PITCH.width / 2, 235);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${score.home} — ${score.away} ${TEAMS.away.short}`, PITCH.width / 2, 315);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#d7e5d7';
  ctx.fillText('Ember Foxes vs Azure Herons · 2-minute match · five-a-side', PITCH.width / 2, 375);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R or click to play again', PITCH.width / 2, 440);
}
