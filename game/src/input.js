// Keyboard and mouse: held keys for flight, tapped keys for actions,
// clicks for waypoints and panels. One place reads the player's hands.

export function makeInput(canvas) {
  const held = new Set();
  const tapped = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (!held.has(key)) tapped.add(key);
    held.add(key);
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('mousedown', () => { mouse.clicked = true; mouse.down = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    held: (key) => held.has(key),
    tapped: (key) => tapped.has(key),
    mouse,
    flight() {
      return {
        thrust: held.has('w') || held.has('arrowup'),
        boost: held.has('shift'),
        brake: held.has('s') || held.has('arrowdown'),
        turn: (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0),
      };
    },
    rover() {
      return {
        left: held.has('a') || held.has('arrowleft'),
        right: held.has('d') || held.has('arrowright'),
        jump: tapped.has('w') || tapped.has('arrowup') || tapped.has(' '),
      };
    },
    endFrame() {
      tapped.clear();
      mouse.clicked = false;
    },
  };
}

export function hitBox(mouse, x, y, w, h) {
  return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
}
