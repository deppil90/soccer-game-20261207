// All canvas drawing: the stadium, the pitch and its markings, the goals, the players,
// the ball with its shadow and height, the crowd, the scoreboard, the banners and the
// title and full-time screens. Nothing here changes the match state.

import { VIEW, PITCH, GOAL, TEAMS } from './config.js';
import { clockText, halfLabel } from './match.js';
import { makeRng, range, clamp } from './random.js';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];
const KEEPER_KIT = '#facc15';

let crowdDots = null;

function buildCrowd(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const dots = [];
  const bands = [
    { x0: 0, x1: VIEW.width, y0: 66, y1: 96 },
    { x0: 0, x1: VIEW.width, y0: 706, y1: 768 },
    { x0: 4, x1: 62, y0: 100, y1: 700 },
    { x0: 1218, x1: 1276, y0: 100, y1: 700 },
  ];
  for (const band of bands) {
    const area = (band.x1 - band.x0) * (band.y1 - band.y0);
    const count = Math.floor(area / 260);
    for (let i = 0; i < count; i++) {
      dots.push({
        x: range(rng, band.x0 + 3, band.x1 - 3),
        y: range(rng, band.y0 + 3, band.y1 - 3),
        r: range(rng, 2.2, 3.6),
        color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
        phase: rng() * Math.PI * 2,
        speed: range(rng, 5, 9),
      });
    }
  }
  return dots;
}

function drawCrowd(ctx, match) {
  if (!crowdDots) crowdDots = buildCrowd(match.seed);
  const excitement = match.crowdExcitement;
  for (const dot of crowdDots) {
    const bounce = excitement > 0.02 ? Math.abs(Math.sin(match.time * dot.speed + dot.phase)) * 7 * excitement : 0;
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.55 + excitement * 0.45;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  const stripeW = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#22a35a' : '#1f9a52';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  const midX = (PITCH.left + PITCH.right) / 2;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  ctx.beginPath();
  ctx.moveTo(midX, PITCH.top);
  ctx.lineTo(midX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(midX, midY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), midY - 150, 150, 300);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), midY - 92, 62, 184);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, midY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, midY, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? -1 : 1;
    // Net: light crosshatch inside the goal frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), midY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const gx = x0 + dir * (GOAL.depth * i / 5);
      ctx.beginPath();
      ctx.moveTo(gx, midY - GOAL.halfHeight);
      ctx.lineTo(gx, midY + GOAL.halfHeight);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      const gy = midY - GOAL.halfHeight + (GOAL.halfHeight * 2 * i / 6);
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x0 + dir * GOAL.depth), gy);
      ctx.lineTo(Math.max(x0, x0 + dir * GOAL.depth), gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, midY - GOAL.halfHeight);
    ctx.lineTo(x0 + dir * GOAL.depth, midY - GOAL.halfHeight);
    ctx.lineTo(x0 + dir * GOAL.depth, midY + GOAL.halfHeight);
    ctx.lineTo(x0, midY + GOAL.halfHeight);
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, match) {
  const team = TEAMS[player.team];
  const controlled = match.controlled === player;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + 4, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring and direction tick.
  if (controlled && match.phase === 'play') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 30);
    ctx.lineTo(player.x - 6, player.y - 20);
    ctx.lineTo(player.x + 6, player.y - 20);
    ctx.closePath();
    ctx.fill();
  }
  // Kit: keeper in yellow, outfielders in their club colour.
  const kit = player.slot === 0 ? KEEPER_KIT : team.kit;
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.faceX * 15, player.y + player.faceY * 15);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = player.slot === 0 ? '#422006' : '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
}

function drawBall(ctx, ball) {
  const shadowScale = clamp(1 - ball.z / 220, 0.55, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed streak.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 22, ball.y - ball.z - (ball.vy / speed) * 22);
    ctx.lineTo(ball.x - ball.z * 0, ball.y - ball.z);
    ctx.stroke();
  }
  const by = ball.y - ball.z;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 5, by - 3, 1.4, 0, Math.PI * 2);
  ctx.arc(ball.x + 5, by - 3, 1.4, 0, Math.PI * 2);
  ctx.arc(ball.x, by + 5, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = '#0b1220';
  roundRect(ctx, cx - 260, 8, 520, 50, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx - 260, 8, 520, 50, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team chips.
  teamChip(ctx, cx - 215, 33, TEAMS[0]);
  teamChip(ctx, cx + 215, 33, TEAMS[1]);
  // Score.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, cx, 32);
  // Clock and half.
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(clockText(match), cx - 148, 33);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(halfLabel(match), cx + 148, 33);
}

function teamChip(ctx, x, y, team) {
  ctx.fillStyle = team.kit;
  roundRect(ctx, x - 34, y - 13, 68, 26, 6);
  ctx.fill();
  ctx.fillStyle = team.team === 0 ? '#ffffff' : '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.short, x, y + 0.5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function banner(ctx, title, sub, accent) {
  const cx = VIEW.width / 2;
  const cy = 330;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
  roundRect(ctx, cx - 330, cy - 78, 660, 156, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 330, cy - 78, 660, 156, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, cx, cy - 22);
  if (sub) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(sub, cx, cy + 38);
  }
}

