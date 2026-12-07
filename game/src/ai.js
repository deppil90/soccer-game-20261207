// Team AI: where every non-controlled player runs, and what the computer does with the ball.
// Teammates hold a formation that shifts toward the ball; the two nearest opponents press
// the carrier; keepers guard their line and charge a close, fast ball.

import { PITCH, FORMATION } from './config.js';
import { clamp, distance } from './random.js';
import { passBall, shootBall } from './physics.js';

/** A team's formation spot for a player, shifted toward the ball and mirrored for the away side. */
export function formationSpot(player, ball, teamAttackRight) {
  const spot = FORMATION[player.slot];
  const width = PITCH.right - PITCH.left;
  const height = PITCH.bottom - PITCH.top;
  const ballShift = clamp((ball.x - (PITCH.left + PITCH.right) / 2) / width, -1, 1) * width * 0.16;
  let x = PITCH.left + spot.x * width + ballShift;
  if (!teamAttackRight) x = PITCH.right - (x - PITCH.left);
  const y = PITCH.top + spot.y * height + (ball.y - (PITCH.top + PITCH.bottom) / 2) * 0.12;
  return { x, y };
}

/** Decide one AI player's movement target and, if they hold the ball, their action. */
export function decideAi(player, match, dt) {
  const ball = match.ball;
  const teamAttackRight = match.attackRight[player.team];
  const spot = formationSpot(player, ball, teamAttackRight);
  const myTeam = match.teams[player.team];
  const oppTeam = match.teams[1 - player.team];
  const carrier = ball.owner;

  // --- Keeper: stay on the line, track the ball, charge a close fast ball. ---
  if (player.slot === 0) {
    const goalX = teamAttackRight ? PITCH.left + 26 : PITCH.right - 26;
    const midY = (PITCH.top + PITCH.bottom) / 2;
    const ballThreat = carrier && carrier.team !== player.team
      ? distance(ball.x, ball.y, goalX, midY) < 260
      : false;
    const tx = ballThreat ? ball.x * 0.55 + goalX * 0.45 : goalX;
    const ty = ballThreat ? ball.y : midY + (ball.y - midY) * 0.55;
    player.moveTarget = { x: clamp(tx, PITCH.left + 12, PITCH.right - 12), y: clamp(ty, midY - 95, midY + 95) };
    player.sprinting = ballThreat;
    return;
  }

  // --- With the ball: dribble at goal, pass when pressed, shoot when in range. ---
  if (carrier === player) {
    const goalX = teamAttackRight ? PITCH.right : PITCH.left;
    const midY = (PITCH.top + PITCH.bottom) / 2;
    const distToGoal = distance(ball.x, ball.y, goalX, midY);
    const presser = nearestOpponent(player, oppTeam.players);
    const pressed = presser && distance(presser.x, presser.y, player.x, player.y) < 55;
    player.thinkAt -= dt;
    if (distToGoal < 250 && player.thinkAt <= 0) {
      shootBall(ball, player, match.rng);
      match.sounds.kick(1);
      player.thinkAt = 1.2;
      player.moveTarget = null;
      return;
    }
    if (pressed && player.thinkAt <= 0) {
      const target = passBall(ball, player, myTeam.players);
      if (target) {
        match.sounds.pass();
        player.thinkAt = 0.9;
        player.moveTarget = null;
        return;
      }
      player.thinkAt = 0.4;
    }
    // Dribble toward goal, steering around the nearest defender.
    let tx = goalX;
    let ty = midY + (player.y - midY) * 0.4;
    if (presser) {
      const away = player.y < presser.y ? -1 : 1;
      ty = player.y + away * 90;
    }
    player.moveTarget = { x: tx, y: clamp(ty, PITCH.top + 20, PITCH.bottom - 20) };
    player.sprinting = distToGoal < 320;
    return;
  }

  // --- Our team has the ball: make runs, spread out, offer a pass. ---
  if (carrier && carrier.team === player.team) {
    const goalX = teamAttackRight ? PITCH.right : PITCH.left;
    const push = clamp((carrier.x - (PITCH.left + PITCH.right) / 2) / (PITCH.right - PITCH.left), -1, 1);
    let x = spot.x + push * 90;
    if (player.slot === 4) x = spot.x + 70 + push * 60; // forward pushes on
    player.moveTarget = { x: clamp(x, PITCH.left + 20, PITCH.right - 20), y: spot.y };
    player.sprinting = false;
    return;
  }

  // --- Defending: the two nearest outfielders press the carrier, the rest hold shape. ---
  const pressers = [...myTeam.players]
    .filter((p) => p.slot !== 0)
    .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
  const rank = pressers.indexOf(player);
  if (rank === 0 || rank === 1) {
    const lead = 0.25;
    player.moveTarget = {
      x: clamp(ball.x + (ball.vx || 0) * lead, PITCH.left + 12, PITCH.right - 12),
      y: clamp(ball.y + (ball.vy || 0) * lead, PITCH.top + 12, PITCH.bottom - 12),
    };
    player.sprinting = rank === 0;
  } else {
    // Drop between the ball and our own goal.
    const goalX = teamAttackRight ? PITCH.left : PITCH.right;
    player.moveTarget = {
      x: clamp((spot.x + goalX) / 2 + (ball.x - spot.x) * 0.15, PITCH.left + 20, PITCH.right - 20),
      y: spot.y,
    };
    player.sprinting = false;
  }
}

function nearestOpponent(player, opponents) {
  let best = null;
  let bestDist = Infinity;
  for (const opp of opponents) {
    const d = distance(opp.x, opp.y, player.x, player.y);
    if (d < bestDist) {
      bestDist = d;
      best = opp;
    }
  }
  return best;
}
