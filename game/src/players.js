// players.js — the footballers: movement, stamina, switching, simple AI.
// One clear job: how players behave. The match rules live in main.js.

import { PITCH, PHYSICS, PLAYER_RADIUS, FORMATION } from './config.js';
import { pitchRect } from './pitch.js';

const NAMES = {
  home: ['Ash', 'Bram', 'Cinder', 'Dusk', 'Ember'],
  away: ['Finn', 'Gale', 'Heron', 'Iris', 'Jules'],
};

export class Player {
  constructor(team, index) {
    this.team = team; // 'home' | 'away'
    this.index = index;
    this.name = NAMES[team][index];
    this.role = FORMATION[index].role;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.stamina = 100;
    this.hasBall = false;
    this.controlled = false; // the human's player, home side only
    this.cooldown = 0; // seconds before this player may kick again
    this.faceAngle = team === 'home' ? 0 : Math.PI;
  }

  get speedFactor() {
    // Tired players slow down, but never below a jog.
    return PHYSICS.minSpeedFactor + (1 - PHYSICS.minSpeedFactor) * (this.stamina / 100);
  }

  get topSpeed() {
    return PHYSICS.playerSpeed * this.speedFactor;
  }

  /** Home spot for this player, mirrored for the away side. */
  homeSpot() {
    const r = pitchRect();
    const f = FORMATION[this.index];
    const fx = this.team === 'home' ? f.x : 1 - f.x;
    return { x: r.x + fx * r.w, y: r.y + f.y * r.h };
  }

  resetToSpot() {
    const s = this.homeSpot();
    this.x = s.x;
    this.y = s.y;
    this.vx = 0;
    this.vy = 0;
    this.hasBall = false;
    this.stamina = Math.min(100, this.stamina + 25);
  }

  distanceTo(x, y) {
    return Math.hypot(this.x - x, this.y - y);
  }

  /** Steer toward a point at up to top speed; sprint drains stamina. */
  moveToward(tx, ty, dt, sprint) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    let speed = this.topSpeed;
    if (sprint && this.stamina > 0) {
      speed *= PHYSICS.sprintMultiplier;
      this.stamina = Math.max(0, this.stamina - PHYSICS.staminaDrainPerSecond * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + PHYSICS.staminaRegenPerSecond * dt);
    }
    this.vx = (dx / d) * speed;
    this.vy = (dy / d) * speed;
    this.faceAngle = Math.atan2(dy, dx);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.clampToPitch();
  }

  /** Direct velocity control for the human player (WASD / arrows). */
  moveBy(dx, dy, dt, sprint) {
    if (dx === 0 && dy === 0) {
      this.vx = 0;
      this.vy = 0;
      this.stamina = Math.min(100, this.stamina + PHYSICS.staminaRegenPerSecond * dt);
      return;
    }
    let speed = this.topSpeed;
    if (sprint && this.stamina > 0) {
      speed *= PHYSICS.sprintMultiplier;
      this.stamina = Math.max(0, this.stamina - PHYSICS.staminaDrainPerSecond * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + PHYSICS.staminaRegenPerSecond * dt);
    }
    this.vx = dx * speed;
    this.vy = dy * speed;
    this.faceAngle = Math.atan2(dy, dx);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.clampToPitch();
  }

  clampToPitch() {
    const r = pitchRect();
    this.x = Math.max(r.x + PLAYER_RADIUS, Math.min(r.x + r.w - PLAYER_RADIUS, this.x));
    this.y = Math.max(r.y + PLAYER_RADIUS, Math.min(r.y + r.h - PLAYER_RADIUS, this.y));
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown -= dt;
  }

  draw(ctx, ball, labels = true) {
    const kit = this.team === 'home' ? '#e8491d' : '#1d6fe8';
    const trim = this.team === 'home' ? '#ffd23f' : '#bfe3ff';
    // Ring under the human-controlled player, and a marker on the ball carrier.
    if (this.controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.hasBall) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, PLAYER_RADIUS + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Shadow, then the kit: a circle with a number and a trim stripe.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + PLAYER_RADIUS - 2, PLAYER_RADIUS * 0.9, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kit;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Facing tick, so a player's direction reads at a glance.
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x + Math.cos(this.faceAngle) * PLAYER_RADIUS, this.y + Math.sin(this.faceAngle) * PLAYER_RADIUS);
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.index + 1), this.x, this.y + 0.5);
    // Stamina bar above tired players (and always above the controlled one).
    if (this.controlled || this.stamina < 45) {
      const w = 30;
      const frac = this.stamina / 100;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(this.x - w / 2, this.y - PLAYER_RADIUS - 10, w, 5);
      ctx.fillStyle = frac > 0.5 ? '#7CFC00' : frac > 0.25 ? '#ffd23f' : '#ff5a5a';
      ctx.fillRect(this.x - w / 2 + 1, this.y - PLAYER_RADIUS - 9, (w - 2) * frac, 3);
    }
    // Name tag on the controlled player (hidden on title / full-time screens).
    if (this.controlled && labels) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.font = '11px system-ui, sans-serif';
      const label = `${this.name} · YOU`;
      const tw = ctx.measureText(label).width;
      ctx.fillRect(this.x - tw / 2 - 5, this.y + PLAYER_RADIUS + 5, tw + 10, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, this.x, this.y + PLAYER_RADIUS + 13);
    }
  }
}

