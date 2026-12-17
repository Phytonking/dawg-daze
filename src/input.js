// Keyboard + mouse (pointer lock) + touch (floating stick, drag-look, buttons) unified into one state.
export const input = {
  mx: 0, mz: 0,          // move axes (-1..1): x right, z forward
  lookX: 0, lookY: 0,    // accumulated look deltas (consumed per frame)
  sprint: false, touch: false, locked: false,
  pressed: new Set(),    // one-shot actions this frame: jump, interact, whistle, ball, map, passport, menu, n1..n4
  zoom: 0,
};
const keys = new Set();
let enabled = false;
export function setInputEnabled(v) { enabled = v; if (!v) { keys.clear(); input.mx = input.mz = 0; } }

const ACT = { Space: 'jump', KeyE: 'interact', KeyQ: 'whistle', KeyF: 'ball', KeyM: 'map', KeyP: 'passport', KeyJ: 'planner', Escape: 'menu', Tab: 'map', KeyT: 'time', KeyR: 'rain', KeyH: 'hint',
  Digit1: 'n1', Digit2: 'n2', Digit3: 'n3', Digit4: 'n4', Digit5: 'n5', Enter: 'interact' };

export function initInput(canvas) {
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (ACT[e.code] && !e.repeat) input.pressed.add(ACT[e.code]);
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('click', () => { if (enabled && !input.touch && document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); });
  document.addEventListener('pointerlockchange', () => { input.locked = document.pointerLockElement === canvas; });
  addEventListener('mousemove', (e) => { if (input.locked) { input.lookX += e.movementX; input.lookY += e.movementY; } });
  addEventListener('wheel', (e) => { if (enabled) input.zoom += Math.sign(e.deltaY); }, { passive: true });

  // touch
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  input.touch = isTouch;
  const stick = document.getElementById('stick'), nub = document.getElementById('nub');
  let stickId = null, sx = 0, sy = 0, lookId = null, lx = 0, ly = 0;
  const R = 56;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !enabled) return;
    input.touch = true;
    if (e.clientX < innerWidth * 0.45 && stickId === null) {
      stickId = e.pointerId; sx = e.clientX; sy = e.clientY;
      stick.style.left = sx - 70 + 'px'; stick.style.top = sy - 70 + 'px'; stick.classList.add('on');
    } else if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) {
      let dx = e.clientX - sx, dy = e.clientY - sy; const d = Math.hypot(dx, dy);
      const k = Math.min(1, d / R); const nx = d > 0 ? dx / d : 0, ny = d > 0 ? dy / d : 0;
      input.mx = nx * k; input.mz = -ny * k; input.sprint = d > R * 1.25;
      nub.style.transform = `translate(${nx * Math.min(d, R)}px, ${ny * Math.min(d, R)}px)`;
    } else if (e.pointerId === lookId) {
      input.lookX += (e.clientX - lx) * 1.6; input.lookY += (e.clientY - ly) * 1.6; lx = e.clientX; ly = e.clientY;
    }
  });
  const end = (e) => {
    if (e.pointerId === stickId) { stickId = null; input.mx = input.mz = 0; input.sprint = false; nub.style.transform = ''; stick.classList.remove('on'); }
    if (e.pointerId === lookId) lookId = null;
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  document.querySelectorAll('#tbtns button').forEach((b) => {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const k = b.dataset.k; if (k === 'sprint') { input.sprintHold = !input.sprintHold; b.classList.toggle('on', input.sprintHold); } else input.pressed.add(k); });
  });
}

export function pollInput() {
  if (!enabled) return;
  if (!input.touch || keys.size) {
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    if (keys.size || !input.touch) { input.mx = r; input.mz = f; const l = Math.hypot(r, f); if (l > 1) { input.mx /= l; input.mz /= l; } input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight'); }
  }
  if (input.sprintHold) input.sprint = true;
}
export function take(a) { if (input.pressed.has(a)) { input.pressed.delete(a); return true; } return false; }
export function clearPressed() { input.pressed.clear(); }
