// ball.js — the match ball: physics, dribbling, passes, shots, goal checks.
// One clear job: everything the ball does. Players ask it, never push it.

import { PITCH, PHYSICS, BALL_RADIUS } from './config.js';
import { pitchRect, inGoalMouth } from './pitch.js';

export class Ball {
  constructor() {
    this.reset(0, 0);
    this.lastTouch = null; // the Player who last kicked it
    this.spin = 0;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0; // height above the grass: shots rise, then drop
    this.vz = 0;
    this.lastTouch = null;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  kick(angle, power, kicker) {
    const v = Math.min(power, PHYSICS.ballMaxSpeed);
    this.vx = Math.cos(angle) * v;
    this.vy = Math.sin(angle) * v;
    this.lastTouch = kicker;
  }

  /** A shot: fast, and lifted so it visibly rises over the grass. */
  shoot(angle, kicker) {
    this.kick(angle, PHYSICS.shotSpeed, kicker);
    this.vz = 260;
  }

  /** A pass: firm along the ground toward a teammate's run. */
  pass(angle, kicker) {
    this.kick(angle, PHYSICS.passSpeed, kicker);
  }

  /** Soft nudge while dribbling: the ball stays glued to the carrier. */
  dribble(angle, kicker) {
    this.kick(angle, PHYSICS.dribbleKick, kicker);
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: gravity pulls a lifted ball back to the grass.
    this.z += this.vz * dt;
    this.vz -= 900 * dt;
    if (this.z <= 0) {
      this.z = 0;
      this.vz = 0;
    }
    // Rolling friction, frame-rate independent.
    const f = Math.pow(PHYSICS.ballFriction, dt * 60);
    this.vx *= f;
    this.vy *= f;
    if (this.speed < 4) {
      this.vx = 0;
      this.vy = 0;
    }
    this.spin += this.speed * dt * 0.02;
    this.bounceOffWalls();
  }

  bounceOffWalls() {
    const r = pitchRect();
    const rad = BALL_RADIUS;
    // Top and bottom touchlines always bounce.
    if (this.y < r.y + rad) {
      this.y = r.y + rad;
      this.vy = Math.abs(this.vy) * 0.7;
    }
    if (this.y > r.y + r.h - rad) {
      this.y = r.y + r.h - rad;
      this.vy = -Math.abs(this.vy) * 0.7;
    }
    // Goal lines bounce, except through the goal mouth itself.
    if (this.x < r.x + rad) {
      if (inGoalMouth(this.y)) return 'goal-away'; // left goal: the away side attacks it
      this.x = r.x + rad;
      this.vx = Math.abs(this.vx) * 0.7;
    }
    if (this.x > r.x + r.w - rad) {
      if (inGoalMouth(this.y)) return 'goal-home';
      this.x = r.x + r.w - rad;
      this.vx = -Math.abs(this.vx) * 0.7;
    }
    return null;
  }

  draw(ctx) {
    const shadowScale = Math.max(0.55, 1 - this.z / 260);
    const shadowR = BALL_RADIUS * shadowScale;
    // Shadow stays on the grass while the ball rises.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    const by = this.y - this.z;
    // The ball: white with black patches that spin so it reads at speed.
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(this.x + Math.cos(this.spin) * 3.5, by + Math.sin(this.spin) * 3.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.x - Math.cos(this.spin + 1.2) * 4.5, by - Math.sin(this.spin + 1.2) * 4.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
