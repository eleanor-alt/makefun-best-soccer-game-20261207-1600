// pitch.js — draws the Ember Strikers pitch: stripes, lines, goals, crowd.
// One clear job: the look of the ground. No players, no ball, no rules.

import { PITCH, COLORS } from './config.js';

const { width: W, height: H, margin: M, goalDepth: GD, goalWidth: GW } = PITCH;

/** The rectangle of playable grass, inside the margin. */
export function pitchRect() {
  return { x: M, y: M, w: W - 2 * M, h: H - 2 * M };
}

/** True when (x, y) is inside a goal mouth opening on either end. */
export function inGoalMouth(y) {
  const r = pitchRect();
  return y > r.y + (r.h - GW) / 2 && y < r.y + (r.h + GW) / 2;
}

export function drawPitch(ctx, crowdExcitement) {
  // Outer surround, darker than the grass.
  ctx.fillStyle = '#245c33';
  ctx.fillRect(0, 0, W, H);

  // The crowd: rows of dots around the pitch that bounce when excited.
  drawCrowd(ctx, crowdExcitement);

  // Mown stripes.
  const r = pitchRect();
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassLight : COLORS.grassDark;
    ctx.fillRect(r.x + (i * r.w) / stripes, r.y, r.w / stripes, r.h);
  }

  // Line markings.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(r.x + r.w / 2, r.y);
  ctx.lineTo(r.x + r.w / 2, r.y + r.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? r.x : r.x + r.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 132), r.y + (r.h - 260) / 2, 132, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 52), r.y + (r.h - 150) / 2, 52, 150);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, r.y + r.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [r.y, r.y + r.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 14, side === 0 ? (cy === r.y ? 0 : -Math.PI / 2) : (cy === r.y ? Math.PI / 2 : Math.PI), side === 0 ? (cy === r.y ? Math.PI / 2 : 0) : (cy === r.y ? Math.PI : Math.PI * 1.5));
      ctx.stroke();
    }
  }
  ctx.restore();

  drawGoals(ctx);
}

function drawCrowd(ctx, excitement) {
  const cols = COLORS.crowd;
  const t = performance.now() / 1000;
  // Top and bottom stands.
  for (let x = 8; x < W - 8; x += 16) {
    for (const yBase of [10, H - 22]) {
      const jump = excitement > 0.25 ? Math.abs(Math.sin(t * 9 + x * 0.13)) * 10 * excitement : 0;
      ctx.fillStyle = cols[(Math.floor(x / 16) + (yBase < H / 2 ? 0 : 3)) % cols.length];
      ctx.beginPath();
      ctx.arc(x, yBase + 8 - jump, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Side stands.
  for (let y = 40; y < H - 30; y += 16) {
    for (const xBase of [10, W - 22]) {
      const jump = excitement > 0.25 ? Math.abs(Math.sin(t * 9 + y * 0.11)) * 10 * excitement : 0;
      ctx.fillStyle = cols[(Math.floor(y / 16) + (xBase < W / 2 ? 1 : 4)) % cols.length];
      ctx.beginPath();
      ctx.arc(xBase + 8, y - jump, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGoals(ctx) {
  const r = pitchRect();
  const gy = r.y + (r.h - GW) / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? r.x - GD : r.x + r.w;
    // Net: white mesh on a dark frame.
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(gx, gy, GD, GW);
    ctx.strokeStyle = '#f7f7f7';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, GD, GW);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (i * GW) / 5);
      ctx.lineTo(gx + GD, gy + (i * GW) / 5);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GD) / 3, gy);
      ctx.lineTo(gx + (i * GD) / 3, gy + GW);
      ctx.stroke();
    }
  }
}
