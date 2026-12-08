// main.js — Ember Strikers: the match itself.
// One clear job: orchestrate. It wires input, players, ball, pitch, sound and
// scoreboard together, owns the match states and the rules (goals, clock,
// kick-off, full time). The details live in the other files.

import { PITCH, MATCH_SECONDS, GOAL_CELEBRATION_MS, PHYSICS, PLAYER_RADIUS, BALL_RADIUS, TEAMS } from './config.js';
import { Ball } from './ball.js';
import { Player, buildSquads, nearestOutfield, aiTick, separatePlayers } from './players.js';
import { drawPitch, pitchRect } from './pitch.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { drawScoreboard, drawBanner, drawTitleScreen, drawFullTime } from './scoreboard.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = PITCH.width;
canvas.height = PITCH.height;

const input = new Input(canvas);
const sound = new SoundEngine();
const ball = new Ball();
const squads = buildSquads();
const allPlayers = [...squads.home, ...squads.away];

const params = new URLSearchParams(location.search);
const scene = params.get('scene'); // kickoff | attack | goal | fulltime — for screenshots

const match = {
  phase: 'title', // title | playing | goal | fulltime
  score: { home: 0, away: 0 },
  secondsLeft: MATCH_SECONDS,
  goalTimer: 0,
  goalText: '',
  goalSubtext: '',
  crowdExcitement: 0,
  controlled: null, // the human's Player
  prevSpaceDown: false,
  spaceCharged: false,
  sceneMode: !!scene, // staged screenshot scene: goal banners stay up for the camera
  hold: false, // staged screenshot scene: freeze play so the formation holds still
};

function resetPositions(kickoffTeam) {
  for (const p of allPlayers) p.resetToSpot();
  const r = pitchRect();
  ball.reset(r.x + r.w / 2, r.y + r.h / 2);
  // Kick-off: the ball starts at the centre spot with the kick-off team's forward.
  const taker = squads[kickoffTeam][3];
  taker.x = r.x + r.w / 2 - (kickoffTeam === 'home' ? 26 : -26);
  taker.y = r.y + r.h / 2;
  ball.lastTouch = taker;
  taker.hasBall = true;
  switchControl();
}

function switchControl() {
  if (match.controlled) match.controlled.controlled = false;
  match.controlled = nearestOutfield(squads.home, ball);
  if (match.controlled) match.controlled.controlled = true;
}

function startMatch() {
  match.score = { home: 0, away: 0 };
  match.secondsLeft = MATCH_SECONDS;
  match.phase = 'playing';
  match.crowdExcitement = 0;
  resetPositions('home');
  sound.ensure();
  sound.whistle(1);
}

function endMatch() {
  match.phase = 'fulltime';
  sound.fullTimeWhistle();
}

function onGoal(scoringTeam) {
  match.score[scoringTeam] += 1;
  const scorer = TEAMS[scoringTeam];
  const other = scoringTeam === 'home' ? 'away' : 'home';
  match.goalText = 'GOAL!';
  match.goalSubtext = `${scorer.name} score — ${TEAMS.home.short} ${match.score.home} · ${match.score.away} ${TEAMS.away.short}`;
  match.phase = 'goal';
  match.goalTimer = GOAL_CELEBRATION_MS / 1000;
  match.crowdExcitement = 1;
  sound.cheer();
  // The conceding team restarts — unless this is a staged screenshot scene,
  // where the celebration banner must stay up for the camera.
  if (match.sceneMode) return;
  setTimeout(() => {
    if (match.phase !== 'goal') return;
    resetPositions(other);
    match.phase = 'playing';
  }, GOAL_CELEBRATION_MS);
}