/** Build both squads: five players a side, goalkeeper first. */
export function buildSquads() {
  return {
    home: Array.from({ length: 5 }, (_, i) => new Player('home', i)),
    away: Array.from({ length: 5 }, (_, i) => new Player('away', i)),
  };
}

/** The outfield player of `team` nearest the ball (goalkeepers never switch in). */
export function nearestOutfield(players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.role === 'GK') continue;
    const d = p.distanceTo(ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * One AI tick for a single player. Teammates of the ball carrier push up in
 * support; everyone else holds a shape around their home spot. Only the one
 * player per team flagged pressAllowed chases a loose ball, so the team never
 * collapses onto the carrier in a crowd.
 */
export function aiTick(p, ball, ownTeam, otherTeam, dt, pressAllowed = true) {
  const spot = p.homeSpot();
  const ballOwnedByUs = ball.lastTouch && ball.lastTouch.team === p.team;
  const goalX = p.team === 'home' ? pitchRect().x : pitchRect().x + pitchRect().w;
  const defendX = p.team === 'home' ? pitchRect().x : pitchRect().x + pitchRect().w;

  if (p.role === 'GK') {
    // Stay on the line, tracking the ball's height, and rush out for a loose ball.
    const dBall = p.distanceTo(ball.x, ball.y);
    const lineX = defendX + (p.team === 'home' ? 14 : -14);
    if (dBall < 130 && ball.speed < 200) {
      p.moveToward(ball.x, ball.y, dt, false);
    } else {
      const targetY = pitchRect().y + pitchRect().h / 2 + (ball.y - (pitchRect().y + pitchRect().h / 2)) * 0.35;
      p.moveToward(lineX, targetY, dt, false);
    }
    return;
  }

  const distBall = p.distanceTo(ball.x, ball.y);
  if (ballOwnedByUs) {
    // Support: push toward the opponent's goal, spread wide of the carrier.
    const push = 90;
    const attackDir = p.team === 'home' ? 1 : -1;
    const tx = Math.max(pitchRect().x + 20, Math.min(pitchRect().x + pitchRect().w - 20, spot.x + attackDir * push));
    const ty = spot.y + (p.index % 2 === 0 ? -40 : 40);
    p.moveToward(tx, ty, dt, false);
    return;
  }
  if (distBall < 170 && pressAllowed) {
    // Press: the flagged nearest outfielder chases; the rest hold a compact shape.
    p.moveToward(ball.x, ball.y, dt, distBall < 90);
    return;
  }
  // Hold shape, shifted a little toward the ball.
  const tx = spot.x + (ball.x - spot.x) * 0.18;
  const ty = spot.y + (ball.y - spot.y) * 0.18;
  p.moveToward(tx, ty, dt, false);
}

/** Keep players from standing on top of each other. */
export function separatePlayers(all) {
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
