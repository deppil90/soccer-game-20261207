// Harbour Cup bootstrap: canvas setup, the game loop, pause/mute keys, and the
// deterministic screenshot mode (?shot=start|play|goal|end&seed=n) the maker uses
// to take the entry's screenshots. No network is used at any point.

import { VIEW } from './config.js';
import { createInput, consumePresses } from './input.js';
import { createSoundBank } from './audio.js';
import { createMatch, updateMatch } from './match.js';
import { draw } from './render.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const sounds = createSoundBank();
const input = createInput(canvas);
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;

const status = document.getElementById('status');
function announce(text) {
  if (status) status.textContent = text;
}

let match;
if (shotName) {
  // Screenshot mode: a frozen, seeded scene. The loop still paints every frame so
  // a headless screenshot lands after the canvas has drawn.
  match = buildShotScene(shotName, seed);
  announce(`Harbour Cup screenshot scene: ${shotName}`);
} else {
  match = createMatch(7, sounds);
  match.paused = false;
  announce('Harbour Cup. Press Enter to kick off.');
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const pressed = consumePresses(input);
  if (pressed.has('KeyM')) {
    const muted = sounds.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (!shotName && pressed.has('KeyP') && (match.phase === 'play' || match.phase === 'kickoff')) {
    match.paused = !match.paused;
    announce(match.paused ? 'Paused.' : 'Resumed.');
  }

  if (!shotName && !match.paused) {
    acc += Math.min(0.1, (now - last) / 1000);
    let firstStep = true;
    while (acc >= STEP) {
      updateMatch(match, input, STEP, firstStep ? pressed : new Set());
      firstStep = false;
      acc -= STEP;
    }
  } else if (shotName) {
    // Keep the crowd clock moving so the frozen scene still reads as a live game.
    match.time += 1 / 60;
  }
  last = now;
  draw(ctx, match);
}

requestAnimationFrame(frame);

// Waking the audio context needs a user gesture; the first key or click does it.
window.addEventListener('keydown', () => sounds.ensure(), { once: true });
window.addEventListener('mousedown', () => sounds.ensure(), { once: true });
