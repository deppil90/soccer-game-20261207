// Match state machine: title, kickoff, play, goal, half-time, full-time.
// Owns the clock, the score, kickoffs, control switching and stamina; physics and AI
// do the moving. One real second of play is one minute on the match clock, so a full
// match is three real minutes: two 45-minute halves.

import { PITCH, GOAL, MATCH, TEAMS, FORMATION, PHYSICS, STAMINA } from './config.js';
import { clamp, distance, makeRng } from './random.js';
import { isDown, moveVector } from './input.js';
import { decideAi } from './ai.js';
import {
  createBall, stepBall, stepPlayer, trapLooseBall, giveBall, dribbleBall,
  passBall, passToPoint, shootBall, tryTackle,
} from './physics.js';

export function createMatch(seed, sounds) {
  const match = {
    seed,
    rng: makeRng(seed),
    sounds,
    phase: 'title', // title | kickoff | play | goal | halftime | fulltime
    phaseT: 0,
    time: 0, // wall time, drives the crowd
    clockSeconds: 0, // match minutes, one per real second
    half: 1,
    score: [0, 0],
    teams: [],
    ball: createBall((PITCH.left + PITCH.right) / 2, (PITCH.top + PITCH.bottom) / 2),
    attackRight: [true, false], // team 0 attacks right in the first half
    controlled: null,
    crowdExcitement: 0,
    lastGoal: null, // { team, minute } for the GOAL banner
    actionCooldown: 0,
    switchAt: 0,
  };
  match.teams = TEAMS.map((team, id) => ({
    ...team,
    players: FORMATION.map((spot, slot) => makePlayer(id, slot, spot)),
  }));
  resetPositions(match, 0);
  match.controlled = match.teams[0].players[4];
  return match;
}

function makePlayer(team, slot, spot) {
  return {
    team,
    slot,
    role: spot.role,
    number: [1, 2, 5, 8, 9][slot],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team === 0 ? 1 : -1,
    faceY: 0,
    stamina: STAMINA.max,
    tackleReadyAt: 0,
    thinkAt: 0,
    moveTarget: null,
    sprinting: false,
  };
}

export function formationPosition(player, attackRight) {
  const spot = FORMATION[player.slot];
  const width = PITCH.right - PITCH.left;
  const height = PITCH.bottom - PITCH.top;
  let x = PITCH.left + spot.x * width;
  if (!attackRight) x = PITCH.right - (x - PITCH.left);
  return { x, y: PITCH.top + spot.y * height };
}

/** Put both teams on their formation spots and the ball at the centre spot. */
export function resetPositions(match, kickoffTeam) {
  for (const team of match.teams) {
    for (const player of team.players) {
      const pos = formationPosition(player, match.attackRight[player.team]);
      player.x = pos.x;
      player.y = pos.y;
      player.vx = 0;
      player.vy = 0;
      player.faceX = match.attackRight[player.team] ? 1 : -1;
      player.faceY = 0;
      player.moveTarget = null;
      player.sprinting = false;
    }
  }
  const midX = (PITCH.left + PITCH.right) / 2;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  match.ball.x = midX;
  match.ball.y = midY;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  const taker = match.teams[kickoffTeam].players[4];
  taker.x = midX - (match.attackRight[kickoffTeam] ? 24 : -24);
  taker.y = midY;
  taker.faceX = match.attackRight[kickoffTeam] ? 1 : -1;
  giveBall(match.ball, taker);
  match.controlled = taker.team === 0 ? taker : nearestToBall(match, 0);
}

export function startMatch(match) {
  match.score = [0, 0];
  match.clockSeconds = 0;
  match.half = 1;
  match.attackRight = [true, false];
  match.lastGoal = null;
  match.crowdExcitement = 0;
  resetPositions(match, 0);
  match.phase = 'kickoff';
  match.phaseT = MATCH.kickoffPause;
  match.sounds.whistle(1);
}