function drawHud(ctx, match) {
  // Stamina bar for the controlled player, bottom left.
  const p = match.controlled;
  if (p && (match.phase === 'play' || match.phase === 'goal')) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
    roundRect(ctx, 14, 766, 210, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STAMINA', 24, 779);
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, 84, 772, 128, 12, 6);
    ctx.fill();
    ctx.fillStyle = p.stamina > 25 ? '#4ade80' : '#f87171';
    const w = Math.max(4, (128 * p.stamina) / 100);
    roundRect(ctx, 84, 772, w, 12, 6);
    ctx.fill();
  }
  // Controls hint, bottom right.
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move · Space pass · X shoot · Shift sprint · Click pass · P pause · M mute', VIEW.width - 16, 779);
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('HARBOUR CUP', cx, 250);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('A tiny five-a-side football game on the harbour green', cx, 312);
  // Team cards.
  for (let i = 0; i < 2; i++) {
    const x = cx + (i === 0 ? -190 : 190);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, x - 150, 350, 300, 96, 12);
    ctx.fill();
    ctx.fillStyle = TEAMS[i].kit;
    ctx.beginPath();
    ctx.arc(x - 108, 398, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[i].name, x - 70, 388);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(i === 0 ? 'You control the Tide' : 'Computer controlled', x - 70, 414);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press ENTER to kick off', cx, 500);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Two 45-minute halves · First to the final whistle wins · Draws go to the team that scored last', cx, 540);
  ctx.fillText('WASD / arrows move · Space pass · X shoot · Shift sprint · Click the pitch to pass there', cx, 568);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [a, b] = match.score;
  let result;
  if (a > b) result = 'Coral Tide win the Harbour Cup!';
  else if (b > a) result = 'Ember Rovers win the Harbour Cup!';
  else result = 'A draw on the harbour green — honours even.';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('FULL TIME', cx, 280);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name} ${a} – ${b} ${TEAMS[1].name}`, cx, 350);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(result, cx, 408);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER to play again', cx, 480);
}

export function draw(ctx, match) {
  // Stadium surround.
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stands background.
  ctx.fillStyle = '#1e3a2f';
  ctx.fillRect(0, 64, VIEW.width, 36);
  ctx.fillRect(0, 700, VIEW.width, 100);
  ctx.fillRect(0, 100, 70, 600);
  ctx.fillRect(1210, 100, 70, 600);
  drawCrowd(ctx, match);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted so lower ones draw on top; ball between the teams' layers.
  const players = [...match.teams[0].players, ...match.teams[1].players]
    .sort((a, b) => a.y - b.y);
  for (const p of players) {
    if (p.y <= match.ball.y) drawPlayer(ctx, p, match);
  }
  drawBall(ctx, match.ball);
  for (const p of players) {
    if (p.y > match.ball.y) drawPlayer(ctx, p, match);
  }

  drawScoreboard(ctx, match);

  if (match.phase === 'goal' && match.lastGoal) {
    const team = TEAMS[match.lastGoal.team];
    banner(ctx, 'GOAL!', `${team.name} score — ${match.lastGoal.minute}`, team.kit);
  } else if (match.phase === 'halftime') {
    banner(ctx, 'HALF TIME', `${TEAMS[0].short} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].short}`, '#fde047');
  } else if (match.phase === 'kickoff') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(match.half === 1 ? 'Kick off — Coral Tide to start' : 'Second half — Ember Rovers to start', VIEW.width / 2, 170);
  }

  if (match.paused) {
    banner(ctx, 'PAUSED', 'Press P to resume', '#e2e8f0');
  }
  if (match.phase === 'title') drawTitle(ctx, match);
  if (match.phase === 'fulltime') drawFullTime(ctx, match);
  drawHud(ctx, match);
}
