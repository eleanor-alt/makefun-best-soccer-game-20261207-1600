// config.js — every tunable number for Ember Strikers lives here.
// One clear job: constants. Nothing in this file draws, moves or sounds.

export const PITCH = {
  width: 960,
  height: 600,
  margin: 46, // grass border between the touchline and the canvas edge
  goalDepth: 26,
  goalWidth: 170,
};

export const MATCH_SECONDS = 120; // a 2-minute match
export const GOAL_CELEBRATION_MS = 2600;
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const TEAMS = {
  home: {
    name: 'Ember Foxes',
    short: 'EMB',
    kit: '#e8491d', // ember orange
    trim: '#ffd23f',
    attacksRight: true,
  },
  away: {
    name: 'Azure Herons',
    short: 'AZU',
    kit: '#1d6fe8', // heron blue
    trim: '#bfe3ff',
    attacksRight: false,
  },
};

// Formation spots, as fractions of the pitch (x across, y down), for the
// side attacking right. The away side mirrors them. [goalkeeper, defenders, forwards]
export const FORMATION = [
  { x: 0.06, y: 0.5, role: 'GK' },
  { x: 0.28, y: 0.28, role: 'DF' },
  { x: 0.28, y: 0.72, role: 'DF' },
  { x: 0.55, y: 0.32, role: 'FW' },
  { x: 0.55, y: 0.68, role: 'FW' },
];

export const PHYSICS = {
  playerSpeed: 235, // px per second at full stamina
  sprintMultiplier: 1.45,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 16,
  minSpeedFactor: 0.55, // exhausted players still jog
  ballFriction: 0.985, // per frame at 60fps
  ballMaxSpeed: 780,
  passSpeed: 520,
  shotSpeed: 760,
  dribbleKick: 300,
  tackleRadius: 30,
};

export const COLORS = {
  grassLight: '#3fae5a',
  grassDark: '#379e4e',
  line: 'rgba(255,255,255,0.9)',
  crowd: ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7f7f7', '#c77dff', '#ff9f1c'],
  board: '#101820',
};