export function clockText(match) {
  const total = Math.min(match.clockSeconds, 90);
  const minutes = Math.floor(total);
  const seconds = Math.floor((total - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function halfLabel(match) {
  if (match.phase === 'fulltime') return 'FULL TIME';
  return match.half === 1 ? '1ST HALF' : '2ND HALF';
}

function nearestToBall(match, teamId) {
  let best = null;
  let bestDist = Infinity;
  for (const p of match.teams[teamId].players) {
    if (p.slot === 0) continue; // the keeper is never controlled
    const d = distance(p.x, p.y, match.ball.x, match.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best || match.teams[teamId].players[4];
}

/** Who the human controls: the carrier when Coral Tide have it, else the nearest Tide outfielder. */
function updateControl(match) {
  const owner = match.ball.owner;
  if (owner && owner.team === 0) {
    match.controlled = owner;
  } else {
    match.controlled = nearestToBall(match, 0);
  }
}

function scoreGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  match.lastGoal = { team: scoringTeam, minute: clockText(match) };
  match.crowdExcitement = 1;
  match.sounds.cheer();
  match.sounds.whistle(1);
  match.phase = 'goal';
  match.phaseT = MATCH.goalPause;
}

function checkGoal(match) {
  const ball = match.ball;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  if (Math.abs(ball.y - midY) >= GOAL.halfHeight) return;
  if (ball.x <= PITCH.left - GOAL.depth + 1) scoreGoal(match, 1);
  else if (ball.x >= PITCH.right + GOAL.depth - 1) scoreGoal(match, 0);
}

export function updateMatch(match, input, dt, pressed) {
  match.time += dt;
  match.crowdExcitement = Math.max(0, match.crowdExcitement - 0.25 * dt);
  match.actionCooldown = Math.max(0, match.actionCooldown - dt);

  if (match.phase === 'title') {
    if (pressed.has('Enter') || pressed.has('NumpadEnter') || input.clicked) {
      input.clicked = false;
      match.sounds.uiClick();
      startMatch(match);
    }
    return;
  }

  if (match.phase === 'fulltime') {
    if (pressed.has('Enter') || pressed.has('NumpadEnter') || input.clicked) {
      input.clicked = false;
      match.sounds.uiClick();
      startMatch(match);
    }
    return;
  }

  if (match.phase === 'kickoff') {
    match.phaseT -= dt;
    if (match.phaseT <= 0) match.phase = 'play';
    return;
  }

  if (match.phase === 'halftime') {
    match.phaseT -= dt;
    if (match.phaseT <= 0) {
      match.half = 2;
      match.attackRight = [false, true];
      resetPositions(match, 1);
      match.phase = 'kickoff';
      match.phaseT = MATCH.kickoffPause;
      match.sounds.whistle(1);
    }
    return;
  }

  if (match.phase === 'goal') {
    match.phaseT -= dt;
    stepBall(match.ball, dt); // the ball settles in the net
    if (match.phaseT <= 0) {
      const conceding = 1 - match.lastGoal.team;
      resetPositions(match, conceding);
      match.phase = 'kickoff';
      match.phaseT = MATCH.kickoffPause;
    }
    return;
  }

  // --- play ---
  match.clockSeconds += dt;
  const halfEnd = match.half === 1 ? 45 : 90;
  if (match.clockSeconds >= halfEnd) {
    match.clockSeconds = halfEnd;
    if (match.half === 1) {
      match.phase = 'halftime';
      match.phaseT = MATCH.halftimePause;
      match.sounds.whistle(2);
    } else {
      match.phase = 'fulltime';
      match.sounds.whistle(3);
      match.sounds.cheer();
    }
    return;
  }

  const ball = match.ball;
  const controlled = match.controlled;

  // The human's player: move, sprint, pass, shoot, click-pass.
  if (controlled) {
    const mv = moveVector(input);
    const sprinting = isDown(input, 'ShiftLeft', 'ShiftRight') && (mv.x !== 0 || mv.y !== 0);
    controlled.sprinting = sprinting;
    if (mv.x !== 0 || mv.y !== 0) {
      stepPlayer(controlled, controlled.x + mv.x * 100, controlled.y + mv.y * 100, dt, sprinting);
    } else {
      stepPlayer(controlled, controlled.x, controlled.y, dt, false);
    }
    controlled.stamina = clamp(
      controlled.stamina + (sprinting ? -STAMINA.sprintDrain : STAMINA.recover) * dt,
      0,
      STAMINA.max,
    );
    if (ball.owner === controlled && match.actionCooldown <= 0) {
      if (pressed.has('Space')) {
        const target = passBall(ball, controlled, match.teams[0].players);
        if (target) {
          match.sounds.pass();
          match.actionCooldown = 0.35;
        }
      } else if (pressed.has('KeyX')) {
        shootBall(ball, controlled, match.rng);
        match.sounds.kick(1);
        match.actionCooldown = 0.4;
      } else if (input.clicked) {
        if (passToPoint(ball, controlled, input.clickX, input.clickY)) {
          match.sounds.pass();
          match.actionCooldown = 0.35;
        }
      }
    }
    if (input.clicked) input.clicked = false;
  }

  // Everyone else plays their AI.
  for (const team of match.teams) {
    for (const player of team.players) {
      if (player === controlled) continue;
      decideAi(player, match, dt);
      const target = player.moveTarget || { x: player.x, y: player.y };
      stepPlayer(player, target.x, target.y, dt, player.sprinting);
      player.stamina = clamp(
        player.stamina + (player.sprinting ? -STAMINA.sprintDrain : STAMINA.recover) * dt,
        0,
        STAMINA.max,
      );
    }
  }

  // Ball: dribble with its carrier, roll free, get trapped, get tackled, score.
  if (ball.owner) {
    dribbleBall(ball, ball.owner);
    if (ball.owner.team === 0) {
      // Opponents can win it off the carrier.
      const tackler = tryTackle(ball, ball.owner, match.teams[1].players, match.time);
      if (tackler) match.sounds.kick(0.6);
    } else {
      const tackler = tryTackle(ball, ball.owner, match.teams[0].players, match.time);
      if (tackler) {
        match.sounds.kick(0.6);
        updateControl(match);
      }
    }
  } else {
    stepBall(ball, dt, () => match.sounds.bounce());
    const trapper = trapLooseBall(ball, [...match.teams[0].players, ...match.teams[1].players]);
    if (trapper) {
      giveBall(ball, trapper);
      updateControl(match);
    }
  }

  checkGoal(match);
  if (match.phase === 'play') {
    match.switchAt -= dt;
    if (match.switchAt <= 0) {
      updateControl(match);
      match.switchAt = 0.4;
    }
  }
}
