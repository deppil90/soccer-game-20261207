// Ball and player physics: movement, friction, walls, goals, tackling and shooting.
// Pure functions over the match state, so the match module owns the rules and this
// module owns the numbers. The ball also carries a height `z` so shots rise and fall.

import { PITCH, GOAL, PHYSICS } from './config.js';
import { clamp, distance } from './random.js';

export function createBall(x, y) {
  return { x, y, z: 0, vz: 0, vx: 0, vy: 0, owner: null, lastTouch: null };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Step the ball one tick: roll, gravity on its height, bounce off the pitch edges. */
export function stepBall(ball, dt, onBounce) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-PHYSICS.ballRollFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ballSpeed(ball) < PHYSICS.ballStopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Height: a shot rises then falls back to the turf.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 420 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      if (onBounce) onBounce();
    }
  }
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = Math.abs(ball.y - midY) < GOAL.halfHeight;
  // Top and bottom touchlines always bounce the ball back in.
  if (ball.y < PITCH.top + 7) {
    ball.y = PITCH.top + 7;
    ball.vy = Math.abs(ball.vy);
  }
  if (ball.y > PITCH.bottom - 7) {
    ball.y = PITCH.bottom - 7;
    ball.vy = -Math.abs(ball.vy);
  }
  // Goal lines bounce, except through the goal mouth, where the match module scores.
  if (ball.x < PITCH.left + 7 && !inMouth) {
    ball.x = PITCH.left + 7;
    ball.vx = Math.abs(ball.vx);
  }
  if (ball.x > PITCH.right - 7 && !inMouth) {
    ball.x = PITCH.right - 7;
    ball.vx = -Math.abs(ball.vx);
  }
  // Behind the goal line, inside the mouth but past the net, stop at the net.
  if (ball.x < PITCH.left - GOAL.depth) ball.x = PITCH.left - GOAL.depth;
  if (ball.x > PITCH.right + GOAL.depth) ball.x = PITCH.right + GOAL.depth;
}

/** Move a player toward a target point, accelerating up to its speed for this tick. */
export function stepPlayer(player, tx, ty, dt, sprinting) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  const staminaFactor = player.stamina < 25 ? 0.78 : 1;
  const top = (sprinting ? PHYSICS.sprintSpeed : PHYSICS.playerSpeed) * staminaFactor;
  if (dist > 4) {
    const wantX = (dx / dist) * top;
    const wantY = (dy / dist) * top;
    player.vx += clamp(wantX - player.vx, -PHYSICS.accel * dt, PHYSICS.accel * dt);
    player.vy += clamp(wantY - player.vy, -PHYSICS.accel * dt, PHYSICS.accel * dt);
    player.faceX = dx / dist;
    player.faceY = dy / dist;
  } else {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
  }
  player.x = clamp(player.x + player.vx * dt, PITCH.left + 10, PITCH.right - 10);
  player.y = clamp(player.y + player.vy * dt, PITCH.top + 10, PITCH.bottom - 10);
  // Keep players out of the goal nets.
  const midY = (PITCH.top + PITCH.bottom) / 2;
  if (player.x < PITCH.left + 8 && Math.abs(player.y - midY) < GOAL.halfHeight) {
    player.x = PITCH.left + 8;
  }
  if (player.x > PITCH.right - 8 && Math.abs(player.y - midY) < GOAL.halfHeight) {
    player.x = PITCH.right - 8;
  }
}

/** A loose ball is trapped by the nearest player inside the control radius. */
export function trapLooseBall(ball, players) {
  if (ball.owner || ballSpeed(ball) > 320) return null;
  let best = null;
  let bestDist = PHYSICS.controlRadius;
  for (const p of players) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Give the ball to a player: it rides just ahead of them while they dribble. */
export function giveBall(ball, player) {
  ball.owner = player;
  ball.lastTouch = player.team;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
}

export function dribbleBall(ball, player) {
  ball.x = player.x + player.faceX * PHYSICS.dribbleOffset;
  ball.y = player.y + player.faceY * PHYSICS.dribbleOffset;
}

/** Pass toward a teammate, leading them slightly; returns the target or null. */
export function passBall(ball, from, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === from) continue;
    const dx = mate.x - from.x;
    const dy = mate.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    // Prefer a mate ahead of the passer, in the direction they face.
    const ahead = (dx * from.faceX + dy * from.faceY) / dist;
    const score = ahead * 2 - dist / 600;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return null;
  const lead = 0.35;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy);
  ball.owner = null;
  ball.vx = (dx / dist) * PHYSICS.passSpeed;
  ball.vy = (dy / dist) * PHYSICS.passSpeed;
  ball.lastTouch = from.team;
  return best;
}

/** Pass toward a clicked point on the pitch. */
export function passToPoint(ball, from, x, y) {
  const dx = x - ball.x;
  const dy = y - ball.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 20) return false;
  ball.owner = null;
  ball.vx = (dx / dist) * PHYSICS.passSpeed;
  ball.vy = (dy / dist) * PHYSICS.passSpeed;
  ball.lastTouch = from.team;
  return true;
}

/** Shoot at the opposing goal, aiming between the posts with a little spread. */
export function shootBall(ball, from, rng) {
  const attackRight = from.team === 0;
  const goalX = attackRight ? PITCH.right : PITCH.left;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const aimY = midY + (rng() - 0.5) * (GOAL.halfHeight * 1.5);
  const dx = goalX - ball.x;
  const dy = aimY - ball.y;
  const dist = Math.hypot(dx, dy);
  ball.owner = null;
  ball.vx = (dx / dist) * PHYSICS.shotSpeed;
  ball.vy = (dy / dist) * PHYSICS.shotSpeed;
  ball.z = 2;
  ball.vz = PHYSICS.shotRise * (0.7 + rng() * 0.6);
  ball.lastTouch = from.team;
}

/** A defender close to the carrier, with their tackle ready, wins the ball. */
export function tryTackle(ball, carrier, opponents, now) {
  for (const opp of opponents) {
    if (opp.tackleReadyAt > now) continue;
    if (distance(opp.x, opp.y, carrier.x, carrier.y) < PHYSICS.stealRadius) {
      opp.tackleReadyAt = now + PHYSICS.tackleCooldown;
      giveBall(ball, opp);
      return opp;
    }
  }
  return null;
}
