// Deterministic screenshot scenes for ?shot=<name>&seed=<n>.
// Each scene builds a frozen match state so the screenshots are the same on every run:
// the cover shows the title screen, then an attack, a goal celebration and full time.

import { PITCH, GOAL } from './config.js';
import { createMatch, resetPositions } from './match.js';
import { createSoundBank } from './audio.js';
import { giveBall } from './physics.js';
import { makeRng, range } from './random.js';

const silentSounds = {
  ensure() {},
  kick() {},
  pass() {},
  bounce() {},
  whistle() {},
  cheer() {},
  uiClick() {},
  toggleMute() { return true; },
};

export function buildShotScene(name, seed) {
  const match = createMatch(seed, silentSounds);
  const rng = makeRng(seed * 31 + 7);
  const midY = (PITCH.top + PITCH.bottom) / 2;

  if (name === 'start') {
    // Title screen over the pitch at kick-off: 0-0, 00:00.
    match.phase = 'title';
    return match;
  }

  if (name === 'play') {
    // Mid-match attack: Coral Tide lead 1-0 at 34:12, their forward dribbles into the box.
    startAt(match, 34.2, [1, 0]);
    const tide = match.teams[0].players;
    const ember = match.teams[1].players;
    const ballX = PITCH.right - 210;
    const ballY = midY - 40;
    placeScattered(match, rng, ballX, ballY);
    const forward = tide[4];
    forward.x = ballX;
    forward.y = ballY;
    forward.faceX = 1;
    forward.faceY = -0.2;
    giveBall(match.ball, forward);
    match.ball.x = ballX + 16;
    match.ball.y = ballY - 3;
    match.controlled = forward;
    // Two Rovers close in to press.
    ember[1].x = ballX + 55;
    ember[1].y = ballY - 55;
    ember[2].x = ballX + 90;
    ember[2].y = ballY + 40;
    // The Tide midfielder offers a pass out wide.
    tide[3].x = ballX - 190;
    tide[3].y = PITCH.top + 90;
    // The Rovers keeper edges off his line.
    ember[0].x = PITCH.right - 34;
    ember[0].y = midY - 30;
    match.crowdExcitement = 0.35;
    return match;
  }

  if (name === 'goal') {
    // The ball has just crossed the line: 2-1 to Coral Tide at 67:45, crowd on its feet.
    startAt(match, 67.75, [2, 1]);
    const tide = match.teams[0].players;
    placeScattered(match, rng, PITCH.right - 120, midY);
    match.ball.x = PITCH.right + GOAL.depth - 4;
    match.ball.y = midY + 12;
    match.ball.z = 0;
    match.ball.owner = null;
    match.lastGoal = { team: 0, minute: '67:45' };
    match.phase = 'goal';
    match.phaseT = 1.4;
    match.crowdExcitement = 1;
    // Scorer wheels away in celebration.
    tide[4].x = PITCH.right - 260;
    tide[4].y = midY - 70;
    tide[4].faceX = -1;
    return match;
  }

  if (name === 'end') {
    // Full time: Coral Tide win 3-2, the final whistle has gone.
    startAt(match, 90, [3, 2]);
    placeScattered(match, rng, (PITCH.left + PITCH.right) / 2, midY);
    match.ball.x = (PITCH.left + PITCH.right) / 2;
    match.ball.y = midY;
    match.ball.owner = null;
    match.phase = 'fulltime';
    match.crowdExcitement = 0.55;
    return match;
  }

  return match;
}

function startAt(match, clockSeconds, score) {
  match.phase = 'play';
  match.clockSeconds = clockSeconds;
  match.score = [...score];
  match.half = clockSeconds >= 45 ? 2 : 1;
  match.attackRight = match.half === 1 ? [true, false] : [false, true];
  resetPositions(match, 0);
  match.ball.owner = null;
}

/** Nudge every outfielder a seeded amount off its formation spot so the scene looks alive. */
function placeScattered(match, rng, focusX, focusY) {
  for (const team of match.teams) {
    for (const player of team.players) {
      if (player.slot === 0) continue;
      const pull = 0.25;
      player.x += (focusX - player.x) * pull + range(rng, -45, 45);
      player.y += (focusY - player.y) * pull + range(rng, -40, 40);
      player.x = Math.max(PITCH.left + 14, Math.min(PITCH.right - 14, player.x));
      player.y = Math.max(PITCH.top + 14, Math.min(PITCH.bottom - 14, player.y));
      player.faceX = player.team === 0 ? 1 : -1;
    }
  }
}

export { createSoundBank };
