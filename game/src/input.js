// Keyboard and mouse input. The game reads this module, never the DOM directly,
// so the controls are one place to change: arrows/WASD move, Space passes,
// X shoots, Shift sprints, click passes toward the pointer, Enter starts/restarts.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    clicked: false, // set on mousedown, consumed by the match update
    clickX: 0,
    clickY: 0,
    anyKeyPressed: false,
    pressed: new Set(), // codes pressed since the last consumePresses call
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.pressed.add(event.code);
      input.anyKeyPressed = true;
    }
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.clicked = true;
  });

  return input;
}

export function isDown(input, ...codes) {
  return codes.some((code) => input.keys.has(code));
}

/** Movement vector from WASD or the arrow keys, normalised. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (isDown(input, 'KeyA', 'ArrowLeft')) x -= 1;
  if (isDown(input, 'KeyD', 'ArrowRight')) x += 1;
  if (isDown(input, 'KeyW', 'ArrowUp')) y -= 1;
  if (isDown(input, 'KeyS', 'ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

export function consumePresses(input) {
  const pressed = input.pressed;
  input.pressed = new Set();
  input.anyKeyPressed = false;
  return pressed;
}
