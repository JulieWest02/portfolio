// Cursor → wind. Moving the cursor pushes the wind that way; it eases back
// to a light ambient breeze when the cursor rests. Also tracks where the
// cursor is and how fast it moves, for the local gust and falling leaves.
const AMBIENT = 0.22;   // share of full strength when idle
const RESPONSE = 0.045; // how fast the wind follows the cursor (per frame @60fps)
const DECAY = 0.985;    // how fast a push fades

/** Screen (CSS px) -> image uv, matching the shader's cover fit. */
export function screenToImageUv(x, y, vw, vh, iw, ih) {
  const rv = vw / vh, ri = iw / ih;
  const sx = rv > ri ? 1 : rv / ri, sy = rv > ri ? ri / rv : 1;
  return [(x / vw - 0.5) * sx + 0.5, (y / vh - 0.5) * sy + 0.5];
}

/** target: what to listen to; null in the forest's worker, which hears about the cursor through move() and still(). */
export function createWind(target = globalThis.window) {
  const state = {
    wind: { x: AMBIENT, y: 0 },   // current, smoothed (-1..1)
    push: { x: 0, y: 0 },         // from recent cursor movement
    pointer: { x: 0, y: 0 },      // -1..1 from screen centre, smoothed
    pointerTarget: { x: 0, y: 0 },
    cursor: { x: -1e4, y: -1e4 }, // CSS px, raw (off-screen until the first move)
    vel: { x: 0, y: 0 },          // CSS px per ms, raw from the last move
    gust: 0,                      // 0..1, smoothed cursor speed (local gust strength)
    gustDir: { x: 1, y: 0 },      // unit direction of travel
  };
  let last = null;
  let speedTarget = 0;

  // called here by the cursor and passed on to the forest's worker through state.relay
  state.move = (x, y, vw, vh, t) => {
    state.pointerTarget.x = (x / vw) * 2 - 1;
    state.pointerTarget.y = (y / vh) * 2 - 1;
    state.cursor.x = x;
    state.cursor.y = y;
    if (last) {
      const dt = Math.max(8, t - last.t);
      const vx = (x - last.x) / dt;   // px per ms
      const vy = (y - last.y) / dt;
      state.vel.x = vx;
      state.vel.y = vy;
      const sp = Math.hypot(vx, vy);
      if (sp > 0.02) { state.gustDir.x = vx / sp; state.gustDir.y = vy / sp; }
      speedTarget = Math.min(1, sp / 1.5);
      state.push.x += vx * 0.35;
      state.push.y += vy * 0.12;               // mostly sideways, like real wind
      const m = Math.hypot(state.push.x, state.push.y);
      if (m > 1) { state.push.x /= m; state.push.y /= m; }
    }
    last = { x, y, t };
  };
  state.still = () => { speedTarget = 0; };
  state.tilt = (x, y) => { state.pointerTarget.x = x; state.pointerTarget.y = y; };

  /** A gust from outside the pointer (e.g. the headline): stirs the trees in direction dirX. */
  state.puff = (dirX = 1, strength = 0.8) => {
    state.push.x = Math.max(-1, Math.min(1, state.push.x + dirX * strength));
    state.gustDir.x = Math.sign(dirX) || 1;
    state.gustDir.y = -0.15;
    speedTarget = Math.max(speedTarget, strength);
  };

  state.step = (dtFrames, time) => {
    const k = 1 - Math.pow(1 - RESPONSE, dtFrames);
    state.push.x *= Math.pow(DECAY, dtFrames);
    state.push.y *= Math.pow(DECAY, dtFrames);
    // idle breeze drifts slowly so it never looks frozen
    const ax = AMBIENT * (0.8 + 0.2 * Math.sin(time * 0.13));
    const ay = AMBIENT * 0.15 * Math.sin(time * 0.07);
    state.wind.x += (ax + state.push.x - state.wind.x) * k;
    state.wind.y += (ay + state.push.y - state.wind.y) * k;
    const kp = 1 - Math.pow(1 - 0.05, dtFrames);
    state.pointer.x += (state.pointerTarget.x - state.pointer.x) * kp;
    state.pointer.y += (state.pointerTarget.y - state.pointer.y) * kp;
    // gust rises quickly with speed, then settles over about a second
    speedTarget *= Math.pow(0.9, dtFrames);
    const kg = speedTarget > state.gust ? 0.25 : 0.04;
    state.gust += (speedTarget - state.gust) * (1 - Math.pow(1 - kg, dtFrames));
  };
  // ---- on the page: the cursor, and a gentle tilt on phones that allow it without a permission prompt ----
  const tell = (what, ...args) => { state[what](...args); state.relay?.(what, args); };
  const on = {
    pointermove: (e) => tell('move', e.clientX, e.clientY, innerWidth, innerHeight, performance.now()),
    pointerleave: () => tell('still'),
    deviceorientation: (e) => {
      if (e.gamma != null) tell('tilt', Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 40)));
    },
  };
  if (target) for (const [k, f] of Object.entries(on)) target.addEventListener(k, f, { passive: true });
  state.blow = (...args) => tell('puff', ...args); // a gust from the page (the headline), here and in the worker
  state.stop = () => { if (target) for (const [k, f] of Object.entries(on)) target.removeEventListener(k, f); };
  return state;
}
