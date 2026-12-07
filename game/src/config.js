// Harbour Cup configuration: pitch geometry, teams, match length and physics tuning.
// Everything the other modules need to agree on lives here, in one place.

export const VIEW = { width: 1280, height: 800 };

export const PITCH = { left: 70, right: 1210, top: 100, bottom: 700 };
export const GOAL = { halfHeight: 92, depth: 26 };

export const MATCH = {
  halfSeconds: 90, // one real second of play = one minute on the match clock
  halves: 2,
  kickoffPause: 1.2, // seconds the players hold formation after a kickoff
  goalPause: 2.6, // seconds the GOAL banner stays up
  halftimePause: 5,
};

// Two original fictional clubs. Coral Tide attack left to right in the first half.
export const TEAMS = [
  { id: 0, name: 'Coral Tide', short: 'COR', kit: '#14b8a6', trim: '#f8fafc', number: '#0f766e' },
  { id: 1, name: 'Ember Rovers', short: 'EMB', kit: '#f97316', trim: '#1e293b', number: '#9a3412' },
];

// Formation spots as fractions from a team's own goal line (x) and across the pitch (y).
// 5-a-side: one keeper, two defenders, one midfielder, one forward.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.46, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const PHYSICS = {
  playerSpeed: 172,
  sprintSpeed: 242,
  accel: 1500,
  ballRollFriction: 0.9, // exponential damping per second
  ballStopSpeed: 6,
  passSpeed: 440,
  shotSpeed: 580,
  shotRise: 150, // starting upward speed of a shot, pixels per second of height
  controlRadius: 22, // how close a player must be to trap the ball
  stealRadius: 20, // how close a defender must be to win a tackle
  tackleCooldown: 0.9,
  dribbleOffset: 16, // ball sits this far ahead of its carrier
};

export const STAMINA = {
  max: 100,
  sprintDrain: 24, // per second while sprinting
  recover: 11, // per second while not sprinting
  lowSpeed: 0.78, // speed factor when stamina is under 25
};

export const CROWD = { dots: 260, excitementDecay: 0.25 };