/** Best pass target: the teammate most in the direction the player faces. */
function pickPassTarget(carrier) {
  const mates = squads[carrier.team].filter((p) => p !== carrier && p.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - carrier.x;
    const dy = m.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const aim = Math.atan2(dy, dx);
    const facing = carrier.faceAngle;
    const align = Math.cos(aim - facing);
    const score = align * 2 - d / 400;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function passBall(carrier) {
  const target = pickPassTarget(carrier);
  if (!target) return;
  const angle = Math.atan2(target.y - carrier.y, target.x - carrier.x);
  ball.pass(angle, carrier);
  carrier.hasBall = false;
  carrier.cooldown = 0.25;
  sound.kick(0.6);
}

function shootBall(carrier) {
  const r = pitchRect();
  const goalX = carrier.team === 'home' ? r.x + r.w : r.x;
  const goalY = r.y + r.h / 2 + (Math.random() - 0.5) * 90;
  const angle = Math.atan2(goalY - carrier.y, goalX - carrier.x);
  ball.shoot(angle, carrier);
  carrier.hasBall = false;
  carrier.cooldown = 0.4;
  sound.kick(1);
}

/** Click-to-pass: pass toward the mouse, to the teammate nearest that point. */
function passTowardPoint(carrier, point) {
  const mates = squads[carrier.team].filter((p) => p !== carrier);
  let best = null;
  let bestD = Infinity;
  for (const m of mates) {
    const d = m.distanceTo(point.x, point.y);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  const target = best && bestD < 320 ? best : point;
  const angle = Math.atan2(target.y - carrier.y, target.x - carrier.x);
  ball.pass(angle, carrier);
  carrier.hasBall = false;
  carrier.cooldown = 0.25;
  sound.kick(0.6);
}

/** A player close to a slow ball takes it; a fast ball is deflected instead. */
function tryTakeBall(p) {
  if (p.hasBall || p.cooldown > 0) return;
  const d = p.distanceTo(ball.x, ball.y);
  if (d > PLAYER_RADIUS + BALL_RADIUS + 6) return;
  if (ball.speed > 420) {
    // A shot or hard pass: the keeper parries, an outfielder blocks.
    const angle = Math.atan2(ball.y - p.y, ball.x - p.x);
    ball.vx = Math.cos(angle) * 260;
    ball.vy = Math.sin(angle) * 260;
    ball.vz = 120;
    p.cooldown = 0.5;
    sound.kick(0.7);
    return;
  }
  // Take possession; the previous carrier loses it.
  for (const q of allPlayers) q.hasBall = false;
  p.hasBall = true;
  ball.lastTouch = p;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  if (p.team === 'home') switchControl();
}

function updatePlaying(dt) {
  match.secondsLeft -= dt;
  if (match.secondsLeft <= 0) {
    match.secondsLeft = 0;
    endMatch();
    return;
  }

  // Human control: move the controlled Fox; Space passes or shoots.
  const c = match.controlled;
  const mv = input.moveVector();
  if (c) {
    c.moveBy(mv.x, mv.y, dt, input.sprinting);
    if (c.hasBall) {
      // Dribble: the ball rides just ahead of the carrier.
      ball.x = c.x + Math.cos(c.faceAngle) * (PLAYER_RADIUS + BALL_RADIUS - 2);
      ball.y = c.y + Math.sin(c.faceAngle) * (PLAYER_RADIUS + BALL_RADIUS - 2);
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  // Space: tap to pass, hold (0.35s+) and release to shoot.
  const spaceDown = input.spaceDown;
  if (spaceDown) match.spaceCharged = input.spaceHoldSeconds() > 0.35;
  if (match.prevSpaceDown && !spaceDown && c && c.hasBall) {
    if (match.spaceCharged) shootBall(c);
    else passBall(c);
  }
  match.prevSpaceDown = spaceDown;

  // Click: pass toward the mouse.
  const click = input.consumeClick();
  if (click && c && c.hasBall) passTowardPoint(c, click);

  // AI: every player except the human-controlled one. Only the nearest
  // outfielder of each team may press the ball; the rest hold their shape.
  const presser = {
    home: nearestOutfield(squads.home, ball),
    away: nearestOutfield(squads.away, ball),
  };
  for (const p of allPlayers) {
    if (p === c) continue;
    aiTick(p, ball, squads[p.team], squads[p.team === 'home' ? 'away' : 'home'], dt, presser[p.team] === p);
  }

  // Carriers dribble the ball with them; AI carriers push it forward.
  for (const p of allPlayers) {
    if (!p.hasBall) continue;
    if (p !== c) {
      // AI with the ball: dribble toward the opponent's goal, then shoot close in.
      const r = pitchRect();
      const goalX = p.team === 'home' ? r.x + r.w : r.x;
      const goalDist = Math.abs(goalX - p.x);
      if (goalDist < 210 && p.cooldown <= 0) {
        shootBall(p);
      } else {
        const angle = Math.atan2(r.y + r.h / 2 - p.y, goalX - p.x);
        ball.dribble(angle, p);
      }
    }
  }

  // Possession changes and tackles.
  for (const p of allPlayers) tryTakeBall(p);
  // A defender very close to the carrier, without the ball, can win it back.
  const carrier = allPlayers.find((p) => p.hasBall);
  if (carrier) {
    for (const p of allPlayers) {
      if (p.team === carrier.team || p.cooldown > 0) continue;
      if (p.distanceTo(carrier.x, carrier.y) < PHYSICS.tackleRadius && Math.random() < dt * 1.6) {
        carrier.hasBall = false;
        p.hasBall = true;
        ball.lastTouch = p;
        p.cooldown = 0.4;
        carrier.cooldown = 0.5;
        sound.kick(0.5);
        if (p.team === 'home') switchControl();
        break;
      }
    }
  }

  ball.update(dt);
  const goal = ball.bounceOffWalls();
  if (goal === 'goal-home') onGoal('home');
  else if (goal === 'goal-away') onGoal('away');

  // Switch control to the Fox nearest the ball when the other team has it.
  if (c && !c.hasBall && ball.lastTouch && ball.lastTouch.team === 'away') {
    const nearest = nearestOutfield(squads.home, ball);
    if (nearest && nearest !== c) switchControl();
  }

  separatePlayers(allPlayers);
  for (const p of allPlayers) p.update(dt);
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.2);
}

function draw() {
  drawPitch(ctx, match.crowdExcitement);
  // Draw order: players sorted by y so lower ones overlap upper ones.
  const sorted = [...allPlayers].sort((a, b) => a.y - b.y);
  const showLabels = match.phase === 'playing' || match.phase === 'goal';
  for (const p of sorted) p.draw(ctx, ball, showLabels);
  ball.draw(ctx);
  drawScoreboard(ctx, match);
  if (match.phase === 'title') drawTitleScreen(ctx);
  else if (match.phase === 'goal') drawBanner(ctx, match.goalText, match.goalSubtext);
  else if (match.phase === 'fulltime') drawFullTime(ctx, match.score);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  sound.update(dt);
  if (match.phase === 'playing' && !match.hold) updatePlaying(dt);
  else if (match.phase === 'goal') {
    match.goalTimer -= dt;
    ball.update(dt);
    match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.2);
  }
  draw();
  requestAnimationFrame(frame);
}

input.onKey = (code) => {
  sound.ensure();
  if (code === 'Enter' && match.phase === 'title') startMatch();
  if (code === 'KeyR' && (match.phase === 'fulltime' || match.phase === 'playing' || match.phase === 'goal')) {
    startMatch();
  }
  if (code === 'KeyM') sound.toggleMute();
};
canvas.addEventListener('mousedown', () => {
  sound.ensure();
  if (match.phase === 'title') startMatch();
  else if (match.phase === 'fulltime') startMatch();
});

// Screenshot scenes: start the match in a chosen state so the game can be
// photographed mid-play without a human at the keyboard.
function applyScene() {
  if (!scene) return;
  startMatch();
  if (scene === 'kickoff') {
    // Hold the kick-off formation still for the cover photo.
    match.hold = true;
    return;
  }
  if (scene === 'attack') {
    match.hold = true;
    // Foxes on the break: a forward carrying the ball toward the Herons' goal.
    const r = pitchRect();
    const fw = squads.home[3];
    for (const p of allPlayers) p.hasBall = false;
    fw.x = r.x + r.w * 0.68;
    fw.y = r.y + r.h * 0.42;
    fw.hasBall = true;
    fw.stamina = 62;
    ball.x = fw.x + 18;
    ball.y = fw.y;
    ball.lastTouch = fw;
    squads.away[1].x = r.x + r.w * 0.78;
    squads.away[1].y = r.y + r.h * 0.5;
    squads.away[2].x = r.x + r.w * 0.62;
    squads.away[2].y = r.y + r.h * 0.62;
    match.secondsLeft = 74;
    switchControl();
    return;
  }
  if (scene === 'goal') {
    match.score = { home: 2, away: 1 };
    match.secondsLeft = 41;
    onGoal('home');
    return;
  }
  if (scene === 'fulltime') {
    match.score = { home: 3, away: 2 };
    match.secondsLeft = 0;
    endMatch();
  }
}

resetPositions('home');
applyScene();
requestAnimationFrame(frame);
